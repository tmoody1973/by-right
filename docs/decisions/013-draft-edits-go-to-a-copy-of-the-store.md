# 013: Draft edits are written to a copy of the store, never the committed one

- **Decision** — The what-if watcher copies the committed store to a scratch folder when it starts, and writes draft rules only there. The app is pointed at that copy while what-if is in use.

- **Why this came up** — The what-if demo needs something to write to the graph each time a rule note is saved. The blueprint said to write the draft straight into `store/`. But `store/` is committed to git and is what judges and CI open. A graph database keeps a write log (a file recording each change), so even a draft that ends up identical to current law leaves the files different. One careless `git add` would then publish somebody's experiment as if it were the checked store.

- **Options**
  1. *Write the draft into `store/` as the blueprint says.* One store, simplest to explain. Cost: the committed store changes every time the demo runs, and the only protection is remembering not to commit it.
  2. *Write to a copy (`store.draft/`, ignored by git).* The committed store cannot be changed by the demo. Cost: 14 MB copied at start (under a second), and the app must be started pointing at the copy, so there are two start commands instead of one.
  3. *Keep the draft out of the graph and compute the difference in app code.* Nothing is written anywhere. Cost: the demo no longer shows the graph changing, which is the point of it.

- **What we chose and why** — Option 2. Claude's call, departing from the blueprint, recorded here for Tarik to overrule. The rule "only the watcher writes, and only to the draft" now holds by construction: the watcher refuses to start if pointed at the committed store.

- **What we gave up** — A single start command. The hosted copy on the web will show the What-if screen with instructions, not a live draft, because there is nobody there to edit a note. The time from saving a note to seeing the map change is about 5 seconds (measured once: 5.3 s), of which about 2.6 s is the write itself; writing in place with a long-lived writer might be faster.

- **How we'll know if this was right** — `git status` shows `store/` and `vault/` unchanged after a demo run that ended with Reset. If the 5 seconds reads as broken on camera, revisit.

- **What actually happened** —
