// Every question the app asks the graph. Each function takes `run`, so the same code is used by the
// route handlers and by the tests. User text only ever travels as a parameter, never inside the Cypher.

export type Row = Record<string, unknown>;
export type Param = string | number | boolean | null | string[];
export type Run = (cypher: string, params?: Record<string, Param>) => Promise<Row[]>;

export type UseRule = { use: string; status: string; page: number; sections: string[]; conditionSection: string | null; condition: string | null };
export type Standard = { metric: string; value: number; unit: string; page: number; sections: string[] };
export type Permit = { recordId: string; type: string; issued: string; newConstruction: boolean; commercial: boolean };
export type RulePath = {
  scenario: string;
  lot: { taxkey: string; address: string; lotArea: number | null; condo: boolean; vacant: boolean; cityOwned: boolean; unitsExisting: number | null; lat: number; lon: number; areaSetAside: boolean;
         assessed: { land: number | null; improvements: number | null; total: number; exemptTotal: number | null; year: number | null } | null; forSale: { listed: string; pending: boolean } | null };
  district: { name: string; family: string; rulesLoaded: boolean };
  uses: UseRule[];
  standards: Standard[];
  sections: { name: string; title: string; page: number }[];
  notHeld: string[];
  samePoint: { total: number; lots: { taxkey: string; address: string }[] };
  perUnit: number | null;
  unitsByArea: number | null;
  permits: Permit[];
};
export type LotHit = { taxkey: string; address: string; district: string; lat: number; lon: number };

const PER_UNIT = "min_lot_area_per_unit_sf";
const RESIDENTIAL_STANDARDS = "295-505-2";
export const LOT_METRICS = ["min_lot_area_attached_sf", "min_lot_area_detached_sf", PER_UNIT, "min_lot_width_attached_ft", "min_lot_width_detached_ft"];
const SAME_POINT_LIMIT = 50;
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const str = (v: unknown): string => String(v ?? "");

export async function scenarios(run: Run): Promise<string[]> {
  return (await run("MATCH (s:Scenario) RETURN s.name AS name ORDER BY name")).map((r) => str(r.name));
}

/** Saved what-if examples: scenarios that carry a label. The live draft has none, so it is not listed. */
export type SavedExample = { name: string; label: string };
export async function savedExamples(run: Run): Promise<SavedExample[]> {
  return (await run("MATCH (s:Scenario) WHERE s.label IS NOT NULL RETURN s.name AS name, s.label AS label ORDER BY s.label"))
    .map((r) => ({ name: str(r.name), label: str(r.label) }));
}

export async function sources(run: Run): Promise<Record<string, { downloaded: string; through?: string }>> {
  const rows = await run("MATCH (s:Source) RETURN s.name AS name, toString(s.downloaded) AS downloaded, toString(s.through) AS through");
  return Object.fromEntries(rows.map((r) => [str(r.name), { downloaded: str(r.downloaded), ...(r.through ? { through: str(r.through) } : {}) }]));
}

/** 1 = single-family only, 2 = two-family, 3 = multi-family: the most housing the zone permits outright.
 *  0 = the zone has checked use rules and permits none of these outright (each is limited, special or prohibited). */
export async function districtClasses(run: Run, scenario: string): Promise<Record<string, 0 | 1 | 2 | 3>> {
  const rows = await run(
    `MATCH (r:Rule {kind: 'use'})-[:IN_SCENARIO]->(:Scenario {name: $scenario}),
           (r)-[:FOR_DISTRICT]->(d:District), (r)-[:FOR_USE]->(u:Use)
     RETURN d.name AS district, collect(CASE WHEN r.status = 'permitted' THEN u.name END) AS uses`,
    { scenario },
  );
  const out: Record<string, 0 | 1 | 2 | 3> = {};
  for (const r of rows) {
    const uses = r.uses as string[];
    const cls = uses.includes("Multi-family dwelling") ? 3 : uses.includes("Two-family dwelling") ? 2 : uses.includes("Single-family dwelling") ? 1 : 0;
    out[str(r.district)] = cls;
  }
  return out;
}

export async function lotPoints(run: Run, scenario: string): Promise<{ classes: Record<string, 0 | 1 | 2 | 3>; rows: [string, number, number, string][] }> {
  const classes = await districtClasses(run, scenario);
  // Asked zone by zone (19 rows of lists): measured about twice as fast as one row per lot.
  const zones = await run(
    "MATCH (d:District)<-[:IN_DISTRICT]-(p:Parcel) RETURN d.name AS d, collect(p.taxkey) AS k, collect(p.lon) AS x, collect(p.lat) AS y",
  );
  const rows: [string, number, number, string][] = [];
  for (const z of zones) {
    const [k, x, y, d] = [z.k as string[], z.x as number[], z.y as number[], str(z.d)];
    for (let i = 0; i < k.length; i++) rows.push([k[i], Number(x[i]), Number(y[i]), d]);
  }
  return { classes, rows };
}

export async function rulePath(run: Run, taxkey: string, scenario: string): Promise<RulePath | null> {
  if (!/^\d{10}$/.test(taxkey)) return null;
  const [lot] = await run(
    `MATCH (p:Parcel {taxkey: $taxkey})-[:IN_DISTRICT]->(d:District), (s:Scenario {name: $scenario})
     RETURN p.taxkey AS taxkey, p.address AS address, p.lot_area_sf AS area, p.condo AS condo, p.vacant AS vacant,
            p.city_owned AS city, p.units_existing AS units, p.lat AS lat, p.lon AS lon, p.for_sale AS sale, p.for_sale_listed AS listed, p.for_sale_pending AS pending, p.lot_area_unreliable AS setAside,
            p.assessed_land AS aLand, p.assessed_improvements AS aImp, p.assessed_total AS aTotal, p.exempt_total AS aExempt, p.assessment_year AS aYear,
            d.rules_loaded AS loaded,
            d.name AS district, d.family AS family`,
    { taxkey, scenario },
  );
  if (!lot) return null;

  const rules = await run(
    `MATCH (:District {name: $district})<-[:FOR_DISTRICT]-(r:Rule)-[:IN_SCENARIO]->(:Scenario {name: $scenario})
     MATCH (r)-[:CITES]->(sec:Section)
     OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
     RETURN r.name AS name, r.kind AS kind, r.status AS status, r.metric AS metric, r.value AS value, r.unit AS unit,
            r.page AS page, r.condition_section AS cs, r.body AS body, u.name AS use, collect(sec.name) AS sections`,
    { district: str(lot.district), scenario },
  );
  const uses: UseRule[] = rules.filter((r) => r.kind === "use").map((r) => ({
    use: str(r.use), status: str(r.status), page: Number(r.page), sections: [...(r.sections as string[])].sort(),
    conditionSection: r.cs ? str(r.cs) : null,
    condition: /Condition \(s\. [^)]+\): "([\s\S]*)"\s*$/.exec(str(r.body))?.[1] ?? null,
  }));
  const standards: Standard[] = rules.filter((r) => r.kind === "dimension" && r.value !== null && r.value !== undefined).map((r) => ({
    metric: str(r.metric), value: Number(r.value), unit: str(r.unit), page: Number(r.page), sections: [...(r.sections as string[])].sort(),
  }));
  const cited = [...new Set([...uses, ...standards].flatMap((r) => r.sections))];
  const sections = (await run("MATCH (s:Section) WHERE s.name IN $names RETURN s.name AS name, s.title AS title, s.page AS page ORDER BY name", { names: cited }))
    .map((r) => ({ name: str(r.name), title: str(r.title), page: Number(r.page) }));

  const permits: Permit[] = (await run(
    `MATCH (pm:Permit)-[:ON_PARCEL]->(:Parcel {taxkey: $taxkey})
     RETURN pm.record_id AS id, pm.permit_type AS type, toString(pm.issued) AS issued, pm.new_construction AS nc, pm.commercial AS commercial`,
    { taxkey },
  )).map((r) => ({ recordId: str(r.id), type: str(r.type), issued: str(r.issued), newConstruction: r.nc === true, commercial: r.commercial === true }))
    .sort((a, b) => (a.issued < b.issued ? 1 : a.issued > b.issued ? -1 : 0));

  // Condo units and split lots are placed on one point; a map click reaches only one of them.
  const here = { lat: Number(lot.lat), lon: Number(lot.lon), taxkey };
  const where = "MATCH (p:Parcel) WHERE p.lat = $lat AND p.lon = $lon AND p.taxkey <> $taxkey";
  const [stack] = await run(`${where} RETURN count(p) AS n`, here);
  const stacked = Number(stack?.n ?? 0) === 0 ? [] : await run(`${where} RETURN p.taxkey AS taxkey, p.address AS address ORDER BY address, taxkey LIMIT ${SAME_POINT_LIMIT}`, here);

  const lotArea = num(lot.area);
  const perUnit = standards.find((s) => s.metric === PER_UNIT)?.value ?? null;
  const rulesLoaded = lot.loaded === true;
  // The division is shown only where multi-family is a permitted use: elsewhere it reads as an allowance the use table does not give.
  const multiFamily = uses.some((u) => u.use === "Multi-family dwelling" && u.status === "permitted");
  return {
    scenario,
    lot: { taxkey: str(lot.taxkey), address: str(lot.address), lotArea, condo: lot.condo === true, vacant: lot.vacant === true,
           cityOwned: lot.city === true, unitsExisting: num(lot.units), lat: Number(lot.lat), lon: Number(lot.lon), areaSetAside: lot.setAside === true,
           assessed: num(lot.aTotal) === null ? null
             : { land: num(lot.aLand), improvements: num(lot.aImp), total: Number(lot.aTotal), exemptTotal: num(lot.aExempt), year: num(lot.aYear) },
           forSale: lot.sale === true ? { listed: str(lot.listed), pending: lot.pending === true } : null },
    district: { name: str(lot.district), family: str(lot.family), rulesLoaded },
    uses, standards, sections, perUnit,
    // Only zones whose standards come from the residential table (s. 295-505-2) have these rows to be missing.
    notHeld: !standards.some((s) => s.sections.includes(RESIDENTIAL_STANDARDS)) ? [] : LOT_METRICS.filter((m) => !standards.some((s) => s.metric === m)).sort(),
    samePoint: { total: Number(stack?.n ?? 0), lots: stacked.map((r) => ({ taxkey: str(r.taxkey), address: str(r.address) })) },
    // Arithmetic only: lot area divided by the per-unit rule. Other rules are not modeled.
    unitsByArea: multiFamily && lotArea !== null && perUnit ? Math.floor(lotArea / perUnit) : null,
    permits,
  };
}

export async function searchLots(run: Run, q: string): Promise<LotHit[]> {
  const text = q.trim().toUpperCase().replace(/\s+/g, " ");
  const digits = /^[\d\s-]+$/.test(text) ? text.replace(/\D/g, "") : "";
  const ret = "RETURN p.taxkey AS taxkey, p.address AS address, d.name AS district, p.lat AS lat, p.lon AS lon";
  let rows: Row[];
  if (digits.length === 10) rows = await run(`MATCH (p:Parcel {taxkey: $q})-[:IN_DISTRICT]->(d:District) ${ret}`, { q: digits });
  else if (text.length < 3) return [];
  else rows = await run(`MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District) WHERE p.address STARTS WITH $q ${ret} ORDER BY address LIMIT 8`, { q: text });
  return rows.map((r) => ({ taxkey: str(r.taxkey), address: str(r.address), district: str(r.district), lat: Number(r.lat), lon: Number(r.lon) }));
}

export type ChangedRule = { rule: string; district: string; kind: string; metric: string | null; use: string | null; before: string; after: string;
  unit: string | null; sections: string[]; page: number; lotsInZone: number };
export type ChangedLot = { taxkey: string; address: string; district: string; before: number; after: number; lat: number; lon: number };
export type Diff = { hasDraft: boolean; changed: ChangedRule[]; lots: ChangedLot[]; unitsBefore: number; unitsAfter: number };

/** What differs between current law and another scenario: the rules that changed, and the lots whose whole-unit arithmetic moves. */
export async function scenarioDiff(run: Run, other = "draft"): Promise<Diff> {
  const [has] = await run("MATCH (s:Scenario {name: $other}) RETURN count(s) AS n", { other });
  if (Number(has?.n ?? 0) === 0) return { hasDraft: false, changed: [], lots: [], unitsBefore: 0, unitsAfter: 0 };
  // ponytail: rules are paired by name, so a note added or deleted in the vault is not reported; add when the demo needs it.
  const rules = await run(
    `MATCH (c:Rule)-[:IN_SCENARIO]->(:Scenario {name: 'current'}), (c)-[:FOR_DISTRICT]->(d:District)
     MATCH (b:Rule) WHERE b.name = $other + ':' + c.name
       AND (coalesce(toString(c.value), '') <> coalesce(toString(b.value), '') OR coalesce(c.status, '') <> coalesce(b.status, ''))
     MATCH (c)-[:CITES]->(s:Section)
     OPTIONAL MATCH (c)-[:FOR_USE]->(u:Use)
     RETURN c.name AS rule, d.name AS district, c.kind AS kind, c.metric AS metric, u.name AS use, c.unit AS unit, c.page AS page,
            c.value AS v0, b.value AS v1, c.status AS s0, b.status AS s1, collect(s.name) AS sections
     ORDER BY rule`, { other });
  const zones = [...new Set(rules.map((r) => str(r.district)))];
  const counts = new Map((await run("MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District) WHERE d.name IN $zones RETURN d.name AS d, count(p) AS n", { zones }))
    .map((r) => [str(r.d), Number(r.n)]));
  const changed: ChangedRule[] = rules.map((r) => ({
    rule: str(r.rule), district: str(r.district), kind: str(r.kind), metric: r.metric ? str(r.metric) : null, use: r.use ? str(r.use) : null,
    before: r.kind === "dimension" ? String(Number(r.v0)) : str(r.s0), after: r.kind === "dimension" ? String(Number(r.v1)) : str(r.s1),
    unit: r.unit ? str(r.unit) : null, sections: [...(r.sections as string[])].sort(), page: Number(r.page), lotsInZone: counts.get(str(r.district)) ?? 0,
  }));
  // Unit counts are compared only where multi-family is a permitted use in both scenarios and the lot's area is reliable.
  const lots: ChangedLot[] = (await run(
    `MATCH (a:Rule {metric: $perUnit})-[:IN_SCENARIO]->(:Scenario {name: 'current'}), (a)-[:FOR_DISTRICT]->(d:District)
     MATCH (b:Rule) WHERE b.name = $other + ':' + a.name AND b.value <> a.value
     MATCH (m:Rule {kind: 'use', status: 'permitted'})-[:FOR_DISTRICT]->(d), (m)-[:FOR_USE]->(:Use {name: 'Multi-family dwelling'}),
           (m)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
     MATCH (md:Rule {status: 'permitted'}) WHERE md.name = $other + ':' + m.name
     MATCH (p:Parcel {lot_area_unreliable: false})-[:IN_DISTRICT]->(d) WHERE p.lot_area_sf IS NOT NULL
     WITH p, d, toInteger(floor(toFloat(p.lot_area_sf) / a.value)) AS before, toInteger(floor(toFloat(p.lot_area_sf) / b.value)) AS after
     WHERE before <> after
     RETURN p.taxkey AS taxkey, p.address AS address, d.name AS district, before, after, p.lat AS lat, p.lon AS lon
     ORDER BY district, address, taxkey`, { other, perUnit: PER_UNIT }))
    .map((r) => ({ taxkey: str(r.taxkey), address: str(r.address), district: str(r.district), before: Number(r.before), after: Number(r.after),
                   lat: Number(r.lat), lon: Number(r.lon) }));
  return { hasDraft: true, changed, lots, unitsBefore: lots.reduce((n, l) => n + l.before, 0), unitsAfter: lots.reduce((n, l) => n + l.after, 0) };
}

export const FIND_LIST_LIMIT = 200;
export type FindFilters = { use: string; vacant: boolean; cityOwned: boolean; forSale: boolean; minArea: number | null };
export type FoundLot = { taxkey: string; address: string; district: string; area: number | null; vacant: boolean; cityOwned: boolean; forSale: boolean };
export type Found = { total: number; noArea: number; lots: FoundLot[]; points: [string, number, number][]; zones: [string, number][] };

export const housingTypes = async (run: Run): Promise<string[]> =>
  (await run("MATCH (u:Use) RETURN u.name AS name ORDER BY name")).map((r) => str(r.name));

/** Reverse search: start from a housing type, walk to the zones that permit it outright, then to the lots that pass the filters. */
export async function findLots(run: Run, f: FindFilters, scenario = "current"): Promise<Found> {
  if (!(await housingTypes(run)).includes(f.use)) throw new Error(`Unknown housing type: ${f.use}`);
  // Each condition is added only when its filter is on; the values travel as parameters, never as text.
  const where = [
    f.vacant ? "p.vacant = true" : null,
    f.cityOwned ? "p.city_owned = true" : null,
    f.forSale ? "p.for_sale = true" : null,
    // A minimum size cannot be judged where MPROP's lot area is set aside (condos, lots sharing one record).
    f.minArea !== null ? "p.lot_area_unreliable = false AND p.lot_area_sf >= $minArea" : null,
  ].filter(Boolean).join(" AND ");
  const rows = await run(
    `MATCH (:Use {name: $use})<-[:FOR_USE]-(r:Rule {kind: 'use', status: 'permitted'})-[:FOR_DISTRICT]->(d:District)<-[:IN_DISTRICT]-(p:Parcel)
     MATCH (r)-[:IN_SCENARIO]->(:Scenario {name: $scenario})
     ${where ? `WHERE ${where}` : ""}
     RETURN p.taxkey AS taxkey, p.address AS address, d.name AS district, p.lot_area_sf AS area, p.lot_area_unreliable AS setAside,
            p.vacant AS vacant, p.city_owned AS city, p.for_sale AS sale, p.lon AS lon, p.lat AS lat
     ORDER BY address, taxkey`,
    { use: f.use, scenario, minArea: f.minArea ?? 0 },
  );
  const zones = new Map<string, number>();
  for (const r of rows) zones.set(str(r.district), (zones.get(str(r.district)) ?? 0) + 1);
  return {
    total: rows.length,
    noArea: rows.filter((r) => r.setAside === true || num(r.area) === null).length, // MPROP often records no area, mostly on city lots
    lots: rows.slice(0, FIND_LIST_LIMIT).map((r) => ({
      taxkey: str(r.taxkey), address: str(r.address), district: str(r.district), area: r.setAside === true ? null : num(r.area),
      vacant: r.vacant === true, cityOwned: r.city === true, forSale: r.sale === true,
    })),
    points: rows.map((r) => [str(r.taxkey), Number(r.lon), Number(r.lat)]),
    zones: [...zones].sort((a, b) => b[1] - a[1]),
  };
}
