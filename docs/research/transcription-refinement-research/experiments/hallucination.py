"""Experiment S: does symbolic context invent notes that were never played? (brief section 8)

Salamander renderings in which we control what was played. In each passage we pick "expected" notes
(pitch class present in the surrounding harmony and the same pitch repeated nearby), and split them into
  OMITTED  removed from the audio AND from the transcription (the performer really did not play them;
           the transcription is right). A symbolic generator proposes them as candidates anyway.
  MISSING  present in the audio but removed from the transcription (true transcription errors).
Both kinds look equally plausible symbolically. A policy that accepts OMITTED notes is hallucinating.

Policies, with classifiers trained on Experiment R's corrupt_syn features from the other pieces:
  acoustic          acoustic+bp model alone, accept p >= 0.5
  symbolic_evidence logit(p_acoustic) + logit(p_symbolic) (symbolic model treated as independent evidence)
  context_in_model  acoustic+bp+symbolic model (context as features learned from data)
  symbolic_prior    rank by p_symbolic but accept only if p_acoustic >= 0.5 (context directs search only)
Run: python -I hallucination.py
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json
import os
import pickle
import sys
import warnings

warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pandas as pd
from scipy.special import expit, logit
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import trlib as T
import refine
import analyze as A

C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(T.ROOT, "results", "hallucination")
os.makedirs(OUT, exist_ok=True)


def expected_notes(gt):
    out = []
    for i, n in enumerate(gt):
        on, off, p, v = n
        near = [m for j, m in enumerate(gt) if j != i and abs(m[0] - on) <= 1.0]
        rep = sum(1 for m in near if m[2] == p) + sum(1 for m in gt if m is not n and m[2] == p and abs(m[0] - on) <= 2.0)
        pc = any(m[2] % 12 == p % 12 and m[2] != p for m in near)
        if rep >= 1 and pc and 0.6 <= on <= 14.4:
            out.append(i)
    return out


def main():
    P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    train = pickle.load(open(os.path.join(C, "feat_corrupt_syn.pkl"), "rb"))
    tr_add = pd.DataFrame([r for x in train for r in x["add"]])
    fs = A.feature_sets("add")
    rng = np.random.default_rng(7)
    rows = []
    for p in P:
        gt = p["gt"]
        exp_idx = expected_notes(gt)
        rng.shuffle(exp_idx)
        k = min(len(exp_idx) // 2, 6)
        omitted = [gt[i] for i in exp_idx[:k]]
        missing = [gt[i] for i in exp_idx[k:2 * k]]
        played = [n for n in gt if n not in omitted]
        x = T.render(played, 15.5)[: len(p["syn"])]
        x = x / (np.abs(x).max() + 1e-9) * 0.8
        _, raw = T.basic_pitch(x, return_raw=True)
        inp = [n for n in played if n not in missing]
        cands = [(n[0], n[1], n[2]) for n in omitted + missing]
        ov = dict(x=x, gt=played, inp=inp, raw_note=raw["note"], raw_on=raw["onset"], kind="hall_" + p["pid"],
                  extra_cands=cands)
        r = refine.process(p, "hall", {}, {}, override=ov)
        df = pd.DataFrame(r["add"])
        if df.empty:
            continue
        # tag the planted candidates
        def tag(row):
            for n in omitted:
                if n[2] == row.pitch_midi and abs(n[0] - row.on) <= 0.05:
                    return "omitted"
            for n in missing:
                if n[2] == row.pitch_midi and abs(n[0] - row.on) <= 0.05:
                    return "missing"
            return "other"
        df["kind"] = df.apply(tag, axis=1)
        trn = tr_add[tr_add.piece != p["piece"]]
        for name in ("acoustic+bp", "symbolic_only", "acoustic+bp+symbolic"):
            feats = [f for f in fs[name]]
            m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
            m.fit(np.nan_to_num(trn[feats].values.astype(float)), trn.label.values)
            df["p_" + name] = m.predict_proba(np.nan_to_num(df[feats].values.astype(float)))[:, 1]
        base = trn.label.mean()
        lp = logit(np.clip(df["p_acoustic+bp"], 1e-4, 1 - 1e-4)) + logit(np.clip(df["p_symbolic_only"], 1e-4, 1 - 1e-4)) - logit(base)
        df["p_symbolic_evidence"] = expit(lp)
        df["pid"] = p["pid"]
        rows.append(df)
        print(p["pid"], "omitted", len(omitted), "missing", len(missing), "cands", len(df), flush=True)
    D = pd.concat(rows)
    D.to_pickle(os.path.join(C, "hallucination.pkl"))
    res = {}
    pol = {"acoustic": D["p_acoustic+bp"] >= 0.5,
           "symbolic_evidence": D["p_symbolic_evidence"] >= 0.5,
           "context_in_model": D["p_acoustic+bp+symbolic"] >= 0.5,
           "symbolic_prior(search only)": D["p_acoustic+bp"] >= 0.5,
           "symbolic_alone": D["p_symbolic_only"] >= 0.5}
    for name, acc in pol.items():
        r = {}
        for kind in ("omitted", "missing", "other"):
            m = D.kind == kind
            r[kind] = dict(n=int(m.sum()), accepted=int((acc & m).sum()), rate=round(float(acc[m].mean()), 3) if m.any() else None)
        res[name] = r
    # mean scores
    sc = {}
    for kind in ("omitted", "missing", "other"):
        m = D.kind == kind
        sc[kind] = {c: round(float(D.loc[m, c].mean()), 3) for c in ["p_acoustic+bp", "p_symbolic_only", "p_acoustic+bp+symbolic", "p_symbolic_evidence"]}
    # with the symbolic prior used only to order a top-k search: precision of top-3 per window
    topk = {}
    for col in ("p_symbolic_only", "p_acoustic+bp"):
        hits, tot = 0, 0
        for (pid, wi), g in D.groupby(["pid", "wi"]):
            g = g.sort_values(col, ascending=False).head(3)
            g = g[g["p_acoustic+bp"] >= 0.5]
            hits += int((g.kind == "missing").sum())
            tot += len(g)
        topk[col] = dict(accepted=tot, true_missing=hits)
    res["mean_scores"] = sc
    res["top3_per_window_with_acoustic_gate"] = topk
    json.dump(res, open(os.path.join(OUT, "hallucination_results.json"), "w"), indent=1)
    print(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
