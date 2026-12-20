"""Experiment B: does more local computation buy better decisions? (brief section 4)

Part 1 (iterations): recompute the local NMF evidence for candidate additions and removals with
5, 15, 30, 60 and 120 multiplicative-update iterations; out-of-fold AUC of the acoustic model and time.
Part 2 (joint search): in flagged windows, take the top-K candidate additions and choose a subset by
  independent   accept each with p >= 0.5 (Experiment R's acoustic+bp probability)
  greedy        forward selection on local KL loss with a per-note penalty
  beam(4)       beam search on the same objective
  exhaustive    all 2^K subsets (K <= 8), same objective
The penalty is tuned on pieces 0-3 and tested on pieces 4-7. Time per window is reported, and the
exhaustive cost is timed for K up to 12 on a few windows.
Source: "corrupt" (real MAESTRO audio, controlled errors), so labels are exact.
Run: python -I budget.py
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import itertools
import json
import os
import pickle
import sys
import time
import warnings

warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pandas as pd
import trlib as T
import refine
import analyze as A

C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(T.ROOT, "results", "budget")
os.makedirs(OUT, exist_ok=True)


def part1(P):
    out = {}
    for it in (5, 30, 120):
        refine.N_ITER = it
        rows_a, rows_r, t = [], [], 0.0
        for p in P[::4]:  # four excerpts from four pieces, to keep time down
            r = refine.process(p, "corrupt", {}, BPC)
            rows_a += r["add"]
            rows_r += r["rem"]
        a, rm = pd.DataFrame(rows_a), pd.DataFrame(rows_r)
        pa = A.oof(a, A.feature_sets("add")["nmf_dl_only"])
        pr = A.oof(rm, A.feature_sets("rem")["nmf_dl_only"])
        pa2 = A.oof(a, A.feature_sets("add")["acoustic"])
        pr2 = A.oof(rm, A.feature_sets("rem")["acoustic"])
        out[it] = dict(add_auc_dl_only=A.clf_metrics(a.label.values, pa).get("auc"),
                       rem_auc_dl_only=A.clf_metrics(rm.label.values, pr).get("auc"),
                       add_auc_acoustic=A.clf_metrics(a.label.values, pa2).get("auc"),
                       rem_auc_acoustic=A.clf_metrics(rm.label.values, pr2).get("auc"),
                       ms_per_hypothesis=round(float(pd.concat([a.t_ms, rm.t_ms]).median()), 1))
        print("iters", it, out[it], flush=True)
    refine.N_ITER = 30
    return out


BPC = {}


def window_model(p, inp):
    x = p["audio"]
    V, _ = T.pitch_spec(x)
    W, H, Hm = T.fit_passage(V, inp, "adapted")
    return V, W, H, Hm


def subset_loss(V, W, H, Hm, a, b, cands, S):
    Hm2 = Hm
    for i in S:
        c = cands[i]
        Hm2 = T.add_note_mask(Hm2, c[2], c[0], c[1])
    L, _, _ = refine.local_fit(V, W, H, Hm2, a, b)
    return L


def search(V, W, H, Hm, a, b, cands, lam, method, K, shared=None):
    """shared: dict of subset -> loss, reused across penalties (the loss does not depend on lam)."""
    idx = list(range(min(K, len(cands))))
    shared = {} if shared is None else shared
    cache = set()

    def loss(key):
        if key not in shared:
            shared[key] = subset_loss(V, W, H, Hm, a, b, cands, key)
        return shared[key]
    L0 = loss(())

    def f(S):
        key = tuple(sorted(S))
        cache.add(key)
        return loss(key) + lam * L0 * len(key)
    if method == "exhaustive":
        best = min((S for r in range(len(idx) + 1) for S in itertools.combinations(idx, r)), key=f)
        return set(best), len(cache)
    if method == "greedy":
        S, cur = (), f(())
        while True:
            opts = [(f(S + (i,)), i) for i in idx if i not in S]
            if not opts:
                break
            v, i = min(opts)
            if v >= cur:
                break
            S, cur = S + (i,), v
        return set(S), len(cache)
    if method.startswith("beam"):
        width = 4
        beam = [()]
        best = ()
        for _ in idx:
            nxt = {tuple(sorted(S + (i,))) for S in beam for i in idx if i not in S}
            if not nxt:
                break
            beam = sorted(nxt, key=f)[:width]
            if f(beam[0]) < f(best):
                best = beam[0]
            else:
                break
        return set(best), len(cache)
    raise ValueError(method)


def part2_rows(P, only=None):
    """Compute joint-search rows per passage and cache them (cache/budget/rows_<pid>.pkl)."""
    probs = pickle.load(open(os.path.join(C, "probs_corrupt.pkl"), "rb"))["add"]
    feats = pickle.load(open(os.path.join(C, "feat_corrupt.pkl"), "rb"))
    os.makedirs(os.path.join(C, "budget"), exist_ok=True)
    for x, p in zip(feats, P):
        if only is not None and p["pid"] not in only:
            continue
        out_path = os.path.join(C, "budget", f"rows_{p['pid']}.pkl")
        if os.path.exists(out_path):
            continue
        res = []
        inp = x["inp"]
        V, W, H, Hm = window_model(p, inp)
        for w in x["wins"]:
            if w["n_fn"] == 0:
                continue
            c = probs[(probs.pid == p["pid"]) & (probs.wi == w["wi"])].sort_values("p_acbp", ascending=False).head(K)
            if len(c) == 0:
                continue
            cands = [(r.on, r.off, int(r.pitch_midi), r.label, r.p_acbp) for r in c.itertuples()]
            a, b = max(0, T.t2f(w["w0"] - 0.25)), min(V.shape[1], T.t2f(w["w1"] + 0.6))
            row = dict(pid=p["pid"], piece=p["piece"], wi=w["wi"], K=len(cands), n_true=sum(c_[3] for c_ in cands),
                       independent={i for i, c_ in enumerate(cands) if c_[4] >= 0.5})
            shared = {}
            t_fit = []
            for lam in LAMS:
                for method in ("greedy", "beam4", "exhaustive"):
                    t0 = time.perf_counter()
                    n_before = len(shared)
                    S, nfits = search(V, W, H, Hm, a, b, cands, lam, method, K, shared)
                    row[(method, lam)] = (S, time.perf_counter() - t0, nfits)
            t0 = time.perf_counter()
            subset_loss(V, W, H, Hm, a, b, cands, ())
            row["one_fit_s"] = time.perf_counter() - t0
            row["labels"] = [c_[3] for c_ in cands]
            res.append(row)
        pickle.dump(res, open(out_path, "wb"))
        print("part2", p["pid"], len(res), flush=True)


LAMS = [0.0, 0.002, 0.005, 0.01, 0.02, 0.04]  # penalty per added note, as a fraction of the window's base loss
K = 8


def part2(P):
    lams, res = LAMS, []
    probs = pickle.load(open(os.path.join(C, "probs_corrupt.pkl"), "rb"))["add"]
    for p in P:
        res += pickle.load(open(os.path.join(C, "budget", f"rows_{p['pid']}.pkl"), "rb"))

    def score(rows, key):
        tp = fp = fn = 0
        for r in rows:
            S = r[key] if key == "independent" else r[key][0]
            lab = r["labels"]
            tp += sum(lab[i] for i in S)
            fp += sum(1 - lab[i] for i in S)
            fn += sum(lab) - sum(lab[i] for i in S)
        P_ = tp / max(1, tp + fp)
        R_ = tp / max(1, tp + fn)
        return dict(tp=tp, fp=fp, fn=fn, P=round(P_, 3), R=round(R_, 3), F1=round(2 * P_ * R_ / max(1e-9, P_ + R_), 3))
    dev = [r for r in res if r["piece"] < 4]
    test = [r for r in res if r["piece"] >= 4]
    out = dict(K=K, n_windows_dev=len(dev), n_windows_test=len(test), independent_test=score(test, "independent"))
    for method in ("greedy", "beam4", "exhaustive"):
        best_lam = max(lams, key=lambda l: score(dev, (method, l))["F1"])
        out[method] = dict(best_lambda_on_dev=best_lam, test=score(test, (method, best_lam)),
                           est_time_s=round(float(np.mean([r[(method, best_lam)][2] * r["one_fit_s"] for r in test])), 3),
                           mean_fits=round(float(np.mean([r[(method, best_lam)][2] for r in test])), 1),
                           by_lambda_dev={l: score(dev, (method, l))["F1"] for l in lams})
    # exhaustive scaling
    scale = {}
    feats = pickle.load(open(os.path.join(C, "feat_corrupt.pkl"), "rb"))
    x, p = feats[0], P[0]
    V, W, H, Hm = window_model(p, x["inp"])
    probs0 = probs[probs.pid == p["pid"]]
    wi = int(probs0.groupby("wi").size().idxmax())
    c = probs0[probs0.wi == wi].sort_values("p_acbp", ascending=False).head(12)
    cands = [(r.on, r.off, int(r.pitch_midi), r.label, r.p_acbp) for r in c.itertuples()]
    w0, w1 = refine.WINDOWS[wi]
    a, b = T.t2f(w0 - 0.25), T.t2f(w1 + 0.6)
    t0 = time.perf_counter()
    subset_loss(V, W, H, Hm, a, b, cands, ())
    one = time.perf_counter() - t0
    for k in (4, 6, 8, 10, 12):
        scale[k] = dict(subsets=2 ** k, est_seconds_exhaustive=round(one * 2 ** k, 2), greedy_fits_max=k * (k + 1) // 2 + 1)
    out["one_local_fit_s"] = round(one, 4)
    out["exhaustive_scaling"] = scale
    return out


def main():
    P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    global BPC
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode == "rows":
        part2_rows(P, set(sys.argv[2].split(",")))
        return
    if mode == "iters":
        bpc = os.path.join(C, "bp_crops.pkl")
        BPC = pickle.load(open(bpc, "rb")) if os.path.exists(bpc) else {}
        r1 = part1(P)
        json.dump(r1, open(os.path.join(C, "budget", "iterations.json"), "w"), indent=1)
        return
    part2_rows(P)
    r2 = part2(P)
    r1 = json.load(open(os.path.join(C, "budget", "iterations.json")))
    json.dump(dict(iterations=r1, joint_search=r2), open(os.path.join(OUT, "budget_results.json"), "w"), indent=1, default=str)
    print(json.dumps(dict(iterations=r1, joint_search=r2), indent=1, default=str))


if __name__ == "__main__":
    main()
