# Milestone 3: Map and Rule Path Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open the app, see every residential lot on a map, click or search one, and read its rule path with section numbers in under 1 second (PRD F1, F2).

**Architecture:** Next.js route handlers open `store/` read-only through one shared handle and run Cypher with `queryAsync`. All query logic lives in one file of pure functions that take a `run(cypher, params)` function, so the same code is tested with Node's built-in test runner against the real store. The browser gets lot points as compact rows, draws them with MapLibre, and asks for one lot's rule path on click.

**Tech Stack:** Next.js 16.5.1 (App Router, Cache Components on), React 19, TypeScript, `@relate/relate` 1.6.0, `maplibre-gl` 6.21, OpenFreeMap basemap (keyless), Tailwind 4 (present; mockup styles are inline), `node --test` (no test dependency).

**Spec:** `docs/PRD.md` F1, F2, "Behaviors that apply to every feature", quality table; `docs/mockups/Main.dc.html` and `docs/mockups/README.md` (source of truth for layout, labels, colors); `docs/BLUEPRINT.md` Architecture; decisions 002, 004, 005, 007, 008, 009.

**Approval:** Tarik said "go" on Dec 9 after being told this plan would be written and built straight through.

## Global Constraints

- The app opens `store/` read-only. `@relate/relate` is used only in route handlers; every database route starts with `await connection()`; `queryAsync` only.
- Never show a bracketed placeholder and never replace one with an invented value. A value the graph does not hold is stated as not held.
- Every answer shows a section number, the scenario name and the MPROP download date. The footer on every screen says this is an explainer, not an official zoning determination, and links to the city's zoning code.
- Copy describes effects, never merit. No owner names.
- Colors: ink `#1B1F23`, muted `#56606B`, ground `#F6F6F3`, lines `#DDE1E4`, blue `#1B58B8`, light blue `#6C9FE6`, grey `#A9B1B9`. Fonts: Inter for text, Space Grotesk for headings.
- Use names are the code's own (decision in Milestone 1), not the mockup's short forms.
- Dates shown come from the store, not from a file beside it.

## Rulings made while planning (Claude's; each reversible)

1. **Map colors mean "most housing the zone permits outright"**, not "units allowed per lot". Three classes from the checked use rules: single-family only, two-family, multi-family. A use marked limited does not count as outright. Cost if wrong: the map differs from the PRD's wording; a per-lot unit count needs Tarik to say which rules combine.
2. **Units arithmetic is shown as arithmetic.** Where the zone has a lot-area-per-unit rule and the lot has an area, the panel shows "lot area ÷ lot area per unit = N" and says other rules are not modeled. Where either is missing, it says which.
3. **No verdict on minimum lot size.** The panel shows the zone's minimum beside the lot's area and does not label the lot as meeting or failing it, because proration and existing-lot exceptions are not modeled.
4. **Controls for screens not yet built are left out** (What-if button; Find lots, What-if, Ask, Cookbook nav items) and added by the milestone that builds each.
5. **Native form elements, no HeroUI yet.** The mockup is plain inputs, a select and buttons; the component library is added when a screen needs one.
6. **Permits appear on the lot panel** as "Permits issued at this address", with the date the permit data ends (decision 009).

## Review Focus

1. A tax key that does not exist, or is not 10 digits, returns a clear "not found", not a crash. Test in Task 2.
2. A lot with no lot area (condo, blank) shows its rules without any arithmetic. Test in Task 2.
3. A district with no per-unit rule (RS1) shows that plainly. Test in Task 2.
4. A search with quotes or Cypher in it is passed as a parameter and cannot change the query. Test in Task 2.
5. The store changing on disk (a rebuild) is picked up without restarting the app. Test in Task 3.

## File Structure

| File | Responsibility |
| --- | --- |
| `scripts/build_store.py` | Also writes `Source` nodes (MPROP date, permit dates) |
| `app/lib/queries.ts` | `scenarios`, `sources`, `districtClasses`, `lotPoints`, `rulePath`, `searchLots`; no imports from the app |
| `app/lib/queries.test.ts` | Tests against the real `store/` and the checked sheet |
| `app/lib/db.ts` | One shared read-only handle; reopens when `store/manifest.json` changes |
| `app/app/api/{meta,points,lot,search}/route.ts` | Thin handlers: validate input, call a query, return JSON |
| `app/app/page.tsx`, `layout.tsx`, `globals.css` | Shell, fonts, base colors |
| `app/components/{Explorer,Header,MapView,LotPanel,GraphPeek,Footer}.tsx` | The screen, matching `Main.dc.html` |

---

### Task 1: Dates live in the store

- [ ] Failing store test: `MATCH (s:Source)` returns `mprop` with `downloaded = 2026-12-08` and `permits` with `downloaded` and `through` equal to the build report.
- [ ] `build_store.py` writes `data/build/sources.csv` and imports it as `Source`. Rebuild, suite green, commit.

### Task 2: Queries

**Interfaces — Produces** (all take `run: (cypher: string, params?: Record<string, unknown>) => Promise<Row[]>`):
`scenarios(run): Promise<string[]>`; `sources(run): Promise<Record<string, {downloaded: string; through?: string}>>`; `lotPoints(run, scenario): Promise<{classes: Record<string, 1|2|3>; rows: [taxkey: string, lon: number, lat: number, district: string][]}>`; `rulePath(run, taxkey, scenario): Promise<RulePath | null>`; `searchLots(run, q): Promise<{taxkey: string; address: string; district: string; lat: number; lon: number}[]>` (at most 8).

- [ ] Failing tests (`node --test`): rule path for the five known lots equals the checked sheet (status, value, page, sections, condition); every rule row has a section; unknown and malformed tax keys return `null`; a condo lot returns `lotArea: null` and `unitsByArea: null`; RS1 returns `perUnit: null`; `lotPoints` returns the report's parcel count with classes derived the same way from the sheet; search finds a known lot by tax key and by the start of its address, case-insensitively; a search string containing `'}) DETACH DELETE` returns no rows and the parcel count is unchanged; rule path answers in under 1 second.
- [ ] Implement. Commit.

### Task 3: Database handle and routes

- [ ] Failing test: `handleFor(path)` returns the same handle twice, and a new one after the manifest's modified time changes.
- [ ] Implement `db.ts` and the four routes. `npm run build`. Start the built app, call each route with `curl`, record times. Commit.

### Task 4: The screen

- [ ] Build the components to match `Main.dc.html`: header (title, nav, search, scenario), map with legend and selected-lot label, details panel (selected lot; 1 Parcel; 2 District; 3 Rules that apply; 4 Where it says so; permits), Show the graph, footer.
- [ ] Open it in a browser, select a lot by click and by search, compare with the mockup, measure click-to-answer and map load. Fix what differs. Commit.

### Task 5: CI, status, review

- [ ] Add `npm test` to the workflow. Update `docs/STATUS.md` with measured times and what is not modeled. Push, confirm the run. Final review; fix Critical and Important findings test-first.
