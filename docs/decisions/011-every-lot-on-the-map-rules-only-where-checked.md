# 011: Every lot is on the map; rules appear only where they were checked

**Status:** chosen by Tarik on Dec 9, 2026 ("A now, then B"), from options Claude laid out.

## Decision

The map and lot panel now cover all 159,940 lots that have a zoning code, and a lot in a zone whose rules have not been checked shows its facts with a plain statement that the rules are not loaded.

## Why this came up

The first release covered only the 19 residential zones: 138,013 lots. The other 21,927 lots (commercial, downtown, industrial, planned developments, parks) were missing from the store, so the map had holes along every commercial street and a search for those addresses found nothing. Tarik asked to include commercial properties. If we got it wrong in one direction, the tool would keep hiding places where housing is being built; in the other, it would show zoning rules nobody had checked.

## Options

1. **Show the lots, mark the rules "not loaded".** Each lot appears with its address, zone code as MPROP (the city's property file) writes it, lot area, assessed value and permits. No rule is shown. Cost: those lots cannot appear in a "where is two-family permitted" search.
2. **Load the real commercial rules first, then show the lots.** Cost: half a day or more of drafting and checking before anything appears, competing with screens not yet built.
3. **Stay residential-only.** Cost: the holes stay.

## What we chose and why

Option 1 now, option 2 after (Tarik's call; Claude recommended option 1 first). It needs no new zoning value, so the accuracy rule is untouched, and options 2 builds on it. Claude chose to bring in every zone code rather than only the commercial-looking ones, because it could not say which codes count as commercial without the code text; that part is Claude's call and is a one-line filter to reverse.

## What we gave up

A clean story. The product is called a residential zoning explainer and now shows 21,927 lots it cannot explain. Counts in earlier notes (vacant lots, city-owned lots, permits matched) now cover all lots, so they are larger than before: permits matched to a lot went from 8,487 to 12,900. Ten lots with no zoning code at all are still left out.

## How we'll know if this was right

A person searching a commercial-street address finds the lot and is not misled about what the tool knows. And when the commercial subchapter is checked, loading it changes only the sheet and the vault, not the build.

## What actually happened

