"""Build cookbook/sample-store: the full law graph plus the lots inside one small box of the city.

Uses the same build files and the same import and index steps as the real store, so recipes and app
cannot drift apart. Run after `make build`: python scripts/build_sample.py
"""
import json
import shutil
import sys
import tempfile
from pathlib import Path

import pandas as pd

from build_store import BUILD, add_points_and_indexes, import_csvs, swap

# About 2,000 lots with some City for-sale lots among them. No neighborhood name is claimed: no boundary file is loaded.
BOX = {"south": 43.055, "north": 43.067, "west": -87.970, "east": -87.954}
STORE, REPORT = Path("cookbook/sample-store"), Path("cookbook/sample-report.json")


def filter_build(build: Path, out: Path) -> dict:
    """Copy the build files into `out`, keeping only rows that belong to lots inside the box."""
    parcels = pd.read_csv(build / "parcels.csv", dtype=str, keep_default_na=False)
    lat, lon = pd.to_numeric(parcels["lat:float"], errors="coerce"), pd.to_numeric(parcels["lon:float"], errors="coerce")
    parcels = parcels[(lat >= BOX["south"]) & (lat < BOX["north"]) & (lon >= BOX["west"]) & (lon < BOX["east"])]
    pids, keys = set(parcels["pid:ID(Parcel)"]), set(parcels["taxkey:string"])
    parcels.to_csv(out / "parcels.csv", index=False)

    def keep(name: str, column: str, wanted: set) -> pd.DataFrame:
        rows = pd.read_csv(build / name, dtype=str, keep_default_na=False)
        rows = rows[rows[column].isin(wanted)]
        rows.to_csv(out / name, index=False)
        return rows

    districts = keep("in_district.csv", ":START_ID(Parcel)", pids)
    on_parcel = keep("permit_on_parcel.csv", ":END_ID(Parcel)", pids)
    permits = keep("permits.csv", "record_id:ID(Permit)", set(on_parcel[":START_ID(Permit)"]))
    for_sale = keep("for_sale.csv", "taxkey", keys)
    keep("parcels_check.csv", "taxkey", keys)
    for name in ("permits_report.json", "for_sale_report.json"):
        shutil.copy(build / name, out / name)
    shutil.copytree(build / "law", out / "law")
    return {"box": BOX, "parcels": len(parcels), "per_district": districts[":END_ID(District)"].value_counts().sort_index().to_dict(),
            "for_sale": len(for_sale), "permits": len(permits)}


def main() -> None:
    tmp_store = STORE.with_name(STORE.name + ".tmp")
    shutil.rmtree(tmp_store, ignore_errors=True)
    with tempfile.TemporaryDirectory() as scratch:
        try:
            report = filter_build(BUILD, Path(scratch))
            import_csvs(Path(scratch), tmp_store)
            add_points_and_indexes(tmp_store, Path(scratch))
        except Exception:
            shutil.rmtree(tmp_store, ignore_errors=True)
            raise
    STORE.parent.mkdir(exist_ok=True)
    swap(tmp_store, STORE)
    report["store_bytes"] = sum(f.stat().st_size for f in STORE.rglob("*") if f.is_file())
    REPORT.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    sys.exit(main())
