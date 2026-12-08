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
