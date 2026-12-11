# By Right

Milwaukee's zoning rules for housing as a graph you can query, edit and compare, joined to every lot in the city. Click a lot and see what its zone permits, with the section and page of the code behind each line. Change one number in a rule note and see which lots that change reaches.

It is for residents, small builders, reporters and planners who want to know what the code says about a lot without reading 35 pages of tables, and for AI agents that need zoning answers with sources.

**This is an explainer, not an official zoning determination.** For a decision about a real lot, ask the City of Milwaukee's Department of Neighborhood Services.

Built on [Relate](https://relatedb.ai), an embedded graph database, for the Relate by Neo4j Hackathon.

![A selected lot with its rule path: parcel, zone, then each rule with its section and page](docs/img/lot-rule-path.png)

## Run it

You need Node.js 24 or newer. No account, no API key, no database server.

```sh
git clone https://github.com/tmoody1973/by-right.git
cd by-right/app
npm ci
npm run build
npm start
```

Open http://localhost:3000. The graph is committed to this repository in `store/` (14 MB), so there is nothing to download or load first.

The first question on the Ask screen downloads a 130 MB open embedding model into `app/.cache/`. Every other screen works offline apart from map tiles.

## What is on each screen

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

![The What-if screen after one edit: 362 lots in orange, the changed rule and its one-line diff](docs/img/what-if.png)

The draft is written to a copy, `store.draft/`, which git ignores. The committed store is never changed. A number you type is an illustration, not a proposal by the City.

## How Relate is used, and why

| What | How |
| --- | --- |
| The law as editable text | `vault/` is a folder of markdown notes: one per rule, zone, housing type and code section. Relate opens the folder directly as a graph. A rule's front matter holds its value; its links are the relationships. The law can be read, reviewed and diffed in git. |
| Fast queries over every lot | `store/` is a Relate directory store built by `relate import` from the vault plus the City's property file: 159,940 lots, 12,900 permits, 232 rules, 52 zones, 6 sections. |
| Every answer is a path | Lot → zone → rule → section. The Lot screen is one traversal, and the section number and page on screen are the last hop. |
| Search plus traversal in one statement | The Ask screen embeds the question locally, uses a vector index to find the nearest sections, and in the same Cypher statement walks to the lot's rules that cite them. |
| Distance | Each lot carries a point; `point.distance` gives meters (cookbook recipe 4). |
| One writer, many readers | The app opens the store read-only. The what-if watcher is the only writer, and only to the `draft` scenario of a copy. |
| Agents | `relate serve --mcp stdio --read-only` gives any MCP-capable agent a read-only Cypher tool over the same store. |

**Path to the persistent store in this repo:** [`store/`](store/). The law it is built from is in [`vault/`](vault/), and a small sample is in [`cookbook/sample-store/`](cookbook/sample-store/).

**Mode:** a persistent directory store at `store/` and a markdown-codec vault at `vault/`, both committed. The app uses the Node client, `@relate/relate`, on the server only.

## Ask it from an AI agent

Install the `relate` command ([instructions](https://relatedb.ai/docs/)). This repository includes `.mcp.json`, so Claude Code started in this folder offers a server named `by-right` with two tools: `read_cypher` and `get_schema`. For another agent, the command is:

```sh
relate serve --mcp stdio --database ./store --read-only
```

The server binds to nothing on the network; it talks over standard input and output. A write is refused with "Only MATCH queries are allowed".

Three questions to try:

1. What can be built at 2120 N 40th St (tax key 3480615000), and which sections say so?
2. How many vacant, city-owned lots are in zones that permit a two-family dwelling without a hearing?
3. Which zones set a minimum lot area per dwelling unit below 1,000 square feet, and on what page?

### Does the graph change what an agent gets right?

[`cookbook/agent-eval/`](cookbook/agent-eval/results.md) asks one model eight Milwaukee zoning questions twice: once with the read-only graph attached, once with nothing. Expected answers are computed from `store/` when the test runs.

| | Right, of 8 |
| --- | --- |
| With the graph | 8 |
| Without | 1 |

Without the graph the model mostly said it did not know. Twice it answered anyway: 300 square feet per unit in RM7, with the correct section number attached (the code says 150), and 3,000 vacant city-owned lots (the property file has 3,426). One run of eight questions on one model, Dec 10, 2026; rerun it with `python cookbook/agent-eval/run.py`.

## Cookbook

[`cookbook/`](cookbook/README.md) holds nine recipes in the format of Relate's own cookbook. Six run against a 248 KB sample store of 2,021 lots and are rechecked on every push: a recorded result that no longer matches fails the build. Three are marked as waiting on data and show no result.

```sh
relate --database cookbook/sample-store --read-only    # then paste a recipe's query
cd app && npm run verify                               # check every recipe
```

## The data

| Data | Source | Date |
| --- | --- | --- |
| Lots: address, zone, lot area, land use, ownership class | City of Milwaukee Master Property File (MPROP), open data portal, Creative Commons Attribution | Downloaded Dec 8, 2026 |
| Zoning rules | Milwaukee Code of Ordinances, ch. 295, subchapters 5 (residential) and 6 (commercial), read from the City's PDFs | Page footers dated 2025 |
| Building permits | City open data portal | See the `Source` node named `permits` |
| Lots for sale | City's Home Building Sites page | See the `Source` node named `for_sale` |

Raw downloads are not committed. `data/raw/city/SOURCES.md` lists each file with its address, download date and checksum. Owner names are in MPROP and are deliberately not loaded; lots carry only a city-owned flag.

**How a rule gets in.** A script reads the code's tables into a review sheet in `data/review/`. A person checks every row against the PDF and marks it. Only checked rows become notes in `vault/`. No value is estimated or filled in.

## What is and is not modeled

Loaded: for 27 zones (the residential zones and eight commercial zones), whether each of five housing types is permitted, limited, special or prohibited, and the minimum lot area, lot area per dwelling unit, lot width and, in commercial zones, height. That covers 146,009 of 159,940 lots.

Not loaded or not modeled:

- Rules for 13,931 lots in other zones (industrial, downtown, planned developments, parks). They appear on the map as "rules not loaded".
- Setbacks, parking, design standards, overlay zones and historic districts.
- The conditions attached to a "limited" use, beyond naming the section that holds them.
- Uses other than the five housing types.
- The City's proposed code changes, neighborhood plans, transit stops and neighborhood boundaries.
- Lot area for 19,957 lots where MPROP records none, including most vacant city-owned lots. Unit arithmetic is not shown for them.

"Units" anywhere in this project means lot area divided by one rule, rounded down. It is not a forecast of what could or would be built.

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

## How AI was used

The code, tests, build scripts and documentation were written with Claude Code (Anthropic's Claude models) under Tarik Moody's direction. The project was started during the contest period.

The zoning values were not generated by a model. Scripts read the tables out of the City's PDFs into review sheets, and a person checked each row against the PDF before it could enter the graph. The running app calls no hosted model and needs no API key; the Ask screen uses a small open embedding model (`BAAI/bge-small-en-v1.5`) that runs on your own computer.

## Layout

```
app/            Next.js app (TypeScript); app/lib holds every query
scripts/        Python: read the code's tables, build the vault, store and sample
vault/          The law as markdown notes
store/          The Relate store the app reads
cookbook/       Recipes, sample store, checker
data/review/    The sheets a person checked against the code
docs/           Requirements, plans, decisions (docs/decisions), measured status (docs/STATUS.md)
```

`docs/decisions/` records each choice where a reasonable person could have gone the other way, with what it cost.

## License

Code: MIT, see [LICENSE](LICENSE). The City of Milwaukee data keeps its own terms; see "The data" above.
