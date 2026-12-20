"""Shared library for the transcription-refinement experiments.

Everything here is classical signal processing plus Basic Pitch (Apache-2.0) as the external transcriber.
Conventions: SR = 22050 Hz; notes are tuples (onset_s, offset_s, midi_pitch, velocity 1..127).

Sections:
  1. Audio I/O and Salamander sample rendering (CC BY 3.0 samples, with per-note stems on request)
  2. MAESTRO loading (CC BY-NC-SA 4.0; research use only)
  3. Spectrograms (long-window STFT for pitch, short-window STFT for onsets)
  4. Harmonic masks and templates (generic comb, piano inharmonicity)
  5. Score/MIDI-informed NMF (KL divergence, multiplicative updates, masked activations)
  6. Local hypothesis evaluation (add / remove a note, joint subset search)
  7. Candidate generation (residual harmonic salience, Basic Pitch at high sensitivity)
  8. Matching and metrics
"""
import functools
import glob
import os
import time

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

SR = 22050
HOP = 256
NFFT = 4096          # pitch resolution: 5.38 Hz bins, 186 ms window
NFFT_ON = 1024       # onset resolution: 46 ms window
FMAX_BIN = 1100      # ~5.9 kHz
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.environ.get("TR_DATA", os.path.join(ROOT, "data"))
FPS = SR / HOP


def midi_hz(p):
    return 440.0 * 2 ** ((np.asarray(p, float) - 69) / 12)


def t2f(t):
    return int(round(t * FPS))


# ---------------------------------------------------------------- 1. Salamander rendering
SAL_NAMES = ["A0", "C1", "D#1", "F#1", "A1", "C2", "D#2", "F#2", "A2", "C3", "D#3", "F#3", "A3", "C4",
             "D#4", "F#4", "A4", "C5", "D#5", "F#5", "A5", "C6", "D#6", "F#6", "A6", "C7", "D#7", "F#7",
             "A7", "C8"]
SAL_KEYS = [21 + 3 * i for i in range(len(SAL_NAMES))]
SAL_LAYERS = {4: 40, 8: 72, 12: 104}   # layer -> nominal MIDI velocity it represents (approximate)


@functools.lru_cache(maxsize=None)
def sal_sample(key, layer, max_s=8.0):
    name = SAL_NAMES[SAL_KEYS.index(key)]
    x, sr = sf.read(os.path.join(DATA, "salamander", f"{name}v{layer}.flac"), dtype="float32")
    x = x.mean(axis=1) if x.ndim == 2 else x
    x = resample_poly(x, 147, 320).astype(np.float32)  # 48000 -> 22050
    x = x[: int(max_s * SR)]
    return x / 4.0


def sal_note(pitch, dur, vel, layer=None, release=0.25, max_s=8.0):
    """One sampled piano note: nearest sample in minor thirds, pitch-shifted by resampling."""
    key = min(SAL_KEYS, key=lambda k: abs(k - pitch))
    if layer is None:
        layer = 4 if vel < 56 else (8 if vel < 88 else 12)
    x = sal_sample(key, layer, max_s)
    ratio = 2 ** ((pitch - key) / 12)
    if ratio != 1.0:
        idx = np.arange(0, len(x) - 1, ratio)
        x = np.interp(idx, np.arange(len(x)), x).astype(np.float32)
    gain = (vel / SAL_LAYERS[layer]) ** 1.2
    n_hold = int(dur * SR)
    n_rel = int(release * SR)
    n = min(len(x), n_hold + n_rel)
    y = x[:n] * gain
    if n > n_hold:
        y[n_hold:] *= np.exp(-np.arange(n - n_hold) / (0.06 * SR)).astype(np.float32)
    return y


def render(notes, total_s=None, layer=None, seed=0):
    """Mix of sampled notes. notes: (on, off, pitch, vel)."""
    if total_s is None:
        total_s = max(n[1] for n in notes) + 1.0
    out = np.zeros(int(total_s * SR) + 1, np.float32)
    for on, off, p, v in notes:
        y = sal_note(int(p), max(0.03, off - on), int(v), layer=layer)
        i = int(on * SR)
        if i >= len(out):
            continue
        m = min(len(y), len(out) - i)
        out[i:i + m] += y[:m]
    return out


# ---------------------------------------------------------------- 2. MAESTRO
def maestro_manifest():
    rows = []
    for line in open(os.path.join(DATA, "maestro", "manifest.tsv")):
        c, title, year, midi, audio, dur = line.rstrip("\n").split("\t")
        rows.append(dict(composer=c, title=title, midi=midi, audio=audio, duration=float(dur)))
    return rows


def load_maestro_notes(midi_rel, apply_pedal=True):
    import pretty_midi
    pm = pretty_midi.PrettyMIDI(os.path.join(DATA, "maestro", "maestro-v3.0.0", midi_rel))
    inst = pm.instruments[0]
    notes = [(n.start, n.end, n.pitch, n.velocity) for n in inst.notes]
    if apply_pedal:
        # Onsets-and-Frames convention: while CC64 >= 64, a released note sounds until pedal-up
        # or until the same key is struck again.
        cc = sorted([(c.time, c.value >= 64) for c in inst.control_changes if c.number == 64])
        downs = []
        state, t0 = False, None
        for t, d in cc:
            if d and not state:
                state, t0 = True, t
            elif not d and state:
                downs.append((t0, t))
                state = False
        if state:
            downs.append((t0, 1e9))
        by_pitch = {}
        for n in sorted(notes):
            by_pitch.setdefault(n[2], []).append(list(n))
        out = []
        for p, lst in by_pitch.items():
            for i, n in enumerate(lst):
                on, off = n[0], n[1]
                for a, b in downs:
                    if a <= off < b:
                        off = b
                        break
                if i + 1 < len(lst):
                    off = min(off, lst[i + 1][0])
                out.append((on, max(off, on + 0.02), p, n[3]))
        notes = out
    return sorted(notes)


def load_maestro_audio(audio_rel, start, dur):
    path = os.path.join(DATA, "maestro", "maestro-v3.0.0", audio_rel)
    info = sf.info(path)
    a = int(start * info.samplerate)
    x, sr = sf.read(path, start=a, frames=int(dur * info.samplerate), dtype="float32")
    x = x.mean(axis=1) if x.ndim == 2 else x
    g = np.gcd(SR, sr)
    return resample_poly(x, SR // g, sr // g).astype(np.float32)


def crop_notes(notes, start, dur):
    out = []
    for on, off, p, v in notes:
        if start <= on < start + dur:
            out.append((on - start, min(off, start + dur + 2.0) - start, p, v))
    return out


# ---------------------------------------------------------------- 3. Spectrograms
def stft_mag(x, nfft=NFFT, hop=HOP):
    import librosa
    S = librosa.stft(x, n_fft=nfft, hop_length=hop, window="hann", center=True)
    return S


def pitch_spec(x):
    S = stft_mag(x)
    return np.abs(S[:FMAX_BIN]).astype(np.float32), S


def onset_spec(x):
    S = np.abs(stft_mag(x, NFFT_ON))
    L = np.log1p(100 * S)
    flux = np.maximum(0, np.diff(L, axis=1, prepend=L[:, :1]))
    return flux.astype(np.float32)


# ---------------------------------------------------------------- 4. Harmonic templates
def inharm_B(p):
    """Typical grand-piano inharmonicity coefficient (order of magnitude, after Fletcher/Rigaud)."""
    p = np.asarray(p, float)
    return np.where(p < 40, 10 ** (-3.9 + 0.024 * (40 - 60)) * 10 ** (0.03 * (40 - p)),
                    10 ** (-3.9 + 0.024 * (p - 60)))


def partial_freqs(p, kmax=24, B=None, fmax=None):
    f0 = float(midi_hz(p))
    B = float(inharm_B(p)) if B is None else B
    k = np.arange(1, kmax + 1)
    f = k * f0 * np.sqrt(1 + B * k ** 2)
    fmax = fmax or (FMAX_BIN - 2) * SR / NFFT
    return f[f < fmax]


def harmonic_mask(p, tol_cents=35.0, nfft=NFFT, nbins=FMAX_BIN, kmax=24, min_bins=1.6):
    m = np.zeros(nbins, np.float32)
    binhz = SR / nfft
    for k, f in enumerate(partial_freqs(p, kmax, fmax=(nbins - 2) * binhz), start=1):
        c = f / binhz
        w = max(min_bins, c * (2 ** (tol_cents / 1200) - 1))
        lo, hi = int(np.floor(c - w)), int(np.ceil(c + w))
        m[max(lo, 0):min(hi + 1, nbins)] = 1.0
    return m


def comb_template(p, nfft=NFFT, nbins=FMAX_BIN, decay=1.0, kmax=24):
    """Generic template: Gaussian peaks at inharmonic partials with 1/k^decay amplitudes."""
    w = np.zeros(nbins, np.float32)
    binhz = SR / nfft
    b = np.arange(nbins)
    for k, f in enumerate(partial_freqs(p, kmax, fmax=(nbins - 2) * binhz), start=1):
        w += (1.0 / k ** decay) * np.exp(-0.5 * ((b - f / binhz) / 1.2) ** 2)
    return w / (w.sum() + 1e-9)


PITCHES = np.arange(21, 109)


@functools.lru_cache(maxsize=4)
def generic_W(decay=1.0):
    W = np.stack([comb_template(p, decay=decay) for p in PITCHES], axis=1)
    M = np.stack([harmonic_mask(p) for p in PITCHES], axis=1)
    return W.astype(np.float32), M.astype(np.float32)


def noise_template():
    f = np.arange(FMAX_BIN) * SR / NFFT
    w = 1.0 / (1.0 + f / 500.0)
    return (w / w.sum()).astype(np.float32)


# ---------------------------------------------------------------- 5. MIDI-informed NMF
EPS = 1e-9


def kl(V, L):
    return float(np.sum(V * np.log((V + EPS) / (L + EPS)) - V + L))


def activation_mask(notes, nframes, pre=0.06, post=0.35):
    """Allowed (pitch,frame) cells: each listed note from onset-pre to offset+post. Row 88 = noise."""
    A = np.zeros((len(PITCHES) + 1, nframes), np.float32)
    for on, off, p, v in notes:
        if 21 <= p <= 108:
            a, b = max(0, t2f(on - pre)), min(nframes, t2f(off + post) + 1)
            A[int(p) - 21, a:b] = 1.0
    A[-1] = 1.0
    return A


def nmf(V, W0, Hmask, Wmask=None, n_iter=60, update_W=False, H0=None, cols=None, seed=0):
    """KL-NMF with masked activations; optional masked template update.

    V: F x T. W0: F x K (K = 88 pitches + 1 noise). Hmask: K x T in {0,1}.
    cols: optional slice of frames to update (local refit); others are held fixed.
    """
    W = W0.copy()
    H = (Hmask * (H0 if H0 is not None else np.full(Hmask.shape, V.mean() + EPS, np.float32))).astype(np.float32)
    if H0 is not None:
        H = np.where(Hmask > 0, np.maximum(H, 1e-4 * (V.mean() + EPS)), 0).astype(np.float32)
    sl = cols if cols is not None else slice(None)
    for _ in range(n_iter):
        L = W @ H[:, sl] + EPS
        R = V[:, sl] / L
        num = W.T @ R
        den = W.sum(axis=0)[:, None] + EPS
        H[:, sl] *= num / den
        H[:, sl] *= Hmask[:, sl]
        if update_W:
            L = W @ H + EPS
            R = V / L
            W *= (R @ H.T) / (H.sum(axis=1)[None, :] + EPS)
            if Wmask is not None:
                W *= Wmask
            s = W.sum(axis=0, keepdims=True) + EPS
            W /= s
            H *= s.T
    return W, H


def fit_passage(V, notes, mode="adapted", n_iter=80, W_override=None):
    """Global preprocessing: learn recording-specific templates from the (imperfect) MIDI."""
    T = V.shape[1]
    Wg, M = generic_W()
    Wn = noise_template()[:, None]
    W0 = np.concatenate([Wg, Wn], axis=1)
    Wmask = np.concatenate([M, np.ones((FMAX_BIN, 1), np.float32)], axis=1)
    Hm = activation_mask(notes, T)
    if W_override is not None:
        W0 = W_override
    if mode == "adapted":
        W, H = nmf(V, W0, Hm, Wmask, n_iter=n_iter, update_W=True)
        # pitches without any note keep the generic template
        used = Hm[:-1].sum(axis=1) > 0
        W[:, :-1][:, ~used] = Wg[:, ~used]
        W[:, -1] = Wn[:, 0]
        _, H = nmf(V, W, Hm, n_iter=30, H0=H)
    else:
        W, H = nmf(V, W0, Hm, n_iter=n_iter)
    return W, H, Hm


# ---------------------------------------------------------------- 6. Local hypothesis evaluation
def local_loss(V, W, H, Hm, a, b, n_iter=40):
    """Refit activations in frames [a,b) with templates fixed; return KL loss in [a,b) and H."""
    cols = slice(a, b)
    _, H2 = nmf(V, W, Hm, n_iter=n_iter, H0=H, cols=cols)
    return kl(V[:, cols], W @ H2[:, cols]), H2


def add_note_mask(Hm, p, on, off, pre=0.04, post=0.35):
    Hm2 = Hm.copy()
    a, b = max(0, t2f(on - pre)), min(Hm.shape[1], t2f(off + post) + 1)
    Hm2[int(p) - 21, a:b] = 1.0
    return Hm2


def remove_note_mask(Hm, notes, idx, pre=0.06, post=0.35):
    """Rebuild the mask without note idx (other notes on the same pitch keep their cells)."""
    rest = [n for i, n in enumerate(notes) if i != idx]
    return activation_mask(rest, Hm.shape[1], pre, post)


def window_for(on, off, T, margin=0.25, maxlen=1.2):
    a = max(0, t2f(on - margin))
    b = min(T, t2f(min(off, on + maxlen) + margin) + 1)
    return a, b


def harmonic_relation(p, others):
    """Is p at a low-order harmonic interval above (or below) some sounding note?"""
    up = {12: 2, 19: 3, 24: 4, 28: 5, 31: 6, 34: 7, 36: 8}
    best_up, best_dn = 0, 0
    for q in others:
        d = p - q
        if d in up:
            best_up = max(best_up, 1.0 / up[d])
        if -d in up:
            best_dn = max(best_dn, 1.0 / up[-d])
    return best_up, best_dn


def unshared_partials(p, others, tol_cents=40.0, kmax=12):
    """Partials of p (k<=kmax) not within tol of any partial of the other sounding notes."""
    fp = partial_freqs(p, kmax)
    if len(others) == 0:
        return fp
    fo = np.concatenate([partial_freqs(q, 24) for q in others])
    keep = []
    for f in fp:
        if np.min(np.abs(1200 * np.log2(fo / f))) > tol_cents:
            keep.append(f)
    return np.array(keep)


def onset_evidence(flux, p, on, others):
    """Mean onset flux at the unshared partials of p around the onset, relative to local baseline."""
    fr = unshared_partials(p, others)
    t = int(round(on * FPS))
    a, b = max(0, t - 2), min(flux.shape[1], t + 4)
    if len(fr) == 0 or b <= a:
        return 0.0, 0
    binhz = SR / NFFT_ON
    bins = np.unique(np.clip(np.round(fr / binhz).astype(int), 0, flux.shape[0] - 1))
    val = flux[bins, a:b].max(axis=1).mean()
    base_a, base_b = max(0, t - 25), max(1, t - 5)
    base = flux[bins, base_a:base_b].mean() if base_b > base_a else 0.0
    return float(val - base), int(len(bins))


def sounding(notes, t, exclude=None, tol=0.05):
    return [n[2] for i, n in enumerate(notes) if i != exclude and n[0] - tol <= t <= n[1]]


# ---------------------------------------------------------------- 7. Candidate generation
def residual_salience(V, W, H, kmax=8):
    """Harmonic summation on the positive residual (energy not explained by accepted notes)."""
    R = np.maximum(V - W @ H, 0)
    binhz = SR / NFFT
    S = np.zeros((len(PITCHES), V.shape[1]), np.float32)
    for i, p in enumerate(PITCHES):
        fr = partial_freqs(p, kmax)
        for k, f in enumerate(fr, start=1):
            c = int(round(f / binhz))
            if c + 1 < V.shape[0]:
                S[i] += R[c - 1:c + 2].max(axis=0) / np.sqrt(k)
    return S, R


def peaks_from_salience(S, thr_rel=0.15, min_gap=0.08, max_per_pitch=50):
    """Onset-like peaks in the salience rise; returns candidates (on, off, p, score)."""
    from scipy.ndimage import uniform_filter1d
    Sm = uniform_filter1d(S, 3, axis=1)
    rise = np.maximum(0, np.diff(Sm, axis=1, prepend=Sm[:, :1]))
    gthr = thr_rel * np.percentile(rise[rise > 0], 99) if np.any(rise > 0) else 1.0
    out = []
    g = int(min_gap * FPS)
    for i in range(S.shape[0]):
        r = rise[i]
        idx = np.where((r > gthr) & (r >= np.roll(r, 1)) & (r >= np.roll(r, -1)))[0]
        last = -10 ** 9
        for t in idx[:max_per_pitch * 4]:
            if t - last < g:
                continue
            last = t
            # duration: until smoothed salience falls below 25% of its post-onset peak
            seg = Sm[i, t:t + int(2 * FPS)]
            pk = seg[:int(0.15 * FPS) + 1].max() if len(seg) else 0
            below = np.where(seg < 0.25 * pk)[0]
            dur = (below[0] if len(below) else len(seg)) / FPS
            out.append((max(0.0, (t - 1) / FPS), (t - 1) / FPS + max(0.1, dur), int(PITCHES[i]), float(r[t])))
    return out


@functools.lru_cache(maxsize=1)
def bp_model():
    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import Model
    path = os.path.join(os.path.dirname(ICASSP_2022_MODEL_PATH), "nmp.onnx")
    return Model(path)


def basic_pitch(x, onset_threshold=0.5, frame_threshold=0.3, min_note_ms=127.7, return_raw=False):
    """Basic Pitch (Spotify, Apache-2.0) via ONNX. Returns notes (on, off, pitch, vel-like)."""
    import tempfile
    from scipy.io import wavfile
    from basic_pitch.inference import predict
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "x.wav")
        wavfile.write(path, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        out, _, notes = predict(path, bp_model(), onset_threshold=onset_threshold,
                                frame_threshold=frame_threshold, minimum_note_length=min_note_ms)
    res = sorted((float(a), float(b), int(p), float(v)) for a, b, p, v, *_ in notes)
    if return_raw:
        return res, out
    return res


# ---------------------------------------------------------------- 8. Matching and metrics
def match(ref, est, onset_tol=0.05):
    """Greedy one-to-one onset+pitch matching. Returns list of (i_ref, j_est)."""
    pairs = []
    for i, r in enumerate(ref):
        for j, e in enumerate(est):
            if r[2] == e[2] and abs(r[0] - e[0]) <= onset_tol:
                pairs.append((abs(r[0] - e[0]), i, j))
    pairs.sort()
    used_r, used_e, out = set(), set(), []
    for _, i, j in pairs:
        if i not in used_r and j not in used_e:
            used_r.add(i)
            used_e.add(j)
            out.append((i, j))
    return out


def prf(ref, est, onset_tol=0.05):
    m = len(match(ref, est, onset_tol))
    p = m / len(est) if est else 0.0
    r = m / len(ref) if ref else 0.0
    f = 2 * p * r / (p + r) if p + r else 0.0
    return p, r, f, m


def mir_eval_scores(ref, est, with_offset=False):
    import mir_eval
    if not ref or not est:
        return dict(P=0, R=0, F=0)
    ri = np.array([[a, max(b, a + 0.01)] for a, b, *_ in ref])
    rp = midi_hz([n[2] for n in ref])
    ei = np.array([[a, max(b, a + 0.01)] for a, b, *_ in est])
    ep = midi_hz([n[2] for n in est])
    p, r, f, _ = mir_eval.transcription.precision_recall_f1_overlap(
        ri, rp, ei, ep, offset_ratio=0.2 if with_offset else None)
    return dict(P=p, R=r, F=f)


def ece(prob, y, bins=10):
    prob, y = np.asarray(prob), np.asarray(y)
    e = 0.0
    edges = np.linspace(0, 1, bins + 1)
    for a, b in zip(edges[:-1], edges[1:]):
        m = (prob >= a) & (prob < b) if b < 1 else (prob >= a) & (prob <= b)
        if m.any():
            e += m.mean() * abs(prob[m].mean() - y[m].mean())
    return float(e)


class Timer:
    def __init__(self):
        self.t = time.perf_counter()

    def __call__(self):
        n = time.perf_counter()
        d, self.t = n - self.t, n
        return d
