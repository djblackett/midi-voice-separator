"""Experiment E: what does a "residual" contain? (brief sections 6 and 10)

Part 1, Salamander renderings (stems known). Delete 3 notes per passage from the transcription and ask
how well each residual recovers the deleted notes' own audio (SI-SDR against the true stem, and
log-spectral correlation), and whether the deleted note is the top residual pitch at its onset.
  waveform_subtract_same      render the imperfect MIDI with the identical sampler and subtract (oracle)
  waveform_subtract_jitter    same, onsets moved by up to +-8 ms (ordinary performance/alignment error)
  waveform_subtract_other     same MIDI rendered with a different velocity layer (a different "piano")
  mask_generic                magnitude residual of MIDI-informed NMF, generic templates, as a soft mask
  mask_adapted                same with templates adapted from the imperfect MIDI
Part 2, real MAESTRO audio (no stems): rank of the deleted note in residual salience at its onset for
render-and-subtract with Salamander (a different piano), generic and adapted NMF residuals.
Run: python -I residual.py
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
import librosa
import trlib as T

C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(T.ROOT, "results", "residual")
os.makedirs(OUT, exist_ok=True)
SEG = 8.0


def si_sdr(est, ref):
    n = min(len(est), len(ref))
    est, ref = est[:n].astype(np.float64), ref[:n].astype(np.float64)
    a = np.dot(est, ref) / (np.dot(ref, ref) + 1e-12)
    e = a * ref
    return float(10 * np.log10(np.sum(e ** 2) / (np.sum((est - e) ** 2) + 1e-12) + 1e-12))


def logspec_corr(est, ref):
    A = np.log1p(100 * np.abs(T.stft_mag(est)[:T.FMAX_BIN]))
    B = np.log1p(100 * np.abs(T.stft_mag(ref)[:T.FMAX_BIN]))
    n = min(A.shape[1], B.shape[1])
    return float(np.corrcoef(A[:, :n].ravel(), B[:, :n].ravel())[0, 1])


def istft(S, n):
    return librosa.istft(S, hop_length=T.HOP, n_fft=T.NFFT, window="hann", length=n)


def mask_residual(x, notes, mode):
    V, S = T.pitch_spec(x)
    W, H, _ = T.fit_passage(V, notes, mode)
    R = np.maximum(V - W @ H, 0)
    M = np.zeros_like(np.abs(S))
    M[:T.FMAX_BIN] = R / (V + 1e-9)
    return istft(S * M, len(x)), V, W, H


def pitch_rank(V, W, H, p, on):
    S, _ = T.residual_salience(V, W, H)
    t = T.t2f(on) + 4
    col = S[:, t] / (np.array([len(T.partial_freqs(q, 8)) for q in T.PITCHES]) ** 0.5)
    order = np.argsort(-col)
    return int(np.where(T.PITCHES[order] == p)[0][0]) + 1


def wave_rank(r, p, on):
    """Rank of p in harmonic salience of a waveform residual at the note onset (no NMF model)."""
    V, _ = T.pitch_spec(r)
    W0 = np.zeros((V.shape[0], 89), np.float32)
    H0 = np.zeros((89, V.shape[1]), np.float32)
    return pitch_rank(V, W0, H0, p, on)


def pick_deleted(gt, rng, k=3):
    idx = [i for i, n in enumerate(gt) if 0.5 < n[0] < SEG - 1.0 and 40 <= n[3] <= 100 and 36 <= n[2] <= 96]
    rng.shuffle(idx)
    return [gt[i] for i in idx[:k]]


def main():
    P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    rng = np.random.default_rng(3)
    part1, part2 = [], []
    for p in P:
        gt = [n for n in p["gt"] if n[0] < SEG]
        dele = pick_deleted(gt, rng)
        if not dele:
            continue
        imp = [n for n in gt if n not in dele]
        n = int(SEG * T.SR)
        mix = T.render(gt, SEG + 1)[:n]
        stem = T.render(dele, SEG + 1)[:n]
        rec = {}
        rec["waveform_subtract_same"] = mix - T.render(imp, SEG + 1)[:n]
        jit = [(a + rng.uniform(-0.008, 0.008), b, q, v) for a, b, q, v in imp]
        rec["waveform_subtract_jitter"] = mix - T.render(jit, SEG + 1)[:n]
        other = T.render(imp, SEG + 1, layer=12)[:n]
        g = np.dot(mix, other) / (np.dot(other, other) + 1e-12)
        rec["waveform_subtract_other"] = mix - g * other
        rec["mask_generic"], *_ = mask_residual(mix, imp, "generic")
        rec["mask_adapted"], V, W, H = mask_residual(mix, imp, "adapted")
        row = dict(pid=p["pid"], n_deleted=len(dele))
        for k, r in rec.items():
            row[k + ":si_sdr"] = round(si_sdr(r, stem), 2)
            row[k + ":logspec_corr"] = round(logspec_corr(r, stem), 3)
            row[k + ":residual_to_stem_energy_db"] = round(float(10 * np.log10(np.sum(r ** 2) / (np.sum(stem ** 2) + 1e-12))), 2)
        _, Vg, Wg, Hg = mask_residual(mix, imp, "generic")
        row["rank_adapted"] = [pitch_rank(V, W, H, d[2], d[0]) for d in dele]
        row["rank_generic"] = [pitch_rank(Vg, Wg, Hg, d[2], d[0]) for d in dele]
        row["rank_waveform_other"] = [wave_rank(rec["waveform_subtract_other"], d[2], d[0]) for d in dele]
        part1.append(row)
        # ---- part 2: real audio
        xr = p["audio"][:n]
        _, Vr, Wr, Hr = mask_residual(xr, imp, "adapted")
        _, Vrg, Wrg, Hrg = mask_residual(xr, imp, "generic")
        sal = T.render(imp, SEG + 1)[:n]
        g = np.dot(xr, sal) / (np.dot(sal, sal) + 1e-12)
        wr = xr - g * sal
        part2.append(dict(pid=p["pid"],
                          rank_adapted=[pitch_rank(Vr, Wr, Hr, d[2], d[0]) for d in dele],
                          rank_generic=[pitch_rank(Vrg, Wrg, Hrg, d[2], d[0]) for d in dele],
                          rank_render_subtract_salamander=[wave_rank(wr, d[2], d[0]) for d in dele],
                          rank_no_model=[wave_rank(xr, d[2], d[0]) for d in dele],
                          energy_ratio_render_subtract_db=round(float(10 * np.log10(np.sum(wr ** 2) / np.sum(xr ** 2))), 2)))
        if p["pid"] in ("2a", "5a"):
            import soundfile as sf
            d = os.path.join(OUT, "audio_examples")
            os.makedirs(d, exist_ok=True)
            for k, r in rec.items():
                sf.write(os.path.join(d, f"{p['pid']}_{k}.wav"), np.clip(r / (np.abs(r).max() + 1e-9) * 0.5, -1, 1), T.SR)
            sf.write(os.path.join(d, f"{p['pid']}_true_deleted_stem.wav"), stem / (np.abs(stem).max() + 1e-9) * 0.5, T.SR)
        print(p["pid"], {k: row[k + ":si_sdr"] for k in rec}, row["rank_adapted"], part2[-1]["rank_render_subtract_salamander"], flush=True)

    def agg(rows, key):
        v = [x for r in rows for x in (r[key] if isinstance(r[key], list) else [r[key]])]
        return dict(mean=round(float(np.mean(v)), 3), median=round(float(np.median(v)), 3), n=len(v))

    summ = dict(part1={}, part2={})
    for k in ["waveform_subtract_same", "waveform_subtract_jitter", "waveform_subtract_other", "mask_generic", "mask_adapted"]:
        summ["part1"][k] = {m: agg(part1, f"{k}:{m}") for m in ("si_sdr", "logspec_corr", "residual_to_stem_energy_db")}
    for k in ("rank_adapted", "rank_generic", "rank_waveform_other"):
        v = [x for r in part1 for x in r[k]]
        summ["part1"][k] = dict(top1=round(np.mean([x == 1 for x in v]), 3), top5=round(np.mean([x <= 5 for x in v]), 3), median=float(np.median(v)), n=len(v))
    for k in ("rank_adapted", "rank_generic", "rank_render_subtract_salamander", "rank_no_model"):
        v = [x for r in part2 for x in r[k]]
        summ["part2"][k] = dict(top1=round(np.mean([x == 1 for x in v]), 3), top5=round(np.mean([x <= 5 for x in v]), 3), median=float(np.median(v)), n=len(v))
    summ["part2"]["render_subtract_energy_left_db"] = agg(part2, "energy_ratio_render_subtract_db")
    json.dump(dict(summary=summ, part1=part1, part2=part2), open(os.path.join(OUT, "residual_results.json"), "w"), indent=1)
    print(json.dumps(summ, indent=1))


if __name__ == "__main__":
    main()
