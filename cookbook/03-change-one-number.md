# 3. Change one number, count the lots it affects

- Group: What-if
- Level: Intermediate
- Store: cookbook/sample-store
- Status: Checked in CI

Take one rule, try a different number, and list the lots whose whole-unit arithmetic changes. The number 600 below is an illustration chosen for this recipe, not a proposal by the City.

## The pattern

`(Rule {metric})-[:FOR_DISTRICT]->(District)<-[:IN_DISTRICT]-(Parcel)`

A dimensional rule holds one number for one zone. Every lot in that zone depends on it.

## The query

```cypher
WITH 600 AS what_if
MATCH (r:Rule {metric: 'min_lot_area_per_unit_sf'})-[:FOR_DISTRICT]->(d:District {name: 'RM4'}), (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (m:Rule {kind: 'use', status: 'permitted'})-[:FOR_DISTRICT]->(d), (m)-[:FOR_USE]->(:Use {name: 'Multi-family dwelling'}), (m)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (p:Parcel {lot_area_unreliable: false})-[:IN_DISTRICT]->(d)
WHERE p.lot_area_sf IS NOT NULL
WITH p, r, what_if, toInteger(floor(toFloat(p.lot_area_sf) / r.value)) AS units_now,
     toInteger(floor(toFloat(p.lot_area_sf) / what_if)) AS units_what_if
WHERE units_now <> units_what_if
RETURN p.address AS address, p.lot_area_sf AS lot_area_sf, r.value AS rule_now, what_if, units_now, units_what_if
ORDER BY address
```

## Recorded result

| address | lot_area_sf | rule_now | what_if | units_now | units_what_if |
| --- | --- | --- | --- | --- | --- |
| 4122 W LISBON AV | 7200 | 1200 | 600 | 6 | 12 |
| 4128 W LISBON AV | 3600 | 1200 | 600 | 3 | 6 |
| 4130 W LISBON AV | 3600 | 1200 | 600 | 3 | 6 |
| 4136 W LISBON AV | 3600 | 1200 | 600 | 3 | 6 |
| 4140 W LISBON AV | 3600 | 1200 | 600 | 3 | 6 |
| 4144 W LISBON AV | 3600 | 1200 | 600 | 3 | 6 |
| 4148 W LISBON AV | 3600 | 1200 | 600 | 3 | 6 |
| 4152 W LISBON AV | 6360 | 1200 | 600 | 5 | 10 |
| 4236 W LISBON AV | 4110 | 1200 | 600 | 3 | 6 |
| 4240 W LISBON AV | 2009 | 1200 | 600 | 1 | 3 |

Units here are lot area divided by the per-unit rule, rounded down. Setbacks, height, parking and overlay zones are not modeled, so this is arithmetic on one rule, not a forecast. In the app, the What-if screen does the same comparison from an edited rule note.

## Run it

Open the store read-only and paste the query:

```sh
relate --database cookbook/sample-store --read-only
```

## Why a graph

The rule is stored once and every lot reaches it by two hops. Changing the number in one place changes the answer for all of them, and the query can say exactly which.
