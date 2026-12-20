"""V2 experiment E: heterogeneous transcription engines (V2 brief section 6).

Engines on the same 32 passages (15 s; 8 V1 + 8 new MAESTRO performances):
  bp            Basic Pitch (Apache-2.0), whole recording then cropped (the imported MIDI in V1/V2)
  bp_passage    Basic Pitch on the 15 s crop
  bp_sens       Basic Pitch on the crop, onset 0.3 / frame 0.25 (correlated with bp by construction)
  bp_post       peaks of Basic Pitch's onset posteriorgram >= 0.2 (intermediate output absent from its MIDI)
  tk            Transkun 2.0 (MIT; piano-specific; weights in the PyPI package)
  nmf           classical unconstrained KL-NMF with generic piano templates + activation onset picking
                (thresholds tuned on pieces 0-7 only)
Inaccessible here: Onsets-and-Frames / Kong high-resolution / MT3 weights (hosts blocked or non-registry
installs), Melodyne (commercial). Analyses: accuracy, coverage of Basic Pitch's missing notes, error overlap,
disagreement as a flag, verifier vs voting adjudication, imported-MIDI reliability estimation, replacement.

Run: python -I v2_engines.py   -> ../v2/results/engines/engines_results.json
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
from scipy.ndimage import uniform_filter1d
from scipy.stats import spearmanr
import trlib as T
import v2lib as L
import v2_collect as VC
from audit_v1 import me, f1, boot
from refine import corrupt

OUT = os.path.join(T.ROOT, "v2", "results", "engines")
os.makedirs(OUT, exist_ok=True)
CE = os.path.join(T.ROOT, "cache", "v2", "engines")
os.makedirs(CE, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
GRID = [(a, b) for a in (0.03, 0.06, 0.1) for b in (0.01, 0.02, 0.04)]


def nmf_activations(x):
    V, _ = T.pitch_spec(x)
    Wg, _ = T.generic_W()
    W = np.concatenate([Wg, T.noise_template()[:, None]], axis=1)
    Hm = np.ones((W.shape[1], V.shape[1]), np.float32)
    _, H = T.nmf(V, W, Hm, n_iter=80)
    return H[:-1]


def nmf_notes(H, a, b):
    Hs = uniform_filter1d(H, 3, axis=1)
    g = Hs.max() + 1e-9
    out = []
    for i in range(Hs.shape[0]):
        h = Hs[i] / g
        rise = h - np.concatenate([np.zeros(3), h[:-3]])
        idx = np.where((h > a) & (rise > b) & (rise >= np.roll(rise, 1)) & (rise >= np.roll(rise, -1)))[0]
        last = -100
        for t in idx:
            if t - last < int(0.1 * T.FPS):
                continue
            last = t
            seg = h[t:t + int(3 * T.FPS)]
            pk = seg[:8].max()
            below = np.where(seg < 0.3 * pk)[0]
            off = t + (below[0] if len(below) else len(seg))
            out.append((max(0.0, (t - 2) / T.FPS), off / T.FPS, int(T.PITCHES[i]), 64))
    return sorted(out)


def post_peaks(raw_on, thr=0.2):
    out = []
    for i in range(raw_on.shape[1]):
        r = raw_on[:, i]
        idx = np.where((r >= thr) & (r >= np.roll(r, 1)) & (r >= np.roll(r, -1)))[0]
        out += [(t / T.FPS, t / T.FPS + 0.2, 21 + i, 64) for t in idx]
    return sorted(out)


def engine_job(i):
    P = VC.passages()
    p = P[i]
    path = os.path.join(CE, f"{p['pid']}.pkl")
    if os.path.exists(path):
        return path
    H = nmf_activations(p["audio"])
    sens = T.basic_pitch(p["audio"], 0.3, 0.25)
    pickle.dump(dict(pid=p["pid"], H=H.astype(np.float32), bp_sens=sens), open(path, "wb"))
    print("engines", p["pid"], flush=True)
    return path


def adjudicate_job(args):
    """Verifier score for each disputed note (present in some engine, absent from the imported bp MIDI)."""
    i, disputed = args
    P = VC.passages()
    p = P[i]
    A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
    cheap = pickle.load(open(os.path.join(VC.OUT, "cheap_models.pkl"), "rb"))
    f = 0 if p["piece"] < 8 else 1
    full = A["models"][("full", f)]
    from v2_targeted import VERIFIERS, rows_for
    feats = VERIFIERS["full"]
    ctx = L.Ctx(p["audio"], p["bp"], p["raw_note"], p["raw_onset"], generic=True)
    out = []
    for (pch, on) in disputed:
        t0, t1 = max(0.0, on - 0.04), on + 0.04
        cells, X = L.cell_features(ctx, [pch], L.grid(t0, t1, 0.02))
        if not cells:
            out.append(None)
            continue
        best = 0.0
        for j, (pp, oo) in enumerate(cells):
            ref = {d: L.refit_feats(ctx, pp, oo, d, n_iter=5, generic=(d == 0.4)) for d in (0.15, 0.4, 1.0)}
            x = {k: float(X[j, c]) for k, c in {k: n for n, k in enumerate(L.CHEAP)}.items()}
            for d in (0.15, 0.4, 1.0):
                for k, v in ref[d].items():
                    x[f"{k}@{d}"] = v
            row = np.nan_to_num(np.array([[x.get(k, 0.0) for k in feats]], float))
            best = max(best, float(full.predict_proba(row)[0, 1]))
        out.append(best)
    return p["pid"], out


def near(n, notes, tol=0.05):
    return any(n[2] == m[2] and abs(n[0] - m[0]) <= tol for m in notes)


def main():
    P = VC.passages()
    TK = {}
    for f in ("transkun.json", "transkun_v2.json"):
        TK.update(json.load(open(os.path.join(T.ROOT, "cache", f))))
    with ProcessPoolExecutor(NW) as ex:
        list(ex.map(engine_job, range(len(P))))
    E = {p["pid"]: pickle.load(open(os.path.join(CE, f"{p['pid']}.pkl"), "rb")) for p in P}
    # tune NMF thresholds on pieces 0-7
    best, bestf = None, -1
    for a, b in GRID:
        tp = ne = ng = 0
        for p in P:
            if p["piece"] >= 8:
                continue
            est = nmf_notes(E[p["pid"]]["H"], a, b)
            m = me(p["gt"], est)
            tp, ne, ng = tp + m["m"], ne + len(est), ng + len(p["gt"])
        if f1(tp, ne, ng) > bestf:
            best, bestf = (a, b), f1(tp, ne, ng)
    engines = {}
    for p in P:
        pid = p["pid"]
        engines[pid] = dict(bp=list(p["bp"]), bp_passage=list(p["bp_passage"]), bp_sens=E[pid]["bp_sens"],
                            bp_post=post_peaks(p["raw_onset"]), tk=[tuple(n) for n in TK[pid + "_audio"]],
                            nmf=nmf_notes(E[pid]["H"], *best))
    R = dict(nmf_thresholds_tuned_on_pieces_0_7=dict(a=best[0], b=best[1], dev_F1=round(bestf, 3)))
    # ---- accuracy per engine (onset F1, piece bootstrap), split by fold
    acc = {}
    for name in ("bp", "bp_passage", "bp_sens", "bp_post", "tk", "nmf"):
        rows = []
        for p in P:
            est = engines[p["pid"]][name]
            m = me(p["gt"], est)
            rows.append(dict(piece=p["piece"], tp=m["m"], ne=len(est), ng=len(p["gt"]), fold=int(p["piece"] >= 8)))
        d = pd.DataFrame(rows)
        acc[name] = dict(F1=round(f1(d.tp.sum(), d["ne"].sum(), d.ng.sum()), 3), ci95=boot(d),
                         F1_new_pieces=round(f1(d[d.fold == 1].tp.sum(), d[d.fold == 1]["ne"].sum(), d[d.fold == 1].ng.sum()), 3),
                         P=round(d.tp.sum() / d["ne"].sum(), 3), R=round(d.tp.sum() / d.ng.sum(), 3))
    R["accuracy"] = acc
    # ---- coverage of bp's missing notes, and error overlap
    v1c = {}
    for f in ("feat_bp.pkl", "feat_v2_bp.pkl"):
        for r in pickle.load(open(os.path.join(T.ROOT, "cache", f), "rb")):
            v1c[r["wins"][0]["pid"]] = [(a["on"], a["pitch_midi"]) for a in r["add"]]
    cov = {k: [0, 0, 0, 0] for k in ("bp_sens", "bp_post", "tk", "nmf", "tk|nmf", "bp_sens|bp_post", "all_engines", "v1_candidates", "v1|tk|nmf")}
    extra_false = {k: 0 for k in ("bp_sens", "bp_post", "tk", "nmf")}
    fnsets = {k: set() for k in ("bp", "bp_passage", "bp_sens", "tk", "nmf")}
    n_miss = n_unc = 0
    disputed = {}
    for p in P:
        pid, gt = p["pid"], p["gt"]
        eng = engines[pid]
        miss = VC.missing_notes(gt, eng["bp"])
        for name in fnsets:
            for g in VC.missing_notes(gt, eng[name]):
                fnsets[name].add((pid, round(g[0], 4), g[2]))
        for g in miss:
            unc = not any(c[1] == g[2] and abs(c[0] - g[0]) <= 0.05 for c in v1c.get(pid, []))
            n_miss += 1
            n_unc += unc
            found = {k: near(g, eng[k]) for k in ("bp_sens", "bp_post", "tk", "nmf")}
            found["tk|nmf"] = found["tk"] or found["nmf"]
            found["bp_sens|bp_post"] = found["bp_sens"] or found["bp_post"]
            found["all_engines"] = any(found[k] for k in ("bp_sens", "bp_post", "tk", "nmf"))
            found["v1_candidates"] = not unc
            found["v1|tk|nmf"] = (not unc) or found["tk|nmf"]
            for k, v in found.items():
                cov[k][0] += v
                cov[k][2] += v and unc
        for k in extra_false:
            for n in eng[k]:
                if not near(n, eng["bp"]) and not near(n, gt):
                    extra_false[k] += 1
        # disputed notes for adjudication: in tk or nmf, not in bp
        dis = []
        for k in ("tk", "nmf"):
            for n in eng[k]:
                if 0.3 <= n[0] <= 14.5 and not near(n, eng["bp"]) and not any(d[0] == n[2] and abs(d[1] - n[0]) <= 0.05 for d in dis):
                    dis.append((n[2], round(n[0], 3)))
        disputed[pid] = dis
    for k in cov:
        cov[k][1], cov[k][3] = n_miss, n_unc
    R["coverage_of_bp_missing_notes"] = {k: dict(all=f"{v[0]}/{v[1]}", rate=round(v[0] / v[1], 3),
                                                  v1_uncovered=f"{v[2]}/{v[3]}", rate_uncovered=round(v[2] / max(1, v[3]), 3))
                                         for k, v in cov.items()}
    R["false_notes_each_engine_would_add_beyond_bp"] = extra_false
    jac = {}
    names = list(fnsets)
    for a in names:
        for b in names:
            if a < b:
                jac[f"{a}~{b}"] = round(len(fnsets[a] & fnsets[b]) / max(1, len(fnsets[a] | fnsets[b])), 3)
    R["missing_note_overlap_jaccard"] = jac
    # ---- disagreement as a flag (0.5 s cells)
    flag = dict(tp=0, fp=0, fn=0, tn=0)
    for p in P:
        eng, gt = engines[p["pid"]], p["gt"]
        miss = VC.missing_notes(gt, eng["bp"])
        bpn = eng["bp"]
        bp_false = [n for n in bpn if not near(n, gt)]
        for c0 in np.arange(0.5, 14.5, 0.5):
            inc = lambda notes: [n for n in notes if c0 <= n[0] < c0 + 0.5]
            dis = any(not near(n, bpn) for n in inc(eng["tk"]) + inc(eng["nmf"])) or \
                any(not near(n, eng["tk"]) and not near(n, eng["nmf"]) for n in inc(bpn))
            err = bool(inc(miss) or inc(bp_false))
            flag["tp" if dis and err else "fp" if dis else "fn" if err else "tn"] += 1
    R["disagreement_flag_0.5s_cells"] = dict(flag, precision=round(flag["tp"] / max(1, flag["tp"] + flag["fp"]), 3),
                                             recall=round(flag["tp"] / max(1, flag["tp"] + flag["fn"]), 3),
                                             base_rate=round((flag["tp"] + flag["fn"]) / sum(flag.values()), 3))
    # ---- adjudication of disputed notes: voting vs acoustic verifier
    jobs = [(i, disputed[p["pid"]]) for i, p in enumerate(P)]
    with ProcessPoolExecutor(NW) as ex:
        scores = dict(ex.map(adjudicate_job, jobs))
    rows = []
    for p in P:
        eng = engines[p["pid"]]
        miss = VC.missing_notes(p["gt"], eng["bp"])
        for (pch, on), s in zip(disputed[p["pid"]], scores[p["pid"]]):
            n = (on, on + 0.2, pch, 64)
            votes = sum(near(n, eng[k]) for k in ("tk", "nmf", "bp_sens", "bp_post"))
            rows.append(dict(pid=p["pid"], piece=p["piece"], y=int(near(n, miss)), votes=votes, s=s if s is not None else 0.0,
                             in_tk=int(near(n, eng["tk"])), in_nmf=int(near(n, eng["nmf"]))))
    A = pd.DataFrame(rows)
    from sklearn.metrics import roc_auc_score
    adj = dict(n=int(len(A)), true_missing=int(A.y.sum()))
    for nm, col in (("votes", "votes"), ("verifier", "s"), ("in_tk", "in_tk")):
        adj[f"auc_{nm}"] = round(float(roc_auc_score(A.y, A[col])), 3)
    for rule, sel in (("vote>=2", A.votes >= 2), ("vote>=3", A.votes >= 3), ("tk_only_accept_all_tk", A.in_tk == 1),
                      ("verifier>=0.5", A.s >= 0.5), ("verifier>=0.8", A.s >= 0.8)):
        adj[rule] = dict(accepted=int(sel.sum()), correct=int(A[sel].y.sum()), precision=round(float(A[sel].y.mean()), 3) if sel.any() else None)
    R["adjudication_of_disputed_notes"] = adj
    # ---- reliability of an imported MIDI without knowing the engine (passage level)
    rel = []
    for p in P:
        for src in ("bp", "tk", "nmf", "bp_sens", "corrupt"):
            inp = engines[p["pid"]].get(src) if src != "corrupt" else corrupt(p["gt"], seed=int(p["piece"]) * 10 + ord(p["pid"][-1]))
            V, _ = T.pitch_spec(p["audio"])
            W, H, Hm = T.fit_passage(V, inp, "adapted", n_iter=40)
            flux = T.onset_spec(p["audio"])
            unexpl = float(np.maximum(V - W @ H, 0).sum() / (V.sum() + 1e-9))
            klr = T.kl(V, W @ H) / (V.sum() + 1e-9)
            sup = []
            for j, n in enumerate(inp):
                oe, _ = T.onset_evidence(flux, n[2], n[0], T.sounding(inp, n[0], exclude=j))
                sup.append(oe)
            m = me(p["gt"], inp)
            rel.append(dict(pid=p["pid"], piece=p["piece"], src=src, F1=f1(m["m"], len(inp), len(p["gt"])),
                            unexplained=unexpl, kl=klr, low_support=float(np.mean(np.array(sup) <= 0.02)) if sup else 1.0,
                            density=len(inp) / 15.0))
    RL = pd.DataFrame(rel)
    from sklearn.linear_model import LinearRegression
    pred = np.zeros(len(RL))
    for f in (0, 1):
        tr, te = (RL.piece >= 8) != bool(f), (RL.piece >= 8) == bool(f)
        m = LinearRegression().fit(RL.loc[tr, ["unexplained", "kl", "low_support"]], RL.loc[tr, "F1"])
        pred[te.values] = m.predict(RL.loc[te, ["unexplained", "kl", "low_support"]])
    RL["pred"] = pred
    R["imported_midi_reliability"] = dict(
        spearman_pred_vs_true_F1=round(float(spearmanr(RL.pred, RL.F1).correlation), 3),
        mean_abs_error_F1=round(float(np.abs(RL.pred - RL.F1).mean()), 3),
        by_engine={s: dict(true_F1=round(float(g.F1.mean()), 3), predicted=round(float(g.pred.mean()), 3)) for s, g in RL.groupby("src")},
        within_engine_spearman={s: round(float(spearmanr(g.pred, g.F1).correlation), 3) for s, g in RL.groupby("src")},
        strong_vs_weak_separation=dict(
            tk_pred_min=round(float(RL[RL.src == "tk"].pred.min()), 3),
            bp_pred_max=round(float(RL[RL.src == "bp"].pred.max()), 3)))
    pickle.dump(dict(engines=engines, adjudication=A, reliability=RL), open(os.path.join(CE, "engines_all.pkl"), "wb"))
    json.dump(R, open(os.path.join(OUT, "engines_results.json"), "w"), indent=1, default=float)
    print(json.dumps(R, indent=1, default=float)[:6000])


if __name__ == "__main__":
    main()
