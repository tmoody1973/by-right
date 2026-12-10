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


def test_no_owner_property_on_any_node(q):
    keys = {k for row in q("MATCH (n) UNWIND keys(n) AS k RETURN DISTINCT k") for k in [row["k"]]}
    assert keys and not [k for k in keys if "owner" in k.lower()]


def test_the_indexes_the_app_relies_on_exist(q):
    names = {row["name"] for row in q("SHOW INDEXES")}
    assert {"parcel_location", "parcel_taxkey", "section_embedding", "use_embedding"} <= names


def test_no_lot_is_larger_than_a_square_mile(q):
    # 27,878,400 sq ft is one square mile; the largest believable residential parcel is far smaller.
    assert q("MATCH (p:Parcel) WHERE p.lot_area_sf > 27878400 RETURN count(p) AS n") == [{"n": 0}]


MPROP = ROOT / "data/raw/city/mprop.csv"


@pytest.mark.skipif(not MPROP.exists(), reason="the city's property file is not in git; runs on the build machine only")
def test_store_matches_a_recount_from_the_city_file(q):
    """Recounts with its own logic, not the build's, so a wrong filter or code list in the build shows up here."""
    import csv

    districts = {r["name"] for r in q("MATCH (d:District) RETURN d.name AS name")}
    municipal = {"480", "490", "500", "510", "520", "530", "540", "550", "570", "571", "660", "720", "750"}
    want = {"parcels": 0, "vacant": 0, "city_owned": 0, "condo": 0}
    assessed = 0
    with MPROP.open(newline="", encoding="latin-1") as f:
        for row in csv.DictReader(f):
            if row["ZONING"].strip().upper() in districts:
                want["parcels"] += 1
                want["vacant"] += row["LAND_USE"].strip() in ("8880", "8885")
                want["city_owned"] += row["C_A_EXM_TYPE"].strip() in municipal
                want["condo"] += row["LAND_USE"].strip() == "8811"
                assessed += int(row["C_A_TOTAL"].strip() or 0)
    assert assessed == REPORT["assessed"]["total"]
    got = q("""MATCH (p:Parcel) RETURN count(p) AS parcels, sum(CASE WHEN p.vacant THEN 1 ELSE 0 END) AS vacant,
               sum(CASE WHEN p.city_owned THEN 1 ELSE 0 END) AS city_owned,
               sum(CASE WHEN p.condo THEN 1 ELSE 0 END) AS condo""")[0]
    assert got == want


def test_law_counts_match_the_vault(q):
    got = {r["label"]: r["n"] for r in q("MATCH (n) WHERE NOT n:Parcel AND NOT n:Permit AND NOT n:Source RETURN labels(n)[0] AS label, count(n) AS n")}
    others = len(REPORT["per_district"]) - 27
    assert got == {"District": 27 + others, "Use": 5, "Section": 6, "Scenario": 1, "Rule": len(checked_rules())}
    assert q("MATCH (d:District) WHERE d.rules_loaded = true RETURN count(d) AS n") == [{"n": 27}]  # 19 residential, 8 commercial


def test_zones_without_loaded_rules_hold_lots_and_no_rules(q):
    got = q("""MATCH (d:District) WHERE d.rules_loaded = false
               OPTIONAL MATCH (r:Rule)-[:FOR_DISTRICT]->(d)
               RETURN count(DISTINCT d) AS zones, count(r) AS rules""")[0]
    assert got == {"zones": len(REPORT["per_district"]) - 27, "rules": 0} and got["zones"] > 0
    loaded = q("MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District) WHERE d.rules_loaded = true RETURN count(p) AS n")[0]["n"]
    assert loaded == REPORT["parcels_rules_loaded"] == 138013 + 7996  # residential lots plus the eight commercial zones
    assert REPORT["parcels"] - loaded == REPORT["parcels_rules_not_loaded"] > 13000


def test_assessed_values_match_the_build_report(q):
    got = q("""MATCH (p:Parcel) RETURN sum(p.assessed_total) AS total, sum(p.exempt_total) AS exempt,
               count(p.assessed_total) AS held, min(p.assessment_year) AS first, max(p.assessment_year) AS last""")[0]
    assert got == REPORT["assessed"]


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


def test_permit_count_matches_the_build_report_and_each_sits_on_one_parcel(q):
    assert q("MATCH (p:Permit) RETURN count(p) AS n") == [{"n": REPORT["permits"]["linked"]}]
    assert q("""MATCH (p:Permit) OPTIONAL MATCH (p)-[:ON_PARCEL]->(l:Parcel)
                WITH p, count(l) AS n WHERE n <> 1 RETURN count(p) AS bad""") == [{"bad": 0}]


def test_no_permit_is_dated_after_the_data_ends(q):
    got = q("MATCH (p:Permit) RETURN toString(max(p.issued)) AS last, toString(min(p.issued)) AS first")[0]
    assert got["first"] <= got["last"] <= REPORT["permits"]["through"]


def test_new_home_permits_can_be_read_from_a_lot(q):
    got = q("""MATCH (p:Permit {new_construction: true})-[:ON_PARCEL]->(l:Parcel)-[:IN_DISTRICT]->(d:District)
               RETURN count(p) AS n, count(DISTINCT d) AS districts""")[0]
    assert got["n"] == REPORT["permits"]["new_construction"] > 0 and got["districts"] > 1


PERMITS = ROOT / "data/raw/city/permits/buildingpermits.csv"


@pytest.mark.skipif(not PERMITS.exists(), reason="the city's permit file is not in git; runs on the build machine only")
def test_permits_match_a_recount_from_the_city_file(q):
    """Own logic: a permit number counts once if its street address belongs to exactly one parcel in the store."""
    import collections
    import csv

    per_address = collections.Counter(r["a"] for r in q("MATCH (p:Parcel) RETURN p.address AS a"))
    want = set()
    with PERMITS.open(newline="") as f:  # newline="" lets the csv module handle the file's bare carriage returns
        for row in csv.DictReader(f):
            row = {k.strip(): v for k, v in row.items()}
            address = " ".join(row["Address"].split(",")[0].upper().split())
            if per_address.get(address) == 1:
                want.add(row["Record ID"].strip())
    assert {r["id"] for r in q("MATCH (p:Permit) RETURN p.record_id AS id")} == want


def test_data_dates_are_in_the_store(q):
    got = {r["name"]: r for r in q("MATCH (s:Source) RETURN s.name AS name, toString(s.downloaded) AS downloaded, toString(s.through) AS through")}
    assert got["mprop"]["downloaded"] == REPORT["mprop_downloaded"] == "2026-12-08"
    assert (got["permits"]["downloaded"], got["permits"]["through"]) == (REPORT["permits"]["downloaded"], REPORT["permits"]["through"])


def test_lots_listed_for_sale_are_flagged_and_dated(q):
    fs = REPORT["for_sale"]
    assert q("MATCH (p:Parcel) WHERE p.for_sale = true RETURN count(p) AS n, sum(CASE WHEN p.for_sale_pending THEN 1 ELSE 0 END) AS pending")[0] == {"n": fs["matched"], "pending": fs["pending_matched"]}
    assert fs["matched"] > 80 and fs["listed"] == 95
    assert q("MATCH (p:Parcel) WHERE p.for_sale = true AND p.for_sale_listed IS NULL RETURN count(p) AS n")[0]["n"] == 0
    assert q("MATCH (s:Source {name: 'for_sale'}) RETURN toString(s.downloaded) AS d")[0]["d"] == fs["read"] == "2026-12-09"
