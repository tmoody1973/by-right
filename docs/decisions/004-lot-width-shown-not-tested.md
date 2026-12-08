# 004: Lot width is shown as a rule but not tested against parcels

**Status:** decided Dec 8, 2026.

## Decision

Where the code sets a minimum lot width, the app shows the number and its section, but does not say whether a given parcel meets it.

## Why this came up

To say "this lot is wide enough" the app needs each lot's width. The city's property file has lot area in square feet but no width or frontage (street-facing length) column; the word does not appear in its documentation. The PRD left lot width as an open question pending this check.

## Options

1. **Show the rule, do not test parcels against it.** Cost: for lot width the app answers "what is the rule?" but not "does my lot pass?". Lot area, which the file does have, can still be tested.
2. **Work out width from the parcel outlines** (the map shapes of each lot). Cost: a new calculation that is only approximate for corner and odd-shaped lots, built and checked in deadline week, with a real chance of telling someone the wrong thing.
3. **Leave lot width out entirely.** Cost: hides a rule that the proposed changes are largely about.

## What we chose and why

Option 1. Tarik made the call on Dec 8, 2026, on Claude's recommendation. A wrong "your lot passes" is worse than no verdict, and the rule itself still appears with its source.

## What we gave up

A per-parcel answer on lot width, which is one of the things a resident would most want.

## How we'll know if this was right

No screen states that a parcel meets or fails a lot-width rule, and every lot-width rule shown carries its section number. If time remains after the release scope is done, option 2 can be revisited with the parcel outlines.

## What actually happened

