# 006: "City-owned" comes from the city's exemption code, never from an owner name

**Status:** in force as built, Dec 9, 2026. Claude's recommendation; Tarik gave a general go-ahead on recommendations the same day ("I just want to proceed") without reviewing this one line by line.

## Decision

A lot is marked city-owned when the city's property file gives it a tax-exemption code from the "Municipal Property" group. Owner names are never read.

## Why this came up

The reverse search ("which city-owned vacant lots allow a duplex?") needs a yes/no for city ownership. The property file (MPROP, the city's master list of every parcel) has an owner-name column and a separate exemption-code column. Getting this wrong either hides lots the city could sell or shows private owners' names on a public page, which the project forbids.

## Options

1. **Exemption code (chosen).** The file's documentation lists a "Municipal Property" group: 480 General, 490 Redevelopment, 500 Housing Authority, 510 Vacant Land/Parking, 520 Playground/Tot Lot/Green Spot, 530 Tax Deed, 540 Land Banks, 550 Vocational Schools, 570 Wisconsin Center District, 571 Miscellaneous Municipal Property, 660 Water Works, 720 Fire Department, 750 Public Schools. Cost: "municipal" is wider than "the City could sell this"; a school site or a Housing Authority building counts.
2. **Match the owner name against "CITY OF MILWAUKEE".** Cost: the build would have to read owner names, spellings vary, and one slip prints a private name.
3. **Only code 530 (tax deed).** Cost: narrowest and closest to "lots the city took and may sell", but it drops land-bank and redevelopment lots without evidence they should go.

## What we chose and why

Option 1, Claude's call. It follows the city's own grouping instead of a judgement of ours, and the build never opens the owner columns, so a name cannot leak. The exemption code is stored on each lot (`exempt_code`), so the app can narrow to tax-deed lots later without a rebuild.

## What we gave up

Precision. Of 138,013 residential parcels (MPROP downloaded 2026-12-08), 3,796 are marked city-owned: 2,833 of them tax deed, 397 Housing Authority, 196 general, 187 redevelopment, 129 public schools, the rest small. A user may read "city-owned" as "for sale", which it is not.

## How we'll know if this was right

Pick ten lots from the reverse search and look each up on the city's own property pages. If more than one is not held by a city body, the code list is wrong.

## What actually happened

