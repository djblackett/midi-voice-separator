"""Independent diagnostics on C. Does not rerun the archived transcriber."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.optimize import linear_sum_assignment

from evaluation.real.run import lab_labels
from . import audio, historical, synthesize
from .replay import RESULTS, OUT, LAB, excerpts, pieces
from .retrieval import LAB as GRAPH, reference


def note_match(ref, trans, tolerance, offsets=False):
    """Max cardinality at exact pitch, with optional offset criterion."""
    r = np.array(ref, dtype=float)
    t = np.array(trans, dtype=float)
    distance = np.abs(r[:, None, 0] - t[None, :, 0])
    possible = (r[:, None, 2] == t[None, :, 2]) & (distance <= tolerance)
    if offsets:
        end_tol = np.maximum(48, 0.2 * (r[:, 1] - r[:, 0]))
        possible &= np.abs(r[:, None, 1] - t[None, :, 1]) <= end_tol[:, None]
    a, b = linear_sum_assignment(~possible)
    return int(possible[a, b].sum()), int((possible.sum(axis=0) > 1).sum())


def selection_counts(notes, ref):
    notes = sorted(notes, key=lambda n: n[:5])
    blind = [o[:5] for o in notes]
    events, _, systems = json.loads(subprocess.check_output(
        [LAB, "robust"], input=json.dumps(blind)+"\n", text=True))
    graph = json.loads(subprocess.check_output(
        [GRAPH], input=json.dumps([False, blind])+"\n", text=True))["strict"]
    original, gold, known = reference(ref, notes)
    row = Counter(links=original, eligible=len(gold))
    for name, labels, _ in systems:
        if name != "Global/Balanced":
            continue
        assignment = lab_labels(blind, events, labels)
        if assignment is None:
            raise ValueError("C readback changed observations")
        last, pred = {}, {}
        for i in sorted(range(len(notes)), key=lambda i: (notes[i][0], notes[i][2], notes[i][1])):
            voice = assignment[i]
            if voice in last:
                pred[last[voice]] = i
            last[voice] = i
        row["predicted"] = len(pred)
        row["predicted_known"] = sum(i in known and j in known for i, j in pred.items())
        for i, j in gold.items():
            status = "available" if j in graph[i] else "absent"
            row[status + ("_selected" if pred.get(i) == j else "_missed")] += 1
    return row


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--trans", type=Path, default=RESULTS / "expC/transcriptions.jsonl.gz")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    totals = defaultdict(Counter)
    hashes = hashlib.sha256()
    for item in excerpts(pieces(), args.trans):
        ref, timbre = item["ref"], item["timbre"]
        wave = synthesize.render(ref, timbre)
        hashes.update((wave*32767).astype("<i2").tobytes())
        tr, kinds, mapping, merged, missing = audio.align(ref, item["trans"])
        c = totals[timbre]
        c.update(k for k, _, _ in kinds)
        c.update(ref=len(ref), trans=len(tr), merged=len(merged), missing=len(missing))
        for ms in (25, 50, 100):
            matched, collisions = note_match(ref, tr, ms * 0.96)
            c[f"onset{ms}"] += matched
            c[f"multi{ms}"] += collisions
        c["offset"] += note_match(ref, tr, 48, True)[0]
        full = historical.render(audio.ladders(ref, tr, kinds, mapping)["L3-full"])
        c.update(selection_counts(full, ref))
    print("Local synthesized PCM digest", hashes.hexdigest())
    with (OUT / "audio.csv").open("w", newline="") as f:
        cols = sorted(set().union(*totals.values()))
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["timbre", *cols])
        for timbre, counts in totals.items():
            writer.writerow([timbre, *(counts[k] for k in cols)])


if __name__ == "__main__":
    main()
