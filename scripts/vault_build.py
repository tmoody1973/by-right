"""Turn checked review rows into vault notes. No Relate calls.

Only rows with `checked = yes` (or `y`) become notes. A checked lot-standard row with
no value makes no note and is listed on stderr. Every row is validated before any
file is written, so a bad row leaves the vault untouched.

Run: python scripts/vault_build.py data/review vault
"""
import csv
import json
import re
import sys
from pathlib import Path

STATUSES = ("permitted", "limited", "special", "prohibited")
FOLDERS = ("District", "Use", "Scenario", "Section", "Rule")


def _checked(review_dir: Path, name: str) -> list[dict]:
    path = review_dir / name
    if not path.exists():
        return []
    with path.open(newline="") as f:
        rows = [{k: (v or "").strip() for k, v in r.items()} for r in csv.DictReader(f)]
    return [r for r in rows if r["checked"].lower() in ("yes", "y")]


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def rule_name(district: str, use: str, kind: str, metric: str, scenario: str) -> str:
    parts = [district, _slug(use), "use" if kind == "use" else _slug(metric)]
    if scenario != "current":
        parts.append(scenario)
    return "-".join(p for p in parts if p)


def _scalar(value: object) -> str:
    if isinstance(value, int):
        return str(value)
    # Plain when safe, otherwise a double-quoted string (JSON strings are valid YAML).
    return value if re.fullmatch(r"[A-Za-z][A-Za-z0-9_ -]*", value) else json.dumps(value, ensure_ascii=False)


def _note(front: dict, body: str) -> str:
    lines = ["---"]
    for key, value in front.items():
        if isinstance(value, list):  # links are always lists, even with one item (decision 001)
            lines.append(f"{key}:")
            lines.extend(f'  - "[[{target}]]"' for target in value)
        else:
            lines.append(f"{key}: {_scalar(value)}")
    return "\n".join(lines + ["---", body, ""])


def _int(row: dict, field: str, where: str) -> int:
    if not re.fullmatch(r"\d+", row[field]):
        raise ValueError(f"{where}: {field} must be a whole number, got {row[field]!r}")
    return int(row[field])


def _rule(row: dict, scenario: str, uses: set[str], sections: set[str]) -> tuple[str, str]:
    where = f"rule row {row['district']} / {row['use'] or '(no use)'} / {row['metric'] or row['kind']}"
    for field in ("district", "section", "page"):
        if not row[field]:
            raise ValueError(f"{where}: {field} is blank")
    if "/" in row["district"] or "/" in row["use"]:
        raise ValueError(f"{where}: a name cannot contain / (it becomes a file name and a link)")
    if row["use"] and row["use"] not in uses:
        raise ValueError(f"{where}: use {row['use']!r} has no checked row in uses.csv")
    front: dict = {"kind": row["kind"]}
    cites = [row["section"]]
    if row["kind"] == "use":
        if not row["use"]:
            raise ValueError(f"{where}: a use rule needs a use")
        if row["status"] not in STATUSES:
            raise ValueError(f"{where}: status must be one of {STATUSES}, got {row['status']!r}")
        front["status"] = row["status"]
        body = f"{row['use']} in {row['district']}: {row['status']} use."
        ref, quote = row.get("condition_section", ""), row.get("condition", "")
        if row["status"] == "limited":
            if not ref:
                raise ValueError(f"{where}: a limited rule needs a condition_section saying where its standard is")
            cites.append("-".join(ref.split("-")[:3]))  # 295-503-2-b-2 is a paragraph of section 295-503-2
            front["condition_section"] = ref
            body += f'\nCondition (s. {ref}): "{quote}"' if quote else f"\nConditions are in s. {ref}."
        elif ref or quote:
            raise ValueError(f"{where}: condition is only for a limited rule")
    elif row["kind"] == "dimension":
        if not row["metric"] or not row["unit"]:
            raise ValueError(f"{where}: a dimension rule needs a metric and a unit")
        front.update(metric=row["metric"], value=_int(row, "value", where), unit=row["unit"])
        body = f"{row['metric']} in {row['district']}: {row['value']} {row['unit']}."
    else:
        raise ValueError(f"{where}: kind must be use or dimension, got {row['kind']!r}")
    front["page"] = _int(row, "page", where)
    front["FOR_DISTRICT"] = [f"District/{row['district']}"]
    if row["use"]:
        front["FOR_USE"] = [f"Use/{row['use']}"]
    front["IN_SCENARIO"] = [f"Scenario/{scenario}"]
    for section in cites:
        if section not in sections:
            raise ValueError(f"{where}: section {section} has no checked row in sections.csv")
    front["CITES"] = [f"Section/{section}" for section in cites]
    name = rule_name(row["district"], row["use"], row["kind"], row["metric"], scenario)
    return f"Rule/{name}.md", _note(front, body)


def build(review_dir: Path, vault_dir: Path, scenario: str = "current") -> dict[str, int]:
    review_dir, vault_dir = Path(review_dir), Path(vault_dir)
    if not (review_dir / f"rules-{scenario}.csv").exists():
        raise ValueError(f"{review_dir / f'rules-{scenario}.csv'} not found")
    rules = _checked(review_dir, f"rules-{scenario}.csv")
    if scenario == "current":  # current law is drafted one subchapter per sheet
        rules += _checked(review_dir, "rules-commercial.csv")
    if not rules:
        raise ValueError(f"rules-{scenario}.csv has no checked rows; refusing to empty the vault")
    use_rows = _checked(review_dir, "uses.csv")
    section_rows = _checked(review_dir, "sections.csv") + _checked(review_dir, "sections-commercial.csv")
    notes: dict[str, str] = {f"Scenario/{scenario}.md": _note({}, f"Scenario: {scenario}.")}
    for r in use_rows:
        where = f"uses.csv row {r['use']!r}"
        if not r["use"] or not r["definition"] or not r["section"]:
            raise ValueError(f"{where}: use, definition and section are required")
        if "/" in r["use"]:
            raise ValueError(f"{where}: a name cannot contain / (it becomes a file name and a link)")
        notes[f"Use/{r['use']}.md"] = _note({"section": r["section"], "page": _int(r, "page", where)}, r["definition"])
    for r in section_rows:
        where = f"sections.csv row {r['section']!r}"
        if not r["section"] or not r["title"] or not r["summary"]:
            raise ValueError(f"{where}: section, title and summary are required")
        notes[f"Section/{r['section']}.md"] = _note({"title": r["title"], "page": _int(r, "page", where)}, r["summary"])
    uses, sections = {r["use"] for r in use_rows}, {r["section"] for r in section_rows}
    skipped = []  # checked dimension rows with no value: confirmed "no number here", so no rule is made
    for r in sorted(rules, key=lambda r: (r["district"], r["use"], r["kind"], r["metric"])):
        if r["kind"] == "dimension" and not r["value"]:
            skipped.append(f"{r['district']} {r['metric']}")
            continue
        path, text = _rule(r, scenario, uses, sections)
        if path in notes:
            raise ValueError(f"two checked rows produce the same note: {path}")
        notes[path] = text
        notes[f"District/{r['district']}.md"] = _note({"family": r["district"][:2]}, f"Zoning district {r['district']}.")
    # Everything validated; now write, and remove generated notes no checked row backs.
    for folder in FOLDERS:
        (vault_dir / folder).mkdir(parents=True, exist_ok=True)
        for stale in (vault_dir / folder).glob("*.md"):
            # ponytail: one scenario per run owns Rule/ and Scenario/; scope deletion by scenario when `proposed` lands (Milestone 5)
            if f"{folder}/{stale.name}" not in notes:
                stale.unlink()
    for path, text in notes.items():
        (vault_dir / path).write_text(text)
    if skipped:
        print(f"{len(skipped)} checked rows have no value and made no rule: {', '.join(skipped)}", file=sys.stderr)
    return {**{folder: sum(p.startswith(folder + "/") for p in notes) for folder in FOLDERS}, "skipped_blank": len(skipped)}


if __name__ == "__main__":
    try:
        print(build(Path(sys.argv[1]), Path(sys.argv[2])))
    except ValueError as e:
        sys.exit(f"vault not changed: {e}")
