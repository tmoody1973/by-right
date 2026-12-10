"""Graph tests: what Relate reads from generated notes. Opens vaults read-only."""
import sys
from pathlib import Path

import relate

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_vault_build import DIM_ROW, USE_ROW, review  # noqa: E402
from vault_build import build  # noqa: E402


def rows(vault: Path, statement: str, params: dict | None = None) -> list[dict]:
    conn = relate.connect(str(vault), read_only=True)
    try:
        return conn.execute(statement, params or {}).fetchall()
    finally:
        conn.close()


def test_generated_notes_round_trip_through_relate(tmp_path):
    vault = tmp_path / "vault"
    build(review(tmp_path, [USE_ROW, DIM_ROW]), vault)
    before = {p: p.read_bytes() for p in vault.rglob("*")if p.is_file()}
    links = rows(vault, "MATCH (r:Rule)-[x]->(t) RETURN r.name AS rule, type(x) AS rel, t.name AS target ORDER BY rule, rel")
    assert links == [
        {"rule": "TESTD-min-test-area-sf", "rel": "CITES", "target": "000-000-2"},
        {"rule": "TESTD-min-test-area-sf", "rel": "FOR_DISTRICT", "target": "TESTD"},
        {"rule": "TESTD-min-test-area-sf", "rel": "IN_SCENARIO", "target": "current"},
        {"rule": "TESTD-test-use-use", "rel": "CITES", "target": "000-000-1"},
        {"rule": "TESTD-test-use-use", "rel": "FOR_DISTRICT", "target": "TESTD"},
        {"rule": "TESTD-test-use-use", "rel": "FOR_USE", "target": "Test Use"},
        {"rule": "TESTD-test-use-use", "rel": "IN_SCENARIO", "target": "current"},
    ]
    assert rows(vault, "MATCH (r:Rule {name: 'TESTD-min-test-area-sf'}) RETURN r.value AS value, r.page AS page") == [{"value": 1234, "page": 902}]
    assert rows(vault, "MATCH (n) WHERE n.body IS NULL RETURN count(n) AS stubs") == [{"stubs": 0}]
    assert before == {p: p.read_bytes() for p in vault.rglob("*") if p.is_file()}, "a read-only open changed the vault"


# --- The real vault, generated from data/review and committed. ---
import csv  # noqa: E402
import subprocess  # noqa: E402

import pytest  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
VAULT = ROOT / "vault"
RULE_PATH = """
MATCH (d:District {name: $district})
MATCH (r:Rule)-[:FOR_DISTRICT]->(d), (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (r)-[:CITES]->(s:Section)
OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
RETURN d.name AS district, u.name AS use, r.kind AS kind, r.status AS status, r.metric AS metric,
       r.value AS value, r.page AS page, r.condition_section AS condition_section, collect(s.name) AS sections
"""


def cited(row: dict) -> list[str]:
    """Sections a checked row should cite: its table, plus the standards section when it is limited."""
    extra = ["-".join(row["condition_section"].split("-")[:3])] if row.get("condition_section") else []
    return sorted([row["section"]] + extra)


def checked_rules() -> list[dict]:
    rows = []
    for sheet in ("rules-current.csv", "rules-commercial.csv"):
        with (ROOT / "data/review" / sheet).open(newline="") as f:
            rows += [{k: v.strip() for k, v in r.items()} for r in csv.DictReader(f)]
    return [r for r in rows if r["checked"].lower() in ("y", "yes") and (r["kind"] == "use" or r["value"])]


def known_lots() -> list[dict]:
    with (ROOT / "tests/fixtures/known_lots.csv").open(newline="") as f:
        return list(csv.DictReader(f))


def test_real_vault_passes_the_note_checker():
    from vault_check import check
    assert check(VAULT) == []


# The 18 boxes in table 295-505-2 that hold no single number. A value blanked by accident fails here.
EXPECTED_BLANK = sorted(
    [f"{d} {m}" for d in ("RS1", "RS2", "RS3", "RS4", "RS5", "RS6") for m in ("min_lot_area_attached_sf", "min_lot_width_attached_ft")]
    + [f"{d} min_lot_area_per_unit_sf" for d in ("RS1", "RS2", "RS3", "RS4", "RS5", "RM3")])


def test_only_the_known_blank_boxes_are_blank():
    with (ROOT / "data/review/rules-current.csv").open(newline="") as f:
        blank = sorted(f"{r['district']} {r['metric']}" for r in csv.DictReader(f) if r["kind"] == "dimension" and not r["value"].strip())
    assert blank == EXPECTED_BLANK


def test_rule_count_matches_checked_rows():
    assert rows(VAULT, "MATCH (r:Rule) RETURN count(r) AS n") == [{"n": len(checked_rules())}]


def test_every_rule_has_its_links():
    counts = rows(VAULT, """
        MATCH (r:Rule)
        OPTIONAL MATCH (r)-[:FOR_DISTRICT]->(d:District)
        OPTIONAL MATCH (r)-[:IN_SCENARIO]->(sc:Scenario)
        OPTIONAL MATCH (r)-[:CITES]->(s:Section)
        OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
        RETURN r.name AS rule, r.kind AS kind, count(DISTINCT d) AS d, count(DISTINCT sc) AS sc,
               count(DISTINCT s) AS s, count(DISTINCT u) AS u, r.status AS status
    """)
    assert len(counts) == len(checked_rules())
    bad = [c for c in counts if (c["d"], c["sc"], c["s"]) != (1, 1, 2 if c["status"] == "limited" else 1)
           or c["u"] != (1 if c["kind"] == "use" else 0)]
    assert bad == []


def test_no_stub_nodes():
    assert rows(VAULT, "MATCH (n) WHERE n.body IS NULL RETURN count(n) AS stubs") == [{"stubs": 0}]


@pytest.mark.parametrize("lot", known_lots(), ids=lambda lot: f"{lot['district']}-{lot['taxkey']}")
def test_rule_path_for_known_lots(lot):
    got = rows(VAULT, RULE_PATH, {"district": lot["district"]})
    want = [r for r in checked_rules() if r["district"] == lot["district"]]
    assert want, "no checked rows for this district"

    def key(r: dict) -> tuple:
        return (r["use"] or "", r["kind"], r["metric"] or "")

    got_n = sorted(({"use": g["use"] or "", "kind": g["kind"], "status": g["status"] or "", "metric": g["metric"] or "",
                     "value": "" if g["value"] is None else str(g["value"]), "page": str(g["page"]),
                     "condition_section": g["condition_section"] or "", "sections": sorted(g["sections"])}
                    for g in got), key=key)
    want_n = sorted(({**{k: r[k] for k in ("use", "kind", "status", "metric", "value", "page", "condition_section")},
                      "sections": cited(r)} for r in want), key=key)
    assert got_n == want_n
    assert all(g["sections"] for g in got_n)


def test_opening_the_vault_changed_no_file():
    rows(VAULT, "MATCH (n) RETURN count(n) AS n")
    out = subprocess.run(["git", "status", "--porcelain", "--", "vault"], cwd=ROOT, capture_output=True, text=True).stdout
    assert out == ""
