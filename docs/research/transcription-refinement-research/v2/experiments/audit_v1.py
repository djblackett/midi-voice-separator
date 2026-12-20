"""V2 audit of the V1 evaluation (V2 brief section 2). Reads V1 caches only; changes nothing in V1 outputs.

A1  greedy onset+pitch matching (trlib.match) vs maximum-cardinality matching (mir_eval, Hopcroft-Karp)
A2  onset-only vs onset+offset scoring, onset/offset/duration errors of matched notes
A3  window-boundary consistency: V1 scored each 2 s window on its own; here the refined windows are put back
    into the whole 15 s passage and scored once with mir_eval
A4  per-performance results and piece-level bootstrap confidence intervals
A5  oracle elements of V1 (window flags, centred pitch ranges, exact error counts) vs realistic versions
Run: python -I audit_v1.py   -> ../v2/results/audit/audit_v1.json
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pandas as pd
import mir_eval
import trlib as T
from analyze import build

C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(T.ROOT, "v2", "results", "audit")
os.makedirs(OUT, exist_ok=True)


def arr(notes):
    i = np.array([[a, max(b, a + 0.011)] for a, b, *_ in notes]) if notes else np.zeros((0, 2))
    p = T.midi_hz([n[2] for n in notes]) if notes else np.zeros(0)
    return i, p


def me(ref, est, offset=False):
    if not ref or not est:
        return dict(P=0.0, R=0.0, F=0.0, m=0)
    ri, rp = arr(ref)
    ei, ep = arr(est)
    m = mir_eval.transcription.match_notes(ri, rp, ei, ep, onset_tolerance=0.05,
                                           offset_ratio=0.2 if offset else None, offset_min_tolerance=0.05)
    P, R = len(m) / len(est), len(m) / len(ref)
    return dict(P=P, R=R, F=2 * P * R / (P + R) if P + R else 0.0, m=len(m), pairs=m)


def greedy(ref, est):
    m = T.match(ref, est)
    P, R = len(m) / max(1, len(est)), len(m) / max(1, len(ref))
    return dict(P=P, R=R, F=2 * P * R / (P + R) if P + R else 0.0, m=len(m))


def f1(tp, ne, ng):
    P, R = tp / max(1, ne), tp / max(1, ng)
    return 2 * P * R / (P + R) if P + R else 0.0


def boot(per, key_tp="tp", key_e="ne", key_g="ng", n=2000, seed=0):
    """Piece-level bootstrap of micro F1 (resample pieces with replacement)."""
    rng = np.random.default_rng(seed)
    pieces = sorted(per.piece.unique())
    vals = []
    for _ in range(n):
        s = rng.choice(pieces, len(pieces))
        d = pd.concat([per[per.piece == q] for q in s])
        vals.append(f1(d[key_tp].sum(), d[key_e].sum(), d[key_g].sum()))
    return [round(float(np.percentile(vals, 2.5)), 3), round(float(np.percentile(vals, 97.5)), 3)]


def main():
    P = {p["pid"]: p for p in pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))}
    report = {}
    for src in ("bp", "tk", "corrupt", "corrupt_syn"):
        res = pickle.load(open(os.path.join(C, f"feat_{src}.pkl"), "rb"))
        pr = pickle.load(open(os.path.join(C, f"probs_{src}.pkl"), "rb"))
        add, rem = pr["add"].assign(p=pr["add"].p_acbp), pr["rem"].assign(p=pr["rem"].p_acbp)
        R = {}
        # ---- A1/A2 whole-passage input scoring
        rows = []
        on_err, off_err, dur_rel = [], [], []
        for r in res:
            pid = r["wins"][0]["pid"]
            gt, inp = P[pid]["gt"], r["inp"]
            g, m0, m1 = greedy(gt, inp), me(gt, inp), me(gt, inp, offset=True)
            for i, j in m0["pairs"]:
                on_err.append(inp[j][0] - gt[i][0]); off_err.append(inp[j][1] - gt[i][1])
                dur_rel.append((inp[j][1] - inp[j][0]) / max(0.02, gt[i][1] - gt[i][0]))
            rows.append(dict(pid=pid, piece=P[pid]["piece"], ng=len(gt), ne=len(inp), greedy_tp=g["m"], tp=m0["m"],
                             tp_off=m1["m"]))
        per = pd.DataFrame(rows)
        R["A1_matching"] = dict(
            greedy_F1=round(f1(per.greedy_tp.sum(), per["ne"].sum(), per.ng.sum()), 4),
            max_cardinality_F1=round(f1(per.tp.sum(), per["ne"].sum(), per.ng.sum()), 4),
            passages_where_counts_differ=int((per.greedy_tp != per.tp).sum()),
            matched_pairs_greedy=int(per.greedy_tp.sum()), matched_pairs_max=int(per.tp.sum()))
        R["A2_onset_offset"] = dict(
            onset_only_F1=round(f1(per.tp.sum(), per["ne"].sum(), per.ng.sum()), 3),
            onset_offset_F1=round(f1(per.tp_off.sum(), per["ne"].sum(), per.ng.sum()), 3),
            matched_onset_error_ms_median_abs=round(1000 * float(np.median(np.abs(on_err))), 1),
            matched_onset_error_ms_p90_abs=round(1000 * float(np.percentile(np.abs(on_err), 90)), 1),
            matched_offset_error_ms_median=round(1000 * float(np.median(off_err)), 1),
            matched_offset_error_ms_median_abs=round(1000 * float(np.median(np.abs(off_err))), 1),
            duration_ratio_est_over_ref_median=round(float(np.median(dur_rel)), 3),
            note="reference offsets are pedal-extended (Onsets-and-Frames convention), as in V1")
        # ---- A3 boundary consistency and passage-level re-scoring of V1 condition 5
        straddle = 0
        for r in res:
            pid = r["wins"][0]["pid"]
            gt, inp = P[pid]["gt"], r["inp"]
            for i, j in me(gt, inp)["pairs"]:
                wg = [k for k, w in enumerate(r["wins"]) if w["w0"] <= gt[i][0] < w["w1"]]
                we = [k for k, w in enumerate(r["wins"]) if w["w0"] <= inp[j][0] < w["w1"]]
                straddle += int(wg != we)
        conds = {}
        for cname, kw, sel in [("original", None, "flagged"), ("5_acoustic+bp", {}, "flagged"),
                               ("5c_thr0.8", dict(thr_add=0.8, thr_rem=0.8), "flagged"),
                               ("5_acoustic+bp_all_windows", {}, "all")]:
            prow = []
            for r in res:
                pid = r["wins"][0]["pid"]
                gt, inp = P[pid]["gt"], list(r["inp"])
                est = list(inp)
                if kw is not None:
                    est = [n for n in inp if not any(w["w0"] <= n[0] < w["w1"] and (sel == "all" or w["n_fn"] + w["n_fp"] > 0)
                                                     for w in r["wins"])]
                    for w in r["wins"]:
                        if sel == "all" or w["n_fn"] + w["n_fp"] > 0:
                            est += build(w, add[(add.pid == pid) & (add.wi == w["wi"])],
                                         rem[(rem.pid == pid) & (rem.wi == w["wi"])], **kw)
                m0 = me(gt, sorted(est))
                prow.append(dict(pid=pid, piece=P[pid]["piece"], ng=len(gt), ne=len(est), tp=m0["m"],
                                 tp_off=me(gt, sorted(est), True)["m"]))
            d = pd.DataFrame(prow)
            conds[cname] = dict(F1=round(f1(d.tp.sum(), d["ne"].sum(), d.ng.sum()), 3), F1_ci95_piece_bootstrap=boot(d),
                                F1_onset_offset=round(f1(d.tp_off.sum(), d["ne"].sum(), d.ng.sum()), 3),
                                per_passage_F1={x.pid: round(f1(x.tp, x.ne, x.ng), 3) for x in d.itertuples()})
        base = pd.DataFrame([dict(pid=k, d=v) for k, v in conds["5_acoustic+bp"]["per_passage_F1"].items()])
        diffs = [conds["5_acoustic+bp"]["per_passage_F1"][k] - conds["original"]["per_passage_F1"][k] for k in conds["original"]["per_passage_F1"]]
        R["A3_boundaries"] = dict(matched_pairs_whose_ref_and_est_fall_in_different_windows=straddle,
                                  passage_level_rescoring=conds,
                                  passages_improved=int(sum(x > 0.0005 for x in diffs)),
                                  passages_worse=int(sum(x < -0.0005 for x in diffs)), of=len(diffs))
        report[src] = R
        print(src, json.dumps({k: (v if k != "A3_boundaries" else {kk: vv for kk, vv in v.items() if kk != "passage_level_rescoring"}) for k, v in R.items()}), flush=True)
        for k, v in conds.items():
            print("   ", k, v["F1"], v["F1_ci95_piece_bootstrap"], "onset+offset", v["F1_onset_offset"])
    # ---- A5 hint realism on the V1 Basic Pitch candidates
    pr = pickle.load(open(os.path.join(C, "probs_bp.pkl"), "rb"))
    add = pr["add"].assign(p=pr["add"].p_acbp)
    res = pickle.load(open(os.path.join(C, "feat_bp.pkl"), "rb"))
    rng = np.random.default_rng(1)
    tally = {k: [0, 0] for k in ["centred_range_pm4", "random_position_range_9", "random_position_range_9+onset_jitter_0.25"]}
    for r in res:
        for w in r["wins"]:
            if w["n_fn"] + w["n_fp"] == 0:
                continue
            gt, inp = w["gt"], w["inp"]
            m = T.match(gt, inp)
            fn = [gt[i] for i in range(len(gt)) if i not in {a for a, _ in m}]
            c = add[(add.pid == w["pid"]) & (add.wi == w["wi"])]
            for g in fn:
                lo = g[2] - rng.integers(0, 9)
                onh = g[0] + rng.uniform(-0.1, 0.1)
                onh2 = g[0] + rng.uniform(-0.25, 0.25)
                for k, sub in [("centred_range_pm4", c[((c.pitch_midi - g[2]).abs() <= 4) & ((c.on - onh).abs() <= 0.15)]),
                               ("random_position_range_9", c[(c.pitch_midi >= lo) & (c.pitch_midi <= lo + 8) & ((c.on - onh).abs() <= 0.15)]),
                               ("random_position_range_9+onset_jitter_0.25", c[(c.pitch_midi >= lo) & (c.pitch_midi <= lo + 8) & ((c.on - onh2).abs() <= 0.3)])]:
                    tally[k][1] += 1
                    if len(sub):
                        t = sub.sort_values("p", ascending=False).iloc[0]
                        tally[k][0] += int(t.pitch_midi == g[2] and abs(t.on - g[0]) <= 0.05)
    report["A5_hint_realism_bp_top1"] = {k: dict(success=v[0], of=v[1], rate=round(v[0] / max(1, v[1]), 3)) for k, v in tally.items()}
    flagged = sum(1 for r in res for w in r["wins"] if w["n_fn"] + w["n_fp"] > 0)
    report["A5_oracle_elements"] = dict(
        flagged_windows_chosen_with_ground_truth=f"{flagged}/{sum(len(r['wins']) for r in res)} windows (bp)",
        human_counts_condition_used_exact_error_counts=True,
        pitch_range_hint_centred_on_true_pitch=True)
    print(report["A5_hint_realism_bp_top1"])
    json.dump(report, open(os.path.join(OUT, "audit_v1.json"), "w"), indent=1, default=float)


if __name__ == "__main__":
    main()
