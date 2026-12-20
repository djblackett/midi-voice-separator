"""V2: V1's unchanged pipeline and V1's classifiers (trained on pieces 0-7 only) applied to the 8 new pieces.
Gives a true held-out V1 baseline. Run: python -I v1_on_new_pieces.py -> ../v2/results/audit/v1_on_new_pieces.json"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import trlib as T
from analyze import feature_sets, build
from audit_v1 import me, f1, boot
C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(T.ROOT, "v2", "results", "audit")
P2 = {p["pid"]: p for p in pickle.load(open(os.path.join(C, "passages_v2.pkl"), "rb"))}
R = {}
for src in ("bp", "corrupt", "tk"):
    old = pickle.load(open(os.path.join(C, f"feat_{src}.pkl"), "rb"))
    new = pickle.load(open(os.path.join(C, f"feat_v2_{src}.pkl"), "rb"))
    out = {}
    probs = {}
    for kind in ("add", "rem"):
        tr = pd.DataFrame([r for x in old for r in x[kind]])
        te = pd.DataFrame([r for x in new for r in x[kind]])
        feats = feature_sets(kind)["acoustic+bp"]
        m = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=2000))
        m.fit(np.nan_to_num(tr[feats].values.astype(float)), tr.label.values)
        te["p"] = m.predict_proba(np.nan_to_num(te[feats].values.astype(float)))[:, 1]
        probs[kind] = te
        if 0 < te.label.sum() < len(te):
            out[f"{kind}_auc_held_out"] = round(float(roc_auc_score(te.label, te.p)), 3)
    rows, cov = [], [0, 0]
    for x in new:
        pid = x["wins"][0]["pid"]
        gt, inp = P2[pid]["gt"], list(x["inp"])
        est = [n for n in inp if not any(w["w0"] <= n[0] < w["w1"] and w["n_fn"] + w["n_fp"] > 0 for w in x["wins"])]
        for w in x["wins"]:
            if w["n_fn"] + w["n_fp"] > 0:
                a, r = probs["add"], probs["rem"]
                est += build(w, a[(a.pid == pid) & (a.wi == w["wi"])], r[(r.pid == pid) & (r.wi == w["wi"])])
        m0, m1 = me(gt, inp), me(gt, sorted(est))
        rows.append(dict(piece=P2[pid]["piece"], ng=len(gt), ne=len(inp), tp=m0["m"], ne2=len(est), tp2=m1["m"]))
        hit = {i for i, _ in m0["pairs"]} if m0["m"] else set()
        for i, g in enumerate(gt):
            if i in hit:
                continue
            cov[1] += 1
            cov[0] += any(a["pitch_midi"] == g[2] and abs(a["on"] - g[0]) <= 0.05 for a in x["add"])
    d = pd.DataFrame(rows)
    d2 = d.rename(columns={"ne": "ne_in", "tp": "tp_in"}).rename(columns={"ne2": "ne", "tp2": "tp"})
    out.update(input_F1=round(f1(d.tp.sum(), d["ne"].sum(), d.ng.sum()), 3), input_ci=boot(d),
               refined_F1=round(f1(d.tp2.sum(), d.ne2.sum(), d.ng.sum()), 3), refined_ci=boot(d2),
               passages_improved=int(sum((r.tp2 / max(1, r.ne2) + r.tp2 / r.ng) > (r.tp / max(1, r.ne) + r.tp / r.ng) for r in d.itertuples())),
               of=len(d), v1_candidate_coverage_of_missing=f"{cov[0]}/{cov[1]} ({cov[0] / max(1, cov[1]):.3f})")
    R[src] = out
    print(src, out, flush=True)
json.dump(R, open(os.path.join(OUT, "v1_on_new_pieces.json"), "w"), indent=1)
