"""Re-score Experiment S's planted candidates with a *purely* symbolic model (no candidate-source flags,
which leak acoustic evidence because planted unplayed notes were proposed only by the symbolic generator).
Reads cache/hallucination.pkl written by hallucination.py. Run: python -I hallucination_eval.py"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, pandas as pd
from scipy.special import expit, logit
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import trlib as T, analyze as A

C = os.path.join(T.ROOT, "cache")
D = pd.read_pickle(os.path.join(C, "hallucination.pkl"))
train = pickle.load(open(os.path.join(C, "feat_corrupt_syn.pkl"), "rb"))
tr = pd.DataFrame([r for x in train for r in x["add"]])
SYM = A.SYM + ["pitch"]
out_rows = []
for pid, g in D.groupby("pid"):
    piece = int(pid[0])
    trn = tr[tr.piece != piece]
    m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(trn[SYM].values, trn.label.values)
    g = g.copy()
    g["p_symbolic_pure"] = m.predict_proba(g[SYM].values)[:, 1]
    base = trn.label.mean()
    g["p_sym_evidence_pure"] = expit(logit(np.clip(g["p_acoustic+bp"], 1e-4, 1 - 1e-4)) + logit(np.clip(g["p_symbolic_pure"], 1e-4, 1 - 1e-4)) - logit(base))
    out_rows.append(g)
D = pd.concat(out_rows)
res = {}
pol = {"acoustic (p_ac>=0.5)": D["p_acoustic+bp"] >= 0.5,
       "symbolic as independent evidence (logit sum >=0.5)": D["p_sym_evidence_pure"] >= 0.5,
       "symbolic as evidence, lenient acoustic (p_ac>=0.2 and p_sym>=0.3)": (D["p_acoustic+bp"] >= 0.2) & (D["p_symbolic_pure"] >= 0.3),
       "context learned inside the model (p>=0.5)": D["p_acoustic+bp+symbolic"] >= 0.5,
       "symbolic alone (p_sym>=0.5)": D["p_symbolic_pure"] >= 0.5,
       "symbolic alone (top 30% p_sym)": D["p_symbolic_pure"] >= D["p_symbolic_pure"].quantile(0.7)}
for name, acc in pol.items():
    res[name] = {k: dict(n=int((D.kind == k).sum()), accepted=int((acc & (D.kind == k)).sum()),
                         rate=round(float(acc[D.kind == k].mean()), 3)) for k in ("omitted", "missing", "other")}
res["mean_scores"] = {k: {c: round(float(D.loc[D.kind == k, c].mean()), 3) for c in ["p_acoustic+bp", "p_symbolic_pure", "p_acoustic+bp+symbolic", "p_sym_evidence_pure"]} for k in ("omitted", "missing", "other")}
from sklearn.metrics import roc_auc_score
sub = D[D.kind.isin(["omitted", "missing"])]
res["auc_missing_vs_omitted"] = {c: round(float(roc_auc_score((sub.kind == "missing").astype(int), sub[c])), 3) for c in ["p_acoustic+bp", "p_symbolic_pure", "p_acoustic+bp+symbolic"]}
# ranking: does the symbolic prior put planted (omitted+missing) candidates near the top of each window?
rk = {}
for col in ("p_symbolic_pure", "p_acoustic+bp"):
    hits = {"omitted": 0, "missing": 0}; n = 0
    for _, g in D.groupby(["pid", "wi"]):
        top = g.sort_values(col, ascending=False).head(3)
        n += 1
        for k in hits: hits[k] += int((top.kind == k).sum())
    rk[col] = dict(windows=n, planted_omitted_in_top3=hits["omitted"], true_missing_in_top3=hits["missing"])
res["top3_by_ranking"] = rk
json.dump(res, open(os.path.join(T.ROOT, "results", "hallucination", "hallucination_pure_symbolic.json"), "w"), indent=1)
print(json.dumps(res, indent=1))
