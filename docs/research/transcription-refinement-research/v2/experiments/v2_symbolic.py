"""V2 experiment S: symbolic structure generates acoustic questions (V2 brief section 8).

Symbolic generators read only the imported MIDI and emit Requests (pitch set + onset interval). Every request
is then answered by the same acoustic search and verifier as a musician's request (models and thresholds from
the other fold). Musical expectation never enters the verifier's features.

Generators: voice_gap (gaps in pitch-proximity voices), motif (missing member of a repeated pattern found by
time-shift self-similarity), grid (missing attack in a regular onset stream, chord-tone pitches), bass_gap.

Conditions compared on the 32 real passages with the Basic Pitch input:
  acoustic_sweep   no hints: 'measure'-style search tiled over the passage (acoustic generation alone)
  symbolic         symbolic requests only
  human            musician requests (from v2_collect: 'measure' kind, i.e. "a missing note in this bar")
  human+symbolic   the musician's bar restricted to the symbolic requests that fall inside it
Adversarial test (synthetic, Salamander renders): notes that the motif generator would ask about are removed
from the MIDI; in version M they are still played (missing), in version U they are not played (unplayed but
expected). The requests are identical in M and U; only the audio differs.

Run: python -I v2_symbolic.py  -> ../v2/results/symbolic/symbolic_results.json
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
import trlib as T
import v2lib as L
import v2_collect as VC
from v2_targeted import VERIFIERS
from v2_refits import fold

OUT = os.path.join(T.ROOT, "v2", "results", "symbolic")
os.makedirs(OUT, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
FEATS = VERIFIERS["full"]


# ------------------------------------------------------------------ symbolic generators
def voices(notes, max_gap=0.8, max_leap=7):
    vs = []
    for n in sorted(notes, key=lambda n: (n[0], -n[2])):
        best, bd = None, 1e9
        for v in vs:
            last = v[-1]
            if n[0] - last[0] < 0.03 or n[0] - last[1] > max_gap:
                continue
            d = abs(n[2] - last[2])
            if d <= max_leap and d < bd:
                best, bd = v, d
        if best is None:
            vs.append([n])
        else:
            best.append(n)
    return [v for v in vs if len(v) >= 4]


def gen_voice_gap(notes):
    out = []
    for v in voices(notes):
        on = np.array([n[0] for n in v])
        ioi = np.diff(on)
        for k in range(len(ioi)):
            ctx = ioi[max(0, k - 6):k]
            if len(ctx) < 3:
                continue
            med = float(np.median(ctx))
            if med < 0.08 or ioi[k] > 1.5:
                continue
            if 1.7 * med <= ioi[k] <= 4.3 * med:
                a, b = v[k], v[k + 1]
                for j in range(1, int(round(ioi[k] / med))):
                    t = a[0] + j * med
                    lo, hi = min(a[2], b[2]) - 2, max(a[2], b[2]) + 2
                    out.append(L.Request(range(lo, hi + 1), t - 0.08, t + 0.08, "sym_voice_gap"))
    return out


def gen_motif(notes, min_count=8):
    on = np.array([n[0] for n in notes])
    pp = np.array([n[2] for n in notes])
    diffs = []
    for i in range(len(notes)):
        same = np.where((pp == pp[i]) & (on > on[i] + 0.4) & (on < on[i] + 8))[0]
        diffs += list(on[same] - on[i])
    if not diffs:
        return []
    h, e = np.histogram(diffs, bins=np.arange(0.4, 8.0, 0.03))
    peaks = [i for i in np.argsort(-h)[:6] if h[i] >= min_count]
    out = []
    for i in peaks:
        D = (e[i] + e[i + 1]) / 2
        for sgn in (1, -1):
            for n in notes:
                t = n[0] + sgn * D
                if not 0.5 <= t <= 14.3:
                    continue
                if any(m[2] == n[2] and abs(m[0] - t) <= 0.06 for m in notes):
                    continue
                nb = sorted(notes, key=lambda m: abs(m[0] - n[0]))[1:6]
                ok = sum(any(q[2] == m[2] and abs(q[0] - (m[0] + sgn * D)) <= 0.06 for q in notes) for m in nb)
                if ok >= 3:
                    out.append(L.Request([n[2]], t - 0.08, t + 0.08, "sym_motif", dict(shift=float(sgn * D))))
    return dedupe(out)


def gen_grid(notes):
    ons = np.unique(np.round([n[0] for n in notes], 2))
    out = []
    for k in range(1, len(ons) - 1):
        loc = ons[(ons > ons[k] - 1.0) & (ons < ons[k] + 1.0)]
        if len(loc) < 5:
            continue
        g = float(np.median(np.diff(loc)))
        gap = ons[k + 1] - ons[k]
        if g >= 0.06 and 1.8 * g <= gap <= 2.3 * g:
            t = ons[k] + gap / 2
            pcs = sorted({n[2] for n in notes if abs(n[0] - t) <= 1.0})
            out.append(L.Request(pcs, t - 0.06, t + 0.06, "sym_grid"))
    return out


def gen_bass_gap(notes):
    cl = {}
    for n in notes:
        cl.setdefault(round(n[0] / 0.04), []).append(n)
    low = sorted(min(v, key=lambda n: n[2]) for v in cl.values())
    low = [n for n in low if n[2] < 60]
    out = []
    on = np.array([n[0] for n in low])
    for k in range(3, len(low) - 1):
        med = float(np.median(np.diff(on[k - 3:k + 1])))
        gap = on[k + 1] - on[k]
        if med >= 0.1 and 1.8 * med <= gap <= 3.2 * med and gap < 1.6:
            t = on[k] + med
            out.append(L.Request(range(low[k][2] - 5, low[k][2] + 6), t - 0.08, t + 0.08, "sym_bass_gap"))
    return out


def dedupe(reqs):
    out = []
    for r in reqs:
        if not any(set(r.pitches) == set(q.pitches) and abs(r.t0 - q.t0) < 0.05 for q in out):
            out.append(r)
    return out


def symbolic_requests(notes):
    return dedupe(gen_voice_gap(notes) + gen_motif(notes) + gen_grid(notes) + gen_bass_gap(notes))


# ------------------------------------------------------------------ evaluation helpers
class Full:
    def __init__(self, m):
        self.m = m

    def predict_proba(self, rows):
        X = np.nan_to_num(np.array([[r.get(k, 0.0) for k in FEATS] for r in rows], float))
        return self.m.predict_proba(X)


def answer(ctx, req, cheap, full, k=30):
    cells, X = L.cell_features(ctx, req.pitches, L.grid(req.t0, req.t1, 0.02))
    if not cells:
        return None
    pc = cheap.predict_proba(X)[:, 1]
    from v2_refits import nms_top
    top = nms_top(cells, pc, k)
    best = None
    ci = {n: j for j, n in enumerate(L.CHEAP)}
    rows = []
    for i in top:
        x = {n: float(X[i, j]) for n, j in ci.items()}
        for d in (0.15, 0.4, 1.0):
            for kk, v in L.refit_feats(ctx, cells[i][0], cells[i][1], d, n_iter=5, generic=(d == 0.4)).items():
                x[f"{kk}@{d}"] = v
        rows.append(x)
    pf = full.predict_proba(rows)[:, 1]
    j = int(np.argmax(pf))
    return dict(p=cells[top[j]][0], on=cells[top[j]][1], score=float(pf[j]))


def models_for(piece):
    A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
    cheap = pickle.load(open(os.path.join(VC.OUT, "cheap_models.pkl"), "rb"))
    f = fold(piece)
    RQ = A["RQ"]
    thr = {b: float(RQ[(RQ.fold == f) & (RQ.base == b)].thr.iloc[0]) for b in ("point", "range9", "measure", "attack")}
    return cheap[("bp", f)], Full(A["models"][("full", f)]), thr


def real_job(i):
    P = VC.passages()
    p = P[i]
    cheap, full, thr = models_for(p["piece"])
    inp = list(p["bp"])
    miss = VC.missing_notes(p["gt"], inp)
    v1c = VC.v1_candidates(p, "bp") or []
    ctx = L.Ctx(p["audio"], inp, p["raw_note"], p["raw_onset"], generic=True)
    rows = []
    for r in symbolic_requests(inp):
        contains = [g for g in miss if r.t0 - 0.05 <= g[0] <= r.t1 + 0.05 and g[2] in r.pitches]
        a = answer(ctx, r, cheap, full)
        if a is None:
            continue
        t = thr["point"] if len(r.pitches) == 1 else thr["range9"]
        correct = L.hit((a["p"], a["on"]), miss)
        tgt_unc = [g for g in contains if not any(c[1] == g[2] and abs(c[0] - g[0]) <= 0.05 for c in v1c)]
        rows.append(dict(pid=p["pid"], piece=p["piece"], cond="symbolic", gen=r.kind, contains=len(contains) > 0,
                         contains_uncovered=len(tgt_unc) > 0, accept=a["score"] >= t, correct=correct,
                         correct_uncovered=correct and any(a["p"] == g[2] and abs(a["on"] - g[0]) <= 0.05 for g in tgt_unc),
                         key=(a["p"], round(a["on"], 2)), score=a["score"]))
    # acoustic sweep: 2 s tiles over the passage, all pitches, accept the top hypothesis of each tile
    for t0 in np.arange(0.5, 14.3, 2.0):
        r = L.Request(range(21, 109), t0, min(14.3, t0 + 2.0), "sweep")
        a = answer(ctx, r, cheap, full)
        if a is None:
            continue
        correct = L.hit((a["p"], a["on"]), miss)
        unc = correct and not any(c[1] == a["p"] and abs(c[0] - a["on"]) <= 0.05 for c in v1c)
        rows.append(dict(pid=p["pid"], piece=p["piece"], cond="acoustic_sweep", gen="sweep", contains=True,
                         contains_uncovered=True, accept=a["score"] >= thr["measure"], correct=correct,
                         correct_uncovered=unc, key=(a["p"], round(a["on"], 2)), score=a["score"]))
    # human+symbolic: the musician's bar (from v2_collect 'measure' targets) restricted to symbolic requests inside it
    d = pickle.load(open(os.path.join(VC.OUT, f"collect_bp_{p['pid']}.pkl"), "rb"))
    sym = symbolic_requests(inp)
    for rq in d["requests"]:
        if rq["kind"] != "measure":
            continue
        g = rq["meta"]["target"]
        inside = [s for s in sym if rq["t0"] <= s.t0 and s.t1 <= rq["t1"]]
        best = None
        for s in inside:
            a = answer(ctx, s, cheap, full)
            if a and (best is None or a["score"] > best["score"]):
                best = a
        rec = best is not None and best["score"] >= thr["range9"] and best["p"] == g[2] and abs(best["on"] - g[0]) <= 0.05
        rows.append(dict(pid=p["pid"], piece=p["piece"], cond="human+symbolic", gen="measure∩symbolic",
                         contains=any(g[2] in s.pitches and s.t0 - 0.05 <= g[0] <= s.t1 + 0.05 for s in inside),
                         contains_uncovered=rq["target_covered_v1"] is False, accept=bool(best and best["score"] >= thr["range9"]),
                         correct=bool(best and L.hit((best["p"], best["on"]), miss)), correct_uncovered=rec and rq["target_covered_v1"] is False,
                         key=None, score=best["score"] if best else 0.0, target_rec=rec, n_inside=len(inside)))
    print("symbolic real", p["pid"], len(rows), flush=True)
    return rows


def adversarial_job(i):
    P = VC.passages()
    p = P[i]
    cheap, full, thr = models_for(p["piece"])
    gt = list(p["gt"])
    rng = np.random.default_rng(500 + i)
    # notes that are members of a repeated pattern (a same-pitch note exists at +-D for a pattern shift D)
    full_req = gen_motif(gt, min_count=6)
    shifts = sorted({round(abs(r.meta["shift"]), 2) for r in full_req}) or []
    cand = []
    on = np.array([n[0] for n in gt])
    D = None
    if not shifts:
        diffs = []
        for a in gt:
            diffs += [b[0] - a[0] for b in gt if b[2] == a[2] and 0.4 < b[0] - a[0] < 8]
        if diffs:
            h, e = np.histogram(diffs, bins=np.arange(0.4, 8.0, 0.03))
            D = float((e[np.argmax(h)] + e[np.argmax(h) + 1]) / 2)
    for n in gt:
        for Dx in (shifts or ([D] if D else [])):
            if any(m[2] == n[2] and abs(m[0] - (n[0] - Dx)) <= 0.04 for m in gt) and 1.0 <= n[0] <= 14.0:
                cand.append(n)
                break
    rng.shuffle(cand)
    removed = []
    for n in cand:
        if all(abs(n[0] - m[0]) > 0.3 for m in removed):
            removed.append(n)
        if len(removed) >= 6:
            break
    if not removed:
        return []
    midi = [n for n in gt if n not in removed]
    xM = p["syn"]
    xU = T.render(midi, 15.5)[: len(xM)]
    xU = xU / (np.abs(T.render(gt, 15.5)[: len(xM)]).max() + 1e-9) * 0.8
    rows = []
    reqs = symbolic_requests(midi)
    for ver, x in (("M_played_missing_from_midi", xM), ("U_unplayed", xU)):
        _, raw = T.basic_pitch(x, return_raw=True)
        ctx = L.Ctx(x, midi, raw["note"], raw["onset"], generic=True)
        for n in removed:
            rs = [r for r in reqs if n[2] in r.pitches and r.t0 - 0.05 <= n[0] <= r.t1 + 0.05]
            asked = len(rs) > 0
            acc = anyacc = False
            if asked:
                bs = None
                for r in rs[:3]:
                    a = answer(ctx, r, cheap, full)
                    if a and (bs is None or a["score"] > bs["score"]):
                        bs = a
                t = thr["point"]
                acc = bool(bs and bs["score"] >= t and bs["p"] == n[2] and abs(bs["on"] - n[0]) <= 0.05)
                anyacc = bool(bs and bs["score"] >= t)
            rows.append(dict(pid=p["pid"], piece=p["piece"], version=ver, asked=asked, accepted_note=acc,
                             accepted_anything=anyacc if asked else False))
    print("symbolic adversarial", p["pid"], len(rows), flush=True)
    return rows


def summarise(df):
    out = {}
    for cond, g in df.groupby("cond"):
        out[cond] = dict(requests=int(len(g)), contain_missing=round(float(g.contains.mean()), 3),
                         accepted=int(g.accept.sum()), accepted_correct=int((g.accept & g.correct).sum()),
                         accepted_false=int((g.accept & ~g.correct).sum()),
                         precision_of_accepts=round(float(g[g.accept].correct.mean()), 3) if g.accept.any() else None,
                         new_uncovered_recovered=int((g.accept & g.correct_uncovered).sum()))
        if cond == "symbolic":
            out[cond]["by_generator"] = {k: dict(requests=int(len(h)), contain_missing=round(float(h.contains.mean()), 3),
                                                 accepted_correct=int((h.accept & h.correct).sum()), accepted_false=int((h.accept & ~h.correct).sum()))
                                         for k, h in g.groupby("gen")}
        if cond == "human+symbolic":
            out[cond]["target_recovered_rate"] = round(float(g.target_rec.mean()), 3)
            out[cond]["target_recovered_rate_uncovered"] = round(float(g[g.contains_uncovered].target_rec.mean()), 3) if g.contains_uncovered.any() else None
            out[cond]["symbolic_requests_inside_bar_median"] = float(g.n_inside.median())
            out[cond]["target_inside_a_symbolic_request"] = round(float(g.contains.mean()), 3)
    return out


DONE_MARKER = os.path.join(T.ROOT, "cache", "v2", "done_" + os.path.basename(__file__) + ".flag")


def main():
    if os.path.exists(DONE_MARKER) or os.path.exists(DONE_MARKER + ".running"):
        print("already done or running elsewhere, skipping")
        return
    open(DONE_MARKER + ".running", "w").write("running")
    P = VC.passages()
    with ProcessPoolExecutor(NW) as ex:
        real = [r for rs in ex.map(real_job, range(len(P))) for r in rs]
        adv = [r for rs in ex.map(adversarial_job, range(len(P))) for r in rs]
    df = pd.DataFrame(real)
    R = dict(real_bp_input=summarise(df))
    # unique notes recovered per condition (several requests can find the same note)
    uniq = {}
    for cond, g in df.groupby("cond"):
        ok = g[g.accept & g.correct & g.key.notna()]
        uniq[cond] = int(len({(r.pid, r.key) for r in ok.itertuples()}))
    R["real_bp_input"]["unique_correct_notes_added"] = uniq
    A = pd.DataFrame(adv)
    if len(A):
        R["adversarial_unplayed_vs_missing"] = {v: dict(notes=int(len(g)), asked_by_symbolic=round(float(g.asked.mean()), 3),
                                                        accepted_the_note=round(float(g.accepted_note.mean()), 3),
                                                        accepted_the_note_given_asked=round(float(g[g.asked].accepted_note.mean()), 3) if g.asked.any() else None,
                                                        accepted_anything_given_asked=round(float(g[g.asked].accepted_anything.mean()), 3) if g.asked.any() else None)
                                                for v, g in A.groupby("version")}
    pickle.dump(dict(real=df, adv=A), open(os.path.join(VC.OUT, "symbolic_all.pkl"), "wb"))
    json.dump(R, open(os.path.join(OUT, "symbolic_results.json"), "w"), indent=1, default=float)
    print(json.dumps(R, indent=1, default=float))


if __name__ == "__main__":
    main()
    open(DONE_MARKER, "w").write("ok")
