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
