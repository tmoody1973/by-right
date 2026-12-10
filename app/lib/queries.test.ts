// Tests run the real queries against the committed store and compare with the sheet Tarik checked.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { Database } from "@relate/relate";
import { lotPoints, rulePath, scenarios, searchLots, sources, type Run, FIND_LIST_LIMIT, findLots, housingTypes } from "./queries.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const db = Database.open(path.join(ROOT, "store"), { readOnly: true });
const conn = db.connect();
const run: Run = async (cypher, params) => (await conn.queryAsync(cypher, params ?? {})).rows as unknown as Record<string, unknown>[];
after(() => {
  conn.close();
  db.close();
});

function csv(file: string): Record<string, string>[] {
  const text = readFileSync(path.join(ROOT, file), "utf8");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const SHEET = [...csv("data/review/rules-current.csv"), ...csv("data/review/rules-commercial.csv")].filter((r) => ["y", "yes"].includes(r.checked.trim().toLowerCase()));
const KNOWN = csv("tests/fixtures/known_lots.csv");
const REPORT = JSON.parse(readFileSync(path.join(ROOT, "docs/store-report.json"), "utf8"));

for (const lot of KNOWN) {
  test(`rule path for ${lot.district} lot ${lot.taxkey} equals the checked sheet`, async () => {
    const got = await rulePath(run, lot.taxkey, "current");
    assert.ok(got);
    assert.deepEqual([got.lot.taxkey, got.lot.address, got.district.name, got.scenario], [lot.taxkey, lot.address, lot.district, "current"]);
    const want = SHEET.filter((r) => r.district === lot.district);
    const section = (r: Record<string, string>) => [r.section, ...(r.condition_section ? [r.condition_section.split("-").slice(0, 3).join("-")] : [])].sort();
    assert.deepEqual(
      got.uses.map((u) => [u.use, u.status, u.page, [...u.sections].sort(), u.conditionSection, u.condition]).sort(),
      want.filter((r) => r.kind === "use").map((r) => [r.use, r.status, Number(r.page), section(r), r.condition_section || null, r.condition || null]).sort(),
    );
    assert.deepEqual(
      got.standards.map((s) => [s.metric, s.value, s.unit, s.page, s.sections]).sort(),
      want.filter((r) => r.kind === "dimension" && r.value !== "").map((r) => [r.metric, Number(r.value), r.unit, Number(r.page), [r.section]]).sort(),
    );
    for (const row of [...got.uses, ...got.standards]) assert.ok(row.sections.length >= 1 && row.page > 0);
    const cited = new Set([...got.uses, ...got.standards].flatMap((r) => r.sections));
    assert.deepEqual(got.sections.map((s) => s.name).sort(), [...cited].sort());
    for (const s of got.sections) assert.ok(s.title && s.page > 0);
  });
}

test("units arithmetic is shown only where multi-family is permitted outright, and absent when a value is missing", async () => {
  const withBoth = (await run(
    `MATCH (p:Parcel {condo: false})-[:IN_DISTRICT]->(:District {name: 'RM4'}) WHERE p.lot_area_sf >= 4800 RETURN p.taxkey AS k, p.lot_area_sf AS a LIMIT 1`))[0];
  const perUnit = Number(SHEET.find((r) => r.district === "RM4" && r.metric === "min_lot_area_per_unit_sf")!.value);
  // RT4 has a per-unit value and a lot area, but multi-family is not a permitted use there: no arithmetic (Tarik, Dec 9).
  const rt4 = (await run(`MATCH (p:Parcel {condo: false})-[:IN_DISTRICT]->(:District {name: 'RT4'}) WHERE p.lot_area_sf >= 4800 RETURN p.taxkey AS k LIMIT 1`))[0];
  const rt4Path = (await rulePath(run, String(rt4.k), "current"))!;
  assert.ok(rt4Path.perUnit !== null && rt4Path.lot.lotArea !== null);
  assert.equal(rt4Path.unitsByArea, null);
  const got = await rulePath(run, String(withBoth.k), "current");
  assert.equal(got!.perUnit, perUnit);
  assert.equal(got!.unitsByArea, Math.floor(Number(withBoth.a) / perUnit));

  const condo = (await run(`MATCH (p:Parcel {condo: true})-[:IN_DISTRICT]->(:District {rules_loaded: true}) RETURN p.taxkey AS k LIMIT 1`))[0];
  const condoPath = await rulePath(run, String(condo.k), "current");
  assert.equal(condoPath!.lot.lotArea, null);
  assert.equal(condoPath!.lot.condo, true);
  assert.equal(condoPath!.unitsByArea, null);
  assert.ok(condoPath!.uses.length > 0);

  const rs1 = await rulePath(run, KNOWN.find((l) => l.district === "RS1")!.taxkey, "current");
  assert.equal(rs1!.perUnit, null);
  assert.equal(rs1!.unitsByArea, null);
});

test("a tax key that is unknown or malformed gives null, not an error", async () => {
  for (const bad of ["9999999999", "123", "", "0000005250'", "abc", "00000052500"]) assert.equal(await rulePath(run, bad, "current"), null);
  assert.equal(await rulePath(run, KNOWN[0].taxkey, "no-such-scenario"), null);
});

test("permits on a lot come back newest first with text dates", async () => {
  const k = (await run(`MATCH (pm:Permit)-[:ON_PARCEL]->(p:Parcel) WITH p, count(pm) AS n WHERE n >= 2 RETURN p.taxkey AS k, n LIMIT 1`))[0];
  const got = await rulePath(run, String(k.k), "current");
  assert.equal(got!.permits.length, Number(k.n));
  const dates = got!.permits.map((p) => p.issued);
  assert.deepEqual(dates, [...dates].sort().reverse());
  for (const p of got!.permits) assert.match(p.issued, /^\d{4}-\d{2}-\d{2}$/);
});

test("lot points cover every parcel and classes follow the checked use rules", async () => {
  const got = await lotPoints(run, "current");
  assert.equal(got.rows.length, REPORT.parcels);
  const want: Record<string, number> = {};
  for (const d of new Set(SHEET.map((r) => r.district))) {
    const ok = (use: string) => SHEET.some((r) => r.district === d && r.use === use && r.status === "permitted");
    want[d] = ok("Multi-family dwelling") ? 3 : ok("Two-family dwelling") ? 2 : ok("Single-family dwelling") ? 1 : 0;
  }
  assert.deepEqual(got.classes, want);
  assert.ok(Object.values(got.classes).every((c) => [0, 1, 2, 3].includes(c)));
  // Zones whose rules are not loaded have lots on the map and no class.
  const il1 = got.rows.filter((r) => r[3] === "IL1");
  assert.equal(il1.length, REPORT.per_district.IL1);
  assert.equal(got.classes.IL1, undefined);
  // Commercial zones are loaded: multi-family is permitted outright in LB2, and not in LB3 where it is limited.
  assert.equal(got.classes.LB2, 3);
  assert.equal(got.classes.LB3, 0);
  // Each lot carries its own zone and position, checked against a direct lookup.
  for (const lot of KNOWN) {
    const [direct] = await run("MATCH (p:Parcel {taxkey: $k})-[:IN_DISTRICT]->(d:District) RETURN p.lon AS x, p.lat AS y, d.name AS d", { k: lot.taxkey });
    assert.deepEqual(got.rows.find((r) => r[0] === lot.taxkey), [lot.taxkey, Number(direct.x), Number(direct.y), lot.district]);
  }
  assert.equal(new Set(got.rows.map((r) => r[0])).size, got.rows.length);
  for (const [k, lon, lat, d] of got.rows.slice(0, 500)) {
    assert.match(k, /^\d{10}$/);
    assert.ok(lon < -87.8 && lon > -88.1 && lat > 42.9 && lat < 43.2 && d in got.classes);
  }
});

test("search finds a lot by tax key, by dashed tax key and by the start of its address", async () => {
  const lot = KNOWN[1];
  assert.deepEqual((await searchLots(run, lot.taxkey)).map((r) => r.taxkey), [lot.taxkey]);
  const dashed = `${lot.taxkey.slice(0, 3)}-${lot.taxkey.slice(3, 7)}-${lot.taxkey.slice(7)}`;
  assert.deepEqual((await searchLots(run, dashed)).map((r) => r.taxkey), [lot.taxkey]);
  const typed = await searchLots(run, `  ${lot.address.toLowerCase().slice(0, 14)} `);
  assert.ok(typed.length >= 1 && typed.length <= 8);
  assert.ok(typed.some((r) => r.taxkey === lot.taxkey) && typed.every((r) => r.address.startsWith(lot.address.slice(0, 14))));
  assert.deepEqual(await searchLots(run, "ab"), []);
});

test("a search containing Cypher is treated as text and changes nothing", async () => {
  const before = await run("MATCH (p:Parcel) RETURN count(p) AS n");
  assert.deepEqual(await searchLots(run, "x'}) DETACH DELETE p //"), []);
  assert.deepEqual(await searchLots(run, '" OR 1=1 RETURN p'), []);
  assert.deepEqual(await run("MATCH (p:Parcel) RETURN count(p) AS n"), before);
});

test("a lot on the city's for-sale list says so in the city's words; other lots do not", async () => {
  const listed = await run("MATCH (p:Parcel) WHERE p.for_sale = true RETURN p.taxkey AS k, p.for_sale_listed AS listed, p.for_sale_pending AS pending ORDER BY k");
  assert.equal(listed.length, REPORT.for_sale.matched);
  for (const row of [listed[0], listed.find((r) => r.pending === true)!]) {
    const got = await rulePath(run, String(row.k), "current");
    assert.deepEqual(got!.lot.forSale, { listed: row.listed, pending: row.pending });
  }
  assert.equal((await rulePath(run, KNOWN[0].taxkey, "current"))!.lot.forSale, null);
  assert.equal((await sources(run)).for_sale.downloaded, REPORT.for_sale.read);
});

test("scenarios and data dates come from the store", async () => {
  assert.deepEqual(await scenarios(run), ["current"]);
  const s = await sources(run);
  assert.equal(s.mprop.downloaded, REPORT.mprop_downloaded);
  assert.deepEqual([s.permits.downloaded, s.permits.through], [REPORT.permits.downloaded, REPORT.permits.through]);
});

test("a rule path answers in under one second", async () => {
  const start = performance.now();
  for (const lot of KNOWN) await rulePath(run, lot.taxkey, "current");
  assert.ok((performance.now() - start) / KNOWN.length < 1000);
});

// Added after the independent review of Milestone 3.
test("each rule lists its sections in a fixed order", async () => {
  for (const lot of KNOWN) {
    const got = (await rulePath(run, lot.taxkey, "current"))!;
    for (const r of [...got.uses, ...got.standards]) assert.deepEqual(r.sections, [...r.sections].sort(), `${lot.district} ${JSON.stringify(r.sections)}`);
  }
});

test("a lot standard with no checked value is named as not held, not dropped", async () => {
  for (const lot of KNOWN) {
    const blank = SHEET.filter((r) => r.district === lot.district && r.kind === "dimension" && r.value.trim() === "").map((r) => r.metric).sort();
    assert.deepEqual((await rulePath(run, lot.taxkey, "current"))!.notHeld, blank, lot.district);
  }
});

test("a lot area this build set aside is flagged, so the screen does not say MPROP has none", async () => {
  // The example lot comes from the store (the build files are not in git); the count is checked against the build report.
  const [setAside] = await run("MATCH (p:Parcel) WHERE p.lot_area_unreliable = true RETURN p.taxkey AS taxkey ORDER BY taxkey LIMIT 1");
  const got = (await rulePath(run, String(setAside.taxkey), "current"))!;
  assert.equal(got.lot.lotArea, null);
  assert.equal(got.lot.areaSetAside, true);
  assert.equal((await rulePath(run, KNOWN[0].taxkey, "current"))!.lot.areaSetAside, false);
  const n = await run("MATCH (p:Parcel) WHERE p.lot_area_unreliable = true RETURN count(p) AS n");
  assert.equal(Number(n[0].n), REPORT.lot_area_unreliable);
});

test("lots that sit on the same map point are listed, so each can be reached", async () => {
  const got = (await rulePath(run, "0000005250", "current"))!;
  assert.ok(got.samePoint.lots.some((l) => l.taxkey === "4000943000"));
  assert.ok(!got.samePoint.lots.some((l) => l.taxkey === "0000005250"));
  assert.equal(got.samePoint.total, got.samePoint.lots.length);
  const [big] = await run("MATCH (p:Parcel) WITH p.lat AS lat, p.lon AS lon, count(p) AS n, collect(p.taxkey)[0] AS k ORDER BY n DESC LIMIT 1 RETURN n, k");
  const stack = (await rulePath(run, String(big.k), "current"))!.samePoint;
  assert.equal(stack.total, Number(big.n) - 1);
  assert.equal(stack.lots.length, 50);
});

test("a lot in a zone whose rules are not loaded answers with the lot and says the rules are not loaded", async () => {
  const [lot] = await run("MATCH (p:Parcel)-[:IN_DISTRICT]->(:District {name: 'IL1'}) RETURN p.taxkey AS k, p.address AS address ORDER BY k LIMIT 1");
  const got = (await rulePath(run, String(lot.k), "current"))!;
  assert.equal(got.district.name, "IL1");
  assert.equal(got.district.rulesLoaded, false);
  assert.deepEqual([got.uses, got.standards, got.sections, got.notHeld, got.unitsByArea], [[], [], [], [], null]);
  assert.equal((await rulePath(run, KNOWN[0].taxkey, "current"))!.district.rulesLoaded, true);
  assert.ok((await searchLots(run, String(lot.address))).some((h) => h.taxkey === lot.k));
});

test("a lot in a commercial zone answers from the commercial tables, with their sections", async () => {
  const lot = async (zone: string) => String((await run(`MATCH (p:Parcel {lot_area_unreliable: false})-[:IN_DISTRICT]->(:District {name: '${zone}'}) WHERE p.lot_area_sf > 2000 RETURN p.taxkey AS k ORDER BY k LIMIT 1`))[0].k);
  const lb2 = (await rulePath(run, await lot("LB2"), "current"))!;
  assert.equal(lb2.district.rulesLoaded, true);
  assert.equal(lb2.uses.find((u) => u.use === "Multi-family dwelling")!.status, "permitted");
  assert.deepEqual(lb2.uses.find((u) => u.use === "Multi-family dwelling")!.sections, ["295-603-1"]);
  const value = (m: string) => lb2.standards.find((s) => s.metric === m)?.value;
  assert.deepEqual([value("min_lot_area_per_unit_sf"), value("height_min_ft"), value("height_max_ft")], [800, 18, 60]);
  assert.deepEqual(lb2.sections.map((s) => [s.name, s.page]), [["295-603-1", 812], ["295-603-2", 816], ["295-605-2", 824]]);
  assert.equal(lb2.unitsByArea, Math.floor(lb2.lot.lotArea! / 800));
  // The residential lot-size rows are not in the commercial table, so they are not reported as missing.
  assert.deepEqual(lb2.notHeld, []);
  // LB3: dwellings are a limited use with a quoted condition, so no arithmetic is offered.
  const lb3 = (await rulePath(run, await lot("LB3"), "current"))!;
  const multi = lb3.uses.find((u) => u.use === "Multi-family dwelling")!;
  assert.deepEqual([multi.status, multi.conditionSection, lb3.unitsByArea], ["limited", "295-603-2-a", null]);
  assert.match(multi.condition!, /No dwelling unit shall be permitted in the street-level area/);
});

test("assessed value comes with its year, and a lot without one says so with null", async () => {
  const [row] = await run("MATCH (p:Parcel) WHERE p.assessed_total > 0 AND p.exempt_total = 0 RETURN p.taxkey AS k, p.assessed_land AS land, p.assessed_improvements AS imp, p.assessed_total AS total, p.assessment_year AS year ORDER BY k LIMIT 1");
  const got = (await rulePath(run, String(row.k), "current"))!.lot.assessed;
  assert.deepEqual(got, { land: Number(row.land), improvements: Number(row.imp), total: Number(row.total), exemptTotal: 0, year: Number(row.year) });
  assert.equal(got!.land + got!.improvements, got!.total);
});

test("find lots: the count equals a direct count, and sampled lots really meet every filter", async () => {
  const got = await findLots(run, { use: "Two-family dwelling", vacant: true, cityOwned: true, forSale: false, minArea: null });
  assert.equal(got.total, REPORT.reverse_search_two_family_permitted_vacant_city_owned);
  assert.equal(got.points.length, got.total);
  const [blank] = await run("MATCH (p:Parcel) WHERE p.taxkey IN $keys AND p.lot_area_sf IS NULL RETURN count(p) AS n", { keys: got.points.map((p) => p[0]) });
  assert.equal(got.noArea, Number(blank.n));
  assert.ok(got.noArea > 0);
  assert.ok(got.lots.length > 0 && got.lots.length <= FIND_LIST_LIMIT);
  for (const lot of got.lots.filter((_, i) => i % Math.ceil(got.lots.length / 10) === 0).slice(0, 10)) {
    const path = (await rulePath(run, lot.taxkey, "current"))!;
    assert.equal(path.uses.find((u) => u.use === "Two-family dwelling")!.status, "permitted", lot.taxkey);
    assert.deepEqual([path.lot.vacant, path.lot.cityOwned, path.district.name, path.lot.lotArea], [true, true, lot.district, lot.area], lot.taxkey);
  }
});

test("find lots: for-sale and minimum-size filters narrow the list, and a size filter leaves out lots whose area is set aside", async () => {
  const sale = await findLots(run, { use: "Single-family dwelling", vacant: false, cityOwned: false, forSale: true, minArea: null });
  const [direct] = await run(`MATCH (p:Parcel {for_sale: true})-[:IN_DISTRICT]->(d:District)<-[:FOR_DISTRICT]-(r:Rule {kind: 'use', status: 'permitted'})-[:FOR_USE]->(:Use {name: 'Single-family dwelling'}),
                                    (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'}) RETURN count(p) AS n`);
  assert.equal(sale.total, Number(direct.n));
  assert.ok(sale.total > 0 && sale.lots.every((l) => l.forSale));
  const big = await findLots(run, { use: "Multi-family dwelling", vacant: true, cityOwned: false, forSale: false, minArea: 10000 });
  const all = await findLots(run, { use: "Multi-family dwelling", vacant: true, cityOwned: false, forSale: false, minArea: null });
  assert.ok(big.total > 0 && big.total < all.total);
  assert.ok(big.lots.every((l) => l.area !== null && l.area >= 10000));
  const [setAside] = await run("MATCH (p:Parcel {lot_area_unreliable: true}) WHERE p.taxkey IN $keys RETURN count(p) AS n", { keys: big.points.map((p) => p[0]) });
  assert.equal(Number(setAside.n), 0);
});

test("find lots: a housing type the graph does not hold is refused, not answered with zero", async () => {
  await assert.rejects(findLots(run, { use: "Castle", vacant: false, cityOwned: false, forSale: false, minArea: null }), /housing type/);
  assert.deepEqual(await housingTypes(run), ["Accessory dwelling unit", "Attached single-family dwelling", "Multi-family dwelling", "Single-family dwelling", "Two-family dwelling"]);
});
