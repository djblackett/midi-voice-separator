"""Asymmetric costs and an abstaining top-k view, on the held-out (eval) hypotheses.

1. Net value at the dev-derived thresholds: TP - c x FP for c = 1, 2, 5 (c = how much worse a wrong
   change is than a missed repair), per subset, kind and evidence variant. Negative means the
   variant does more harm than good at that cost ratio; abstaining (accepting nothing) scores 0.
2. Abstaining review queue: the top k suggestions per piece (k = 5, 10, 20) ranked by score, with
   the precision a musician would see if only those were shown.

Usage: python cost.py DEV_HYPS EVAL_HYPS OUTPREFIX
"""
import json
import sys
from collections import defaultdict

import numpy as np

import analyze as A

VARS = ["symbolic: heuristics + H", "symbolic + pattern: + S", "audio-assisted: + A"]
KINDS = ["delete", "octave", "merge"]


def main():
    dev, ev, out = sys.argv[1:4]
    Hd, _ = A.load(dev); He, _ = A.load(ev)
    Pd, P = A.pool(Hd), A.pool(He)
    res = {"net": [], "topk": []}
    L = ["# Asymmetric costs and abstention (held-out)", "",
         "Net value = TP - c x FP at the thresholds chosen on development data (90% precision). Zero is",
         "what an abstaining system (no suggestions) scores.", "",
         "| subset | kind | variant | TP | FP | net c=1 | net c=2 | net c=5 |", "| --- | --- | --- | --: | --: | --: | --: | --: |"]
    scores = {}
    for v in VARS:
        dsc = np.zeros(len(Pd))
        for f in range(5):
            tr = [r for r in Pd if A.fold_of(r["piece"]) != f]
            ti = [i for i, r in enumerate(Pd) if A.fold_of(r["piece"]) == f]
            dsc[ti] = A.score_variant(v, tr, [Pd[i] for i in ti])
        th = A.thresholds(Pd, dsc, lambda r: r["cond"] != "clean")
        sc = A.score_variant(v, Pd, P)
        scores[v] = sc
        for lab, sub in A.subsets("eval"):
            rs = [(r, s) for r, s in zip(P, sc) if sub(r)]
            rr, ss = A.dedupe([x[0] for x in rs], np.array([x[1] for x in rs]))
            for k in KINDS:
                sel = [r for r, s in zip(rr, ss) if r["kind"] == k and s >= th[k]]
                tp = sum(r["ok"] for r in sel); fp = len(sel) - tp
                row = {"subset": lab, "kind": k, "variant": v, "tp": tp, "fp": fp, **{f"net{c}": tp - c * fp for c in (1, 2, 5)}}
                res["net"].append(row)
                L.append(f"| {lab} | {k} | {v} | {tp} | {fp} | {row['net1']} | {row['net2']} | {row['net5']} |")
    L += ["", "## Abstaining review queue: precision of the top k suggestions per piece (delete, octave, merge)", "",
          "| subset | variant | k=5 | k=10 | k=20 |", "| --- | --- | --: | --: | --: |"]
    for v in VARS:
        sc = scores[v]
        for lab, sub in A.subsets("eval"):
            by = defaultdict(list)
            for r, s in zip(P, sc):
                if sub(r) and r["kind"] in KINDS:
                    by[(r["piece"], r["cond"], r["timbre"])].append((s, r))
            cells = []
            for k in (5, 10, 20):
                ok = n = 0
                for lst in by.values():
                    rr, ss = A.dedupe([x[1] for x in lst], np.array([x[0] for x in lst]))
                    top = np.argsort(-ss)[:k]
                    ok += sum(rr[i]["ok"] for i in top); n += len(top)
                cells.append(ok / n if n else None)
                res["topk"].append({"subset": lab, "variant": v, "k": k, "precision": ok / n if n else None, "shown": n})
            L.append(f"| {lab} | {v} | " + " | ".join("–" if c is None else f"{100 * c:.0f}%" for c in cells) + " |")
    json.dump(res, open(out + ".json", "w"), indent=1)
    open(out + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
