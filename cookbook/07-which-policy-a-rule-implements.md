# 7. Which policy does this proposed rule implement?

- Group: What-if
- Level: Intermediate
- Status: Waiting on data

Follow a proposed rule to the adopted policy behind it.

## The pattern

`(Rule)-[:IN_SCENARIO]->(Scenario {name: 'proposed'}), (Rule)-[:IMPLEMENTS]->(Policy)`

A proposed rule would link to the policy statement it carries out.

## What is missing

No `proposed` scenario and no `Policy` notes are in the graph. They need the City's published proposed values with a source page, and policy wording from the Housing Element checked against the document. Neither is invented here.
