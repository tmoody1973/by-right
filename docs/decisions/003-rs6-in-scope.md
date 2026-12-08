# 003: District RS6 is in scope

**Status:** decided Dec 8, 2026.

## Decision

The project covers district RS6 as well as the 18 residential districts the PRD lists.

## Why this came up

The PRD's district list runs RS1 to RS5, RT1 to RT4, RM1 to RM7, RO1 and RO2. When we counted the city's property file (MPROP, the city's table of every property, downloaded Dec 8, 2026), 30,968 parcels were zoned RS6. That is the second-largest district by parcel count, and it was not on the list. The MPROP documentation's own zoning table (page 24) names RS6 beside RS5.

If we left it out, about one in five residential parcels would show no rules when clicked.

## Options

1. **Include RS6.** Cost: one more district whose rules Tarik has to check against the code pages before they go in, in an already tight week.
2. **Leave it out and say so on screen.** Cost: 30,968 parcels, 22 percent of residential-zoned parcels, answer "not covered". The map has a large hole.
3. **Include its parcels on the map but mark its rules "not yet entered."** Cost: honest, but the product's main answer is missing for the second-largest district.

## What we chose and why

Option 1. Tarik made the call on Dec 8, 2026, on Claude's recommendation. A zoning explainer that skips the second-largest residential district fails its basic promise.

## What we gave up

Review time. Every RS6 value still has to be checked against its source page like any other; none is entered until it is.

## How we'll know if this was right

After the real store is built: the number of residential-zoned parcels with at least one rule is 138,013 (107,045 plus RS6's 30,968), or the gap is explained row by row.

## What actually happened

