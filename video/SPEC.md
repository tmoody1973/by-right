# By Right demo film: spec

Storyline A from `STORYLINES.md`. 1920x1080, 30 fps, 111.8 s. Narrated, with
one caption line per beat. No music.

## Look

The film uses the app's own look so that footage and titles read as one thing.

| Thing | Value |
| --- | --- |
| Ground | `#f6f6f3`, top 850 px of the frame |
| Foot | `#1b1f23`, bottom 230 px: one caption line, then the footer strip |
| Ink / muted | `#1b1f23` / `#56606b` |
| Blue | `#1b58b8` (one use per title card), light blue `#6c9fe6` on dark cards |
| Orange | `#d9730d`, only for the edited value (600) |
| Display type | Space Grotesk 500/600, 88 to 250 px, tracking -0.03 to -0.045 em |
| Captions | Inter 600, 46 px, one line, left edge 192 px |
| Code | JetBrains Mono 500, 28 to 60 px |
| Footer strip | Inter 400, 28 px, `#a9b1b9` |

No title or label drawn by the film is smaller than 28 px.

Banned: gradients, glows, drop-shadowed text, emoji, stock imagery, drawn
mock-ups of the app (every app picture is a recording of it), centred titles,
captions that judge the law ("better", "fix", "should").

## Motion

- Captions: 0.2 s blur-in, 0.18 s blur-out. Held at least 0.5 s plus 0.3 s a
  word. With the voice carrying the sentence, captions are short labels.
- Title words: 0.16 s each, 0.07 s apart. Numbers: rise 46 to 60 px, `expo.out`.
- Person cards: a dark panel wipes in from the left in 0.5 s (`power2.inOut`)
  and out to the right in 0.45 s (`power3.in`). Each of those scenes starts
  0.5 s before the last one ends so the wipe covers the join.
- Camera on footage: the recording sits on an untimed wrapper that is scaled
  and moved, 0.7 s per move, `power2.inOut`. No CSS filters on footage.
- Other joins are hard cuts (hook to graph, agent to end).
- Each picture beat is placed on the sentence that names it. The sentence
  times come from a transcript of the recorded narration, not from an estimate.

## Shots

Times are on the whole film. Footage is in `assets/footage/`, recorded by
`capture/capture.mjs` from the app running on this machine against `store/`.

| Time | Scene | What is on screen | Caption |
| --- | --- | --- | --- |
| 0.0 | hook | `lot.mp4` from 8.9 s: the map flies from the city to the lot | 2120 N 40th Street, Milwaukee / An empty lot. The City lists it for sale. |
| 6.0 | hook | "Four people have a question about it." | Neighbor. Builder. Council member. AI agent. |
| 8.5 | hook | p. 773, 777, 784 with their section numbers | Three sections, starting on these printed pages |
| 12.9 | graph | "By Right puts that law in a graph" | Milwaukee's housing zoning law, joined to every lot |
| 15.8 | graph | A drawn diagram, "Things, and the links between them": a lot, its zone, a rule, the section, joined by "is in", "has", "cites". Each box holds this lot's real value | What a graph is / Real values for this lot, read from the graph |
| 23.7 | graph | `graph.mp4` from 4.24 s: the query holding this lot's tax key, Run pressed at 25.1, the same four-step path drawn by the app, then the readout "7.3 ms in Relate" | Relate follows the same links / 7 milliseconds, with no database server |
| 30.1 | graph | "The whole graph is one folder", `store/`, 14 MB, committed to git, 159,940 lots, 232 rules, 52 zones | Clone the repo and the graph is already there |
| 34.2 | neighbor | card "1 of 4 · A neighbor: What could be built next door?" then `lot.mp4`: search, lot panel, rules | Search the address / Zone RT4. Vacant, city-owned, on the City's for-sale list. / Single-family and two-family: permitted, with section and page |
| 46.6 | builder | card "2 of 4 · A builder: Where else could a duplex go?" then `find.mp4`: Two-family, Vacant and City-owned already chosen; "Listed for sale by the City" ticked at 58.0; "84 lots match" | The same path, walked backward / 2,885 vacant, city-owned lots permit a two-family home / 84 of them are on the City's for-sale list |
| 61.7 | council | card "3 of 4 · A council member: Which lots would one change reach?" then the rule note as it is in `vault/`, value 1200 struck at 68.6, 600 beside it | Rules are text notes. Relate reads them as a graph. / Change one number. An illustration, not a City proposal. |
| 70.9 | council | `whatif.mp4`: "No edits yet", then "One edit, 362 lots change", then lots affected and unit arithmetic | Save. A draft copy, rebuilt in about 4 seconds. / 362 lots change. The committed graph is never written. / Unit arithmetic on those lots: 2,701 becomes 5,548 |
| 81.0 | agent | card "4 of 4 · An AI agent: Does it know the answer?" then the command that serves the folder | The same folder, served read-only |
| 86.2 | agent | A recorded run, set as text: the question, two of the three queries the agent wrote, its answer citing s. 295-503-1, and "Recorded Dec 10, 2026 · Claude Sonnet 5.5 · 4 calls to Relate · 7.5 s" | A recorded run: the agent's own queries, then its answer |
| 93.6 | agent | "Eight zoning questions with known answers. Rerun it: `cookbook/agent-eval/run.py`", then 8 of 8 with the graph, 1 of 8 without | Eight questions with known answers. Same model both times. / Without the graph: one right out of eight |
| 99.0 | end | "One lot. Four people. One graph." then "How By Right uses Relate" in four rows: runs inside the app; the graph is one folder; rules are text notes; an AI agent reads it too | The same graph answered all four |
| 107.5 | end | The name, "Built on Relate", the repo address | Open source. The graph is in the repo, at store/ |

The footer strip is on every frame: "Explainer, not an official zoning
determination", the scenario ("current law", or "draft vs. current law" from
70.9 to 81.5) and "MPROP downloaded Dec 8, 2026".

## Where each number comes from

| On screen or spoken | Source |
| --- | --- |
| 2120 N 40th St, RT4, vacant, city-owned, on the for-sale list | Lot screen in the recording, read from `store/`; the panel says the City's list was read Dec 9, 2026 |
| p. 773, 777, 784 and their sections | `MATCH (s:Section) RETURN s.name, s.page` on `store/`, run Dec 10, 2026. Each is the page its section starts on |
| Diagram: RT4, "Two-family: permitted", s. 295-503-1, printed p. 773 | The same values the Lot screen shows for this lot in the recording |
| 159,940 lots, 232 rules, 52 zones | node counts in `store/` |
| 7.3 ms | the Graph screen's own readout in the recording, one run. The run before it in the same recording took 17.8 ms |
| 14 MB | sum of file sizes in `store/`: 14.04 million bytes |
| 2,885 and 84 lots | Find screen in the recording. 2,885 appears in the panel's own note below the filters; 84 in the result heading |
| 1200, page 786, s. 295-505-2 | `vault/Rule/RM4-min-lot-area-per-unit-sf.md`, unchanged |
| 600 | an illustration typed for the film, labelled as such on screen and in the app |
| 362 lots; 2,701 to 5,548 | What-if screen in the recording |
| about 4 seconds | the draft watcher's log: "Draft updated from 232 rule notes in 4046 ms" |
| The agent's question, queries and answer; 4 calls; 7.5 s; Claude Sonnet 5.5 | `capture/agent-run.json`, a run made Dec 10, 2026 with the command `cookbook/agent-eval/run.py` uses |
| 8 of 8, 1 of 8 | `cookbook/agent-eval/results.md` |
| the agent command | `.mcp.json` in the repo |

## Edits to the footage, stated plainly

- The search in the neighbor scene plays at double speed between the pick and
  the map settling, then cuts twice to later points of the same recording.
- The builder scene holds the recording's first frame for 5.4 s while the
  voice sets up the question, then plays the tick at normal speed and cuts to
  the scrolled result.
- The Graph recording plays at normal speed. Its first shot is cropped to the
  question box and the Run button, because the page still shows its previous
  example underneath until Run is pressed.
- In the council scene the wait between saving the note and the page showing
  the result is cut. In this recording the page showed the change 9.4 s after
  the save; the rebuild itself took 4.0 s by the watcher's log, and the page
  checks for a new draft on a timer. The caption and the voice give the
  rebuild time.
- A cursor is drawn by the capture script, because a headless browser has none.
- The agent run is shown as typeset text, not as a screen recording. The text
  is copied from the run's record. Long query lines are wrapped, and the second
  of its three queries (it listed every section and use) is left out for room;
  the panel says "2 of 3".
- The diagram in the graph scene is drawn for the film. It is the one picture
  that is not a recording, and every value in it is this lot's real value.
- The Ask screen was recorded (`ask.mp4`) and left out for length.

## Sound

- Narration: AI-generated speech from Google's Gemini 3.8 Flash TTS (model id
  `gemini-3.8-flash-tts`), prebuilt voice "Sulafat". The script is
  `voice/lines.json`; `NARRATION.md` holds the same text with the editing
  notes. `voice/narrate.py` makes the recordings and writes the audio clips
  into `index.html`.
- Each line is its own recording, placed at the scene's start plus 0.4 s.
- One audio edit: a 1.6 s pause was inserted into the last line at an existing
  silence, before the disclaimer, so the recap card can be read. The untouched
  recording is `voice/takes/vo-end.raw.wav`.
- The final file's loudness is normalised to about -16 LUFS (a standard level
  for online video).
- No music and no sound effects. Third-party music needs permission under the
  contest rules, and none was sourced.

## Not in the film, on purpose

Relate capabilities the project does not use: multi-agent transactions, the
single-file and in-memory modes, Bolt, pulling from Neo4j, WebAssembly. Vector
search is used by the Ask screen, which was cut for length, so the film does
not claim it.
