"""Synthetic 'muddy bass' example: ground truth, imported (erroneous) transcription, and corrected version.
All material is invented for illustration. Time unit = beats (quarter notes), 4/4, 120 bpm."""
import numpy as np

BPM = 120.0
SEC_PER_BEAT = 60.0 / BPM
BARS = 8

def n(p, s, d, v=80, part='', tag=''):
    return dict(pitch=p, start=float(s), dur=float(d), vel=v, part=part, tag=tag)

CHORDS = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G7']
BASS = [(36, 43), (33, 40), (29, 36), (31, 38), (36, 43), (33, 40), (38, 45), (31, None)]
ACC = {'C': [52, 55, 60], 'Am': [52, 57, 60], 'F': [53, 57, 60], 'G': [50, 55, 59],
       'Dm': [50, 53, 57], 'G7': [50, 53, 59]}
MEL = [
    [(64, 1), (62, 1), (60, 1), (62, 1)],
    [(64, 1), (64, 1), (64, 2)],
    [(65, 1), (64, 1), (62, 1), (60, 1)],
    [(62, 1), (61, 1), (62, 2)],          # C#5 = intentional chromatic neighbour
    [(64, 1), (62, 1), (60, 1), (62, 1)],
    [(64, 1), (64, 1), (64, 2)],
    [(65, 1), (65, 1), (64, 1), (62, 1)],
    [(62, 2), (59, 2)],
]

def ground_truth():
    notes = []
    for b in range(BARS):
        t0 = b * 4
        r, f = BASS[b]
        if f is None:   # bar 8: written octave doubling G1 + G2
            notes.append(n(r, t0, 4, 90, 'bass', 'written doubling'))
            notes.append(n(r + 12, t0, 4, 40, 'bass', 'written doubling'))
        else:
            notes.append(n(r, t0, 2, 90, 'bass'))
            notes.append(n(f, t0 + 2, 2, 85, 'bass'))
        lo, mid, hi = ACC[CHORDS[b]]
        for i, p in enumerate([lo, mid, hi, mid, lo, mid, hi, mid]):
            notes.append(n(p, t0 + i * 0.5, 0.45, 60, 'acc'))
        t = t0
        for p, d in MEL[b]:
            notes.append(n(p + 12, t, d * 0.95, 95, 'mel', 'chromatic neighbour' if (b == 3 and p == 61) else ''))
            t += d
    return notes

def imported(gt, seed=7):
    rng = np.random.default_rng(seed)
    out = []
    for x in gt:
        y = dict(x); y['err'] = ''
        b = int(x['start'] // 4)
        # (d) octave-down error on bar 6 accompaniment
        if x['part'] == 'acc' and b == 5:
            y['pitch'] -= 12; y['err'] = 'octave-down'
        # (e) semitone error on two F3 eighths in bar 7
        if x['part'] == 'acc' and b == 6 and x['pitch'] == 53 and x['start'] in (24.5, 26.5):
            y['pitch'] = 54; y['err'] = 'semitone'
        # (f) missing melody note bar 6 beat 2
        if x['part'] == 'mel' and b == 5 and abs(x['start'] - 21.0) < 1e-6:
            continue
        # (b) sustain over-hold in bass bars 2-4
        if x['part'] == 'bass' and b in (1, 2, 3):
            y['dur'] += 1.25; y['err'] = 'over-held'
        out.append(y)
    # (c) fragmentation: bar 3 second bass note C2 split into overlapping fragments
    for y in list(out):
        if y['part'] == 'bass' and abs(y['start'] - 10.0) < 1e-6:
            out.remove(y)
            out.append(dict(y, dur=0.9, err='fragment'))
            out.append(dict(y, start=10.85, dur=2.4, vel=70, err='fragment'))
    # (a) partial ghosts under bass C2 bars 1 & 5 and F1 bar 3
    out.append(n(48, 0.0, 1.2, 32, 'ghost', '')); out[-1]['err'] = 'ghost (2nd partial of C2)'
    out.append(n(55, 0.02, 0.8, 26, 'ghost', '')); out[-1]['err'] = 'ghost (3rd partial of C2)'
    out.append(n(48, 16.0, 1.1, 30, 'ghost', '')); out[-1]['err'] = 'ghost (2nd partial of C2)'
    out.append(n(41, 8.0, 1.0, 28, 'ghost', '')); out[-1]['err'] = 'ghost (2nd partial of F1)'
    # (g) onset jitter, and one late melody onset in bar 3
    for y in out:
        y['start'] = max(0.0, y['start'] + rng.normal(0, 0.03))
        if y['part'] == 'mel' and 9.9 < y['start'] < 10.1:
            y['start'] += 0.12; y['err'] = 'late onset'
    for i, y in enumerate(sorted(out, key=lambda z: (z['start'], z['pitch']))):
        y['id'] = i
    return sorted(out, key=lambda z: z['id'])

def corrected(imp, gt):
    out = []
    for y in imp:
        z = dict(y); z['change'] = ''
        e = y['err']
        if e.startswith('ghost'):
            z['change'] = 'removed'
        elif e == 'octave-down':
            z['pitch'] += 12; z['change'] = 'moved +12'
        elif e == 'semitone':
            z['pitch'] = 53; z['change'] = 'moved -1'
        elif e == 'over-held':
            z['dur'] -= 1.25; z['change'] = 'shortened'
        elif e == 'fragment':
            if y['start'] > 10.5:
                z['change'] = 'removed'
            else:
                z['dur'] = 1.9; z['change'] = 'merged'
        out.append(z)
    out.append(dict(n(76, 21.0, 0.95, 95, 'mel'), id=999, err='', change='added'))
    return out

def sounding(notes, t):
    return [x for x in notes if x['start'] <= t < x['start'] + x['dur']]
