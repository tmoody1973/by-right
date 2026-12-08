"""Check vault notes before Relate opens them.

Relate refuses a whole vault when one note writes a link as a single value
instead of a list (Milestone 0, smoke test 2). This names the file first.

Run: python scripts/vault_check.py vault   (exit 1 if any problem)
"""
import re
import sys
from pathlib import Path

import yaml

LINK = re.compile(r"\[\[([^\]]+)\]\]")
RULE_LINKS = ("FOR_DISTRICT", "IN_SCENARIO", "CITES")


def _front(text: str) -> dict | None:
    parts = text.split("---\n", 2)
    if len(parts) < 3 or parts[0].strip():
        return None
    try:
        loaded = yaml.safe_load(parts[1]) or {}
    except yaml.YAMLError:
        return None
    return loaded if isinstance(loaded, dict) else None


def check(vault_dir: Path) -> list[str]:
    vault_dir = Path(vault_dir)
    problems: list[str] = []
    for note in sorted(vault_dir.glob("*/*.md")):
        rel = note.relative_to(vault_dir).as_posix()
        front = _front(note.read_text())
        if front is None:
            problems.append(f"{rel}: no readable frontmatter block")
            continue
        for key, value in front.items():
            if not key.isupper():  # an upper-case key is a link key
                continue
            if not isinstance(value, list):
                problems.append(f"{rel}: link key {key} must be a list, even with one item")
                continue
            for item in value:
                m = LINK.fullmatch(str(item))
                if not m:
                    problems.append(f"{rel}: {key} item {item!r} is not a [[Folder/Name]] link")
                elif not (vault_dir / f"{m.group(1)}.md").exists():
                    problems.append(f"{rel}: {key} points to {m.group(1)}, which has no note")
        if rel.startswith("Rule/"):
            required = RULE_LINKS + (("FOR_USE",) if front.get("kind") == "use" else ())
            problems.extend(f"{rel}: rule is missing link key {k}" for k in required if k not in front)
    return problems


if __name__ == "__main__":
    found = check(Path(sys.argv[1]))
    print("\n".join(found) or "vault ok")
    sys.exit(1 if found else 0)
