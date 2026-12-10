# 1. What can be built on this lot?

- Group: Zoning paths
- Level: Beginner
- Store: cookbook/sample-store
- Status: Checked in CI

Walk from one lot to its zone, the rules that apply there and the sections of the code they come from. The lot is 2120 N 40th St.

## The pattern

`(Parcel)-[:IN_DISTRICT]->(District)<-[:FOR_DISTRICT]-(Rule)-[:CITES]->(Section)`

A lot sits in one zone. Each rule belongs to a zone, and cites the section of the code it was read from. A use rule also points at a housing type.

## The query

```cypher
MATCH (p:Parcel {taxkey: '3480615000'})-[:IN_DISTRICT]->(d:District)
MATCH (r:Rule)-[:FOR_DISTRICT]->(d), (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (r)-[:CITES]->(s:Section)
OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
RETURN d.name AS zone, coalesce(u.name, r.metric) AS rule,
       coalesce(r.status, toString(r.value) + ' ' + r.unit) AS says, s.name AS section, s.page AS page
ORDER BY r.kind DESC, rule, section
```

## Recorded result

| zone | rule | says | section | page |
| --- | --- | --- | --- | --- |
| RT4 | Accessory dwelling unit | limited | 295-503-1 | 773 |
| RT4 | Accessory dwelling unit | limited | 295-503-2 | 777 |
| RT4 | Attached single-family dwelling | limited | 295-503-1 | 773 |
| RT4 | Attached single-family dwelling | limited | 295-503-2 | 777 |
| RT4 | Multi-family dwelling | limited | 295-503-1 | 773 |
| RT4 | Multi-family dwelling | limited | 295-503-2 | 777 |
| RT4 | Single-family dwelling | permitted | 295-503-1 | 773 |
| RT4 | Two-family dwelling | permitted | 295-503-1 | 773 |
| RT4 | min_lot_area_attached_sf | 1800 sf | 295-505-2 | 784 |
| RT4 | min_lot_area_detached_sf | 2400 sf | 295-505-2 | 784 |
| RT4 | min_lot_area_per_unit_sf | 1200 sf | 295-505-2 | 784 |
| RT4 | min_lot_width_attached_ft | 18 ft | 295-505-2 | 784 |
| RT4 | min_lot_width_detached_ft | 24 ft | 295-505-2 | 784 |

`permitted` means allowed without a hearing. `limited` means allowed only if the conditions in the cited section are met. `special` means a hearing is required.

## Run it

Open the store read-only and paste the query:

```sh
relate --database cookbook/sample-store --read-only
```

## Why a graph

The answer for one lot is spread across a property record, a use table, a standards table and the sections they cite. Here each of those is one hop, so the result arrives already joined and already cited.
