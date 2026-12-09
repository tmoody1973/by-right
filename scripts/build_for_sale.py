"""City lots listed for sale, read from the saved Home Building Sites page.

The page gives street addresses only: no tax keys and no prices. A listing is attached to a lot
only when its address belongs to exactly one covered lot. Nothing is guessed for the rest.

Run: .venv/bin/python scripts/build_for_sale.py   (after build_parcels.py)
"""
import json
import re
import sys
from pathlib import Path

import pandas as pd

from build_parcels import check_source

FOR_SALE_READ = "2026-12-09"
FOR_SALE_SHA256 = "76ef9fb83a297787040a93b27d93232968b3f75c4dc60cde63804a9927ddf7d2"
FOR_SALE_URL = "https://city.milwaukee.gov/dcd/city-real-estate/homebuildingsites"
SOURCE, OUT = Path("data/raw/city/for-sale/home-building-sites.md"), Path("data/build")

DIRECTIONS = {"NORTH": "N", "SOUTH": "S", "EAST": "E", "WEST": "W"}
# MPROP's two-letter street types.
STREET_TYPES = {"STREET": "ST", "AVENUE": "AV", "PLACE": "PL", "BOULEVARD": "BL", "DRIVE": "DR", "COURT": "CT",
                "LANE": "LA", "ROAD": "RD", "TERRACE": "TR", "WAY": "WA", "PARKWAY": "PK", "CIRCLE": "CI"}
LISTING = re.compile(r"^\* (\d[\w-]*\s.+?)(-\s*Pending)?\s*$", re.IGNORECASE)


def _mprop_address(listed: str) -> str:
    """'3306-08 North Richards Street' -> '3306 N RICHARDS ST', the way MPROP writes it."""
    words = listed.upper().replace(".", "").split()
    words[0] = words[0].split("-")[0]
    if len(words) > 1:
        words[1] = DIRECTIONS.get(words[1], words[1])
    words[-1] = STREET_TYPES.get(words[-1], words[-1])
    return " ".join(words)


def listings(page: str) -> list[dict]:
    found = (LISTING.match(line) for line in page.splitlines())
    return [{"listed": m.group(1).strip(), "address": _mprop_address(m.group(1)), "pending": bool(m.group(2))} for m in found if m]


def for_sale_rows(page: str, parcels: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    listed = listings(page)
    by_address = parcels.groupby("address")["taxkey"].agg(list).to_dict()
    rows, shared, missing = [], [], []
    for item in listed:
        keys = by_address.get(item["address"], [])
        if len(keys) == 1:
            rows.append({"taxkey": keys[0], "pending": item["pending"], "listed": item["listed"]})
        else:
            (shared if keys else missing).append(item["listed"])
    stats = {"listed": len(listed), "pending": sum(i["pending"] for i in listed), "matched": len(rows),
             "pending_matched": sum(r["pending"] for r in rows), "shared_address": shared, "no_match": missing}
    return pd.DataFrame(rows, columns=["taxkey", "pending", "listed"]), stats


def main() -> None:
    check_source(SOURCE, FOR_SALE_SHA256, "FOR_SALE_READ and FOR_SALE_SHA256 in scripts/build_for_sale.py")
    parcels = pd.read_csv(OUT / "parcels.csv", dtype=str).rename(columns=lambda c: c.split(":")[0])
    rows, stats = for_sale_rows(SOURCE.read_text(), parcels)
    rows.to_csv(OUT / "for_sale.csv", index=False)
    report = {"read": FOR_SALE_READ, "url": FOR_SALE_URL, **stats}
    (OUT / "for_sale_report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    sys.exit(main())
