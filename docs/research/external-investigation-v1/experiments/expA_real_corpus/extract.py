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
import hashlib
import json
import sys

from music21 import chord, corpus, note

PPQ = 480


def select():
    """Deterministic selection. Returns (corpus label, music21 path) pairs."""
    picks = []
    for p in sorted(map(str, corpus.getComposer("bach"))):
        picks.append(("bach-chorales", p))
    pal = sorted(map(str, corpus.getComposer("palestrina")))
    # Deterministic sample of 80 Palestrina movements by hash order.
    pal.sort(key=lambda s: hashlib.sha256(s.encode()).hexdigest())
    picks += [("palestrina", p) for p in pal[:80]]
    for p in sorted(map(str, corpus.getComposer("monteverdi"))):
        picks.append(("monteverdi", p))
    for p in sorted(map(str, corpus.getComposer("josquin"))):
        picks.append(("josquin", p))
    for c in ("haydn", "mozart", "beethoven"):
        for p in sorted(map(str, corpus.getComposer(c))):
            picks.append(("quartets", p))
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


def main(out):
    with open(out, "w") as fh:
        for label, path in select():
            try:
                events, parts, reason = extract(path)
            except Exception as exc:  # parsing failure is recorded, not hidden
                events, parts, reason = [], 0, f"parse error: {type(exc).__name__}"
            if label == "bach-chorales" and parts != 4 and not reason:
                reason = f"{parts} parts, not a four-part chorale"
            if parts < 2 and not reason:
                reason = "fewer than two parts"
            ident = path.split("music21/corpus/")[-1]
            fh.write(json.dumps({"id": ident, "corpus": label, "ppq": PPQ, "parts": parts,
                                 "excluded": reason, "events": events}) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
