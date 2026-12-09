"""Residential parcels from the city's property file (MPROP) and parcel outlines.

Writes data/build/parcels.csv and in_district.csv for `relate import`.
Owner columns are never read from disk.

Run: python scripts/build_parcels.py
"""
import sys
from pathlib import Path

import pandas as pd

DISTRICTS = "RS1 RS2 RS3 RS4 RS5 RS6 RT1 RT2 RT3 RT4 RM1 RM2 RM3 RM4 RM5 RM6 RM7 RO1 RO2".split()
# MPROP documentation (fall 2024), exemption table, group "MUNICIPAL PROPERTY", pages 18-19.
MUNICIPAL_CODES = frozenset("480 490 500 510 520 530 540 550 570 571 660 720 750".split())
VACANT_LAND_USE = frozenset(("8880", "8885"))  # MPROP documentation pages 40 and 42
CONDO_LAND_USE = "8811"  # MPROP documentation: CONDOMINIUMS. LOT_AREA for these holds a share of the building, not square feet.
MPROP_COLUMNS = ["TAXKEY", "ZONING", "HOUSE_NR_LO", "SDIR", "STREET", "STTYPE", "LOT_AREA", "LAND_USE",
                 "C_A_EXM_TYPE", "NR_UNITS"]
RAW, OUT = Path("data/raw/city"), Path("data/build")


def _whole(series: pd.Series, below_one_is_missing: bool = False) -> pd.Series:
    numbers = pd.to_numeric(series.str.strip(), errors="coerce")
    if below_one_is_missing:
        numbers = numbers.where(numbers >= 1)
    return numbers.round().astype("Int64")


def parcel_rows(mprop: pd.DataFrame, centroids: pd.DataFrame) -> pd.DataFrame:
    m = mprop[MPROP_COLUMNS].fillna("").astype(str)
    district = m.ZONING.str.strip().str.upper()
    m = m[district.isin(DISTRICTS)]
    taxkey = m.TAXKEY.str.strip()
    if not taxkey.str.fullmatch(r"\d{10}").all() or taxkey.duplicated().any():
        raise ValueError("tax keys must be 10 digits and unique")
    code = m.C_A_EXM_TYPE.str.strip()
    condo = m.LAND_USE.str.strip() == CONDO_LAND_USE
    out = pd.DataFrame({
        "pid": taxkey.astype("int64"),
        "taxkey": taxkey,
        "district": district[m.index],
        "address": (m.HOUSE_NR_LO.str.strip() + " " + m.SDIR.str.strip() + " " + m.STREET.str.strip() + " "
                    + m.STTYPE.str.strip()).str.split().str.join(" "),
        "lot_area_sf": _whole(m.LOT_AREA, below_one_is_missing=True).mask(condo),
        "condo": condo,
        "land_use": m.LAND_USE.str.strip(),
        "vacant": m.LAND_USE.str.strip().isin(VACANT_LAND_USE),
        "city_owned": code.isin(MUNICIPAL_CODES),
        "exempt_code": code,
        "units_existing": _whole(m.NR_UNITS),
    })
    return out.merge(centroids[["taxkey", "lat", "lon"]], on="taxkey", how="left", validate="one_to_one").reset_index(drop=True)


def centroids(shp_path: Path) -> pd.DataFrame:
    """One WGS84 point per tax key: the centre of its largest outline."""
    import geopandas as gpd

    g = gpd.read_file(shp_path, columns=["Taxkey"])
    g = g[g.Taxkey.notna() & g.geometry.notna()]
    g = g.assign(area=g.geometry.area).sort_values("area", ascending=False).drop_duplicates("Taxkey")
    points = g.geometry.centroid.to_crs("EPSG:4326")  # centre taken in the file's flat projection, then converted
    return pd.DataFrame({"taxkey": g.Taxkey.str.strip().values, "lat": points.y.round(6).values, "lon": points.x.round(6).values})


def main() -> None:
    mprop = pd.read_csv(RAW / "mprop.csv", dtype=str, encoding="latin-1", usecols=MPROP_COLUMNS)
    rows = parcel_rows(mprop, centroids(RAW / "parcels/ParcelPolygonTax.shp"))
    OUT.mkdir(parents=True, exist_ok=True)
    rows.drop(columns="district").rename(columns={
        "pid": "pid:ID(Parcel)", "taxkey": "taxkey:string", "address": "address:string", "lot_area_sf": "lot_area_sf:int",
        "land_use": "land_use:string", "vacant": "vacant:boolean", "city_owned": "city_owned:boolean", "condo": "condo:boolean",
        "exempt_code": "exempt_code:string", "units_existing": "units_existing:int", "lat": "lat:float", "lon": "lon:float",
    }).assign(**{"vacant:boolean": rows.vacant.map({True: "true", False: "false"}),
                 "city_owned:boolean": rows.city_owned.map({True: "true", False: "false"}),
                 "condo:boolean": rows.condo.map({True: "true", False: "false"})}).to_csv(OUT / "parcels.csv", index=False)
    rows[["pid", "district"]].rename(columns={"pid": ":START_ID(Parcel)", "district": ":END_ID(District)"}).to_csv(
        OUT / "in_district.csv", index=False)
    rows[["taxkey", "district", "vacant", "city_owned", "condo", "lot_area_sf"]].to_csv(OUT / "parcels_check.csv", index=False)
    print("parcels:", len(rows), "| per district:", rows.district.value_counts().sort_index().to_dict())
    print("vacant:", int(rows.vacant.sum()), "| city-owned:", int(rows.city_owned.sum()),
          "| vacant and city-owned:", int((rows.vacant & rows.city_owned).sum()),
          "| condo units:", int(rows.condo.sum()), "| no location:", int(rows.lat.isna().sum()), "| no lot area:", int(rows.lot_area_sf.isna().sum()),
          "| no units:", int(rows.units_existing.isna().sum()))


if __name__ == "__main__":
    sys.exit(main())
