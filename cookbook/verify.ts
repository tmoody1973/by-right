// Checks every recipe: runs its queries read-only and compares with the recorded result in the file.
// Run from app/: npm run verify. To rewrite the recorded results after a deliberate data change:
// npm run verify -- --record, then read the diff before committing it.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CHECKED, checkRecipe, runRecipe } from "../app/lib/recipes-check.ts";
import { loadRecipes, type Table } from "../app/lib/recipes.ts";

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "cookbook");
const recipes = loadRecipes(dir);

const escape = (v: string) => v.replace(/\|/g, "\\|");
const table = (t: Table) => [`| ${t.columns.join(" | ")} |`, `| ${t.columns.map(() => "---").join(" | ")} |`, ...t.rows.map((r) => `| ${r.map(escape).join(" | ")} |`)];

if (process.argv.includes("--record")) {
  for (const recipe of recipes.filter((r) => r.status === CHECKED)) {
    const results = await runRecipe(recipe, root);
    const file = path.join(dir, `${recipe.slug}.md`);
    const lines = readFileSync(file, "utf8").split("\n");
    const out: string[] = [];
    let step = -1, waiting = false;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith("```cypher")) {
        step++;
        waiting = true;
      }
      if (waiting && lines[i].startsWith("|")) { // the first table after each query is its recorded result
        while (lines[i + 1]?.startsWith("|")) i++;
        out.push(...table(results[step]));
        waiting = false;
      } else out.push(lines[i]);
    }
    writeFileSync(file, out.join("\n"));
    console.log(`recorded ${recipe.slug}: ${results.map((r) => `${r.rows.length} rows`).join(", ")}`);
  }
} else {
  let failed = 0;
  for (const recipe of recipes) {
    if (recipe.status !== CHECKED) {
      console.log(`-     ${recipe.slug}  (${recipe.status})`);
      continue;
    }
    const problems = await checkRecipe(recipe, root);
    failed += problems.length > 0 ? 1 : 0;
    console.log(`${problems.length === 0 ? "ok   " : "FAIL "} ${recipe.slug}`);
    for (const p of problems) console.log(`        ${p}`);
  }
  if (failed > 0) {
    console.error(`${failed} recipe(s) no longer match their recorded result.`);
    process.exit(1);
  }
}
