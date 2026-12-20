"""V2 experiment N: note boundaries and rhythm (V2 brief section 10).

N1  Offsets: three different things. (1) key release in the performance MIDI, (2) sounding end (pedal-extended,
    the V1 reference), (3) notated duration (not in MAESTRO; not attempted). For notes matched between the
    imported MIDI and the reference, an acoustic sounding-end estimate (adapted NMF activation falling 20 dB
    below its peak) is compared with (1) and (2), separately for notes released with the pedal up or down.
N2  Repeated notes merged into one long note: every imported note longer than 0.3 s is scanned for an internal
    re-strike of the same pitch (20 ms steps); verifier score vs whether the reference has a re-strike there.
N3  Sustained notes split into two: V1 removal decisions on split-type false notes (dev pieces).
N4  Onset placement and duration of notes recovered by the targeted search.
Run: python -I v2_boundaries.py  -> ../v2/results/boundaries/boundaries_results.json
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
from concurrent.futures import ProcessPoolExecutor
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score
import pretty_midi
import trlib as T
import v2lib as L
import v2_collect as VC
from v2_refits import fold
from v2_targeted import VERIFIERS
from audit_v1 import me

OUT = os.path.join(T.ROOT, "v2", "results", "boundaries")
os.makedirs(OUT, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
FEATS = VERIFIERS["full"]


def manifest_all():
    rows = []
    for f in ("manifest.tsv", "manifest_v2.tsv"):
        for line in open(os.path.join(T.DATA, "maestro", f)):
            c = line.rstrip("\n").split("\t")
            rows.append(dict(midi=c[3]))
    return rows


def raw_notes_and_pedal(midi_rel, start, dur):
    pm = pretty_midi.PrettyMIDI(os.path.join(T.DATA, "maestro", "maestro-v3.0.0", midi_rel))
    inst = pm.instruments[0]
    cc = sorted((c.time, c.value >= 64) for c in inst.control_changes if c.number == 64)
    def pedal_at(t):
        st = False
        for tt, d in cc:
            if tt > t:
                break
            st = d
        return st
    notes = [(n.start - start, n.end - start, n.pitch, n.velocity) for n in inst.notes if start <= n.start < start + dur]
    return notes, pedal_at, start


def job(i):
    P = VC.passages()
    p = P[i]
    man = manifest_all()[p["piece"]]
    raw, pedal_at, st = raw_notes_and_pedal(man["midi"], p["start"], 15.0)
    out = dict(off=[], restrike=[])
    for src in ("bp", "tk"):
        inp = VC.get_input(p, src)
        ctx = L.Ctx(p["audio"], inp, p["raw_note"], p["raw_onset"], generic=(src == "bp"))
        m = me(p["gt"], inp)
        for gi, ei in m["pairs"]:
            g, e = p["gt"][gi], inp[ei]
            r = min(raw, key=lambda n: (n[2] != g[2], abs(n[0] - g[0])))
            if r[2] != g[2] or abs(r[0] - g[0]) > 0.01:
                continue
            row = ctx.H[g[2] - 21]
            a = T.t2f(g[0])
            nxt = [n[0] for n in inp if n[2] == g[2] and n[0] > e[0] + 0.05]
            b = min(ctx.TT, T.t2f(min(nxt) if nxt else 15.0))
            seg = row[a:b]
            if len(seg) < 4:
                continue
            pk = seg[:max(4, int(0.15 * T.FPS))].max()
            below = np.where(seg[int(0.05 * T.FPS):] < 0.1 * pk)[0]
            est = (a + int(0.05 * T.FPS) + (below[0] if len(below) else len(seg) - int(0.05 * T.FPS))) / T.FPS
            out["off"].append(dict(src=src, pid=p["pid"], pedal_down_at_release=bool(pedal_at(r[1] + st)),
                                   key_release=r[1], sounding_end=g[1], input_off=e[1], acoustic_end=est,
                                   capped=bool(nxt and b == T.t2f(min(nxt)))))
        if src != "bp":
            continue
        # N2: re-strike scan inside long imported notes
        A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
        cheap = pickle.load(open(os.path.join(VC.OUT, "cheap_models.pkl"), "rb"))[("bp", fold(p["piece"]))]
        full = A["models"][("full", fold(p["piece"]))]
        ci = {n: j for j, n in enumerate(L.CHEAP)}
        for n in inp:
            if n[1] - n[0] < 0.3 or n[0] > 14.0:
                continue
            onsets = L.grid(n[0] + 0.1, min(n[1] - 0.05, 14.4), 0.02)
            # cell_features skips cells within 50 ms of an existing onset of this pitch, which is what we want
            cells, X = L.cell_features(ctx, [n[2]], onsets)
            if not cells:
                continue
            pc = cheap.predict_proba(X)[:, 1]
            top = list(np.argsort(-pc)[:3])
            best, best_on = 0.0, None
            for j in top:
                x = {k: float(X[j, c]) for k, c in ci.items()}
                for d in (0.15, 0.4, 1.0):
                    for k, v in L.refit_feats(ctx, cells[j][0], cells[j][1], d, n_iter=5, generic=(d == 0.4)).items():
                        x[f"{k}@{d}"] = v
                s = float(full.predict_proba(np.nan_to_num(np.array([[x.get(k, 0.0) for k in FEATS]])))[0, 1])
                if s > best:
                    best, best_on = s, cells[j][1]
            truth = [g for g in p["gt"] if g[2] == n[2] and n[0] + 0.08 < g[0] < n[1] - 0.03]
            out["restrike"].append(dict(pid=p["pid"], piece=p["piece"], dur=n[1] - n[0], score=best,
                                        y=int(len(truth) > 0),
                                        loc_ok=int(any(abs(g[0] - best_on) <= 0.05 for g in truth)) if best_on else 0))
    print("boundaries", p["pid"], len(out["off"]), len(out["restrike"]), flush=True)
    return out


DONE_MARKER = os.path.join(T.ROOT, "cache", "v2", "done_" + os.path.basename(__file__) + ".flag")


def main():
    if os.path.exists(DONE_MARKER) or os.path.exists(DONE_MARKER + ".running"):
        print("already done or running elsewhere, skipping")
        return
    open(DONE_MARKER + ".running", "w").write("running")
    P = VC.passages()
    with ProcessPoolExecutor(NW) as ex:
        res = list(ex.map(job, range(len(P))))
    OFF = pd.DataFrame([r for x in res for r in x["off"]])
    RS = pd.DataFrame([r for x in res for r in x["restrike"]])
    R = {}
    n1 = {}
    for (src, ped), g in OFF.groupby(["src", "pedal_down_at_release"]):
        g = g[~g.capped]
        n1[f"{src}, pedal {'down' if ped else 'up'} at key release"] = dict(
            n=int(len(g)),
            acoustic_end_minus_key_release_ms_median_abs=round(1000 * float((g.acoustic_end - g.key_release).abs().median()), 1),
            acoustic_end_minus_sounding_end_ms_median_abs=round(1000 * float((g.acoustic_end - g.sounding_end).abs().median()), 1),
            input_off_minus_key_release_ms_median_abs=round(1000 * float((g.input_off - g.key_release).abs().median()), 1),
            input_off_minus_sounding_end_ms_median_abs=round(1000 * float((g.input_off - g.sounding_end).abs().median()), 1),
            sounding_minus_key_release_ms_median=round(1000 * float((g.sounding_end - g.key_release).median()), 1))
    R["N1_offsets"] = n1
    if len(RS):
        R["N2_restrike_scan_inside_long_bp_notes"] = dict(
            notes_scanned=int(len(RS)), with_true_restrike=int(RS.y.sum()),
            auc=round(float(roc_auc_score(RS.y, RS.score)), 3) if 0 < RS.y.sum() < len(RS) else None,
            **{f"flag@{t}": dict(flagged=int((RS.score >= t).sum()), precision=round(float(RS[RS.score >= t].y.mean()), 3) if (RS.score >= t).any() else None,
                                 recall=round(float(RS[RS.y == 1].score.ge(t).mean()), 3),
                                 location_correct_given_true_flag=round(float(RS[(RS.score >= t) & (RS.y == 1)].loc_ok.mean()), 3) if ((RS.score >= t) & (RS.y == 1)).any() else None)
               for t in (0.3, 0.5, 0.7)})
    # N3: split-type false notes in V1 removal decisions (dev pieces, out-of-fold V1 probabilities)
    pr = pickle.load(open(os.path.join(T.ROOT, "cache", "probs_bp.pkl"), "rb"))
    rem = pr["rem"]
    res_v1 = pickle.load(open(os.path.join(T.ROOT, "cache", "feat_bp.pkl"), "rb"))
    inp_by = {r["wins"][0]["pid"]: r["inp"] for r in res_v1}
    split = []
    for row in rem.itertuples():
        inp = inp_by[row.pid]
        prev = [n for n in inp if n[2] == row.pitch_midi and n[0] < row.on - 0.05 and n[1] >= row.on - 0.15]
        if prev:
            split.append(dict(y=row.label, p=row.p_acbp))
    S = pd.DataFrame(split)
    if len(S) and 0 < S.y.sum() < len(S):
        R["N3_same_pitch_note_following_a_sounding_note"] = dict(n=int(len(S)), false_split_notes=int(S.y.sum()),
                                                                 true_repeated_notes=int((S.y == 0).sum()),
                                                                 v1_removal_auc=round(float(roc_auc_score(S.y, S.p)), 3),
                                                                 removed_at_p05=dict(false=int(((S.p >= 0.5) & (S.y == 1)).sum()),
                                                                                     true_wrongly=int(((S.p >= 0.5) & (S.y == 0)).sum())))
    # N4: onset placement and duration of accepted, correct targeted additions
    A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
    RQ, EV = A["RQ"], A["EV"]
    errs, dr = [], []
    D = {}
    for row in RQ[(RQ.accept_target) & (~RQ.is_null)].itertuples():
        if row.pid not in D:
            D[row.pid] = pickle.load(open(os.path.join(VC.OUT, f"collect_bp_{row.pid}.pkl"), "rb"))
        d = D[row.pid]
        r = d["requests"][row.ri]
        tgt = r["meta"]["target"]
        sub = EV[(EV.pid == row.pid) & (EV.ri == row.ri)].sort_values("p_full", ascending=False).iloc[0]
        errs.append(1000 * (sub.on - tgt[0]))
        ref = r["ref"][int(sub.i)]
        dur = max((0.15, 0.4, 1.0), key=lambda dd: ref[dd]["dl_rel_att"])
        dr.append(dict(est=dur, ref=tgt[1] - tgt[0]))
    if errs:
        DR = pd.DataFrame(dr)
        R["N4_recovered_notes"] = dict(n=len(errs), onset_error_ms_median_abs=round(float(np.median(np.abs(errs))), 1),
                                       onset_error_ms_p90_abs=round(float(np.percentile(np.abs(errs), 90)), 1),
                                       duration_class_vs_reference={f"{k}s": dict(n=int(len(g)), ref_duration_median_s=round(float(g.ref.median()), 2))
                                                                    for k, g in DR.groupby("est")})
    json.dump(R, open(os.path.join(OUT, "boundaries_results.json"), "w"), indent=1, default=float)
    print(json.dumps(R, indent=1, default=float))


if __name__ == "__main__":
    main()
    open(DONE_MARKER, "w").write("ok")
