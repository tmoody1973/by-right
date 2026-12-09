"""Building permits from the city's open data file, linked to residential parcels by street address.

Writes data/build/permits.csv, permit_on_parcel.csv and permits_report.json. A permit is linked only when
its address belongs to exactly one parcel in the build; the rest are counted, not guessed.

Run: python scripts/build_permits.py (after build_parcels.py)
"""
import json
import sys
from pathlib import Path

import pandas as pd

from build_parcels import check_source

PERMITS_DOWNLOADED = "2026-12-09"
PERMITS_SHA256 = "c3ff9d0965b024e437ae8f2d64cf7ede25fad5a1b27a6300883217b653111454"
SOURCE, OUT = Path("data/raw/city/permits/buildingpermits.csv"), Path("data/build")


def _address(series: pd.Series) -> pd.Series:
    return series.str.split(",").str[0].str.upper().str.split().str.join(" ")  # drops ", #101, MILWAUKEE, WI 53200"


def permit_rows(permits: pd.DataFrame, parcels: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    p = permits.rename(columns=str.strip).fillna("").astype(str)
    issued = p["Date Issued"].str[:10]
    stats: dict = {"rows": len(p), "through": issued.max()}
    p = p.assign(issued=issued).sort_values(["Record ID", "issued"]).drop_duplicates("Record ID")  # first issue of each permit
    stats["distinct"] = len(p)
    per_address = parcels.groupby("address").pid.agg(["first", "size"])
    hit = p.assign(address=_address(p["Address"])).join(per_address, on="address")
    stats["shared_address"] = int((hit["size"] > 1).sum())
    stats["no_match"] = int(hit["size"].isna().sum())
    hit = hit[hit["size"] == 1]
    stats["linked"] = len(hit)
    cost = pd.to_numeric(hit["Construction Total Cost"].str.strip(), errors="coerce")
    rows = pd.DataFrame({
        "record_id": hit["Record ID"].str.strip(),
        "permit_type": hit["Permit Type"].str.strip(),
        "new_construction": hit["Permit Type"].str.contains("New Construction"),
        "commercial": hit["Permit Type"].str.startswith("Commercial"),
        "use_of_building": hit["Use of Building"].str.strip(),
        "units_impact": hit["Dwelling units impact"].str.strip(),
        "opened": hit["Date Opened"].str[:10],
        "issued": hit["issued"],
        "cost": cost.where(cost > 0),
        "pid": hit["first"].astype("int64"),
    }).reset_index(drop=True)
    return rows, {k: stats[k] for k in ("rows", "distinct", "linked", "shared_address", "no_match", "through")}


def main() -> None:
    check_source(SOURCE, PERMITS_SHA256, "PERMITS_DOWNLOADED and PERMITS_SHA256 in scripts/build_permits.py")
    permits = pd.read_csv(SOURCE, dtype=str, lineterminator="\r", keep_default_na=False)
    parcels = pd.read_csv(OUT / "parcels.csv", usecols=["pid:ID(Parcel)", "address:string"], dtype={"address:string": str})
    rows, stats = permit_rows(permits, parcels.rename(columns={"pid:ID(Parcel)": "pid", "address:string": "address"}))
    flags = {c: rows[c].map({True: "true", False: "false"}) for c in ("new_construction", "commercial")}
    rows.drop(columns="pid").assign(**flags).rename(columns={
        "record_id": "record_id:ID(Permit)", "permit_type": "permit_type:string", "new_construction": "new_construction:boolean",
        "commercial": "commercial:boolean", "use_of_building": "use_of_building:string", "units_impact": "units_impact:string",
        "opened": "opened:date", "issued": "issued:date", "cost": "cost:float"}).to_csv(OUT / "permits.csv", index=False)
    rows[["record_id", "pid"]].rename(columns={"record_id": ":START_ID(Permit)", "pid": ":END_ID(Parcel)"}).to_csv(
        OUT / "permit_on_parcel.csv", index=False)
    stats = {"downloaded": PERMITS_DOWNLOADED, **stats, "new_construction": int(rows.new_construction.sum()),
             "added_units": int((rows.units_impact == "Added or Gained").sum())}
    (OUT / "permits_report.json").write_text(json.dumps(stats, indent=2) + "\n")
    print("permits:", stats)


if __name__ == "__main__":
    sys.exit(main())
