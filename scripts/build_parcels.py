"""Residential parcels from the city's property file (MPROP) and parcel outlines.

Writes data/build/parcels.csv and in_district.csv for `relate import`.
Owner columns are never read from disk.

Run: python scripts/build_parcels.py
"""
import hashlib
import sys
from pathlib import Path

import numpy as np
import pandas as pd

# The zones whose rules are loaded. Lots in every other zone are kept too, under the code MPROP gives.
DISTRICTS = "RS1 RS2 RS3 RS4 RS5 RS6 RT1 RT2 RT3 RT4 RM1 RM2 RM3 RM4 RM5 RM6 RM7 RO1 RO2".split()
# MPROP documentation (fall 2024), exemption table, group "MUNICIPAL PROPERTY", pages 18-19.
MUNICIPAL_CODES = frozenset("480 490 500 510 520 530 540 550 570 571 660 720 750".split())
VACANT_LAND_USE = frozenset(("8880", "8885"))  # MPROP documentation pages 40 and 42
CONDO_LAND_USE = "8811"  # MPROP documentation: CONDOMINIUMS. LOT_AREA for these is not square feet (mostly 1 or a fraction); meaning unknown.
NAD27_GRID = "NAD27 to NAD83 (1)"  # EPSG's name for the US national grid (NADCON) between the 1927 and 1983 datums
OUTLINE_FACTOR = 10  # a recorded lot area more than this many times the mapped outline is treated as unreliable
# The download date shown with every answer. A different file is refused until both lines are updated.
MPROP_DOWNLOADED = "2026-12-08"
MPROP_SHA256 = "5f9fe31278ef3f07f4d04c7cee67dee2f90f8fbbd2991d665ef66df766b32a33"
MPROP_COLUMNS = ["TAXKEY", "ZONING", "HOUSE_NR_LO", "SDIR", "STREET", "STTYPE", "LOT_AREA", "LAND_USE",
                 "C_A_EXM_TYPE", "NR_UNITS",
                 # MPROP documentation pages 6-7: the City Assessor's current values and the year they refer to.
                 "C_A_LAND", "C_A_IMPRV", "C_A_TOTAL", "C_A_EXM_TOTAL", "YR_ASSMT"]
RAW, OUT = Path("data/raw/city"), Path("data/build")


def _whole(series: pd.Series, below_one_is_missing: bool = False) -> pd.Series:
    numbers = pd.to_numeric(series.str.strip(), errors="coerce")
    if below_one_is_missing:
        numbers = numbers.where(numbers >= 1)
    return numbers.round().astype("Int64")


def check_source(path: Path, expected_sha256: str, constants: str = "MPROP_DOWNLOADED and MPROP_SHA256 in scripts/build_parcels.py") -> None:
    actual = hashlib.sha256(path.read_bytes()).hexdigest()
    if actual != expected_sha256:
        raise ValueError(f"{path} is not the recorded download (sha256 {actual}). "
                         f"Update {constants} and data/raw/city/SOURCES.md.")


def parcel_rows(mprop: pd.DataFrame, centroids: pd.DataFrame) -> pd.DataFrame:
    m = mprop[MPROP_COLUMNS].fillna("").astype(str)
    district = m.ZONING.str.strip().str.upper()
    m = m[district != ""]  # a lot with no zoning code cannot be placed in a zone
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
        "assessed_land": _whole(m.C_A_LAND),
        "assessed_improvements": _whole(m.C_A_IMPRV),
        "assessed_total": _whole(m.C_A_TOTAL),
        "exempt_total": _whole(m.C_A_EXM_TOTAL),
        "assessment_year": _whole(m.YR_ASSMT),
    })
    cols = ["taxkey", "lat", "lon"] + (["outline_sf"] if "outline_sf" in centroids.columns else [])
    out = out.merge(centroids[cols], on="taxkey", how="left", validate="one_to_one").reset_index(drop=True)
    outline = pd.to_numeric(out["outline_sf"], errors="coerce") if "outline_sf" in out.columns else pd.Series(float("nan"), index=out.index)
    unreliable = (out.lot_area_sf.astype("Float64") > OUTLINE_FACTOR * outline).fillna(False).astype(bool)
    return out.assign(lot_area_sf=out.lot_area_sf.mask(unreliable), lot_area_unreliable=unreliable).drop(columns="outline_sf", errors="ignore")


def centroids(shp_path: Path) -> pd.DataFrame:
    """One WGS84 point inside each tax key's outline, and the outline's area in square feet."""
    import geopandas as gpd
    import pyproj
    from pyproj.transformer import TransformerGroup

    g = gpd.read_file(shp_path, columns=["Taxkey"])
    g = g[g.Taxkey.notna() & g.geometry.notna()]
    if g.Taxkey.duplicated().any():
        raise ValueError("parcel outlines repeat a tax key")
    # The outlines are in an old survey grid (NAD27, feet). The accurate conversion (about 2 m) needs a public
    # grid file from cdn.proj.org; without it PROJ silently falls back to one that is about 8 m off in Milwaukee.
    # The US grid is named on purpose: PROJ ranks a Canadian grid first, and that one ends partway across the city.
    pyproj.network.set_network_enabled(True)
    usable = [t for t in TransformerGroup(g.crs, "EPSG:4326", always_xy=True).transformers if NAD27_GRID in t.description]
    if not usable:
        raise RuntimeError(f"the '{NAD27_GRID}' conversion grid is not available; refusing to place lots with the 10 m fallback")
    inside = g.geometry.representative_point()  # always inside the lot, unlike the centre of an L-shaped or split lot
    lon, lat = usable[0].transform(inside.x.values, inside.y.values)
    if not (np.isfinite(lon).all() and np.isfinite(lat).all()):
        raise RuntimeError("some parcel outlines fall outside the conversion grid")
    return pd.DataFrame({"taxkey": g.Taxkey.str.strip().values, "lat": pd.Series(lat).round(6).values,
                         "lon": pd.Series(lon).round(6).values, "outline_sf": g.geometry.area.values})


def main() -> None:
    check_source(RAW / "mprop.csv", MPROP_SHA256)
    mprop = pd.read_csv(RAW / "mprop.csv", dtype=str, encoding="latin-1", usecols=MPROP_COLUMNS)
    rows = parcel_rows(mprop, centroids(RAW / "parcels/ParcelPolygonTax.shp"))
    OUT.mkdir(parents=True, exist_ok=True)
    rows.drop(columns=["district"]).rename(columns={
        "pid": "pid:ID(Parcel)", "taxkey": "taxkey:string", "address": "address:string", "lot_area_sf": "lot_area_sf:int",
        "land_use": "land_use:string", "vacant": "vacant:boolean", "city_owned": "city_owned:boolean", "condo": "condo:boolean",
        "exempt_code": "exempt_code:string", "units_existing": "units_existing:int", "lat": "lat:float", "lon": "lon:float",
        "lot_area_unreliable": "lot_area_unreliable:boolean",
        "assessed_land": "assessed_land:int", "assessed_improvements": "assessed_improvements:int", "assessed_total": "assessed_total:int",
        "exempt_total": "exempt_total:int", "assessment_year": "assessment_year:int",
    }).assign(**{"vacant:boolean": rows.vacant.map({True: "true", False: "false"}),
                 "city_owned:boolean": rows.city_owned.map({True: "true", False: "false"}),
                 "condo:boolean": rows.condo.map({True: "true", False: "false"}),
                 "lot_area_unreliable:boolean": rows.lot_area_unreliable.map({True: "true", False: "false"})}).to_csv(OUT / "parcels.csv", index=False)
    rows[["pid", "district"]].rename(columns={"pid": ":START_ID(Parcel)", "district": ":END_ID(District)"}).to_csv(
        OUT / "in_district.csv", index=False)
    rows[["taxkey", "district", "vacant", "city_owned", "condo", "lot_area_unreliable", "lot_area_sf"]].to_csv(OUT / "parcels_check.csv", index=False)
    print("parcels:", len(rows), "| per district:", rows.district.value_counts().sort_index().to_dict())
    print("vacant:", int(rows.vacant.sum()), "| city-owned:", int(rows.city_owned.sum()),
          "| vacant and city-owned:", int((rows.vacant & rows.city_owned).sum()),
          "| condo units:", int(rows.condo.sum()), "| lot area over 10x outline:", int(rows.lot_area_unreliable.sum()), "| no location:", int(rows.lat.isna().sum()), "| no lot area:", int(rows.lot_area_sf.isna().sum()),
          "| no units:", int(rows.units_existing.isna().sum()))


if __name__ == "__main__":
    sys.exit(main())
