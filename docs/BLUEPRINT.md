# By Right: Relate Hackathon Blueprint

Dec 8, 2026 · Tarik Moody

## Summary

By Right turns Milwaukee's residential zoning code into a graph that people and agents can query, edit and diff. The law lives as a folder of markdown notes; the city's parcels hang off it; one edited number shows which lots change.

- **Logline:** Edit one line of zoning law, watch the map change, and read the cited rule path for any lot.
- **Hook for the video:** "The zoning code is a graph pretending to be a PDF. I'm an architect on the City Plan Commission, so I made it one you can edit."
- **Wow moment (under 60 seconds):** Change one value in one markdown note. The git diff is one line. The map lights up every lot whose allowed housing just changed, with a count by neighborhood.
- **Deadline:** Thursday Dec 11, 6:00pm Pacific (8:00pm Central) per the [Devpost page](https://relate.devpost.com/). The page also lists 9:00pm Eastern, which conflicts by an hour, so target 5:00pm Central.
- **Field:** 267 entries in the gallery on Dec 8, mostly agent memory and developer tooling. No zoning or land-use entry was visible on the first gallery page.

| Judging criterion | Points | How By Right earns it |
| --- | --- | --- |
| Relate and connected context | 30 | Every answer is a traversal: parcel, district, rule, section. The markdown vault, vector search and MCP are all used for a reason. |
| Functionality and completeness | 25 | Works after `git clone` with no API key; the agent panel is an optional layer. |
| Usefulness | 20 | Residents, small developers, journalists and commissioners each get a concrete question answered. |
| Documentation and reproducibility | 15 | Committed store, one build command, README that states mode, data location and limits. |
| Creativity | 10 | Law as an editable, diffable graph. |

**Framing rule:** the tool explains and compares; it does not advocate. The README and UI say it is not an official zoning determination. This matters because [zoning code changes are in public review now](https://urbanmilwaukee.com/2026/11/13/milwaukee-takes-next-step-in-zoning-overhaul/) and may come before the Plan Commission.

## UI decision: OpenUI

Use OpenUI for one panel only: the agent's answers. Do not use it for the map, the rule path or the diff view.

[OpenUI](https://github.com/thesysdev/openui) is an MIT-licensed generative UI framework: you define a component library, the model streams a compact language, and a React renderer draws the components as tokens arrive. That fits an "ask about this lot" panel well. It is the wrong tool for the core screens, for three reasons:

- **Reproducibility is 15 points.** Generative UI needs a model key at runtime. Judges who clone the repo without a key must still see a working app.
- **The wow moment must be deterministic.** The edit, the diff and the map change cannot depend on what a model decides to draw during a recording.
- **It earns no rubric points by itself.** Relate use, function, usefulness and docs are scored. The UI layer is not.

| Screen | Built with | Needs a model key |
| --- | --- | --- |
| Map of parcels (points, colored by allowed units) | MapLibre GL in React | No |
| Rule path for a clicked lot | Hand-built React component over a fixed Cypher query | No |
| Scenario diff (before and after, counts by neighborhood) | Hand-built React component | No |
| Graph peek (the subgraph behind an answer) | Small force-layout view or Mermaid output | No |
| "Ask about this lot" agent panel | OpenUI renderer with four custom components | Yes |

**OpenUI component library (keep it to four):** `RulePath` (ordered hops with section citations), `ParcelList` (address, district, units now and proposed), `BeforeAfter` (one rule, two values, lots affected), `PlanNote` (an area plan recommendation with its source page). The agent may only compose these; every value in them comes from a Cypher result.

**Stack consequence:** OpenUI is TypeScript and React, and Relate ships a Node package, so the app is one Next.js project. Python is used only for the data build. Styling can use HeroUI Pro.

**Slot:** the OpenUI panel is built Thursday morning, after the core screens and the cookbook. It is hidden when no model key is set, so the app still runs from a clean clone.

## Graph schema

The graph has two halves joined at `District`: the law (about 300 small nodes, authored as markdown) and the land (one node per residential parcel, loaded from city data). Rules are their own nodes so that a rule can belong to a scenario, cite a section and be diffed.

| Node | Key properties | Source |
| --- | --- | --- |
| `Parcel` | `taxkey` (text, 10 characters), `address`, `lot_area_sf` (absent for condo units and blanks), `land_use`, `vacant`, `city_owned`, `condo`, `exempt_code`, `units_existing`, `lat`, `lon`, `lot_area_unreliable`, `assessed_land` / `assessed_improvements` / `assessed_total` / `exempt_total` / `assessment_year` (MPROP, City Assessor), `for_sale` / `for_sale_pending` / `for_sale_listed` (only on lots matched to the city's Home Building Sites list), `location` (map point); `for_sale` comes later; lot width is not computed (decision 004) | MPROP + parcel polygons + listings |
| `Permit` | `record_id`, `permit_type`, `new_construction`, `commercial`, `use_of_building` (the city's free text), `units_impact`, `opened`, `issued`, `cost` (absent when zero or blank) | City permit file (decision 009) |
| `Source` | `name` (`mprop`, `permits`, `for_sale`), `downloaded` (date the file or page was fetched), `through` (last date covered, permits only) | Written by `scripts/build_store.py`; the app reads its data dates from here |
| `District` | `name` (RS1 to RS6, RT1 to RT4, RM1 to RM7, RO1, RO2), `family` | Vault |
| `Use` | `name` (the code's own names: Single-family dwelling, Two-family dwelling, Multi-family dwelling, Attached single-family dwelling, Accessory dwelling unit), `embedding` | Vault |
| `Rule` | `name`, `kind` (`use` or `dimension`), `status` (permitted, limited, special, prohibited), `metric`, `value`, `unit`, `page`, `condition_section` (limited rules) | Vault |
| `Section` | `name` (for example 295-505-2), `title`, `body`, `embedding` | Vault |
| `Scenario` | `name` (`current`, `proposed`, `draft`) | Vault |
| `Policy` | `name`, `body`, `page`, `embedding` | Vault, hand-checked |
| `Neighborhood` | `name` | City boundary file |
| `Stop`, `Route` | `name`, `lat`, `lon` | Transit GTFS feed |
| `Overlay` | `name` | City boundary file + vault |
| `AreaPlan` | `name`, `adopted`, `url` | Vault |
| `Recommendation` | `name`, `body`, `page`, `topic`, `embedding` | Vault, hand-checked |

| Relationship | Meaning |
| --- | --- |
| `(Parcel)-[:IN_DISTRICT]->(District)` | The lot's zoning |
| `(Permit)-[:ON_PARCEL]->(Parcel)` | A building permit issued at the lot's address |
| `(Parcel)-[:IN_NEIGHBORHOOD]->(Neighborhood)` | For rollups and the plan link |
| `(Parcel)-[:NEAR {meters}]->(Stop)` | Distance to transit |
| `(Parcel)-[:IN_OVERLAY]->(Overlay)` | Lots whose rules differ from the base district |
| `(Parcel)-[:ADJACENT_TO]->(Parcel)` | Shared lot line; enables lot assembly |
| `(Rule)-[:FOR_DISTRICT]->(District)` | Which district the rule governs |
| `(Rule)-[:FOR_USE]->(Use)` | Which housing type a use rule governs. Lot standards have none: the code sets them per district (decision 005) |
| `(Rule)-[:IN_SCENARIO]->(Scenario)` | Current law, proposed change, or a live draft |
| `(Rule)-[:CITES]->(Section)` | Where the rule comes from. A limited rule cites two: its table and its standards section (decision 007) |
| `(Rule)-[:IMPLEMENTS]->(Policy)` | The adopted policy behind a proposed rule |
| `(Section)-[:REFERENCES]->(Section)` | Cross-references inside the code |
| `(AreaPlan)-[:COVERS]->(Neighborhood)` | Plan geography |
| `(Recommendation)-[:PART_OF]->(AreaPlan)` | Plan content |
| `(Recommendation)-[:ABOUT]->(Use)` | Links plan language to a housing type |

**Vault layout.** Folder names become labels and frontmatter keys holding wikilinks become relationships, per the [vault guide](https://relatedb.ai/docs/guides/storage/obsidian-vault.md). One rule note looks like this (values are placeholders to be filled from the code tables):

```markdown
---
kind: dimension
metric: min_lot_area_per_unit_sf
value: 0000
unit: sf
page: 000
FOR_DISTRICT:
  - "[[District/RT4]]"
IN_SCENARIO:
  - "[[Scenario/current]]"
CITES:
  - "[[Section/295-505-2]]"
---
min_lot_area_per_unit_sf in RT4: 0000 sf.
```

**The four queries the app is built on** (all four run against `store/` as of Dec 9; 1, 2 and 4 are pinned by `tests/test_store.py`; 3 has only been run comparing `current` with itself, because no second scenario exists yet):

1. Rule path for one lot:

```cypher
MATCH (p:Parcel {taxkey: $taxkey})-[:IN_DISTRICT]->(d:District)
MATCH (r:Rule)-[:FOR_DISTRICT]->(d), (r)-[:IN_SCENARIO]->(:Scenario {name: $scenario})
MATCH (r)-[:CITES]->(s:Section)
OPTIONAL MATCH (r)-[:FOR_USE]->(u:Use)
RETURN d.name, u.name, r.kind, r.status, r.metric, r.value, r.page, r.condition_section, collect(s.name) AS sections
ORDER BY r.kind DESC, u.name, r.metric
```

2. Reverse search, every city-owned vacant lot where a use is allowed without a hearing:

```cypher
MATCH (u:Use {name: $use})<-[:FOR_USE]-(r:Rule {kind: 'use', status: 'permitted'})
      -[:FOR_DISTRICT]->(d:District)<-[:IN_DISTRICT]-(p:Parcel {vacant: true, city_owned: true})
MATCH (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
RETURN p.taxkey, p.address, d.name, p.lat, p.lon LIMIT 5000
```

3. Scenario diff, lots whose allowed unit count changes:

```cypher
MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District)
MATCH (a:Rule {metric: 'min_lot_area_per_unit_sf'})-[:FOR_DISTRICT]->(d), (a)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (b:Rule {metric: 'min_lot_area_per_unit_sf'})-[:FOR_DISTRICT]->(d), (b)-[:IN_SCENARIO]->(:Scenario {name: $other})
WHERE p.lot_area_sf IS NOT NULL
WITH p, d, toInteger(p.lot_area_sf / a.value) AS before, toInteger(p.lot_area_sf / b.value) AS after
WHERE after <> before
RETURN p.taxkey, d.name, before, after, p.lat, p.lon
```

4. Plain-language question to law, vector search then traversal in one statement, using the [SEARCH syntax](https://relatedb.ai/docs/guides/cypher/vector-search.md):

```cypher
MATCH (s:Section)
SEARCH s IN (VECTOR INDEX section_embedding FOR $question_vector LIMIT 3) SCORE AS score
MATCH (r:Rule)-[:CITES]->(s), (r)-[:FOR_DISTRICT]->(:District)<-[:IN_DISTRICT]-(:Parcel {taxkey: $taxkey})
RETURN s.name, s.title, r.metric, r.value, score ORDER BY score DESC
```

The same pattern over `Recommendation` answers "what does the area plan say about this kind of housing here, and does zoning allow it?"

## Data pipeline

All inputs are public and none needs an API key. The law is typed in by hand from the code's tables; the land comes from city downloads. The full list of 13 inputs, with file names, is in the handoff (`docs/HANDOFF.md`) and `data/raw/city/SOURCES.md`.

| Need | Source | License and access | Effort | Fallback |
| --- | --- | --- | --- | --- |
| Parcel attributes (zoning, lot area, land use, owner, units) | [Master Property File (MPROP)](https://data.milwaukee.gov/dataset/mprop) | CC-BY, CSV download | Low | UWM's older MPROP snapshots |
| Parcel location and adjacency | [Parcel Polygons](https://data.milwaukee.gov/dataset/parcel-outlines) | City open data, shapefile in Wisconsin State Plane South | Medium (reproject, centroid, touch-join) | Centroids only |
| Use table and dimensional standards | [Zoning code, Subchapter 5](https://city.milwaukee.gov/zoningcode), tables 295-503-1 and 295-505-2 | Public ordinance, PDF | Medium (about 250 values, hand-verified) | RT and RM districts first |
| Proposed scenario values | DCD's published zoning update materials | Public | Low to medium | Label the scenario "illustrative" and say so on screen |
| Housing Element policies | [Housing Element PDF](https://city.milwaukee.gov/ImageLibrary/Groups/cityDCD/planning/plans/Growing-MKE/Housing-Element---FINAL-PLAN---web.pdf) | Public PDF | Medium (10 to 15 policies, hand-checked) | Mark rules "no policy linked" |
| Lots for sale, tax-foreclosed | City listings (locate) | Public | Low | Vacant and city-owned flags only |
| Transit stops and routes | County transit GTFS feed (locate) | Open feed | Low | Omit the distance filter |
| Area plan recommendations | [Near West Side Area Plan](https://city.milwaukee.gov/AreaPlans/NearWest.htm) first; 14 [area plans](https://city.milwaukee.gov/AreaPlans) exist | Public PDFs | Medium (15 to 25 recommendations, hand-checked) | None needed |
| Embeddings for sections, uses, policies, recommendations | bge-small-en-v1.5, 384 dimensions, run locally | Open model, no key | Low (under 400 vectors) | Full-text index instead of vectors |

**Build steps** (`make build` runs all of them and is what the README documents):

1. **Download.** Fetch MPROP CSV and the parcel shapefile into `data/raw/city/` (not committed; the script re-downloads).
2. **Filter.** Keep parcels whose zoning is a residential district. Confirm MPROP column names for zoning, lot area, land use, owner and unit count before writing the filter.
3. **Geometry.** With geopandas: reproject to WGS84, compute centroids, estimate lot width from the polygon, and build `ADJACENT_TO` pairs from polygons that touch.
4. **Flags.** Derive `vacant` from the land-use code and `city_owned` from the owner name. Spot-check 20 known lots by hand.
5. **Author the vault.** Write `vault/District`, `Use`, `Section`, `Scenario`, then generate `vault/Rule/*.md` from one reviewed spreadsheet so values are typed once. Commit the vault to git before Relate first opens it, because the first writable open rewrites notes.
6. **Read the vault.** Open `vault/` with the markdown codec, read every node and relationship with Cypher, close it.
7. **Load the store.** Export law nodes, parcels and relationships to CSV with typed headers, then run `relate import` once to create `store/` as a directory store. Later draft-scenario writes go through Cypher.
8. **Index.** Create vector indexes on `Section.embedding`, `Use.embedding`, `Policy.embedding`, `Recommendation.embedding`; create lookup indexes on `Parcel.taxkey` and `District.name`.
9. **Verify.** Run the four core queries and assert row counts; write the counts into the README.

**Live edit loop for the demo.** A small watcher notices a saved change under `vault/Rule/`, re-reads the vault, replaces only the `draft` scenario's rules in `store/` (a few hundred nodes), and the page re-runs the diff query. Relate allows one writer per store, so the watcher and the app's write path must be the same process; the map and agent open the store read-only.

## Architecture

One Next.js app, one Python build script, two Relate stores, no database server. Relate is embedded, so the store is a folder the app opens in-process.

| Piece | Choice | Notes |
| --- | --- | --- |
| Law store | `vault/`, markdown codec | Human-editable in any editor or Obsidian; changes show as git diffs |
| Query store | `store/`, directory store | Law plus parcels; committed to the repo so judges can inspect it; supports read-only opens beside a writer |
| Build | Python 3.11, `relate-db`, pandas, geopandas, fastembed | Run once; output is committed |
| App server | Next.js route handlers with `@relate/relate` | Opens `store/` read-only for queries; one writer process handles the draft scenario |
| Map | MapLibre GL, parcel centroids as a circle layer | Points come straight from Cypher results; no tile server |
| Agent access | `relate serve --mcp stdio --database ./store --read-only` | README shows the one-line setup for Claude Code |
| Agent panel | OpenUI renderer plus a model call with one read-only `run_cypher` tool | Hidden when no key is set |
| Query embedding | bge-small-en-v1.5 in Node (transformers.js) | Must match the build-time model |
| Hosting | Coolify on the Hetzner VPS, one container with `store/` baked in | Live URL; read-only; do not expose `relate serve`, which has no TLS |

**Request path for a clicked lot:** browser sends the tax key, the route handler runs the rule-path query against `store/`, the component draws parcel, district, rules and sections in order. No model is involved.

**Request path for a question:** the question is embedded locally, query 4 finds the nearest sections or plan recommendations and walks to the lot's rules, and the result is either drawn by the fixed components or handed to the agent, which composes OpenUI components from those rows only.

**Memory.** Relate holds the whole graph and its indexes in RAM. Measure resident memory after the Day 1 load before choosing a container size.

**Real versus staged in the video**

| Element | Status |
| --- | --- |
| Parcels, zoning, lot areas | Real, from MPROP |
| Current rules for the districts covered | Real, hand-entered from the code and spot-checked |
| Proposed scenario | Real if taken from published DCD materials; otherwise labeled illustrative on screen |
| Live edit, diff and map update | Real, recorded in one take |
| Agent answer | Real call, recorded ahead of time and cut in, so a slow response cannot spoil the take |
| Area plan layer | Real for one plan; other plans not loaded |
| Lot assembly through adjacency | Real once built; shown in the video only when working |

## Tech stack

The stack is one TypeScript app and one Python build script around Relate 1.5.0, with no hosted database, no auth and no paid service on the core path.

| Layer | Choice | Package or command | Why |
| --- | --- | --- | --- |
| Graph engine | Relate 1.5.0, embedded | CLI from `install.sh`; `@relate/relate`; `relate-db` | The sponsor technology; runs in-process |
| Law store | Markdown vault | `vault/`, opened with `--snapshot-format markdown` | Editable by people, diffable in git |
| Query store | Directory store | `store/`, built by `relate import` | Allows read-only opens beside a writer; a `.rl` file does not |
| Bulk load | One-pass import from CSV | `relate import --database ./store --nodes Parcel=parcels.csv ...` | Builds the whole store, including vector columns, without batching code |
| Data build | Python 3.11 | `pandas`, `geopandas`, `pyproj`, `fastembed`, `relate-db` | Geometry work and reading the vault |
| Embeddings | bge-small-en-v1.5, 384 dimensions | `fastembed` at build; `@huggingface/transformers` at query time | Local, free, same model on both sides |
| App framework | Next.js (App Router), TypeScript, Node 20 or later | `next`, `react` | One project for UI and API routes |
| Graph access in app | Node client, async queries | `Database.open('./store', { readOnly: true })`, `conn.queryAsync()` | `query()` blocks the event loop; `queryAsync()` does not |
| Draft-scenario writer | One long-lived Node process | `chokidar` file watcher plus a writable `Database.open('./store')` | Relate allows a single writer per store |
| Map | MapLibre GL JS | `maplibre-gl`, optional `react-map-gl` | Open source, no token |
| Basemap | Keyless vector style | OpenFreeMap style URL (confirm on Day 1) | Clone-and-run with no account |
| UI components | HeroUI Pro with Tailwind | `@heroui/react` | Already licensed; fast, consistent screens |
| Graph peek | Small force layout | `react-force-graph-2d` or Mermaid text from query results | Lets judges see the subgraph behind an answer |
| Agent panel | OpenUI | `@openuidev/react-ui`, `@openuidev/lang-core` | Generative answers from four fixed components |
| Model for agent panel | Claude via API, user-supplied key | `@anthropic-ai/sdk` with one `run_cypher` tool | Panel hidden without a key |
| Agent access for judges | MCP over stdio | `relate serve --mcp stdio --database ./store --read-only` | Works in Claude Code, Cursor, Codex and others |
| Coding agent setup | Relate skill | `relate skill install --agent claude-code` | Gives Claude Code the Relate reference files |
| Hosting | Coolify on Hetzner, Docker | Node image, `store/` copied in, read-only | Live URL for judges |
| Repo hygiene | Makefile and npm scripts | `make build`, `npm run dev`, `npm run verify` | One command each for build, run and checks |

**Not used, on purpose:** Clerk or any auth, a hosted database, Mapbox, a tile server, and the WebAssembly build. Each adds setup that a judge would have to repeat.

**Next.js caveat.** The Node client loads a native platform package. Mark `@relate/relate` as a server-only external package in the Next config and call it only from route handlers on the Node runtime, never the Edge runtime. The Relate docs do not cover Next.js, so confirm this in the Tuesday smoke test.

## Relate docs findings and coding-agent skills

Relate ships an official agent skill plus five task skills, and its docs contain three facts that simplify this build.

**Agent skills**

| Skill | What it gives the coding agent | Use here |
| --- | --- | --- |
| `relate` (core) | `SKILL.md`, 15 reference files on the CLI, Cypher dialect and safe use | Install first; every session |
| [`relate-schema-design`](https://relatedb.ai/skills/relate-schema-design/) | Labels, relationship types, constraints, indexes, schema discovery | Reviewing the graph schema |
| [`relate-graphrag`](https://relatedb.ai/skills/relate-graphrag/) | Vector plus full-text retrieval fused by rank, then a graph hop | The plain-language question path |
| [`relate-query-tuning`](https://relatedb.ai/skills/relate-query-tuning/) | `EXPLAIN`, `PROFILE`, planner notifications, traversal bounds | The diff query across all parcels |
| [`relate-agent-memory`](https://relatedb.ai/skills/relate-agent-memory/) | Entities, episodes and facts for long-term memory | Not needed |
| [`relate-migrate-from-vector-search`](https://relatedb.ai/skills/relate-migrate-from-vector-search/) | Moving a vector-only store into Relate | Not needed |

- **Install for Claude Code:** `relate skill install --agent claude-code` writes to `~/.claude/skills/relate`. It is user-level only; it cannot install into a project's `.claude/skills/` folder ([skill reference](https://relatedb.ai/docs/reference/cli/skill.md)).
- **Other agents supported:** cursor, windsurf, copilot, antigravity, gemini-cli, cline, codex, pi, opencode, junie, vibe.
- **Alternative:** `npx skills add https://relatedb.ai --skill relate` fetches `SKILL.md` without the reference files, so prefer the CLI install ([skill file](https://relatedb.ai/skill.md)).
- **Task skills** are separate folders at `https://relatedb.ai/skills/<name>/`; copy the three useful ones into `~/.claude/skills/` by hand.
- **Also useful:** `relate agent-context` prints a briefing of the installed binary for the agent, and `relate skill check` reports drift after an upgrade.

**Findings that change the build**

1. **`relate import` builds a store from CSV or Parquet in one pass**, with neo4j-admin style headers such as `taxkey:ID(Parcel)` and `:START_ID(Parcel)`, and vector columns declared in the header. It only creates a new store, and it creates no vector index, so run `CREATE VECTOR INDEX` afterwards ([import reference](https://relatedb.ai/docs/reference/cli/import.md)). The build therefore exports the vault and parcels to CSV and calls `relate import` once.
2. **The Node client has both `query()` and `queryAsync()`.** The first blocks the event loop; the second runs on a worker thread. Use `queryAsync()` in every route handler. A directory store can be opened with `readOnly: true` by one process while another writes ([Node guide](https://relatedb.ai/docs/guides/embed/node.md)).
3. **There is a documented text-to-Cypher pattern** (schema in the prompt, `EXPLAIN` to check, repair on error) and a Vercel AI SDK integration guide with a read-only guard. Follow these for the agent panel's `run_cypher` tool instead of inventing one.

**Docs worth reading before coding** (all under `https://relatedb.ai/docs/`): `get-started/agent-quickstart.md`, `guides/storage/obsidian-vault.md`, `guides/storage/choose-a-store-layout.md`, `guides/cypher/vector-search.md`, `guides/cypher/full-text-and-hybrid-search.md`, `guides/agents/text-to-cypher.md`, `guides/agents/connect-over-mcp.md`, `guides/serve/docker.md`, `reference/limitations.md`, `reference/cypher/differences-from-neo4j.md`.

## Demo video script

The video runs 90 seconds, inside the one-to-two-minute limit, and shows the edit-to-map moment by second 55.

| Time | On screen | Voiceover |
| --- | --- | --- |
| 0:00 to 0:10 | The zoning code PDF scrolling, then a cut to the map | "The zoning code is a graph pretending to be a PDF. I'm an architect on Milwaukee's Plan Commission. I turned it into a graph you can edit." |
| 0:10 to 0:25 | Click a vacant lot. The rule path draws: parcel, district, rules, section numbers | "Click any lot. Relate walks from the parcel to its district to every rule that applies, and cites the section." |
| 0:25 to 0:38 | Choose a housing type and "city-owned, vacant". The map fills with dots and a count | "Ask it backwards: every city-owned vacant lot where this is allowed without a hearing." |
| 0:38 to 0:55 | Split screen: one markdown note open, one number changed, saved. Git diff shows one line. Map lights up, counts by neighborhood appear | "The law is a folder of markdown. Change one number. One line of diff, and this many lots change." |
| 0:55 to 1:10 | Ask in plain words what the area plan says for this block. A plan note appears beside the zoning answer | "Vector search finds what the neighborhood plan asked for. The graph shows whether zoning allows it." |
| 1:10 to 1:22 | Terminal: Claude Code connected over MCP answers a question with a cited path | "Any agent can ask through MCP, and every answer is a path through the graph, not a guess." |
| 1:22 to 1:30 | Repo page: `vault/`, `store/`, the one-command setup | "One embedded database, no server. Clone it, run it, edit the law yourself." |

**Recording rules:** record the edit-and-diff beat in one unbroken take; pre-record the agent beat; show the "not an official determination" line on screen at least once; keep real addresses to vacant or city-owned lots.

## Plan to Thursday

Tuesday proves the risky parts and loads the data, Wednesday builds the core screens and data layers, Thursday adds the agent panel and cookbook, records and submits by 5:00pm Central. The milestone table with done-when checks is in the handoff (`docs/HANDOFF.md`).

**Smoke tests first (Tuesday, before any other work, about 90 minutes).** Each one decides a design choice, so run them in this order:

- [ ] Install Relate and the `claude-code` skill; `relate --mode table "RETURN 1 AS ok"` returns a row.
- [ ] Vault: create five notes by hand in `vault/`, open with `--snapshot-format markdown`, confirm folders become labels and wikilink keys become relationships.
- [ ] Load: write 150,000 fake parcel nodes into a directory store with `relate import`; record load time, store size on disk and resident memory.
- [ ] Node: open that store read-only from a Next.js route with `@relate/relate` while a second process holds it for writing; run one query.
- [ ] Vector: create a 384-dimension index, insert ten vectors, run one `SEARCH` followed by a `MATCH`.
- [ ] MCP: `relate serve --mcp stdio --read-only`, connect Claude Code, ask one question.
- [ ] Data: download MPROP, confirm the column names for zoning, lot area, land use, owner and units, and count residential parcels.
- [ ] Spatial: check for built-in point and distance functions; if present, compute transit distance in Cypher.

| When | Work | Done when |
| --- | --- | --- |
| Tue afternoon | Smoke tests; repo created with the `relate` and `relate-neo4j-hackathon` topics | All boxes ticked or a fallback chosen |
| Tue evening | Rules spreadsheet for current law, RT and RM districts first, then RS; vault generated; parcels loaded | Query 1 returns a correct path for five lots you know |
| Wed morning | Map with parcel points; click-a-lot rule path screen | A stranger can click a lot and read the answer |
| Wed midday | Reverse search screen; lots for sale; transit stops | Query 2 result matches a manual check of ten lots |
| Wed afternoon | Proposed scenario; draft-scenario watcher, diff query, before-and-after map and neighborhood counts; Housing Element policies | Edit, save, map updates in one take |
| Wed evening | Overlays; Near West Side plan: 15 to 25 recommendations, embeddings, plan note beside the rule path | Query 4 returns a sensible plan note for three test questions |
| Thu morning | Cookbook recipes with CI check; OpenUI agent panel; MCP walkthrough; Coolify deploy; lot adjacency | Recipes pass; panel answers with the four components |
| Thu midday | README, screenshots, fresh-clone test on a second machine or clean folder | `git clone`, one command, app runs with no key |
| Thu 2:00 to 4:00pm | Record and edit the video | 90 seconds, uploaded |
| Thu by 5:00pm | Submit on Devpost | Three hours of buffer before the deadline |

**Build order, not a cut list.** Everything in the PRD's release scope has a slot: the core screens first, then lots for sale, transit, the Housing Element, overlays, the Near West Side plan, the cookbook, the OpenUI panel, the hosted demo and lot adjacency. The sequence keeps a submittable app in hand from Wednesday midday. Scope changes are decided at the checkpoints, not assumed in advance.

## Cookbook

The repo includes a `cookbook/` folder of recipes in the format of [Relate's cookbook](https://relatedb.ai/cookbook/), each solving one zoning question with plain Cypher over a small sample store. The full requirement and recipe list are in the PRD (`docs/PRD.md`).

- **Layout:** `cookbook/sample-store/` (one neighborhood, about 2,000 parcels, full law graph), `cookbook/01-what-can-i-build.md` onward, and `cookbook/verify.ts`.
- **Build:** the sample store comes from the same `make build` with a neighborhood filter, so recipes and app never drift apart.
- **Check:** `npm run verify` runs each recipe's Cypher and compares it with the recorded result; a GitHub Actions workflow runs it on every push, following Relate's `guides/agents/use-in-ci.md`.
- **Release recipes:** rule path for a lot; reverse search by housing type; one-number scenario diff; buildable, buyable and near a bus stop; edit the law in markdown; plain-language question to cited section; policy behind a proposed rule; combining neighboring lots.
- **When:** Thursday morning, written from the queries the app already uses.

## Risks and README checklist

The three risks that could sink the entry are a wrong rule value, a store that judges cannot open, and a scenario that reads as advocacy.

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| A rule value is entered wrong | One bad number produces thousands of wrong lots, on camera, from a sitting commissioner | Type values once in a spreadsheet, have a second read against the code tables, and print the section beside every answer |
| Vault and parcels do not combine as planned | The edit-to-map moment depends on it | Smoke tests on Tuesday; fallback is to keep the law in `store/` only and generate the markdown as a read-only view |
| Judges cannot run it | 15 points for reproducibility and 25 for function | Commit `store/`; no key needed for core screens; test from a clean clone on Thursday |
| Proposed values are not final or not published in usable form | Showing a wrong "proposal" misleads | Name the scenario "illustrative" unless every value is sourced, and link the source |
| Dimensional rules are more conditional than one number per district | Real code has building-type, corner-lot and average-setback conditions | Model lot area, lot area per unit, lot width and unit caps only; list what is not modeled in the README |
| Store too large for a git repo | GitHub rejects files over 100 MB | Check size after the Day 1 load; if needed, commit a subset store and document the full build |
| Parcels re-zoned or split since the MPROP snapshot | Minor inaccuracies | Print the MPROP download date in the footer |

**README must state** (these are the submission requirements on the [Devpost page](https://relate.devpost.com/)):

- [ ] What it is and who it is for, in three sentences, with one screenshot of the rule path.
- [ ] How and why Relate is used: markdown vault for the law, directory store for queries, vector search plus traversal in one statement, MCP for agents.
- [ ] Which mode: directory store at `store/` and a markdown-codec vault at `vault/`, both persistent and committed.
- [ ] Setup: install Relate, `npm install`, `npm run dev`; optional `make build` to rebuild from city data.
- [ ] Where the data lives and where it came from, with licenses and the download date.
- [ ] A cookbook of recipes, CI-checked, with Cypher judges can paste into the `relate` CLI.
- [ ] What is not modeled, and that this is not an official zoning determination.
- [ ] GitHub topics `relate` and `relate-neo4j-hackathon`; public repo; 90-second video link.

**Not verified yet:** exact MPROP column names, the Node package's behavior inside Next.js, import speed at 150,000 parcels, and whether a read-only Node open works beside a writer. The Tuesday smoke tests settle all four. The Relate GitHub repo could not be read during research; feature details come from the docs site.

## Sources

- [Relate by Neo4j Hackathon](https://relate.devpost.com/) and its [project gallery](https://relate.devpost.com/project-gallery)
- Relate docs: [install](https://relatedb.ai/docs/get-started/install), [Python](https://relatedb.ai/docs/get-started/python.md), [vector search](https://relatedb.ai/docs/guides/cypher/vector-search.md), [markdown vault](https://relatedb.ai/docs/guides/storage/obsidian-vault.md), [limitations](https://relatedb.ai/docs/reference/limitations)
- [Relate ideas repo](https://github.com/jexp/relate-ideas)
- [OpenUI](https://github.com/thesysdev/openui)
- City of Milwaukee: [MPROP](https://data.milwaukee.gov/dataset/mprop), [Parcel Polygons](https://data.milwaukee.gov/dataset/parcel-outlines), [zoning code](https://city.milwaukee.gov/zoningcode), [area plans](https://city.milwaukee.gov/AreaPlans)
- Urban Milwaukee, [Milwaukee Takes Next Step in Zoning Overhaul](https://urbanmilwaukee.com/2026/11/13/milwaukee-takes-next-step-in-zoning-overhaul/), Nov 13, 2026
