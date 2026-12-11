// The what-if writer. It reads the rule notes as they are on disk right now (through Relate, read-only),
// and writes them into the store as the `draft` scenario. Rules of other scenarios are never touched.
// Server-side only, and only ever pointed at a working copy of the store (see scripts/draft-watcher.ts).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Database } from "@relate/relate";
import type { ChangedRule } from "./queries.ts";

export const DRAFT = "draft";
type NoteRule = { name: string; kind: string; status: string | null; metric: string | null; value: unknown; unit: string | null; page: unknown;
  cs: string | null; body: string; district: string; use: string | null; sections: string[] };

async function readVaultRules(vaultPath: string): Promise<NoteRule[]> {
  const db = Database.open(vaultPath, { readOnly: true });
  const conn = db.connect();
  try {
    const got = await conn.queryAsync(
      `MATCH (r:Rule)-[:FOR_DISTRICT]->(d:District)
       MATCH (r)-[:CITES]->(s:Section)
       OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
       RETURN r.name AS name, r.kind AS kind, r.status AS status, r.metric AS metric, r.value AS value, r.unit AS unit, r.page AS page,
              r.condition_section AS cs, r.body AS body, d.name AS district, u.name AS use, collect(s.name) AS sections`, {});
    return got.rows as unknown as NoteRule[];
  } finally {
    conn.close();
    db.close();
  }
}

const STATUSES = ["permitted", "limited", "special", "prohibited"];

/** Why a note cannot go into the draft, or null. A zero or a word here would make the arithmetic meaningless. */
function refusal(r: NoteRule): string | null {
  const value = typeof r.value === "bigint" ? Number(r.value) : r.value;
  if (r.kind === "dimension" && !(typeof value === "number" && Number.isInteger(value) && value > 0))
    return `vault/Rule/${r.name}.md: value must be a whole number above zero, found ${JSON.stringify(String(r.value))}`;
  if (r.kind === "use" && !STATUSES.includes(String(r.status)))
    return `vault/Rule/${r.name}.md: status must be one of ${STATUSES.join(", ")}, found ${JSON.stringify(String(r.status))}`;
  return null;
}

/** One pass: read every rule note, refuse the lot if any is unusable, otherwise replace the draft scenario's rules.
 *  A saved example (scripts/build-examples.ts) is the same pass under its own scenario name, with a label for the picker. */
export async function draftPass(vaultPath: string, storePath: string, scenario = DRAFT, label?: string): Promise<{ rules: number; ms: number }> {
  const started = performance.now();
  const rules = await readVaultRules(vaultPath);
  const problems = rules.map(refusal).filter((p): p is string => p !== null);
  if (problems.length > 0) throw new Error(`Draft not updated. ${problems.join("; ")}`);
  // Opened and closed per pass: closing writes a checkpoint, which is what tells the app's read-only view to reopen.
  const db = Database.open(storePath);
  const conn = db.connect();
  try {
    await conn.queryAsync("MERGE (:Scenario {name: $draft, body: 'Scenario: ' + $draft + '. A working copy of the rule notes as last saved.'})", { draft: scenario });
    if (label) await conn.queryAsync("MATCH (sc:Scenario {name: $draft}) SET sc.label = $label", { draft: scenario, label });
    await conn.queryAsync("MATCH (r:Rule)-[:IN_SCENARIO]->(:Scenario {name: $draft}) DETACH DELETE r", { draft: scenario });
    await conn.queryAsync(
      `UNWIND $rules AS x
       MATCH (d:District {name: x.district}), (sc:Scenario {name: $draft})
       CREATE (r:Rule {name: $draft + ':' + x.name, kind: x.kind, status: x.status, metric: x.metric, value: x.value, unit: x.unit,
                       page: x.page, condition_section: x.cs, body: x.body})
       CREATE (r)-[:FOR_DISTRICT]->(d)
       CREATE (r)-[:IN_SCENARIO]->(sc)
       WITH r, x
       OPTIONAL MATCH (u:Use {name: x.use})
       FOREACH (_ IN CASE WHEN u IS NULL THEN [] ELSE [1] END | CREATE (r)-[:FOR_USE]->(u))
       WITH r, x
       UNWIND x.sections AS section
       MATCH (s:Section {name: section})
       CREATE (r)-[:CITES]->(s)`, { rules: rules as never, draft: scenario }); // rows as Relate returned them from the vault
  } finally {
    conn.close();
    db.close();
  }
  return { rules: rules.length, ms: Math.round(performance.now() - started) };
}

/** Put each edited note's value or status line back to what current law says. Returns how many notes were rewritten. */
export function resetDraft(vaultPath: string, changed: ChangedRule[]): number {
  let n = 0;
  for (const c of changed) {
    if (!/^[\w-]+$/.test(c.rule)) continue; // a rule name is a file name; nothing else is accepted
    const file = path.join(vaultPath, "Rule", `${c.rule}.md`);
    const field = c.kind === "dimension" ? "value" : "status";
    const text = readFileSync(file, "utf8");
    const restored = text.replace(new RegExp(`^${field}: .*$`, "m"), `${field}: ${c.before}`);
    if (restored !== text) {
      writeFileSync(file, restored);
      n++;
    }
  }
  return n;
}
