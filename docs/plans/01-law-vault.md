# Milestone 1: Law Vault Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the residential zoning tables into a reviewed spreadsheet, then into a committed vault of notes that Relate reads as a graph, and prove the rule path is right for five real lots.

**Architecture:** Claude extracts the two code tables from the PDF and drafts rows into review sheets. Tarik checks every row against the page. A generator writes one note per checked row, with links in list form. A validator refuses any malformed note before Relate sees it. Tests open the vault read-only and compare what the graph returns with the checked sheet.

**Tech Stack:** Python 3.11 (`.venv`, uv), pandas, pdfplumber, pytest (new), Relate 1.6.0 CLI and `relate-db`.

**Spec:** `docs/HANDOFF.md` ("How each document is processed", Milestone 1 row), `docs/BLUEPRINT.md` ("Graph schema", query 1), `docs/PRD.md` (F2), decisions 001, 003, 004, `CLAUDE.md`.

## Global Constraints

- Never invent, estimate or fill in a zoning value, policy wording or page number. Blank plus a `note` is correct; a guess is not.
- Only rows with `checked = yes` in `data/review/*.csv` become vault notes.
- Every rule carries a section number and a page.
- Links in frontmatter are lists, even with one item (decision 001).
- Districts in scope: RS1 to RS6, RT1 to RT4, RM1 to RM7, RO1, RO2 (decision 003 adds RS6).
- Lot width is recorded as a rule; nothing tests a parcel against it (decision 004).
- Metrics in scope: use status, lot area, lot area per unit, lot width. Setbacks, height, coverage and parking are not modeled.
- Commit `vault/` before Relate first opens it. Tests open it with `--read-only` only.
- Order of work: RT and RM districts first, then RS, then RO.
- No scripted download that disguises itself to get past a refusal. If a city file cannot be fetched plainly, Tarik places it in `data/raw/city/`.

## Review Focus

1. A row with a blank `value` must never become a note with `value: 0` or an empty number. Test in Task 3.
2. A use or district name with a space, slash or capital (for example "Two-family") must produce a file name and a link that match exactly. Test in Task 3.
3. A table cell with a footnote or a condition (corner lots, "per unit after the first") must be drafted blank with a note, not as the plain number. Checked by Tarik in Tasks 2 and 5; the generator test in Task 3 covers the blank.
4. Running the generator twice must give byte-identical notes, and removing `checked = yes` from a row must remove its note. Test in Task 3.
5. One note with a single-value link must stop the build with a message naming the file, before Relate opens the vault. Test in Task 4.

## File Structure

| File | Responsibility |
| --- | --- |
| `data/review/rules-current.csv` | One row per rule value, drafted by Claude, checked by Tarik |
| `data/review/sections.csv` (new) | `section,title,summary,page,note,checked` |
| `data/review/uses.csv` (new) | `use,definition,section,page,note,checked` |
| `scripts/vault_build.py` | Checked rows in, notes out. No Relate calls. |
| `scripts/vault_check.py` | Validates note files (link form, required keys) before Relate opens them |
| `tests/test_vault_build.py`, `tests/test_vault_check.py`, `tests/test_vault_graph.py` | Unit tests on fixtures; graph tests on the real vault |
| `tests/fixtures/` | Fake rows with obviously fake values (`value: 1234`, district `TESTD`) |
| `vault/{District,Use,Scenario,Section,Rule}/` | Generated notes, committed |
| `.github/workflows/ci.yml` | Runs pytest and the app build on push and pull request |

---

### Task 1: Get the code PDFs and show the raw tables

**Files:** Create (ignored): `data/raw/city/zoning-ch295-sub5.pdf`, `zoning-ch295-sub2.pdf`. Modify: `data/raw/city/SOURCES.md`.

- [ ] **Step 1:** Tarik saves Subchapter 5 and Subchapter 2 from https://city.milwaukee.gov/zoningcode into `data/raw/city/` under those names and gives the exact URL of each.
- [ ] **Step 2:** Record size, SHA-256, date and URL in `SOURCES.md` rows 4 and 5. Confirm each is a PDF with `file`.
- [ ] **Step 3:** With `.venv/bin/python -I` and pdfplumber, find the pages holding tables 295-503-1 (uses) and 295-505-2 (design standards). Write each page's raw text and `extract_tables()` output to the scratchpad and print them. Record the PDF page and the printed page number for each, and whether they differ.
- [ ] **Step 4:** List, from the tables as printed: the district column headings, the residential use row names, and the row names for lot area, lot area per dwelling unit and lot width. If RS6 or any in-scope district is missing from a table, stop and tell Tarik.

Expected: both tables located; row and column names quoted exactly as printed. No row is drafted yet.

### Task 2: Draft RT and RM rows, then stop for review

**Files:** Modify: `data/review/rules-current.csv`. Create: `data/review/uses.csv`, `data/review/sections.csv`.

- [ ] **Step 1:** Draft one row per (district, use) cell of table 295-503-1 for RT1 to RT4 and RM1 to RM7: `kind = use`, `status` = one of `permitted`, `limited`, `special`, `prohibited` mapped from the table's own letter code, with the code's legend quoted in `note` on the first row that uses each letter. A letter the legend does not define is left blank with a note.
- [ ] **Step 2:** Draft one row per in-scope cell of table 295-505-2 for the same districts: `kind = dimension`, `metric` = `min_lot_area_sf`, `min_lot_area_per_unit_sf` or `min_lot_width_ft`, `unit` = `sf` or `ft`. A cell with a footnote, a range, a condition or "none" gets a blank `value` and a `note` quoting the cell.
- [ ] **Step 3:** Every row gets `section` and `page`. `checked` is left empty on every row.
- [ ] **Step 4:** Draft `uses.csv` (the code's definition of each housing type, quoted, from Subchapter 2, with page) and `sections.csv` (number, title as printed, a two-sentence summary, page) for the sections the rows cite.
- [ ] **Step 5:** Print row counts per district and per metric, and the count of blank values. Commit `docs: draft RT and RM rule rows for review`.
- [ ] **Step 6: Checkpoint.** Stop. Tarik edits the sheets and sets `checked = yes`. Work on Task 3 continues meanwhile, on fixtures only.

### Task 3: The note generator

**Files:** Create: `scripts/vault_build.py`, `tests/test_vault_build.py`, `tests/fixtures/rules.csv`, `tests/fixtures/sections.csv`, `tests/fixtures/uses.csv`. Modify: `.venv` (add `pytest`, `pyyaml`).

**Interfaces — Produces:**
- `build(review_dir: Path, vault_dir: Path, scenario: str = "current") -> dict[str, int]` returns note counts per folder; writes only rows with `checked == "yes"` (case and spaces ignored); deletes notes under `vault_dir/Rule` it would not write.
- `rule_name(district: str, use: str, kind: str, metric: str, scenario: str) -> str`, for example `RT4-multi-family-lot-area-per-unit`; `-<scenario>` is appended when the scenario is not `current`.
- Note frontmatter for a rule: `kind`, `status` or `metric` + `value` + `unit`, `page`, then `FOR_DISTRICT`, `FOR_USE`, `IN_SCENARIO`, `CITES`, each a one-item list of `"[[Folder/Name]]"`.

- [ ] **Step 1: Write the failing tests** (pytest, fixtures only):
  - `test_only_checked_rows_become_notes`: 3 fixture rows, 2 checked, gives 2 files in `Rule/`.
  - `test_links_are_lists`: parsed frontmatter of a rule note has `FOR_DISTRICT == ["[[District/TESTD]]"]`, likewise the other three.
  - `test_blank_value_is_refused`: a checked dimension row with blank `value` raises `ValueError` naming the row; no note is written.
  - `test_missing_section_or_page_is_refused`: raises `ValueError`.
  - `test_use_row_has_status_and_no_value`: no `value` or `metric` key in a use rule's frontmatter.
  - `test_value_is_a_number`: `value: 1234` parses as `int`.
  - `test_names_with_spaces_and_capitals`: use "Test Use" gives link `[[Use/Test Use]]` and file `Use/Test Use.md`; rule file name is lower-case with hyphens.
  - `test_referenced_notes_exist`: every link target has a note in `District/`, `Use/`, `Scenario/`, `Section/`.
  - `test_idempotent`: two runs give identical bytes.
  - `test_unchecking_removes_note`: rerun after clearing `checked` deletes that rule note.
  - `test_unknown_status_is_refused`: a status outside the four raises `ValueError`.
- [ ] **Step 2:** Run `.venv/bin/pytest tests/test_vault_build.py -q`. Expected: all fail, "No module named vault_build" or "build not defined".
- [ ] **Step 3:** Implement `scripts/vault_build.py`. Standard library `csv` plus `yaml.safe_dump` for frontmatter; rows processed in sorted order.
- [ ] **Step 4:** Run the tests. Expected: 11 passed.
- [ ] **Step 5:** Commit `feat: generate vault notes from checked review rows`.

### Task 4: The note validator

**Files:** Create: `scripts/vault_check.py`, `tests/test_vault_check.py`.

**Interfaces — Produces:** `check(vault_dir: Path) -> list[str]` returns one message per problem, each starting with the file path; the command-line form exits 1 if the list is not empty.

- [ ] **Step 1: Failing tests:** `test_single_value_link_is_reported` (a note with `CITES: "[[Section/000-000-0]]"` gives one message naming the file and key); `test_dangling_link_is_reported` (a link whose target note does not exist); `test_rule_missing_a_link_key_is_reported`; `test_clean_vault_passes` (output of Task 3 on fixtures gives `[]`).
- [ ] **Step 2:** Run. Expected: fail, module missing.
- [ ] **Step 3:** Implement. A key in upper case is treated as a link key.
- [ ] **Step 4:** Run. Expected: 4 passed. Commit `feat: check vault notes before relate opens them`.

### Task 5: RS and RO rows, then stop for review

**Files:** Modify: the three review sheets.

- [ ] **Step 1:** Same drafting as Task 2 for RS1 to RS6, then RO1 and RO2. Print counts and blanks. Commit `docs: draft RS and RO rule rows for review`.
- [ ] **Step 2: Checkpoint.** Stop for Tarik's check.

### Task 6: Generate, commit and read the real vault

**Files:** Create: `vault/**`, `tests/test_vault_graph.py`.

- [ ] **Step 1:** After the RT and RM rows are checked: `python scripts/vault_build.py data/review vault` then `python scripts/vault_check.py vault`. Expected: exit 0.
- [ ] **Step 2:** `git add vault && git commit -m "feat: law vault for RT and RM districts"` **before** any Relate command touches it.
- [ ] **Step 3: Failing tests first**, in `tests/test_vault_graph.py`, each opening `vault/` with `relate.connect("vault", read_only=True)`:
  - `test_rule_count_matches_checked_rows`
  - `test_every_rule_has_four_links`: `MATCH (r:Rule) WHERE NOT ((r)-[:FOR_DISTRICT]->() AND (r)-[:FOR_USE]->() AND (r)-[:IN_SCENARIO]->() AND (r)-[:CITES]->()) RETURN count(r)` is 0 (decision 001's check).
  - `test_no_stub_nodes`: no node lacks `body`.
  - `test_open_changes_no_file`: `git status --porcelain vault` is empty after the tests.
- [ ] **Step 4:** Run `.venv/bin/pytest -q`. Expected: all pass. Repeat Steps 1 to 4 after Task 5's rows are checked, committing `feat: law vault adds RS and RO districts`.

### Task 7: Rule path for five known lots

**Files:** Modify: `tests/test_vault_graph.py`. Create: `tests/fixtures/known_lots.csv` (`taxkey,district,address`).

- [ ] **Step 1:** Take five lots, one each from five different districts including RT4 and RS6. Default: the lowest tax key in each district from `mprop.csv`; Tarik may substitute lots he knows. Address comes from MPROP's house number and street columns; no owner column is read.
- [ ] **Step 2: Failing test** `test_rule_path_for_known_lots`: for each lot's district, run blueprint query 1 without its parcel hop,

```cypher
MATCH (d:District {name: $district})
MATCH (r:Rule)-[:FOR_DISTRICT]->(d), (r)-[:IN_SCENARIO]->(:Scenario {name: 'current'})
MATCH (r)-[:FOR_USE]->(u:Use), (r)-[:CITES]->(s:Section)
RETURN d.name AS district, u.name AS use, r.kind AS kind, r.status AS status,
       r.metric AS metric, r.value AS value, s.name AS section
ORDER BY use, kind, metric
```

and assert the rows equal the checked rows of `rules-current.csv` for that district, value for value, and that every row has a section.
- [ ] **Step 3:** Run. Expected: pass for all five. Print the five rule paths into `docs/STATUS.md` for Tarik to read against the code.

The full query with the `Parcel` hop runs in Milestone 2, when parcels exist in the store.

### Task 8: Continuous integration

**Files:** Create: `.github/workflows/ci.yml`.

- [ ] **Step 1:** Look up current GitHub Actions syntax for `actions/checkout`, `astral-sh/setup-uv` and `actions/setup-node` through Context7 first.
- [ ] **Step 2:** One workflow, on push to `main` and on pull requests: install Python deps with uv, install the Relate CLI by the documented installer with its checksum check, run `pytest -q`, then `npm ci && npm run build` in `app/`.
- [ ] **Step 3:** Prove it: push a commit with one assertion broken, watch the run go red, revert, watch it go green. Record both run links in `docs/STATUS.md`.
- [ ] **Step 4:** Hand to Tarik: turn on branch protection for `main` requiring this check (a manual GitHub settings step).

### Task 9: Status and checkpoint

- [ ] **Step 1:** Re-run `pytest -q` and `vault_check`; paste the output into `docs/STATUS.md` with: checked rows per district, blank-with-note rows, notes per folder, the five rule paths.
- [ ] **Step 2:** Learning-log entries for any surprise. Commit, push.
- [ ] **Step 3:** Stop. Do not start Milestone 2.

## Carried forward

- Embeddings for `Section` and `Use` text are made at build time in Milestone 2, not stored in the notes.
- "City-owned": the blueprint's build step 4 says to derive it from the owner name; the MPROP documentation does not define it. Raise at Milestone 2's brainstorm.
- RB1, RB2, RED: not in scope unless Tarik says so.
- Proposed-scenario rows (`rules-proposed.csv`) are Milestone 5.
