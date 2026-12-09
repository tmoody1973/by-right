"""Read-only tests on the built store. Expected numbers come from docs/store-report.json,
which the build writes from pandas, independently of the graph."""
import json
import sys
import time
from pathlib import Path

import pytest
import relate

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_vault_graph import checked_rules, cited, known_lots  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / "store"
REPORT = json.loads((ROOT / "docs/store-report.json").read_text())


@pytest.fixture(scope="module")
def q():
    conn = relate.connect(str(STORE), read_only=True)
    yield lambda statement, params=None: conn.execute(statement, params or {}).fetchall()
    conn.close()


def test_parcel_counts_match_the_build_report(q):
    assert q("MATCH (p:Parcel) RETURN count(p) AS n") == [{"n": REPORT["parcels"]}]
    per = {r["d"]: r["n"] for r in q("MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District) RETURN d.name AS d, count(p) AS n")}
    assert per == REPORT["per_district"]


def test_every_parcel_has_exactly_one_district(q):
    assert q("""MATCH (p:Parcel) OPTIONAL MATCH (p)-[:IN_DISTRICT]->(d:District)
                WITH p, count(d) AS n WHERE n <> 1 RETURN count(p) AS bad""") == [{"bad": 0}]


def test_flags_and_missing_values_match_the_build_report(q):
    got = q("""MATCH (p:Parcel) RETURN sum(CASE WHEN p.vacant THEN 1 ELSE 0 END) AS vacant,
               sum(CASE WHEN p.city_owned THEN 1 ELSE 0 END) AS city_owned,
               sum(CASE WHEN p.condo THEN 1 ELSE 0 END) AS condo,
               sum(CASE WHEN p.condo AND p.lot_area_sf IS NOT NULL THEN 1 ELSE 0 END) AS condo_with_lot_area,
               sum(CASE WHEN p.lot_area_sf IS NULL THEN 1 ELSE 0 END) AS no_lot_area,
               sum(CASE WHEN p.lot_area_sf = 0 THEN 1 ELSE 0 END) AS zero_lot_area,
               sum(CASE WHEN p.location IS NULL THEN 1 ELSE 0 END) AS no_location""")[0]
    assert got == {"vacant": REPORT["vacant"], "city_owned": REPORT["city_owned"], "condo": REPORT["condo"],
                   "condo_with_lot_area": 0, "no_lot_area": REPORT["no_lot_area"],
                   "zero_lot_area": 0, "no_location": REPORT["no_location"]}


def test_no_owner_property_on_parcels(q):
    keys = q("MATCH (p:Parcel) WITH p LIMIT 1 RETURN keys(p) AS k")[0]["k"]
    assert not [k for k in keys if "owner" in k.lower()]


def test_law_counts_match_the_vault(q):
    got = {r["label"]: r["n"] for r in q("MATCH (n) WHERE NOT n:Parcel RETURN labels(n)[0] AS label, count(n) AS n")}
    assert got == {"District": 19, "Use": 5, "Section": 3, "Scenario": 1, "Rule": len(checked_rules())}


@pytest.mark.parametrize("lot", known_lots(), ids=lambda lot: f"{lot['district']}-{lot['taxkey']}")
def test_rule_path_from_a_tax_key(q, lot):
    got = q("""
        MATCH (p:Parcel {taxkey: $taxkey})-[:IN_DISTRICT]->(d:District)
        MATCH (r:Rule)-[:FOR_DISTRICT]->(d), (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
        MATCH (r)-[:CITES]->(s:Section)
        OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
        RETURN p.taxkey AS taxkey, p.address AS address, d.name AS district, u.name AS use, r.kind AS kind,
               r.status AS status, r.metric AS metric, r.value AS value, r.page AS page, collect(s.name) AS sections
    """, {"taxkey": lot["taxkey"]})
    want = [r for r in checked_rules() if r["district"] == lot["district"]]
    assert {(g["taxkey"], g["address"], g["district"]) for g in got} == {(lot["taxkey"], lot["address"], lot["district"])}

    def key(r: dict) -> tuple:
        return (r["use"] or "", r["kind"], r["metric"] or "")

    got_n = sorted(({"use": g["use"] or "", "kind": g["kind"], "status": g["status"] or "", "metric": g["metric"] or "",
                     "value": "" if g["value"] is None else str(g["value"]), "page": str(g["page"]),
                     "sections": sorted(g["sections"])} for g in got), key=key)
    want_n = sorted(({**{k: r[k] for k in ("use", "kind", "status", "metric", "value", "page")}, "sections": cited(r)}
                     for r in want), key=key)
    assert got_n == want_n


def test_reverse_search_matches_the_count_made_outside_the_graph(q):
    got = q("""
        MATCH (u:Use {name: 'Two-family dwelling'})<-[:FOR_USE]-(r:Rule {kind: 'use', status: 'permitted'})
              -[:FOR_DISTRICT]->(d:District)<-[:IN_DISTRICT]-(p:Parcel {vacant: true, city_owned: true})
        MATCH (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
        RETURN count(p) AS n""")
    assert got == [{"n": REPORT["reverse_search_two_family_permitted_vacant_city_owned"]}]
    assert got[0]["n"] > 0


def test_nearby_parcels_query_is_fast(q):
    lot = q("MATCH (p:Parcel {taxkey: $k}) RETURN p.lat AS lat, p.lon AS lon", {"k": known_lots()[0]["taxkey"]})[0]
    start = time.perf_counter()
    n = q("""MATCH (p:Parcel) WHERE point.distance(p.location, point({latitude: $lat, longitude: $lon})) < 400
             RETURN count(p) AS n""", lot)[0]["n"]
    assert n > 1 and time.perf_counter() - start < 1.0


def test_vector_search_finds_a_section_by_its_own_embedding(q):
    vec = q("MATCH (s:Section {name: '295-505-2'}) RETURN s.embedding AS e")[0]["e"]
    got = q("""MATCH (s:Section) SEARCH s IN (VECTOR INDEX section_embedding FOR $q LIMIT 1) SCORE AS score
               RETURN s.name AS name, score""", {"q": list(vec.values)})
    assert got[0]["name"] == "295-505-2" and got[0]["score"] > 0.99


def test_parcel_locations_are_inside_milwaukee(q):
    box = q("MATCH (p:Parcel) RETURN min(p.lat) AS s, max(p.lat) AS n, min(p.lon) AS w, max(p.lon) AS e")[0]
    assert 42.9 < box["s"] and box["n"] < 43.2 and -88.1 < box["w"] and box["e"] < -87.8
