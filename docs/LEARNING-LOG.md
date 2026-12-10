# Learning log

Dated notes on what surprised us. Each one: what we expected, what happened, what we now believe.

## Dec 8, 2026: Milestone 0 smoke tests

**The example notes produce no connections.**
Expected: a link written as `FOR_DISTRICT: "[[District/RT4]]"` connects the rule to the district, as the templates and blueprint show.
Happened: Relate keeps it as plain text. Only a list of links becomes a connection, and mixing the two forms stops the vault from opening.
Now believe: a template is a claim until it is run. Test the smallest real example before generating hundreds of notes from it. See decision 001.

**A read-only connection is a photograph, not a window.**
Expected: an app reading beside a writer would see the writer's changes.
Happened: the handle stayed frozen at the value it saw when it opened; a fresh open saw the latest value and cost about half a second.
Now believe: "read-only beside a writer" answers "will it crash?" but not "will it be current?". Those are separate questions and both need a test. See decision 002.

**Tax keys are text, and the importer disagrees.**
Expected: a ten-digit tax key with leading zeros would load as text.
Happened: Relate's bulk import treats any all-digit ID column as a number, in CSV and Parquet alike, so `0000000042` becomes `42`. 5,835 real Milwaukee tax keys start with a zero.
Now believe: keep the ID column for joining and carry the tax key in a second column declared as text. Check the type of every identifier after a load, not just the row count.

**A passing build served a frozen answer.**
Expected: a route that reads the database runs on every request.
Happened: Next.js 16 ran the route once while building, saved the "not found" answer, and served it forever. The build was green; the app was wrong.
Now believe: "it builds" is not "it works." Start the built app and call the route. Every database route starts with `await connection()`.

**The biggest surprise was in the city's own data.**
Expected: the PRD's list of 18 residential districts covers residential Milwaukee.
Happened: district RS6, not on the list, holds 30,968 parcels, the second-largest in the city. The planning doc's district list was written before looking at the parcel file.
Now believe: count the real data before fixing scope. A scope list is a hypothesis.

**Similarity scores do not start at zero in practice.**
Expected: unrelated sentences would score near 0.5 on Relate's 0-to-1 scale.
Happened: a sentence about weather satellites scored 0.79 against one about sailing a lake and 0.78 against one about a bicycle tire. All ten test sentences share the same opening words, which pushes the scores up.
Now believe: a relevance cut-off has to be chosen by looking at real policy text, not by reasoning about the scale.

**The city portal blocked one door and left another open.**
Expected: after `curl` got "403 forbidden" from the city's pages earlier in the day, the download would need a browser or a hand-placed file.
Happened: the portal's catalog API answered and handed over direct file links.
Now believe: try the machine-readable route (the API) before assuming a site is closed to scripts.

## 2026-12-08: Lot standards are per district, not per housing type

**Expected:** one minimum lot area per housing type per district, as the blueprint's example note shows ("minimum lot area per dwelling unit for multi-family in RT4").

**What happened:** the code's design standards table (295-505-2) has one column per district and no housing-type columns. Lot area and lot width each appear twice, for "detached housing" and "attached housing". Housing types appear only in the separate use table, where columns are groups of districts.

**What we now believe:** a rule for a lot standard belongs to a district, and connecting it to a housing type is an interpretation that has to be made by a person, not by the build. The schema needs to allow a rule with no housing type.

## 2026-12-09: A column can mean two things in one file

**Expected:** the property file's lot area column is square feet for every parcel.
**What happened:** a test that compares the graph with the source found 635 lots with an area of 0. They were condo units whose "lot area" is plainly not square feet (0.03, 0.5, and for four units in five exactly 1). What it does mean is undocumented. All 3,905 condo units are affected.
**Now believe:** check a column's meaning per kind of record, not once per file. A test that recounts from the source, outside the system being tested, is what found this; a test of the code's own logic would have passed.

## 2026-12-09: Tidying up a database folder broke it

**Expected:** files named `.relate.lock` are leftovers from a running process and safe to delete before committing.
**What happened:** Relate refused to open the store: "read-only open requires an existing database". Removing each file in turn on a copy showed the lock files are how Relate recognises a store.
**Now believe:** do not delete files a tool wrote into its own folder without testing on a copy first. The name suggested "temporary"; the tool disagreed.

## 2026-12-09: "Best available" was the wrong map conversion

**Expected:** asking the mapping library for its best conversion from the city's 1927 survey grid would give the most accurate one.
**What happened:** its first choice was a Canadian grid that stops partway across Milwaukee; 32,396 outlines west of that line came back as "infinity". The default before that was a rough formula about 8 metres off, a lot's width, and it gave no warning in normal use.
**Now believe:** name the conversion on purpose and make the build stop when any point fails. A reviewer who had not seen the work found the 8 metres; the tests I wrote had only checked that points landed somewhere inside the city.

## 2026-12-09: The server said 7 ms; the browser said 1.4 seconds

**Expected:** if the server answers a lot's rule path in 7 ms, a click in the browser would feel instant, and tests passing meant the screen worked.
**What happened:** the first look in a real browser showed a blank map, a marker below the bottom of the window and a click that took 1,373 ms. Three separate causes, none visible to the tests: the map library's background script was never published by the build, the map had stretched to 1,650 px tall to match the panel beside it, and that oversized map kept the page too busy to handle the answer. After fixing the layout the same click took 23 ms.
**Now believe:** measure the thing the person does, in the browser, before believing a server number. And a timing taken on an overloaded laptop is a range, not a result: the same request read 1.6, 5.4 and 18.3 seconds within ten minutes.

## 2026-12-09: The citation was true and still misleading

**Expected:** showing a rule with its section numbers and its page number, all taken from checked rows, could not be wrong.
**What happened:** an independent reviewer found "s. 295-503-2, s. 295-503-1 · p. 773" on screen. Every piece was correct, but side by side they said section 295-503-2 is on page 773. It starts on 777. The page belonged to the table row, not to the sections. The same review found "Lot area not held in MPROP" on 58 lots where MPROP does hold a figure and our build had set it aside.
**Now believe:** checked facts can still add up to a false sentence. Each number on screen needs to say what it is the number of, and "we don't have it" must be worded differently from "we chose not to use it".

## 2026-12-10: Loading a second sheet of law

**What we expected:** adding commercial zones would be a data change: more rows, same code.

**What happened:** three places quietly assumed "all checked law lives in one sheet": the note builder, a test helper, and the independent count that the reverse-search test compares the graph against. The graph said 2,885 lots; the independent count said 2,435. The test went red, which is what it is for. A fourth assumption was in the map: every zone with rules permitted at least one housing type outright. LB3 permits none outright, and would have been drawn as "rules not loaded".

**What we now believe:** a count made outside the graph is only independent if it reads the same sources the graph does. And "no rule permits this outright" is a different fact from "we have no rules", and needs its own color.
