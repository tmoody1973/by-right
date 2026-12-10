# 2. Find every lot where a housing type is allowed

- Group: Zoning paths
- Level: Beginner
- Store: cookbook/sample-store
- Status: Checked in CI

Start from a housing type and work back to the lots: every vacant, city-owned lot in the sample whose zone permits a two-family dwelling without a hearing.

## The pattern

`(Use)<-[:FOR_USE]-(Rule {status: 'permitted'})-[:FOR_DISTRICT]->(District)<-[:IN_DISTRICT]-(Parcel)`

The same links as recipe 1, walked in the other direction.

## The query: how many, by zone

```cypher
MATCH (:Use {name: 'Two-family dwelling'})<-[:FOR_USE]-(r:Rule {kind: 'use', status: 'permitted'})-[:FOR_DISTRICT]->(d:District)
MATCH (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (p:Parcel {vacant: true, city_owned: true})-[:IN_DISTRICT]->(d)
RETURN d.name AS zone, count(p) AS lots
ORDER BY lots DESC, zone
```

## Recorded result

| zone | lots |
| --- | --- |
| RT4 | 93 |
| RT3 | 56 |
| LB2 | 18 |
| RT2 | 7 |
| CS | 6 |
| RM3 | 3 |

## The query: the first five

```cypher
MATCH (:Use {name: 'Two-family dwelling'})<-[:FOR_USE]-(r:Rule {kind: 'use', status: 'permitted'})-[:FOR_DISTRICT]->(d:District)
MATCH (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (p:Parcel {vacant: true, city_owned: true})-[:IN_DISTRICT]->(d)
RETURN p.address AS address, d.name AS zone, p.lot_area_sf AS lot_area_sf
ORDER BY address
LIMIT 5
```

## Recorded result

| address | zone | lot_area_sf |
| --- | --- | --- |
| 1908 N 35TH ST | RT4 |  |
| 1929 N 32ND ST | RT4 |  |
| 1932 N 35TH ST | RT4 | 10800 |
| 1940 N 37TH ST | RT4 |  |
| 1951 N 33RD ST | RT4 | 3600 |

An empty `lot_area_sf` means MPROP records no lot area for that lot. A match means the zone's use table marks the type permitted; lot size, setbacks and overlay zones are not applied.

## Run it

Open the store read-only and paste the query:

```sh
relate --database cookbook/sample-store --read-only
```

## Why a graph

In a table of lots, "which lots allow this" means joining lots to zones to a use table, and knowing which table. Here the housing type is a node, so the question starts there and fans out.
