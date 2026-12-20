"""Experiment H: is an upper note at a harmonic interval identifiable? (brief section 5)

Sampled piano (Salamander, real recordings of one Yamaha C5). A base note p (velocity layer 8) and,
in positive trials, an upper note q = p + d at a relative level and an onset delay. Negative trials:
the base note alone. Each detector scores "q is present". We report AUC and detection at 5% false
alarms per (interval, level, delay).

Detectors
  bp        Basic Pitch note posterior for q near q's onset (model has no knowledge of p)
  nmf_gen   MIDI-informed NMF: p known, generic harmonic templates; score = KL decrease when q is added
  nmf_adapt same, templates learned from isolated notes in another velocity layer (v12) of the same piano
  nmf_orac  same, templates learned from the same samples (upper bound: perfect template, unknown gain)
  onset     positive spectral flux at q's partials at q's onset (independent-attack evidence)
  combo     nmf_adapt z-score + onset z-score (z relative to negatives)

Also: E1b spectral-tilt confound across velocity layers; E1c measured inharmonic partial mismatch.
Run: python -I harmonic.py
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")

import itertools
import json
import os
import sys
import warnings

warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import trlib as T

OUT = os.path.join(T.ROOT, "results", "harmonic")
os.makedirs(OUT, exist_ok=True)
BASES = [36, 48, 60, 67]
INTERVALS = [12, 19, 24, 7, 4, 1]
LEVELS_DB = [-18, -12, -6, 0]
DELAYS = [0.0, 0.03, 0.2]
DUR = 1.6


def note(pitch, layer, gain_db=0.0, delay=0.0, total=2.4):
    y = T.sal_note(pitch, DUR, T.SAL_LAYERS[layer], layer=layer) * 10 ** (gain_db / 20)
    out = np.zeros(int(total * T.SR), np.float32)
    i = int((0.3 + delay) * T.SR)
    m = min(len(y), len(out) - i)
    out[i:i + m] += y[:m]
    return out


def learn_template(x, pitch):
    """Rank-1 masked KL-NMF on an isolated note -> template (column-normalised)."""
    V, _ = T.pitch_spec(x)
    i = pitch - 21
    Wg, M = T.generic_W()
    W0 = Wg[:, [i]].copy()
    Hm = np.ones((1, V.shape[1]), np.float32)
    W, H = T.nmf(V, W0, Hm, M[:, [i]], n_iter=80, update_W=True)
    return W[:, 0]


TEMPL = {}


def templates(kind, pitches, layer_test):
    Wg, _ = T.generic_W()
    W = np.concatenate([Wg, T.noise_template()[:, None]], axis=1).copy()
    if kind == "gen":
        return W
    layer = 12 if kind == "adapt" else layer_test
    for p in pitches:
        key = (p, layer)
        if key not in TEMPL:
            TEMPL[key] = learn_template(note(p, layer), p)
        W[:, p - 21] = TEMPL[key]
    return W


def nmf_score(V, W, p, q, on_p, on_q):
    notes = [(on_p, on_p + DUR, p, 72)]
    Hm = T.activation_mask(notes, V.shape[1])
    _, H = T.nmf(V, W, Hm, n_iter=60)
    a, b = T.t2f(on_q - 0.1), T.t2f(on_q + 1.0)
    L0, _ = T.local_loss(V, W, H, Hm, a, b)
    Hm1 = T.add_note_mask(Hm, q, on_q, on_q + DUR)
    L1, _ = T.local_loss(V, W, H, Hm1, a, b)
    return (L0 - L1) / (L0 + 1e-9)


def onset_score(flux, q, on_q):
    fr = T.partial_freqs(q, 8)
    bins = np.unique(np.round(fr / (T.SR / T.NFFT_ON)).astype(int))
    t = int(round(on_q * T.FPS))
    return float(flux[bins, t - 1:t + 3].max(axis=1).mean() - flux[bins, t - 20:t - 6].mean())


def bp_score(x, q, on_q):
    _, raw = T.basic_pitch(x, return_raw=True)
    t = int(round(on_q * T.FPS))
    return float(raw["note"][max(0, t - 3):t + 26, q - 21].max())


OTHER_LAYER = {4: 8, 8: 12, 12: 4}


def trial(p, d, level, delay, present, base_layer):
    q = p + d
    x = note(p, base_layer)
    if present:
        x = x + note(q, base_layer, level, delay)
    x = x / (np.abs(x).max() + 1e-9) * 0.8
    on_p, on_q = 0.3, 0.3 + delay
    V, _ = T.pitch_spec(x)
    flux = T.onset_spec(x)
    s = dict(bp=bp_score(x, q, on_q), onset=onset_score(flux, q, on_q))
    Wg = templates("gen", [p, q], base_layer)
    s["nmf_gen"] = nmf_score(V, Wg, p, q, on_p, on_q)
    for kind, layer in (("adapt", OTHER_LAYER[base_layer]), ("orac", base_layer)):
        W = Wg.copy()
        for pp in (p, q):
            key = (pp, layer)
            if key not in TEMPL:
                TEMPL[key] = learn_template(note(pp, layer), pp)
            W[:, pp - 21] = TEMPL[key]
        s["nmf_" + kind] = nmf_score(V, W, p, q, on_p, on_q)
    return s


def auc(pos, neg):
    pos, neg = np.asarray(pos), np.asarray(neg)
    gt = (pos[:, None] > neg[None, :]).mean() + 0.5 * (pos[:, None] == neg[None, :]).mean()
    return float(gt)


def tpr_at(pos, neg, fpr=0.05):
    thr = np.quantile(neg, 1 - fpr)
    return float(np.mean(np.asarray(pos) > thr))


def tilt_confound():
    """E1b: how much do even-partial ratios move with playing strength alone?"""
    out = []
    for p in [36, 48, 60]:
        vals = {}
        for layer in (4, 8, 12):
            w = learn_template(note(p, layer), p)
            fr = T.partial_freqs(p, 16)
            amps = []
            for f in fr:
                c = int(round(f / (T.SR / T.NFFT)))
                amps.append(w[c - 2:c + 3].sum())
            amps = np.array(amps)
            even = amps[1::2].sum()
            vals[layer] = float(even / (amps.sum() + 1e-12))
        out.append(dict(pitch=p, even_share=vals))
    return out


def measured_inharmonicity():
    """E1c: measure partial peaks of isolated samples; compare C3's 2k-th partial to C4's k-th."""
    res = []
    for p in [36, 48, 60]:
        peaks = {}
        for pp in (p, p + 12):
            x = T.sal_sample(min(T.SAL_KEYS, key=lambda k: abs(k - pp)), 8)
            key = min(T.SAL_KEYS, key=lambda k: abs(k - pp))
            seg = x[int(0.05 * T.SR): int(3.05 * T.SR)]
            n = len(seg)
            X = np.abs(np.fft.rfft(seg * np.hanning(n), 8 * n))
            fbin = T.SR / (8 * n)
            f0 = float(T.midi_hz(key))
            ks = []
            for k in range(1, 17):
                guess = k * f0 * np.sqrt(1 + float(T.inharm_B(key)) * k * k)
                lo, hi = int(guess * 0.97 / fbin), int(guess * 1.03 / fbin)
                j = lo + int(np.argmax(X[lo:hi]))
                ks.append(j * fbin)
            peaks[key] = ks
        k0, k1 = sorted(peaks)
        lo, hi = peaks[k0], peaks[k1]
        rows = []
        for k in range(1, 8):
            f_low = lo[2 * k - 1]
            f_up = hi[k - 1]
            rows.append(dict(k_upper=k, f_low_partial=round(f_low, 2), f_upper_partial=round(f_up, 2),
                             diff_hz=round(f_up - f_low, 2),
                             cents=round(1200 * np.log2(f_up / f_low), 2),
                             window_needed_s=round(1 / max(abs(f_up - f_low), 1e-6), 2)))
        res.append(dict(low_key=k0, up_key=k1, rows=rows))
    return res


def main():
    scores = []
    for p, d in itertools.product(BASES, INTERVALS):
        if p + d > 108:
            continue
        for bl in (4, 8, 12):
            for delay in DELAYS:
                s = trial(p, d, 0, delay, False, bl)
                scores.append(dict(p=p, d=d, layer=bl, level=None, delay=delay, present=0, **s))
            for level, delay in itertools.product(LEVELS_DB, DELAYS):
                s = trial(p, d, level, delay, True, bl)
                scores.append(dict(p=p, d=d, layer=bl, level=level, delay=delay, present=1, **s))
        print("done", p, d, flush=True)
    json.dump(scores, open(os.path.join(OUT, "trials.json"), "w"))
    dets = ["bp", "nmf_gen", "nmf_adapt", "nmf_orac", "onset"]
    table = []
    for d in INTERVALS:
        for delay in DELAYS:
            neg = [s for s in scores if s["d"] == d and s["present"] == 0 and s["delay"] == delay]
            for level in LEVELS_DB:
                pos = [s for s in scores if s["d"] == d and s["present"] == 1 and s["level"] == level
                       and s["delay"] == delay]
                if not pos or not neg:
                    continue
                row = dict(interval=d, delay_ms=int(delay * 1000), level_db=level, n_pos=len(pos), n_neg=len(neg))
                zs = {}
                for det in dets:
                    pv, nv = [s[det] for s in pos], [s[det] for s in neg]
                    row["auc_" + det] = round(auc(pv, nv), 3)
                    row["tpr5_" + det] = round(tpr_at(pv, nv), 3)
                    mu, sd = np.mean(nv), np.std(nv) + 1e-9
                    zs[det] = ((np.array(pv) - mu) / sd, (np.array(nv) - mu) / sd)
                cp = zs["nmf_adapt"][0] + np.maximum(zs["onset"][0], 0)
                cn = zs["nmf_adapt"][1] + np.maximum(zs["onset"][1], 0)
                row["auc_combo"] = round(auc(cp, cn), 3)
                row["tpr5_combo"] = round(tpr_at(cp, cn), 3)
                table.append(row)
    json.dump(table, open(os.path.join(OUT, "auc_table.json"), "w"), indent=1)
    extra = dict(tilt=tilt_confound(), inharmonicity=measured_inharmonicity())
    json.dump(extra, open(os.path.join(OUT, "tilt_inharmonicity.json"), "w"), indent=1)
    print(json.dumps(extra, indent=1))


if __name__ == "__main__":
    main()
