# 010: The map colors show what the zone permits, not a unit count per lot

**Status:** chosen by Claude on Dec 9, 2026 while building the lot screen, under Tarik's "go, build straight through". Open for Tarik to reverse.

## Decision

Each lot's dot is colored by the most housing its zoning district permits outright (single-family, two-family or multi-family), and the lot panel shows unit math only as labelled arithmetic.

## Why this came up

The product requirements say the map is "colored by allowed units under the selected scenario", and the mockup's legend reads "Units allowed per lot: 1, 2, 3 or more". To print a unit count for a lot, the app would have to decide how several rules combine: the use table, the minimum lot area, the lot area per unit, and the conditions on "limited" uses (a use the code allows only if a stated condition is met). The graph holds each of those rules as Tarik checked them, but nothing in the checked sheets says how they combine into one number. If we got this wrong, the map would show a specific number of homes for a real address that the code does not support, in a tool whose author sits on the Plan Commission.

## Options

1. **Color by the use table alone.** Grey where only single-family is a permitted use, light blue where two-family is, dark blue where multi-family is. A "limited" use does not count. Cost: the map says less than the requirement asked for; it is about the zone, not the lot.
2. **Compute a unit count per lot** from lot area divided by lot area per unit, capped by the use table. Cost: it looks precise but rests on a combining rule nobody checked, and 8,830 lots have no lot area at all.
3. **Leave the map one color until Tarik defines the combining rule.** Cost: the first screen shows nothing useful.

## What we chose and why

Option 1, Claude's call. Every color traces to a row Tarik marked checked, so nothing on the map is derived. The lot panel still shows the division (for example "7,380 sf ÷ 1,200 sf per unit = 6") but labels it "arithmetic only" and lists what is not modeled. Where the lot area or the per-unit rule is missing, it says which one.

**Update, Dec 9, 2026 (Tarik's call after the independent review):** the division is now shown only where multi-family is a permitted use outright. The reviewer found an RS6 lot showing "8,580 sf ÷ 3,600 sf per unit = 2" while two-family there is only "limited", and RM7 lots showing counts in the hundreds. Elsewhere the line is gone.

## What we gave up

The headline number. A visitor cannot read "this lot allows 3 homes" off the map, and the legend no longer matches the mockup's wording. The proposed-changes comparison (a later milestone) will need a definition of "allowed units" before it can count lots whose number changes.

## How we'll know if this was right

Tarik reads five lot panels against the code and either accepts the wording or supplies the combining rule. If he supplies it, the per-lot count replaces the class colors and this decision is reversed.

## What actually happened

