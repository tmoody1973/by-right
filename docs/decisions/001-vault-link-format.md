# 001: How notes link to each other in the vault

**Status:** drafted Dec 8, 2026. Awaiting Tarik's call at the Milestone 0 checkpoint.

## Decision

Which way a rule note writes its links to a district, a use, a scenario and a code section, so that Relate turns those links into real connections in the graph.

## Why this came up

The project keeps zoning rules as markdown notes in a vault (a folder of notes that Relate reads as a graph: each folder is a kind of thing, each note is one thing). A note's frontmatter (the block of `key: value` lines at the top) holds its links.

The example notes in `docs/templates/` and the blueprint write a link as a single value:

```yaml
FOR_DISTRICT: "[[District/RT4]]"
```

Smoke test 2 measured what Relate 1.6.0 does with that. The note opens, but the link stays a piece of text. The rule ends up connected to nothing: zero relationships. Written as a one-item list instead, the same link becomes a real connection:

```yaml
FOR_DISTRICT:
  - "[[District/RT4]]"
```

A third result matters as much. If one note uses the list form and another uses the single-value form for the same key, Relate refuses to open the whole vault (`relationship key 'CITES' must be a list`). One malformed note takes everything down.

If we get this wrong, every question the product answers ("what rules apply to this parcel?") returns nothing, because the rules are islands.

## Options

1. **Write every link as a list, even when there is one item, and change the templates to match.** Cost: the templates and blueprint examples need editing, and the notes look slightly busier in an editor. The build also needs a check that refuses a note with a single-value link before Relate ever sees it.
2. **Keep the single-value form and add a build step that reads the link text and creates the connections afterwards.** Cost: extra code to write and test, and the vault alone is no longer the graph. Anyone who opens the vault with Relate directly sees unconnected rules.
3. **Stop using notes for rules and load rules from spreadsheets instead.** Cost: gives up the "the law is a folder of editable notes" idea, which is a settled product decision.

## What we chose and why

Tarik to decide at the checkpoint. Claude recommends option 1: it is the form Relate's own vault guide describes, it was measured working (four links, four connections), and it keeps the vault as the single source of truth.

## What we gave up

With option 1: the tidier one-line look of the templates, and the freedom to hand-write a note loosely. Every note must follow the list form exactly or the vault will not open.

## How we'll know if this was right

After Milestone 1 builds the real vault: the count of `Rule` notes equals the count of rules that have all four connections, and `relate -d vault --read-only` opens without an error. Both are one query each.

## What actually happened

