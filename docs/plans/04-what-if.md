# Milestone 4: What-if (edit a rule, watch the map change)

**Goal:** Tarik changes one number in a rule note, saves, and the What-if screen shows which lots' allowed unit count changed, without a rebuild.

**Spec:** `docs/PRD.md` F4 and F5; `docs/BLUEPRINT.md` "Live edit loop for the demo" and query 3; `docs/mockups/Diff.dc.html`.

## How it works, in order

1. A `draft` scenario is added to the vault and the store. It starts as an exact copy of `current`: same rules, same values, same citations.
2. A small long-running program (the watcher) notices a saved change under `vault/Rule/`.
3. It re-reads the rule notes, deletes only the `draft` scenario's rules in `store/`, and writes them again with the edited value. Nothing in `current` is touched.
4. The What-if screen asks the store for lots where the allowed unit count differs between `current` and `draft`, and draws them.
5. "Reset draft" puts the draft back to a copy of `current`.

## Global constraints

- The app opens `store/` read-only. Only the watcher writes, and only to `draft`.
- Relate allows one writer per store, so the watcher is the single writer.
- No zoning value is invented. A draft edit is typed by the person at the keyboard and the screen labels it "Draft: an illustrative edit, not a proposal by the City".
- Copy describes effects, never merit.
- Every answer carries a section number, the scenario name and the MPROP download date.
- `store/` is committed. A draft edit must never be committed by accident: the watcher resets the draft on exit and a test asserts the committed store's draft equals current.

## Tasks

| # | Task | Test that proves it |
| --- | --- | --- |
| 1 | `vault/Scenario/draft.md`; `build_store.py` writes a draft copy of every current rule | pytest: draft rule count equals current; every value equal; `current` unchanged |
| 2 | Diff query in `app/lib/queries.ts`: lots whose `floor(lot_area / per-unit area)` differs between two scenarios, only where multi-family is permitted outright and lot area is reliable | node test: current vs draft returns 0 lots on the committed store |
| 3 | Watcher `app/scripts/draft-watcher.ts`: on save, replace draft rules only | node test on a temp copy of the store: edit one note's value, run one pass, diff returns the expected lots; `current` rule values byte-identical before and after |
| 4 | App picks up the change: the read-only handle reopens when the store changes (the reopen-with-grace code from Milestone 3 already exists) | node test: second read after a watcher pass sees the new value |
| 5 | What-if screen per the mockup: changed rule, before and after, the one-line note diff, map with changed lots in orange and the rest grey, Reset draft, Export affected lots (CSV) | ego-browser run on a production build |
| 6 | Counts by neighborhood | Blocked on data, see below |
| 7 | "Policy it implements" panel | Blocked on a checked source, see below |

## Review focus (inputs most likely to bite)

- A note saved half-written or with a non-number value: the watcher refuses the pass, keeps the last good draft, and the screen says so.
- Two saves in quick succession: passes are queued, never run at the same time.
- An edit that makes the value 0 or blank: no division by zero; the lot is listed as "no checked value".
- The app reading while the watcher writes: the read either sees the old draft or the new one, never half of each.
- The watcher killed mid-write: next start rebuilds the draft from the vault.

## Blocked on Tarik

- **Neighborhoods (task 6).** No neighborhood boundaries are loaded. Needs the City's neighborhood boundary file in `data/raw/city/` and a decision record for how a lot is assigned (the lot's map point falls inside the boundary).
- **Policy panel (task 7).** No `Policy` notes exist. Needs the Housing Element PDF and a checked sheet of policy wording with page numbers.
- **`proposed` scenario.** Needs published DCD values with a source page. Until then the scenario picker offers Current law and Draft only.

## Not verified when this plan was written

How Relate 1.6.0 behaves when one process writes while another holds a read-only handle on the same directory store. Task 3 starts by testing exactly that; if it fails, the fallback is that the watcher writes a second store directory and the app switches to it.

## Rulings during execution (Dec 10)

- Task 1 dropped: the committed store carries no draft. The watcher creates it in a working copy (`store.draft/`). See decision 013.
- Task 3's unknown is answered: a read-only handle sits beside a writer on a directory store; a handle opened before the write keeps its old view, one opened after sees the draft.
- Task 4 needed no code: closing the writer rewrites the manifest, which the app already watches.
- Tasks 6 and 7 remain blocked on files.
