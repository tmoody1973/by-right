// The cookbook checker: recipes are markdown files; each recorded result must equal what the query returns today.
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { checkRecipe } from "./recipes-check.ts";
import { loadRecipes, parseRecipe } from "./recipes.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SAMPLE = `# 2. Count the lots

- Group: Zoning paths
- Level: Beginner
- Store: cookbook/sample-store
- Status: Checked in CI

One line about it.

## The pattern

\`(Parcel)-[:IN_DISTRICT]->(District)\`

Lots hang off zones.

## The query

\`\`\`cypher
MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District {name: 'RM4'})
RETURN d.name AS zone, count(p) AS lots
\`\`\`

## Recorded result

| zone | lots |
| --- | --- |
| RM4 | 11 |

## Why a graph

Because.
`;

test("a recipe file is read into its parts", () => {
  const r = parseRecipe("02-count-the-lots.md", SAMPLE);
  assert.deepEqual([r.slug, r.number, r.title, r.group, r.level, r.store, r.status], ["02-count-the-lots", 2, "Count the lots", "Zoning paths", "Beginner", "cookbook/sample-store", "Checked in CI"]);
  assert.equal(r.summary, "One line about it.");
  assert.equal(r.pattern, "(Parcel)-[:IN_DISTRICT]->(District)");
  assert.equal(r.steps.length, 1);
  assert.match(r.steps[0].cypher, /^MATCH \(p:Parcel\)[\s\S]*AS lots$/);
  assert.deepEqual(r.steps[0].recorded, { columns: ["zone", "lots"], rows: [["RM4", "11"]] });
  assert.equal(r.why, "Because.");
});

test("a recorded result that matches passes, and one changed cell fails naming the recipe, row and column", async () => {
  assert.deepEqual(await checkRecipe(parseRecipe("02-count-the-lots.md", SAMPLE), ROOT), []);
  const problems = await checkRecipe(parseRecipe("02-count-the-lots.md", SAMPLE.replace("| RM4 | 11 |", "| RM4 | 12 |")), ROOT);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /02-count-the-lots.*row 1.*lots.*recorded 12.*returned 11/);
});

test("a checked recipe with no recorded result, a missing row, or a write statement is a failure, not a pass", async () => {
  const none = await checkRecipe(parseRecipe("x.md", SAMPLE.replace(/## Recorded result[\s\S]*?(?=## Why)/, "")), ROOT);
  assert.match(none[0], /no recorded result/);
  const short = await checkRecipe(parseRecipe("x.md", SAMPLE.replace("| RM4 | 11 |\n", "")), ROOT);
  assert.match(short[0], /recorded 0 rows.*returned 1/);
  const write = await checkRecipe(parseRecipe("x.md", SAMPLE.replace("MATCH (p:Parcel)", "CREATE (:X) WITH 1 AS one MATCH (p:Parcel)")), ROOT);
  assert.match(write[0], /write/i);
});

test("every recipe in cookbook/ is numbered once, and every one marked checked passes against its store", async () => {
  const recipes = loadRecipes(path.join(ROOT, "cookbook"));
  assert.deepEqual(recipes.map((r) => r.number), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const checked = recipes.filter((r) => r.status === "Checked in CI");
  assert.ok(checked.length >= 6);
  for (const r of checked) assert.deepEqual(await checkRecipe(r, ROOT), [], r.slug);
  for (const r of recipes.filter((x) => x.status !== "Checked in CI")) {
    assert.match(r.status, /^(Waiting on data|Planned)$/);
    assert.equal(r.steps.length, 0, `${r.slug} shows no query result it cannot back`);
  }
});

test("a recipe that edits a note runs on a copy: the vault itself is untouched and the store path cannot leave the repo", async () => {
  const edit = loadRecipes(path.join(ROOT, "cookbook")).find((r) => r.steps.some((s) => s.edit))!;
  assert.ok(edit, "one recipe edits a rule note");
  const before = (await import("node:fs")).readFileSync(path.join(ROOT, edit.steps.find((s) => s.edit)!.edit!.file), "utf8");
  assert.deepEqual(await checkRecipe(edit, ROOT), []);
  assert.equal((await import("node:fs")).readFileSync(path.join(ROOT, edit.steps.find((s) => s.edit)!.edit!.file), "utf8"), before);
  await assert.rejects(checkRecipe({ ...edit, store: "../../etc" }, ROOT), /store/i);
});
