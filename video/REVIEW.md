# By Right demo film: review notes

Reviewed Dec 10, 2026, on the narrated cut (111.8 s). The delivery file is
`renders/by-right-demo.mp4`; renders are not committed.

## What was checked, and how

| Check | Result |
| --- | --- |
| `hyperframes check` | 0 errors in lint, runtime, layout, motion, contrast, craft and audio |
| Narration self-check, `python3 voice/narrate.py --check` | "276 words, film 111.8s: ok": the script matches `NARRATION.md`, every line fits its slot, and no line runs faster than 190 words a minute |
| Frames from the composition | 43 frames looked at across all seven scenes, including every beat that moved when the picture was cut to the voice |
| Frames from the delivery file | 12 frames pulled from the finished MP4 and looked at |
| Delivery file | 1920x1080, 30 fps, H.264 picture and AAC sound, both 111.8 s, 19.4 MB, index at the front so it starts playing before it has fully downloaded |
| Loudness | -16.0 LUFS integrated, measured on the delivery file |
| Words spoken | The delivery file's sound was transcribed on this computer with whisper.cpp (model base.en) and compared with the script |

## What the transcript check found

- Every number came back right in the per-line transcripts: 40th Street, RT4,
  2,885, 84, 362, four seconds, eight, eight, one.
- "2,885" was tested 13 ways (the recording alone and the final mix, cut at
  different points). 12 passes read "2,885". One pass over the whole film at
  once read "1,885"; that pass also garbled other words it got right when the
  same audio was cut shorter.
- "This lot" in the graph line was heard as "this law" in two takes. The line
  now says "this lot's rules", and the new take transcribes correctly.
- The last line is heard as "one graph, and one folder" where the script says
  "one graph in one folder". Nobody has judged that by ear.
- Nobody has listened to the film. A transcript confirms words. It cannot
  judge tone, pace or whether the voice sounds natural.

## Fixed during review

- The picture ran behind the voice in the hook, graph and neighbor scenes,
  because the first timing was an estimate. Every beat now sits on the measured
  time of the sentence that names it.
- The Graph recording's first shot showed the page's previous example (another
  address, 17.8 ms) for about a second before Run was pressed. The shot is now
  cropped to the question box and the Run button.
- The closing recap of how Relate is used had 2.5 s with all four rows up. A
  1.6 s pause in the narration gives it 2.9 s, and 5 s from the first row.
- Four labels were set at 24 or 26 px; all are 28 px now.
- Three captions were on screen for less time than they take to read. Two were
  shortened and the agent's answer is held longer.

## Warnings kept, and why

- The zoomed recording layer in the graph scene is reported as sitting outside
  its box. That is the zoom.
- Ten video clips are reported as starting at a time other than zero inside a
  scene. Scene-local start times are intended.
- Eight scene files are reported as holding many timed pieces. They are one
  file per scene by design.

## Known limits

- The film is silent apart from the voice. There is a stretch of about two
  seconds with no sound before the disclaimer, while the recap is on screen.
- The recap's four rows are about forty words. A slow reader will not finish
  them; the voice covers two of the four.
- In the builder scene the number 2,885 is spoken and captioned, and the map
  shows the filtered lots, but the figure itself sits in a note below the
  cropped area of the recording.
- The agent scene is typeset from a record, not filmed live (decision 016).
- Not checked: playback on a phone, playback after upload to a video site, and
  captions for viewers who cannot hear the narration beyond the short labels
  already on screen.
