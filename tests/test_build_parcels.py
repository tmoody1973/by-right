"""Parcel row tests on fake parcels. No real city data here."""
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_parcels import parcel_rows  # noqa: E402


def mprop(**overrides) -> pd.DataFrame:
    base = dict(TAXKEY="0000000042", ZONING="RT4", HOUSE_NR_LO="123", SDIR="N", STREET="FAKE", STTYPE="ST",
                LOT_AREA="4800", LAND_USE="1110", C_A_EXM_TYPE="", NR_UNITS="2", OWNER_NAME_1="SOMEONE PRIVATE",
                C_A_LAND="19400", C_A_IMPRV="178600", C_A_TOTAL="198000", C_A_EXM_TOTAL="0", YR_ASSMT="2026")
    rows = [dict(base), {**base, "TAXKEY": "1234567890", **overrides}]
    return pd.DataFrame(rows)


CENTROIDS = pd.DataFrame([dict(taxkey="0000000042", lat=43.01, lon=-87.95)])


def second(**overrides) -> pd.Series:
    out = parcel_rows(mprop(**overrides), CENTROIDS)
    return out[out.taxkey == "1234567890"].iloc[0]


def test_leading_zero_taxkey_is_kept_and_pid_is_a_unique_number():
    out = parcel_rows(mprop(), CENTROIDS)
    assert list(out.taxkey) == ["0000000042", "1234567890"]
    assert list(out.pid) == [42, 1234567890]


def test_zoning_is_matched_ignoring_spaces_and_case():
    assert second(ZONING=" rt4 ").district == "RT4"


def test_lots_in_every_zone_are_kept_under_the_code_mprop_gives():
    # Zones whose rules are not loaded are still lots people look up; their code is carried as written.
    assert second(ZONING="RB1").district == "RB1"
    assert second(ZONING=" c9f(a) ").district == "C9F(A)"


def test_a_lot_with_no_zoning_code_is_dropped():
    assert list(parcel_rows(mprop(ZONING="  "), CENTROIDS).taxkey) == ["0000000042"]


def test_assessed_values_are_carried_as_mprop_gives_them():
    lot = second(C_A_LAND="5000", C_A_IMPRV="0", C_A_TOTAL="5000", C_A_EXM_TOTAL="12000", YR_ASSMT="2025")
    assert (lot.assessed_land, lot.assessed_improvements, lot.assessed_total, lot.exempt_total, lot.assessment_year) == (5000, 0, 5000, 12000, 2025)
    assert pd.isna(second(C_A_TOTAL="").assessed_total)  # blank stays blank, never zero


def test_blank_or_zero_lot_area_is_missing_not_zero():
    assert pd.isna(second(LOT_AREA="").lot_area_sf)
    assert pd.isna(second(LOT_AREA="0").lot_area_sf)
    assert second(LOT_AREA="4800").lot_area_sf == 4800


def test_owner_columns_never_reach_the_output():
    out = parcel_rows(mprop(), CENTROIDS)
    assert not [c for c in out.columns if "owner" in c.lower()]
    assert "SOMEONE PRIVATE" not in out.to_csv()


def test_parcel_without_an_outline_is_kept_with_no_location():
    row = second()
    assert pd.isna(row.lat) and pd.isna(row.lon)
    first = parcel_rows(mprop(), CENTROIDS).iloc[0]
    assert (first.lat, first.lon) == (43.01, -87.95)


def test_city_owned_comes_from_the_municipal_exemption_codes():
    assert second(C_A_EXM_TYPE="530").city_owned
    assert second(C_A_EXM_TYPE=" 480 ").city_owned
    assert not second(C_A_EXM_TYPE="010").city_owned
    assert not second(C_A_EXM_TYPE="").city_owned
    assert second(C_A_EXM_TYPE="530").exempt_code == "530"


def test_vacant_comes_from_the_land_use_code():
    assert second(LAND_USE="8880").vacant and second(LAND_USE="8885").vacant
    assert not second(LAND_USE="1110").vacant


def test_address_is_joined_from_its_parts():
    assert second(HOUSE_NR_LO="77", SDIR="", STREET="OTHER", STTYPE="AV").address == "77 OTHER AV"


def test_units_blank_is_missing():
    assert pd.isna(second(NR_UNITS="").units_existing) and second(NR_UNITS="3").units_existing == 3


def test_condo_units_get_a_flag_and_no_lot_area():
    # MPROP land use 8811 is CONDOMINIUMS; its LOT_AREA is not square feet (mostly 1 or a fraction); what it means is not documented.
    for share in ("0.03160", "1.00000", "1413.5"):
        row = second(LAND_USE="8811", LOT_AREA=share)
        assert row.condo and pd.isna(row.lot_area_sf)
    assert not second(LAND_USE="1110").condo


def test_lot_area_under_one_square_foot_is_missing_not_rounded_to_zero():
    assert pd.isna(second(LOT_AREA="0.40000").lot_area_sf)
    assert second(LOT_AREA="4800.4").lot_area_sf == 4800


def both(lot_area: str, outline_sf: float | None) -> pd.Series:
    cents = pd.DataFrame([dict(taxkey="0000000042", lat=43.01, lon=-87.95, outline_sf=4800.0),
                          dict(taxkey="1234567890", lat=43.02, lon=-87.96, outline_sf=outline_sf)])
    out = parcel_rows(mprop(LOT_AREA=lot_area), cents)
    return out[out.taxkey == "1234567890"].iloc[0]


def test_lot_area_far_larger_than_the_mapped_outline_is_missing():
    # MPROP holds a few impossible areas (one RS6 lot is listed at 13 billion sq ft, larger than the city).
    assert pd.isna(both("13255743600", 5000.0).lot_area_sf)
    assert both("13255743600", 5000.0).lot_area_unreliable
    assert both("5400", 5000.0).lot_area_sf == 5400 and not both("5400", 5000.0).lot_area_unreliable
    assert both("49999", 5000.0).lot_area_sf == 49999  # under ten times the outline is kept


def test_lot_area_is_kept_when_there_is_no_outline_to_compare():
    assert both("13255743600", None).lot_area_sf == 13255743600
