// Runs a recipe's queries, read-only, and compares what comes back with what the recipe file recorded.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Database } from "@relate/relate";
import { guard } from "./cypher.ts";
import type { Recipe, Table } from "./recipes.ts";

const STORES = ["cookbook/sample-store", "store", "vault"];
export const CHECKED = "Checked in CI";

/** A returned value as the text a recipe file holds. Vectors and other long values are not expected in recorded results. */
export const cell = (v: unknown): string => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

async function query(storePath: string, cypher: string): Promise<Table> {
  const db = Database.open(storePath, { readOnly: true });
  const conn = db.connect();
  try {
    const got = await conn.queryAsync(cypher, {});
    return { columns: got.columns, rows: (got.rows as Record<string, unknown>[]).map((r) => got.columns.map((c: string) => cell(r[c]))) };
  } finally {
    conn.close();
    db.close();
  }
}

/** What each step returns today. A step with an edit runs, with the steps after it, on a temporary copy of the vault. */
export async function runRecipe(recipe: Recipe, root: string): Promise<Table[]> {
  if (!STORES.includes(recipe.store)) throw new Error(`${recipe.slug}: store must be one of ${STORES.join(", ")}`);
  let storePath = path.join(root, recipe.store);
  let scratch: string | null = null;
  try {
    const out: Table[] = [];
    for (const step of recipe.steps) {
      if ("refused" in guard(step.cypher)) throw new Error(`${recipe.slug}: a recipe may only read; this one contains a write or more than one statement`);
      if (step.edit) {
        if (recipe.store !== "vault" || !/^vault\/[\w/-]+\.md$/.test(step.edit.file)) throw new Error(`${recipe.slug}: an edit applies to one note under vault/, in a recipe whose store is vault`);
        if (!scratch) {
          scratch = mkdtempSync(path.join(tmpdir(), "byright-recipe-"));
          cpSync(path.join(root, "vault"), path.join(scratch, "vault"), { recursive: true });
          storePath = path.join(scratch, "vault");
        }
        const file = path.join(scratch, step.edit.file);
        const text = readFileSync(file, "utf8");
        if (text.split(step.edit.from).length !== 2) throw new Error(`${recipe.slug}: "${step.edit.from}" must appear exactly once in ${step.edit.file}`);
        writeFileSync(file, text.replace(step.edit.from, step.edit.to));
      }
      out.push(await query(storePath, step.cypher));
    }
    return out;
  } finally {
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  }
}

/** Every way the recipe's recorded results differ from today's. An empty list means it passes. */
export async function checkRecipe(recipe: Recipe, root: string): Promise<string[]> {
  if (recipe.status === CHECKED && recipe.steps.length === 0) return [`${recipe.slug}: marked checked but has no query`];
  let returned: Table[];
  try {
    returned = await runRecipe(recipe, root);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (/store must be/.test(message)) throw e;
    return [message.startsWith(recipe.slug) ? message : `${recipe.slug}: the query failed: ${message}`];
  }
  const problems: string[] = [];
  recipe.steps.forEach((step, n) => {
    const where = `${recipe.slug}, query ${n + 1}`;
    const got = returned[n];
    if (!step.recorded) return void problems.push(`${where}: no recorded result`);
    if (step.recorded.columns.join("|") !== got.columns.join("|")) return void problems.push(`${where}: recorded columns ${step.recorded.columns.join(", ")}; returned ${got.columns.join(", ")}`);
    if (step.recorded.rows.length !== got.rows.length) return void problems.push(`${where}: recorded ${step.recorded.rows.length} rows; returned ${got.rows.length}`);
    got.rows.forEach((row, r) => row.forEach((value, c) => {
      if (step.recorded!.rows[r][c] !== value) problems.push(`${where}, row ${r + 1}, column ${got.columns[c]}: recorded ${step.recorded!.rows[r][c]}; returned ${value}`);
    }));
  });
  return problems;
}
