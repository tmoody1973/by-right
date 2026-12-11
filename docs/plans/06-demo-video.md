# Plan 06: Demo video (PRD release scope; Devpost requirement)

**Goal:** one video of two minutes or less that a contest judge can watch without a login, telling "one empty lot, four people, one graph" with recordings of the running app and saying in plain words how Relate is used.

**Source:** `docs/DEVPOST.md` checklist; contest rules (the video is the entrant's own work, third-party music and images need permission, the entry must show a running Relate integration). Film detail lives in `video/STORYLINES.md`, `video/SPEC.md`, `video/NARRATION.md`.

## Constraints

- Every picture of the app is a recording of the app running against `store/`. One drawn diagram is allowed, holding real values.
- Every number on screen or spoken has a named source in `video/SPEC.md`.
- Only Relate capabilities the project uses are shown or named.
- The what-if value is labelled an illustration, on screen and in the voice.
- The disclaimer is on every frame and is the last spoken line.
- The rule note in `vault/` is put back to its checked value after recording.
- No secret in git. The narration key stays in the git-ignored `.env.local`.

## Tasks

1. Record the screens. `video/capture/capture.mjs` drives the running app in a headless browser and writes five recordings with a timing file each. Done.
2. First cut, silent with captions. Seven scenes, one file each in `video/compositions/`. Done (108.9 s).
3. Record a real agent run for the agent scene, using the same command as `cookbook/agent-eval/run.py`, and keep its record in `video/capture/agent-run.json`. Done.
4. Add the plain-language explanation of Relate: a diagram of lot, zone, rule and section in the graph scene, and a four-row recap in the end scene. Done.
5. Narration. Script in `video/voice/lines.json`, edited with the humanize skill, recorded by `video/voice/narrate.py`. Check before recording: `python3 voice/narrate.py --check` (script matches `NARRATION.md`, lines fit their slots, pace is speakable). Done.
6. Cut the picture to the voice. Transcribe each recording, take the time of each sentence, and move each picture beat onto the sentence that names it. Done (111.8 s).
7. Check and review: `hyperframes check` with no errors, frames looked at for every changed beat, notes in `video/REVIEW.md`.
8. Render, normalise loudness, verify the file (length under 120 s, picture and sound streams present, transcript of the final sound matches the script).
9. Tarik: watch it, upload it somewhere viewable without a login, paste the link into the README and Devpost.

## Not in this plan

Music, a live deployment, and the Ask screen in the film. Each is Tarik's call.
