# 8. Combine neighboring lots to meet a minimum

- Group: Zoning paths
- Level: Advanced
- Status: Waiting on data

Follow shared lot lines to find groups of lots that qualify together.

## The pattern

`(Parcel)-[:ADJACENT_TO]-(Parcel)`

Lots that share a lot line would be linked, so a query could add up neighbors.

## What is missing

No `ADJACENT_TO` links are in the graph. They need to be computed from the City's parcel outlines.
