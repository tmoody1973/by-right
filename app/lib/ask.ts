// Ask in plain words. The question is turned into a vector (384 numbers standing for its meaning) on this
// computer, with the same open model the store build used, so no key is needed. Relate then finds the code
// sections whose vectors are nearest, and walks from each section to the rules that cite it. Server-side only.
import path from "node:path";
import type { Run } from "./queries.ts";

export const MODEL = "Xenova/bge-small-en-v1.5"; // the build uses BAAI/bge-small-en-v1.5 through fastembed (scripts/export_law.py)
export const DIMENSIONS = 384;
const MAX_QUESTION = 500;
const TOP = 3;

type Extractor = (text: string, options: { pooling: "cls"; normalize: boolean }) => Promise<{ data: Float32Array }>;
let extractor: Promise<Extractor> | undefined;

/** Text to a unit-length vector. The first call downloads the model (about 130 MB) into app/.cache and takes a few seconds. */
export async function embed(text: string): Promise<number[]> {
  extractor ??= (async () => {
    const { env, pipeline } = await import("@huggingface/transformers");
    env.cacheDir = process.env.BYRIGHT_MODEL_CACHE ?? path.resolve(import.meta.dirname ?? process.cwd(), import.meta.dirname ? "../.cache" : ".cache");
    return (await pipeline("feature-extraction", MODEL, { dtype: "fp32" })) as unknown as Extractor;
  })().catch((e) => {
    extractor = undefined; // a failed download should not poison every later question
    throw e;
  });
  const out = await (await extractor)(text, { pooling: "cls", normalize: true });
  return Array.from(out.data);
}

export type CitedRule = { rule: string; kind: string; metric: string | null; use: string | null; status: string | null; value: number | null; unit: string | null };
export type MatchedSection = { name: string; title: string; body: string; page: number; score: number; rules: CitedRule[] };
export type AskAnswer = { question: string; lot: { taxkey: string; address: string; district: string } | null; sections: MatchedSection[]; cypher: string };

export const ASK_CYPHER = `MATCH (s:Section)
SEARCH s IN (VECTOR INDEX section_embedding FOR $question_vector LIMIT ${TOP}) SCORE AS score
OPTIONAL MATCH (r:Rule)-[:CITES]->(s), (r)-[:FOR_DISTRICT]->(:District {name: $district}), (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
RETURN s.name AS name, s.title AS title, s.body AS body, s.page AS page, score,
       r.name AS rule, r.kind AS kind, r.metric AS metric, u.name AS use, r.status AS status, r.value AS value, r.unit AS unit
ORDER BY score DESC, rule`;

const text = (v: unknown) => (v === null || v === undefined ? null : String(v));

/** Nearest sections to the question, each with the rules that cite it for the given lot's zone (none when no lot is given). */
export async function askLaw(run: Run, question: string, taxkey: string | null, toVector: (t: string) => Promise<number[]> = embed): Promise<AskAnswer> {
  const q = question.trim();
  if (q.length === 0 || q.length > MAX_QUESTION) throw new Error(`A question must be between 1 and ${MAX_QUESTION} characters.`);
  let lot: AskAnswer["lot"] = null;
  if (taxkey !== null) {
    const [found] = await run("MATCH (p:Parcel {taxkey: $taxkey})-[:IN_DISTRICT]->(d:District) RETURN p.taxkey AS taxkey, p.address AS address, d.name AS district", { taxkey });
    if (!found) throw new Error(`No lot has tax key ${taxkey}.`);
    lot = { taxkey: String(found.taxkey), address: String(found.address), district: String(found.district) };
  }
  const rows = await run(ASK_CYPHER, { question_vector: (await toVector(q)) as never, district: lot?.district ?? "" });
  const sections = new Map<string, MatchedSection>();
  for (const r of rows) {
    const name = String(r.name);
    if (!sections.has(name)) sections.set(name, { name, title: String(r.title), body: String(r.body), page: Number(r.page), score: Number(r.score), rules: [] });
    if (r.rule !== null && r.rule !== undefined)
      sections.get(name)!.rules.push({ rule: String(r.rule), kind: String(r.kind), metric: text(r.metric), use: text(r.use), status: text(r.status),
                                       value: r.value === null || r.value === undefined ? null : Number(r.value), unit: text(r.unit) });
  }
  return { question: q, lot, sections: [...sections.values()].sort((a, b) => b.score - a.score), cypher: ASK_CYPHER };
}
