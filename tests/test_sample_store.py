"""Read-only tests on cookbook/sample-store. Expected numbers come from cookbook/sample-report.json,
which the sample build writes from pandas, independently of the graph."""
import json
from pathlib import Path

import pytest
import relate

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / "cookbook/sample-store"
REPORT = json.loads((ROOT / "cookbook/sample-report.json").read_text())
FULL = json.loads((ROOT / "docs/store-report.json").read_text())


@pytest.fixture(scope="module")
def q():
    conn = relate.connect(str(STORE), read_only=True)
    yield lambda statement, params=None: conn.execute(statement, params or {}).fetchall()
    conn.close()


@pytest.fixture(scope="module")
def full():
    conn = relate.connect(str(ROOT / "store"), read_only=True)
    yield lambda statement, params=None: conn.execute(statement, params or {}).fetchall()
    conn.close()


def test_the_sample_is_small_and_its_counts_match_the_report(q):
    assert 1500 <= REPORT["parcels"] <= 2500
    assert q("MATCH (p:Parcel) RETURN count(p) AS n") == [{"n": REPORT["parcels"]}]
    per = {r["d"]: r["n"] for r in q("MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District) RETURN d.name AS d, count(p) AS n")}
    assert per == REPORT["per_district"]
    assert q("MATCH (p:Parcel {for_sale: true}) RETURN count(p) AS n") == [{"n": REPORT["for_sale"]}]
    assert REPORT["for_sale"] > 0
    assert q("MATCH (x:Permit) RETURN count(x) AS n") == [{"n": REPORT["permits"]}]


def test_every_lot_is_inside_the_stated_box(q):
    b = REPORT["box"]
    assert q("""MATCH (p:Parcel) WHERE p.lat < $s OR p.lat >= $n OR p.lon < $w OR p.lon >= $e OR p.lat IS NULL
                RETURN count(p) AS n""", {"s": b["south"], "n": b["north"], "w": b["west"], "e": b["east"]}) == [{"n": 0}]


def test_the_whole_law_graph_is_there_and_identical_to_the_full_store(q, full):
    for statement in (
        "MATCH (r:Rule)-[:FOR_DISTRICT]->(d:District) OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use) "
        "RETURN r.name AS rule, d.name AS d, u.name AS u, r.status AS s, r.value AS v, r.page AS p ORDER BY rule",
        "MATCH (r:Rule)-[:CITES]->(s:Section) RETURN r.name AS rule, s.name AS s, s.page AS p ORDER BY rule, s",
        "MATCH (s:Scenario) RETURN s.name AS n ORDER BY n",
    ):
        assert q(statement) == full(statement)
    assert len(q("MATCH (r:Rule) RETURN r.name AS n")) == 232


def test_a_lot_in_the_sample_gives_the_same_rule_path_as_in_the_full_store(q, full):
    key = q("MATCH (p:Parcel)-[:IN_DISTRICT]->(:District {rules_loaded: true}) RETURN p.taxkey AS k ORDER BY k LIMIT 1")[0]["k"]
    path = """MATCH (p:Parcel {taxkey: $k})-[:IN_DISTRICT]->(d:District)<-[:FOR_DISTRICT]-(r:Rule)-[:CITES]->(s:Section)
              RETURN p.address AS a, p.lot_area_sf AS area, d.name AS d, r.name AS r, s.name AS s ORDER BY r, s"""
    assert q(path, {"k": key}) == full(path, {"k": key}) and len(q(path, {"k": key})) > 0


def test_search_and_distance_work_on_the_sample(q):
    near = q("""MATCH (u:Use {name: 'Multi-family dwelling'}) WITH u.embedding AS v
                MATCH (s:Section) SEARCH s IN (VECTOR INDEX section_embedding FOR v LIMIT 2) SCORE AS score RETURN s.name AS n""")
    assert len(near) == 2
    assert q("MATCH (p:Parcel) WHERE p.location IS NULL RETURN count(p) AS n") == [{"n": 0}]
