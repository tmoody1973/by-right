# 005: Lot standards belong to the zone, and a blank box makes no rule

**Status:** in force as built, Dec 9, 2026. Accepted by Tarik on Dec 9 as part of a general go-ahead on Claude's recommendations ("what do recommend... I just want to proceed"), not a line-by-line review.

## Decision

A lot-size rule (minimum lot area, minimum lot width, minimum lot area per dwelling unit) is attached to its zoning district and not to a housing type. Where the code's table has no single number in a box, no rule is made.

## Why this came up

The blueprint pictured one number per housing type per zone, for example "minimum lot area per unit for multi-family in RT4". The code's table (295-505-2) is not laid out that way. It has one column per zone and no housing-type columns; lot area and lot width each appear twice, for "detached housing" and "attached housing". Eighteen boxes hold no single number: 12 say "not applicable", 5 say "none", and RM3's box holds a three-part rule.

If we forced the table into the blueprint's shape, someone would have to decide which housing types "detached housing" covers. A wrong guess there would put a wrong number next to a housing type on a public zoning explainer.

## Options

1. **Attach lot standards to the zone, as printed.** Cost: when someone clicks a lot, the app shows the zone's lot standards beside the list of housing types, not a tailored number for each type. The reader connects them.
2. **Have Tarik assign each row to housing types.** Cost: more useful on screen, but it is an interpretation of the code made under deadline, and it must be right for 19 zones.
3. **Hold lot standards out until option 2 is done.** Cost: the app would show what is allowed but nothing about lot size, and the what-if comparison depends on lot size.

For the 18 boxes: (a) make no rule, or (b) invent a way to store "none" and multi-part rules. Option (b) costs new design in deadline week.

## What we chose and why

Option 1, and (a). Claude made the call on the first, to keep building, and flagged it to Tarik on Dec 8 and 9; Tarik has not yet said yes or no in so many words. On the second, Tarik marked all 18 blank rows as checked and said the sheet checks out, after Claude recommended treating that as "no rule here". Both choices add nothing that is not printed in the code.

## What we gave up

A per-housing-type answer on lot size. The app also cannot say "none" with a citation for RS1 to RS5, and RM3 has no lot-area-per-unit rule at all, so the what-if comparison will skip RM3 until its three-part rule is entered.

## How we'll know if this was right

Every lot-standard rule in the vault traces to one box in table 295-505-2 with the same number (77 rules; the test suite compares them with the checked sheet). If reviewers or users ask "which number applies to a duplex?", option 2 is the follow-up.

## What actually happened

