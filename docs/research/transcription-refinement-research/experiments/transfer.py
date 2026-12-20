"""Apply evidence models trained on one input type to another (e.g. trained on corrupted MAESTRO, applied to
Transkun output). Within-source training is impossible for strong engines (too few errors). Run: python -I transfer.py"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import analyze as A, trlib as T
C = os.path.join(T.ROOT, "cache")
def load(src):
    res = pickle.load(open(os.path.join(C, f"feat_{src}.pkl"), "rb"))
    return pd.DataFrame([r for x in res for r in x["add"]]), pd.DataFrame([r for x in res for r in x["rem"]]), [w for x in res for w in x["wins"]]
out = {}
for train in ("corrupt", "bp"):
    ta, tr, _ = load(train)
    for test in ("tk", "tkdeg_reverb", "tkdeg_phone", "bp" if train == "corrupt" else "corrupt"):
        ea, er, wins = load(test)
        row = {}
        for kind, tdf, edf in (("add", ta, ea), ("rem", tr, er)):
            feats = A.feature_sets(kind)["acoustic+bp"]
            m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(np.nan_to_num(tdf[feats].values.astype(float)), tdf.label.values)
            p = m.predict_proba(np.nan_to_num(edf[feats].values.astype(float)))[:, 1]
            for thr in (0.5, 0.8):
                acc = p >= thr
                row[f"{kind}@{thr}"] = dict(accepted=int(acc.sum()), correct=int(edf.label.values[acc].sum()), positives=int(edf.label.sum()), n=int(len(edf)))
        out[f"train={train} -> test={test}"] = row
        print(train, test, row, flush=True)
json.dump(out, open(os.path.join(T.ROOT, "results", "refine", "transfer.json"), "w"), indent=1)
