# 002: How the app sees a draft edit

**Status:** drafted Dec 8, 2026. Awaiting Tarik's call at the Milestone 0 checkpoint.

## Decision

How the web app picks up a change someone makes to the draft scenario, given that the app only ever reads the store and a separate watcher process does the writing.

## Why this came up

The product promise is "edit a rule, see the map change in under 3 seconds." The app opens the store read-only (it can look but not change anything). Relate allows one writer per store, with readers beside it.

Smoke test 4 measured what a reader actually sees. A read-only handle (the app's open connection to the store) is a frozen photograph taken at the moment it opened. While a Python writer bumped a counter every 2 seconds:

- An app that kept one handle open saw the counter stuck at 5 for the whole 30-second run. Queries took 0 to 1 ms.
- An app that opened a fresh handle on every request saw every new value (5, 8, 11, 14, 17, 20). Each open took 0.46 to 0.81 seconds on a 150,000-parcel store. (Relate's documentation says the whole graph is held in memory, which would explain the cost; the test measured the time, not the cause.)

The Node client has no "follow the writer" option. Only Relate's command-line server has one (`--read-only=live`).

If we get this wrong, either the map never changes after an edit (frozen handle), or every click on the map costs most of a second (reopening every time), which leaves little or no room under the "click answers in under 1 second" target once the store holds real data.

## Options

1. **Keep one handle for normal clicks, and reopen it only when the store has changed.** The app checks cheaply whether the watcher has written since the handle was opened and, if so, takes a new photograph. Cost: one reopen of roughly half a second after each edit (inside the 3-second budget), probably a short moment where two copies of the graph are in memory (inferred, not measured), and a small piece of "has it changed?" logic that was not tested in Milestone 0.
2. **Reopen on every request.** Cost: simplest to write, but every click pays 0.5 to 0.8 seconds before the query even starts. That is under 1 second on fake data; the real store is heavier and was not measured.
3. **Run Relate's server in live mode on this machine and have the app ask it over HTTP.** Cost: one more program to start and keep running, which works against "clone to running in under 5 minutes"; untested here; adds a network hop to every query.

A fourth path, letting the app itself write, is ruled out by a settled guardrail: the app opens the store read-only.

## What we chose and why

Tarik to decide at the checkpoint. Claude recommends option 1: it keeps clicks at about a millisecond, spends the half second only when something actually changed, and adds no extra program to run.

## What we gave up

With option 1: the simplicity of "always fresh." There is a window, between the watcher writing and the app noticing, where the app shows the old draft. And the reopen time grows with the size of the real store.

## How we'll know if this was right

In Milestone 3, with the real store: time from saving a draft edit to the map showing it is under 3 seconds, and a parcel click answers in under 1 second, both measured in the browser. If the real store's reopen takes more than about 2 seconds, option 3 is the fallback.

## What actually happened

