#!/usr/bin/env python3
"""Narration for the By Right film: Gemini 3.8 Flash TTS, one WAV per scene.

    python3 voice/narrate.py              # every scene
    python3 voice/narrate.py graph end    # only these scenes
    python3 voice/narrate.py --voices     # the women's voices Google lists
    python3 voice/narrate.py --check      # no network: script, slots and film agree
    python3 voice/narrate.py --tags       # no network: move the clips to new start times

Reads GEMINI_API_KEY from the repo's git-ignored .env.local, else from the
shell. The key is never printed or written.
The words live in voice/lines.json; NARRATION.md is the readable copy and
--check fails if the two drift apart.

Each line has a slot, the seconds its scene leaves for it. A line up to 8% too
long is sped up to fit; anything longer stops the run, so the words get trimmed
instead of the voice being rushed.
"""
import base64
import json
import math
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
VIDEO = HERE.parent
AUDIO = VIDEO / "assets" / "audio"
INDEX = VIDEO / "index.html"
API = "https://generativelanguage.googleapis.com/v1beta"
MODEL = "gemini-3.8-flash-tts"
VOICE = os.environ.get("NARRATION_VOICE", "Sulafat")
STYLE = (
    "A woman explaining something to a colleague at her desk. Warm, calm and plain. "
    "Natural conversational pace, neither slow nor rushed. Not an announcer, not an advert."
)
SPOKEN = {"RT4": "R T 4"}  # how a written token is sent to the voice
MAX_TEMPO = 1.08
TAG_START, TAG_END = "<!-- vo:start -->", "<!-- vo:end -->"


def lines():
    return json.loads((HERE / "lines.json").read_text())


def spoken(text):
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    return text


def api_key() -> str:
    """The key from the repo's git-ignored .env.local when it holds one, else from the shell."""
    env_file = VIDEO.parent / ".env.local"
    if env_file.exists():
        for line in reversed(env_file.read_text().splitlines()):
            if line.startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip("\"'")
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        sys.exit("No GEMINI_API_KEY in .env.local or in this shell.")
    return key


def call(path, body=None, query=None):
    key = api_key()
    url = f"{API}/{path}" + ("?" + urllib.parse.urlencode(query, doseq=True) if query else "")
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers={"x-goog-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as res:
            return json.loads(res.read())
    except urllib.error.HTTPError as err:
        try:
            message = json.loads(err.read())["error"]["message"]
        except Exception:
            message = "(no message)"
        sys.exit(f"Google refused {path.split('?')[0]}: HTTP {err.code}: {message}")


def womens_voices():
    found = call("voices", query={"gender": "female", "type": "prebuilt", "language_code": "en-US", "page_size": 200})
    return found.get("voices", [])


def speak(text, direction=""):
    body = {
        "contents": [{"role": "user", "parts": [{"text": spoken(text), "speech_metadata": {"style": (STYLE + " " + direction).strip()}}]}],
        "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": VOICE}}},
    }
    reply = call(f"models/{MODEL}:generateContent", body)
    for part in reply.get("candidates", [{}])[0].get("content", {}).get("parts", []):
        blob = part.get("inlineData") or part.get("inline_data")
        if blob:
            return base64.b64decode(blob["data"]), blob.get("mimeType") or blob.get("mime_type") or ""
    sys.exit("Google answered without audio: " + json.dumps(reply)[:300])


def save_wav(path, audio, mime):
    if audio[:4] == b"RIFF":
        path.write_bytes(audio)
        return
    rate = int((re.search(r"rate=(\d+)", mime) or [0, 24000])[1])  # bare samples: 16-bit mono
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(audio)


def seconds(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def tempo_for(length, slot):
    """1.0 if the line fits its slot, else the speed-up that makes it fit. None if that is too much."""
    if length <= slot:
        return 1.0
    tempo = math.ceil(length / slot * 100 - 1e-9) / 100  # round up, so the sped-up line is never still too long
    return tempo if tempo <= MAX_TEMPO else None


def fit(path, slot):
    length = seconds(path)
    tempo = tempo_for(length, slot)
    if tempo is None:
        sys.exit(f"{path.name} runs {length:.1f}s but its scene leaves {slot:.1f}s. Trim the line in lines.json.")
    if tempo > 1.0:
        faster = path.with_suffix(".fit.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-filter:a", f"atempo={tempo}", str(faster)], check=True)
        faster.replace(path)
    return length, tempo, seconds(path)


def audio_tags(rows):
    return "\n".join(
        f'      <audio id="vo-{r["id"]}" class="clip" data-start="{r["start"]}" data-duration="{r["seconds"]:.2f}" '
        f'data-track-index="6" data-volume="1" src="assets/audio/vo-{r["id"]}.wav"></audio>'
        for r in rows
    )


def write_tags(rows):
    page = INDEX.read_text()
    if TAG_START not in page or TAG_END not in page:
        sys.exit(f"index.html has no {TAG_START} ... {TAG_END} block to hold the voice clips.")
    head, rest = page.split(TAG_START, 1)
    INDEX.write_text(head + TAG_START + "\n" + audio_tags(rows) + "\n      " + rest[rest.index(TAG_END):])


def check():
    """No network. The words match NARRATION.md, no line runs into the next, and every slot is speakable."""
    flat = lambda s: re.sub(r"\s+", " ", s).strip()
    readable = flat((VIDEO / "NARRATION.md").read_text())
    rows = lines()
    total = float(re.search(r'id="root"[^>]*data-duration="([\d.]+)"', INDEX.read_text())[1])
    for row, nxt in zip(rows, rows[1:] + [{"start": total}]):
        assert flat(row["text"]) in readable, f"{row['id']}: lines.json and NARRATION.md differ"
        assert row["start"] + row["slot"] <= nxt["start"], f"{row['id']}: slot runs into the next line"
        rate = len(spoken(row["text"]).split()) / row["slot"] * 60
        assert rate <= 190, f"{row['id']}: {rate:.0f} words a minute is too fast to sound natural"
        print(f"  {row['id']:9} {len(row['text'].split()):3} words in {row['slot']:4.1f}s = {rate:3.0f} words a minute")
    assert tempo_for(10, 10) == 1.0 and tempo_for(10.5, 10) == 1.05 and tempo_for(10.31, 10) == 1.04 and tempo_for(12, 10) is None
    print(f"  {sum(len(r['text'].split()) for r in rows)} words, film {total}s: ok")


def main(args):
    if "--check" in args:
        return check()
    if "--tags" in args:  # no network: new start times from lines.json, same recordings
        made = {r["id"]: r for r in json.loads((HERE / "vo.json").read_text())}
        rows = [{**made[r["id"]], "start": r["start"], "slot": r["slot"]} for r in lines() if r["id"] in made]
        late = [r["id"] for r in rows if r["seconds"] > r["slot"]]
        if late:
            sys.exit(f"these recordings no longer fit their slots: {late}")
        (HERE / "vo.json").write_text(json.dumps(rows, indent=1) + "\n")
        write_tags(rows)
        return print(f"  rewrote {len(rows)} voice clips in index.html")
    if "--voices" in args:
        for v in womens_voices():
            print(f"  {v.get('display_name') or v.get('displayName') or v.get('id')}: {v.get('description', '')[:90]}")
        return
    names = {(v.get("display_name") or v.get("displayName") or v.get("id") or "").lower() for v in womens_voices()}
    if names and VOICE.lower() not in names:
        sys.exit(f"{VOICE} is not in Google's list of women's voices. Run with --voices and set NARRATION_VOICE.")
    if not names:
        print("  warning: Google returned no voice list, so the voice's gender is unchecked")
    AUDIO.mkdir(parents=True, exist_ok=True)
    wanted = [a for a in args if not a.startswith("-")]
    report = HERE / "vo.json"
    rows = {r["id"]: r for r in (json.loads(report.read_text()) if report.exists() else [])}
    for row in lines():
        if wanted and row["id"] not in wanted:
            continue
        path = AUDIO / f"vo-{row['id']}.wav"
        audio, mime = speak(row["text"], row.get("direction", ""))
        save_wav(path, audio, mime)
        raw, tempo, final = fit(path, row["slot"])
        rows[row["id"]] = {"id": row["id"], "start": row["start"], "slot": row["slot"], "voice": VOICE, "raw_seconds": round(raw, 2), "tempo": tempo, "seconds": round(final, 2)}
        print(f"  {row['id']:9} {raw:5.1f}s spoken, slot {row['slot']:4.1f}s, tempo {tempo}")
    ordered = [rows[r["id"]] for r in lines() if r["id"] in rows]
    report.write_text(json.dumps(ordered, indent=1) + "\n")
    write_tags(ordered)
    print(f"  wrote {len(ordered)} voice clips into index.html")


if __name__ == "__main__":
    main(sys.argv[1:])
