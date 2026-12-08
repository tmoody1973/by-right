# Milestone 0: Environment and Smoke Tests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove or disprove, with measured numbers, each risky assumption in the By Right design before any real building starts, and end at a go-or-change-design checkpoint with Tarik.

**Architecture:** Each smoke test is one small script or command that asserts a result and prints numbers. All fake data and scratch stores live under `data/raw/smoke/` (git-ignored), so nothing fake ever reaches `vault/` or `store/`. Results go to `docs/STATUS.md`; design consequences go to `docs/decisions/`.

**Tech Stack:** Relate 1.6.0 (CLI at `~/.local/bin/relate`, `@relate/relate` 1.6.0, `relate-db` 1.6.0), Node v26.12.1, Python 3.11.13 in `.venv`, Next.js (App Router, TypeScript), fastembed with bge-small-en-v1.5.

**Spec:** `docs/BLUEPRINT.md` ("Smoke tests first" list and "Not verified yet"), `docs/HANDOFF.md` (Milestone 0 done-when), `docs/PRD.md` ("To confirm on Tuesday", open questions).

## What each test decides (plain English)

| # | Test | The question it answers | If it fails |
| --- | --- | --- | --- |
| 1 | CLI | Does the installed Relate answer a query? | Stop; nothing else can run |
| 2 | Vault | Does a folder of markdown notes become labels and relationships, and which link format does that? | Fallback in blueprint: law lives in `store/` only, markdown generated as a read-only view |
| 3 | Load | How long, how big on disk and how much memory for 150,000 parcels? | Commit a subset store; resize the hosted demo |
| 4 | Node beside a writer | Can the app read while another process writes, and how does the app see a new write? | Draft edits need a different path (one process, or reopen per request) |
| 5 | Vector | Does a 384-number search followed by a graph hop run in one statement? | Use `db.index.vector.queryNodes`, or full-text |
| 6 | MCP | Can an agent ask the store a question, read-only? | Document the limitation; F6 design changes |
| 7 | MPROP | What are the real column names, and how many residential parcels are there? | Ask Tarik to place the file by hand |
| 8 | Spatial | Can Relate compute meters between two points? | Compute transit distance in the Python build |

## Global Constraints

- Never invent, estimate or fill in a zoning value, policy wording or page number. Every note and row created in this milestone is fake test data, named `TEST…`, and lives only under `data/raw/smoke/`.
- Nothing is written to `vault/` or `store/` in this milestone. `vault/` stays empty until Milestone 1's checked rows exist.
- No `--insecure` downloads, no disabling of checks, no force pushes. If a download is blocked, stop and ask Tarik to place the file in `data/raw/city/`.
- `relatedb.ai` is unreachable from this machine's shell and from ego-browser. Relate lookups use, in order: the installed skill (`~/.claude/skills/relate`) and `relate agent-context`; Context7 `/relatedb/relate`; the GitHub sources `relatedb/relate` (`docs/`) and `relatedb/relate-web` (`src/content/docs/`, `public/skills/`).
- `@relate/relate` is server-only: Node runtime route handlers, `queryAsync()`, never in a client component or Edge route.
- `relate serve` binds to localhost only; this milestone uses stdio only, which opens no port.
- Owner names from MPROP are never printed into `docs/STATUS.md`, commits or chat. Column names and counts only.
- Any Python that reads a downloaded file runs with `-I` (isolated mode) and from outside the download folder.
- Docs first: before running `create-next-app` or writing `next.config`, look up the current Next.js docs through Context7 and note the library ID and version checked.
- A Relate call that fails twice triggers `superpowers:systematic-debugging` before a third attempt. A confusing Relate failure gets a drafted `relate agent-feedback` shown to Tarik, never sent unasked.
- Commit after each task. Commit messages use `type: description`.

## Review Focus

Conditions the spec implies that a plain run of the eight tests would not hit. Each has its check inside the task named.

1. A store file over 100 MB cannot be committed to GitHub. Task 4 lists the largest file in the scratch store.
2. Note names with spaces or capitals (`Multi-family`, `Housing Element`) must resolve as link targets. Task 3 includes one such note.
3. `next dev` can work while `next build` fails on a native package. Task 5 runs both.
4. MPROP zoning values may carry blanks, padding or codes outside the PRD's list. Task 8 reports every distinct raw value and the blank count before counting anything.
5. A query vector of the wrong length must fail loudly, not return wrong neighbours. Task 6 sends a 383-number vector and expects an error.

## File Structure

| Path | Responsibility |
| --- | --- |
| `.gitignore` | Adds `.relate.lock`, `.relate.writer`, `.claude/settings.local.json`, `.remember/` |
| `scripts/smoke/gen_parcels.py` | Writes the three fake CSVs for the load test |
| `scripts/smoke/hold_writer.py` | Holds the scratch store open for writing and commits a heartbeat |
| `scripts/smoke/vector.py` | Embeds ten test sentences, writes the sections CSV |
| `scripts/smoke/mprop_columns.py` | Prints MPROP header facts and residential counts |
| `app/app/api/smoke/route.ts` | Temporary route: read-only open from Next.js; removed in Task 10 |
| `.mcp.json` | Project MCP server entry for Claude Code |
| `docs/STATUS.md` | Pass or fail and measured numbers for every test |
| `docs/decisions/001-…`, `002-…` | Decisions the tests force |
| `docs/LEARNING-LOG.md` | Dated expected / happened / now-believe entries |

Scratch paths (never committed): `data/raw/smoke/vault/`, `data/raw/smoke/vault-writable/`, `data/raw/smoke/csv/`, `data/raw/smoke/store/`, `data/raw/smoke/vecstore/`.

---

### Task 1: Repository, environment and task skills

**Files:**
- Modify: `.gitignore`
- Create: `docs/STATUS.md`, `.venv/` (ignored), `app/` (Next.js project)
- Create outside the project: `~/.claude/skills/relate-schema-design/`, `~/.claude/skills/relate-graphrag/`, `~/.claude/skills/relate-query-tuning/`

**Interfaces:**
- Produces: `.venv/bin/python` (3.11), `app/` with `@relate/relate` and `maplibre-gl` installed, a git repo on branch `main` with remote `origin`, `docs/STATUS.md` with an "Environment" section.

- [ ] **Step 1: Initialize git and extend `.gitignore`**

Append these four lines to `.gitignore`, then `git init -b main`:

```
.relate.lock
.relate.writer
.claude/settings.local.json
.remember/
```

Run: `git status --short | head -30`
Expected: no path under `data/raw/`, `.remember/` or `.claude/settings.local.json` is listed.

- [ ] **Step 2: Secret scan, then first commit**

Run: `grep -rnEi '(api[_-]?key|secret|token|password)\s*[:=]' --exclude-dir=.git --exclude-dir=node_modules . | head`
Expected: no real credential (matches inside the three planning docs that only mention the words are fine; read each hit).

```bash
git add -A && git commit -m "chore: import By Right handoff package"
```

- [ ] **Step 3: Create the public GitHub repository (approved by Tarik on Dec 8)**

Run `gh auth status` and confirm the active account is `tmoody1973`; run `gh repo view tmoody1973/by-right` and confirm it does not exist.

```bash
gh repo create by-right --public --source . --remote origin --push \
  --description "Milwaukee residential zoning law as an editable graph, built on Relate. An explainer, not an official zoning determination."
gh repo edit tmoody1973/by-right --add-topic relate --add-topic relate-neo4j-hackathon
git remote -v
```

Expected: `origin` points at `github.com/tmoody1973/by-right`; `gh repo view --json visibility,repositoryTopics` shows `PUBLIC` and both topics.

- [ ] **Step 4: Python environment**

```bash
python3.11 -m venv .venv
.venv/bin/pip install relate-db pandas geopandas pyproj fastembed pdfplumber
.venv/bin/python -c "import relate, pandas, geopandas, pyproj, fastembed; print(relate.__version__)"
```

Expected: prints `1.6.0`. If `relate` has no `__version__`, print `importlib.metadata.version("relate-db")` instead.

- [ ] **Step 5: Next.js app**

Look up through Context7 (Next.js, latest): the non-interactive flags of `create-next-app` and the config key that keeps a native package out of the bundle (`serverExternalPackages` at the time of the blueprint). Then run the handoff command with those non-interactive flags, no `src/` directory:

```bash
npx create-next-app@latest app --typescript --app --tailwind
cd app && npm install @relate/relate maplibre-gl && cd ..
node -e "const {Database}=require('./app/node_modules/@relate/relate'); const c=Database.open(':memory:').connect(); console.log(c.query('RETURN 1 AS ok').rows)"
```

Expected: prints `[ { ok: 1 } ]`. This is the first proof the native library loads on Node 26.

- [ ] **Step 6: Install the three Relate task skills from GitHub**

For each of `relate-schema-design`, `relate-graphrag`, `relate-query-tuning`, download every file under `public/skills/<name>/` in `relatedb/relate-web` with `gh api … -H 'Accept: application/vnd.github.raw'` into `~/.claude/skills/<name>/`, keeping the `references/` subfolder. Read each `SKILL.md` in full before use.

Run: `ls ~/.claude/skills | grep '^relate'`
Expected: four entries. Record the `relate-web` commit SHA in `docs/STATUS.md`.

- [ ] **Step 7: Read the two "read once" pages**

Download and read in full `src/content/docs/reference/cypher/differences-from-neo4j.mdx` and `src/content/docs/reference/limitations.mdx` from `relatedb/relate-web`. Write the five differences most likely to affect the blueprint's four queries into `docs/STATUS.md` under "Relate differences that matter here".

- [ ] **Step 8: Start `docs/STATUS.md` and commit**

`docs/STATUS.md` gets: an "Environment" table (tool, version, where it came from), a "Smoke tests" table with columns `# | Test | Result | Measured | Notes` and eight empty rows, and an "Open questions" list copied from the PRD with today's state of each.

```bash
git add -A && git commit -m "chore: set up python env, next app and status file" && git push
```

---

### Task 2: Smoke 1, the CLI answers

**Files:** Modify: `docs/STATUS.md`

- [ ] **Step 1: Run the check**

Run: `relate --mode table "RETURN 1 AS ok"` and `relate skill check`
Expected: a table with one row, `ok` = `1`; skill reported in sync.

- [ ] **Step 2: Record row 1 in `docs/STATUS.md`** with the exact output, and commit `test: smoke 1 cli`.

---

### Task 3: Smoke 2, the markdown vault

**Files:**
- Create (scratch, ignored): `data/raw/smoke/vault/{District/TESTD.md, Use/Test Use.md, Scenario/current.md, Section/000-000-0.md, Rule/TEST-rule-single.md, Rule/TEST-rule-list.md}`
- Modify: `docs/STATUS.md`

**Interfaces:**
- Produces: the answer to "which frontmatter form makes a relationship", used by Task 10's decision 001 and by Milestone 1's note generator.

- [ ] **Step 1: Write six fake notes**

`District/TESTD.md`, `Use/Test Use.md` (the space is deliberate), `Scenario/current.md`, `Section/000-000-0.md`: frontmatter `test: true` and a one-line body.

`Rule/TEST-rule-single.md`, exactly the shape of `docs/templates/rule-note.example.md`:

```markdown
---
test: true
kind: dimension
metric: test_metric
value: 1234
unit: sf
FOR_DISTRICT: "[[District/TESTD]]"
FOR_USE: "[[Use/Test Use]]"
IN_SCENARIO: "[[Scenario/current]]"
CITES: "[[Section/000-000-0]]"
---
Fake rule for the vault smoke test. Not a zoning value.
```

`Rule/TEST-rule-list.md`: the same, with each of the four link keys written as a one-item list:

```yaml
FOR_DISTRICT:
  - "[[District/TESTD]]"
```

Then: `cp -R data/raw/smoke/vault data/raw/smoke/vault-pristine`

- [ ] **Step 2: State the expectation before running (the failing-test step)**

Write into `docs/STATUS.md`: "Expected: six nodes under five labels; `TEST-rule-list` has four relationships; `TEST-rule-single` has zero relationships and four text properties (per the vault guide)."

- [ ] **Step 3: Read-only open, labels**

Run:
```bash
relate -d data/raw/smoke/vault --read-only --mode envelope \
  "MATCH (n) UNWIND labels(n) AS l RETURN l, count(*) AS c ORDER BY l LIMIT 20"
```
Expected: `District 1, Rule 2, Scenario 1, Section 1, Use 1`.

- [ ] **Step 4: Relationships and property types**

Run:
```bash
relate -d data/raw/smoke/vault --read-only --mode envelope \
  "MATCH (r:Rule) OPTIONAL MATCH (r)-[x]->(t) RETURN r, type(x) AS rel, labels(t) AS target ORDER BY rel LIMIT 20"
relate -d data/raw/smoke/vault --read-only --mode envelope \
  "MATCH (r:Rule) RETURN keys(r) AS keys, r.value AS value, valueType(r.value) AS t LIMIT 5"
```
Record: which rule has relationships; the name of the property that holds the note's filename; whether `value` arrives as an integer; whether `Use/Test Use` resolved to the existing note or created a stub.

- [ ] **Step 5: Confirm the read-only open changed nothing**

Run: `diff -r data/raw/smoke/vault-pristine data/raw/smoke/vault && ls -a data/raw/smoke/vault`
Expected: no differences, no `.relate/` folder, no lock files.

- [ ] **Step 6: Measure what a writable open rewrites**

```bash
cp -R data/raw/smoke/vault-pristine data/raw/smoke/vault-writable
relate -d data/raw/smoke/vault-writable --snapshot-format markdown "RETURN 1 AS ok"
diff -r data/raw/smoke/vault-pristine data/raw/smoke/vault-writable
```
Record the full diff: new files, and every changed line in the notes. This is the evidence for the "commit `vault/` before Relate first opens it" rule.

- [ ] **Step 7: Read the vault from Python**

Run `.venv/bin/python -c` opening `relate.connect("data/raw/smoke/vault", read_only=True)` and running the Step 3 query.
Expected: the same five counts. If the open refuses, record the error text; the build would then read the vault through the CLI.

- [ ] **Step 8: Record row 2, commit** `test: smoke 2 vault`. Pass means: folders became labels and one link form produced relationships.

---

### Task 4: Smoke 3, load 150,000 fake parcels

**Files:**
- Create: `scripts/smoke/gen_parcels.py`
- Create (scratch): `data/raw/smoke/csv/{parcels,districts,in_district}.csv`, `data/raw/smoke/store/`

**Interfaces:**
- Produces: `data/raw/smoke/store/`, a directory store with 150,000 `Parcel` nodes, 16 `District` nodes, 150,000 `IN_DISTRICT` relationships. Tasks 5, 7 and 9 read it.

- [ ] **Step 1: Write `scripts/smoke/gen_parcels.py`**

`main(n: int = 150_000, out: str = "data/raw/smoke/csv") -> None`, standard library only, `random.seed(0)`. Files and headers:

- `districts.csv`: `name:ID(District)`, rows `TESTD01` … `TESTD16`
- `parcels.csv`: `taxkey:ID(Parcel),address,lot_area_sf:int,lat:float,lon:float,vacant:boolean,city_owned:boolean`; `taxkey` is a zero-padded 10-digit string; `lat` uniform in 42.92–43.19, `lon` uniform in −88.07–−87.86
- `in_district.csv`: `:START_ID(Parcel),:END_ID(District)`, one row per parcel

Ends with `assert` on the three line counts (150,001, 17, 150,001).

- [ ] **Step 2: Validate before writing**

Run: `relate import -d data/raw/smoke/store --check --json --nodes Parcel=data/raw/smoke/csv/parcels.csv --nodes District=data/raw/smoke/csv/districts.csv --relationships IN_DISTRICT=data/raw/smoke/csv/in_district.csv`
Expected: exit 0, no rejected rows, no store created.

- [ ] **Step 3: Import and record the report**

Run the same command without `--check`, wrapped in `/usr/bin/time -l`.
Record from the JSON report: `elapsed_ms`, `peak_rss_bytes`, node and relationship counts. Expected counts: 150,016 nodes, 150,000 relationships.

- [ ] **Step 4: Disk size and the 100 MB check**

Run: `du -sh data/raw/smoke/store && find data/raw/smoke/store -type f -exec ls -l {} + | sort -k5 -n | tail -3`
Record total size and the largest single file. Flag in `docs/STATUS.md` if any file exceeds 100 MB.

- [ ] **Step 5: Memory and time to open and query**

```bash
/usr/bin/time -l relate -d data/raw/smoke/store --read-only --mode envelope "MATCH (p:Parcel) RETURN count(p) AS n"
relate -d data/raw/smoke/store --read-only --mode envelope --param k=0000000042 \
  "MATCH (p:Parcel {taxkey: \$k})-[:IN_DISTRICT]->(d:District) RETURN d.name LIMIT 1"
relate -d data/raw/smoke/store --read-only --mode envelope \
  "MATCH (p:Parcel)-[:IN_DISTRICT]->(d:District) RETURN d.name AS d, count(*) AS n, sum(p.lot_area_sf) AS a ORDER BY d LIMIT 20"
```
Expected: `n` = 150000. Record `maximum resident set size` from the first command and the engine-reported milliseconds of all three. The third is the stand-in for the diff query's "all parcels under 3 seconds".

- [ ] **Step 6: Record row 3, commit** `test: smoke 3 load 150k parcels` (script only; the CSVs and store are ignored).

---

### Task 5: Smoke 4, Next.js reads while Python writes

**Files:**
- Create: `scripts/smoke/hold_writer.py`, `app/app/api/smoke/route.ts`
- Modify: `app/next.config.*` (the external-package key found in Task 1 Step 5)

**Interfaces:**
- Consumes: `data/raw/smoke/store/` from Task 4.
- Produces: measured `open_ms` for a read-only open of a 150,000-parcel store from Node, used by decision 002.

- [ ] **Step 1: Write `scripts/smoke/hold_writer.py`**

`main(path: str, seconds: int = 180) -> None`: `relate.connect(path)` writable; every 2 seconds run `MERGE (h:SmokeBeat {id: 1}) SET h.n = $i` and print `i` with a timestamp; close on exit.

- [ ] **Step 2: Write the route**

`app/app/api/smoke/route.ts`: `export const runtime = "nodejs"`; `GET(request)` returns 404 unless `process.env.SMOKE_STORE` is set. Query string `reuse=1` uses one module-level handle opened on first call; otherwise it opens `Database.open(process.env.SMOKE_STORE, { readOnly: true })` per request and closes it after. It runs, with `queryAsync`, `MATCH (p:Parcel) RETURN count(p) AS n` and `MATCH (h:SmokeBeat) RETURN h.n AS beat`, and returns JSON `{ n, beat, open_ms, query_ms, reused }`. Errors return status 500 with `{ error: message, kind }`.

- [ ] **Step 3: Run reader and writer together**

Terminal A: `.venv/bin/python scripts/smoke/hold_writer.py data/raw/smoke/store`
Terminal B: `cd app && SMOKE_STORE=../data/raw/smoke/store npm run dev`
Then, six times, five seconds apart: `curl -s localhost:3000/api/smoke` and `curl -s 'localhost:3000/api/smoke?reuse=1'`

Expected and recorded:
- every response is 200 with `n` = 150000 and no `storage locked` error (pass or fail for the blueprint's test);
- per-request opens: `beat` rises between calls; `open_ms` median and worst;
- reused handle: whether `beat` stays frozen at its first value (the docs say it will).

- [ ] **Step 4: Second writer is refused**

While the writer runs: `relate -d data/raw/smoke/store "CREATE (:X) RETURN 1"`
Expected: a non-zero exit and a locked error. Record the exit code.

- [ ] **Step 5: Production build**

Stop both. Run: `cd app && npm run build`
Expected: build succeeds with the route present. A bundling error naming `@relate/relate` or `koffi` is a fail to fix through the Next config, looked up first.

- [ ] **Step 6: Record row 4, commit** `test: smoke 4 node read-only beside python writer`.

---

### Task 6: Smoke 5, vector search then a graph hop

**Files:**
- Create: `scripts/smoke/vector.py`
- Create (scratch): `data/raw/smoke/csv/{sections,rules,cites}.csv`, `data/raw/smoke/vecstore/`

**Interfaces:**
- Produces: confirmation of the header form for a vector column and of blueprint query 4's syntax.

- [ ] **Step 1: Write `scripts/smoke/vector.py`**

`main(out: str = "data/raw/smoke/csv") -> list[float]`: embeds ten fixed test sentences (`"Test sentence 0 about a made-up topic"` and nine variants on different topics) with `fastembed.TextEmbedding("BAAI/bge-small-en-v1.5")`; asserts each vector has 384 numbers; writes
- `sections.csv`: header `name:ID(Section),title,"embedding:vector{coordinateType:float,dimensions:384}"`, coordinates joined with `;`, names `TESTS0`…`TESTS9`
- `rules.csv`: `name:ID(Rule)`, `TESTR0`…`TESTR9`
- `cites.csv`: `:START_ID(Rule),:END_ID(Section)`, rule *i* cites section *i*

and writes sentence 3's vector as JSON to `data/raw/smoke/csv/query_vector.json`. Record the model download size and time.

- [ ] **Step 2: Import, then create the index**

```bash
relate import -d data/raw/smoke/vecstore --json --nodes Section=data/raw/smoke/csv/sections.csv \
  --nodes Rule=data/raw/smoke/csv/rules.csv --relationships CITES=data/raw/smoke/csv/cites.csv
relate -d data/raw/smoke/vecstore "CREATE VECTOR INDEX section_embedding FOR (s:Section) ON (s.embedding) OPTIONS {indexConfig: {\`vector.dimensions\`: 384, \`vector.similarity_function\`: 'cosine'}}"
relate -d data/raw/smoke/vecstore --read-only --mode envelope "SHOW INDEXES"
```
Expected: 20 nodes, 10 relationships; `section_embedding` listed.

- [ ] **Step 3: SEARCH then MATCH, from Python**

Open the store read-only and run, with `$q` = the saved vector:

```cypher
MATCH (s:Section)
SEARCH s IN (VECTOR INDEX section_embedding FOR $q LIMIT 3) SCORE AS score
MATCH (r:Rule)-[:CITES]->(s)
RETURN s.name AS section, r.name AS rule, score ORDER BY score DESC
```
Assert: three rows; first row is `TESTS3` / `TESTR3`; its score is the highest. If the statement is refused, record the error, then run the fallback `CALL db.index.vector.queryNodes('section_embedding', 3, $q) YIELD node, score MATCH (r:Rule)-[:CITES]->(node) RETURN …` and record which form works.

- [ ] **Step 4: Wrong-length vector fails loudly**

Run the same query with the vector's last number removed (383 numbers).
Expected: an error, not rows. Record its text.

- [ ] **Step 5: Record row 5, commit** `test: smoke 5 vector search then match`.

---

### Task 7: Smoke 6, MCP answers one question

**Files:** Create: `.mcp.json`

**Interfaces:** Consumes `data/raw/smoke/store/`.

- [ ] **Step 1: Protocol-level check**

Pipe four JSON-RPC lines (`initialize`, `notifications/initialized`, `tools/list`, `tools/call` of `read_cypher` with `MATCH (p:Parcel) RETURN count(p) AS n`) into
`relate serve --mcp stdio --database data/raw/smoke/store --read-only`, in the form of the repo's `docs/api/mcp/examples/stdio.md`.
Expected: the tool list contains `read_cypher` and `get_schema` and does not contain `write_cypher`; the call returns `n` = 150000.

- [ ] **Step 2: A write is refused**

Send `tools/call` `read_cypher` with `CREATE (:X)`.
Expected: `isError: true`. Record the message.

- [ ] **Step 3: Connect Claude Code**

Write `.mcp.json`:

```json
{ "mcpServers": { "by-right": { "command": "relate",
  "args": ["serve", "--mcp", "stdio", "--database", "./data/raw/smoke/store", "--read-only"] } } }
```

Run: `claude -p "Using the by-right MCP server, how many Parcel nodes are in the graph? Answer with the number only." --mcp-config .mcp.json --strict-mcp-config --allowedTools mcp__by-right__read_cypher mcp__by-right__get_schema`
Expected: the answer contains `150000`. This starts a short second Claude session and uses a small amount of usage.

- [ ] **Step 4: Record row 6, commit** `test: smoke 6 mcp read-only`. Note in `docs/STATUS.md` that the `--database` path moves to `./store` in Milestone 2.

---

### Task 8: Smoke 7, MPROP columns and residential count

**Files:**
- Create: `scripts/smoke/mprop_columns.py`
- Create (ignored): `data/raw/city/mprop.csv`, `data/raw/city/mprop-docs.pdf`
- Modify: `data/raw/city/SOURCES.md`

- [ ] **Step 1: Download, in this order, stopping at the first that works**

1. `curl -fL` on the CSV resource link found through the portal's catalog API (`https://data.milwaukee.gov/api/3/action/package_show?id=mprop`).
2. ego-browser: open `https://data.milwaukee.gov/dataset/mprop`, read the CSV resource link, download it.
3. Stop and ask Tarik to place `mprop.csv` and the documentation PDF in `data/raw/city/`.

On Dec 8 plain `curl` to `data.milwaukee.gov` and `city.milwaukee.gov` returned 403. Do the same for the MPROP documentation (input 2). Record file size, SHA-256, download date and exact URL in `SOURCES.md`.

- [ ] **Step 2: Write `scripts/smoke/mprop_columns.py`**

`main(path: str) -> None`, run as `.venv/bin/python -I scripts/smoke/mprop_columns.py data/raw/city/mprop.csv`. With pandas, all columns read as text. Prints: row count; every column name; for each column whose name contains `ZON`, `LOT`, `AREA`, `LAND`, `USE`, `OWNER`, `UNIT`, `TAX`, `ADDR` or `FRONT`: non-blank count and, except for owner-name columns, five sample values. For owner columns it prints the name and non-blank count only.

- [ ] **Step 3: Confirm each column's meaning against the documentation**

For zoning, lot area, land use, owner, unit count, tax key, address and (if present) frontage: write the column name and the documentation page that defines it into `docs/STATUS.md`. Where the documentation is silent or unclear, leave the cell blank with a note and ask Tarik. Record how vacant land is coded only if the documentation states it.

- [ ] **Step 4: Count residential parcels without assuming the coding**

Extend the script: print every distinct raw value of the confirmed zoning column with its count (including blanks, before any trimming), then the count for each exact code in the PRD's list (`RS1`–`RS5`, `RT1`–`RT4`, `RM1`–`RM7`, `RO1`, `RO2`) after trimming whitespace, and the total. List separately any value that starts with `RS`, `RT`, `RM` or `RO` but is not in that list.
Record all three tables in `docs/STATUS.md`. The total answers the PRD's "tens of thousands to about 150,000".

- [ ] **Step 5: Record row 7, commit** `test: smoke 7 mprop columns` (script, `SOURCES.md` and `STATUS.md`; raw files stay ignored).

---

### Task 9: Smoke 8, points and distance

**Files:** Modify: `docs/STATUS.md`

- [ ] **Step 1: A distance with a known answer**

Run: `relate --mode envelope "RETURN point.distance(point({latitude: 43.0, longitude: -87.9}), point({latitude: 44.0, longitude: -87.9})) AS m"`
Expected: `m` within 5 of 111,319.5 (one degree of latitude on the 6,378,140 m radius the skill's spatial reference states).

- [ ] **Step 2: Radius query over 150,000 parcels**

```bash
relate -d data/raw/smoke/store --read-only --mode envelope \
  "MATCH (p:Parcel) WHERE point.distance(point({latitude: p.lat, longitude: p.lon}), point({latitude: 43.0389, longitude: -87.9065})) < 400 RETURN count(p) AS n"
```
Record `n` and the engine-reported milliseconds. This is the no-index cost of "within a quarter mile".

- [ ] **Step 3: Can a stored point be indexed?**

On a throwaway copy (`relate clone data/raw/smoke/store data/raw/smoke/store-pt`): `MATCH (p:Parcel) SET p.location = point({latitude: p.lat, longitude: p.lon})` (in batches with `CALL (p) { … } IN TRANSACTIONS OF 10000 ROWS` if one commit is refused), then `CREATE POINT INDEX parcel_location FOR (p:Parcel) ON (p.location)`, then the Step 2 query written as `point.distance(p.location, $c) < 400`. Record both timings and whether `relate import` has any header type for points (the import reference lists none).

- [ ] **Step 4: Record row 8, commit** `test: smoke 8 point distance`.

---

### Task 10: Results, decisions and the checkpoint

**Files:**
- Modify: `docs/STATUS.md`
- Create: `docs/decisions/001-vault-link-format.md`, `docs/decisions/002-how-the-app-sees-draft-edits.md`, `docs/LEARNING-LOG.md`
- Delete: `app/app/api/smoke/route.ts`

- [ ] **Step 1: Name check (PRD open question 7)**

Web search for an existing product, company or software trademark named "By Right" in zoning, planning or real estate. Record what was found, with links, under "Open questions" in `docs/STATUS.md`. Report only; Tarik decides.

- [ ] **Step 2: Verify with `superpowers:verification-before-completion`**

Re-run the one-line assertion of every test whose row says pass, and paste the fresh output beside it. A row with no command output is not a pass.

- [ ] **Step 3: Finish `docs/STATUS.md`**

Eight rows, each pass or fail with numbers. Then a "Checked against the handoff's done-when" list, one line per clause of Milestone 0. Then "Not checked", listing anything skipped or inferred.

- [ ] **Step 4: Draft the two decision entries and the learning log**

Format from Tarik's global rules: Decision, Why this came up, Options (2–3 with real costs), What we chose and why (left as "Tarik to decide at the checkpoint" where it is his call), What we gave up, How we'll know if this was right, What actually happened (left blank). Plain English; each technical term defined in one clause on first use.
- 001: which frontmatter link form the note generator writes, and whether `docs/templates/*.example.md` change.
- 002: how the app sees a draft edit (reopen per request, a single process that writes and reads, or the CLI's live mode behind `relate serve`), argued from Task 5's `open_ms`.

`docs/LEARNING-LOG.md`: one dated entry per surprise, as expected / happened / now believe.

- [ ] **Step 5: Remove the temporary route, final commit, push**

```bash
git rm app/app/api/smoke/route.ts
git add -A && git commit -m "docs: milestone 0 results, decisions 001-002" && git push
```

- [ ] **Step 6: Stop for the checkpoint**

Report to Tarik: the eight results with numbers, the two decisions awaiting his call, the lot-width question with the MPROP frontage finding, and a go or change-design recommendation. Do not start Milestone 1.

## Carried forward, not part of this milestone

- **Proposed scenario values (PRD open question 1):** researched Dec 8. DCD's "Housing Zoning Code Tune-Up Proposals Packet" (66 pages, https://engage.milwaukee.gov/download_file/4555/920) publishes current-versus-proposed numbers for lot width and maximum units, as a summary, not ordinance text. Gaps found: the packet contradicts itself on RT1, gives lot coverage as a range, and has no proposed use-table cells. It also names districts RS6 and RT5, which are not in the PRD's district list. No value from it is entered anywhere until Tarik checks it against the page. The scenario stays "illustrative" until every value has a source page.
- **Deadline weekday:** the planning docs say "Thursday Dec 11". The Devpost page read on Dec 8 says "Deadline: Dec 11, 2026 @ 6:00pm PST", and Dec 11, 2026 is a Friday. Tarik decides whether the 5:00pm Central target stays on Thursday Dec 10 or moves to Friday Dec 11.
- **Lots for sale, tax-foreclosed, transit feed (open questions 2, 3):** Tarik locates; needed by Wednesday midday.
- **Commission role (open question 5):** Tarik's check before the video is public.
- **Relate telemetry** is on by default on this machine (`relate telemetry`); Tarik has not said whether to turn it off.
- **Folder name:** the working folder stays `by-right-zoning`; the GitHub repository is `by-right`.
