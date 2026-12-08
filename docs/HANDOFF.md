# By Right: Claude Code Handoff

Dec 8, 2026 · Tarik Moody

## Start here

This document hands the By Right build to Claude Code. By Right is a graph of Milwaukee's residential zoning law joined to every residential parcel, with a map, a rule-path explainer, a what-if diff and agent access. It is an entry in the Relate by Neo4j Hackathon and must be submitted by Thursday Dec 11, 2026, 5:00pm Central (hard deadline 8:00pm Central).

| Document | What it decides | Where |
| --- | --- | --- |
| PRD | What to build, for whom, requirements F1 to F9, acceptance tests, data priorities | `docs/PRD.md` ([live doc](https://claude.ai/artifact/J8SZi17zTfd4mW68VcjtBE)) |
| Blueprint | How to build it: schema, pipeline, tech stack, video script, schedule | `docs/BLUEPRINT.md` ([live doc](https://claude.ai/artifact/KPNWt1XyqSXcm4uGEHmh6C)) |
| This handoff | How to work: setup, method, inputs to collect, build order, guardrails | `docs/HANDOFF.md` ([live doc](https://claude.ai/artifact/XF4LuwFBiCGMtnJxHCMLno)) |

**Mockups.** Six screens are designed in [By Right: Main Screen Mockups](https://claude.ai/artifact/L4CumjUxmkcRafoWP1D3Vk) and included as HTML in `docs/mockups/`: lot selected, find lots, what-if diff, agent panel, cookbook index and a cookbook recipe. Build the UI to match their layout, labels and states. Bracketed text such as `[N]` or `[status]` marks where real values from the graph go; never ship a bracketed placeholder.

**First prompt to paste into Claude Code** (run from the `by-right/` folder):

```text
Read docs/HANDOFF.md, docs/PRD.md and docs/BLUEPRINT.md in full before doing
anything. Also read CLAUDE.md and docs/mockups/README.md.

Then:
1. Use the superpowers:brainstorming skill, but keep it short. The product
   decisions in the PRD and the "Settled decisions" list in the handoff are
   final. Only ask me about the open questions in the PRD and anything that
   blocks Milestone 0.
2. Use the superpowers:writing-plans skill to write the plan for Milestone 0
   (environment and smoke tests) to docs/plans/00-smoke-tests.md. Show me the
   plan before executing.
3. After I approve, execute it and report each smoke test as pass or fail
   with the measured numbers. Write the results to docs/STATUS.md.

For anything about Relate, follow the lookup order in the handoff: the
installed Relate skill first, then Context7 (/relatedb/relate), then
relatedb.ai/docs. Do not rely on Neo4j habits.

Never invent a zoning value; ask me for the source page. Do not drop or defer
any scope on your own time estimate; raise it with me and I decide.
```

## Environment and packages

The Relate CLI and Node are already installed on the build machine (macOS). Two Relate client packages are added inside the project; the other six on Relate's install page are not used.

| Relate package | Install | Used for | Decision |
| --- | --- | --- | --- |
| CLI | Already installed via `install.sh` | `relate import`, `relate serve --mcp`, `relate skill`, ad hoc queries | Installed |
| Node.js | `npm install @relate/relate` | The Next.js app's route handlers open `store/` and run queries | Install |
| Python | `pip install relate-db` | The data build reads the vault and verifies the store | Install |
| Browser (WebAssembly) | `npm install @relate/relate-wasm` | Running the engine inside a web page | Skip; the app queries on the server, and cookbook recipes run in CI |
| Rust, Java, .NET, Go, Swift | Various | Other host languages | Skip |

The CLI and every client package run the same engine, so a Cypher statement tested in the CLI behaves the same in Node and Python.

**Check before installing**

```bash
relate --version          # expect 1.5.0 or later
node -v                   # Relate needs 18+; use 20 or later for Next.js
python3 --version         # Relate needs 3.9+; use 3.11 if available
git --version
```

**Project setup**

```bash
mkdir -p vault store cookbook scripts

# App
npx create-next-app@latest app --typescript --app --tailwind
cd app && npm install @relate/relate maplibre-gl && cd ..

# Data build
python3 -m venv .venv && source .venv/bin/activate
pip install relate-db pandas geopandas pyproj fastembed

# Agent tooling (once per machine)
relate skill install --agent claude-code
relate skill list
```

**Notes for Claude Code**

- `data/raw/` is in `.gitignore`; `vault/`, `store/` and `cookbook/` are committed.
- `@relate/relate` loads a native platform package. Use it only in server code on the Node runtime, mark it as a server external package in the Next config, and never import it in a client component or an Edge route.
- Use `conn.queryAsync()` in route handlers; `conn.query()` blocks the event loop.
- An earlier `curl` to `relatedb.ai` failed on this machine with TLS errors before the install succeeded. If a download from that domain fails again, stop and report it; do not add `--insecure`.
- Add later, only when their milestone starts: `@heroui/react`, `chokidar`, `@huggingface/transformers`, `@openuidev/react-ui`, `@openuidev/lang-core`, `@anthropic-ai/sdk`.

## Working method

Every milestone follows the same loop using the Superpowers skills (obra/superpowers) already installed in Claude Code: brainstorm briefly, write a plan, get approval, execute, verify.

| Step | Skill | What it produces | Rule for this project |
| --- | --- | --- | --- |
| 1. Clarify | `superpowers:brainstorming` | Answers to open questions for the milestone | Short. Do not reopen settled decisions; ask only what blocks the milestone |
| 2. Plan | `superpowers:writing-plans` | `docs/plans/NN-<milestone>.md` with ordered tasks and checks | One plan per milestone; show it for approval before any code |
| 3. Build | `superpowers:executing-plans` | Code and data, task by task | Commit after each task with a clear message |
| 4. Test | `superpowers:test-driven-development` | A failing check first for each query and build step | Applies to Cypher queries, the build script and cookbook recipes |
| 5. Debug | `superpowers:systematic-debugging` | Root cause before a fix | Required when a Relate call or query fails twice |
| 6. Confirm | `superpowers:verification-before-completion` | Evidence that the milestone's done-when checks pass | No milestone is reported done without command output |

**Where to look things up about Relate, in this order**

1. The installed Relate skill (`~/.claude/skills/relate`) and `relate agent-context`. These match the installed binary.
2. Context7, library ID `/relatedb/relate`, through the Context7 MCP server, for wider examples. It carries only the latest docs, so treat a failing snippet as version drift.
3. The docs at `https://relatedb.ai/docs/` (index at `/docs/llms.txt`) as the tiebreaker.

Read `reference/cypher/differences-from-neo4j.md` and `reference/limitations.md` once at the start. Relate's Cypher is close to Neo4j's but not identical, and there is no APOC or GDS to lean on.

**Relate task skills to copy into `~/.claude/skills/`** from `https://relatedb.ai/skills/<name>/`: `relate-schema-design`, `relate-graphrag`, `relate-query-tuning`.

**Session habits**

- Start each session by reading `docs/HANDOFF.md` and the current plan file, then state which task is next.
- Keep a running `docs/STATUS.md`: what passed, what failed, measured numbers, open questions.
- When a fact about city data is needed (a column name, a rule value, a boundary), check the file in `data/raw/city/` or ask. Do not guess.
- Stop and ask before any step that deletes data, rewrites the vault in bulk, or changes scope.

## City documents and data to collect

Twelve inputs come from the City of Milwaukee and one from the county transit system. Download each into `data/raw/city/` under the file name shown, and record the download date in `data/raw/city/SOURCES.md`. Items marked "locate" have no confirmed URL yet; find the page, confirm the format and license, and report back before using them.

**Needed for the core (Tuesday)**

| # | Input | Type | What it is used for | Where | Save as |
| --- | --- | --- | --- | --- | --- |
| 1 | Master Property File (MPROP) | CSV | One node per parcel: tax key, address, zoning, lot area, land use, owner, units | [data.milwaukee.gov/dataset/mprop](https://data.milwaukee.gov/dataset/mprop) | `mprop.csv` |
| 2 | MPROP documentation and land-use code definitions | PDF or CSV | Meaning of each column and code; how vacant land is coded | Same portal, linked from the MPROP page | `mprop-docs.pdf`, `land-use-codes.csv` |
| 3 | Parcel Polygons | Shapefile | Map position, lot width estimate, lot adjacency | [data.milwaukee.gov/dataset/parcel-outlines](https://data.milwaukee.gov/dataset/parcel-outlines) | `parcels/` |
| 4 | Zoning code, Subchapter 5: Residential Districts | PDF | Use table 295-503-1 and design standards table 295-505-2: the source of every rule value | [city.milwaukee.gov/zoningcode](https://city.milwaukee.gov/zoningcode) | `zoning-ch295-sub5.pdf` |
| 5 | Zoning code, Subchapter 2: Definitions and Rules of Measurement | PDF | Definitions of each housing type; how lot area and width are measured | Same page | `zoning-ch295-sub2.pdf` |

**Needed for the release (Wednesday)**

| # | Input | Type | What it is used for | Where | Save as |
| --- | --- | --- | --- | --- | --- |
| 6 | Proposed zoning code changes (Housing Zoning Code Tune-Up materials) | PDF or web page | Values for the `proposed` scenario | DCD's engagement site, linked from the [Housing Element page](https://engage.milwaukee.gov/growingmke/growing-mke-draft-plan); locate the current draft | `proposed-zoning-changes.pdf` |
| 7 | Comprehensive Plan: Housing Element (final plan, 2025) | PDF | 10 to 15 policies that the proposed rules implement | [Housing Element PDF](https://city.milwaukee.gov/ImageLibrary/Groups/cityDCD/planning/plans/Growing-MKE/Housing-Element---FINAL-PLAN---web.pdf) | `housing-element.pdf` |
| 8 | City-owned lots for sale | Web list, CSV or PDF | `for_sale` flag and listing link on parcels | Locate: DCD real estate pages or the open data portal | `city-lots-for-sale.*` |
| 9 | Tax-foreclosed (in rem) property list | CSV or PDF | Same flag, second source | Locate | `tax-foreclosed.*` |
| 10 | Transit stops and routes (GTFS feed) | ZIP of text files | Stop nodes and distance from each parcel | Locate: Milwaukee County Transit System developer or open data page | `gtfs/` |
| 11 | Neighborhood boundaries | Shapefile or GeoJSON | Rollups in the diff view; link to area plans | Locate on the open data portal | `neighborhoods/` |

**Needed for overlays and the area plan (Wednesday evening)**

| # | Input | Type | What it is used for | Where | Save as |
| --- | --- | --- | --- | --- | --- |
| 12 | Overlay zone and special-district boundaries, plus Subchapter 10: Overlay Zones | Shapefile and PDF | Flagging or modeling lots whose rules differ from the base district | Locate boundaries on the open data portal; PDF on the zoning code page | `overlays/`, `zoning-ch295-sub10.pdf` |
| 13 | Near West Side Area Plan | PDF | 15 to 25 land-use recommendations | [Near West Side Area Plan](https://city.milwaukee.gov/AreaPlans/NearWest.htm) | `area-plan-near-west.pdf` |

**Not collected for the hackathon:** Board of Zoning Appeals decisions, building permits, Legistar zoning files, the Citywide Policy Plan and the other 13 area plans. Their graph shapes are in the PRD's data expansion plan.

**Who collects what.** Claude Code downloads items 1 to 5, 7 and 13 with `curl` and reports file sizes. Tarik locates or confirms items 6, 8, 9, 10, 11 and 12, because finding the right city page takes local knowledge. If a download is blocked, ask Tarik to place the file in `data/raw/city/` by hand.

## How each document is processed

No PDF is loaded whole or split into chunks. Each one is read for specific facts, the facts are drafted into a reviewable file, Tarik checks them against the page, and only checked facts become vault notes and graph nodes.

| Input | Claude Code drafts | Tarik checks | Becomes in the graph | Embedding |
| --- | --- | --- | --- | --- |
| Zoning tables (Subchapter 5) | `data/review/rules-current.csv`: district, use, kind, status or metric, value, unit, section, page | Every value against the PDF table | `Rule` notes in `vault/Rule/`, linked to `District`, `Use`, `Scenario`, `Section` | No |
| Zoning section text and definitions (Subchapters 2 and 5) | `vault/Section/*.md` with number, title and a two-sentence summary; `vault/Use/*.md` with the code's definition | Summary matches the section | `Section` and `Use` nodes | Yes |
| Proposed changes | `data/review/rules-proposed.csv` in the same columns, plus source page | Every value; if not published as numbers, mark the scenario illustrative | `Rule` notes in the `proposed` scenario | No |
| Housing Element | `data/review/policies.csv`: policy text (one or two sentences, quoted), page, housing types it concerns | Wording and page | `Policy` notes; `IMPLEMENTS` links from proposed rules | Yes |
| Area plan | `data/review/recommendations-near-west.csv`: text, page, topic | Wording and page | `Recommendation` notes linked to the plan and housing types | Yes |
| MPROP and parcel polygons | Filter, join, centroids, flags, in `scripts/build.py` | 20 known lots spot-checked | `Parcel` nodes via `relate import` | No |
| Lots for sale, tax-foreclosed | Match to parcels by tax key (or address if no key) | Unmatched rows reviewed | Flags and link on `Parcel` | No |
| Transit feed | Stops and routes from `stops.txt`, `routes.txt`, `trips.txt`, `stop_times.txt` | Three stops checked on a map | `Stop` and `Route` nodes; `NEAR` links with meters | No |
| Neighborhood and overlay boundaries | Point-in-polygon join to parcel centroids | Five lots per boundary type | `IN_NEIGHBORHOOD`, `IN_OVERLAY` links | No |

**Steps for any PDF table**

1. Extract text for the named pages only (use `pdfplumber` or read the PDF directly) and show the raw extraction.
2. Draft rows into the review CSV. Leave a value blank and add a `note` when the table is ambiguous, has a footnote, or depends on a condition such as corner lots. Never fill a gap with a typical value.
3. Stop for review. Tarik edits the CSV and sets `checked = yes` on each row.
4. Generate vault notes only from rows with `checked = yes`. Commit `vault/` before Relate first opens it, because the first writable open rewrites notes.
5. Record page numbers so every rule and policy can cite its source.

**Embeddings.** Use bge-small-en-v1.5 (384 dimensions) through `fastembed` at build time. Embed only `Section`, `Use`, `Policy` and `Recommendation` text, a few hundred vectors in total. Create vector indexes after `relate import`, since import does not create them.

## Milestones in build order

Eight milestones run from Tuesday afternoon to Thursday 5:00pm Central. Each gets its own plan file and is done only when its checks pass with command output shown.

| # | Milestone | When | Done when |
| --- | --- | --- | --- |
| 0 | Environment and smoke tests | Tue afternoon | Vault open works; 150,000 fake parcels load, with time, disk size and memory recorded; Node reads the store read-only while Python writes; vector `SEARCH` then `MATCH` runs; MCP answers one question; point and distance functions checked; MPROP columns confirmed |
| 1 | Law vault | Tue evening | `rules-current.csv` checked for RT and RM districts, then RS; vault generated and committed; rule-path query correct for five known lots |
| 2 | Parcel build | Tue evening | `make build` produces `store/` through `relate import`; row counts written to `docs/STATUS.md`; indexes created |
| 3 | Map and rule path (F1, F2) | Wed morning | Clicking a lot shows its rule path with section numbers in under 1 second |
| 4 | Reverse search with lots for sale and transit (F3) | Wed midday | Filters return counts equal to a direct Cypher count; ten sampled lots correct |
| 5 | Scenarios, diff and policy link (F4, F5) | Wed afternoon and evening | One saved edit to a rule note updates the map in under 3 seconds; proposed rules show their Housing Element policy |
| 6 | Agent access and cookbook (F6, F9) | Thu morning | MCP setup documented and tested; six recipes pass `npm run verify` in GitHub Actions |
| 7 | README, clean-clone test, video, submit | Thu midday to 5:00pm | Fresh clone runs with one command and no key; 90-second video uploaded; Devpost entry submitted; repo topics set |

**Also in the plan, each with a slot:** overlays (Wednesday evening, after Milestone 5), Near West Side plan and plan notes, F7 (Wednesday evening), OpenUI agent panel, F8 (Thursday morning, with Milestone 6), Coolify deploy (Thursday morning), lot adjacency and recipe 8 (Thursday morning).

**Build order, not a cut list.** Nothing is pre-marked for cutting. Milestones run in this sequence so a working, submittable app exists from Wednesday midday onward and every later item adds to it. Do not drop or defer an item on your own estimate of time; raise it with Tarik at a checkpoint and he decides.

**Checkpoints with Tarik:** after Milestone 0 (go or change design), after each review CSV is drafted, Wednesday 9:00pm (review progress), Thursday noon (freeze features).

## Guardrails and settled decisions

The rules below override convenience. A wrong zoning value or a repo that will not run costs more than a missing feature.

**Accuracy**

- Never invent, estimate or "fill in" a zoning value, policy wording or page number. A blank with a note is correct; a guess is not.
- Only rows marked `checked = yes` reach the vault.
- Every answer the app shows carries a section number, the scenario name and the MPROP download date.
- Rules not modeled (setbacks, height, coverage, parking, overlays until loaded) are listed in the README and never implied.

**Safety**

- The app opens `store/` read-only. Only the draft-scenario watcher writes, and only to the `draft` scenario.
- The agent's `run_cypher` tool checks statements with `EXPLAIN`, refuses writes and adds a `LIMIT`.
- `relate serve` binds to localhost only. No secrets are committed; the optional model key lives in `.env.local`.
- No `--insecure` downloads, no disabling of checks, no force pushes.
- Owner names from MPROP are not shown in the UI; only a city-owned flag.

**Neutrality**

- The author sits on the City Plan Commission. Copy describes effects ("lots affected"), never merit. Both scenarios get equal visual weight.
- Every screen states that this is an explainer, not an official zoning determination.
- The proposed scenario is labeled "illustrative" unless every value has a linked public source.

**Settled decisions (do not reopen)**

| Decision | Choice |
| --- | --- |
| Idea | By Right: Milwaukee residential zoning as an editable graph |
| Database | Relate 1.5.0, embedded; markdown vault for law, directory store for queries |
| Load method | CSV export, then `relate import`; Cypher only for draft-scenario writes |
| App | One Next.js project, TypeScript, server-side queries with `@relate/relate` |
| Data build | Python with pandas and geopandas |
| Map | MapLibre GL, parcel centroids as points, keyless basemap |
| PDFs | Read for facts, hand-checked; no bulk parsing or chunking |
| Embeddings | bge-small-en-v1.5, 384 dimensions, local |
| Generative UI | OpenUI for the agent panel only; hidden when no model key is set |
| Not used | Auth, hosted database, Mapbox, tile server, the WebAssembly package |
| Scope | Residential districts; use status, lot area, lot area per unit, lot width |

**Open questions to raise in the first brainstorm** are listed at the end of the PRD: proposed scenario values, lots-for-sale source, transit feed, MPROP columns, commission role guidance, lot width, and the product name.
