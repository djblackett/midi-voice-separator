"""Simulated correction effort (brief section 9). For each flagged window, a musician either
  manual:  finds and fixes every error themselves: cost c_find + 1 per error;
  queue:   reviews the window's proposals in descending probability while p >= stop (one action each;
           an accepted correct proposal fixes an error), then fixes what is left manually;
  hinted:  for each remaining missing note gives an onset+range hint (1 action) and reviews the single
           best candidate (1 action); if wrong, fixes it manually.
Costs are assumptions, not measurements; c_find is varied. Run: python -I effort.py"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, pandas as pd
import trlib as T
C = os.path.join(T.ROOT, "cache")
out = {}
for src in ("bp", "corrupt", "tk"):
    pr = pickle.load(open(os.path.join(C, f"probs_{src}.pkl"), "rb"))
    feats = pickle.load(open(os.path.join(C, f"feat_{src}.pkl"), "rb"))
    wins = [w for x in feats for w in x["wins"]]
    res = {}
    for c_find in (1, 2, 4):
        for stop in (0.5, 0.8):
            man = q = 0.0
            for w in wins:
                errs = w["n_fn"] + w["n_fp"]
                a = pr["add"][(pr["add"].pid == w["pid"]) & (pr["add"].wi == w["wi"])][["p_acbp", "label"]]
                r = pr["rem"][(pr["rem"].pid == w["pid"]) & (pr["rem"].wi == w["wi"])][["p_acbp", "label"]]
                qq = pd.concat([a, r])
                qq = qq[qq.p_acbp >= stop]
                fixed = int(qq.label.sum())
                man += errs * (c_find + 1)
                q += len(qq) + (errs - fixed) * (c_find + 1)
            res[f"c_find={c_find},stop={stop}"] = dict(manual_actions=man, queue_actions=q, ratio=round(q / max(1, man), 3))
    out[src] = res
json.dump(out, open(os.path.join(T.ROOT, "results", "refine", "effort_simulation.json"), "w"), indent=1)
print(json.dumps(out, indent=1))
