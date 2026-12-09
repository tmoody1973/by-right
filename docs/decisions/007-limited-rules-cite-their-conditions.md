# 007: A "limited" rule points at its condition and quotes it

**Status:** in force as built, Dec 9, 2026. Claude's recommendation; Tarik gave a general go-ahead on recommendations the same day ("I just want to proceed") without reviewing this one line by line.

## Decision

When the code marks a housing type "L" (limited) in a zone, the rule in the graph also cites the section holding the condition and, where the checked sheet has it, carries the condition's exact words.

## Why this came up

"Limited" on its own tells a resident nothing. In RT4, multi-family housing is limited, and the limit is "not more than 4 dwelling units ... in a single building". Without that sentence the lot page would say "limited" and stop.

## Options

1. **Second citation plus the quoted sentence (chosen).** The condition travels with the rule, in the code's own words, already compared with the PDF during the Milestone 1 review. Cost: two new columns in the checked sheet; 19 accessory-dwelling rows have a section reference but no quote yet.
2. **Citation only.** The page links to section 295-503-2 and the reader finds the sentence. Cost: the product's whole point is not making people read the code.
3. **Turn each condition into numbers** (maximum 4 units, and so on). Cost: the conditions are not all numeric ("legally established as of October 1, 2002"), so this means interpreting law, which the project does not do.

## What we chose and why

Option 1, Claude's call. It shows the effect in the code's words and invents nothing. The text was copied by script out of the notes column of the sheet Tarik confirmed, and a check proved no other cell changed.

## What we gave up

The conditions are text, so the reverse search cannot use them: it treats "limited" as not allowed outright. The accessory dwelling unit rules say only "Conditions are in s. 295-503-2-f" until that text is checked. The fallback in s. 295-503-1-b (a failed condition can mean a special-use hearing) is not modeled.

## How we'll know if this was right

Open any limited rule in the app and confirm the sentence shown matches the printed page it cites, word for word.

## What actually happened

