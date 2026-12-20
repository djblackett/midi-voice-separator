"""Analyse Experiment R (refine.py features): classifiers, conditions 1-8, human constraints, calibration.

Leave-one-piece-out cross-validation (8 pieces; both excerpts of a piece share a fold), so every
probability below is out-of-fold. Outputs JSON and Markdown tables in results/refine/.
Run: python -I analyze.py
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
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import trlib as T

C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(T.ROOT, "results", "refine")
os.makedirs(OUT, exist_ok=True)

AC_ADD = ["dl_rel", "dl_log", "onset_ev", "n_unshared", "harm_up", "harm_dn", "res_score", "from_bp", "from_res", "pitch"]
AC_REM = ["dl_rel", "dl_log", "onset_ev", "n_unshared", "harm_up", "harm_dn", "dur", "pitch"]
GEN = {"dl_rel": "dl_rel_generic"}
BP = ["bp_note", "bp_onset"]
SYM = ["sym_pc_near", "sym_cont", "sym_rep", "sym_octdup", "sym_keyfit"]


def feature_sets(kind):
    ac = AC_ADD if kind == "add" else AC_REM
    flags = ["from_bp", "from_res"] if kind == "add" else []
    return {
        "bp_posterior_only": BP + flags,
        "nmf_dl_only": ["dl_rel", "dl_log"],
        "acoustic": ac,
        "acoustic_generic_templates": [GEN.get(f, f) for f in ac if f != "dl_log"],
        "acoustic+bp": ac + BP,
        "acoustic+bp+symbolic": ac + BP + SYM,
        "symbolic_only": SYM + ["pitch"] + flags,
    }


def oof(df, feats):
    p = np.zeros(len(df))
    y = df["label"].values
    X = df[feats].values.astype(float)
    X = np.nan_to_num(X)
    for piece in sorted(df["piece"].unique()):
        tr, te = (df["piece"] != piece).values, (df["piece"] == piece).values
        if te.sum() == 0:
            continue
        if len(np.unique(y[tr])) < 2:
            p[te] = y[tr].mean()
            continue
        m = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=2000, class_weight=None))
        m.fit(X[tr], y[tr])
        p[te] = m.predict_proba(X[te])[:, 1]
    return p


def clf_metrics(y, p):
    y = np.asarray(y)
    out = dict(n=int(len(y)), pos=int(y.sum()))
    if 0 < y.sum() < len(y):
        out["auc"] = round(float(roc_auc_score(y, p)), 3)
        out["ap"] = round(float(average_precision_score(y, p)), 3)
    acc = p >= 0.5
    out["prec@0.5"] = round(float(y[acc].mean()), 3) if acc.any() else None
    out["rec@0.5"] = round(float(acc[y == 1].mean()), 3) if y.sum() else None
    out["n_accept@0.5"] = int(acc.sum())
    out["ece"] = round(T.ece(p, y), 3)
    # threshold reaching 90% precision (if any)
    order = np.argsort(-p)
    ys = y[order]
    cum = np.cumsum(ys) / (np.arange(len(ys)) + 1)
    ok = np.where(cum >= 0.9)[0]
    out["recall@prec>=0.9"] = round(float(ys[:ok.max() + 1].sum() / max(1, y.sum())), 3) if len(ok) else 0.0
    return out


def cluster_vote(lists, need=2, tol=0.05):
    clusters = []
    for li, notes in enumerate(lists):
        for n in notes:
            hit = None
            for c in clusters:
                if c["p"] == n[2] and abs(c["on"] - n[0]) <= tol:
                    hit = c
                    break
            if hit:
                hit["votes"].add(li)
            else:
                clusters.append(dict(p=n[2], on=n[0], off=n[1], votes={li}))
    return [(c["on"], c["off"], c["p"], 64) for c in clusters if len(c["votes"]) >= need]


def window_eval(win, est):
    gt, inp = win["gt"], win["inp"]
    m_in = T.match(gt, inp)
    gt_hit_in = {i for i, _ in m_in}
    in_tp = {j for _, j in m_in}
    m_out = T.match(gt, est)
    gt_hit_out = {i for i, _ in m_out}
    est_tp = {j for _, j in m_out}
    # preservation: correct input notes still present
    kept = sum(1 for j in in_tp if any(e[2] == inp[j][2] and abs(e[0] - inp[j][0]) < 1e-6 for e in est))
    in_fp = [inp[j] for j in range(len(inp)) if j not in in_tp]
    fp_removed = sum(1 for n in in_fp if not any(e[2] == n[2] and abs(e[0] - n[0]) < 1e-6 for e in est))
    new_notes = [e for e in est if not any(e[2] == n[2] and abs(e[0] - n[0]) < 1e-6 for n in inp)]
    new_fp = sum(1 for j, e in enumerate(est) if j not in est_tp and e in new_notes)
    return dict(n_gt=len(gt), n_est=len(est), tp=len(m_out), fn_in=len(gt) - len(gt_hit_in),
                fn_recovered=len(gt_hit_out - gt_hit_in), fn_lost=len(gt_hit_in - gt_hit_out),
                fp_in=len(in_fp), fp_removed=fp_removed, tp_in=len(in_tp), tp_kept=kept, new_fp=new_fp,
                new=len(new_notes))


def summarise(rows):
    s = pd.DataFrame(rows).sum(numeric_only=True)
    P = s.tp / s.n_est if s.n_est else 0
    R = s.tp / s.n_gt if s.n_gt else 0
    F = 2 * P * R / (P + R) if P + R else 0
    return dict(P=round(P, 3), R=round(R, 3), F1=round(F, 3),
                fn_recovered=f"{int(s.fn_recovered)}/{int(s.fn_in)}",
                fp_removed=f"{int(s.fp_removed)}/{int(s.fp_in)}",
                correct_kept=f"{int(s.tp_kept)}/{int(s.tp_in)}",
                new_false_notes=int(s.new_fp), correct_lost=int(s.fn_lost))


def build(win, adds, rems, thr_add=0.5, thr_rem=0.5, k_add=None, k_rem=None):
    inp = list(win["inp"])
    a = adds.sort_values("p", ascending=False)
    r = rems.sort_values("p", ascending=False)
    if k_add is None:
        a = a[a.p >= thr_add]
    else:
        a = a.head(k_add)
    if k_rem is None:
        r = r[r.p >= thr_rem]
    else:
        r = r.head(k_rem)
    drop = set(zip(r["on"].round(6), r["pitch_midi"]))
    est = [n for n in inp if (round(n[0], 6), n[2]) not in drop]
    est += [(row.on, row.off, int(row.pitch_midi), 64) for row in a.itertuples()]
    return sorted(est)


def human_constraints(add_df, wins, rng):
    """Simulated constraints for one missing note at a time (flagged windows)."""
    res = {k: [0, 0] for k in ["none_top1", "onset_hint", "pitch_range", "onset+range", "count_topk"]}
    ranks = []
    for w in wins:
        gt, inp = w["gt"], w["inp"]
        m = T.match(gt, inp)
        fn = [gt[i] for i in range(len(gt)) if i not in {a for a, _ in m}]
        cands = add_df[(add_df.pid == w["pid"]) & (add_df.wi == w["wi"])]
        if not fn:
            continue
        for g in fn:
            on_hint = g[0] + rng.uniform(-0.1, 0.1)
            ok = lambda c: c.pitch_midi == g[2] and abs(c.on - g[0]) <= 0.05
            def pick(df):
                if len(df) == 0:
                    return None
                return df.sort_values("p", ascending=False).iloc[0]
            for key, df in [("none_top1", cands),
                            ("onset_hint", cands[(cands.on - on_hint).abs() <= 0.15]),
                            ("pitch_range", cands[(cands.pitch_midi - g[2]).abs() <= 4]),
                            ("onset+range", cands[((cands.on - on_hint).abs() <= 0.15) & ((cands.pitch_midi - g[2]).abs() <= 4)])]:
                c = pick(df)
                res[key][1] += 1
                res[key][0] += int(c is not None and ok(c))
            srt = cands.sort_values("p", ascending=False).reset_index(drop=True)
            hit = [i for i, c in srt.iterrows() if ok(c)]
            ranks.append(hit[0] + 1 if hit else None)
        k = len(fn)
        top = cands.sort_values("p", ascending=False).head(k)
        res["count_topk"][1] += k
        res["count_topk"][0] += sum(1 for c in top.itertuples() if any(c.pitch_midi == g[2] and abs(c.on - g[0]) <= 0.05 for g in fn))
    out = {k: dict(success=v[0], of=v[1], rate=round(v[0] / max(1, v[1]), 3)) for k, v in res.items()}
    rk = [r for r in ranks if r is not None]
    out["rank_of_true_candidate"] = dict(covered=len(rk), of=len(ranks), median=float(np.median(rk)) if rk else None,
                                         top1=round(np.mean([r == 1 for r in rk]), 3) if rk else None,
                                         top3=round(np.mean([r <= 3 for r in rk]), 3) if rk else None)
    return out


def queue_precision(add_df, rem_df, wins, ks=(1, 3, 5)):
    """Per flagged window: one review queue of additions and removals ranked by probability."""
    prec = {k: [0, 0] for k in ks}
    fixed_frac = []
    for w in wins:
        a = add_df[(add_df.pid == w["pid"]) & (add_df.wi == w["wi"])][["p", "label"]]
        r = rem_df[(rem_df.pid == w["pid"]) & (rem_df.wi == w["wi"])][["p", "label"]]
        q = pd.concat([a, r]).sort_values("p", ascending=False)
        for k in ks:
            top = q.head(k)
            prec[k][0] += int(top.label.sum())
            prec[k][1] += len(top)
        errs = w["n_fn"] + w["n_fp"]
        if errs:
            fixed_frac.append(q.head(5).label.sum() / errs)
    return {f"precision_top{k}": round(v[0] / max(1, v[1]), 3) for k, v in prec.items()} | \
        dict(errors_fixed_by_top5=round(float(np.mean(fixed_frac)), 3) if fixed_frac else None)


def within_recording_adaptation(df, m=8):
    """Recalibrate on the first m reviewed proposals of each passage (highest p), test on the rest."""
    from scipy.special import logit, expit
    base, adapt, ys = [], [], []
    for pid, g in df.groupby("pid"):
        g = g.sort_values("p", ascending=False)
        if len(g) < m + 10:
            continue
        lab, rest = g.head(m), g.iloc[m:]
        z = logit(np.clip(lab.p.values, 1e-4, 1 - 1e-4))
        # one-parameter shift with a Gaussian prior (sd 1) on the shift: MAP by Newton steps
        b = 0.0
        for _ in range(30):
            q = expit(z + b)
            grad = np.sum(lab.label.values - q) - b
            hess = -np.sum(q * (1 - q)) - 1.0
            b -= grad / hess
        zr = logit(np.clip(rest.p.values, 1e-4, 1 - 1e-4))
        base.extend(rest.p.values)
        adapt.extend(expit(zr + b))
        ys.extend(rest.label.values)
    ys, base, adapt = map(np.asarray, (ys, base, adapt))
    if len(ys) == 0 or ys.sum() == 0:
        return {}
    acc_b, acc_a = base >= 0.5, adapt >= 0.5
    return dict(n_test=int(len(ys)), ece_before=round(T.ece(base, ys), 3), ece_after=round(T.ece(adapt, ys), 3),
                prec_before=round(float(ys[acc_b].mean()), 3) if acc_b.any() else None,
                prec_after=round(float(ys[acc_a].mean()), 3) if acc_a.any() else None,
                rec_before=round(float(acc_b[ys == 1].mean()), 3), rec_after=round(float(acc_a[ys == 1].mean()), 3))


def reliability(p, y, bins=5):
    edges = np.linspace(0, 1, bins + 1)
    rows = []
    for a, b in zip(edges[:-1], edges[1:]):
        m = (p >= a) & ((p < b) if b < 1 else (p <= b))
        if m.any():
            rows.append(dict(bin=f"{a:.1f}-{b:.1f}", n=int(m.sum()), mean_p=round(float(p[m].mean()), 3),
                             observed=round(float(y[m].mean()), 3)))
    return rows


def main(sources=("bp", "tk", "corrupt", "corrupt_syn")):
    report = {}
    rng = np.random.default_rng(0)
    for source in sources:
        path = os.path.join(C, f"feat_{source}.pkl")
        if not os.path.exists(path):
            continue
        res = pickle.load(open(path, "rb"))
        add = pd.DataFrame([r for x in res for r in x["add"]])
        rem = pd.DataFrame([r for x in res for r in x["rem"]])
        wins = [w for x in res for w in x["wins"]]
        R = dict(classifiers={}, conditions={}, timing={})
        probs = {}
        for kind, df in (("add", add), ("rem", rem)):
            for name, feats in feature_sets(kind).items():
                p = oof(df, feats)
                probs[(kind, name)] = p
                R["classifiers"][f"{kind}:{name}"] = clf_metrics(df.label.values, p)
            # raw Basic Pitch posterior as a probability (no fitting) for calibration comparison
            R["classifiers"][f"{kind}:raw_bp_posterior_uncalibrated"] = clf_metrics(df.label.values, df.bp_note.values)
        pickle.dump(dict(add=add.assign(p_acbp=probs[("add", "acoustic+bp")], p_acbpsym=probs[("add", "acoustic+bp+symbolic")]),
                         rem=rem.assign(p_acbp=probs[("rem", "acoustic+bp")], p_acbpsym=probs[("rem", "acoustic+bp+symbolic")])),
                    open(os.path.join(C, f"probs_{source}.pkl"), "wb"))
        R["reliability_add_acoustic+bp"] = reliability(probs[("add", "acoustic+bp")], add.label.values)
        R["reliability_rem_acoustic+bp"] = reliability(probs[("rem", "acoustic+bp")], rem.label.values)
        R["reliability_add_raw_bp"] = reliability(add.bp_note.values, add.label.values)
        # ---- window-level conditions
        flagged = [w for w in wins if w["n_fn"] + w["n_fp"] > 0]
        conds = {}

        def run(name, fn, sel):
            rows = [window_eval(w, fn(w)) for w in sel]
            return summarise(rows)

        def refined(set_name, **kw):
            a = add.assign(p=probs[("add", set_name)])
            r = rem.assign(p=probs[("rem", set_name)])
            def f(w):
                return build(w, a[(a.pid == w["pid"]) & (a.wi == w["wi"])], r[(r.pid == w["pid"]) & (r.wi == w["wi"])], **kw)
            return f

        def human(set_name):
            a = add.assign(p=probs[("add", set_name)])
            r = rem.assign(p=probs[("rem", set_name)])
            def f(w):
                return build(w, a[(a.pid == w["pid"]) & (a.wi == w["wi"])], r[(r.pid == w["pid"]) & (r.wi == w["wi"])],
                             k_add=w["n_fn"], k_rem=w["n_fp"])
            return f

        def oracle_bound(w):
            a = add[(add.pid == w["pid"]) & (add.wi == w["wi"]) & (add.label == 1)]
            r = rem[(rem.pid == w["pid"]) & (rem.wi == w["wi"]) & (rem.label == 1)]
            return build(w, a.assign(p=1.0), r.assign(p=1.0))

        for sel_name, sel in (("flagged_windows", flagged), ("all_windows", wins)):
            conds[sel_name] = {
                "1_original": run("orig", lambda w: w["inp"], sel),
                "2_local_retranscription_default": run("bpd", lambda w: w["bp_default"], sel),
                "3_local_retranscription_sensitive": run("bps", lambda w: w["bp_sens"], sel),
                "4_ensemble_vote": run("ens", lambda w: cluster_vote([w["inp"], w["bp_default"], w["bp_sens"], w["res"]]), sel),
                "5_midi_informed_acoustic(+bp posteriors)": run("c5", refined("acoustic+bp"), sel),
                "5a_midi_informed_acoustic_only": run("c5a", refined("acoustic"), sel),
                "5b_generic_templates": run("c5g", refined("acoustic_generic_templates"), sel),
                "5c_high_precision(thr 0.8)": run("c5h", refined("acoustic+bp", thr_add=0.8, thr_rem=0.8), sel),
                "6_plus_symbolic_context": run("c6", refined("acoustic+bp+symbolic"), sel),
                "6b_symbolic_only": run("c6b", refined("symbolic_only"), sel),
                "7_human_counts(acoustic+bp)": run("c7", human("acoustic+bp"), sel),
                "8_combined(acoustic+bp+symbolic, human counts)": run("c8", human("acoustic+bp+symbolic"), sel),
                "bound_perfect_decisions_on_candidates": run("orc", oracle_bound, sel),
            }
        R["conditions"] = conds
        R["n_windows"] = dict(all=len(wins), flagged=len(flagged))
        a_h = add.assign(p=probs[("add", "acoustic+bp")])
        r_h = rem.assign(p=probs[("rem", "acoustic+bp")])
        R["human_constraints_one_missing_note"] = human_constraints(a_h, flagged, rng)
        R["review_queue"] = queue_precision(a_h, r_h, flagged)
        R["within_recording_recalibration_add"] = within_recording_adaptation(a_h)
        R["within_recording_recalibration_rem"] = within_recording_adaptation(r_h)
        # candidate coverage of missing notes
        cov_tot, cov_hit = 0, 0
        for w in wins:
            gt, inp = w["gt"], w["inp"]
            m = T.match(gt, inp)
            fn = [gt[i] for i in range(len(gt)) if i not in {a for a, _ in m}]
            cands = add[(add.pid == w["pid"]) & (add.wi == w["wi"])]
            for g in fn:
                cov_tot += 1
                cov_hit += int(((cands.pitch_midi == g[2]) & ((cands.on - g[0]).abs() <= 0.05)).any())
        R["candidate_coverage_of_missing_notes"] = dict(covered=cov_hit, of=cov_tot, rate=round(cov_hit / max(1, cov_tot), 3))
        bysrc = {}
        for src in ("from_bp", "from_res"):
            sub = add[add[src] > 0]
            bysrc[src] = dict(candidates=int(len(sub)), true=int(sub.label.sum()))
        R["candidate_sources"] = bysrc
        R["timing"] = dict(ms_per_add_hypothesis_median=round(float(add.t_ms.median()), 1),
                           ms_per_rem_hypothesis_median=round(float(rem.t_ms.median()), 1),
                           global_fit_s_mean=round(float(np.mean([x["t_global"] for x in res])), 2),
                           hypotheses_per_window_mean=round((len(add) + len(rem)) / len(wins), 1))
        # error-type breakdown for removals: harmonic-related false notes vs others
        brk = {}
        for name, mask in [("octave/12th/2-oct above a sounding note", rem.harm_up > 0),
                           ("not at a harmonic interval above", rem.harm_up == 0)]:
            sub = rem[mask]
            p = probs[("rem", "acoustic+bp")][mask.values]
            brk[name] = clf_metrics(sub.label.values, p)
        R["removal_by_relation"] = brk
        brk = {}
        for name, mask in [("candidate at harmonic interval above a sounding note", add.harm_up > 0),
                           ("candidate not at a harmonic interval", add.harm_up == 0)]:
            sub = add[mask]
            p = probs[("add", "acoustic+bp")][mask.values]
            brk[name] = clf_metrics(sub.label.values, p)
        R["addition_by_relation"] = brk
        report[source] = R
        print("==", source, R["n_windows"], R["candidate_coverage_of_missing_notes"])
        for k, v in R["conditions"]["flagged_windows"].items():
            print(f"  {k:50s} {v}")
    json.dump(report, open(os.path.join(OUT, "refine_results.json"), "w"), indent=1, default=float)
    write_md(report)


def write_md(report):
    L = ["# Experiment R results (generated by analyze.py)", ""]
    for src, R in report.items():
        L += [f"## Source: {src}", "", f"Windows: {R['n_windows']}. Candidate coverage of missing notes: "
              f"{R['candidate_coverage_of_missing_notes']}. Candidate sources: {R['candidate_sources']}.", ""]
        for sel in ("flagged_windows", "all_windows"):
            L += [f"### Conditions, {sel.replace('_', ' ')}", "",
                  "| Condition | P | R | F1 | missing recovered | false removed | correct kept | new false | correct lost |",
                  "|---|---|---|---|---|---|---|---|---|"]
            for k, v in R["conditions"][sel].items():
                L.append(f"| {k} | {v['P']} | {v['R']} | {v['F1']} | {v['fn_recovered']} | {v['fp_removed']} | "
                         f"{v['correct_kept']} | {v['new_false_notes']} | {v['correct_lost']} |")
            L.append("")
        L += ["### Classifiers (out-of-fold, leave one piece out)", "",
              "| Decision:features | n | pos | AUC | AP | prec@0.5 | rec@0.5 | recall@prec≥0.9 | ECE |", "|---|---|---|---|---|---|---|---|---|"]
        for k, v in R["classifiers"].items():
            L.append(f"| {k} | {v['n']} | {v['pos']} | {v.get('auc')} | {v.get('ap')} | {v['prec@0.5']} | {v['rec@0.5']} | {v['recall@prec>=0.9']} | {v['ece']} |")
        L += ["", f"Human constraints (one missing note): `{json.dumps(R['human_constraints_one_missing_note'])}`", "",
              f"Review queue: `{json.dumps(R['review_queue'])}`", "",
              f"Within-recording recalibration (additions): `{json.dumps(R['within_recording_recalibration_add'])}`",
              f"Within-recording recalibration (removals): `{json.dumps(R['within_recording_recalibration_rem'])}`", "",
              f"Removal by relation: `{json.dumps(R['removal_by_relation'])}`", "",
              f"Addition by relation: `{json.dumps(R['addition_by_relation'])}`", "",
              f"Timing: `{json.dumps(R['timing'])}`", ""]
    open(os.path.join(OUT, "refine_results.md"), "w").write("\n".join(L))


if __name__ == "__main__":
    main()
