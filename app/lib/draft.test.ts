// What-if: a saved edit to a rule note becomes the draft scenario in a copy of the store, and the diff
// lists the lots whose arithmetic changes. Everything here runs on temporary copies; the committed
// vault and store are never written.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { handleFor, STORE_MARKER } from "./db.ts";
import { draftPass, resetDraft } from "./draft.ts";
import { savedExamples, scenarioDiff } from "./queries.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const dir = mkdtempSync(path.join(tmpdir(), "byright-draft-"));
const [vault, store] = [path.join(dir, "vault"), path.join(dir, "store")];
cpSync(path.join(ROOT, "vault"), vault, { recursive: true });
cpSync(path.join(ROOT, "store"), store, { recursive: true });
after(() => rmSync(dir, { recursive: true, force: true }));

const NOTE = path.join(vault, "Rule/RM4-min-lot-area-per-unit-sf.md");
const original = readFileSync(NOTE, "utf8");
const run = () => handleFor(store, 0).run;
const currentRules = async () => JSON.stringify(await run()(
  "MATCH (r:Rule)-[:IN_SCENARIO]->(:Scenario {name: 'current'}) RETURN r.name AS n, r.value AS v, r.status AS s, r.body AS b ORDER BY n"));

test("the committed store has no draft, and the diff says so instead of guessing", async () => {
  const got = await scenarioDiff(handleFor(path.join(ROOT, "store")).run);
  assert.deepEqual(got, { hasDraft: false, changed: [], lots: [], unitsBefore: 0, unitsAfter: 0 });
});

test("a first pass copies every rule note into the draft, and nothing differs from current law", async () => {
  const before = await currentRules();
  const pass = await draftPass(vault, store);
  assert.equal(pass.rules, 232);
  const got = await scenarioDiff(run());
  assert.deepEqual([got.hasDraft, got.changed, got.lots], [true, [], []]);
  assert.equal(await currentRules(), before);
});

test("editing one number changes exactly the lots whose whole-unit count moves, and current law is untouched", async () => {
  const before = await currentRules();
  const stamp = statSync(path.join(store, STORE_MARKER)).mtimeMs;
  writeFileSync(NOTE, original.replace("value: 1200", "value: 600"));
  await draftPass(vault, store);
  assert.notEqual(statSync(path.join(store, STORE_MARKER)).mtimeMs, stamp, "the app reopens the store when this file changes");
  const got = await scenarioDiff(run());
  assert.deepEqual(got.changed, [{ rule: "RM4-min-lot-area-per-unit-sf", district: "RM4", kind: "dimension", metric: "min_lot_area_per_unit_sf", use: null,
    before: "1200", after: "600", unit: "sf", sections: ["295-505-2"], page: 786, lotsInZone: got.changed[0].lotsInZone }]);
  // Counted again here, outside the graph query, from the plain lot rows.
  const lots = await run()("MATCH (p:Parcel {lot_area_unreliable: false})-[:IN_DISTRICT]->(:District {name: 'RM4'}) WHERE p.lot_area_sf IS NOT NULL RETURN p.taxkey AS k, p.lot_area_sf AS a");
  const want = lots.filter((l) => Math.floor(Number(l.a) / 1200) !== Math.floor(Number(l.a) / 600));
  assert.ok(want.length > 100);
  assert.deepEqual(got.lots.map((l) => l.taxkey).sort(), want.map((l) => String(l.k)).sort());
  const one = got.lots[0];
  const area = Number(lots.find((l) => l.k === one.taxkey)!.a);
  assert.deepEqual([one.district, one.before, one.after], ["RM4", Math.floor(area / 1200), Math.floor(area / 600)]);
  assert.ok(one.address && Number.isFinite(one.lat) && Number.isFinite(one.lon));
  assert.equal(got.unitsBefore, want.reduce((n, l) => n + Math.floor(Number(l.a) / 1200), 0));
  assert.equal(got.unitsAfter, want.reduce((n, l) => n + Math.floor(Number(l.a) / 600), 0));
  assert.equal(await currentRules(), before);
});

test("a note saved with a value that is not a whole number above zero is refused, and the last good draft stays", async () => {
  const good = JSON.stringify(await scenarioDiff(run()));
  for (const bad of ["value: 0", "value: abc", "value: -5", "value: 12.5"]) {
    writeFileSync(NOTE, original.replace("value: 1200", bad));
    await assert.rejects(draftPass(vault, store), /RM4-min-lot-area-per-unit-sf/, bad);
    assert.equal(JSON.stringify(await scenarioDiff(run())), good, bad);
  }
});

test("a changed status is listed as a changed rule, with no claim about unit counts", async () => {
  writeFileSync(NOTE, original);
  const use = path.join(vault, "Rule/RS6-two-family-dwelling-use.md");
  const text = readFileSync(use, "utf8");
  const from = /^status: (\w+)$/m.exec(text)![1];
  const to = from === "permitted" ? "prohibited" : "permitted";
  writeFileSync(use, text.replace(`status: ${from}`, `status: ${to}`));
  await draftPass(vault, store);
  const got = await scenarioDiff(run());
  assert.deepEqual(got.changed.map((c) => [c.rule, c.use, c.before, c.after]), [["RS6-two-family-dwelling-use", "Two-family dwelling", from, to]]);
  assert.ok(got.changed[0].lotsInZone > 0);
  assert.deepEqual(got.lots, []);
});

test("reset puts every edited note back to current law, byte for byte where the edit was the value", async () => {
  writeFileSync(NOTE, original.replace("value: 1200", "value: 600"));
  await draftPass(vault, store);
  const changed = (await scenarioDiff(run())).changed;
  assert.equal(changed.length, 2);
  assert.equal(resetDraft(vault, changed), 2);
  assert.equal(readFileSync(NOTE, "utf8"), original);
  await draftPass(vault, store);
  assert.deepEqual((await scenarioDiff(run())).changed, []);
});

test("a saved example is kept under its own name beside the draft, listed with its label, and changes nothing else", async () => {
  const before = await currentRules();
  const rm1 = path.join(vault, "Rule/RM1-min-lot-area-per-unit-sf.md");
  const was = readFileSync(rm1, "utf8");
  writeFileSync(rm1, was.replace("value: 2400", "value: 1200"));
  await draftPass(vault, store, "example-rm1", "RM1: 2,400 to 1,200 sf per home");
  writeFileSync(rm1, was);
  const got = await scenarioDiff(run(), "example-rm1");
  assert.deepEqual(got.changed.map((c) => [c.rule, c.before, c.after]), [["RM1-min-lot-area-per-unit-sf", "2400", "1200"]]);
  assert.ok(got.lots.length > 0 && got.lots.every((l) => l.district === "RM1"));
  assert.deepEqual((await scenarioDiff(run())).changed, [], "the draft from the test above is still unedited");
  assert.deepEqual(await savedExamples(run()), [{ name: "example-rm1", label: "RM1: 2,400 to 1,200 sf per home" }]);
  assert.equal(await currentRules(), before);
});
