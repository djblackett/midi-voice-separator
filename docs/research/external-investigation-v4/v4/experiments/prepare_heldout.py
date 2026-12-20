"""V4 held-out evaluation material: music21 10.5.2 corpus families never parsed in V1-V3 and not
reserved by the repository (reserved: corelli, ciconia, lusitano, schumann_clara, joplin; trecento is
avoided because it contains Ciconia works; schumann_robert/opus48no2 is dropped because it is the
same score as dichterliebe_no2). Events are [start, end, pitch, part] in ticks (480 PPQ),
ties stripped, chords split into notes of the same part, first QUARTERS quarters only.
Usage: python prepare_heldout.py OUT.jsonl IDS.txt [quarters]"""
import json
import sys

from music21 import corpus

FILES = ["handel/rinaldo/Lascia_chio_pianga.mxl", "schubert/Lindenbaum.xml", "schumann_robert/dichterliebe_no2.xml", "schumann_robert/opus41no1/movement2.mxl",
         "schumann_robert/opus41no1/movement3.mxl", "schumann_robert/opus41no1/movement4.mxl",
         "schumann_robert/opus41no1/movement5.mxl", "cpebach/h186.mxl", "verdi/laDonnaEMobile.mxl",
         "weber/concertino_clarinet.mxl", "beach/prayer_of_a_tired_child.musicxml"]


def events(score, limit_q):
    ev = []
    for pi, part in enumerate(score.parts):
        for n in part.stripTies().flatten().notes:
            on = float(n.offset)
            if on >= limit_q:
                continue
            dur = float(n.quarterLength)
            if dur <= 0:
                continue
            pitches = [p.midi for p in (n.pitches if n.isChord else [n.pitch])]
            for p in pitches:
                ev.append([round(on * 480), round(min(on + dur, limit_q) * 480), int(p), pi])
    ev.sort(key=lambda e: (e[0], e[2], e[3]))
    # drop exact duplicates (unisons in the same part)
    out, seen = [], set()
    for e in ev:
        k = (e[0], e[2], e[3])
        if k not in seen:
            seen.add(k); out.append(e)
    return out


def main(out, ids, quarters="96"):
    q = float(quarters)
    with open(out, "w") as f, open(ids, "w") as g:
        for path in FILES:
            s = corpus.parse(path)
            ev = events(s, q)
            pid = "heldout/" + path
            f.write(json.dumps({"id": pid, "corpus": path.split("/")[0], "events": ev, "parts": len(s.parts)}) + "\n")
            g.write(pid + "\n")
            print(pid, len(ev), "notes", len(s.parts), "parts", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
