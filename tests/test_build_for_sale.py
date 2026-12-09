"""City lots listed for sale: read from the saved Home Building Sites page and matched to one lot each."""
import sys
from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_for_sale import SOURCE, for_sale_rows, listings  # noqa: E402

PAGE = """# Home Building Sites
The City of Milwaukee is accepting offers for new home construction on these sites!

Avenues West Neighborhood

* 2324 West Clarke Street
* 7722 West Potomac Avenue-Pending
* 3306-08 North Richards Street
* 2528 North Vel R. Phillips Avenue
* 3121 West St Paul Avenue
* [Listing sheet](https://example.invalid/x.pdf)
"""


def test_listings_are_read_with_the_citys_wording_and_a_matchable_address():
    got = listings(PAGE)
    assert [(r["listed"], r["address"], r["pending"]) for r in got] == [
        ("2324 West Clarke Street", "2324 W CLARKE ST", False),
        ("7722 West Potomac Avenue", "7722 W POTOMAC AV", True),
        ("3306-08 North Richards Street", "3306 N RICHARDS ST", False),
        ("2528 North Vel R. Phillips Avenue", "2528 N VEL R PHILLIPS AV", False),
        ("3121 West St Paul Avenue", "3121 W ST PAUL AV", False),
    ]


def test_a_listing_is_flagged_only_when_its_address_belongs_to_exactly_one_lot():
    parcels = pd.DataFrame({
        "taxkey": ["0000000001", "0000000002", "0000000003", "0000000004"],
        "address": ["2324 W CLARKE ST", "7722 W POTOMAC AV", "3306 N RICHARDS ST", "3306 N RICHARDS ST"],
    })
    rows, stats = for_sale_rows(PAGE, parcels)
    assert rows.to_dict("records") == [
        {"taxkey": "0000000001", "pending": False, "listed": "2324 West Clarke Street"},
        {"taxkey": "0000000002", "pending": True, "listed": "7722 West Potomac Avenue"},
    ]
    assert stats["listed"] == 5 and stats["matched"] == 2 and stats["pending"] == 1
    assert stats["shared_address"] == ["3306-08 North Richards Street"]
    assert stats["no_match"] == ["2528 North Vel R. Phillips Avenue", "3121 West St Paul Avenue"]


@pytest.mark.skipif(not SOURCE.exists() or not (ROOT / "data/build/parcels.csv").exists(), reason="city page or parcel build not on this machine")
def test_the_saved_city_page_matches_the_numbers_recorded_when_it_was_read():
    parcels = pd.read_csv(ROOT / "data/build/parcels.csv", dtype=str).rename(columns=lambda c: c.split(":")[0])
    rows, stats = for_sale_rows(SOURCE.read_text(), parcels)
    assert stats["listed"] == 95
    assert stats["no_match"] == ["2477 North 35th Street"]
    assert stats["matched"] + len(stats["shared_address"]) == 94
    assert rows["taxkey"].is_unique
