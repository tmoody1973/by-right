# By Right: Status

Last updated: Wed Dec 9, 2026. **The store now holds all 159,940 lots with a zoning code (52 zone codes); rules are loaded for the 19 residential zones (138,013 lots) and marked "not loaded" for the rest (decision 011). Each lot carries MPROP's assessed value.** **Milestone 3 (map and rule path) is built: the app shows every covered lot on a map, and a click or a search shows the lot's rule path with section numbers; measured 19 to 184 ms in the browser. Independent review done Dec 9: no Critical findings, six Important fixed, one left for Tarik to rule on.** **Milestone 0 complete. Milestone 1 (law vault) complete: 172 rules from rows Tarik confirmed. Milestone 2 (parcel build) is built: `make build` makes `store/` with 138,013 parcels joined to their zone and rules; independent review done and its six important findings fixed. Building permits added at Tarik's request (decision 009); 97 tests pass.** Plans at `docs/plans/`.

**Decided by Tarik on Dec 8:** links are written as lists (decision 001); the app keeps one handle and reopens when the store changes (002); RS6 is in scope (003); lot width is shown but not tested against parcels (004). **Still open:** what defines "city-owned", whether RB1, RB2 or RED are in scope, and the deadline weekday.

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
| 7 | MPROP columns and residential count | **Pass, with two scope questions** | Downloaded Dec 8, 2026: 159,950 rows, 92 columns. **107,045** parcels carry one of the PRD's 18 residential codes. **RS6, not in the PRD's list, has 30,968 parcels** (second-largest district in the city by parcel count); with it the residential total is **138,013**. RT5 (named in the proposals packet) has 0 parcels. No frontage or lot-width column exists. | Full tables in "MPROP findings" below. Zoning values need no trimming or case fixing. 5,835 tax keys start with a zero. |
| 8 | Points and distance | **Pass** | One degree of latitude: `point.distance` returned **111,319.54 m** (expected 111,319.5, the great-circle distance on a 6,378,140 m sphere). Within 400 m of a centre point over 150,000 parcels, built from `lat`/`lon` on the fly, no index: `n` = 152 in **164 to 171 ms**. With a stored `location` point: 421 ms before the index, **1.2 ms** after `CREATE POINT INDEX parcel_location` (index built in 188 ms). Setting the point on all 150,000 parcels in one statement: 1.64 s, accepted as one commit. Store grew from 7.8 MB to 11 MB. | `relate import` has no header type for points, so points are set with one `SET` statement after import, then indexed. `EXPLAIN` still prints `NodeByLabelScan` for the indexed query even though it runs 350 times faster; the timing is the evidence, the plan text is not. Distances are straight-line on a sphere, not walking distance. |

## MPROP findings

Source: `data/raw/city/mprop.csv`, downloaded Dec 8, 2026, and `mprop-docs.pdf` ("Master Property File Documentation", 44 pages). Page numbers are the PDF's printed page numbers. The column samples and the zoning tables come from `scripts/smoke/mprop_columns.py`. The "Residential-zoned rows" numbers, the tax key length and uniqueness check, and the leading-zero count were one-off queries run on the same file during the session; they are not in the script.

### Columns confirmed against the documentation

| Need | Column | What the documentation says | Page |
| --- | --- | --- | --- |
| Tax key | `TAXKEY` | "A unique ten digit number assigned by the City of Milwaukee to each property." All 159,950 are 10 characters and unique. | 6 |
| Address | `HOUSE_NR_LO`, `HOUSE_NR_HI`, `HOUSE_NR_SFX`, `SDIR`, `STREET`, `STTYPE` | Low and high house number of the address range, a suffix, then direction, street and type. | 6, 7 |
| Zoning | `ZONING` | "The current zoning of the property as identified on the City Zoning Map." Appendix F adds two flags that are not zoning codes: `X` (a problem with the zoning assigned) and `PENDING`. | 12, 24, 26 |
| Lot area | `LOT_AREA` | "The size of the property in square feet." | 11 |
| Land use | `LAND_USE` | Four-digit code based on the Standard Industrial Classification; table in Appendix G. | 12, 27 to 41 |
| Land use category | `LAND_USE_GP` | "A value from 0 to 13 showing the general use of land"; 1 Single Family, 2 Duplex, 3 Multi-Family, 4 Mixed Commercial and Residential, 13 Vacant Land. | 12, 42 |
| Unit count | `NR_UNITS` | "Indicates the number of dwelling units on the property"; rooms for hotels, licensed beds for nursing homes. | 10 |
| Owner | `OWNER_NAME_1`, `_2`, `_3` | "Name of the legal property owner" and continuations. Counted, never printed. | 9 |
| Vacant land | `LAND_USE` 8880 "VACANT LOT", 8885 "VACANT LOT WITH IMPROVEMENTS"; `LAND_USE_GP` 13 | Stated in Appendix G and Appendix H. | 40, 42 |
| Frontage / lot width | none | No such column in the file; the word does not appear in the documentation. | |
| City-owned flag | *blank, needs Tarik* | The documentation does not define "city-owned". Candidates seen: exemption code `C_A_EXM_TYPE` (page 7; code table pages 17 to 19 has a "MUNICIPAL PROPERTY" group including 480 General, 530 Tax Deed, 540 Land Banks) or the owner name. Which one counts is a decision, not something to guess. | |

### Residential-zoned rows (138,013 rows whose code starts RS, RT, RM or RO)

- `LAND_USE_GP`: 1 → 92,080; 2 → 33,099; 3 → 5,650; **13 (vacant) → 4,599**; 11 → 629; 6 → 542; 4 → 467; 0 → 343; 12 → 280; 9 → 237; 5 → 43; 7 → 26; 8 → 16; 10 → 2.
- `LAND_USE` 8880 or 8885: 4,599 (the same rows as category 13).
- `LOT_AREA`: 252 blank, **4,661 zero**, median 5,175 sq ft among rows above zero (5,120 with the zeros counted), largest 13,255,743,600 sq ft (not a believable lot; bad values exist and must be handled, not trusted).
- `C_A_EXM_TYPE`: blank 132,863; 530 → 2,833; 500 → 397; 010 → 374; 480 → 196; 490 → 187.
- `YR_ASSMT` across the whole file: 2026 → 159,556; 2025 → 394.

### Counts for the PRD's residential codes (exact match; no value differed by spacing or case)

| RS1 | RS2 | RS3 | RS4 | RS5 | RT1 | RT2 | RT3 | RT4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 278 | 897 | 3,378 | 7,830 | 15,128 | 1,527 | 17,710 | 19,285 | 32,414 |

| RM1 | RM2 | RM3 | RM4 | RM5 | RM6 | RM7 | RO1 | RO2 | **Total** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4,628 | 850 | 364 | 608 | 269 | 530 | 1,011 | 41 | 297 | **107,045** |

Starts with RS, RT, RM or RO but is not in the PRD's list: **RS6 → 30,968**. The MPROP documentation's own zoning table (page 24) names RS6 beside RS5.

### Every raw `ZONING` value (53 distinct, before any trimming)

RT4 32,414 · RS6 30,968 · RT3 19,285 · RT2 17,710 · RS5 15,128 · RS4 7,830 · LB2 6,129 · PD 5,630 · RM1 4,628 · RS3 3,378 · RT1 1,527 · IL1 1,180 · IM 1,113 · C9A(A) 1,098 · LB1 1,066 · RM7 1,011 · RS2 897 · C9G 873 · RM2 850 · IH 667 · RM4 608 · IL2 548 · RM6 530 · RED 502 · PK 492 · CS 406 · RM3 364 · RO2 297 · C9F(A) 295 · RS1 278 · IO2 273 · C9B(A) 270 · RM5 269 · IO1 252 · TL 224 · NS2 172 · C9C 129 · C9E 126 · C9D(A) 80 · RB1 73 · NS1 71 · LB3 52 · C9F(B) 46 · RO1 41 · IC 39 · C9F(C) 34 · C9A(B) 32 · RB2 27 · X 11 · blank 10 · C9H 9 · C9B(B) 6 · C9D(B) 2

`RB1`, `RB2` and `RED` are not in the PRD's list and do not match the RS/RT/RM/RO pattern. Whether any of them counts as residential for this project is Tarik's call.

## Open questions (from the PRD)

| # | Question | State on Dec 8 |
| --- | --- | --- |
| 1 | Proposed scenario values | Researched. DCD's "Housing Zoning Code Tune-Up Proposals Packet" (66 pages, https://engage.milwaukee.gov/download_file/4555/920) gives current-versus-proposed numbers for lot width and maximum units as a summary, not ordinance text. It contradicts itself on RT1, gives lot coverage as a range, has no proposed use-table cells, and names districts RS6 and RT5 that the PRD does not list. Nothing entered; Tarik checks each value against the page. |
| 2 | Lots for sale, tax-foreclosed | Open. Tarik locates. Needed Wednesday midday. |
| 3 | Transit feed | Open. Tarik locates. Needed Wednesday midday. |
| 4 | MPROP columns | Answered: see "MPROP findings". Two new questions came out of it: is RS6 in scope, and what defines "city-owned". |
| 5 | Commission role | Open. Tarik's check before the video is public. |
| 6 | Lot width | Decided Dec 8: shown as a rule, not tested against parcels (decision 004). MPROP has no frontage or lot-width column. |
| 7 | Name | Two web searches on Dec 8 ("By Right" with zoning, software, app, platform; "ByRight" / "By-Right" with startup, AI, permitting, trademark) found no product or company with that name. The phrase appears only as the ordinary planning term, for example on Gridics' pages (https://gridics.com/zoneiq/). This was not a trademark-register search. Tarik decides. |
| new | Is RS6 in scope? | Decided Dec 8: yes (decision 003). The PRD's district list has not been edited; this row and decision 003 are the record. |
| new | What makes a parcel "city-owned"? | The MPROP documentation does not define it. Candidates: exemption code `C_A_EXM_TYPE` or the owner name. Tarik decides. |
| new | `RB1`, `RB2`, `RED` | 73, 27 and 502 parcels. Not in the PRD's list. Tarik decides whether any is residential for this project. |

**Deadline weekday.** The planning docs say "Thursday Dec 11". The Devpost page read on Dec 8 says "Deadline: Dec 11, 2026 @ 6:00pm PST", and Dec 11, 2026 is a Friday. Tarik decides which day the 5:00pm Central target is.

## Fresh re-run before closing the milestone (Dec 8)

Each passing row's one-line check, run again at the end:

| # | Output |
| --- | --- |
| 1 | `"ok":1` |
| 2 | list-form vault `"rels":4`; template-form vault `"rels":0` |
| 3 | `"n":150000,"d":16`, 34 ms, store 7.8M |
| 4 | `npm run build` lists `ƒ /api/smoke` (run per request); the live reader-beside-writer run was done once, not repeated |
| 5 | first row `TESTS3` / `TESTR3` score 1.0; 383-number vector refused |
| 6 | tools `read_cypher`, `get_schema`; `n` = 150000 |
| 7 | rows 159950; PRD-code total 107045; RS6 30968 |
| 8 | `"m":111319.54315315057`; indexed radius count `"n":152` in 2.1 ms |

The temporary route `app/app/api/smoke/route.ts` was removed after this run. `scripts/smoke/` stays so the tests can be repeated.

## Checked against the handoff's done-when for Milestone 0

- [x] Vault open works. Read-only and writable, CLI and Python. The template link form does not produce relationships (decision 001).
- [x] 150,000 fake parcels load, with time, disk size and memory recorded: 803 ms, 7.8 MB, 46 MB to import, 230 MB to open and query.
- [x] Node reads the store read-only while Python writes. 12 of 12 calls succeeded; freshness needs a reopen (decision 002).
- [x] Vector `SEARCH` then `MATCH` runs in one statement.
- [x] MCP answers one question, at the protocol level and through Claude Code.
- [x] Point and distance functions checked, with and without a point index.
- [x] MPROP columns confirmed against the documentation, with page numbers. Two columns the design assumed are missing or undefined: frontage, and a city-owned flag.

## Not checked

- **Real-size numbers.** All timings use fake parcels with 7 properties and one relationship each. The real store will have more properties, rules, sections and policy text. Expect larger open times and memory.
- **Parcel polygons.** Nothing was downloaded or loaded for map shapes; the spatial test used made-up points.
- **How the app detects that the store changed** (needed by decision 002, option 1). Reasoned about, not run.
- **`--read-only=live` and `relate serve` over HTTP** (decision 002, option 3). Not run.
- **Writing through a vault.** The writable vault open was tested; creating or editing a note through Relate and reading the file back was not.
- **A trademark search** for the name.
- **Legistar** (the city's legislation tracker) for the status of the proposed changes; it returned 403.
- **Other city inputs** (rows 3 to 13 of `data/raw/city/SOURCES.md`). Only MPROP and its documentation were downloaded.
- **Edge or serverless hosting.** The app was only run on this machine with Node 26.
- **relatedb.ai itself.** Still unreachable from this machine; docs were read from GitHub at `relatedb/relate-web` commit `5e35f83`.
- **Automated test suite / CI.** The smoke scripts are run by hand. There is no test runner or GitHub workflow yet.

## Milestone 1: law vault (built Dec 9; final review pending)

**Where it stands:** Tarik confirmed the three review sheets on Dec 9. The vault is generated, committed and read back through Relate; 39 tests pass.

| Step | State | Evidence |
| --- | --- | --- |
| Code PDFs on disk and identified | Done | Subchapter 5: 35 pages, SHA-256 `fa92de2c…ae49`. Subchapter 2: 42 pages, `26d0f1fe…8ac2`. Exact links not recorded yet. |
| Tables located | Done | Use table 295-503-1 starts on printed p. 773 (PDF p. 3). Design standards table 295-505-2 is on printed p. 784 and 786 (PDF p. 14, 16). Printed page = PDF page + 770. |
| `data/review/rules-current.csv` drafted | Done, **190 of 190 marked `y` by Tarik on Dec 9** (no other cell changed) | 19 districts x 10 rows: 5 use rows and 5 lot-standard rows each. 18 lot-standard rows left blank with a note. |
| `data/review/uses.csv`, `sections.csv` drafted | Done, all 8 rows confirmed by Tarik in conversation on Dec 9 and marked `y` by Claude at his say-so | Definitions quoted from s. 295-201; section summaries are Claude's wording. |
| Note generator (`scripts/vault_build.py`) | Done | 23 tests pass |
| Note checker (`scripts/vault_check.py`) | Done | 6 tests pass |
| Relate reads generated notes | Done on fake data | 1 round-trip test: 7 links, numbers typed as numbers, no file changed by a read-only open |
| Automated checks on GitHub | Done | First run green in 27 s: [48154176977](https://github.com/tmoody1973/by-right/actions/runs/48154176977). Deliberate break went red: [48154356089](https://github.com/tmoody1973/by-right/actions/runs/48154356089). Revert green: [48154514770](https://github.com/tmoody1973/by-right/actions/runs/48154514770). |
| Real vault generated and committed | Done, commit `ab18013`, before Relate first opened it | 19 districts, 5 uses, 3 sections, 1 scenario, **172 rules** (95 use rules, 77 lot standards). 18 confirmed rows have no value and make no rule. Checker: `vault ok`. |
| Rule path for five known lots | Done | 5 of 5 match the checked sheet value for value, each row with a section. Changing one number in one note made 2 tests fail; restored. Opening the vault read-only changed no file. |

**How the draft was made.** `scripts/draft_rules_current.py` reads each table cell by its position on the page, so no value was typed by hand. A cell that is not one clean number is left blank with a note quoting what is there.

**What the code's tables look like, and what that changes**

- The use table has nine columns, some covering several districts: RS1-RS5, RS6, RT1-RT2, RT3, RT4-RT5, RM1-RM2, RM3-RM7, RO1, RO2. Each is expanded to one row per district, with the column heading in the note.
- Lot area and lot width are set **per district, not per housing type**, each in two rows: "detached housing" and "attached housing". The blueprint assumed one value per housing type. Drafted as printed with `use` blank; the generator links such a rule to its district and not to a housing type.
- RS1 to RS5 have "none" for lot area per dwelling unit, and "not applicable" for the attached-housing rows. Left blank.
- RM3's lot area per dwelling unit is a three-part rule ("2,400 ea. (3 or more); 3,600 for 2; 1,800 for 1"). Left blank.
- Two-family is a **limited** use in every RS district; multi-family and attached single-family are limited in RT1 to RT4; an accessory dwelling unit is limited everywhere. Each limited row quotes its standard from s. 295-503-2.
- RT5 is in the code (both tables) but has no parcels in MPROP and is not in the PRD. Not drafted.

**Open for Tarik (Milestone 1)**

| Question | Detail |
| --- | --- |
| Check the sheets | Set `checked = yes` on each row of the three files in `data/review/` after comparing with the page. |
| Lot standards and housing types | Keep them district-wide as printed (Claude's recommendation), or say which housing types each applies to? |
| "none" and "not applicable" cells | Leave out (no rule), or record in some other way? |
| RM3 three-part rule | How should it be entered, if at all? |
| Other residential uses | Six rows not drafted: permanent supportive housing, transitional housing, live-work unit, mobile home, watchman/service quarters, family day care home. Add any? |
| Exact links for the two PDFs | For `data/raw/city/SOURCES.md` rows 4 and 5. |
| Branch protection | Require the `check` job on `main` in GitHub settings (manual step). |

**Not checked:** no drafted value has been compared with the PDF by a person. The page-position reading was compared only with the same PDF's text extraction, which would share any error in the PDF's text layer. Whether the PDFs are the current code (page footers are dated 4/22/2025, 7/15/2025 and, in Subchapter 2, 10/13/2026) is not verified.

**Rule path for five real lots** (read back from the vault through Relate; scenario `current`; MPROP downloaded 2026-12-08). Lots are the lowest tax key in each zone.

- **2515 W MICHIGAN ST** (tax key 0000005250, RT4), 10 rules. Uses (s. 295-503-1, p. 773): Accessory dwelling unit: limited; Attached single-family dwelling: limited; Multi-family dwelling: limited; Single-family dwelling: permitted; Two-family dwelling: permitted. Lot standards (s. 295-505-2, p. 784): min_lot_area_attached_sf 1800 sf; min_lot_area_detached_sf 2400 sf; min_lot_area_per_unit_sf 1200 sf; min_lot_width_attached_ft 18 ft; min_lot_width_detached_ft 24 ft.
- **3234 N CAMBRIDGE AV** (tax key 0000005406, RS6), 8 rules. Uses (s. 295-503-1, p. 773): Accessory dwelling unit: limited; Attached single-family dwelling: prohibited; Multi-family dwelling: prohibited; Single-family dwelling: permitted; Two-family dwelling: limited. Lot standards (s. 295-505-2, p. 784): min_lot_area_detached_sf 3600 sf; min_lot_area_per_unit_sf 3600 sf; min_lot_width_detached_ft 30 ft.
- **1225 E VIENNA AV** (tax key 0000005400, RM3), 9 rules. Uses (s. 295-503-1, p. 773): Accessory dwelling unit: limited; Attached single-family dwelling: permitted; Multi-family dwelling: permitted; Single-family dwelling: permitted; Two-family dwelling: permitted. Lot standards (s. 295-505-2, p. 786): min_lot_area_attached_sf 1800 sf; min_lot_area_detached_sf 3000 sf; min_lot_width_attached_ft 18 ft; min_lot_width_detached_ft 30 ft.
- **11719 W BROWN DEER RD** (tax key 0380073112, RS1), 7 rules. Uses (s. 295-503-1, p. 773): Accessory dwelling unit: limited; Attached single-family dwelling: prohibited; Multi-family dwelling: prohibited; Single-family dwelling: permitted; Two-family dwelling: limited. Lot standards (s. 295-505-2, p. 784): min_lot_area_detached_sf 20000 sf; min_lot_width_detached_ft 100 ft.
- **1620 N FARWELL AV** (tax key 0000005806, RO2), 10 rules. Uses (s. 295-503-1, p. 773): Accessory dwelling unit: limited; Attached single-family dwelling: permitted; Multi-family dwelling: permitted; Single-family dwelling: permitted; Two-family dwelling: permitted. Lot standards (s. 295-505-2, p. 786): min_lot_area_attached_sf 1800 sf; min_lot_area_detached_sf 2400 sf; min_lot_area_per_unit_sf 400 sf; min_lot_width_attached_ft 18 ft; min_lot_width_detached_ft 24 ft.

**Still not modeled or carried:** the limited-use conditions (s. 295-503-2) are quoted in the review sheet's notes but are not in the vault, so the graph says "limited" without saying how. RM3 has no lot-area-per-unit rule. The parcel hop of the rule-path query runs in Milestone 2. The five lots are the lowest tax keys in their zones, not lots Tarik knows; four of the five tax keys begin with six zeros, which may mark unusual records.

**Independent review (Dec 9).** A fresh reviewer re-read the PDF tables with its own scripts and compared them with the sheet: 95 use statuses, 77 lot standards, 18 blank boxes, all page numbers, 5 quoted limited-use standards and 5 definitions. **0 mismatches.** It could not confirm the use table's column order from an image of the sideways headings, only from the text order. No critical findings; four tooling gaps fixed with tests that failed first:

| Finding | Fix |
| --- | --- |
| The note checker never ran on the real vault in tests | Test added |
| A name containing `/` crashed the build after old notes were deleted | Refused before anything is written |
| A wrong folder name emptied the vault without an error | Refused; vault kept |
| A value blanked by accident would vanish unnoticed | The 18 known blank boxes are pinned in a test |

**Carried to Milestone 2's brainstorm (from the review)**

- Limited-use rules should also cite s. 295-503-2 and carry their condition in the note; today the graph says "limited" and nothing more.
- A failed limited-use standard means a special use permit is needed "unless otherwise prohibited" (s. 295-503-1-b, p. 772); RT4 attached single-family has no "prohibited" sentence.
- Lot area per unit is prorated when supportive or transitional housing is mixed in (footnote `**`, s. 295-505-2-n), and there is a conversion exception on PDF p. 21. Neither is modeled or mentioned.
- "none", "not applicable" and RM3's three-part rule are absent from the graph, the same as "no data".
- Blueprint queries 1 and 3 still require a housing-type link and would drop all 77 lot standards.

**Needs Tarik's own eyes**

- The summary for s. 295-503-2 in `sections.csv` is wrong in part: it says the section states for each use what happens when a standard is not met, and it does not for every use. Proposed: "Standards a use marked limited must meet in a residential district. Some standards state that the use is prohibited when the standard is not met."
- The accessory dwelling unit definition was shown to Tarik cut short, and has a copy artifact ("newly- constructed" for "newly-constructed"). The reviewer asks that Tarik read the full row and the three summaries and set those eight marks himself.

## Milestone 2: parcel build (built and reviewed Dec 9)

Plan: `docs/plans/02-parcel-build.md`. Written and run on Tarik's Dec 9 go-ahead ("I just want to proceed"); he has not read the plan.

All parcel counts below are from MPROP downloaded 2026-12-08 and parcel outlines downloaded 2026-12-09.

| What | Result |
| --- | --- |
| `make build` (vault, parcels, law export, import, points, indexes) | works; store step 5.3 s, of which import 0.7 s |
| Store size | 9.8 MB, committed |
| Parcels | 138,013, each with exactly one zone |
| Law in the store | 19 districts, 5 uses, 3 sections, 1 scenario, 172 rules |
| Vacant (land use 8880 or 8885) | 4,599 |
| City-owned (municipal exemption codes, decision 006) | 3,796; vacant and city-owned 2,718 |
| Condo units (decision 008) | 3,905 |
| No lot area | 8,830: 3,905 condo units, 252 blank, 4,614 zero, 1 under 1 sq ft, 58 impossible (more than 10 times the mapped outline) |
| No map location | 0 |
| Limited rules | 33; all cite 295-503-2; 14 carry the quoted condition, 19 (accessory dwelling units) carry the reference only |
| Reverse search: vacant city-owned lots where a two-family dwelling is permitted | 2,435 in the graph, same number counted separately in pandas |
| Map points | all 138,013 placed inside their own outline, converted with the US national grid (stated accuracy about 2 m) |
| Largest lot area kept | 1,568,765 sq ft (36 acres) |
| Tests | 86 pass locally (85 on GitHub, where the recount from the city file is skipped because that file is not in git) |

Query timings on the real store: rule path for one lot 0.1 s; reverse search 0.02 s; scenario comparison 1.8 s; 400 m radius under 1 s (test).

**Found while building**

- Condo units' "lot area" is not square feet (four in five hold exactly 1). A test caught 635 lots rounded to 0. What the number means is undocumented. See decision 008.
- Relate recognises a store by small marker files (`.relate.lock` in the store and in `wal/`). Deleting them makes the store unreadable. They are committed.
- A Python embedding read back from Relate is a `Vector` object; its numbers are in `.values`.

**Not checked / not modeled**

- Query 3 (scenario comparison) has only been run comparing `current` with itself; there is no second scenario yet.
- The city-owned flag has not been spot-checked against the city's property pages (decision 006 says how).
- Nobody has looked at the lot points on a map. The 2 m accuracy is the grid's published figure, not something measured here.
- Lot standards footnotes, "none" / "not applicable" cells, the RM3 three-part rule and the special-use fallback are still absent.
- Most store tests compare the store with the build's own report, so they prove the import lost nothing, not that the build's filters are right. One test recounts parcels, vacant, city-owned and condo straight from the city file with separate logic; it runs only where that file exists (not on GitHub).
- `for_sale`, transit, neighborhoods, overlays and adjacency are later milestones.

**Open for Tarik**

- Read decisions 006, 007 and 008 and say if any should change.
- Adoption date of the 27th Street amendment (2017 or 2018).
- GitHub branch protection on `main`.

**Independent review (Dec 9, a fresh reviewer who did not see the build)**

No critical findings. The reviewer recounted every headline number from the raw city file and all matched; confirmed the store equals the build files field for field; confirmed no owner data in the store; confirmed the municipal code list equals the documentation's group exactly. Six important findings, all fixed with a test that failed first:

| Finding | Fix |
| --- | --- |
| 58 lots had impossible areas (one at 13 billion sq ft, larger than the city); 17 were vacant and city-owned | Lot area more than 10 times the mapped outline is stored as missing |
| Map points were about 8 m off (measured), a lot's width, because the accurate conversion grid was not loaded | The build fetches the US national grid and stops if any lot cannot be converted. PROJ's first choice was a Canadian grid that ends partway across the city; the US one is named explicitly |
| Replacing the store was not safe against a failure midway | Old store is moved aside, new one moved in, old one deleted last; the report is computed before the swap. This fix proved itself during the work: a failed build left the old store intact |
| Tests compared the store with the build's own numbers | Added a recount from the city file, an index check, an owner check on every node, and a ceiling on lot area |
| "A share of the building" was stated as fact | Reworded everywhere to "not square feet; meaning unknown" |
| The MPROP date was a fixed line in the code | The build refuses a property file whose fingerprint differs until the date is updated; parcel outline source recorded in `SOURCES.md` |

**Deferred (minor, for Tarik to weigh)**

- Lot areas are rounded to whole square feet; in 13 parcel-and-rule pairs rounding decides a minimum-lot-area comparison (for example 4,799.88 against 4,800).
- 11 non-condo parcels hold 1 to 79 sq ft (parking and similar land uses); kept as given.
- Exemption codes 575 (15 parcels), 560 (1) and 999 (6) are not in the city's documentation; treated as not municipal.
- The documentation's two land-use tables disagree about code 8885; the build follows page 40 (vacant lot with improvements).
- 373 vacant-coded parcels list existing units; 252 parcels have land use "0".
- Build libraries (geopandas, pyproj, fastembed) are not pinned; the build needs the internet for the conversion grid and the embedding model.
- A rebuild does not check whether the app has the store open.
- The 10-times-outline threshold is Claude's choice: the reviewer found recorded and mapped areas agree within 10% for 126,346 of 129,241 parcels, and 56 of the 58 dropped are more than 100 times their outline.

## Added after Milestone 2: permits and lots for sale (Dec 9)

**Building permits (decision 009, Tarik's call).** `make build` now also reads the city's permit file (downloaded 2026-12-09; newest permit dated 2026-06-15).

| What | Count |
| --- | --- |
| Rows in the file / distinct permit numbers | 16,685 / 16,384 |
| Linked to one residential lot (in the store) | 8,487, on 7,176 lots |
| Not linked: no residential lot at that address | 7,749 |
| Not linked: address shared by several lots | 148 |
| Linked permits that are new construction | 2,102 (most are garages and sheds) |
| Of those, new one-family dwellings / two-family dwellings | 454 on 451 lots / 64 on 62 lots |
| Linked permits marked "Added or Gained" for dwelling units | 529 |

The store test recounts the linked permit numbers from the city file with separate logic and gets the same set. Not checked: whether a linked address is the right lot on the ground (decision 009 says how); the independent reviewer has not seen this addition.

**A statistic from the same file, for the write-up (not in the store).** 71 distinct commercial new-construction permits carry a housing label in the free-text use column ("Multi-Family" and similar). Matching their addresses against every parcel in the city: 42 match, of which 37 are outside the residential zones (19 PD, 8 IM, 5 LB, 5 C9) and 5 are inside; 29 did not match by address. The 71 comes from searching that column for words like "multi" and "dwell", so it can miss some and include a few repairs.

**City lots for sale.** The Home Building Sites page (read 2026-12-09) lists 95 addresses; 94 match a parcel, 92 of those carry the city-owned flag. Recorded as a source; not yet in the store (planned for Milestone 3 as `for_sale`).

## Milestone 3: map and rule path (built and reviewed Dec 9)

Plan: `docs/plans/03-map-and-rule-path.md`. Built straight through on Tarik's "go". Screen follows `docs/mockups/Main.dc.html`.

**What exists.** Open the app, see all 138,013 covered lots as dots on a keyless street map (OpenFreeMap), colored by the most housing the zone permits outright. Click a dot, or type an address or tax key, and the panel shows: the lot (area, flags, units MPROP lists), its district, each housing type with its status and any quoted condition, the five lot standards, the sections cited with page numbers, permits matched to the address, and a small drawing of the graph behind the answer. The footer on the screen carries the scenario, the MPROP download date and "An explainer, not an official zoning determination."

**Measured (Dec 9, built app, `next start`, this laptop under heavy load: load average 13 to 20, 16.6 GB swap in use).**

| What | Result | Target | How measured |
| --- | --- | --- | --- |
| Rule path for a lot, server | 7 to 13 ms | under 1 s | `curl` to `/api/lot`, several lots |
| Click or search to answer, in the browser | 19, 23, 31, 106, 184 ms | under 1 s | timer in the page around the request, five separate selections |
| All lot positions, first request after a server start | 0.23 s | | `curl`; the server reads them itself at start-up |
| Same, before the start-up read was added | 2.3 to 4.4 s | | three cold starts |
| Dots drawable on the map after page start | 2.4, 2.6, 3.8 s; one later load 6.9 s | under 3 s | timer in the page, separate loads |
| Download size of all lot positions | 1.1 MB compressed | | `curl --compressed` |
| Server memory with the store open | 426 MB | | `ps` after the first requests |
| Address search | 36 ms | | `curl` |

**The map-load target is not shown to be met.** Two of three loads were under 3 s and one later load took 6.9 s, all on an overloaded machine. It has not been measured on a quiet one.

**Tests.** `npm test` in `app/`: 15 pass. They run the app's own queries against the committed store and compare the rule path for the five known lots with the checked sheet (status, value, page, sections, quoted condition), check that every rule row carries a section, that a bad tax key or scenario gives "not found", that a search containing Cypher changes nothing, that a condo lot and RS1 show no unit arithmetic, and that the store handle is reused until the store changes on disk. `pytest`: 102 pass. Lint clean, build passes. CI now runs the app's lint and tests as well as the build.

**Seen in a real browser (ego-browser, 1512 px wide):** map with all lots; search "2515 w mich" lists both lots at that address; picking one moves the map, labels the lot and fills the panel; clicking another dot selects it; a shared link (`/?lot=<tax key>`) opens the lot; the graph view opens; no bracketed placeholder and no "NaN", "undefined" or "null" on screen.

**Lots for sale (added in this milestone).** `scripts/build_for_sale.py` reads the saved Home Building Sites page (read Dec 9, 2026). Of 95 listed addresses, 93 are flagged on a lot (`for_sale`, `for_sale_pending`, `for_sale_listed`), 9 of them pending. Not flagged: 2724 North Buffum Street (two covered lots share that address) and 2477 North 35th Street (no covered lot has it). The earlier count of 94 "matches" included the shared address. The panel shows the city's wording, the read date and a link, and says the list changes.

**Rulings made while building (Claude's, each reversible).**

1. Map colors mean "most housing the zone permits outright", not units per lot (decision 010). Cost if wrong: the map differs from the requirement's wording.
2. Unit math is shown as labelled arithmetic, with a list of what is not modeled.
3. No verdict on whether a lot meets the minimum lot size; the standard and the lot area are shown side by side.
4. Navigation and buttons for screens not built yet (Find lots, What-if, Ask, Cookbook, "Try a what-if") are left out until their milestone.
5. Plain form controls; HeroUI not added yet.
6. No plain-language name for a district family ("two-family residential" in the mockup): that wording is not in a checked sheet, so the panel says "RT family of residential districts".
7. Lot width is "not held": the store has no width per lot (decision 004 covers the standard, not the lot).
8. The map prepares the dots at one level of detail (zoom 12) and reuses it when zoomed in; dot positions are within about 2 m.
9. A listing is attached to a lot only when its address belongs to exactly one covered lot, the same rule as permits.

**Not checked.**

- The 25-lot hand check in the requirements. Five known lots are tested against the sheet; the other twenty have not been read by a person.
- Map load on a quiet machine, on a phone, or in Safari or Firefox. One browser, one window size.
- A color-blind check of the three map colors (one hue, light to dark, so likely fine; not tested).
- Keyboard-only use of the map. Search and the panel work from the keyboard; the dots do not.
- The draft-edit path (decision 002's "under 3 seconds" check): there is no draft writer yet. The handle reopens when `store/manifest.json` changes, which a rebuild does; a draft write may not.
- Whether section links should go to a page for that section. They all go to the city's zoning code page.
- The 130 listing-sheet PDFs on the city page were not opened.

### Independent review of Milestone 3 (Dec 9)

A reviewer that had not seen the work read commits `fe3fe60..e7a6a80` against the plan, the requirements and the mockup. **No Critical findings.** It confirmed on its own: all 95 use rules and all 77 lot standards on screen match the checked sheet (0 mismatches); 138,013 lot positions with 0 misaligned; no owner name reachable; search text containing Cypher changes nothing; the store handle picks up a rebuilt store without a restart.

**Fixed, each with a test that failed first (app tests now 19, all pass; `pytest` 102 pass; lint, types and build clean):**

| Finding | What a person saw | Fix |
| --- | --- | --- |
| Page beside the wrong section | "s. 295-503-2, s. 295-503-1 · p. 773", though 295-503-2 starts on p. 777 | Line now reads "Printed p. 773 · cites s. 295-503-1, s. 295-503-2"; step 4 says where each section begins; sections in a fixed order |
| "Lot area not held in MPROP" was untrue for 58 lots | MPROP has a figure; the build set it aside as over 10 times the outline | The flag is kept in the store (`lot_area_unreliable`) and the panel says the figure was set aside and why |
| Map jumped back to the lot on every keystroke | Pan away, type, map snaps back | The selected lot is held steady between redraws. Seen in browser: marker stayed put while typing |
| An error stayed forever, over the previous lot's answer | Lot A's rules under lot B's address | A failed request clears the panel; the next success clears the error |
| Each rebuilt store left about 230 MB behind | Memory grew on every reopen | The old handle is closed after a 60-second grace period, retried if a question is still running on it |
| 4,214 lots share a map point with another lot; a click reached one | Condo units and split lots unreachable | The panel lists the other lots on the same point (first 50, with the total) and each can be opened |
| Standards with no checked value vanished | RS3 showed 2 of 5 standards and no word on the rest | Panel names them: "No checked value for RS3: ..." |
| Stale search results could be picked with Enter | Old list under new text | The list is emptied when the text changes; a failed search now shows the error |

The three screen fixes (map jump, error banner, stale list) have no automated test: the app has no browser test harness yet. They were checked by hand in ego-browser.

**Left for Tarik to rule on (reviewer's I7).** The arithmetic line can print a number above 1 in a zone whose only outright use is single-family, for example an 8,580 sf RS6 lot shows "8,580 sf ÷ 3,600 sf per unit = 2" while two-family is "limited". RM7 lots divide by 150 and show counts in the hundreds. It is labelled "arithmetic only" (decision 010), so no rule is broken, but it is the line most likely to be read as an allowance. The sheet's footnote on that row ("Accessory dwelling units shall not be included in lot area per dwelling unit calculations") is not shown. Options: keep as is; show the line only where multi-family is permitted outright; or remove it until the combining rule is defined.

**Deferred minors (not fixed).**

- Thirty lots have a recorded area under 500 sf; one shows "1 sf ÷ 150 sf per unit = 0". The build only catches areas that are too large.
- Two of the 93 for-sale lots are not flagged city-owned, though MPROP names the city as owner for 92 of 93. The flag comes from the exempt code (Milestone 2).
- Address search returns 8 results; a building with 272 units on one address needs the tax key or the same-point list.
- If the dates request fails, a lot can still be answered while the footer says "date loading".
- The overlay sentence is the same on every lot, since no overlay data is loaded.
- The search list has no Escape or arrow keys. Map dots are mouse-only.
- All lot positions are re-sent in full on each page load, with no cache header (5.8 MB before compression).
- The for-sale tests compare the store with its own report; only one test reads the raw page, and CI skips it because the page is not in git.
- No tests call the routes over HTTP, and 14 of 19 districts have no known lot in the fixtures (the reviewer checked all 19 against the sheet by hand: 0 mismatches).
- An unknown zone class would be drawn in the single-family grey. No district hits this today.

## Added Dec 9 evening: every zone's lots, assessed value, limited arithmetic line

**What changed.** `scripts/build_parcels.py` keeps every lot that has a zoning code instead of only the 19 residential zones, and carries five MPROP columns (documentation pages 6 and 7): the City Assessor's current land value, improvements value, total, exempt total, and the assessment year. `scripts/build_store.py` adds a zone record for each code that has no checked rules, marked `rules_loaded = false`, with no rules attached. The app draws those lots in tan with the legend "Zone rules not loaded"; the lot panel shows the lot's facts and says the rules for that zone are not loaded. The unit arithmetic line now appears only where multi-family is permitted outright (Tarik, Dec 9).

**Measured (`docs/store-report.json`, Dec 9).**

| What | Before | Now |
| --- | --- | --- |
| Lots in the store | 138,013 | 159,940 |
| Zone codes | 19 | 52 (19 with rules, 33 without) |
| Lots in zones without loaded rules | 0 | 21,927 |
| Lots with no zoning code, left out | | 10 |
| Permits matched to one lot | 8,487 | 12,900 |
| Permits whose address is shared by several lots | 148 | 933 |
| Permits with no matching lot | 7,749 | 2,551 |
| Vacant lots / city-owned / both | (residential only) | 6,222 / 5,076 / 3,426 |
| Vacant, city-owned lots where two-family is permitted | 2,435 | 2,435 (unchanged) |
| Lots on the city's for-sale list flagged | 93 | 93 |
| Store size | 9.9 MB | 14.0 MB |
| All lot positions, first request | 0.23 s, 1.1 MB | 0.26 s, 1.3 MB |
| Dots drawable in the browser | 2.4 to 6.9 s | 3.2 s (one load) |

**The counts for vacant, city-owned and permits now cover all lots, not only residential ones.** Anything quoting the old figures needs the word "residential" or the new number.

**Assessed value.** All 159,940 lots hold a value. 7,996 lots have a total of $0; 7,546 of those have an exempt value instead. 385 lots carry assessment year 2025 and are all $0; the rest are 2026. The panel shows a $0 total as MPROP gives it, without interpreting it. Owner names are still not loaded.

**Tests.** `pytest` 106 pass, including a recount of the assessed total straight from the city file. App tests 21 pass. Lint, types and build clean. Seen in a browser: an LB2 lot (6863 N 76TH ST) with its assessed value and the "rules not loaded" statement, tan dots, legend with 159,940 lots.

**Not checked.** What the $0 and 2025 rows mean (MPROP's documentation does not say). Whether "X" and other rare codes are real zones. Map load with 159,940 dots was measured once, on a busy machine. The selected-lot marker is blue even on a lot whose rules are not loaded.

## Graph screen (added Dec 9, night)

A second screen at `/graph`, modelled on the Relate Playground: what the graph holds, sample questions, a read-only query box, and the answer drawn as records and links or listed as a table.

| Check | Result |
| --- | --- |
| App tests (`npm test`) | 29 pass, 0 fail (8 new in `app/lib/cypher.test.ts`) |
| Lint, type check, build | clean |
| Write attempts refused before reaching the store | 11 forms tested (CREATE, SET, DELETE, MERGE, REMOVE, DROP, LOAD CSV, FOREACH, IN TRANSACTIONS, second statement, hidden behind a comment) |
| Write words inside quotes, comments, property names, labels | not mistaken for writes (5 forms) |
| Row limit | added when missing, lowered when above 200, kept when smaller |
| Runaway question (three-way parcel cross join) | stopped by the 5 second limit |
| Node count before and after a write attempt | unchanged |
| All 7 sample questions | run and return rows; graph samples return records and links |
| Browser (ego-browser, production build) | first load draws 15 records and 24 links in 6 to 14 ms; picking a record shows its fields; table sample shows 43 rows; write and typo show messages; link from the Lot screen's small graph opens the same walk for that lot |

How the guard works, in order: the typed text has quotes, comments, property names and labels blanked; any write keyword left is refused; a `LIMIT 200` is added or lowered; Relate checks it with `EXPLAIN`; it runs on a separate connection with a 5 second limit. The store is also opened read-only, so the guard is the first of two locks.

Not checked: keyboard-only use of the drawing beyond Tab and Enter; a screen reader; phone widths; answers with more than 40 records of one kind (the drawing shows 40 and says how many more are in the table, by code only); questions that return very wide records. `EXPLAIN` accepts `CREATE` in Relate 1.6.0, so `EXPLAIN` alone is not a write check; the keyword guard and the read-only store are.

## Commercial zones loaded (Dec 10)

Tarik checked the 64-row commercial sheet against Subchapter 6 and confirmed it. Those rows are now notes, and the store is rebuilt.

| Measure | Before | After |
| --- | --- | --- |
| Zones with rules | 19 | 27 (adds NS1, NS2, LB1, LB2, LB3, RB1, RB2, CS) |
| Lots with rules behind them | 138,013 | 146,009 |
| Lots shown with zone code only | 21,927 | 13,931 |
| Rule notes | 172 | 232 |
| Section notes | 3 | 6 |
| Vacant city-owned lots where two-family is permitted outright | 2,435 | 2,885 |
| Store size | 14.0 MB | 14.0 MB |

| Check | Result |
| --- | --- |
| Python tests | 106 pass |
| App tests | 30 pass (1 new for commercial lots; written first, seen failing) |
| Lint, type check, build | clean |
| Browser, production build | LB2 lot (6863 N 76TH ST): rules, citations to pp. 812, 816, 824, heights and per-unit area shown. LB3 lot (2012 E NORTH AV): multi-family "limited" with the quoted street-level condition, no arithmetic line |

The reverse-search test failed during the rebuild because its independent count still read only the residential sheet. It now reads both sheets, and both counts agree at 2,885.

4 of the 64 checked rows hold "none" for minimum height and make no rule, as designed.

Not checked: the color for "None outright; conditions apply" against color-blind vision; the 52 LB3 dots by eye on the map; phone widths. The panel's closing note still says height is "not modeled" while height limits are now listed: true of the arithmetic, loose as wording. The three commercial section summaries were written by Claude after Tarik's check and state no zoning value; he has not read them. Subchapters 7, 8 and 9 are not drafted.

## Milestone 4: What-if, core (Dec 10)

Edit one line in a rule note, save, and the What-if screen shows which lots' unit arithmetic changes. Plan: `docs/plans/04-what-if.md`.

How it runs: `npm run whatif` (the watcher) and `npm run build && npm run start:whatif` (the app reading the working copy), both from `app/`.

| Check | Result |
| --- | --- |
| App tests | 36 pass (6 new in `app/lib/draft.test.ts`, written first and seen failing; all run on temporary copies) |
| Python tests, lint, type check, build | 106 pass; clean |
| Edit RM4 per-unit area 1,200 to 600 | 362 lots change; units by arithmetic 2,701 to 5,548; matches a count made separately from the lot rows |
| Current-law rules before and after a draft write | identical |
| Bad value saved ("zero", 0, negative, decimal) | refused with the file named; last accepted draft stays on screen |
| Change of status | listed as a changed rule; no unit claim |
| Reset draft | note restored byte for byte; `git status` clean for `vault/` and `store/` |
| Save to screen, real browser | 5.3 s, measured once (write pass 2.5 to 2.8 s, then up to 2 s until the page next asks) |

Rulings made against the plan:
- Draft is written to `store.draft/`, a copy, not to `store/` (decision 013). Cost if wrong: two start commands.
- No draft scenario in the committed store; the screen says "No draft is running" and shows the commands. Cost if wrong: the hosted copy cannot demo what-if.
- The watcher opens and closes the store on each save. Closing is what makes the app notice. Cost: about 1 s per save.
- Lots are grouped by zone, not neighborhood, and there is no policy panel: both blocked on files (see plan).

Not checked: two saves within 150 ms on a real editor; killing the watcher mid-write; a note added or deleted (not reported by design); what an editor's own temp files in `vault/Rule/` do; phone widths; a screen reader on the live region. The watcher prints a harmless Node warning about module type on start. An edited note left unsaved-back is a modified file in `vault/`: `make vault` or Reset puts it back, and nothing stops it being committed by hand.

## Find lots, reverse search (Dec 10, evening)

Pick a housing type, tick filters, see every lot whose zone permits that type outright. Screen at `/find`. PRD item F3.

| Check | Result |
| --- | --- |
| App tests | 39 pass (3 new, written first and seen failing) |
| Two-family, vacant, city-owned | 2,885 lots; equals the count the store build makes separately from the review sheets |
| Ten sampled lots | each one's own rule path shows the type permitted, vacant, city-owned, same zone and area |
| For-sale filter | equals a direct Cypher count |
| Minimum size | narrows the list; no lot with a set-aside area gets through |
| Unknown housing type | refused, not answered with zero |
| Real browser (development copy, port 3312) | default search 2,885; multi-family 526; multi-family over 10,000 sf 7 |

Found while checking: 2,475 of those 2,885 lots have no usable lot area in MPROP (across all vacant city-owned lots, 2,931 of 3,426 have none recorded). The screen now says how many, and that a minimum size leaves them out.

F3 parts not built, both blocked on data: distance to transit (no stops loaded) and a scenario switch (only current law is in the committed store). The screen says transit is not offered.

Not checked: the production build locally (not run, so as not to rebuild under a running what-if session; CI runs it); clicking through from a result to the Lot screen in the browser (my script's selector was ambiguous; the link is a plain `/?lot=` address the Lot screen already reads); the export file's contents; searches over 30,000 matches on the map (capped, with a note); phone widths; color-blind check of blue on grey. The list and the export hold the first 200 by address, not all matches.

## Ask in plain words, keyless layer (Dec 10, evening)

Type a question; the app turns it into a vector on this computer (bge-small-en-v1.5 through `@huggingface/transformers` 4.3.2, no key), Relate's vector index returns the three nearest code sections, and the same statement walks to the rules that cite each section for the lot's zone. Screen at `/ask`, linked from the Lot panel.

| Check | Result |
| --- | --- |
| App tests | 43 pass (4 new, written first and seen failing) |
| App vectors against the vectors the build stored | similarity above 0.98 for all 6 sections, so both sides use the same model |
| "How tall can a building be?" on an LB2 lot | s. 295-605-2 first (0.80), showing LB2 height 18 to 60 ft and 800 sf per unit |
| Empty question, bad tax key | refused with status 400 |
| Real browser (development copy) | three sections drawn with number, page, score and the lot's rules |

Known limits:
- Ranking is weak. Scores for four test questions all fell between 0.76 and 0.82, because only six short section summaries exist to match against. "Can I build a duplex?" ranks a design table first, not a use table. Searching the five housing-type vectors as well (index `use_embedding` exists) would likely fix that question; not built.
- The summaries matched are short descriptions written for the review sheets, not the code's text.
- The first question after a fresh clone downloads a 130 MB model from Hugging Face into `app/.cache/` (about 37 s here). CI downloads it on every run.
- No map on this screen (the mockup has one). No area plan note (F7): no plan data loaded.
- The agent panel (OpenUI plus a model with one read-only query tool) is not built: `app/.env.local` does not exist. Tarik adds the key.

Not checked: production build locally (CI runs it); a first question with no network; two first questions at once during the download; phone widths; screen reader.

## Milestone 6, part: Cookbook (Dec 10, evening)

Nine recipe files in `cookbook/`, a 248 KB sample store, a checker, and two screens (`/cookbook`, `/cookbook/<recipe>`). Plan: `docs/plans/05-cookbook.md`. PRD item F9.

| Check | Result |
| --- | --- |
| Sample store | 2,021 lots, 14 for sale, 121 permits, 232 rules; 5 Python tests pass, one proving its law graph equals the full store's |
| Recipes passing the checker (`npm run verify`) | 6 of 6 marked checked: 1, 2, 3, 4, 5, 6 |
| Recipes with no result, by design | 7 and 8 (waiting on data), 9 (planned) |
| Recipe 1's 13 rows against the checked RT4 sheet rows | all agree |
| Recipe 3 pasted into the `relate` command line | same ten rows |
| A tampered recorded cell | checker fails, naming recipe, row and column |
| A recipe containing a write | refused |
| Recipe 5's edit | applied to a temporary copy; the vault file is byte-identical afterwards |
| App tests | 48 pass (5 new) |
| Production build | passes; nine recipe pages pre-rendered |
| Real browser | index, level filter, search, an edit recipe, a waiting recipe |

Rulings (decision 014): sample is a latitude and longitude box, not a named neighborhood; recipe 4 measures to a point, not a bus stop.

Other rulings: recipes use literal values, not parameters, so each pastes into the command line as is. Recorded results are filled by `npm run verify -- --record`, an explicit command, and read before committing.

Known flaws: an unknown recipe address shows the not-found page with status 200. Recipe 6's score is rounded to two places; a different processor could round a borderline score differently and fail the check (not seen). Only recipe 3 was pasted into the command line by hand; the others were run through the Node client only.

Not checked: phone widths; screen reader; the Copy button's clipboard write (pressed in no test); whether the hosted copy will have `cookbook/` beside `app/` (the pages read `../cookbook`).

Blocked recipes need: transit stops (4, full version), the Housing Element plus published proposed values (7), lot adjacency from parcel outlines (8).

## Milestone 6, part: agent access, and Milestone 7, part: README and clean clone (Dec 10, evening)

| Check | Result |
| --- | --- |
| `relate serve --mcp stdio --database ./store --read-only` | two tools, `read_cypher` and `get_schema`; a `CREATE` is refused; store files byte-identical afterwards |
| F6 acceptance: a fresh Claude Code session, only those tools allowed, run in a fresh clone | answered the README's three questions with sections and pages; its numbers match direct queries (13 RT4 rules on pp. 773, 777, 784; 2,885 lots; 7 zones under 1,000 sf per unit) |
| Fresh clone, README commands (`npm ci`, `npm run build`, `npm start`) | builds; 7 screens and 7 data routes return 200 |
| First Ask question in a fresh clone | 37.8 s, the one-time model download; 1,691 bytes returned |

Fixed while testing: `.mcp.json` pointed at an uncommitted smoke-test store; it now points at `./store`. The README named a `requirements.txt` that did not exist; it now does, pinned to the installed versions.

Corrected: plans 04 and 05 and earlier status notes said the policy panel, proposed scenario and lot adjacency were blocked on files. The Housing Element, the proposed-changes packet, the Near West Side plan and the parcel outlines have been in `data/raw/city/` since Dec 9. What is missing is drafted review sheets for Tarik to check (`policies.csv`, `rules-proposed.csv`, `recommendations-near-west.csv` hold headers only) and the adjacency computation. Only transit stops and neighborhood boundaries are not on disk.

Not checked: `make build` from a fresh clone (needs the raw files); `pip install -r requirements.txt` in an empty environment; the README on a machine without Node 24; Cursor or Codex as the agent.

No license file is in the repository. Tarik decides which.

## Proposed scenario: sheet drafted, waiting on Tarik's check (Dec 10, night)

`data/review/rules-proposed.csv` now holds 39 draft rows read from the City's "Housing Zoning Code Tune-up, Information Packet - Nov. 2026", pp. 22-23. None is checked, so none is in the vault or the store.

- 11 rows: a new maximum number of housing units per building (RS1-RS6 = 1, RT1-RT3 = 2, RT4 = 4, RT5 = 8), from the table on p. 22.
- 28 rows: the "lot area per dwelling unit, minimum" rule deleted in 20 residential and 8 commercial zones, from p. 23. Value blank; `status` reads `deleted`, a drafting convention.

Two things for Tarik to rule on against the PDF:
1. RT1. The p. 22 table says RT1-RT3 = 2 units; the p. 23 text lists "RT2-RT3 at 2 units" and does not name RT1.
2. LB2. The packet's worked example on p. 19 says LB2 requires 1,200 sq. ft. per unit. The checked sheet and the store say 800 (s. 295-605-2, printed p. 824). One of the two is wrong, or the packet's example is loose.

Not built: loading a second scenario. The vault builder handles one scenario per run and the what-if comparison assumes the per-unit rule exists on both sides; a deleted rule and a unit cap need a ruling on how "units" is computed. The packet describes the rest of its changes (new home types, heights by story, setbacks) in prose without a value per zone, so no rows were drafted for them.

## Milestone 7, part: demo video (Dec 10, night)

Plan `docs/plans/06-demo-video.md`. Decisions 015 (AI voice) and 016 (agent run shown as text). Film detail in `video/SPEC.md`, review in `video/REVIEW.md`.

| Check | Result |
| --- | --- |
| Delivery file | `video/renders/by-right-demo.mp4`, not committed. 111.8 s, 1920x1080, 30 fps, H.264 and AAC, 19.4 MB |
| Loudness | -16.0 LUFS integrated, measured on the delivery file |
| `hyperframes check` | 0 errors. Kept warnings are listed in `video/REVIEW.md` |
| `python3 voice/narrate.py --check` | "276 words, film 111.8s: ok" |
| Words spoken | Transcribed on this computer (whisper.cpp, base.en) and compared with the script. Numbers right. "2,885" read correctly in 12 of 13 passes |
| Frames | 43 from the composition, 12 from the delivery file, looked at |

**Narration.** Seven recordings from Google's Gemini 3.8 Flash TTS, stock voice "Sulafat". AI-generated speech, disclosed in the README and the Devpost draft. The key is read only by `video/voice/narrate.py` from the git-ignored `.env.local`. What the calls cost was not checked.

**Recorded agent run.** One run on Dec 10 with the command `cookbook/agent-eval/run.py` uses: Claude Sonnet 5.5, two read-only tools served by `relate serve --mcp stdio --database ./store --read-only`, 4 tool calls (`get_schema` once, `read_cypher` three times), 7.5 s. Question: is a two-family home allowed on tax key 3480615000, and which section says so. Answer: "Yes, a two-family dwelling is permitted (RT4), under s. 295-503-1." Record at `video/capture/agent-run.json`. The same question without the graph produced no answer line, so that run is not quoted anywhere.

**Numbers reconciled between the video and the Devpost draft.**
- For-sale lots where a two-family home is permitted: 90 of 93 with no other filter. With Vacant and City-owned also ticked, as in the recording: 84. Both are stated in the draft now.
- What-if timing: the draft watcher logged "Draft updated from 232 rule notes in 4046 ms". In the recording the page showed the change 9.4 s after the save, because the page checks for a new draft on a timer. The video and the draft say "about four seconds" for the rebuild; the earlier "about five seconds later" wording is gone.
- Store size: 14.04 million bytes, shown as 14 MB.

**LB2, from the proposed-scenario note above: resolved.** The ordinance table on printed p. 824 (footer dated 7/15/2025) reads, across the commercial zones, 2,400, 1,200, 1,200, 800, 300, 1,200, 800, 1,200, and LB2 is the fourth column. The checked sheet's 800 matches the code; the packet's 1,200 example does not. That row was read by a script, not by eye: p. 16 of `data/raw/city/zoning-ch295-sub6.pdf` settles it at a glance. RT1 still needs Tarik's ruling, and only if the proposed scenario is built.

**After recording.** `vault/Rule/RM4-min-lot-area-per-unit-sf.md` reads `value: 1200`. `git status` shows no change under `vault/` or `store/`. The two app servers and the draft watcher started for the recording are stopped.

### Not checked

- How the narration sounds. Nobody has listened to it.
- Playback after upload, and on a phone.
- Whether 2120 N 40th St is still on the City's for-sale list today. The app's own panel says the list was read Dec 9.
- An earlier note about a row limit seen through the MCP server was meant for this file. Its details were not carried forward, so it is not written here.

## Milestone 7, part: live copy (Dec 10, 2026)

Live at https://byright.moodyco.dev. One container on the Hetzner server, behind the proxy already there, HTTPS certificate from Let's Encrypt valid to Mar 11, 2027. Recipe: `Dockerfile` at the repository root. Decision 017.

Checked against the public address after start:

- Lot, Find lots, What-if, Ask, Graph, Cookbook and one recipe page each returned 200 in 0.5 to 0.7 s.
- `/api/lot?taxkey=3480615000` returned 2120 N 40TH ST, RT4, with its rules. Address search found the same lot.
- Graph query `MATCH (p:Parcel) RETURN count(p)` returned 159,940 in 47 ms, with `LIMIT 200` added. A `CREATE` was refused.
- `POST /api/draft/reset` returned 403. `/api/diff` reports no draft and `canReset: false`.
- Ask answered with sections 295-505-2 and 295-503-1; the search model downloaded on the first question, and the second question took 0.4 s.
- Memory: 769 MB at start, 948 MB after the search model loaded, under the 2 GB cap.

Not checked: behaviour under many visitors at once, the site on a phone, whether the server's other sites slowed during the build, and whether the container survives a server reboot (restart policy is set, not tested). One log line, "Server Reference ID did not match", appeared once and looks like a stray automated request; not investigated.

To update: `git archive HEAD | ssh hetzner 'rm -rf /opt/byright && mkdir /opt/byright && tar -x -C /opt/byright'`, then on the server `docker build -t byright:latest /opt/byright`, `docker rm -f byright`, and the `docker run` line from decision 017's commit message. To take it down: `ssh hetzner 'docker rm -f byright'`.

### Saved what-if example on the live copy (Dec 10, 2026, later)

The live What-if screen first showed "No draft is running". It now reads `store.example/`: a copy of `store/` plus a draft scenario, built by `draftPass` from a scratch copy of the vault with one value changed (RM4 minimum lot area per unit, 1,200 to 600). The committed vault still says 1,200 and `store/` is unchanged (`git status` clean on both after the build).

Checked on the public address after the swap: `/api/diff` reports one changed rule, 362 lots, units 2,701 to 5,548, `canReset: false`; the screen shows "One edit, 362 lots change" and the saved-example note; reset returns 403; a `SET` on the Graph screen is refused; the lot lookup still answers under current law; all six screens return 200; memory 914 MB of 2 GB. App tests: 48 of 48 pass. Draft build took 13.3 s on the laptop.

Start script on the server: `/opt/byright-run.sh` (`sh /opt/byright-run.sh prev` rolls back to the image without the example).

Not checked: the map's marked lots by eye (the count comes from the data endpoint and the screen text), and the Export button.

### Four saved what-if examples with a picker (Dec 10, 2026, late)

Tarik chose "more saved examples" over a free-entry control. `npm run examples` (`app/scripts/build-examples.ts`) rebuilds `store.example/` from temporary copies of the vault, one edit per example, through `draftPass` under its own scenario name. Still 14 MB: the examples share one folder.

| Example | Edit | Lots in zone | Lots whose count changes | Units, before to after |
|---|---|---|---|---|
| draft | RM4 per-unit area 1,200 to 600 | 608 | 362 | 2,701 to 5,548 |
| example-rm1 | RM1 per-unit area 2,400 to 1,200 (RM2's figure) | 4,628 | 2,716 | 16,235 to 33,468 |
| example-lb2 | LB2 per-unit area 800 to 300 (LB3's figure) | 6,129 | 5,140 | 52,088 to 143,280 |
| example-rt4 | RT4 multi-family, limited to permitted | 32,414 | not compared | not compared |

Test written first and seen failing (missing export), then passing: a saved example sits beside the draft, is listed with its label, and leaves the draft and current law alone. App tests 49 of 49.

Checked on the public address: each example returns the numbers above; an unknown or hostile scenario name falls back to the draft; reset 403; `DETACH DELETE` refused; all screens 200; memory 930 MB of 2 GB. A scripted Chrome session clicked examples 2 and 4: the headline read "One edit, 2,716 lots change" with orange lots on the map, then "One edit, to what is permitted" with the footer naming `example-rt4`. That check found the radio button lagging behind the click; fixed and redeployed.

Not checked: examples 3 and 4 on the map by eye, the Export button, a phone. The unit totals are lot area divided by the per-unit figure and nothing else; the screen says so.

## Submitted (Dec 10, 2026)

Tarik submitted the entry on Devpost on the evening of Dec 10, 2026, ahead of the Dec 11 deadline. Live copy: https://byright.moodyco.dev. Video: https://youtu.be/nF4Du5yq-lc. The live copy has to stay up through judging.
