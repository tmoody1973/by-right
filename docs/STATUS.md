# By Right: Status

Last updated: Tue Dec 8, 2026. Current milestone: 0 (environment and smoke tests), plan at `docs/plans/00-smoke-tests.md`.

## Environment

| Tool | Version | Where it came from |
| --- | --- | --- |
| Relate CLI | 1.6.0 | GitHub release `v1.6.0`, signature and checksum verified by the steps in `install.sh` |
| `@relate/relate` (Node) | 1.6.0 | npm; loads on Node 26 without running `koffi`'s install script |
| `relate-db` (Python) | 1.6.0 | PyPI |
| Node / npm | v26.12.1 / 11.20.0 | already installed |
| Python | 3.11.13 | `uv venv --python 3.11 .venv` (plain `python3.11 -m venv` fails on this machine) |
| Next.js / React | 16.5.1 / 19.3.1 | `create-next-app@latest`, App Router, TypeScript, Tailwind, no `src/` folder |
| pandas / geopandas / pyproj | 3.1.2 / 1.2.1 / 3.7.2 | PyPI |
| fastembed / pdfplumber | 0.9.1 / 0.11.11 | PyPI |
| Relate task skills | `relate-schema-design`, `relate-graphrag`, `relate-query-tuning` | `relatedb/relate-web` commit `5e35f83`, folder `public/skills/` |

The planning docs name Relate 1.5.0. Everything here was measured on 1.6.0.

`relatedb.ai` cannot be reached from this machine's shell or from ego-browser. Relate docs are read from the installed skill, Context7 `/relatedb/relate`, and the GitHub sources `relatedb/relate` and `relatedb/relate-web`.

## Relate differences that matter here

Read in full on Dec 8 from `relatedb/relate-web` (`reference/cypher/differences-from-neo4j.mdx`, `reference/limitations.mdx`).

1. **No APOC, no GDS.** Schema comes from `CALL db.schema.nodeTypeProperties()` and friends; string joins from `string.join()`.
2. **Vector search is the `SEARCH` clause.** `LIMIT` is required and the score exists only through `SCORE AS`. The older `db.index.vector.queryNodes` runs but is deprecated.
3. **Cosine similarity runs 0 to 1**, with 0.5 meaning unrelated. A threshold borrowed from a raw cosine (−1 to 1) is on the wrong scale.
4. **One statement gets 100,000 nested passes.** A `CALL { … } IN TRANSACTIONS` over more than 100,000 rows fails, so a per-parcel batch update over all parcels must be split into several statements.
5. **One writing process per store; a read-only open is a frozen copy.** A directory store can be read beside its writer. Only the CLI's `--read-only=live` follows new commits; the Node and Python clients show the store as it was at open.

Also noted: `:param` is not Cypher (use `--param` or a parameters map); `id()` is deprecated in favour of `elementId()`; `relate serve` has no TLS and binds to `127.0.0.1` by default; the website says one commit's log record is capped at 64 MiB while the installed skill says 256 MiB (the installed skill matches the binary and wins).

## Smoke tests

| # | Test | Result | Measured | Notes |
| --- | --- | --- | --- | --- |
| 1 | CLI answers a query | **Pass** | `relate --mode table "RETURN 1 AS ok"` returned one row, `ok` = 1, exit 0 | `relate skill check` reports the claude-code skill in sync |
| 2 | Markdown vault becomes a graph | **Pass, with a design change needed** | List-form vault: 5 nodes under 5 labels (District, Rule, Scenario, Section, Use), 4 relationships from the rule (CITES, FOR_DISTRICT, FOR_USE, IN_SCENARIO), `value: 1234` read as INTEGER, query time under 1 ms. Template-form vault (single link as plain value): opens, **0 relationships**, the four links stay text such as `"[[District/TESTD]]"`. Both forms in one vault: **refuses to open**, `relationship key 'CITES' must be a list`. | Expected before running: `TEST-rule-list` has four relationships, `TEST-rule-single` has zero and four text properties. Matched, plus one surprise: mixing the two forms is a hard error, so one malformed note takes the whole vault down. Read-only open changed no file (`diff -r` clean). Writable open with `--snapshot-format markdown` added `.relate/`, `.relate.lock`, `.relate.writer` and rewrote no note. A note name with a space (`Use/Test Use.md`) links correctly. Python `relate.connect(path, read_only=True)` reads the vault and refuses a write. **`docs/templates/*.example.md` and the blueprint use the form that produces no relationships; see decision 001.** |
| 3 | Load 150,000 fake parcels | **Pass** | `relate import`: 150,016 nodes, 150,000 relationships, 0 rejected rows, **803 ms**, peak memory **46 MB** (`peak_rss_bytes` 45,858,816). On disk **7.8 MB**; largest file 6.4 MB (nodes Parquet), far under the 100 MB limit. Read-only open plus count: 0.74 s wall, **230 MB** peak memory, `n` = 150,000. Engine times: count 14.8 ms, one-parcel lookup with district 23.5 ms, per-district count and area sum over all parcels **43.2 ms** (target: under 3 s). | Fake data: 7 properties per parcel, one relationship each. Real parcels carry more properties, so expect larger numbers. Import made range indexes on `Parcel.taxkey` and `District.name` by itself. **Tax keys lose their leading zeros as an ID column:** an all-digit ID column is always typed as a number (CSV, quoted CSV and Parquet all tested; no header spelling overrides it). What works: keep a numeric ID column for joining and add a separate `taxkey:string` column, which stays `"0000000042"`. `--param` values are JSON, so text needs quotes: `--param 'k="0000000042"'`. |
| 4 | Next.js reads while Python writes | **Pass** | Python held the store open for writing and bumped a counter every 2 s. Next.js route, 12 calls over 30 s: all HTTP 200, `n` = 150,000, no `storage locked`. **Fresh read-only open per request:** saw the writer's latest value each time (5, 8, 11, 14, 17, 20); open took 519 to 811 ms, median about 740 ms in dev, 462 to 605 ms in the production build; the two queries took 1 to 3 ms. **Reused handle:** open 0 ms, queries 0 to 1 ms, but the counter stayed frozen at 5 for the whole run. Second writer: refused, `storage locked`, exit code 5. `npm run build` passes with `@relate/relate` and `koffi` listed in `serverExternalPackages`. | The Node client has no "live" option; a handle shows the store as it was at open. So the app must reopen to see a draft edit, at roughly half a second per reopen on 150,000 parcels; see decision 002. **Next.js 16 trap found and fixed:** with Cache Components on (the default from `create-next-app`), a GET route that does not touch the request is run once at build time and its answer served forever; the built app returned a frozen 404. Every database route needs `await connection()` first. Next 16 also says to leave out `export const runtime = "nodejs"`; Node is the only runtime. |
| 5 | Vector search then a graph hop | **Pass** | Model `BAAI/bge-small-en-v1.5` through fastembed: 64 MB download, 8.2 s for first load plus ten sentences, 384 numbers each. Import with header `"embedding:vector{coordinateType:float,dimensions:384}"`: 20 nodes, 10 relationships. `CREATE VECTOR INDEX … OPTIONS {indexConfig: {…}}` accepted. `SEARCH … SCORE AS score` followed by `MATCH (r:Rule)-[:CITES]->(s)` in one statement returned 3 rows, the query's own section first with score 1.0, then 0.791 and 0.779. | The older `db.index.vector.queryNodes` form returns the same rows (deprecated, not needed). A 383-number vector is refused with `VectorIndexDimensionalityMismatch`, no rows. **Scores for unrelated sentences sit near 0.78**, so a cut-off for "relevant" cannot be picked from the 0-to-1 scale by eye; it has to be set against real policy text. The import does not create the vector index; the build must. Model files land in the system temp folder unless `cache_dir` is set. |
| 6 | MCP answers one question | **Pass** | `relate serve --mcp stdio --database data/raw/smoke/store --read-only`, server `relate-mcp` 1.6.0. Tool list: `read_cypher`, `get_schema`; no `write_cypher`. `read_cypher` count returned `n` = 150,000. `read_cypher` with `CREATE (:X)` returned `isError: true`, "Only MATCH queries are allowed for read-query". End to end: `claude -p … --mcp-config .mcp.json --strict-mcp-config` answered `150000` in 21.8 s. | `.mcp.json` is committed with server name `by-right`; its `--database` path moves from `./data/raw/smoke/store` to `./store` in Milestone 2. The stdio server has no network port, so the localhost-only rule is met by construction. The 21.8 s is mostly the second Claude session starting up, not Relate. |
| 7 | MPROP columns and residential count | | | |
| 8 | Points and distance | | | |

## Open questions (from the PRD)

| # | Question | State on Dec 8 |
| --- | --- | --- |
| 1 | Proposed scenario values | Researched. DCD's "Housing Zoning Code Tune-Up Proposals Packet" (66 pages, https://engage.milwaukee.gov/download_file/4555/920) gives current-versus-proposed numbers for lot width and maximum units as a summary, not ordinance text. It contradicts itself on RT1, gives lot coverage as a range, has no proposed use-table cells, and names districts RS6 and RT5 that the PRD does not list. Nothing entered; Tarik checks each value against the page. |
| 2 | Lots for sale, tax-foreclosed | Open. Tarik locates. Needed Wednesday midday. |
| 3 | Transit feed | Open. Tarik locates. Needed Wednesday midday. |
| 4 | MPROP columns | Answered by smoke test 7. |
| 5 | Commission role | Open. Tarik's check before the video is public. |
| 6 | Lot width | Tarik decides at the Milestone 0 checkpoint, after smoke test 7 shows whether MPROP has a frontage field. |
| 7 | Name | Checked in Task 10. |

**Deadline weekday.** The planning docs say "Thursday Dec 11". The Devpost page read on Dec 8 says "Deadline: Dec 11, 2026 @ 6:00pm PST", and Dec 11, 2026 is a Friday. Tarik decides which day the 5:00pm Central target is.
