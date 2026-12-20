"""Experiment R: local refinement of imperfect transcriptions (brief sections 4, 6, 7, 8, 9, 13).

For each passage (8 MAESTRO pieces x 2 excerpts of 15 s) and each imperfect-transcription source:
  bp       Basic Pitch on the real recording (real errors)
  tk       Transkun on the real recording (real errors of a strong piano model)
  corrupt  ground truth with controlled corruptions modelled on Basic Pitch's measured error mix
  corrupt_syn  the same corruptions, on a Salamander rendering of the ground truth (synthetic audio)

the passage is cut into 2 s "musician-selected" windows. In each window we generate candidate additions
(Basic Pitch at high sensitivity on the cropped audio; harmonic salience of the NMF residual) and consider
every existing note for removal. Each hypothesis gets acoustic features from a MIDI-informed NMF with
recording-specific templates learned from the imperfect MIDI, plus Basic Pitch posteriors and simple
symbolic-context features. Features and labels are cached for analyze.py.

Run: python -I refine.py [source ...]
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")

import json
import os
import pickle
import sys
import time
import warnings

warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import trlib as T

C = os.path.join(T.ROOT, "cache")
WIN = 2.0
WINDOWS = [(0.5 + i * WIN, 0.5 + (i + 1) * WIN) for i in range(7)]


# ------------------------------------------------------------------ corruption model
def corrupt(gt, seed):
    """Synthetic errors with Basic Pitch's measured mix (err_stats.py on these passages):
    ~38% of notes missed overall in BP, of which 16% are repeated notes merged; false notes are
    33% octave above a sounding note, 27% same-pitch timing/splits, 17% octave below, 6% twelfth,
    2% double octave, 15% other. We use milder rates (about 18% missed, 14% false) so that windows
    still contain mostly correct notes, as in a usable Melodyne-style first pass."""
    rng = np.random.default_rng(seed)
    notes = [list(n) for n in gt]
    out, removed = [], set()
    by_pitch = {}
    for i, n in enumerate(notes):
        by_pitch.setdefault(n[2], []).append(i)
    # merges of repeated notes
    for p, idx in by_pitch.items():
        for a, b in zip(idx[:-1], idx[1:]):
            if a in removed:
                continue
            if notes[b][0] - notes[a][1] < 0.15 and notes[b][0] - notes[a][0] < 0.5 and rng.random() < 0.35:
                notes[a][1] = max(notes[a][1], notes[b][1])
                removed.add(b)
    # deletions, biased to quiet and inner notes
    for i, n in enumerate(notes):
        if i in removed:
            continue
        conc = [m[2] for j, m in enumerate(notes) if j != i and m[0] - 0.03 <= n[0] <= m[1]]
        inner = bool(conc) and min(conc) < n[2] < max(conc)
        pr = 0.12 * (1.6 if inner else 1.0) * (1.4 if n[3] < 50 else 1.0)
        if rng.random() < pr:
            removed.add(i)
    kept = [tuple(n) for i, n in enumerate(notes) if i not in removed]
    # false notes
    nfp = rng.binomial(len(gt), 0.14)
    kinds = rng.choice(["+12", "split", "-12", "+19", "+24", "other"], size=nfp,
                       p=[0.35, 0.25, 0.15, 0.08, 0.04, 0.13])
    fps = []
    for k in kinds:
        par = gt[rng.integers(len(gt))]
        on, off, p, v = par
        dur = off - on
        if k == "split":
            if dur < 0.25:
                continue
            o = on + rng.uniform(0.12, max(0.13, 0.7 * dur))
            fps.append((o, off, p, max(1, int(v * 0.6))))
            continue
        shift = {"+12": 12, "-12": -12, "+19": 19, "+24": 24}.get(k)
        if shift is None:
            shift = int(rng.choice([-11, -7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, 11]))
        q = p + shift
        if not 21 <= q <= 108:
            continue
        o = max(0.0, on + rng.normal(0, 0.012))
        fps.append((o, o + dur * rng.uniform(0.3, 1.0), q, max(1, int(v * 0.5))))
    return sorted(kept + fps)


# ------------------------------------------------------------------ helpers
N_ITER = 30


def local_fit(V, W, H, Hm, a, b, n_iter=None):
    n_iter = N_ITER if n_iter is None else n_iter
    rows = np.where(Hm[:, a:b].any(axis=1))[0]
    Wl = W[:, rows]
    M = Hm[rows, a:b]
    Hl = H[rows, a:b].copy()
    floor = 0.05 * (H[H > 0].mean() if np.any(H > 0) else 1.0)
    Hl = np.where(M > 0, np.maximum(Hl, floor), 0).astype(np.float32)
    Vl = V[:, a:b]
    den = Wl.sum(axis=0)[:, None] + T.EPS
    for _ in range(n_iter):
        Hl *= (Wl.T @ (Vl / (Wl @ Hl + T.EPS))) / den
        Hl *= M
    L = Wl @ Hl
    return T.kl(Vl, L), Hl, rows


def note_rows_mask(Hm, p, on, off, pre=0.04, post=0.35):
    return T.add_note_mask(Hm, p, on, off, pre, post)


def crop_bp(x, w0, w1, onset_thr, frame_thr):
    a = max(0.0, w0 - 1.0)
    seg = x[int(a * T.SR): int((w1 + 1.0) * T.SR)]
    notes = T.basic_pitch(seg, onset_thr, frame_thr)
    return [(on + a, off + a, p, v) for on, off, p, v in notes if w0 <= on + a < w1]


def in_win(notes, w0, w1):
    return [n for n in notes if w0 <= n[0] < w1]


def dedupe(cands, tol=0.05):
    out = []
    for c in sorted(cands, key=lambda c: -c[4]):
        if not any(c[2] == d[2] and abs(c[0] - d[0]) <= tol for d in out):
            out.append(c)
    return out


def bp_post(raw, p, on, a=-3, b=6):
    t = int(round(on * T.FPS))
    s, e = max(0, t + a), min(raw.shape[0], t + b)
    if e <= s or not 21 <= p <= 108:
        return 0.0
    return float(raw[s:e, p - 21].max())


def symbolic_feats(notes, p, on, exclude=None, pc_top=None):
    others = [n for i, n in enumerate(notes) if i != exclude]
    near = [n for n in others if abs(n[0] - on) <= 1.0 and not (n[2] == p and abs(n[0] - on) <= 0.05)]
    pc_near = float(any(n[2] % 12 == p % 12 for n in near))
    cont_set = [n for n in others if (on - 0.3 <= n[1] <= on + 0.05) or (on - 0.5 <= n[0] < on - 0.02)]
    cont = min([abs(n[2] - p) for n in cont_set], default=24) / 24.0
    rep = np.log1p(sum(1 for n in others if n[2] == p and abs(n[0] - on) <= 2.0))
    conc = [n[2] for n in others if n[0] - 0.05 <= on <= n[1]]
    octdup = float(any(q != p and (q - p) % 12 == 0 for q in conc))
    keyfit = float(p % 12 in pc_top) if pc_top is not None else 0.0
    return [pc_near, cont, rep, octdup, keyfit]


def top_pcs(notes, k=7):
    h = np.zeros(12)
    for on, off, p, v in notes:
        h[p % 12] += min(2.0, off - on)
    return set(np.argsort(-h)[:k].tolist())


FEAT_ADD = ["dl_rel", "dl_log", "dl_rel_generic", "onset_ev", "n_unshared", "harm_up", "harm_dn",
            "res_score", "from_bp", "from_res", "pitch", "bp_note", "bp_onset",
            "sym_pc_near", "sym_cont", "sym_rep", "sym_octdup", "sym_keyfit"]
FEAT_REM = ["dl_rel", "dl_log", "dl_rel_generic", "onset_ev", "n_unshared", "harm_up", "harm_dn",
            "dur", "pitch", "bp_note", "bp_onset",
            "sym_pc_near", "sym_cont", "sym_rep", "sym_octdup", "sym_keyfit"]


def process(p, source, TK, bpcache, override=None):
    """override (used by hallucination.py): dict with x, gt, inp, raw_note, raw_on, kind, extra_cands."""
    kind = "syn" if source == "corrupt_syn" else "audio"
    x = p[kind]
    gt = p["gt"]
    if source == "bp":
        inp = list(p["bp"])
    elif source == "tk":
        inp = [tuple(n) for n in TK[p["pid"] + "_audio"]]
    elif override is None:
        inp = corrupt(gt, seed=int(p["piece"]) * 10 + ord(p["pid"][-1]))
    raw_note = p["raw_note_syn"] if kind == "syn" else p["raw_note"]
    raw_on = p["raw_onset_syn"] if kind == "syn" else p["raw_onset"]
    extra = []
    if override is not None:
        x, gt, inp = override["x"], override["gt"], override["inp"]
        raw_note, raw_on, kind = override["raw_note"], override["raw_on"], override["kind"]
        extra = override.get("extra_cands", [])
    tm = T.Timer()
    V, _ = T.pitch_spec(x)
    flux = T.onset_spec(x)
    W, H, Hm = T.fit_passage(V, inp, "adapted")
    Wg, Hg, _ = T.fit_passage(V, inp, "generic")
    t_global = tm()
    S, _ = T.residual_salience(V, W, H)
    res_peaks = T.peaks_from_salience(S)
    m_in = T.match(gt, inp)
    gt_matched = {i for i, _ in m_in}
    inp_matched = {j for _, j in m_in}
    pcs = top_pcs(inp)
    rows_add, rows_rem, wins = [], [], []
    TT = V.shape[1]
    for wi, (w0, w1) in enumerate(WINDOWS):
        key = (p["pid"], kind, wi)
        if key not in bpcache:
            bpcache[key] = dict(default=crop_bp(x, w0, w1, 0.5, 0.3), sens=crop_bp(x, w0, w1, 0.3, 0.25))
        bpd, bps = bpcache[key]["default"], bpcache[key]["sens"]
        gt_w = in_win(gt, w0, w1)
        inp_w_idx = [j for j, n in enumerate(inp) if w0 <= n[0] < w1]
        n_fn = sum(1 for i, n in enumerate(gt) if w0 <= n[0] < w1 and i not in gt_matched)
        n_fp = sum(1 for j in inp_w_idx if j not in inp_matched)
        wins.append(dict(pid=p["pid"], piece=p["piece"], source=source, wi=wi, w0=w0, w1=w1, gt=gt_w,
                         inp=[inp[j] for j in inp_w_idx], bp_default=bpd, bp_sens=bps,
                         res=[c for c in res_peaks if w0 <= c[0] < w1], n_fn=n_fn, n_fp=n_fp))
        # ---- candidate additions
        cands = [(c[0], c[1], c[2], "bp", 1.0 + c[3]) for c in bps]
        cands += [(c[0], c[1], c[2], "sym", 0.0) for c in extra if w0 <= c[0] < w1]
        rp = sorted([c for c in res_peaks if w0 <= c[0] < w1], key=lambda c: -c[3])[:12]
        cands += [(c[0], c[1], c[2], "res", c[3]) for c in rp]
        merged = []
        for c in cands:
            hit = [d for d in merged if d[2] == c[2] and abs(d[0] - c[0]) <= 0.05]
            if hit:
                hit[0][3].add(c[3])
                hit[0][4] = max(hit[0][4], c[4] if c[3] == "res" else hit[0][4])
            else:
                merged.append([c[0], c[1], c[2], {c[3]}, c[4] if c[3] == "res" else 0.0])
        merged = [c for c in merged if not any(c[2] == n[2] and abs(c[0] - n[0]) <= 0.05 for n in inp)]
        for on, off, pch, srcs, rscore in merged:
            t0 = time.perf_counter()
            a, b = T.window_for(on, off, TT)
            L0, _, _ = local_fit(V, W, H, Hm, a, b)
            Hm1 = note_rows_mask(Hm, pch, on, off)
            L1, _, _ = local_fit(V, W, H, Hm1, a, b)
            Lg0, _, _ = local_fit(V, Wg, Hg, Hm, a, b)
            Lg1, _, _ = local_fit(V, Wg, Hg, Hm1, a, b)
            snd = T.sounding(inp, on)
            oe, nu = T.onset_evidence(flux, pch, on, snd)
            hu, hd = T.harmonic_relation(pch, snd)
            label = int(any(i not in gt_matched and g[2] == pch and abs(g[0] - on) <= 0.05
                            for i, g in enumerate(gt)))
            from_sym = float("sym" in srcs)
            dl = (L0 - L1)
            rows_add.append(dict(pid=p["pid"], piece=p["piece"], source=source, wi=wi, on=on, off=off,
                                 pitch_midi=pch, label=label,
                                 dl_rel=dl / (L0 + 1e-9), dl_log=np.log1p(max(dl, 0)),
                                 dl_rel_generic=(Lg0 - Lg1) / (Lg0 + 1e-9), onset_ev=oe, n_unshared=nu,
                                 harm_up=hu, harm_dn=hd, res_score=np.log1p(rscore), from_bp=float("bp" in srcs),
                                 from_res=float("res" in srcs), from_sym=from_sym, pitch=(pch - 21) / 87.0,
                                 bp_note=bp_post(raw_note, pch, on), bp_onset=bp_post(raw_on, pch, on, -2, 3),
                                 **dict(zip(["sym_pc_near", "sym_cont", "sym_rep", "sym_octdup", "sym_keyfit"],
                                            symbolic_feats(inp, pch, on, None, pcs))),
                                 t_ms=1000 * (time.perf_counter() - t0)))
        # ---- candidate removals
        for j in inp_w_idx:
            t0 = time.perf_counter()
            on, off, pch, v = inp[j]
            a, b = T.window_for(on, off, TT)
            L1, _, _ = local_fit(V, W, H, Hm, a, b)
            Hm0 = T.remove_note_mask(Hm, inp, j)
            L0, _, _ = local_fit(V, W, H, Hm0, a, b)
            Lg1, _, _ = local_fit(V, Wg, Hg, Hm, a, b)
            Lg0, _, _ = local_fit(V, Wg, Hg, Hm0, a, b)
            snd = T.sounding(inp, on, exclude=j)
            oe, nu = T.onset_evidence(flux, pch, on, snd)
            hu, hd = T.harmonic_relation(pch, snd)
            dl = L0 - L1
            rows_rem.append(dict(pid=p["pid"], piece=p["piece"], source=source, wi=wi, idx=j, on=on, off=off,
                                 pitch_midi=pch, label=int(j not in inp_matched),
                                 dl_rel=dl / (L1 + 1e-9), dl_log=np.log1p(max(dl, 0)),
                                 dl_rel_generic=(Lg0 - Lg1) / (Lg1 + 1e-9), onset_ev=oe, n_unshared=nu,
                                 harm_up=hu, harm_dn=hd, dur=min(2.0, off - on), pitch=(pch - 21) / 87.0,
                                 bp_note=bp_post(raw_note, pch, on), bp_onset=bp_post(raw_on, pch, on, -2, 3),
                                 **dict(zip(["sym_pc_near", "sym_cont", "sym_rep", "sym_octdup", "sym_keyfit"],
                                            symbolic_feats(inp, pch, on, j, pcs))),
                                 t_ms=1000 * (time.perf_counter() - t0)))
    return dict(add=rows_add, rem=rows_rem, wins=wins, t_global=t_global, inp=inp)


def main(sources):
    P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    tkp = os.path.join(C, "transkun.json")
    TK = json.load(open(tkp)) if os.path.exists(tkp) else {}
    bpc_path = os.path.join(C, "bp_crops.pkl")
    bpcache = pickle.load(open(bpc_path, "rb")) if os.path.exists(bpc_path) else {}
    for source in sources:
        res = []
        for p in P:
            tm = T.Timer()
            r = process(p, source, TK, bpcache)
            res.append(r)
            print(source, p["pid"], "add", len(r["add"]), "pos", sum(x["label"] for x in r["add"]),
                  "rem", len(r["rem"]), "pos", sum(x["label"] for x in r["rem"]), f"{tm():.1f}s", flush=True)
            pickle.dump(bpcache, open(bpc_path, "wb"))
        pickle.dump(res, open(os.path.join(C, f"feat_{source}.pkl"), "wb"))


if __name__ == "__main__":
    main(sys.argv[1:] or ["bp", "tk", "corrupt", "corrupt_syn"])
