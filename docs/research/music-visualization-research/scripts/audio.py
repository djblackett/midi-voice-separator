import numpy as np
from example import SEC_PER_BEAT
from diagnostics import hz

SR = 16000

def synth(notes, total_beats=32.5):
    N = int(total_beats * SEC_PER_BEAT * SR); y = np.zeros(N)
    for x in notes:
        s0 = int(x['start'] * SEC_PER_BEAT * SR); dur = x['dur'] * SEC_PER_BEAT
        L = int((dur + 0.12) * SR); t = np.arange(L) / SR
        env = np.exp(-t / (0.9 + 0.6 * (x['pitch'] < 48))) * np.minimum(1, t / 0.005)
        rel = np.where(t > dur, np.exp(-(t - dur) / 0.03), 1.0); env *= rel
        f0 = hz(x['pitch']); sig = np.zeros(L)
        for k in range(1, 9):
            if f0 * k < SR / 2: sig += (0.62 ** (k - 1)) * np.sin(2 * np.pi * f0 * k * t)
        e = min(N, s0 + L); y[s0:e] += (x['vel'] / 127.0) * (env * sig)[:e - s0]
    return y / (np.abs(y).max() + 1e-9)

def logspec(y, nfft=8192, hop=160, pmin=28, pmax=100, res=3):
    win = np.hanning(nfft); frames = 1 + (len(y) - nfft) // hop
    freqs = np.fft.rfftfreq(nfft, 1 / SR)
    pitches = np.arange(pmin, pmax, 1 / res)
    edges = 440 * 2 ** ((np.concatenate([pitches - 0.5 / res, [pitches[-1] + 0.5 / res]]) - 69) / 12)
    idx = np.searchsorted(freqs, edges)
    S = np.zeros((len(pitches), frames))
    for j in range(frames):
        X = np.abs(np.fft.rfft(y[j * hop:j * hop + nfft] * win)) ** 2
        c = np.concatenate([[0], np.cumsum(X)])
        lo = idx[:-1]; hi = np.maximum(idx[1:], lo + 1)
        S[:, j] = (c[hi] - c[lo]) / (hi - lo)
    times = (np.arange(frames) * hop + nfft / 2) / SR / SEC_PER_BEAT
    return 10 * np.log10(S + 1e-10), pitches, times

def support(note, S, pitches, times):
    """Spectral energy at a note's own fundamental vs an octave above, over the note's span (dB)."""
    m = (times >= note['start'] + 0.05) & (times <= note['start'] + min(note['dur'], 1.0))
    if not m.any(): return np.nan, np.nan
    def band(p):
        r = np.abs(pitches - p) <= 0.4
        return S[r][:, m].max(axis=0).mean()
    return band(note['pitch']), band(note['pitch'] + 12)
