"""V2 experiment T, extra analyses: chance baselines, threshold-free request-level separability, per-fold
results, V1's own decision on the same target notes, and "this note might be an overtone" queries.
Run after v2_targeted.py: python -I v2_targeted_extra.py -> ../v2/results/targeted/targeted_extra.json"""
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
import v2lib as L
import v2_collect as VC
from analyze import feature_sets

OUT = os.path.join(T.ROOT, "v2", "results", "targeted")
C = os.path.join(T.ROOT, "cache")


def v1_probs():
    """V1 acoustic+bp probabilities for every V1 candidate: out-of-fold on pieces 0-7 (V1), and from a model
    trained on pieces 0-7 for pieces 8-15."""
    out = {}
    for src in ("bp", "corrupt", "tk"):
        old = pd.read_pickle(os.path.join(C, f"probs_{src}.pkl"))
        a = old["add"][["pid", "on", "pitch_midi", "p_acbp"]].rename(columns={"p_acbp": "p"})
        r = old["rem"][["pid", "on", "pitch_midi", "label", "harm_up", "p_acbp"]].rename(columns={"p_acbp": "p"})
        oldf = pickle.load(open(os.path.join(C, f"feat_{src}.pkl"), "rb"))
        newf = pickle.load(open(os.path.join(C, f"feat_v2_{src}.pkl"), "rb"))
        adds, rems = [a], [r]
        for kind, lst in (("add", adds), ("rem", rems)):
            tr = pd.DataFrame([x for f in oldf for x in f[kind]])
            te = pd.DataFrame([x for f in newf for x in f[kind]])
            feats = feature_sets(kind)["acoustic+bp"]
            m = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=2000))
            m.fit(np.nan_to_num(tr[feats].values.astype(float)), tr.label.values)
            te["p"] = m.predict_proba(np.nan_to_num(te[feats].values.astype(float)))[:, 1]
            cols = ["pid", "on", "pitch_midi", "p"] + (["label", "harm_up"] if kind == "rem" else [])
            lst.append(te[cols])
        out[src] = dict(add=pd.concat(adds), rem=pd.concat(rems))
    return out


def main():
    V1 = v1_probs()
    R = {}
    for src in ("bp", "corrupt", "tk"):
        path = os.path.join(VC.OUT, f"analysis_{src}.pkl")
        if not os.path.exists(path):
            continue
        A = pickle.load(open(path, "rb"))
        RQ = A["RQ"]
        D = {}
        chance = {}
        for row in RQ.itertuples():
            if row.pid not in D:
                D[row.pid] = pickle.load(open(os.path.join(VC.OUT, f"collect_{src}_{row.pid}.pkl"), "rb"))
        # chance: a uniformly random cell of the request is the target
        rnd = []
        for row in RQ[~RQ.is_null].itertuples():
            r = D[row.pid]["requests"][row.ri]
            t = r["meta"]["target"]
            n = len(r["cells"])
            pos = sum(1 for c in r["cells"] if c[0] == t[2] and abs(c[1] - t[0]) <= 0.05)
            rnd.append(dict(kind=row.kind, unc=row.v1_covered is False, chance=pos / max(1, n)))
        RN = pd.DataFrame(rnd)
        res = {}
        for kind in ("point", "range9", "between5", "attack", "measure", "inner"):
            tg = RQ[(RQ.kind == kind) & (RQ.v1_covered == False)]
            nl = RQ[RQ.kind == "null_" + kind]
            e = dict(n_uncovered=int(len(tg)),
                     chance_top1=round(float(RN[(RN.kind == kind) & RN.unc].chance.mean()), 3) if len(tg) else None,
                     top1=round(float(tg.top1_target.mean()), 3) if len(tg) else None)
            if len(tg) and len(nl):
                y = np.r_[np.ones(len(tg)), np.zeros(len(nl))]
                s = np.r_[tg.score.values, nl.score.values]
                e["request_auc_uncovered_target_vs_null"] = round(float(roc_auc_score(y, s)), 3)
                # only requests whose top hypothesis is the target count as recoverable
                s2 = np.r_[np.where(tg.top1_target == 1, tg.score, 0), nl.score.values]
                e["request_auc_correct_top1_vs_null"] = round(float(roc_auc_score(y, s2)), 3)
            for f in (0, 1):
                g = tg[tg.fold == f]
                e[f"fold{f}_recovered"] = round(float(g.accept_target.mean()), 3) if len(g) else None
                e[f"fold{f}_null_false_accept"] = round(float(RQ[(RQ.kind == 'null_' + kind) & (RQ.fold == f)].accept_false.mean()), 3)
            res[kind] = e
        # V1's own decision on the same (covered) targets, no hint, threshold 0.5
        v1a = V1[src]["add"]
        dec = []
        for row in RQ[(RQ.kind == "point")].itertuples():
            t = D[row.pid]["requests"][row.ri]["meta"]["target"]
            c = v1a[(v1a.pid == row.pid) & (v1a.pitch_midi == t[2]) & ((v1a.on - t[0]).abs() <= 0.05)]
            dec.append(dict(covered=row.v1_covered, v1=int(len(c) > 0 and c.p.max() >= 0.5), v2_point=int(row.accept_target)))
        DC = pd.DataFrame(dec)
        R[src] = dict(per_kind=res,
                      v1_vs_v2_on_same_targets=dict(
                          v1_recovers_without_hint_all=round(float(DC.v1.mean()), 3),
                          v1_recovers_covered=round(float(DC[DC.covered == True].v1.mean()), 3),
                          v2_point_hint_recovers_all=round(float(DC.v2_point.mean()), 3),
                          union=round(float((DC.v1 | DC.v2_point).mean()), 3), n=int(len(DC))))
        # "this note might be an overtone": removal decision for imported notes at a harmonic interval above a sounding note
        rem = V1[src]["rem"]
        h = rem[rem.harm_up > 0]
        if 0 < h.label.sum() < len(h):
            R[src]["overtone_query_v1_removal"] = dict(n=int(len(h)), false_notes=int(h.label.sum()),
                                                       auc=round(float(roc_auc_score(h.label, h.p)), 3),
                                                       removed_at_0_5=dict(correctly=int(((h.p >= 0.5) & (h.label == 1)).sum()),
                                                                           wrongly=int(((h.p >= 0.5) & (h.label == 0)).sum())),
                                                       abstain_band_0_3_to_0_7=int(((h.p > 0.3) & (h.p < 0.7)).sum()))
        print(src, json.dumps(R[src], default=float)[:3000], flush=True)
    json.dump(R, open(os.path.join(OUT, "targeted_extra.json"), "w"), indent=1, default=float)


if __name__ == "__main__":
    main()
