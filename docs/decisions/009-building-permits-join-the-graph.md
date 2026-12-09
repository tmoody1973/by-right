# 009: Building permits join the graph

**Status:** decided by Tarik, Dec 9, 2026 ("no add them the permits wouldn't [that] make the product and data more richer"), against Claude's recommendation to leave them out.

## Decision

Every building permit in the city's open permit file that can be pinned to one residential lot becomes its own record in the graph, linked to that lot. Residential and commercial, new construction and alterations.

## Why this came up

The product explains what the law allows on a lot. Tarik asked whether it should also show what is actually happening: development under way or waiting for approval. A map of rules with no sign of real building is half the picture; a claim about building that the data cannot support would damage trust in the rest.

## Options

1. **Add permits as records linked to lots (chosen).** The lot page can say "a permit for a new two-family dwelling was issued here on a given date". Cost: the file's limits (below) have to be shown, and it adds a data source two days before the deadline.
2. **Leave permits out; keep one statistic for the write-up.** Claude's recommendation. Cost: the product shows law only.
3. **Add permits and hearing cases (projects waiting for approval).** Cost: no open dataset of zoning appeals or rezonings was found on the city's data portal; it would mean collecting cases by hand.

## What we chose and why

Option 1, Tarik's call: permits make the product and its data richer. How it was built is Claude's: a permit is linked only when its street address belongs to exactly one lot in the store; a permit number issued more than once is kept once, with its first issue date; a cost of zero or blank is stored as unknown; the city's free-text "use of building" is kept exactly as written.

## What we gave up

- **Coverage.** Of 16,384 distinct permits, 8,487 are linked. 7,749 have no residential lot at their address (most permits are for land outside the 19 residential zones) and 148 sit at an address shared by several lots, such as a condo building.
- **"Under construction".** Every row says "Issued" and nothing says a building was finished, so the product can say a permit was issued and cannot say work is under way.
- **Freshness.** The newest permit is dated 2026-06-15. The app must show that date wherever permits appear.
- **Matching by address text.** The file has no tax key. A lot whose address changed, or a new address on a split lot, will not match.
- **Waiting for approval** is not covered at all.

## How we'll know if this was right

Pick ten linked new-construction permits and look at each address on a current street view or the city's property page. If a building or a building site is there for at least eight, the address matching is trustworthy enough to show.

## What actually happened

