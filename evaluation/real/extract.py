"""Experiment A, step 1: extract monophonic source parts from public-domain scores
in the music21 corpus and write one JSON line per piece.

Each line: {"id", "corpus", "ppq": 480, "events": [[start, end, pitch, part], ...],
"parts": n, "excluded": null | reason}

Only the score's own part membership is used as ground truth (notated voice
identity). Ties are merged. Grace notes (zero duration) are dropped. Pieces with
chords or overlapping notes *inside* a part are marked excluded, because a
monophonic chain reference does not exist for them.

Run: python3 -I extract.py OUT.jsonl
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import csv
import hashlib
import json
import sys

from music21 import chord, corpus, note

PPQ = 480


def select():
    """Deterministic selection. Returns (corpus label, music21 path) pairs."""
    # v1 hashed absolute installation paths. Use the actual archived sample
    # and the original sorted order, independent of OS and installation root.
    root = Path(corpus.__file__).parent
    with Path(__file__).with_name("manifest.tsv").open(encoding="utf8") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    picks = []
    for row in rows:
        path = root / row["id"]
        if hashlib.sha256(path.read_bytes()).hexdigest() != row["source_sha256"]:
            raise ValueError(f"source drift at {row['id']}")
        picks.append((row["corpus"], str(path)))
    return picks


def extract(path):
    s = corpus.parse(path)
    s = s.stripTies()
    events, part_index = [], 0
    reason = None
    for part in s.parts:
        flat = part.flatten().notes
        part_events = []
        for n in flat:
            ql = float(n.duration.quarterLength)
            if ql <= 0:
                continue  # grace note
            start = round(float(n.getOffsetInHierarchy(s)) * PPQ)
            end = start + round(ql * PPQ)
            if isinstance(n, chord.Chord):
                reason = reason or "chord inside part"
                pitches = [p.midi for p in n.pitches]
            elif isinstance(n, note.Note):
                pitches = [n.pitch.midi]
            else:
                continue
            for pitch in pitches:
                part_events.append([start, end, pitch, part_index])
        part_events.sort()
        for a, b in zip(part_events, part_events[1:]):
            if b[0] < a[1]:
                reason = reason or "overlap inside part"
                break
        if part_events:
            events += part_events
            part_index += 1
    return events, part_index, reason


def piece(pair):
    label, path = pair
    ident = Path(path).relative_to(Path(corpus.__file__).parent).as_posix()
    try:
        events, parts, reason = extract(path)
    except Exception as exc:  # parsing failure is recorded, not hidden
        events, parts, reason = [], 0, f"parse error: {type(exc).__name__}"
    if label == "bach-chorales" and parts != 4 and not reason:
        reason = f"{parts} parts, not a four-part chorale"
    if parts < 2 and not reason:
        reason = "fewer than two parts"
    return {"id": ident, "corpus": label, "ppq": PPQ, "parts": parts,
            "excluded": reason, "events": events}


def main(out):
    with ProcessPoolExecutor(max_workers=3) as pool, open(out, "w", newline="\n") as fh:
        for row in pool.map(piece, select()):
            print(json.dumps(row), file=fh, flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
