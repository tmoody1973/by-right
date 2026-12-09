"""Permit row tests on fake permits and fake parcels. No real city data here."""
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_permits import permit_rows  # noqa: E402

PARCELS = pd.DataFrame([dict(pid=42, address="123 N FAKE ST"), dict(pid=77, address="900 W TOWER AV"),
                        dict(pid=78, address="900 W TOWER AV")])  # two condo units share one address


def permit(**overrides) -> dict:
    return {"Date Opened": "2024-01-05 00:00:00", "Address": "123 N FAKE ST, MILWAUKEE, WI 532000000", "Record ID": "RES-NEW-24-00001",
            "Permit Type": "Residential New Construction Permit", "Status": "Issued", "Date Issued": "2024-02-01 00:00:00",
            "Construction Total Cost": "250000.00", "Use of Building": "One-family dwelling",
            "Dwelling units impact": "Added or Gained", **overrides}


def run(*permits: dict):
    return permit_rows(pd.DataFrame(list(permits)), PARCELS)


def test_permit_is_linked_to_the_one_parcel_at_its_address():
    rows, stats = run(permit())
    row = rows.iloc[0]
    assert (row.record_id, row.pid, row.issued, row.opened) == ("RES-NEW-24-00001", 42, "2024-02-01", "2024-01-05")
    assert row.new_construction and not row.commercial and row.cost == 250000
    assert (row.use_of_building, row.units_impact) == ("One-family dwelling", "Added or Gained")
    assert stats == {"rows": 1, "distinct": 1, "linked": 1, "shared_address": 0, "no_match": 0, "through": "2024-02-01"}


def test_commercial_alteration_is_flagged_as_such():
    row = run(permit(**{"Permit Type": "Commercial Alteration Permit"}))[0].iloc[0]
    assert row.commercial and not row.new_construction


def test_address_is_matched_ignoring_case_spacing_and_unit_number():
    rows, _ = run(permit(Address="123  n fake st, #101, MILWAUKEE, WI 53200"))
    assert list(rows.pid) == [42]


def test_permit_at_an_address_shared_by_several_parcels_is_not_linked():
    rows, stats = run(permit(Address="900 W TOWER AV, MILWAUKEE, WI"))
    assert rows.empty and stats["shared_address"] == 1 and stats["linked"] == 0


def test_permit_with_no_matching_parcel_is_counted_not_linked():
    rows, stats = run(permit(Address="1 E NOWHERE RD, MILWAUKEE, WI"))
    assert rows.empty and stats["no_match"] == 1


def test_a_permit_issued_twice_is_kept_once_with_its_first_issue_date():
    rows, stats = run(permit(**{"Date Issued": "2024-03-09 00:00:00"}), permit())
    assert list(rows.issued) == ["2024-02-01"] and stats["rows"] == 2 and stats["distinct"] == 1
    assert stats["through"] == "2024-03-09"


def test_zero_or_blank_cost_is_missing_and_blank_text_stays_blank():
    rows, _ = run(permit(**{"Construction Total Cost": "0.00", "Use of Building": "", "Dwelling units impact": ""}))
    row = rows.iloc[0]
    assert pd.isna(row.cost) and row.use_of_building == "" and row.units_impact == ""
