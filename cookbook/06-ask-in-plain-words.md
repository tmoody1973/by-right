# 6. Ask in plain words, get the cited section

- Group: Search with context
- Level: Advanced
- Store: cookbook/sample-store
- Status: Checked in CI

Search by meaning, then follow each match to the rules on one lot. In the app the search vector is made from the question you type. Here it is borrowed from a stored node, the housing type "Accessory dwelling unit", so the recipe runs with no model.

## The pattern

`SEARCH (Section) by vector, then (Section)<-[:CITES]-(Rule)-[:FOR_DISTRICT]->(District)<-[:IN_DISTRICT]-(Parcel)`

Each section and housing type carries an `embedding`, 384 numbers standing for the meaning of its text. A vector index finds the nearest ones.

## The query

```cypher
MATCH (u:Use {name: 'Accessory dwelling unit'})
WITH u.embedding AS question
MATCH (s:Section)
SEARCH s IN (VECTOR INDEX section_embedding FOR question LIMIT 3) SCORE AS score
OPTIONAL MATCH (r:Rule)-[:CITES]->(s), (r)-[:FOR_DISTRICT]->(:District)<-[:IN_DISTRICT]-(:Parcel {taxkey: '3480615000'})
RETURN s.name AS section, s.title AS title, s.page AS page, round(score, 2) AS score, count(r) AS rules_for_this_lot
ORDER BY score DESC, section
```

## Recorded result

| section | title | page | score | rules_for_this_lot |
| --- | --- | --- | --- | --- |
| 295-505-2 | PRINCIPAL BUILDING DESIGN STANDARDS | 784 | 0.85 | 5 |
| 295-605-2 | PRINCIPAL BUILDING DESIGN STANDARDS | 824 | 0.84 | 0 |
| 295-503-1 | RESIDENTIAL DISTRICTS USE TABLE | 773 | 0.8 | 5 |

A score is closeness from 0 to 1. The three nearest sections are always returned, so a low score means a weak match. Only six sections are loaded, and their text is a short summary, so the ranking is coarse.

## Run it

Open the store read-only and paste the query:

```sh
relate --database cookbook/sample-store --read-only
```

## Why a graph

Search alone returns text that sounds similar. The graph hop is what turns a matched section into the specific rules for a specific lot, each still tied to its section number.
