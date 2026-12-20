"""V2 experiment A: audition renderings as evidence for a listener (V2 brief section 11). No listening test was
possible; this measures objective properties only and writes examples for a later listening test.

Renderings of a 1.5 s span around a questioned note (pitch p at time t):
  original, slowed (x0.5, pitch-preserving phase vocoder), bandpass (one-third octave around f0),
  comb (STFT mask at the partials of p), unshared (comb restricted to partials that no sounding note shares),
  residual (|X| - model magnitude, model = MIDI-informed NMF of the imported MIDI, original phase),
  candidate synthesis (original + a sampled note at p, for A/B), and the two MIDI interpretations rendered.
Measures:
  contrast   attack contrast at the partials of p, after vs before t, in the rendering (dB)
  AUC        how well contrast separates notes that were played (missing from the MIDI) from pitches that were
             not played at that time (null cases); and how often a null case shows a >= 3 dB "attack" (misleading)
  SDR        (synthetic renders only, where the true note's stem is known) source-to-distortion ratio of each
             rendering against the true stem: is reconstruction quality related to discriminability?
Run: python -I v2_audition.py  -> ../v2/results/audition/audition_results.json and examples/*.wav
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
import librosa
import soundfile as sf
from scipy.signal import butter, sosfiltfilt
from sklearn.metrics import roc_auc_score
import trlib as T
import v2lib as L
import v2_collect as VC

OUT = os.path.join(T.ROOT, "v2", "results", "audition")
EX = os.path.join(OUT, "examples")
os.makedirs(EX, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
KINDS = ["original", "bandpass", "comb", "unshared", "residual"]


def comb_mask(p, nbins, partials=None, tol=35.0):
    m = np.zeros(nbins, np.float32)
    binhz = T.SR / T.NFFT
    fr = T.partial_freqs(p, 16) if partials is None else partials
    for f in fr:
        c = f / binhz
        w = max(1.5, c * (2 ** (tol / 1200) - 1))
        m[max(0, int(np.floor(c - w))):min(nbins, int(np.ceil(c + w)) + 1)] = 1
    return m


def renderings(ctx, x, p, t):
    a, b = max(0, int((t - 0.5) * T.SR)), min(len(x), int((t + 1.0) * T.SR))
    S = librosa.stft(x, n_fft=T.NFFT, hop_length=T.HOP)
    out = {"original": x[a:b]}
    f0 = float(T.midi_hz(p))
    sos = butter(4, [f0 / 2 ** (1 / 6), min(f0 * 2 ** (1 / 6), T.SR / 2 - 50)], btype="band", fs=T.SR, output="sos")
    out["bandpass"] = sosfiltfilt(sos, x[a:b]).astype(np.float32)
    m = comb_mask(p, S.shape[0])
    out["comb"] = librosa.istft(S * m[:, None], hop_length=T.HOP, length=len(x))[a:b]
    snd = [int(q) for q in ctx.sounding(t) if q != p]
    keep = L.T.unshared_partials(p, snd, kmax=16)
    mu = comb_mask(p, S.shape[0], keep) if len(keep) else np.zeros(S.shape[0], np.float32)
    out["unshared"] = librosa.istft(S * mu[:, None], hop_length=T.HOP, length=len(x))[a:b]
    model = np.zeros_like(np.abs(S))
    model[:T.FMAX_BIN] = ctx.W @ ctx.H
    mag = np.maximum(np.abs(S) - model, 0)
    out["residual"] = librosa.istft(mag * np.exp(1j * np.angle(S)), hop_length=T.HOP, length=len(x))[a:b]
    return out, a


def contrast(y, p, t_rel):
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=T.HOP))
    binhz = T.SR / 2048
    bins = [int(round(f / binhz)) for f in T.partial_freqs(p, 8) if f / binhz < S.shape[0] - 1]
    e = S[bins].sum(axis=0) + 1e-9
    i = int(t_rel * T.FPS)
    post = e[i:i + int(0.2 * T.FPS)].mean() if i < len(e) else 1e-9
    pre = e[max(0, i - int(0.25 * T.FPS)):max(1, i - int(0.05 * T.FPS))].mean()
    return float(10 * np.log10(post / pre))


def sdr(ref, est):
    n = min(len(ref), len(est))
    ref, est = ref[:n], est[:n]
    alpha = np.dot(est, ref) / (np.dot(ref, ref) + 1e-12)
    return float(10 * np.log10(np.sum((alpha * ref) ** 2) / (np.sum((est - alpha * ref) ** 2) + 1e-12)))


def real_job(pid):
    d = pickle.load(open(os.path.join(VC.OUT, f"collect_bp_{pid}.pkl"), "rb"))
    P = VC.passages()
    p = [q for q in P if q["pid"] == pid][0]
    ctx = L.Ctx(p["audio"], d["inp"], p["raw_note"], p["raw_onset"], generic=False)
    rows = []
    for r in d["requests"]:
        if r["kind"] == "point":
            g = r["meta"]["target"]
            pp, t, y = g[2], g[0], 1
        elif r["kind"] == "null_point":
            pp, t, y = r["pitches"][0], (r["t0"] + r["t1"]) / 2, 0
        else:
            continue
        rend, a = renderings(ctx, p["audio"], pp, t)
        row = dict(pid=pid, y=y, p=pp, uncovered=r.get("target_covered_v1") is False if y else None)
        for k in KINDS:
            row[k] = contrast(rend[k], pp, t - a / T.SR)
        rows.append(row)
    return rows


def syn_job(pid):
    """Synthetic: notes deleted from the MIDI but present in a Salamander render (stem known)."""
    P = VC.passages()
    p = [q for q in P if q["pid"] == pid][0]
    rng = np.random.default_rng(hash(pid) % 1000)
    gt = list(p["gt"])
    cand = [n for n in gt if 1.0 <= n[0] <= 14.0]
    rng.shuffle(cand)
    dele = cand[:4]
    midi = [n for n in gt if n not in dele]
    x = p["syn"]
    scale = 0.8 / (np.abs(T.render(gt, 15.5)[: len(x)]).max() + 1e-9)
    ctx = L.Ctx(x, midi, p["raw_note_syn"], p["raw_onset_syn"], generic=False)
    rows = []
    for n in dele:
        stem = T.render([n], 15.5)[: len(x)] * scale
        rend, a = renderings(ctx, x, n[2], n[0])
        ref = stem[a:a + len(rend["original"])]
        row = dict(pid=pid, y=1, p=n[2])
        for k in KINDS:
            row[k] = contrast(rend[k], n[2], n[0] - a / T.SR)
            row["sdr_" + k] = sdr(ref, rend[k])
        rows.append(row)
        # matched null: same time, a pitch a tritone away that is not sounding
        q = n[2] + 6
        if not any(m[2] == q and m[0] - 0.1 <= n[0] <= m[1] for m in gt):
            rend, a = renderings(ctx, x, q, n[0])
            row = dict(pid=pid, y=0, p=q)
            for k in KINDS:
                row[k] = contrast(rend[k], q, n[0] - a / T.SR)
            rows.append(row)
    return rows


def examples():
    """A few WAVs for a later listening test (MAESTRO audio: CC BY-NC-SA 4.0, research use)."""
    P = VC.passages()
    d = pickle.load(open(os.path.join(VC.OUT, "collect_bp_8a.pkl"), "rb"))
    p = [q for q in P if q["pid"] == "8a"][0]
    ctx = L.Ctx(p["audio"], d["inp"], p["raw_note"], p["raw_onset"], generic=False)
    picks = [r for r in d["requests"] if r["kind"] == "point" and r.get("target_covered_v1") is False][:2]
    picks += [r for r in d["requests"] if r["kind"] == "null_point"][:1]
    written = []
    for j, r in enumerate(picks):
        if r["kind"] == "point":
            g = r["meta"]["target"]
            pp, t, tag = g[2], g[0], f"case{j + 1}_missing_note_p{g[2]}"
        else:
            pp, t, tag = r["pitches"][0], (r["t0"] + r["t1"]) / 2, f"case{j + 1}_not_played_p{r['pitches'][0]}"
        rend, a = renderings(ctx, p["audio"], pp, t)
        rend["slowed_x0.5"] = librosa.effects.time_stretch(rend["original"], rate=0.5)
        note = T.render([(t - a / T.SR, t - a / T.SR + 0.5, pp, 60)], 1.6)[: len(rend["original"])]
        note = note / (np.abs(note).max() + 1e-9) * 0.25
        rend["original+candidate_note"] = rend["original"] + note[: len(rend["original"])]
        midi_w = [(n[0] - (a / T.SR), n[1] - (a / T.SR), n[2], n[3]) for n in d["inp"] if a / T.SR - 0.5 <= n[0] <= a / T.SR + 1.5]
        midi_w = [n for n in midi_w if n[0] >= 0]
        if midi_w:
            ra = T.render(midi_w, 1.6)
            rb = T.render(midi_w + [(t - a / T.SR, t - a / T.SR + 0.5, pp, 60)], 1.6)
            g = 0.8 / (max(np.abs(ra).max(), np.abs(rb).max()) + 1e-9)
            rend["midi_A_imported"] = ra * g
            rend["midi_B_with_candidate"] = rb * g
        for k, y in rend.items():
            y = np.asarray(y, np.float32)
            y = y / (np.abs(y).max() + 1e-9) * 0.8
            fn = f"{tag}_{k}.wav"
            sf.write(os.path.join(EX, fn), y, T.SR)
            written.append(fn)
    return written


DONE_MARKER = os.path.join(T.ROOT, "cache", "v2", "done_" + os.path.basename(__file__) + ".flag")


def main():
    if os.path.exists(DONE_MARKER) or os.path.exists(DONE_MARKER + ".running"):
        print("already done or running elsewhere, skipping")
        return
    open(DONE_MARKER + ".running", "w").write("running")
    P = VC.passages()
    pids = [p["pid"] for p in P]
    with ProcessPoolExecutor(NW) as ex:
        real = [r for rs in ex.map(real_job, pids) for r in rs]
        syn = [r for rs in ex.map(syn_job, pids) for r in rs]
    R = {}
    for name, rows in (("real_bp_point_requests", real), ("synthetic_deleted_notes", syn)):
        D = pd.DataFrame(rows)
        res = {}
        for k in KINDS:
            res[k] = dict(auc_played_vs_not=round(float(roc_auc_score(D.y, D[k])), 3),
                          played_contrast_db_median=round(float(D[D.y == 1][k].median()), 2),
                          not_played_contrast_db_median=round(float(D[D.y == 0][k].median()), 2),
                          misleading_not_played_with_3db_attack=round(float((D[D.y == 0][k] >= 3).mean()), 3))
            if "sdr_" + k in D:
                res[k]["sdr_db_median_vs_true_stem"] = round(float(D[D.y == 1]["sdr_" + k].median()), 2)
        R[name] = dict(n_played=int(D.y.sum()), n_not_played=int((D.y == 0).sum()), renderings=res)
        if name == "real_bp_point_requests":
            U = D[(D.y == 0) | (D.uncovered == True)]
            R[name]["uncovered_only_auc"] = {k: round(float(roc_auc_score(U.y, U[k])), 3) for k in KINDS}
    R["examples_written"] = examples()
    json.dump(R, open(os.path.join(OUT, "audition_results.json"), "w"), indent=1, default=float)
    print(json.dumps(R, indent=1, default=float))


if __name__ == "__main__":
    main()
    open(DONE_MARKER, "w").write("ok")
