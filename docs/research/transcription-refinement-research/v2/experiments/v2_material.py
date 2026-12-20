"""V2 experiment M: other material and recording conditions (V2 brief section 13), new pieces 8-15 only,
models and thresholds trained on real concert-grand recordings of pieces 0-7 (no retraining: a transfer test).

Conditions (input = Basic Pitch on that audio):
  grand_real      MAESTRO concert grand (reference condition)
  home_degraded   the same recordings with a small-room reverb, phone-like band limit, soft clipping and noise
  sampled_piano   Salamander Grand (sampled) rendering of the reference notes
  electric_piano  additive tine-like synthesis (harmonic partials, no inharmonicity, fast decay of upper partials)
  plucked_synth   Karplus-Strong plucked string, notes outside 40-88 dropped (guitar-like range; synthetic only)
Real guitar (GuitarSet), upright-piano and small-ensemble recordings (URMP, Bach10) were not reachable from this
environment (hosts blocked); these conditions are synthetic stand-ins and are labelled as such.

Run: python -I v2_material.py -> ../v2/results/material/material_results.json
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
from scipy.signal import butter, sosfilt, fftconvolve
from sklearn.metrics import roc_auc_score
import trlib as T
import v2lib as L
import v2_collect as VC
from v2_symbolic import answer, Full
from audit_v1 import me, f1

OUT = os.path.join(T.ROOT, "v2", "results", "material")
os.makedirs(OUT, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
SR = T.SR


def home(x, rng):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    ir = rng.normal(0, 1, n) * np.exp(-6.9 * t / 0.5)
    ir[0] = 0
    y = fftconvolve(x, ir)[: len(x)]
    y = 0.6 * x + 0.4 * y / (np.abs(y).max() + 1e-9) * np.abs(x).max()
    y = sosfilt(butter(4, [120, 7000], btype="band", fs=SR, output="sos"), y)
    y = np.tanh(3 * y) / 3
    return y + rng.normal(0, 1, len(y)) * np.sqrt(np.mean(y ** 2)) * 10 ** (-28 / 20)


def epiano(notes, total):
    out = np.zeros(int(total * SR) + 1)
    for on, off, p, v in notes:
        f0 = float(T.midi_hz(p))
        d = min(off - on + 0.3, 4.0)
        t = np.arange(int(d * SR)) / SR
        y = np.zeros_like(t)
        for k in range(1, 9):
            if k * f0 > SR / 2 - 100:
                break
            y += (1.0 / k ** 1.3) * np.exp(-t * (1.2 + 2.5 * k)) * np.sin(2 * np.pi * k * f0 * t)
        y *= (v / 127) ** 1.5
        rel = int(0.08 * SR)
        y[-rel:] *= np.linspace(1, 0, rel)
        i = int(on * SR)
        m = min(len(y), len(out) - i)
        out[i:i + m] += y[:m]
    return out


def ks(notes, total, rng):
    out = np.zeros(int(total * SR) + 1)
    for on, off, p, v in notes:
        if not 40 <= p <= 88:
            continue
        f0 = float(T.midi_hz(p))
        N = int(SR / f0)
        buf = rng.uniform(-1, 1, N) * (v / 127)
        n = int(min(off - on + 0.2, 3.0) * SR)
        y = np.zeros(n)
        for i in range(n):
            y[i] = buf[i % N]
            buf[i % N] = 0.996 * 0.5 * (buf[i % N] + buf[(i + 1) % N])
        j = int(on * SR)
        m = min(n, len(out) - j)
        out[j:j + m] += y[:m]
    return out


def norm(y):
    return (y / (np.abs(y).max() + 1e-9) * 0.8).astype(np.float32)


def models(piece_fold=1):
    A = pickle.load(open(os.path.join(VC.OUT, "analysis_bp.pkl"), "rb"))
    cheap = pickle.load(open(os.path.join(VC.OUT, "cheap_models.pkl"), "rb"))[("bp", piece_fold)]
    RQ = A["RQ"]
    thr = {b: float(RQ[(RQ.fold == piece_fold) & (RQ.base == b)].thr.iloc[0]) for b in ("range9", "attack")}
    return cheap, Full(A["models"][("full", piece_fold)]), thr


def job(i):
    P = VC.passages()
    p = P[i]
    rng = np.random.default_rng(77 + i)
    gt = list(p["gt"])
    conds = dict(grand_real=p["audio"], home_degraded=norm(home(p["audio"].astype(float), rng)), sampled_piano=p["syn"],
                 electric_piano=norm(epiano(gt, 15.5))[: len(p["audio"])], plucked_synth=norm(ks(gt, 15.5, rng))[: len(p["audio"])])
    cheap, full, thr = models()
    rows, acc = [], []
    for c, x in conds.items():
        ref = gt if c != "plucked_synth" else [n for n in gt if 40 <= n[2] <= 88]
        inp, raw = T.basic_pitch(x, return_raw=True)
        m = me(ref, inp)
        acc.append(dict(cond=c, pid=p["pid"], tp=m["m"], ne=len(inp), ng=len(ref)))
        miss = VC.missing_notes(ref, inp)
        ctx = L.Ctx(x, inp, raw["note"], raw["onset"], generic=True)
        tg = [g for g in miss if 0.7 <= g[0] <= 14.1]
        rng.shuffle(tg)
        for g in tg[:8]:
            c0 = g[0] + rng.uniform(-0.1, 0.1)
            lo = g[2] - int(rng.integers(0, 9))
            for kind, req in (("range9", L.Request(range(lo, lo + 9), c0 - 0.15, c0 + 0.15, "range9")),
                              ("attack", L.Request(range(21, 109), c0 - 0.15, c0 + 0.15, "attack"))):
                a = answer(ctx, req, cheap, full)
                if a:
                    rows.append(dict(cond=c, pid=p["pid"], kind=kind, y=1, score=a["score"],
                                     top1=int(a["p"] == g[2] and abs(a["on"] - g[0]) <= 0.05), thr=thr[kind]))
        n = 0
        for _ in range(200):
            if n >= 6:
                break
            t0 = rng.uniform(0.6, 14.0)
            if any(t0 - 0.06 <= g[0] <= t0 + 0.36 for g in miss):
                continue
            snd = [q[2] for q in inp if q[0] < t0 + 0.3 and q[1] > t0]
            if not snd:
                continue
            q = int(rng.choice(snd)) - int(rng.integers(0, 9))
            for kind, req in (("range9", L.Request(range(q, q + 9), t0, t0 + 0.3, "range9")),
                              ("attack", L.Request(range(21, 109), t0, t0 + 0.3, "attack"))):
                a = answer(ctx, req, cheap, full)
                if a:
                    rows.append(dict(cond=c, pid=p["pid"], kind=kind, y=0, score=a["score"], top1=0, thr=thr[kind]))
            n += 1
    print("material", p["pid"], len(rows), flush=True)
    return rows, acc


def main():
    P = VC.passages()
    idx = [i for i, p in enumerate(P) if p["piece"] >= 8]
    with ProcessPoolExecutor(NW) as ex:
        res = list(ex.map(job, idx))
    D = pd.DataFrame([r for rs, _ in res for r in rs])
    AC = pd.DataFrame([a for _, acc in res for a in acc])
    R = dict(note="models and thresholds trained on real concert-grand recordings, pieces 0-7; no retraining", conditions={})
    for c, g in D.groupby("cond"):
        a = AC[AC.cond == c]
        R["conditions"][c] = dict(basic_pitch_F1=round(f1(a.tp.sum(), a["ne"].sum(), a.ng.sum()), 3))
        for kind, h in g.groupby("kind"):
            tg, nl = h[h.y == 1], h[h.y == 0]
            within = np.quantile(nl.score, 0.9) if len(nl) >= 5 else None
            R["conditions"][c][kind] = dict(
                n_missing=int(len(tg)), n_null=int(len(nl)), top1=round(float(tg.top1.mean()), 3),
                auc_missing_vs_null=round(float(roc_auc_score(h.y, h.score)), 3) if len(nl) and len(tg) else None,
                recovered_with_transferred_threshold=round(float(((tg.score >= tg.thr) & (tg.top1 == 1)).mean()), 3),
                null_false_accept_with_transferred_threshold=round(float((nl.score >= nl.thr).mean()), 3),
                recovered_with_threshold_recalibrated_on_this_condition=round(float(((tg.score >= within) & (tg.top1 == 1)).mean()), 3) if within is not None else None)
    json.dump(R, open(os.path.join(OUT, "material_results.json"), "w"), indent=1, default=float)
    print(json.dumps(R, indent=1, default=float))


if __name__ == "__main__":
    main()
