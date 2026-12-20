"""V2 experiment T, stage 3: verifiers, ranking, acceptance/abstention and recovery of previously uncovered
missing notes. Two-fold cross-fitting by piece (pieces 0-7 = V1 set, 8-15 = new set): every number for a
fold comes from models trained on the other fold only.

Run: python -I v2_targeted.py [SOURCE ...]  -> ../v2/results/targeted/targeted_results.json
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import glob, json, os, pickle, sys, warnings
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
from v2_refits import fold, nms_top

OUT = os.path.join(T.ROOT, "v2", "results", "targeted")
os.makedirs(OUT, exist_ok=True)
DURS = (0.15, 0.4, 1.0)
CI = {k: i for i, k in enumerate(L.CHEAP)}
K_EVAL = 30
TARGET_FPR = 0.10

# feature groups (names refer to columns built in rows_for)
G_CHEAP_V1 = ["oe1024", "n_unshared", "harm_up", "harm_dn", "res_rise", "pitch"]
G_BP = ["bp_note", "bp_onset"]
G_MULTI = ["oe512", "oe2048"]
G_RESTRIKE = ["restrike"]
G_FIT04 = ["dl_rel@0.4", "dl_log@0.4"]
G_ATT04 = ["dl_rel_att@0.4", "att_ratio@0.4"]
G_DURS = [f"{k}@{d}" for d in (0.15, 1.0) for k in ("dl_rel", "dl_log", "dl_rel_att", "att_ratio")]
G_GEN = ["dl_rel_gen@0.4", "dl_log_gen@0.4"]
VERIFIERS = {
    "V1_like (single fit, 1 resolution, +BP)": G_CHEAP_V1 + G_BP + G_FIT04,
    "+attack-constrained fit": G_CHEAP_V1 + G_BP + G_FIT04 + G_ATT04,
    "+multi-resolution onsets": G_CHEAP_V1 + G_BP + G_FIT04 + G_MULTI,
    "+durations": G_CHEAP_V1 + G_BP + G_FIT04 + G_DURS,
    "+generic templates": G_CHEAP_V1 + G_BP + G_FIT04 + G_GEN,
    "full": G_CHEAP_V1 + G_BP + G_MULTI + G_RESTRIKE + G_FIT04 + G_ATT04 + G_DURS + G_GEN,
    "full without BP posteriors": G_CHEAP_V1 + G_MULTI + G_RESTRIKE + G_FIT04 + G_ATT04 + G_DURS + G_GEN,
    "cheap only (no refit)": G_CHEAP_V1 + G_BP + G_MULTI + G_RESTRIKE,
}
MAIN = "full"


def load(source):
    return [pickle.load(open(p, "rb")) for p in sorted(glob.glob(os.path.join(VC.OUT, f"collect_{source}_*.pkl")))]


def refit_cols(ref):
    out = {}
    for d in DURS:
        for k, v in ref[d].items():
            k2 = k.replace("_gen", "_gen") if "_gen" in k else k
            out[f"{k2}@{d}"] = v
    return out


def categories(g, gt, inp):
    on, p = g[0], g[2]
    snd_gt = [n[2] for n in gt if n is not g and n[0] - 0.03 <= on <= n[1]]
    cats = []
    if any(n[2] == p and n[0] < on - 0.05 and n[1] > on for n in inp):
        cats.append("repeat_merged_in_input")
    if any(p - q in (12, 19, 24, 28) for q in snd_gt):
        cats.append("harmonic_above_sounding")
    if any(q - p in (12, 19, 24) for q in snd_gt):
        cats.append("below_sounding_at_harmonic_interval")
    if g[3] < 40:
        cats.append("quiet_vel<40")
    if any(n is not g and abs(n[0] - on) <= 0.03 for n in gt):
        cats.append("chord_member")
    if snd_gt and min(snd_gt) < p < max(snd_gt):
        cats.append("inner")
    if len(snd_gt) >= 6:
        cats.append("dense_6+")
    if not cats:
        cats.append("none_of_these")
    return cats


def rows_for(d, ri, idx):
    r = d["requests"][ri]
    rows = []
    for i in idx:
        x = {k: float(r["X"][i, j]) for k, j in CI.items()}
        x.update(refit_cols(r["ref"][i]))
        x.update(pid=d["pid"], piece=d["piece"], ri=ri, i=int(i), y=int(r["y"][i]), kind=r["kind"],
                 p=int(r["cells"][i][0]), on=float(r["cells"][i][1]))
        rows.append(x)
    return rows


def fit(df, feats):
    m = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=3000))
    m.fit(np.nan_to_num(df[feats].values.astype(float)), df.y.values)
    return m


def boot_rate(per_piece, n=2000, seed=0):
    """per_piece: dict piece -> (successes, trials). Piece bootstrap 95% interval of the pooled rate."""
    rng = np.random.default_rng(seed)
    ks = list(per_piece)
    if not ks:
        return None
    vals = []
    for _ in range(n):
        s = rng.choice(ks, len(ks))
        a = sum(per_piece[k][0] for k in s)
        b = sum(per_piece[k][1] for k in s)
        vals.append(a / b if b else 0.0)
    return [round(float(np.percentile(vals, 2.5)), 3), round(float(np.percentile(vals, 97.5)), 3)]


def main(sources):
    report = {}
    for source in sources:
        D = load(source)
        if not D:
            continue
        # ---- training pools: all cells with refits (positives, heuristic top, random negatives, cheap top-60)
        train_rows = []
        eval_items = []          # (d, ri, topK indices)
        for d in D:
            for ri, r in enumerate(d["requests"]):
                if not len(r["cells"]):
                    continue
                train_rows += rows_for(d, ri, sorted(r["ref"].keys()))
                eval_items.append((d, ri, r.get("topk", [])[:K_EVAL]))
        TR = pd.DataFrame(train_rows)
        R = dict(n_cells_with_refits=len(TR), positives=int(TR.y.sum()))
        # ---- verifier comparison on identical candidate sets (each request's top-30 cells)
        ev_rows = []
        for d, ri, top in eval_items:
            ev_rows += rows_for(d, ri, top)
        EV = pd.DataFrame(ev_rows)
        EV["fold"] = EV.piece.map(fold)
        TR["fold"] = TR.piece.map(fold)
        models = {}
        ver = {}
        for name, feats in VERIFIERS.items():
            pr = np.zeros(len(EV))
            for f in (0, 1):
                m = fit(TR[TR.fold != f], feats)
                models[(name, f)] = m
                sel = (EV.fold == f).values
                pr[sel] = m.predict_proba(np.nan_to_num(EV.loc[sel, feats].values.astype(float)))[:, 1]
            EV["p_" + name] = pr
            ver[name] = dict(auc_all=round(float(roc_auc_score(EV.y, pr)), 3) if 0 < EV.y.sum() < len(EV) else None)
        # categories of negatives / positives for discrimination analysis
        def negcat(row, d):
            snd = [n[2] for n in d["inp"] if n[0] - 0.05 <= row.on <= n[1]]
            c = []
            if row.restrike > 0:
                c.append("same pitch already sounding (repeat vs sustain)")
            if row.harm_up > 0:
                c.append("at harmonic interval above a sounding note")
            if row.harm_dn > 0:
                c.append("at harmonic interval below a sounding note")
            if any(abs(row.p - q) == 1 for q in snd):
                c.append("semitone from a sounding note")
            if any(abs(n[0] - row.on) <= 0.06 for n in d["inp"]):
                c.append("near another note's onset")
            if not any(abs(n[0] - row.on) <= 0.15 for n in d["inp"]):
                c.append("no onset within 150 ms (decay, reverberation, resonance)")
            return c or ["other"]
        dmap = {d["pid"]: d for d in D}
        EV["cats"] = [negcat(r, dmap[r.pid]) for r in EV.itertuples()]
        cat_auc = {}
        allcats = sorted({c for cs in EV.cats for c in cs})
        for c in allcats:
            sub = EV[EV.cats.map(lambda cs: c in cs)]
            if 5 <= sub.y.sum() < len(sub) - 5:
                cat_auc[c] = dict(n=int(len(sub)), pos=int(sub.y.sum()),
                                  **{name: round(float(roc_auc_score(sub.y, sub["p_" + name])), 3) for name in
                                     ("V1_like (single fit, 1 resolution, +BP)", "+attack-constrained fit", "full")})
        R["verifiers_auc_on_identical_top30_sets"] = ver
        R["verifier_auc_by_confusable_category"] = cat_auc
        # ---- request-level: ranking, acceptance, abstention
        # threshold per kind from the training fold's null requests (in-sample, simple 1-D choice)
        req = []
        for d, ri, top in eval_items:
            r = d["requests"][ri]
            sub = EV[(EV.pid == d["pid"]) & (EV.ri == ri)].sort_values("p_" + MAIN, ascending=False)
            tgt = r["meta"].get("target")
            hits = [int(L.hit((row.p, row.on), d["miss"])) for row in sub.itertuples()]
            thits = [int(tgt is not None and row.p == tgt[2] and abs(row.on - tgt[0]) <= 0.05) for row in sub.itertuples()]
            req.append(dict(pid=d["pid"], piece=d["piece"], fold=fold(d["piece"]), kind=r["kind"], ri=ri,
                            score=float(sub["p_" + MAIN].iloc[0]) if len(sub) else 0.0,
                            top1_correct=hits[0] if hits else 0, top1_target=thits[0] if thits else 0,
                            top3_target=int(any(thits[:3])), top5_target=int(any(thits[:5])),
                            covered_cell=int(any(thits)) if tgt is not None else None,
                            in_grid=int(tgt is not None and any(abs(c[1] - tgt[0]) <= 0.05 and c[0] == tgt[2] for c in r["cells"])),
                            v1_covered=r.get("target_covered_v1"),
                            cats=categories(tgt, d["gt"], d["inp"]) if tgt is not None else [],
                            t_cheap=r["t_cheap"], n_cells=len(r["cells"]),
                            dur_est=None))
        RQ = pd.DataFrame(req)
        RQ["base"] = RQ.kind.str.replace("null_", "", regex=False)
        RQ["is_null"] = RQ.kind.str.startswith("null_")
        thr = {}
        for f in (0, 1):
            for base in RQ.base.unique():
                nulls = RQ[(RQ.fold != f) & (RQ.kind == "null_" + base)].score.values
                if base in ("point_wrong_pitch", "range9_wrong"):
                    nulls = RQ[(RQ.fold != f) & (RQ.kind == "null_" + base.split("_")[0])].score.values
                if base == "attack_wrong_time":
                    nulls = RQ[(RQ.fold != f) & (RQ.kind == "null_attack")].score.values
                thr[(f, base)] = float(np.quantile(nulls, 1 - TARGET_FPR)) if len(nulls) >= 5 else 0.5
        RQ["thr"] = [thr.get((f, b), 0.5) for f, b in zip(RQ.fold, RQ.base)]
        RQ["accept"] = RQ.score >= RQ.thr
        RQ["accept_correct"] = RQ.accept & (RQ.top1_correct == 1)
        RQ["accept_target"] = RQ.accept & (RQ.top1_target == 1)
        RQ["accept_false"] = RQ.accept & (RQ.top1_correct == 0)

        def summary(df, label):
            out = dict(n=int(len(df)))
            if not len(df):
                return out
            if label == "target":
                per = {pc: (int(g.accept_target.sum()), len(g)) for pc, g in df.groupby("piece")}
                out.update(top1=round(df.top1_target.mean(), 3), top3=round(df.top3_target.mean(), 3),
                           top5=round(df.top5_target.mean(), 3),
                           in_top30=round(df.covered_cell.mean(), 3),
                           recovered_accepted=round(df.accept_target.mean(), 3), recovered_ci95=boot_rate(per),
                           false_accepts=round(df.accept_false.mean(), 3))
            else:
                per = {pc: (int(g.accept_false.sum()), len(g)) for pc, g in df.groupby("piece")}
                out.update(false_accept_rate=round(df.accept_false.mean(), 3), ci95=boot_rate(per),
                           accept_rate=round(df.accept.mean(), 3))
            return out

        kinds = {}
        for base in ["point", "range9", "between5", "attack", "measure", "inner"]:
            tg = RQ[RQ.kind == base]
            kinds[base] = dict(
                all_missing=summary(tg, "target"),
                v1_uncovered=summary(tg[tg.v1_covered == False], "target"),
                v1_covered=summary(tg[tg.v1_covered == True], "target"),
                test_fold_new_pieces_uncovered=summary(tg[(tg.v1_covered == False) & (tg.fold == 1)], "target"),
                null=summary(RQ[RQ.kind == "null_" + base], "null"))
        for wk in ["point_wrong_pitch", "range9_wrong", "attack_wrong_time"]:
            w = RQ[RQ.kind == wk]
            kinds[wk] = dict(n=int(len(w)), accept_rate=round(float(w.accept.mean()), 3) if len(w) else None,
                             accepted_and_correct_other_missing=round(float(w.accept_correct.mean()), 3) if len(w) else None,
                             false_accept_rate=round(float(w.accept_false.mean()), 3) if len(w) else None)
        R["requests"] = kinds
        # recovery by category (uncovered, range9 and attack)
        bycat = {}
        for kind in ("point", "range9", "attack", "measure"):
            tg = RQ[(RQ.kind == kind) & (RQ.v1_covered == False)]
            for c in sorted({c for cs in tg.cats for c in cs}):
                sub = tg[tg.cats.map(lambda cs: c in cs)]
                bycat.setdefault(c, {})[kind] = dict(n=int(len(sub)), recovered=round(float(sub.accept_target.mean()), 3),
                                                     top5=round(float(sub.top5_target.mean()), 3))
        R["uncovered_recovery_by_category"] = bycat
        R["thresholds"] = {f"fold{f}:{b}": round(v, 3) for (f, b), v in thr.items()}
        # operating curve for 'range9' and 'attack': recovery vs null false-accept rate
        curves = {}
        for base in ("point", "range9", "attack", "measure"):
            tg = RQ[(RQ.kind == base) & (RQ.v1_covered == False)]
            nl = RQ[RQ.kind == "null_" + base]
            pts = []
            for fpr in (0.01, 0.02, 0.05, 0.1, 0.2, 0.3):
                t = np.quantile(nl.score, 1 - fpr) if len(nl) else 0.5
                pts.append(dict(null_false_accept=fpr, uncovered_recovered=round(float(((tg.score >= t) & (tg.top1_target == 1)).mean()), 3)))
            curves[base] = pts
        R["operating_curves_pooled_scores"] = curves
        R["per_performance"] = {pid: dict(range9_recovered=round(float(g[g.kind == "range9"].accept_target.mean()), 3) if (g.kind == "range9").any() else None,
                                          null_false_accept=round(float(g[g.is_null].accept_false.mean()), 3) if g.is_null.any() else None)
                                for pid, g in RQ.groupby("pid")}
        R["cost"] = dict(cheap_screen_s_median_by_kind={k: round(float(g.t_cheap.median()), 3) for k, g in RQ.groupby("kind")},
                         cells_median_by_kind={k: int(g.n_cells.median()) for k, g in RQ.groupby("kind")})
        report[source] = R
        pickle.dump(dict(RQ=RQ, EV=EV.drop(columns=["cats"]), models=models), open(os.path.join(VC.OUT, f"analysis_{source}.pkl"), "wb"))
        print("==", source, json.dumps(R["verifiers_auc_on_identical_top30_sets"]))
        for k, v in kinds.items():
            print("  ", k, json.dumps(v))
    prev = {}
    pth = os.path.join(OUT, "targeted_results.json")
    if os.path.exists(pth):
        prev = json.load(open(pth))
    prev.update(report)
    json.dump(prev, open(pth, "w"), indent=1, default=float)


if __name__ == "__main__":
    main(sys.argv[1:] or ["bp", "corrupt", "tk"])
