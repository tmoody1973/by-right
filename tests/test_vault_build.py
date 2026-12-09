"""Generator tests. All values here are fake on purpose (district TESTD, value 1234)."""
import csv
import sys
from pathlib import Path

import pytest
import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from vault_build import build, rule_name  # noqa: E402

RULE_FIELDS = "district,use,kind,status,metric,value,unit,section,page,condition_section,condition,note,checked".split(",")
LIMITED_ROW = dict(district="TESTD", use="Test Use", kind="use", status="limited", section="000-000-1", page="901",
                   condition_section="000-000-2-a-1", condition="A fake condition: not more than 99 widgets.", checked="yes")
USE_ROW = dict(district="TESTD", use="Test Use", kind="use", status="permitted", section="000-000-1", page="901", checked="yes")
DIM_ROW = dict(district="TESTD", use="", kind="dimension", metric="min_test_area_sf", value="1234", unit="sf",
               section="000-000-2", page="902", checked="yes")


def write_csv(path: Path, fields: list[str], rows: list[dict]) -> None:
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows({**{k: "" for k in fields}, **r} for r in rows)


def review(tmp_path: Path, rules: list[dict]) -> Path:
    d = tmp_path / "review"
    d.mkdir(exist_ok=True)
    write_csv(d / "rules-current.csv", RULE_FIELDS, rules)
    write_csv(d / "uses.csv", "use,definition,section,page,note,checked".split(","),
              [dict(use="Test Use", definition="A fake use for tests.", section="000-000-0", page="900", checked="yes")])
    write_csv(d / "sections.csv", "section,title,summary,page,note,checked".split(","),
              [dict(section=s, title=f"FAKE TITLE {s}", summary="Fake summary.", page="900", checked="yes")
               for s in ("000-000-1", "000-000-2")])
    return d


def front(path: Path) -> dict:
    return yaml.safe_load(path.read_text().split("---")[1])


def test_only_checked_rows_become_notes(tmp_path):
    rules = [USE_ROW, DIM_ROW, {**DIM_ROW, "metric": "min_other_ft", "checked": ""}]
    counts = build(review(tmp_path, rules), tmp_path / "vault")
    assert len(list((tmp_path / "vault/Rule").glob("*.md"))) == 2
    assert counts["Rule"] == 2


@pytest.mark.parametrize("mark,notes", [(" YES ", 1), ("y", 1), ("Y", 1), ("no", 0), ("n", 0), ("maybe", 0), ("", 0)])
def test_checked_is_read_loosely(tmp_path, mark, notes):
    build(review(tmp_path, [DIM_ROW, {**USE_ROW, "checked": mark}]), tmp_path / "vault")
    assert len(list((tmp_path / "vault/Rule").glob("*-use.md"))) == notes


def test_missing_review_folder_is_refused_and_vault_kept(tmp_path):
    vault = tmp_path / "vault"
    build(review(tmp_path, [USE_ROW]), vault)
    with pytest.raises(ValueError, match="rules-current.csv"):
        build(tmp_path / "nope", vault)
    assert (vault / "Rule/TESTD-test-use-use.md").exists()


def test_no_checked_rule_rows_is_refused_and_vault_kept(tmp_path):
    vault = tmp_path / "vault"
    build(review(tmp_path, [USE_ROW]), vault)
    with pytest.raises(ValueError, match="no checked rows"):
        build(review(tmp_path, [{**USE_ROW, "checked": ""}]), vault)
    assert (vault / "Rule/TESTD-test-use-use.md").exists()


@pytest.mark.parametrize("row", [{**USE_ROW, "district": "TE/ST"}, {**USE_ROW, "use": "Test/Use"}])
def test_slash_in_a_name_is_refused_and_vault_kept(tmp_path, row):
    vault = tmp_path / "vault"
    build(review(tmp_path, [USE_ROW]), vault)
    d = review(tmp_path, [row])
    if row["use"] == "Test/Use":
        write_csv(d / "uses.csv", "use,definition,section,page,note,checked".split(","),
                  [dict(use="Test/Use", definition="Fake.", section="000-000-0", page="900", checked="yes")])
    with pytest.raises(ValueError, match="/"):
        build(d, vault)
    assert (vault / "Rule/TESTD-test-use-use.md").exists()


def test_links_are_lists(tmp_path):
    build(review(tmp_path, [USE_ROW]), tmp_path / "vault")
    fm = front(next((tmp_path / "vault/Rule").glob("*.md")))
    assert fm["FOR_DISTRICT"] == ["[[District/TESTD]]"]
    assert fm["FOR_USE"] == ["[[Use/Test Use]]"]
    assert fm["IN_SCENARIO"] == ["[[Scenario/current]]"]
    assert fm["CITES"] == ["[[Section/000-000-1]]"]


def test_checked_row_with_blank_value_makes_no_note_and_is_counted(tmp_path):
    counts = build(review(tmp_path, [USE_ROW, {**DIM_ROW, "value": ""}]), tmp_path / "vault")
    assert [p.name for p in (tmp_path / "vault/Rule").glob("*.md")] == ["TESTD-test-use-use.md"]
    assert counts["Rule"] == 1 and counts["skipped_blank"] == 1


@pytest.mark.parametrize("field", ["section", "page"])
def test_missing_section_or_page_is_refused(tmp_path, field):
    with pytest.raises(ValueError, match=field):
        build(review(tmp_path, [{**USE_ROW, field: ""}]), tmp_path / "vault")


def test_use_row_has_status_and_no_value(tmp_path):
    build(review(tmp_path, [USE_ROW]), tmp_path / "vault")
    fm = front(next((tmp_path / "vault/Rule").glob("*.md")))
    assert fm["status"] == "permitted" and fm["kind"] == "use"
    assert "value" not in fm and "metric" not in fm


def test_use_row_without_a_use_is_refused(tmp_path):
    with pytest.raises(ValueError, match="use"):
        build(review(tmp_path, [{**USE_ROW, "use": ""}]), tmp_path / "vault")


def test_value_is_a_number(tmp_path):
    build(review(tmp_path, [DIM_ROW]), tmp_path / "vault")
    fm = front(next((tmp_path / "vault/Rule").glob("*.md")))
    assert fm["value"] == 1234 and isinstance(fm["value"], int)
    assert fm["page"] == 902 and fm["unit"] == "sf" and fm["metric"] == "min_test_area_sf"


def test_non_numeric_value_is_refused(tmp_path):
    with pytest.raises(ValueError, match="value"):
        build(review(tmp_path, [{**DIM_ROW, "value": "about 1200"}]), tmp_path / "vault")


def test_district_wide_dimension_has_no_use_link(tmp_path):
    build(review(tmp_path, [DIM_ROW]), tmp_path / "vault")
    fm = front(next((tmp_path / "vault/Rule").glob("*.md")))
    assert "FOR_USE" not in fm and fm["FOR_DISTRICT"] == ["[[District/TESTD]]"]


def test_names_with_spaces_and_capitals(tmp_path):
    build(review(tmp_path, [USE_ROW]), tmp_path / "vault")
    assert (tmp_path / "vault/Use/Test Use.md").exists()
    name = rule_name("TESTD", "Test Use", "use", "", "current")
    assert name == "TESTD-test-use-use" and (tmp_path / f"vault/Rule/{name}.md").exists()
    assert rule_name("TESTD", "", "dimension", "min_test_area_sf", "proposed") == "TESTD-min-test-area-sf-proposed"


def test_referenced_notes_exist(tmp_path):
    vault = tmp_path / "vault"
    build(review(tmp_path, [USE_ROW, DIM_ROW]), vault)
    for note in (vault / "Rule").glob("*.md"):
        for key, links in front(note).items():
            if key.isupper():
                for link in links:
                    assert (vault / f"{link[2:-2]}.md").exists(), link


def test_rule_citing_an_unchecked_section_is_refused(tmp_path):
    with pytest.raises(ValueError, match="999-999-9"):
        build(review(tmp_path, [{**USE_ROW, "section": "999-999-9"}]), tmp_path / "vault")


def test_idempotent(tmp_path):
    d, vault = review(tmp_path, [USE_ROW, DIM_ROW]), tmp_path / "vault"
    build(d, vault)
    first = {p.relative_to(vault): p.read_bytes() for p in vault.rglob("*.md")}
    build(d, vault)
    assert first == {p.relative_to(vault): p.read_bytes() for p in vault.rglob("*.md")}


def test_unchecking_removes_note(tmp_path):
    vault = tmp_path / "vault"
    build(review(tmp_path, [USE_ROW, DIM_ROW]), vault)
    build(review(tmp_path, [USE_ROW, {**DIM_ROW, "checked": ""}]), vault)
    assert [p.name for p in (vault / "Rule").glob("*.md")] == ["TESTD-test-use-use.md"]


def test_unknown_status_is_refused(tmp_path):
    with pytest.raises(ValueError, match="status"):
        build(review(tmp_path, [{**USE_ROW, "status": "allowed"}]), tmp_path / "vault")


def test_limited_rule_cites_the_standards_section_and_carries_its_condition(tmp_path):
    build(review(tmp_path, [LIMITED_ROW]), tmp_path / "vault")
    note = tmp_path / "vault/Rule/TESTD-test-use-use.md"
    fm = front(note)
    assert fm["CITES"] == ["[[Section/000-000-1]]", "[[Section/000-000-2]]"]
    assert fm["condition_section"] == "000-000-2-a-1"
    assert 'Condition (s. 000-000-2-a-1): "A fake condition: not more than 99 widgets."' in note.read_text()


def test_limited_rule_with_a_reference_but_no_quote_says_where_to_look(tmp_path):
    build(review(tmp_path, [{**LIMITED_ROW, "condition": ""}]), tmp_path / "vault")
    text = (tmp_path / "vault/Rule/TESTD-test-use-use.md").read_text()
    assert "Conditions are in s. 000-000-2-a-1." in text and "Condition (s." not in text


def test_limited_rule_without_condition_section_is_refused(tmp_path):
    with pytest.raises(ValueError, match="condition_section"):
        build(review(tmp_path, [{**LIMITED_ROW, "condition_section": ""}]), tmp_path / "vault")


def test_condition_on_a_rule_that_is_not_limited_is_refused(tmp_path):
    with pytest.raises(ValueError, match="condition"):
        build(review(tmp_path, [{**USE_ROW, "condition_section": "000-000-2-a-1"}]), tmp_path / "vault")
