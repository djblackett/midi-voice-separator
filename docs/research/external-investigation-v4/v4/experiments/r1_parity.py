"""R1 parity numbers: the symbolic variant restricted to the R1 rules (B2-merge, B5-harmony,
B7-ghost), at the dev thresholds, on held-out Basic Pitch and clean synth cases. Post-hoc
(computed after the held-out results were known). Usage: python r1_parity.py DEV EVAL OUT.json"""
import json, sys
from collections import Counter
import numpy as np
import analyze as A

def main():
    dev, ev, out = sys.argv[1:4]
    Hd, _ = A.load(dev); He, _ = A.load(ev)
    Pd, P = A.pool(Hd), A.pool(He)
    v = "symbolic: heuristics + H"
    dsc = np.zeros(len(Pd))
    for f in range(5):
        tr = [r for r in Pd if A.fold_of(r["piece"]) != f]
        ti = [i for i, r in enumerate(Pd) if A.fold_of(r["piece"]) == f]
        dsc[ti] = A.score_variant(v, tr, [Pd[i] for i in ti])
    th = A.thresholds(Pd, dsc, lambda r: r["cond"] != "clean")
    sc = A.score_variant(v, Pd, P)
    res = {}
    for lab, sub in [("Basic Pitch held-out", lambda r: r["src"] == "bp"), ("synth clean", lambda r: r["src"] == "synth" and r["cond"] == "clean")]:
        rs = [(r, s) for r, s in zip(P, sc) if sub(r) and r["source"] in ("B2-merge", "B5-harmony", "B7-ghost")]
        rr, ss = A.dedupe([x[0] for x in rs], np.array([x[1] for x in rs]))
        sel = [r for r, s in zip(rr, ss) if s >= th.get(r["kind"], float("inf"))]
        res[lab] = {"suggested": len(sel), "correct": sum(r["ok"] for r in sel),
                    "by_source": {f"{k[0]}|{k[1]}": n for k, n in Counter((r["source"], r["ok"]) for r in sel).items()}}
    json.dump(res, open(out, "w"), indent=1); print(json.dumps(res, indent=1))

if __name__ == "__main__":
    main()
