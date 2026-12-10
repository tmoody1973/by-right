# 5. Edit the law in markdown, see the graph change

- Group: Editable law
- Level: Beginner
- Store: vault
- Status: Checked in CI

Each rule is a small markdown note in `vault/Rule/`. Relate opens the folder of notes directly as a graph. Read a rule, change one line of its note, read it again.

## The pattern

`(Rule)-[:FOR_DISTRICT]->(District)`

A note's front matter becomes the node's properties; its links become relationships.

## The query, before the edit

```cypher
MATCH (r:Rule {name: 'RM4-min-lot-area-per-unit-sf'})-[:FOR_DISTRICT]->(d:District)
RETURN d.name AS zone, r.metric AS rule, r.value AS value, r.unit AS unit
```

## Recorded result

| zone | rule | value | unit |
| --- | --- | --- | --- |
| RM4 | min_lot_area_per_unit_sf | 1200 | sf |

## The edit

Open the note in any editor and change one line. The 600 is an illustration, not a proposal by the City.

```edit
vault/Rule/RM4-min-lot-area-per-unit-sf.md
- value: 1200
+ value: 600
```

## The query, after the edit

```cypher
MATCH (r:Rule {name: 'RM4-min-lot-area-per-unit-sf'})-[:FOR_DISTRICT]->(d:District)
RETURN d.name AS zone, r.metric AS rule, r.value AS value, r.unit AS unit
```

## Recorded result

| zone | rule | value | unit |
| --- | --- | --- | --- |
| RM4 | min_lot_area_per_unit_sf | 600 | sf |

Put the note back afterwards with `git checkout vault/Rule/RM4-min-lot-area-per-unit-sf.md`. The checker applies the edit to a temporary copy, so the committed notes are never changed. Always open the vault with `--read-only`: a writable open rewrites the notes.

## Run it

Open the store read-only and paste the query:

```sh
relate --database vault --read-only
```

## Why a graph

The law is text that people can read, review and diff in git, and the same files are the database. There is no export step between the note and the query.
