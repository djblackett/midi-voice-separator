"""V2 experiment J: competing explanations (V2 brief section 9).

V1's joint search minimised reconstruction loss + a per-note penalty and did worse than independent decisions,
with exhaustive search no better than greedy. Here: is the objective or the search to blame?

For each 'measure' request ("a missing note in this bar") and each null request of the same shape (Basic Pitch
input, 32 passages) the verifier's top 6 hypotheses are taken; all 64 subsets (including the empty set,
"no correction") are scored exhaustively by
  A  V1 objective: joint local KL + lambda * L0 * |S|
  B  evidence objective: sum of verifier log-odds of the members - beta * |S| - kappa * redundancy(S),
     redundancy = (sum of single-hypothesis loss reductions - joint reduction) / L0  (energy claimed twice)
  I  independent decisions: every member with p >= threshold (no interaction)
lambda, beta, kappa are tuned on one fold of pieces and tested on the other.
Distinct interpretations: the three best subsets under B, their mutual Jaccard distance, and whether the true
subset (restricted to the 6) is among them.
Run: python -I v2_joint.py  -> ../v2/results/joint/joint_results.json
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import itertools, json, os, pickle, sys, time, warnings
from concurrent.futures import ProcessPoolExecutor
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pandas as pd
import trlib as T
import v2lib as L
import v2_collect as VC
from v2_refits import fold

OUT = os.path.join(T.ROOT, "v2", "results", "joint")
os.makedirs(OUT, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
K = 6


def job(pid):
    A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
    EV, RQ = A["EV"], A["RQ"]
    d = pickle.load(open(os.path.join(VC.OUT, f"collect_bp_{pid}.pkl"), "rb"))
    P = VC.passages()
    p = [q for q in P if q["pid"] == pid][0]
    ctx = L.Ctx(p["audio"], d["inp"], p["raw_note"], p["raw_onset"], generic=False)
    out = []
    for ri, r in enumerate(d["requests"]):
        if r["kind"] not in ("measure", "null_measure"):
            continue
        sub = EV[(EV.pid == pid) & (EV.ri == ri)].sort_values("p_full", ascending=False).head(K)
        if len(sub) < 2:
            continue
        hyps = []
        for row in sub.itertuples():
            ref = r["ref"][row.i]
            dur = max((0.15, 0.4, 1.0), key=lambda dd: ref[dd]["dl_rel_att"])
            hyps.append((int(row.p), float(row.on), float(row.on) + dur, float(row.p_full), int(row.y)))
        t0 = min(h[1] for h in hyps)
        t1 = max(h[2] for h in hyps)
        a, b = max(0, T.t2f(t0 - 0.25)), min(ctx.TT, T.t2f(min(t1, t0 + 2.4) + 0.25) + 1)
        tm = time.perf_counter()
        L0 = L.lfit_multi(ctx, [], a, b)
        single = [L0 - L.lfit_multi(ctx, [h[:3]], a, b) for h in hyps]
        subsets = []
        for k in range(len(hyps) + 1):
            for S in itertools.combinations(range(len(hyps)), k):
                LS = L.lfit_multi(ctx, [hyps[i][:3] for i in S], a, b) if S else L0
                red = (sum(single[i] for i in S) - (L0 - LS)) / (L0 + 1e-9) if S else 0.0
                subsets.append(dict(S=S, kl=LS / (L0 + 1e-9), red=red,
                                    lo=sum(np.log(hyps[i][3] / (1 - hyps[i][3] + 1e-9) + 1e-9) for i in S)))
        out.append(dict(pid=pid, piece=d["piece"], kind=r["kind"], hyps=hyps, subsets=subsets,
                        truth=tuple(i for i, h in enumerate(hyps) if h[4]), t_s=time.perf_counter() - tm,
                        n_fits=len(subsets) + len(hyps)))
    print("joint", pid, len(out), flush=True)
    return out


def choose(item, obj, lam=0.0, beta=0.0, kappa=0.0, thr=0.5):
    S = item["subsets"]
    if obj == "A":
        best = min(S, key=lambda s: s["kl"] + lam * len(s["S"]))
    elif obj == "B":
        best = max(S, key=lambda s: s["lo"] - beta * len(s["S"]) - kappa * s["red"])
    else:
        return tuple(i for i, h in enumerate(item["hyps"]) if h[3] >= thr)
    return best["S"]


def score(items, picks):
    tp = fp = fn = 0
    exact = null_ok = n_null = 0
    for it, S in zip(items, picks):
        tr = set(it["truth"])
        tp += len(tr & set(S))
        fp += len(set(S) - tr)
        fn += len(tr - set(S))
        exact += set(S) == tr
        if it["kind"] == "null_measure":
            n_null += 1
            null_ok += len(S) == 0
    P = tp / max(1, tp + fp)
    R = tp / max(1, tp + fn)
    return dict(P=round(P, 3), R=round(R, 3), F1=round(2 * P * R / (P + R), 3) if P + R else 0.0,
                exact_subset=round(exact / len(items), 3), correct_no_correction_on_nulls=f"{null_ok}/{n_null}")


DONE_MARKER = os.path.join(T.ROOT, "cache", "v2", "done_" + os.path.basename(__file__) + ".flag")


def main():
    if os.path.exists(DONE_MARKER):
        print("already done, skipping")
        return
    P = VC.passages()
    with ProcessPoolExecutor(NW) as ex:
        items = [x for xs in ex.map(job, [p["pid"] for p in P]) for x in xs]
    R = dict(n_requests=len(items), n_null=sum(it["kind"] == "null_measure" for it in items),
             true_hypotheses_in_top6=sum(len(it["truth"]) for it in items),
             exhaustive_cost=dict(fits_per_request=float(np.mean([it["n_fits"] for it in items])),
                                  seconds_per_request_median=round(float(np.median([it["t_s"] for it in items])), 3)))
    res = {}
    grids = dict(A=[dict(lam=l) for l in (0, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05)],
                 B=[dict(beta=b, kappa=k) for b in (-1, 0, 1, 2, 3) for k in (0, 5, 20, 50)],
                 I=[dict(thr=t) for t in (0.3, 0.5, 0.7, 0.8, 0.9)])
    for obj, grid in grids.items():
        picks_all = [None] * len(items)
        chosen = {}
        for f in (0, 1):
            tr = [it for it in items if fold(it["piece"]) != f]
            best = max(grid, key=lambda g: score(tr, [choose(it, obj, **g) for it in tr])["F1"] +
                       0.001 * score(tr, [choose(it, obj, **g) for it in tr])["exact_subset"])
            chosen[f"tuned_on_fold{1 - f}"] = best
            for j, it in enumerate(items):
                if fold(it["piece"]) == f:
                    picks_all[j] = choose(it, obj, **best)
        res[obj] = dict(params=chosen, held_out=score(items, picks_all))
    R["objectives"] = res
    # distinct interpretations under B with fold-tuned params
    div, truth_in3, amb = [], 0, 0
    for it in items:
        if it["kind"] != "measure":
            continue
        g = res["B"]["params"][f"tuned_on_fold{fold(it['piece'])}"] if False else None
        b = res["B"]["params"].get(f"tuned_on_fold{1 - fold(it['piece'])}", dict(beta=1, kappa=5))
        ranked = sorted(it["subsets"], key=lambda s: -(s["lo"] - b["beta"] * len(s["S"]) - b["kappa"] * s["red"]))[:3]
        sets = [set(s["S"]) for s in ranked]
        jd = [1 - len(sets[0] & s) / max(1, len(sets[0] | s)) for s in sets[1:]]
        div.append(np.mean(jd))
        truth_in3 += any(s == set(it["truth"]) for s in sets)
        amb += 1
    R["distinct_interpretations_top3_under_B"] = dict(mean_jaccard_distance_from_best=round(float(np.mean(div)), 3),
                                                      truth_subset_in_top3=f"{truth_in3}/{amb}")
    json.dump(R, open(os.path.join(OUT, "joint_results.json"), "w"), indent=1, default=float)
    print(json.dumps(R, indent=1, default=float))


if __name__ == "__main__":
    main()
    open(DONE_MARKER, "w").write("ok")
