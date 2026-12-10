# 4. Buildable, buyable and near a place you name

- Group: Maps and places
- Level: Intermediate
- Store: cookbook/sample-store
- Status: Checked in CI

Combine what the zone permits, what the City lists for sale and distance in meters, in one query. Transit stops are not loaded, so the place here is a point on the map, not a bus stop.

## The pattern

`(Use)<-[:FOR_USE]-(Rule)-[:FOR_DISTRICT]->(District)<-[:IN_DISTRICT]-(Parcel {for_sale: true})`

Each lot carries a `location` point. `point.distance` gives meters between two points.

## The query

```cypher
WITH point({latitude: 43.061, longitude: -87.962}) AS place
MATCH (:Use {name: 'Two-family dwelling'})<-[:FOR_USE]-(r:Rule {kind: 'use', status: 'permitted'})-[:FOR_DISTRICT]->(d:District)
MATCH (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (p:Parcel {for_sale: true})-[:IN_DISTRICT]->(d)
RETURN p.address AS address, d.name AS zone, p.lot_area_sf AS lot_area_sf,
       toInteger(round(point.distance(p.location, place))) AS meters
ORDER BY meters, address
LIMIT 5
```

## Recorded result

| address | zone | lot_area_sf | meters |
| --- | --- | --- | --- |
| 3726 W GARFIELD AV | RT4 |  | 195 |
| 2217 N 40TH ST | RT4 | 3600 | 207 |
| 2445 N 40TH ST | RT2 |  | 309 |
| 2120 N 40TH ST | RT4 | 6000 | 347 |
| 2114 N 40TH ST | RT4 |  | 359 |

The point is the middle of the sample area. `for_sale` comes from the City's Home Building Sites page on the date stored in the `Source` node named `for_sale`. Distance is a straight line, not a walking route.

## Run it

Open the store read-only and paste the query:

```sh
relate --database cookbook/sample-store --read-only
```

## Why a graph

Law, listings and location live in three different places at the City. In the graph they are properties and links on the same lots, so one statement filters on all three.
