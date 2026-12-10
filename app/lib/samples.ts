// Sample questions for the Graph screen. Each one runs against the store as written; a test runs them all.
export type Sample = { title: string; note: string; view: "graph" | "table"; cypher: string };

export const SAMPLES: Sample[] = [
  {
    title: "What applies to one lot",
    note: "Walk from a lot to its zone, the rules for that zone, and the sections of the code those rules cite.",
    view: "graph",
    cypher: `MATCH (p:Parcel {taxkey: '0000005250'})-[a:IN_DISTRICT]->(d:District)
MATCH (r:Rule)-[b:FOR_DISTRICT]->(d)
MATCH (r)-[c:CITES]->(s:Section)
RETURN p, a, d, b, r, c, s`,
  },
  {
    title: "What one zone says about each housing type",
    note: "Each rule joins a zone to a housing type and carries a status: permitted, limited or prohibited.",
    view: "graph",
    cypher: `MATCH (d:District {name: 'RT4'})<-[a:FOR_DISTRICT]-(r:Rule {kind: 'use'})-[b:FOR_USE]->(u:Use)
RETURN d, a, r, b, u`,
  },
  {
    title: "Zones where a two-family house is permitted outright",
    note: "Start from the housing type and work back to the zones.",
    view: "graph",
    cypher: `MATCH (u:Use {name: 'Two-family dwelling'})<-[a:FOR_USE]-(r:Rule {status: 'permitted'})-[b:FOR_DISTRICT]->(d:District)
RETURN u, a, r, b, d`,
  },
  {
    title: "Vacant city-owned lots where two-family is permitted, by zone",
    note: "The same walk, continued one more step to the lots, then counted.",
    view: "table",
    cypher: `MATCH (:Use {name: 'Two-family dwelling'})<-[:FOR_USE]-(:Rule {status: 'permitted'})-[:FOR_DISTRICT]->(d:District)
MATCH (p:Parcel {vacant: true, city_owned: true})-[:IN_DISTRICT]->(d)
RETURN d.name AS zone, count(p) AS lots
ORDER BY lots DESC`,
  },
  {
    title: "City lots listed for sale, with their zone",
    note: "Lots matched to the city's Home Building Sites page, each joined to its zone.",
    view: "graph",
    cypher: `MATCH (p:Parcel {for_sale: true})-[a:IN_DISTRICT]->(d:District)
RETURN p, a, d
LIMIT 40`,
  },
  {
    title: "New-construction permits by zone",
    note: "Permits join to lots by address, and lots join to zones, so permits can be counted by zone.",
    view: "table",
    cypher: `MATCH (pm:Permit {new_construction: true})-[:ON_PARCEL]->(:Parcel)-[:IN_DISTRICT]->(d:District)
RETURN d.name AS zone, d.rules_loaded AS rules_loaded, count(pm) AS permits
ORDER BY permits DESC`,
  },
  {
    title: "Sections the rules cite most",
    note: "Every rule points at the section of the code it comes from.",
    view: "table",
    cypher: `MATCH (r:Rule)-[:CITES]->(s:Section)
RETURN s.name AS section, s.title AS title, s.page AS begins_on_page, count(r) AS rules
ORDER BY rules DESC`,
  },
];
