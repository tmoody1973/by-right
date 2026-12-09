# Milestone 2: Parcel Build Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One command builds `store/`, the read-only graph the app queries: every residential parcel joined to its zone and that zone's checked rules.

**Architecture:** Python reads the city property file and the parcel outlines, keeps residential parcels, and writes CSVs. A second script reads the committed vault through Relate (read-only) and writes the law as CSVs. `relate import` loads both into `store/` in one pass. A last step adds map points and indexes, which import cannot create. Tests open `store/` read-only.

**Tech Stack:** Python 3.11, pandas, geopandas, pyproj, fastembed (bge-small-en-v1.5, 384 dimensions), Relate 1.6.0 CLI and `relate-db`, pytest, make.

**Spec:** `docs/BLUEPRINT.md` ("Graph schema", "Data pipeline" build steps 1 to 9), `docs/HANDOFF.md` (Milestone 2 row), decisions 003 to 007, `docs/STATUS.md` (Milestone 0 Relate findings, Milestone 1 review carry-overs).

**Approval:** Tarik said on Dec 9 to proceed on Claude's recommendations. This plan was written and executed on that go-ahead.

## Global Constraints

- Never invent a zoning value. Nothing in this milestone creates or changes a rule value.
- Owner names are never read into the build or the store. City ownership comes from the exemption code only.
- Districts in scope: RS1 to RS6, RT1 to RT4, RM1 to RM7, RO1, RO2. RB1, RB2, RED and RT5 are out.
- `store/` is built by `relate import` and opened read-only by everything else. The build is the only writer.
- Tax keys are text, 10 characters, leading zeros kept. The import ID is a separate whole number (`pid`), because Relate types an all-digit ID column as a number.
- Map points and the point and vector indexes are created after import.
- No statement touches more than 100,000 rows in a nested batch; split by district.
- Lot width is not computed (decision 004). Lot adjacency has its own later slot.
- Every count reported carries the MPROP download date (2026-12-08).

## Review Focus

1. A parcel with no outline in the map file must stay in the store with no location and be counted, not dropped. Test in Task 2.
2. A tax key with leading zeros must come back from the store as the same 10 characters. Test in Task 4.
3. A parcel with a blank or zero lot area must load with no lot area, not zero. Test in Task 2.
4. A parcel whose zoning value has stray spaces or lower case must still match its district. Test in Task 2.
5. Rebuilding must not leave an old `store/` half-replaced: build into a temporary folder and swap. Test in Task 4.

## File Structure

| File | Responsibility |
| --- | --- |
| `data/review/rules-current.csv` | Gains `condition` and `condition_section` columns, filled from text already in the checked notes |
| `scripts/vault_build.py` | A limited rule also cites its standards section and carries the quoted condition |
| `scripts/build_parcels.py` | MPROP + outlines in, `data/build/parcels.csv` and `in_district.csv` out |
| `scripts/export_law.py` | Vault (read-only) in, law node and relationship CSVs out, with embeddings for sections and uses |
| `scripts/build_store.py` | Runs `relate import` into a temporary folder, adds points and indexes, swaps it into `store/`, prints counts |
| `Makefile` | `make build`, `make test` |
| `tests/test_build_parcels.py`, `tests/test_store.py` | Unit tests on small fake frames; read-only tests on the real store |

---

### Task 1: "Limited how" reaches the graph

**Interfaces — Produces:** rule notes with `status: limited` have `condition_section` (for example `295-503-2-b-2`) in frontmatter, a second `CITES` item `[[Section/295-503-2]]`, and, when the sheet has one, a body line `Condition (s. <ref>): "<quote>"`.

- [ ] **Step 1:** Add the two columns to `rules-current.csv` with a one-off script that copies the section reference and the quoted sentence out of each limited row's existing `note`. No other cell changes; assert that. The quotes were compared word for word with the PDF in the Milestone 1 review.
- [ ] **Step 2: Failing tests:** `test_limited_rule_cites_the_standards_section_and_carries_its_condition`; `test_limited_rule_without_condition_section_is_refused`; `test_condition_on_a_rule_that_is_not_limited_is_refused`.
- [ ] **Step 3:** Implement, rebuild the vault, run `vault_check`, run the suite, commit the vault before Relate reads it.

Expected: 172 rules still; every limited rule (count printed) has two `CITES` links.

### Task 2: Parcel rows

**Interfaces — Produces:** `parcel_rows(mprop: pd.DataFrame, centroids: pd.DataFrame) -> pd.DataFrame` with columns `pid` (int, unique), `taxkey` (str, 10), `district`, `address`, `lot_area_sf` (Int64, missing when blank or zero), `land_use`, `vacant` (bool: `LAND_USE` 8880 or 8885), `city_owned` (bool: `C_A_EXM_TYPE` in the documentation's Municipal Property group: 480, 490, 500, 510, 520, 530, 540, 550, 570, 571, 660, 720, 750), `exempt_code`, `units_existing` (Int64), `lat`, `lon` (float, missing when no outline). `centroids(shp_path) -> pd.DataFrame` gives `taxkey`, `lat`, `lon` in WGS84, one row per tax key.

- [ ] **Step 1: Failing tests** on a hand-made frame of fake parcels: zoning ` rt4 ` matches RT4; `RB1` is dropped; blank and `0` lot area become missing; leading-zero tax key kept; owner columns present in the input never appear in the output; a parcel with no centroid is kept with missing `lat`; exemption 530 gives `city_owned`, 010 does not; land use 8880 gives `vacant`.
- [ ] **Step 2:** Implement. Read MPROP with `dtype=str`, only the named columns (no owner column is read from disk).
- [ ] **Step 3:** Run on the real files; print rows per district and compare with the Milestone 0 counts (138,013 total), plus vacant, city-owned, missing-location and missing-lot-area counts.

### Task 3: Law export

- [ ] **Step 1:** `export_law.py` opens `vault/` read-only, writes one node CSV per label and one relationship CSV per type with typed headers. Sections and uses get an `embedding` column from fastembed over their `body`.
- [ ] **Step 2:** Assert exported counts equal the vault's (19, 5, 3, 1, 172) and that the vault is unchanged.

### Task 4: Import, points, indexes

- [ ] **Step 1: Failing tests** in `tests/test_store.py` (read-only on `store/`): parcel count equals `parcels.csv` rows; every parcel has exactly one `IN_DISTRICT`; a leading-zero tax key reads back identical; rule count 172; the rule path for the five known lots, now starting from the parcel's tax key, equals the checked sheet; reverse search count for city-owned vacant lots where single-family is permitted equals the same count computed in pandas; the point index and both vector indexes exist; a 400 m radius query returns in under 1 second.
- [ ] **Step 2:** `build_store.py`: import into `store.tmp/`, set `location` points one district at a time, create the point index and the vector indexes on `Section.embedding` and `Use.embedding`, then replace `store/`.
- [ ] **Step 3:** `make build`; run the suite; record time, store size and counts.

### Task 5: Docs, status, commit

- [ ] **Step 1:** Update the blueprint's four queries for lot standards without a housing type (optional match), and its district and use lists (RS6; the code's use names).
- [ ] **Step 2:** `docs/STATUS.md`: counts with the MPROP date, timings, what is not modeled. Decisions 006 and 007. Learning log for surprises.
- [ ] **Step 3:** Commit `store/`, push, confirm the GitHub run. Final review. Stop before Milestone 3.

## Carried forward

- `for_sale`, transit distance, neighborhoods, overlays, adjacency: later milestones as scheduled.
- Policy and Recommendation embeddings: with those notes (Milestone 5 and the area plan slot).
- The parcel outline file has a neighborhood column; noted for the neighborhood rollup.
