"""Validator tests: a malformed note must be reported before Relate opens the vault."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_vault_build import DIM_ROW, USE_ROW, review  # noqa: E402
from vault_build import build  # noqa: E402
from vault_check import check  # noqa: E402


def clean_vault(tmp_path: Path) -> Path:
    build(review(tmp_path, [USE_ROW, DIM_ROW]), tmp_path / "vault")
    return tmp_path / "vault"


def edit(path: Path, old: str, new: str) -> None:
    text = path.read_text()
    assert old in text
    path.write_text(text.replace(old, new))


def test_clean_vault_passes(tmp_path):
    assert check(clean_vault(tmp_path)) == []


def test_single_value_link_is_reported(tmp_path):
    vault = clean_vault(tmp_path)
    edit(vault / "Rule/TESTD-test-use-use.md", 'CITES:\n  - "[[Section/000-000-1]]"', 'CITES: "[[Section/000-000-1]]"')
    problems = check(vault)
    assert len(problems) == 1
    assert problems[0].startswith("Rule/TESTD-test-use-use.md") and "CITES" in problems[0] and "list" in problems[0]


def test_dangling_link_is_reported(tmp_path):
    vault = clean_vault(tmp_path)
    (vault / "Section/000-000-1.md").unlink()
    problems = check(vault)
    assert len(problems) == 1 and "Section/000-000-1" in problems[0] and problems[0].startswith("Rule/")


def test_rule_missing_a_link_key_is_reported(tmp_path):
    vault = clean_vault(tmp_path)
    edit(vault / "Rule/TESTD-min-test-area-sf.md", 'IN_SCENARIO:\n  - "[[Scenario/current]]"\n', "")
    problems = check(vault)
    assert len(problems) == 1 and "IN_SCENARIO" in problems[0]


def test_use_rule_missing_for_use_is_reported(tmp_path):
    vault = clean_vault(tmp_path)
    edit(vault / "Rule/TESTD-test-use-use.md", 'FOR_USE:\n  - "[[Use/Test Use]]"\n', "")
    assert any("FOR_USE" in p for p in check(vault))


def test_note_without_frontmatter_is_reported(tmp_path):
    vault = clean_vault(tmp_path)
    (vault / "Rule/broken.md").write_text("no frontmatter here\n")
    assert any(p.startswith("Rule/broken.md") for p in check(vault))
