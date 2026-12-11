# By Right

One empty lot, four people, one graph: Milwaukee's housing zoning law joined to every lot in the city, so a neighbor can read it, a builder can search it, a council member can edit it, and an AI agent has to cite it.

**This is an explainer, not an official zoning determination.** For a decision about a real lot, ask the City of Milwaukee's Department of Neighborhood Services.

Built on [Relate](https://relatedb.ai) for the Relate by Neo4j Hackathon (December 2026). Team: Tarik Moody. Live copy, read-only: https://byright.moodyco.dev. Demo video (1 min 52 s): https://youtu.be/nF4Du5yq-lc.

![A selected lot with its rule path: parcel, zone, then each rule with its section and page](docs/img/lot-rule-path.png)

## Use case

**The problem.** A zoning rule is a sentence or a table cell in a 35-page chapter. A lot is a row in a city property file. The question people actually ask sits between the two: what does the law say about *this* lot, and which lots does *this* rule touch? Answering it today means reading the chapter and cross-checking a map by hand.

**The story.** 2120 N 40th Street is an empty lot. The City owns it and lists it for sale. Four people ask about it, each a harder question than the last, and each question is the same graph walked a different way.

| Who | Their question | What By Right shows | How the graph is walked |
| --- | --- | --- | --- |
| A neighbor | What could go up next to my house? | Zone RT4. A single-family or two-family home is permitted; three other housing types are allowed with conditions. Every line shows its section and printed page. | Forward: lot → zone → rules → section |
| A small builder | Where else can I build a duplex on a lot I can buy today? | 93 lots on the City's for-sale list. On 90 of them a two-family home is a permitted use. | Backward: use → rules → zones → lots |
| A council member | If this one rule changed, which lots would the change reach? | Edit one number in a text file (RM4, 1,200 → 600 sq ft per unit). About five seconds later 362 lots are marked on the map. | Edit one rule node, compare two scenarios |
| An AI agent | Any of the above, for someone else | 8 of 8 test questions right with the graph attached, 1 of 8 without ([results](cookbook/agent-eval/results.md)). | The same paths, over MCP, read-only |

**Which relationships matter.** Six, and every screen is built from them:

| Relationship | Count | What it carries |
| --- | --- | --- |
| `(Parcel)-[:IN_DISTRICT]->(District)` | 159,940 | Which zone each lot is in |
| `(Rule)-[:FOR_DISTRICT]->(District)` | 232 | Which zone a rule governs |
| `(Rule)-[:FOR_USE]->(Use)` | 135 | Which housing type a use rule is about |
| `(Rule)-[:CITES]->(Section)` | 277 | Where in the code the rule comes from: the citation on screen |
| `(Rule)-[:IN_SCENARIO]->(Scenario)` | 232 | Which version of the law a rule belongs to (`current`, or a `draft` you make) |
| `(Permit)-[:ON_PARCEL]->(Parcel)` | 12,900 | Building permits issued on a lot |

A table can hold the lots. It is the relationships that let one question run forward from a lot to a page of law, and the next run backward from a rule to every lot it governs.

## How it uses Relate

- **Mode:** directory. One persistent directory store at [`store/`](store/), committed to this repository.
- **Why this mode:**
  - *It has to outlive the app.* The graph is the product. A judge, the command line and an agent all need to open the same graph after the app has stopped, so in-memory was out.
  - *Several readers, one writer.* The web app, the `relate` command and the MCP server each open `store/` read-only, at the same time. The what-if feature is the only writer, and it writes to a throwaway copy (`store.draft/`), never to the committed store.
  - *It fits in git.* The whole city is 14 MB in a handful of files, so cloning the repository is the install. There is no database server and no load step.
  - *The law stays readable.* The store is built from [`vault/`](vault/), a folder of markdown notes that Relate also opens directly as a graph (its markdown codec). One note per rule; the note's front matter holds the value and its links are the relationships. Changing the law is editing a text file, and git shows the change as a one-line diff.
  - Single-file mode was not tried.
- **What the graph models:** 159,940 lots (`Parcel`), 52 zoning districts (`District`), 232 checked rules (`Rule`), 5 housing types (`Use`), 6 code sections with their text embedded for search (`Section`), 12,900 building permits (`Permit`), 3 data sources with download dates (`Source`) and 1 scenario (`Scenario`: `current`).

**Relate capabilities used**

| Capability | Where |
| --- | --- |
| In-process queries, no network call | The Next.js server opens the store through the Node client, `@relate/relate`, read-only. Every screen is a Cypher query in [`app/lib/queries.ts`](app/lib/queries.ts). |
| Graph traversal | Lot → zone → rule → section is one statement (the Lot screen, cookbook recipe 1). |
| Vector search and traversal in one statement | The Ask screen embeds the question on your computer, finds the nearest sections through a vector index, and in the same statement walks to the lot's rules that cite them ([`app/lib/ask.ts`](app/lib/ask.ts), recipe 6). |
| Point index and distance | Each lot carries a point; `point.distance` returns meters (recipe 4). |
| Markdown vault | `vault/` is opened as a graph; the what-if watcher re-reads it when a note is saved. |
| Bulk import | `relate import` builds `store/` from the vault plus the City's property file. |
| Read-only opens beside one writer | App, command line and agent read; only the draft watcher writes, and only to a copy. |
| MCP server | `relate serve --mcp stdio --read-only` gives an agent two tools, `read_cypher` and `get_schema`. Results come back as JSON with typed columns; a misspelled label returns a warning naming it, and a syntax error points at the character. |
| `EXPLAIN` | The Graph screen checks each query with `EXPLAIN` before running it, refuses writes and adds a 200-row limit ([`app/lib/cypher.ts`](app/lib/cypher.ts)). |
| Command line | Cookbook recipes paste into `relate --database cookbook/sample-store --read-only`. |

**Relate capabilities not used**, so nobody goes looking: in-memory and single-file modes, write transactions shared between several agents, memory limits, the Bolt and HTTP servers, pulling a subgraph from Neo4j, and the WebAssembly build. One thing learned while testing: the MCP `read_cypher` tool does not cap rows on its own (an unbounded query returned all 159,940 lots), so the app applies its own limit.

## Setup and run

**Prerequisites:** Node.js 24 or newer. No account, no API key, no database server. The `relate` command ([install instructions](https://relatedb.ai/docs/)) is only needed for the agent and command-line steps further down.

```sh
git clone https://github.com/tmoody1973/by-right.git
cd by-right/app
npm ci
npm run build
npm start
```

**First result:** open http://localhost:3000/?lot=3480615000. That is the lot on 40th Street, with its zone, its rules and the section and page behind each one.

The first question on the Ask screen downloads a 130 MB open embedding model into `app/.cache/`. Every other screen works offline apart from map tiles.

| Screen | Address | What it answers |
| --- | --- | --- |
| Lot | `/` | What does the code permit on this lot? Each line carries its section and printed page. |
| Find lots | `/find` | Where is a housing type permitted without a hearing? Filter by vacant, city-owned, for sale and lot size. |
| What-if | `/whatif` | If one rule changed, which lots would the change reach? |
| Ask | `/ask` | Which section of the code is closest to my question? Matched by meaning, on your computer. |
| Graph | `/graph` | Run any read-only Cypher query and see the result as a picture or a table. |
| Cookbook | `/cookbook` | Nine recipes, one question each, with the query and its recorded result. |

### Try the what-if

The What-if screen compares current law with a draft: the rule notes as you last saved them. It needs two terminals, both in `app/`.

```sh
npm run whatif                           # terminal 1: watches vault/Rule/ and writes the draft
npm run build && npm run start:whatif    # terminal 2: the app, reading the draft copy
```

Open http://localhost:3311/whatif. In any editor, open `vault/Rule/RM4-min-lot-area-per-unit-sf.md`, change `value: 1200` to `value: 600` and save. About five seconds later the map shows the 362 lots whose unit arithmetic changes. Press Reset draft to put the note back.

To see the screen without running anything, the live copy has four saved examples to pick from: https://byright.moodyco.dev/whatif. They are illustrations, not proposals by the City, and cannot be changed there.

![The What-if screen after one edit: 362 lots in orange, the changed rule and its one-line diff](docs/img/what-if.png)

The draft is written to a copy, `store.draft/`, which git ignores. The committed store is never changed. A number you type is an illustration, not a proposal by the City.

### Look at the graph without the app

```sh
relate --database store --read-only
```

Then paste, for example:

```cypher
MATCH (p:Parcel {taxkey: '3480615000'})-[:IN_DISTRICT]->(d:District)<-[:FOR_DISTRICT]-(r:Rule)-[:FOR_USE]->(u:Use),
      (r)-[:CITES]->(s:Section)
RETURN p.address AS lot, d.name AS zone, u.name AS housing_type, r.status AS status, s.name AS section
ORDER BY housing_type, section;
```

### Ask it from an AI agent

This repository includes `.mcp.json`, so Claude Code started in this folder offers a server named `by-right` with two tools: `read_cypher` and `get_schema`. For another agent, the command is:

```sh
relate serve --mcp stdio --database ./store --read-only
```

The server binds to nothing on the network; it talks over standard input and output. A write is refused with "Only MATCH queries are allowed".

Three questions to try:

1. What can be built at 2120 N 40th St (tax key 3480615000), and which sections say so?
2. How many vacant, city-owned lots are in zones that permit a two-family dwelling without a hearing?
3. Which zones set a minimum lot area per dwelling unit below 1,000 square feet, and on what page?

## Where the data lives

**Path to the persistent store in this repo: [`store/`](store/)** (a Relate directory store, 14 MB).

| Path | What it is |
| --- | --- |
| [`store/`](store/) | The graph every screen, the command line and the agent read. |
| [`vault/`](vault/) | The law as markdown notes; the source the store's rules are built from. |
| [`cookbook/sample-store/`](cookbook/sample-store/) | A 248 KB store of 2,021 lots with the whole law graph, for the recipes. |
| `store.draft/` | Made on your computer by the what-if watcher; ignored by git. |
| [`store.example/`](store.example/) | `store/` plus four saved what-if examples, each one illustrative edit to a rule note. The [live copy](https://byright.moodyco.dev/whatif) reads this folder so its What-if screen has something to show. Rebuilt with `cd app && npm run examples`. |

**Where it came from**

| Data | Source | Date |
| --- | --- | --- |
| Lots: address, zone, lot area, land use, ownership class | City of Milwaukee Master Property File (MPROP), open data portal, Creative Commons Attribution | Downloaded Dec 8, 2026 |
| Zoning rules | Milwaukee Code of Ordinances, ch. 295, subchapters 5 (residential) and 6 (commercial), read from the City's PDFs | Page footers dated 2025 |
| Building permits | City open data portal | Downloaded Dec 9, 2026 |
| Lots for sale | City's Home Building Sites page | Read Dec 9, 2026; the list changes |

The dates are also in the graph, on the three `Source` nodes. Raw downloads are not committed; `data/raw/city/SOURCES.md` lists each file with its address, download date and checksum. Owner names are in MPROP and are deliberately not loaded; lots carry only a city-owned flag.

**How a rule gets in.** A script reads the code's tables into a review sheet in `data/review/`. A person checks every row against the PDF and marks it. Only checked rows become notes in `vault/`. No value is estimated or filled in.

## Does the graph change what an agent gets right?

[`cookbook/agent-eval/`](cookbook/agent-eval/results.md) asks one model eight Milwaukee zoning questions twice: once with the read-only graph attached, once with nothing. Both runs start in an empty folder with every other tool switched off. Expected answers are computed from `store/` when the test runs.

| | Right, of 8 |
| --- | --- |
| With the graph | 8 |
| Without | 1 |

Without the graph the model mostly said it did not know. Twice it answered anyway: 300 square feet per unit in RM7, with the correct section number attached (the code says 150), and 3,000 vacant city-owned lots (the property file has 3,426). One run of eight questions on one model, Dec 10, 2026; rerun it with `python cookbook/agent-eval/run.py`.

## Cookbook

[`cookbook/`](cookbook/README.md) holds nine recipes in the format of Relate's own cookbook. Six run against the sample store and are rechecked on every push: a recorded result that no longer matches fails the build. Three are marked as waiting on data and show no result.

```sh
relate --database cookbook/sample-store --read-only    # then paste a recipe's query
cd app && npm run verify                               # check every recipe
```

## What is and is not modeled

Loaded: for 27 zones (the residential zones and eight commercial zones), whether each of five housing types is permitted, limited, special or prohibited, and the minimum lot area, lot area per dwelling unit, lot width and, in commercial zones, height. That covers 146,009 of 159,940 lots.

Not loaded or not modeled:

- Rules for 13,931 lots in other zones (industrial, downtown, planned developments, parks). They appear on the map as "rules not loaded".
- Setbacks, parking, design standards, overlay zones and historic districts.
- The conditions attached to a "limited" use, beyond naming the section that holds them.
- Uses other than the five housing types.
- The City's proposed code changes, neighborhood plans, transit stops and neighborhood boundaries. A draft sheet of the proposed changes is in `data/review/rules-proposed.csv`, unchecked and not loaded.
- Lot area for 19,957 lots where MPROP records none, including most vacant city-owned lots. Unit arithmetic is not shown for them.

"Units" anywhere in this project means lot area divided by one rule, rounded down. It is not a forecast of what could or would be built.

## Tools used

**Relate:** version 1.6.0; the capabilities listed under "How it uses Relate".

**Third-party tools**

| Tool | Used for |
| --- | --- |
| Next.js 16, React 19, TypeScript, Tailwind CSS 4 | The web app |
| MapLibre GL 6 with OpenFreeMap tiles (OpenStreetMap data) | The map; no key needed |
| transformers.js with the open model `BAAI/bge-small-en-v1.5` | Turning a question into a vector, on your computer |
| Python: pandas, geopandas, pyproj, pdfplumber, fastembed, PyYAML, pytest | Reading the City's files and the code's tables, building the vault and store, tests |
| GitHub Actions | Runs lint, tests, the recipe check and the build on every push |
| HyperFrames, ffmpeg, Playwright | The demo video: screen recordings of the running app, titles, the final file. Sources in `video/` |
| Google Gemini 3.8 Flash TTS | The demo video's narration, which is AI-generated speech in a stock voice |
| whisper.cpp | Checking the recorded narration against its script, on this computer |

**AI tools, and how much they did.** The code, tests, build scripts and documentation were written with Claude Code (Anthropic's Claude models) under Tarik Moody's direction. That is significant AI use: nearly all of the code. The agent test above also runs Claude through Claude Code. The demo video was assembled with Claude Code: its narration script was drafted by Claude and is read by an AI voice, and its agent scene shows a recorded run of Claude Sonnet 5.5 (`video/capture/agent-run.json`). The project was started during the contest period.

The zoning values were not generated by a model. Scripts read the tables out of the City's PDFs into review sheets, and a person checked each row against the PDF before it could enter the graph. The running app calls no hosted model and needs no API key.

## Rebuild from the City's files

Running the app does not need this. To rebuild the vault and store you need Python 3.11, the `relate` command and the raw files listed in `data/raw/city/SOURCES.md` (several must be saved by hand; the City's site refuses scripted downloads).

```sh
python -m venv .venv && .venv/bin/pip install -r requirements.txt
make build                             # review sheets → vault → store
.venv/bin/python scripts/build_sample.py   # the cookbook's sample store
```

## Tests

```sh
.venv/bin/pytest -q                    # the vault, the store and the sample store against the checked sheets
cd app && npm run lint && npm test && npm run verify && npm run build
```

GitHub Actions runs all of these on every push (`.github/workflows/ci.yml`).

## Layout

```
app/            Next.js app (TypeScript); app/lib holds every query
scripts/        Python: read the code's tables, build the vault, store and sample
vault/          The law as markdown notes
store/          The Relate store the app reads
cookbook/       Recipes, sample store, checker, agent test
data/review/    The sheets a person checked against the code
docs/           Requirements, plans, decisions (docs/decisions), measured status (docs/STATUS.md)
```

`docs/decisions/` records each choice where a reasonable person could have gone the other way, with what it cost.

## License

Code: MIT, see [LICENSE](LICENSE). The City of Milwaukee data keeps its own terms; see "Where the data lives" above.
