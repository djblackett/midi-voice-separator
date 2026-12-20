"""Standardised logistic-regression coefficients for the acoustic+bp models (fitted on all pieces)."""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
import analyze as A, trlib as T
out = {}
for src in ("bp", "corrupt", "corrupt_syn"):
    res = pickle.load(open(os.path.join(T.ROOT, "cache", f"feat_{src}.pkl"), "rb"))
    for kind in ("add", "rem"):
        df = pd.DataFrame([r for x in res for r in x[kind]])
        feats = A.feature_sets(kind)["acoustic+bp"]
        X = StandardScaler().fit_transform(np.nan_to_num(df[feats].values.astype(float)))
        m = LogisticRegression(max_iter=2000).fit(X, df.label.values)
        out[f"{src}:{kind}"] = dict(sorted(zip(feats, np.round(m.coef_[0], 2).tolist()), key=lambda kv: -abs(kv[1])))
json.dump(out, open(os.path.join(T.ROOT, "results", "refine", "coefficients.json"), "w"), indent=1)
for k, v in out.items(): print(k, v)
