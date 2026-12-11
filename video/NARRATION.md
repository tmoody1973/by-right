# By Right demo film — narration

Voice: Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`), one woman's voice, calm
and plain, the way a colleague would walk someone through a screen. One audio
file per scene, made by `voice/narrate.py`, so each scene is fitted to its own
line.

Every number below is on screen when it is spoken; sources are in `SPEC.md`.
The narration says what the rules say and what the software does. It does not
say whether a rule is good.

## Final script (after the humanize pass)

The words the voice is sent live in `voice/lines.json`, with each line's start
time and the seconds its scene leaves for it. This is the readable copy;
`python3 voice/narrate.py --check` fails if the two differ.

**1. Hook**
This is an empty lot on North 40th Street in Milwaukee, and the City has it up
for sale. Four people have a question about it. The answers are spread over
three sections of the zoning code.

**2. Graph**
By Right puts that law into a graph: things, and the links between them. This
lot sits in a zone, the zone has rules, and each rule points to the section it
came from. Ask about this lot's rules and it follows those links in
milliseconds. All of it runs on Relate, a graph database that lives inside the
app as one folder, with no server.

**3. Neighbor**
A neighbor wants to know what could be built next door. Search the address and
it comes back as zone RT4. Single-family and two-family homes are permitted,
each with its section and page.

**4. Builder**
A builder asks where else a duplex could go. That's the same path, walked
backward. 2,885 vacant, city-owned lots permit a two-family home, and 84 of
them are on the City's for-sale list.

**5. Council member**
A council member asks which lots one change would reach. Each rule is a text
note. Change one number, as an illustration, and Relate rebuilds a draft copy
in about four seconds. 362 lots change, and the real graph stays as it was.

**6. AI agent**
Then the AI agent. Relate serves it that same folder, read-only. It writes its
own queries, runs them on the graph, and answers with the section number. On
eight test questions the model got eight right with the graph, and one without.

**7. End**
One lot, four people, one graph in one folder, built on Relate. By Right is an
explainer, not an official zoning determination.

## What the humanize pass changed

- Stacked fragments joined into spoken sentences: "No server." became a clause
  of the sentence about Relate; "Without it, one." became "and one without";
  "The real graph is never touched" (no one doing the touching) became "the
  real graph stays as it was".
- Commands with no subject given one, or turned into something a person would
  say aloud: "Search the address: zone RT4" became "Search the address and it
  comes back as zone RT4".
- Sentence lengths now run from 4 to 24 words instead of a steady 8 to 12.
- Nothing was added that is not in the first draft: same numbers, same names,
  same claims. No dashes.
- After the pass, two sentences in the graph scene swapped places so the voice
  follows the picture (the query runs on screen before the folder is shown),
  and "It runs on Relate" became "All of it runs on Relate" so "it" is clear.
- "Ask about this lot" became "Ask about this lot's rules" after a transcript
  of the recording twice heard "this law" there. The added word is what the
  query on screen does: it returns the lot's rules.
- Kept on purpose: the closing "one lot, four people, one graph", because it
  is the film's own framing, and the disclaimer wording.

## The recordings

- Model `gemini-3.8-flash-tts`, prebuilt voice "Sulafat", one recording per
  scene. This is AI-generated speech in a stock voice.
- The hook and graph lines carry an extra direction ("Take your time: about
  160 words a minute, with a clear beat between sentences") because their first
  takes ran faster than the picture could follow.
- Every recording was transcribed on this computer with whisper.cpp to check
  the words and to get the time of each sentence. The picture is cut to those
  times.
- One audio edit: a 1.6 s pause inserted into the last line at 6.44 s, inside
  an existing silence before the disclaimer. The untouched take is
  `voice/takes/vo-end.raw.wav`.
- The transcript of the last line reads "one graph, and one folder" where the
  script says "one graph in one folder". Not judged by ear yet.

## Pronunciation, as sent to the voice

`voice/narrate.py` sends "R T 4" for RT4 and leaves the numbers as digits.
