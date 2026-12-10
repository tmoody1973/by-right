# By Right cookbook

Recipes that answer one zoning question each, in plain Cypher, against a small sample of Milwaukee lots. The format follows [Relate's own cookbook](https://relatedb.ai/cookbook/): a question, the graph pattern, the query, the recorded result and a note on why a graph suits it.

This is an explainer, not an official zoning determination.

| # | Recipe | Level | Status |
| --- | --- | --- | --- |
| 1 | [What can be built on this lot?](01-what-can-be-built.md) | Beginner | Checked in CI |
| 2 | [Find every lot where a housing type is allowed](02-find-lots-for-a-housing-type.md) | Beginner | Checked in CI |
| 3 | [Change one number, count the lots it affects](03-change-one-number.md) | Intermediate | Checked in CI |
| 4 | [Buildable, buyable and near a place you name](04-buildable-buyable-and-near.md) | Intermediate | Checked in CI |
| 5 | [Edit the law in markdown, see the graph change](05-edit-the-law-in-markdown.md) | Beginner | Checked in CI |
| 6 | [Ask in plain words, get the cited section](06-ask-in-plain-words.md) | Advanced | Checked in CI |
| 7 | [Which policy does this proposed rule implement?](07-which-policy-a-rule-implements.md) | Intermediate | Waiting on data |
| 8 | [Combine neighboring lots to meet a minimum](08-combine-neighboring-lots.md) | Advanced | Waiting on data |
| 9 | [What was allowed here before?](09-what-was-allowed-before.md) | Advanced | Planned |

## Run a recipe

Install the `relate` command ([instructions](https://relatedb.ai/docs/)), then from the repository root:

```sh
relate --database cookbook/sample-store --read-only
```

Paste the recipe's query at the prompt. Recipe 5 opens `vault` instead of the sample store.

## The sample store

`cookbook/sample-store/` holds the whole law graph (232 rules, 27 zones with rules, 6 sections) and the 2,021 lots inside one box of the city: latitude 43.055 to 43.067, longitude -87.970 to -87.954. Fourteen of them are listed for sale by the City. No neighborhood name is claimed for the box. It is built by `scripts/build_sample.py` with the same steps as the full store; `cookbook/sample-report.json` holds its counts.

## How the results are checked

`cookbook/verify.ts` runs every recipe's query read-only and compares each cell with the table recorded in the recipe file. It runs on every push (see `.github/workflows/ci.yml`).

```sh
cd app && npm ci && npm run verify
```

A recipe marked "Waiting on data" shows its pattern and says what is missing. It carries no query result, because none can be backed yet.
