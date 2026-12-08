# By Right

A graph of Milwaukee's residential zoning law joined to every residential parcel, built on Relate (embedded graph database) for the Relate by Neo4j Hackathon. Submit by Thursday Dec 11, 2026, 5:00pm Central.

Read `docs/HANDOFF.md`, `docs/PRD.md` and `docs/BLUEPRINT.md` before working.

## How to work

- Every milestone: `superpowers:brainstorming` (short; settled decisions are final), then `superpowers:writing-plans` into `docs/plans/NN-<milestone>.md`, approval from Tarik, then `superpowers:executing-plans`.
- Use `superpowers:test-driven-development` for Cypher queries, the build script and cookbook recipes; `superpowers:systematic-debugging` when something fails twice; `superpowers:verification-before-completion` before reporting a milestone done.
- Keep `docs/STATUS.md` current: what passed, what failed, measured numbers, open questions.
- Commit after each task.
- Do not drop or defer scope on your own estimate of time. Everything in the PRD's release scope has a slot. Raise schedule concerns at a checkpoint; Tarik decides.

## Looking things up about Relate

1. The installed Relate skill (`~/.claude/skills/relate`) and `relate agent-context`. These match the installed binary.
2. Context7, library ID `/relatedb/relate`, for wider examples. Latest docs only; a failing snippet means version drift.
3. `https://relatedb.ai/docs/` (index at `/docs/llms.txt`) as the tiebreaker.

Relate's Cypher is close to Neo4j's but not identical. Read `reference/cypher/differences-from-neo4j.md` and `reference/limitations.md` once. There is no APOC or GDS.

## Rules that are never broken

- Never invent, estimate or fill in a zoning value, policy wording or page number. Leave it blank with a note and ask.
- Only rows marked `checked = yes` in `data/review/*.csv` become vault notes.
- Every answer shown carries a section number, the scenario name and the MPROP download date.
- The app opens `store/` read-only. Only the draft-scenario watcher writes, and only to the `draft` scenario.
- The agent's `run_cypher` tool checks with `EXPLAIN`, refuses writes and adds a `LIMIT`.
- `@relate/relate` is server-only: Node runtime route handlers, `queryAsync()`, never in client components or Edge routes.
- `relate serve` binds to localhost only. No secrets in git. No `--insecure` downloads.
- Copy describes effects, never merit. Every screen says this is an explainer, not an official zoning determination.
- Commit `vault/` before Relate first opens it; the first writable open rewrites notes.

## Layout

```
app/            Next.js app (TypeScript)
scripts/        Python data build
vault/          Relate markdown store: District, Use, Rule, Section, Scenario, Policy, Recommendation
store/          Relate directory store built by `relate import` (committed)
cookbook/       Recipes, sample store, verify script
data/raw/       Downloads (not committed)
data/review/    Review sheets Tarik checks
docs/           Handoff, PRD, blueprint, mockups, plans, status
```
