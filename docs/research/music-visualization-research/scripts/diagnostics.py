"""Computed facts used by the visualizations. None of these is a verdict about error."""
import numpy as np

def hz(p): return 440.0 * 2 ** ((p - 69) / 12.0)
def erb(f): return 24.7 * (4.37 * f / 1000.0 + 1.0)   # Glasberg & Moore 1990

BANDS = [(0, 36, 'below C2'), (36, 48, 'C2-B2'), (48, 60, 'C3-B3'), (60, 72, 'C4-B4'), (72, 128, 'C5 and up')]

def frames(total=32.0, step=0.125):
    return np.arange(0, total, step)

def density(notes, ts):
    M = np.zeros((len(BANDS), len(ts)))
    for j, t in enumerate(ts):
        for x in notes:
            if x['start'] <= t < x['start'] + x['dur']:
                for i, (lo, hi, _) in enumerate(BANDS):
                    if lo <= x['pitch'] < hi: M[i, j] += 1
    return M

def pair_roughness(f1, f2, a1=1.0, a2=1.0):
    # Sethares (1993) parameterisation of the Plomp-Levelt curve
    b1, b2, s1, s2, dstar = 3.5, 5.75, 0.0207, 18.96, 0.24
    fmin = min(f1, f2); s = dstar / (s1 * fmin + s2); d = abs(f2 - f1)
    return min(a1, a2) * (np.exp(-b1 * s * d) - np.exp(-b2 * s * d))

def roughness(pitches, nh=6, decay=0.88):
    parts = [(hz(p) * k, decay ** (k - 1)) for p in pitches for k in range(1, nh + 1)]
    r = 0.0
    for i in range(len(parts)):
        for j in range(i + 1, len(parts)):
            r += pair_roughness(parts[i][0], parts[j][0], parts[i][1], parts[j][1])
    return r

def roughness_curve(notes, ts, below=60):
    low, allr = [], []
    for t in ts:
        s = [x['pitch'] for x in notes if x['start'] <= t < x['start'] + x['dur']]
        low.append(roughness([p for p in s if p < below])); allr.append(roughness(s))
    return np.array(low), np.array(allr)

def close_low_pairs(notes, below=60, min_overlap=0.2):
    """Simultaneous pairs whose fundamentals lie within one ERB of each other: a fact about spacing."""
    out = []
    low = [x for x in notes if x['pitch'] < below]
    for i, a in enumerate(low):
        for b in low[i + 1:]:
            ov = min(a['start'] + a['dur'], b['start'] + b['dur']) - max(a['start'], b['start'])
            if ov < min_overlap or a['pitch'] == b['pitch']: continue
            lo, hi = sorted([a, b], key=lambda z: z['pitch'])
            df = hz(hi['pitch']) - hz(lo['pitch'])
            if df < erb((hz(hi['pitch']) + hz(lo['pitch'])) / 2):
                out.append((lo, hi, max(a['start'], b['start']), ov))
    return out

def overlaps(notes, band=(0, 48), min_ov=0.2):
    """Same-pitch overlaps (duplicates) and held-over notes in a register band."""
    dup, held = [], []
    sel = sorted([x for x in notes if band[0] <= x['pitch'] < band[1]], key=lambda z: z['start'])
    for i, a in enumerate(sel):
        for b in sel[i + 1:]:
            if b['start'] >= a['start'] + a['dur']: continue
            ov = a['start'] + a['dur'] - b['start']
            if a['pitch'] == b['pitch'] and ov > 0:
                dup.append((a, b, b['start'], min(ov, b['dur'])))
            elif ov > min_ov and b['start'] - a['start'] > 0.25 and abs(a['pitch'] - b['pitch']) <= 12:
                held.append((a, b, b['start'], min(ov, b['dur'])))
    return dup, held

def partial_relations(notes, tol=0.12, ivs=(12, 19, 24, 28)):
    out = []
    for a in notes:
        for b in notes:
            iv = b['pitch'] - a['pitch']
            if iv in ivs and abs(a['start'] - b['start']) <= tol and b['vel'] <= 0.5 * a['vel']:
                out.append((a, b, iv))
    return out

def pc_profile(notes, t0, t1):
    w = np.zeros(12)
    for x in notes:
        ov = min(x['start'] + x['dur'], t1) - max(x['start'], t0)
        if ov > 0: w[x['pitch'] % 12] += ov
    return w / w.sum() if w.sum() else w

def bar_of(x, bar_len=4.0):
    return int((x['start'] + 0.15) // bar_len)

def rare_pc(notes, bar_len=4.0, thresh=0.10):
    """Pitch class rare in its bar AND a semitone-class clash (m2, M7, m9...) with a note sounding at its onset.
    A fact about the texture, not a judgement that the note is wrong."""
    out = []
    for x in notes:
        b = bar_of(x, bar_len)
        prof = pc_profile(notes, b * bar_len, (b + 1) * bar_len)
        w = prof[x['pitch'] % 12]
        if w >= thresh: continue
        t = x['start'] + 0.05
        clash = [y for y in notes if y is not x and y['start'] <= t < y['start'] + y['dur']
                 and abs(y['pitch'] - x['pitch']) % 12 in (1, 11)]
        if clash: out.append((x, b, w, clash))
    return out

def onset_dev(notes, grid=0.25):
    return [(x, x['start'] - round(x['start'] / grid) * grid) for x in notes]
