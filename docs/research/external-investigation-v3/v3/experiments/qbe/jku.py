"""Load JKU-PDD (Aug 2013) polyphonic pieces and pattern annotations.

The dataset is NOT redistributed with this package. See v3/04-datasets-and-licensing.md for
acquisition. Pass the path of the `groundTruth` folder.

Piece CSV columns: onset (quarters), MIDI pitch, morphetic pitch, duration (quarters), staff.
Occurrence CSV columns: onset, MIDI pitch. Annotator folders follow the dataset readme for the
polyphonic task (barlowAndMorgenstern originals are excluded).
"""
import csv
import os

PIECES = {
    "bachBWV889Fg": "wtc2f20.csv",
    "beethovenOp2No1Mvt3": "sonata01-3.csv",
    "chopinOp24No4": "mazurka24-4.csv",
    "gibbonsSilverSwan1612": "silverswan.csv",
    "mozartK282Mvt2": "sonata04-2.csv",
}
ANNOTATORS = {"barlowAndMorgensternRevised", "bruhn", "schoenberg", "sectionalRepetitions", "tomCollins", "tomCollinsMisc"}


def load_piece(root, name):
    path = os.path.join(root, name, "polyphonic", "csv", PIECES[name])
    rows = []
    for r in csv.reader(open(path)):
        if not r:
            continue
        on, mp, morph, dur, staff = (float(x) for x in r[:5])
        rows.append((on, on + dur, int(round(mp)), int(round(morph)), int(staff)))
    return rows


def load_patterns(root, name):
    base = os.path.join(root, name, "polyphonic", "repeatedPatterns")
    pats = []
    for ann in sorted(os.listdir(base)):
        if ann not in ANNOTATORS:
            continue
        for pat in sorted(os.listdir(os.path.join(base, ann))):
            occdir = os.path.join(base, ann, pat, "occurrences", "csv")
            if not os.path.isdir(occdir):
                continue
            occs = []
            for f in sorted(os.listdir(occdir), key=lambda s: int("".join(c for c in s if c.isdigit()) or 0)):
                if not f.endswith(".csv") or f.startswith("."):
                    continue
                pts = []
                for r in csv.reader(open(os.path.join(occdir, f))):
                    if r:
                        pts.append((float(r[0]), int(round(float(r[1])))))
                occs.append((f, pts))
            pats.append({"id": f"{name}/{ann}/{pat}", "annotator": ann, "occurrences": occs})
    return pats
