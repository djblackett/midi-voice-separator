"""V2 experiment B: where should local computation go? (V2 brief section 4)

Held-out evaluation: requests from the new pieces 8-15 (Basic Pitch input), models trained on pieces 0-7 only.
Population: 'measure' and 'attack' requests whose target was NOT proposed by V1's candidate generators, plus
null requests of the same shapes. Each configuration is run end to end (screen -> refit -> rank) and timed;
global preprocessing per recording is reported separately (it is shared by every request on that recording).

Axes: refit breadth K (how many screened cells get the expensive check), onset resolution, durations,
NMF iterations (depth), alternative templates, multi-resolution onset evidence, adaptive coarse-to-fine,
a second engine's notes as extra candidates, and refitting every cell (exhaustive breadth).
Run: python -I v2_budget.py  -> ../v2/results/budget/budget_v2_results.json
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, time, warnings
from concurrent.futures import ProcessPoolExecutor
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
from v2_refits import nms_top
from v2_targeted import G_CHEAP_V1, G_BP, G_MULTI, G_RESTRIKE, G_FIT04, G_ATT04, G_DURS, G_GEN

OUT = os.path.join(T.ROOT, "v2", "results", "budget")
os.makedirs(OUT, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
FULL = G_CHEAP_V1 + G_BP + G_MULTI + G_RESTRIKE + G_FIT04 + G_ATT04 + G_DURS + G_GEN
CFGS = {
    "screen only (no refit)": dict(K=0),
    "K=5, 1 duration, V1-like features": dict(K=5, durs=(0.4,), feats=G_CHEAP_V1 + G_BP + G_FIT04),
    "K=10, 1 duration, V1-like features": dict(K=10, durs=(0.4,), feats=G_CHEAP_V1 + G_BP + G_FIT04),
    "K=10, full": dict(K=10),
    "K=30, full (default)": dict(K=30),
    "K=60, full": dict(K=60),
    "K=120, full": dict(K=120),
    "K=30, full, 30 iterations": dict(K=30, n_iter=30),
    "K=30, full, onset step 10 ms": dict(K=30, step=0.01),
    "K=30, full, onset step 40 ms": dict(K=30, step=0.04),
    "K=30, adaptive 40 ms then 20 ms": dict(K=30, step=0.04, refine=0.02),
    "K=30, no generic templates": dict(K=30, feats=[f for f in FULL if f not in G_GEN], generic=False),
    "K=30, no multi-resolution": dict(K=30, feats=[f for f in FULL if f not in G_MULTI]),
    "K=30, single duration": dict(K=30, durs=(0.4,), feats=[f for f in FULL if f not in G_DURS]),
    "K=30 + Transkun notes as extra candidates": dict(K=30, engine=True),
    "refit every cell (exhaustive)": dict(K=100000, subset=True),
}


def train_models():
    A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
    EV = A["EV"]
    tr = EV[EV.piece < 8]
    ms = {}
    for name, c in CFGS.items():
        feats = c.get("feats", FULL)
        key = tuple(feats)
        if key not in ms:
            m = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=3000))
            m.fit(np.nan_to_num(tr[feats].values.astype(float)), tr.y.values)
            ms[key] = m
    return ms


def run(ctx, req, cheap, models, cfg, tk_notes):
    tm = time.perf_counter()
    step = cfg.get("step", 0.02)
    cells, X = L.cell_features(ctx, req["pitches"], L.grid(req["t0"], req["t1"], step))
    if not cells:
        return None
    pc = cheap.predict_proba(X)[:, 1]
    K = cfg["K"]
    if K == 0:
        j = int(np.argmax(pc))
        order = np.argsort(-pc)[:5]
        return dict(score=float(pc[j]), top=[cells[i] for i in order], t=time.perf_counter() - tm, fits=0)
    top = nms_top(cells, pc, min(K, len(cells)))
    if cfg.get("refine"):
        r = cfg["refine"]
        extra = [(p, round(on + d, 4)) for p, on in [cells[i] for i in top] for d in (-r, r)
                 if req["t0"] <= on + d <= req["t1"]]
        c2, X2 = [], []
        for p, on in extra:
            cc, xx = L.cell_features(ctx, [p], [on])
            c2 += cc
            X2 += list(xx)
        if c2:
            cells = cells + c2
            X = np.vstack([X, np.array(X2)])
            top = top + list(range(len(cells) - len(c2), len(cells)))
    if cfg.get("engine"):
        extra = [(n[2], round(n[0], 3)) for n in tk_notes if req["t0"] <= n[0] <= req["t1"] and n[2] in req["pitches"]]
        c2, X2 = [], []
        for p, on in extra:
            cc, xx = L.cell_features(ctx, [p], [on])
            c2 += cc
            X2 += list(xx)
        if c2:
            cells = cells + c2
            X = np.vstack([X, np.array(X2)])
            top = top + list(range(len(cells) - len(c2), len(cells)))
    feats = cfg.get("feats", FULL)
    m = models[tuple(feats)]
    durs = cfg.get("durs", (0.15, 0.4, 1.0))
    ci = {n: j for j, n in enumerate(L.CHEAP)}
    rows, fits = [], 0
    for i in top:
        x = {n: float(X[i, j]) for n, j in ci.items()}
        for d in durs:
            f = L.refit_feats(ctx, cells[i][0], cells[i][1], d, n_iter=cfg.get("n_iter", 5),
                              generic=(d == 0.4 and cfg.get("generic", True)))
            fits += 2 + (1 if d == 0.4 and cfg.get("generic", True) else 0)
            for k, v in f.items():
                x[f"{k}@{d}"] = v
        rows.append(x)
    P = m.predict_proba(np.nan_to_num(np.array([[r.get(k, 0.0) for k in feats] for r in rows], float)))[:, 1]
    order = np.argsort(-P)
    return dict(score=float(P[order[0]]), top=[cells[top[i]] for i in order[:5]], t=time.perf_counter() - tm, fits=fits)


def job(pid):
    d = pickle.load(open(os.path.join(VC.OUT, f"collect_bp_{pid}.pkl"), "rb"))
    P = VC.passages()
    p = [q for q in P if q["pid"] == pid][0]
    cheap = pickle.load(open(os.path.join(VC.OUT, "cheap_models.pkl"), "rb"))[("bp", 1)]
    models = train_models()
    tk = VC.tk_notes(pid)
    tk = [n for n in tk if not any(m[2] == n[2] and abs(m[0] - n[0]) <= 0.05 for m in d["inp"])]
    tm = time.perf_counter()
    ctx = L.Ctx(p["audio"], d["inp"], p["raw_note"], p["raw_onset"], generic=True)
    t_global = time.perf_counter() - tm
    rows = []
    reqs = [r for r in d["requests"] if (r["kind"] in ("measure", "attack") and r["target_covered_v1"] is False)
            or r["kind"] in ("null_measure", "null_attack")]
    for qi, r in enumerate(reqs):
        tgt = r["meta"].get("target")
        for name, cfg in CFGS.items():
            if cfg.get("subset") and not (r["kind"].endswith("attack") and qi % 3 == 0):
                continue
            ctx.L0 = {}
            o = run(ctx, r, cheap, models, cfg, tk)
            if o is None:
                continue
            hit = [tgt is not None and c[0] == tgt[2] and abs(c[1] - tgt[0]) <= 0.05 for c in o["top"]]
            rows.append(dict(pid=pid, kind=r["kind"], cfg=name, score=o["score"], top1=int(hit[0]) if hit else 0,
                             top5=int(any(hit)), t=o["t"], fits=o["fits"], target=tgt is not None))
    print("budget", pid, len(rows), f"global {t_global:.1f}s", flush=True)
    return rows, t_global


def main():
    P = [p["pid"] for p in VC.passages() if p["piece"] >= 8]
    with ProcessPoolExecutor(NW) as ex:
        out = list(ex.map(job, P))
    df = pd.DataFrame([r for rs, _ in out for r in rs])
    R = dict(global_preprocessing_s_per_15s_passage=round(float(np.median([t for _, t in out])), 2), configs={})
    for name in CFGS:
        res = {}
        for base in ("measure", "attack"):
            g = df[(df.cfg == name) & (df.kind.isin([base, "null_" + base]))]
            tg, nl = g[g.target], g[~g.target]
            if not len(tg):
                continue
            res[base] = dict(n_targets=int(len(tg)), n_null=int(len(nl)), top1=round(float(tg.top1.mean()), 3),
                             top5=round(float(tg.top5.mean()), 3),
                             target_vs_null_auc=round(float(roc_auc_score(np.r_[np.ones(len(tg)), np.zeros(len(nl))],
                                                                           np.r_[tg.score, nl.score])), 3) if len(nl) else None,
                             recovered_at_10pct_null_false_accept=round(float(((tg.score >= np.quantile(nl.score, 0.9)) & (tg.top1 == 1)).mean()), 3) if len(nl) >= 5 else None,
                             seconds_per_request_median=round(float(g.t.median()), 3), fits_median=float(g.fits.median()))
        R["configs"][name] = res
    json.dump(R, open(os.path.join(OUT, "budget_v2_results.json"), "w"), indent=1, default=float)
    pickle.dump(df, open(os.path.join(VC.OUT, "budget_rows.pkl"), "wb"))
    print(json.dumps(R, indent=1, default=float))


if __name__ == "__main__":
    main()
