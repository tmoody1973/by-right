// The Graph screen lets a visitor type a question in Cypher. These tests pin what is refused,
// what is limited, and what comes back, against the committed store.
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { ask, guard, ROW_LIMIT } from "./cypher.ts";
import { handleFor } from "./db.ts";
import { SAMPLES } from "./samples.ts";

const handle = handleFor(path.resolve(import.meta.dirname, "../../store"));
const refused = (text: string) => { const g = guard(text); return "refused" in g ? g.refused : null; };
const passed = (text: string) => { const g = guard(text); return "cypher" in g ? g.cypher : null; };

test("anything that would change the graph is refused before it reaches the store", () => {
  for (const text of [
    "CREATE (:X)", "MATCH (p:Parcel) SET p.vacant = true", "MATCH (p:Parcel) DETACH DELETE p", "MERGE (:District {name: 'ZZ'})",
    "match (p:Parcel) remove p.address", "DROP INDEX parcel_taxkey", "LOAD CSV FROM 'file:///etc/passwd' AS row RETURN row",
    "MATCH (p:Parcel) CALL { WITH p SET p.x = 1 } IN TRANSACTIONS", "MATCH (d:District) RETURN d; CREATE (:X)",
    "MATCH (d:District) FOREACH (x IN [1] | SET d.y = x)", "/* hidden */ CREATE (:X)",
  ]) assert.ok(refused(text), text);
});

test("write words inside quotes, comments, property names and labels are not mistaken for writes", () => {
  for (const text of [
    "MATCH (p:Parcel) WHERE p.address CONTAINS 'CREATE' RETURN p.address",
    "MATCH (p:Parcel) WHERE p.address STARTS WITH '2515' RETURN p.address // SET nothing; just a note",
    "MATCH (n) WHERE n.set = 1 RETURN n", "MATCH (n:Delete) RETURN n", "MATCH (d:District) RETURN d.name AS `create`",
  ]) assert.ok(passed(text), text);
});

test("empty, oversized and profiling requests are refused with a reason a person can act on", () => {
  assert.match(refused("   ")!, /Type a question/);
  assert.match(refused("MATCH (n) RETURN n //" + "x".repeat(5000))!, /too long/);
  assert.match(refused("PROFILE MATCH (n) RETURN n")!, /EXPLAIN and PROFILE/);
});

test("every question gets a row limit: added when missing, lowered when larger, kept when smaller", () => {
  assert.match(passed("MATCH (d:District) RETURN d")!, new RegExp(`LIMIT ${ROW_LIMIT}$`));
  assert.match(passed("MATCH (d:District) RETURN d LIMIT 99999;")!, new RegExp(`LIMIT ${ROW_LIMIT}$`));
  assert.match(passed("MATCH (d:District) RETURN d limit 5")!, /limit 5$/i);
});

test("a rule-path question returns the records and links to draw, without the search vectors", async () => {
  const got = await ask(handle.runLimited, "MATCH (p:Parcel {taxkey: '0000005250'})-[a:IN_DISTRICT]->(d:District)<-[b:FOR_DISTRICT]-(r:Rule)-[c:CITES]->(s:Section) RETURN p, a, d, b, r, c, s");
  assert.ok(got.ok);
  const labels = new Set(got.nodes.flatMap((n) => n.labels));
  assert.deepEqual([...labels].sort(), ["District", "Parcel", "Rule", "Section"]);
  assert.deepEqual([...new Set(got.links.map((l) => l.type))].sort(), ["CITES", "FOR_DISTRICT", "IN_DISTRICT"]);
  const ids = new Set(got.nodes.map((n) => n.id));
  assert.ok(got.links.every((l) => ids.has(l.from) && ids.has(l.to)));
  assert.equal(new Set(got.nodes.map((n) => n.id)).size, got.nodes.length);
  assert.ok(!JSON.stringify(got).includes("FLOAT32"));
  assert.ok(got.nodes.find((n) => n.labels[0] === "Section")!.properties.page);
  assert.ok(got.rows.length > 0 && got.rows.length <= ROW_LIMIT);
});

test("a table question returns plain rows, and a path is unpacked into its records and links", async () => {
  const table = await ask(handle.runLimited, "MATCH (d:District) WHERE d.rules_loaded = true RETURN d.name AS zone ORDER BY zone");
  assert.ok(table.ok);
  assert.deepEqual(table.columns, ["zone"]);
  assert.equal(table.rows.length, 27);
  assert.deepEqual([table.nodes, table.links], [[], []]);
  const viaPath = await ask(handle.runLimited, "MATCH q = (p:Parcel {taxkey: '0000005250'})-[:IN_DISTRICT]->(d) RETURN q");
  assert.ok(viaPath.ok);
  assert.deepEqual([viaPath.nodes.length, viaPath.links.length], [2, 1]);
});

test("a mistyped question comes back as a message, a write attempt changes nothing, and a runaway question is stopped", async () => {
  const typo = await ask(handle.runLimited, "MATCH (d:District RETURN d");
  assert.ok(!typo.ok && /syntax/i.test(typo.error));
  const before = await handle.run("MATCH (n) RETURN count(n) AS n");
  const write = await ask(handle.runLimited, "CREATE (:X {name: 'nope'})");
  assert.ok(!write.ok && /read-only/i.test(write.error));
  assert.deepEqual(await handle.run("MATCH (n) RETURN count(n) AS n"), before);
  const runaway = await ask(handle.runLimited, "MATCH (a:Parcel), (b:Parcel), (c:Parcel) RETURN count(*) AS n");
  assert.ok(!runaway.ok && /too long|timed out/i.test(runaway.error));
});

test("every sample question on the screen runs and returns something", async () => {
  assert.ok(SAMPLES.length >= 6);
  for (const s of SAMPLES) {
    const got = await ask(handle.runLimited, s.cypher);
    assert.ok(got.ok, `${s.title}: ${got.ok ? "" : got.error}`);
    assert.ok(got.rows.length > 0, s.title);
    if (s.view === "graph") assert.ok(got.nodes.length > 1 && got.links.length > 0, s.title);
  }
});
