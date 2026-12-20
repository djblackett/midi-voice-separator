"""Diagnostic for Experiment 3: is separation limited by note-level errors or by small overlaps?
Link F1 of V2's PathCover/strict for: no repair, oracle-all repair, V2 tail trim alone, and
oracle-all + tail trim, on the held-out cases. Usage: python sep_overlap.py OUT.json"""
import json, sys
from multiprocessing import Pool
import numpy as np
import gen_hyps as G
import downstream as D
import run_b

def lf(notes, ref):
    if len(notes) < 2:
        return None
    return run_b.score(notes, run_b.path_cover(notes, soft=False), ref, set())["f1"]

def one(c):
    ref, obs, gone, *_ = G.load_case(c)
    oa, g = D.oracle(obs, ref, gone, set(D.CATEGORIES))
    r0, r1 = run_b.render(obs), run_b.render(oa)
    return {"src": c[0], "cond": c[2], "none": lf(r0, ref), "oracle_all": lf(r1, ref),
            "trim": lf(run_b.tail_trim(r0), ref), "oracle_all_trim": lf(run_b.tail_trim(r1), ref)}

if __name__ == "__main__":
    with Pool(4) as p:
        rows = p.map(one, G.cases("eval"))
    out = {}
    for key in sorted({(r["src"], r["cond"]) for r in rows}):
        rs = [r for r in rows if (r["src"], r["cond"]) == key]
        out["|".join(key)] = {k: float(np.mean([r[k] for r in rs if r[k] is not None])) for k in ("none", "oracle_all", "trim", "oracle_all_trim")}
    json.dump(out, open(sys.argv[1], "w"), indent=1)
    for k, v in out.items():
        print(k, {a: round(b, 3) for a, b in v.items()})
