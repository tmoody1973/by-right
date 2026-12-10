// Ask: a question is turned into a vector on this computer and matched against the sections in the committed store.
import assert from "node:assert/strict";
import path from "node:path";
import { after, test } from "node:test";
import { Database } from "@relate/relate";
import { askLaw, DIMENSIONS, embed } from "./ask.ts";
import type { Run } from "./queries.ts";

const db = Database.open(path.resolve(import.meta.dirname, "../../store"), { readOnly: true });
const conn = db.connect();
const run: Run = async (cypher, params) => (await conn.queryAsync(cypher, params ?? {})).rows as unknown as Record<string, unknown>[];
after(() => {
  conn.close();
  db.close();
});
const dot = (a: number[], b: number[]) => a.reduce((n, x, i) => n + x * b[i], 0);

test("the app's vectors match the ones the build stored: a section's own text lands on its stored vector", async () => {
  const rows = await run("MATCH (s:Section) RETURN s.name AS name, s.title AS title, s.body AS body, s.embedding AS e ORDER BY name");
  assert.equal(rows.length, 6);
  for (const r of rows) {
    const mine = await embed(`${r.title}. ${r.body}`);
    assert.equal(mine.length, DIMENSIONS);
    assert.ok(Math.abs(dot(mine, mine) - 1) < 1e-3, "unit length");
    const stored = (r.e as { values: number[] }).values;
    assert.ok(dot(mine, stored) > 0.98, `${r.name}: similarity ${dot(mine, stored).toFixed(4)}`);
  }
});

test("a question returns sections with number, page and score, best first, and never more than asked for", async () => {
  const got = await askLaw(run, "How tall can a building be?", null);
  assert.equal(got.sections.length, 3);
  assert.deepEqual(got.sections.map((s) => s.score), [...got.sections.map((s) => s.score)].sort((a, b) => b - a));
  for (const s of got.sections) {
    assert.match(s.name, /^295-\d+-\d+$/);
    assert.ok(s.page > 0 && s.title && s.body && s.score > 0 && s.score <= 1);
  }
  // Height limits are in the two design standards tables, not the use tables.
  assert.match(got.sections[0].title, /DESIGN STANDARDS/);
  assert.equal(got.lot, null);
});

test("with a lot, each matched section carries that lot's own rules citing it, and nothing from other zones", async () => {
  const got = await askLaw(run, "minimum lot area for each dwelling unit", "1180271000"); // 6863 N 76TH ST, LB2
  assert.deepEqual(got.lot, { taxkey: "1180271000", address: "6863 N 76TH ST", district: "LB2" });
  const design = got.sections.find((s) => s.name === "295-605-2")!;
  assert.ok(design, "the commercial design standards section is among the matches");
  assert.deepEqual(design.rules.find((r) => r.metric === "min_lot_area_per_unit_sf"), { rule: "LB2-min-lot-area-per-unit-sf", kind: "dimension", metric: "min_lot_area_per_unit_sf", use: null, status: null, value: 800, unit: "sf" });
  assert.ok(got.sections.every((s) => s.rules.every((r) => r.rule.startsWith("LB2-"))));
  assert.deepEqual(got.sections.find((s) => s.name === "295-505-2")?.rules ?? [], []); // residential table: no LB2 rules
});

test("an empty or oversized question, or an unknown lot, is refused", async () => {
  await assert.rejects(askLaw(run, "   ", null), /question/i);
  await assert.rejects(askLaw(run, "x".repeat(501), null), /question/i);
  await assert.rejects(askLaw(run, "height", "0000000000"), /lot/i);
});
