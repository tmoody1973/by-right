// The Graph screen's query box. A typed question is checked here before it reaches the store:
// writes are refused, a row limit is added, Relate checks the syntax with EXPLAIN, and only then does it run.
// The store handle is read-only as well, so a write that slipped past this file would still be rejected.
import type { Row, Run } from "./queries.ts";

export const ROW_LIMIT = 200;
const MAX_CHARS = 4000;
const WRITE_WORD = /\b(CREATE|MERGE|SET|DELETE|DETACH|REMOVE|DROP|LOAD|FOREACH|ALTER|INSERT|IMPORT|GRANT|REVOKE|DENY|RENAME)\b/i;

export type GNode = { id: string; labels: string[]; properties: Record<string, unknown> };
export type GLink = { id: string; type: string; from: string; to: string };
export type Answer =
  | { ok: true; cypher: string; columns: string[]; rows: unknown[][]; nodes: GNode[]; links: GLink[]; ms: number; capped: boolean }
  | { ok: false; error: string };

/** The question with quoted text, comments, property names and labels blanked out, so only its own keywords remain. */
function keywordsOnly(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const [ch, next] = [text[i], text[i + 1]];
    if (ch === "'" || ch === '"' || ch === "`") {
      for (i++; i < text.length && text[i] !== ch; i++) if (text[i] === "\\" && ch !== "`") i++;
      out += " ";
    } else if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 1;
      out += " ";
    } else out += ch;
  }
  return out.replace(/[.:]\s*\w+/g, " "); // n.set and (n:Delete) are names, not commands
}

export function guard(text: string): { cypher: string } | { refused: string } {
  const typed = text.trim();
  if (!typed) return { refused: "Type a question in Cypher, or pick a sample." };
  if (typed.length > MAX_CHARS) return { refused: `That question is too long (${typed.length.toLocaleString("en-US")} characters; the limit is ${MAX_CHARS.toLocaleString("en-US")}).` };
  const bare = keywordsOnly(typed).replace(/;\s*$/, "");
  if (/^\s*(EXPLAIN|PROFILE)\b/i.test(bare)) return { refused: "EXPLAIN and PROFILE are not offered here; run the question itself." };
  if (bare.includes(";")) return { refused: "One question at a time: remove the semicolon." };
  const write = WRITE_WORD.exec(bare)?.[1] ?? (/\bIN\s+TRANSACTIONS\b/i.test(bare) ? "IN TRANSACTIONS" : null);
  if (write) return { refused: `This screen is read-only, so ${write.toUpperCase()} is not allowed. The graph is rebuilt from the city's files and the checked sheets, not edited here.` };
  const cypher = typed.replace(/;\s*$/, "").trimEnd();
  const limit = /\bLIMIT\s+(\d+)$/i.exec(cypher);
  if (limit) return { cypher: Number(limit[1]) > ROW_LIMIT ? `${cypher.slice(0, limit.index)}LIMIT ${ROW_LIMIT}` : cypher };
  return { cypher: /\bRETURN\b/i.test(bare) ? `${cypher}\nLIMIT ${ROW_LIMIT}` : cypher };
}

type Raw = { kind?: string; elementId?: string; labels?: string[]; properties?: Record<string, unknown>; type?: string; startElementId?: string; endElementId?: string };
const LONG_LIST = 24;

/** Long number lists (the 384-number search vectors) are named, not sent. */
function plain(value: unknown): unknown {
  if (typeof value === "bigint") return Number(value);
  if (Array.isArray(value)) return value.length > LONG_LIST ? `[${value.length} values]` : value.map(plain);
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if ("dtype" in o && "values" in o) return `[search vector, ${Array.isArray(o.values) ? o.values.length : "many"} numbers]`;
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, plain(v)]));
  }
  return value;
}

function shape(rows: Row[]): { columns: string[]; rows: unknown[][]; nodes: GNode[]; links: GLink[] } {
  const nodes = new Map<string, GNode>();
  const links = new Map<string, GLink>();
  // A cell is a plain value, a record ({ node: id }), a link ({ link: id }) or a list of those (a path).
  const cell = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.length > LONG_LIST ? `[${value.length} values]` : value.map(cell);
    const v = value as Raw | null;
    if (v && typeof v === "object" && v.kind === "node" && v.elementId) {
      nodes.set(v.elementId, { id: v.elementId, labels: v.labels ?? [], properties: plain(v.properties ?? {}) as Record<string, unknown> });
      return { node: v.elementId };
    }
    if (v && typeof v === "object" && v.kind === "relationship" && v.elementId) {
      links.set(v.elementId, { id: v.elementId, type: String(v.type), from: String(v.startElementId), to: String(v.endElementId) });
      return { link: v.elementId };
    }
    return plain(value);
  };
  const columns = Object.keys(rows[0] ?? {});
  const out = rows.map((r) => columns.map((c) => cell(r[c])));
  // A link is drawn only when both of its ends came back too.
  return { columns, rows: out, nodes: [...nodes.values()], links: [...links.values()].filter((l) => nodes.has(l.from) && nodes.has(l.to)) };
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 600);

export async function ask(run: Run, text: string): Promise<Answer> {
  const checked = guard(text);
  if ("refused" in checked) return { ok: false, error: checked.refused };
  try {
    await run(`EXPLAIN ${checked.cypher}`); // Relate checks the question without running it
  } catch (e) {
    return { ok: false, error: message(e) };
  }
  const started = performance.now();
  try {
    const rows = await run(checked.cypher);
    const ms = Math.round((performance.now() - started) * 10) / 10;
    return { ok: true, cypher: checked.cypher, ...shape(rows.slice(0, ROW_LIMIT)), ms, capped: rows.length >= ROW_LIMIT };
  } catch (e) {
    const text = message(e);
    return { ok: false, error: /timed out/i.test(text) ? "That question took too long and was stopped. Narrow it, for example to one zone or one lot." : text };
  }
}
