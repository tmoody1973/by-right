# PRD: By Right

Dec 8, 2026 · Tarik Moody

## Problem and opportunity

Milwaukee's zoning rules decide what can be built on every lot, but answering "what is allowed here, and what would a change do?" takes a specialist. By Right makes that answer a query anyone can run and check.

- **The rules are connected, the documents are not.** A single lot's answer depends on its district, the use table, the dimensional table, cross-referenced sections and any overlay. Today those live in a PDF, a map viewer and a property database that do not talk to each other.
- **Change is hard to see.** A text amendment alters one value in one table. Nobody can easily say how many lots it touches or where they are.
- **The moment is right.** The city adopted its Housing Element in 2025 and the zoning code changes that implement it are in [public review now](https://urbanmilwaukee.com/2026/11/13/milwaukee-takes-next-step-in-zoning-overhaul/).
- **AI assistants guess.** A general assistant asked about a Milwaukee lot will produce a plausible answer with no source. A graph gives it a path it must follow and cite.

**Product in one sentence:** an open, editable graph of Milwaukee's residential zoning law joined to every residential parcel, with a map, a rule-path explainer, a what-if diff and an agent interface.

**First release:** an entry in the [Relate by Neo4j Hackathon](https://relate.devpost.com/), due Thursday Dec 11, 2026. The companion build document is the By Right blueprint (`docs/BLUEPRINT.md`).

## Users and their jobs

Five kinds of user ask the same graph different questions; the hackathon release serves the first three on screen and the last two through queries and MCP.

| User | The question they bring | What By Right returns | Priority |
| --- | --- | --- | --- |
| Resident or neighbor | "What can be built on the lot next to me?" | Allowed housing types for that lot, with the rule path and section numbers | MVP |
| Small developer or nonprofit builder | "Where can I build this type without a hearing?" | A map and list of qualifying lots, filterable to vacant and city-owned | MVP |
| Journalist or neighborhood group | "What would this proposed change do, and where?" | Before-and-after counts by neighborhood and the lots that change | MVP |
| Planner, alder or commissioner | "How many parcels does this text change touch?" | The same diff with the affected rule and section side by side | MVP via diff view |
| AI agent or developer | "Answer zoning questions with sources" | Read-only Cypher over MCP; every answer is a path | MVP via MCP |

**Primary persona for the demo:** the small builder looking for a lot. Their question shows the reverse search, the rule path and the what-if diff in one story.

## Goals, non-goals and success measures

The release succeeds if a judge can clone it, click a lot, read a cited answer, and watch one edit change the map.

**Goals**

1. Explain any covered lot's residential zoning as a path of rules with section citations.
2. Find lots by what is allowed on them.
3. Show the effect of a rule change as a count and a map, from a one-line edit to a markdown file.
4. Let any MCP-capable agent query the graph read-only.
5. Place in the top three of the Relate hackathon.

**Non-goals**

- An official zoning determination, legal advice, or a replacement for the city's permit process.
- Commercial, downtown, industrial and special districts.
- Setbacks, height, design standards and parking in the first release.
- Taking a position on any proposed zoning change.
- User accounts, saved searches or payments.

| Measure | Target for the hackathon release |
| --- | --- |
| Fresh clone to running app | Under 5 minutes, one command, no API key |
| Rule path correct on a hand-checked sample | 25 of 25 lots across at least 8 districts |
| Click-a-lot response | Under 1 second |
| Edit-to-map update | Under 3 seconds after save |
| Rubric coverage | Every README item on the Devpost requirements list present |
| Video | 90 seconds, wow moment before 0:55 |

## Scope

The hackathon release covers residential districts, four rule types and one area plan; everything else is ordered by how much it improves the answers.

| Area | Hackathon release (by Dec 11) | Also this week | Later |
| --- | --- | --- | --- |
| Districts | RT1 to RT4 and RM1 to RM7, then RS1 to RS5 | RO1, RO2 | Commercial, downtown, industrial, special |
| Rules | Use status, minimum lot area, lot area per unit, minimum lot width | Unit caps by building type | Setbacks, height, coverage, parking |
| Parcels | All parcels in covered districts, from MPROP | Lot adjacency for assembly | Parcel history |
| Scenarios | `current`, one `proposed`, one live `draft` | Named saved scenarios | Side-by-side comparison of several |
| Plans | Near West Side Area Plan, 15 to 25 recommendations; Housing Element, 10 to 15 policies | One more area plan | All 14 area plans, Citywide Policy Plan |
| Interfaces | Map, rule path, reverse search, diff, MCP, OpenUI agent panel, cookbook | Hosted demo | Public API, embeddable widget |

## Data expansion plan

Eight city sources extend the graph beyond zoning text and parcels. Five are part of the hackathon release; the other three follow after it. Effort figures are estimates, and every source needs an availability and license check before work starts.

| Priority | Source | In the hackathon release | Slot | Estimated effort |
| --- | --- | --- | --- | --- |
| 1 | City-owned lots for sale and tax-foreclosed properties | Yes | Wednesday midday, with the reverse search | 1 to 2 hours |
| 2 | Transit stops and routes | Yes | Wednesday midday, in the same build pass | 2 hours |
| 3 | Housing Element (Citywide Policy Plan later) | Yes, 10 to 15 policies | Wednesday afternoon, with the proposed scenario | 3 hours |
| 4 | Overlay and special-district boundaries | Yes | Wednesday evening | 2 to 3 hours |
| 5 | Area plans (Near West Side first) | Yes, one plan | Wednesday evening | 3 hours |
| 6 | Board of Zoning Appeals decisions | No | After the hackathon | 2 to 3 days |
| 7 | Building permits | No | After the hackathon | 1 to 2 days |
| 8 | Legistar zoning files and votes | No | After the hackathon | 2 to 3 days |

Five sources are in the release and each has a slot. The order above is a build order: earlier sources are loaded first because later screens depend on them. Nothing is pre-marked for cutting; any change of scope is decided at a checkpoint, not assumed in advance. The sections below describe each source.

### Overlay and special-district boundaries

- **Graph shape:** `(Parcel)-[:IN_OVERLAY]->(Overlay)`, `(Overlay)-[:MODIFIES]->(Rule)`, `(Overlay)-[:DEFINED_IN]->(Section)`.
- **How it loads:** boundary polygons joined to parcel centroids with geopandas in the existing build; each overlay is one vault note listing the rules it changes.
- **Question it unlocks:** "Why does this lot differ from its neighbors in the same district?"
- **Why it matters:** it corrects answers the app already gives. Without it, lots in overlays or planned developments are shown with base-district rules; until it is loaded, flag those lots as "overlay not modeled."

### Area plans

- **Graph shape:** `(AreaPlan)-[:COVERS]->(Neighborhood)`, `(Recommendation)-[:PART_OF]->(AreaPlan)`, `(Recommendation)-[:ABOUT]->(Use)`, each `Recommendation` with an embedding and a page number.
- **How it loads:** recommendations are copied by hand from the plan's land-use chapter into vault notes, 15 to 25 per plan, each checked against the page.
- **Question it unlocks:** "What did the neighborhood plan ask for here, and does zoning allow it?" This is the plan-versus-zoning gap, found by vector search followed by a traversal.
- **Order of plans:** Near West Side, then the plan areas with the most city-owned vacant lots.

### City-owned lots for sale and tax-foreclosed properties

- **Graph shape:** properties on `Parcel` (`available`, `listing_url`, `asking_price`) plus `(Parcel)-[:LISTED_IN]->(Listing)` if listings carry their own terms.
- **How it loads:** a listing table matched to parcels by tax key.
- **Question it unlocks:** "Which lots can I actually buy today where a fourplex is allowed without a hearing?"

### Board of Zoning Appeals decisions

- **Graph shape:** `(Decision)-[:ON]->(Parcel)`, `(Decision)-[:GRANTS_RELIEF_FROM]->(Rule)`, `(Decision)-[:FOR_USE]->(Use)`, with `outcome`, `date` and `type` (variance or special use).
- **How it loads:** decision records parsed to a table; the rule link is assigned from the cited section and reviewed by hand for a sample.
- **Question it unlocks:** "Which rules are waived most often, and where?" Clusters of approvals against one rule show where the code and practice disagree.

### Building permits

- **Graph shape:** `(Permit)-[:ON]->(Parcel)`, with `type`, `units`, `issued`.
- **How it loads:** permit table matched by tax key or address.
- **Question it unlocks:** "Of the lots where two units are allowed, how many were actually built that way in the last ten years?"

### Legistar zoning files and votes

- **Graph shape:** `(File)-[:REZONES]->(Parcel)`, `(File)-[:AMENDS]->(Section)`, `(Body)-[:VOTED {result}]->(File)`, `(File)-[:HAS_CONDITION]->(Condition)`.
- **How it loads:** the Legistar API, reusing the approach from the Minutes project; parcel links come from addresses in file titles and need review.
- **Question it unlocks:** "What has been decided about this lot before, and with what conditions?"

### Housing Element and Citywide Policy Plan

- **Graph shape:** `(Policy)-[:PART_OF]->(Plan)`, `(Policy)-[:SUPPORTS]->(Use)`, `(Rule)-[:IMPLEMENTS]->(Policy)` for proposed-scenario rules.
- **How it loads:** policies entered as vault notes with embeddings, the same way as area plan recommendations.
- **Question it unlocks:** "Which adopted policy does this proposed rule change implement?"

### Transit stops and routes

- **Graph shape:** `(Stop)-[:ON_ROUTE]->(Route)`, `(Parcel)-[:NEAR {meters}]->(Stop)`.
- **How it loads:** the transit agency's GTFS feed; distance computed in the build.
- **Question it unlocks:** "Which lots within a quarter mile of frequent transit allow more than two units?"

**Rule for every addition:** it ships only with a hand-checked sample of at least ten links, a line in the README naming its source and download date, and one example query.

## Functional requirements

Nine features make up the release (F1 to F8 below, F9 in the cookbook section); F1 to F4 are built first, and each has a test a reviewer can run.

| ID | Feature | Requirement | Accepted when | Tier |
| --- | --- | --- | --- | --- |
| F1 | Map | Show every covered parcel as a point, colored by allowed units under the selected scenario; search by address or tax key | Map loads in under 3 seconds locally; a searched address centers and selects the lot | Core |
| F2 | Rule path | For a selected lot, list each housing type with its status and the rules that apply, in order, each with its section number and the scenario it belongs to | Output matches a hand check for 25 lots; every row shows a section | Core |
| F3 | Reverse search | Filter lots by housing type allowed by right, vacant, city-owned, for sale, minimum lot size, and distance to a transit stop | Result count equals a direct Cypher count; ten sampled lots are correct | Core |
| F4 | What-if diff | Editing a rule note under `vault/Rule/` creates a `draft` scenario; show lots whose allowed units change, with before and after, totals by neighborhood, and the changed rule | One saved edit updates the map in under 3 seconds; the git diff for the edit is one line | Core |
| F5 | Policy link | Each proposed-scenario rule links to the Housing Element policy it implements; the diff view shows that policy beside the change | Every proposed rule has a policy or is marked "no policy linked" | Release |
| F6 | Agent access | A read-only MCP server over `store/` with setup instructions for Claude Code | A fresh Claude Code session answers three listed questions with section citations | Release |
| F7 | Plan note | A plain-language question returns the nearest area plan recommendation for the lot's neighborhood beside the zoning answer | Three test questions return a relevant recommendation with its page | Release |
| F8 | Agent panel | An in-app question box that answers with the four OpenUI components, using only query results | Works with a key; hidden without one; never shows a number that is not in a query result | Release |

**Behaviors that apply to every feature**

- Every answer names the scenario it was computed under and the MPROP download date.
- Lots in overlays or planned developments show "overlay not modeled" until overlays are loaded.
- A footer on every screen states that this is an explainer, not an official zoning determination, and links to the city's zoning page.
- The proposed scenario is labeled "illustrative" unless every value has a linked public source.

## Data, graph and agent requirements

The graph must be persistent, inspectable and rebuildable from public data with one command.

**Stores**

- `vault/`: Relate markdown-codec store holding districts, uses, rules, sections, scenarios, policies and plan recommendations. People edit it; git tracks it.
- `store/`: Relate directory store holding the vault's content plus parcels, neighborhoods, transit stops and listings. Built by `relate import`; committed to the repo.
- Both are documented in the README with their paths, as the hackathon rules require.

**Graph in the release**

| Node | Count (estimate, confirm at build) | Key relationships |
| --- | --- | --- |
| `Parcel` | Tens of thousands to about 150,000 | `IN_DISTRICT`, `IN_NEIGHBORHOOD`, `NEAR` a `Stop` |
| `District` | 16 to 18 | Target of `FOR_DISTRICT` |
| `Use` | 6 to 8 | Target of `FOR_USE` |
| `Rule` | 250 to 400 per scenario | `FOR_DISTRICT`, `FOR_USE`, `IN_SCENARIO`, `CITES`, `IMPLEMENTS` |
| `Section` | 30 to 60 | `REFERENCES` other sections |
| `Scenario` | 3 | `current`, `proposed`, `draft` |
| `Policy` | 10 to 15 | `PART_OF` the Housing Element |
| `Stop` | All stops in the transit feed | `ON_ROUTE` |
| `Neighborhood` | As in the city boundary file | Covered by an `AreaPlan` |

The full schema, vault note format and the four core queries are in the blueprint (`docs/BLUEPRINT.md`).

**Data requirements**

- D1. Every source is public, named in the README with its URL, license and download date.
- D2. Rule values are entered once, in a reviewed spreadsheet that generates the vault notes.
- D3. `make build` reproduces `store/` from raw downloads and the vault; `npm run verify` runs the core queries and checks row counts.
- D4. Embeddings use one model, bge-small-en-v1.5 at 384 dimensions, at build time and query time.
- D5. No personal data beyond what the city already publishes; owner names are not shown in the UI, only a city-owned flag.

**Agent requirements**

- A1. Agents connect through `relate serve --mcp stdio --database ./store --read-only`. No write access is offered.
- A2. The in-app agent has one tool, `run_cypher`, that checks each statement with `EXPLAIN`, refuses writes and adds a `LIMIT`.
- A3. Agent answers contain only values returned by a query and always include at least one section number.
- A4. The Relate agent skill and the schema-design, GraphRAG and query-tuning task skills are installed for development; the README tells judges how to install the core skill.

**Development requirements: how Claude Code looks up Relate**

- V1. Claude Code uses [Context7's Relate library](https://context7.com/relatedb/relate) (library ID `/relatedb/relate`) for Relate documentation and code examples, through the Context7 MCP server. On Dec 8 it held 11,891 snippets indexed from the Relate GitHub repo and was last refreshed about a week earlier.
- V2. Setup, once per machine: add the Context7 MCP server to Claude Code (`claude mcp add context7 -- npx -y @upstash/context7-mcp`; confirm the current command on Context7's setup page), then verify with a test lookup of "vector index" in `/relatedb/relate`.
- V3. The project's `CLAUDE.md` states the lookup order: the installed Relate skill and `relate agent-context` first, because they match the installed 1.5.0 binary exactly; Context7 second, for wider examples; the pages at `relatedb.ai/docs` as the tiebreaker when the two disagree.
- V4. Before writing any Relate call or Cypher feature it has not used in this repo, Claude Code looks it up instead of relying on Neo4j habits, and checks `reference/cypher/differences-from-neo4j.md` for anything that behaves differently.
- V5. Context7 serves only the latest docs with no version pin, so any snippet that fails against the installed binary is treated as version drift and re-checked against the skill's reference files.

## Cookbook requirement

**F9. Cookbook (Release tier).** The repo ships a `cookbook/` folder of recipes in the format of [Relate's own cookbook](https://relatedb.ai/cookbook/): one problem each, a small dataset, plain Cypher and a recorded result.

- **Dataset:** a sample store at `cookbook/sample-store/` covering one neighborhood (about 2,000 parcels) with the full law graph, small enough to read and commit.
- **Format:** one markdown file per recipe with the question, the graph pattern in one sentence, the Cypher, the recorded result and a "why a graph" note.
- **Checked in CI:** `npm run verify` runs every recipe against the sample store in GitHub Actions and fails if a recorded result no longer matches.
- **Accepted when:** the release recipes pass in CI, each runs by pasting into the `relate` CLI, and the README links to the folder.
- **Not in scope:** running recipes live in the browser on WebAssembly.

| # | Recipe | Level | Tier |
| --- | --- | --- | --- |
| 1 | What can be built on this lot? Walk parcel, district, rules, sections | Beginner | Release |
| 2 | Find every lot where a housing type is allowed without a hearing | Beginner | Release |
| 3 | Change one number in the law and count the lots it affects | Intermediate | Release |
| 4 | Buildable, buyable and near a bus stop: for-sale lots plus distance in meters | Intermediate | Release |
| 5 | Edit the law in markdown and see the graph change | Beginner | Release |
| 6 | Ask in plain words, get the cited section: search, then follow to the lot's rules | Advanced | Release |
| 7 | Which adopted policy does this proposed rule implement? | Intermediate | Release |
| 8 | Combine neighboring lots to meet a minimum size | Advanced | Release |
| 9 | What was allowed here before? Rules with effective dates | Advanced | After the hackathon |

**To confirm on Tuesday:** whether Relate has built-in point and distance functions, as its "what's nearby?" recipe suggests. If it does, recipe 4 and the transit link compute distance in Cypher instead of in the Python build.

## Quality requirements

Accuracy and reproducibility outrank features: a wrong rule or a repo that will not run costs more than a missing screen.

| Area | Requirement |
| --- | --- |
| Accuracy | Every rule value is read against the code table by a second pass before the video is recorded; 25 lots are checked end to end |
| Traceability | No answer appears without a section number, a scenario name and a data date |
| Reproducibility | Core screens run from a fresh clone with no API key, no account and no network beyond the basemap |
| Performance | Click-a-lot under 1 second; diff across all parcels under 3 seconds; app start under 10 seconds |
| Memory | Resident memory measured after load and stated in the README; hosted demo sized from that number |
| Safety | The app opens `store/` read-only; only the draft-scenario watcher writes; `relate serve` is never exposed publicly |
| Neutrality | Copy describes effects ("lots affected"), never merit ("better", "worse"); both scenarios are shown with equal weight |
| Accessibility | Map colors pass a color-blind check; every map result is also available as a list |
| Repo size | No committed file over 100 MB; if the store is larger, commit a subset and document the full build |
| License | Code under an open license; data sources credited; city data used under its stated terms |

**Disclosure.** The README states that the author sits on the City Plan Commission, that the project is personal and unofficial, and that it takes no position on pending legislation.

## Open questions

Seven questions are open; the first four block work on Tuesday or Wednesday.

- [ ] **Proposed scenario values.** Are the proposed zoning changes published as specific numbers that can be entered, or only as descriptions? If only descriptions, the scenario is labeled illustrative.
- [ ] **Lots for sale.** Where is the current list of city-owned lots for sale and tax-foreclosed properties, in what format, and does it carry tax keys?
- [ ] **Transit feed.** Confirm the county transit system's GTFS download and its terms of use.
- [ ] **MPROP columns.** Confirm the exact fields for zoning, lot area, land use, owner and unit count, and how vacant land is coded.
- [ ] **Commission role.** Is there any city ethics guidance on a commissioner publishing an explainer about legislation that may come before the commission? Worth a quick check with the City Attorney's office or commission staff before the video goes public.
- [ ] **Lot width.** MPROP may not carry frontage; decide whether to estimate it from polygons or leave the lot-width rule out of the unit calculation.
- [ ] **Name.** "By Right" is a working title; check for an existing product with that name before submitting.

## Sources

- [Relate by Neo4j Hackathon rules and judging](https://relate.devpost.com/)
- Relate docs: [agent skill reference](https://relatedb.ai/docs/reference/cli/skill.md), [skill file](https://relatedb.ai/skill.md), [Node guide](https://relatedb.ai/docs/guides/embed/node.md), [import reference](https://relatedb.ai/docs/reference/cli/import.md), [markdown vault](https://relatedb.ai/docs/guides/storage/obsidian-vault.md), [limitations](https://relatedb.ai/docs/reference/limitations)
- City of Milwaukee: [MPROP](https://data.milwaukee.gov/dataset/mprop), [zoning code](https://city.milwaukee.gov/zoningcode), [area plans](https://city.milwaukee.gov/AreaPlans), [Housing Element](https://city.milwaukee.gov/ImageLibrary/Groups/cityDCD/planning/plans/Growing-MKE/Housing-Element---FINAL-PLAN---web.pdf)
- Urban Milwaukee, [Milwaukee Takes Next Step in Zoning Overhaul](https://urbanmilwaukee.com/2026/11/13/milwaukee-takes-next-step-in-zoning-overhaul/), Nov 13, 2026
