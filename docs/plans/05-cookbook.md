# Plan 05: Cookbook (PRD F9)

**Goal:** a `cookbook/` folder of recipes, each one zoning question answered in plain Cypher against a small committed sample store, with every recorded result rechecked on each push.

**Source:** `docs/PRD.md` "Cookbook requirement"; `docs/BLUEPRINT.md` "Cookbook"; mockups `docs/mockups/Cookbook.dc.html` and `Recipe.dc.html`.

## Constraints

- No zoning value is typed into a recipe by hand. Recorded results are what the query returned; the checker regenerates nothing silently.
- A what-if number in a recipe is a parameter the reader supplies and is labelled an illustration, never a proposal.
- The sample store is built by the same functions as `store/`, from the same build files.
- Recipes run read-only.

## Tasks

1. **Sample store.** `scripts/build_sample.py` filters `data/build/` to a latitude and longitude box and builds `cookbook/sample-store/` with `import_csvs` and `add_points_and_indexes` from `build_store.py`. Writes `cookbook/sample-report.json` from pandas. Test: `tests/test_sample_store.py` (counts equal the report; every lot inside the box; all current rules, sections and both vector indexes present).
2. **Recipe format and checker.** `app/lib/recipes.ts` parses a recipe file (title, level, group, pattern, store, parameters, Cypher, recorded result, optional note edit). `cookbook/verify.ts` runs each against its store and compares cell by cell. `npm run verify` in `app/`; added to CI. Tests: `app/lib/recipes.test.ts` (parser; a tampered recorded result fails).
3. **Recipes 1, 2, 3, 5, 6** from data already loaded. 3 takes the changed number as a parameter. 5 applies a one-line edit to a temporary copy of the vault. 6 takes its search vector from a stored node so it pastes into the CLI with no embedding step.
4. **Recipe 4** needs transit stops; **7** needs the Housing Element and a proposed scenario; **8** needs lot adjacency. Each gets a file marked "Waiting on data" with what is missing, and no recorded result. Raise with Tarik.
5. **Screens.** `/cookbook` and `/cookbook/[slug]` per the mockups, reading the same files.
6. **README link, STATUS, decision entry if a ruling is made.**

## Review focus

- A recipe whose result order is not fixed by `ORDER BY` (flaky check).
- Numbers that come back as BigInt or floats and print differently in the CLI and in Node.
- A recipe that passes in the checker but not when pasted into `relate` (parameters).
- Sample box cutting a for-sale lot's zone out of the law graph.
- The checker passing when a recipe has no recorded result.
