# 008: Condo units carry no lot area

**Status:** in force as built, Dec 9, 2026. Claude's recommendation; Tarik gave a general go-ahead on recommendations the same day ("I just want to proceed") without reviewing this one line by line.

## Decision

A parcel the city codes as a condominium unit (land use 8811) is stored with no lot area and a `condo` flag. Any lot area under one square foot is also stored as missing.

## Why this came up

A test comparing the graph with the source file found 635 lots with an area of exactly 0. The file gives them values like 0.0316 and 0.5; the build had rounded those down. All but one are condo units, and across the 3,905 condo units the column is not square feet: 3,164 units hold exactly 1, 647 hold a fraction below 1, 47 hold 0 and 47 hold 100 or more. What the number means is not documented; a share of the building is one guess, a placeholder is another. Left alone, a condo in a tower at 1660 N Prospect would appear as a one-square-foot lot that fails every minimum lot size.

## Options

1. **No lot area for condo units (chosen).** Cost: 3,905 units cannot be tested against lot-size rules, including 47 whose value looks like real square feet.
2. **Keep the number as given.** Cost: wrong answers presented as fact for almost every condo.
3. **Work out each building's land from the parcel outlines.** Cost: real work, and it answers a different question (the building's land, not the unit's).

## What we chose and why

Option 1, Claude's call. The city's documentation names code 8811 "CONDOMINIUMS"; it does not say what the lot area column means for them, so the honest value is "not known". The app can say "condo unit: lot size rules are not checked here".

## What we gave up

Coverage. With blanks and zeros, 8,772 of 138,013 parcels (6.4%) now have no lot area.

## How we'll know if this was right

Ask the Assessor's office, or find in the city's documentation, what the lot area column holds for condominium units. If it is anything other than the unit's land in square feet, this stands.

## What actually happened

