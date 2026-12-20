"""Synthetic controlled QBE cases with exact ground truth.

Every case is original material generated from a seed. Each note carries its true voice
(hidden from matchers), and each planted occurrence carries the exact query->text note
correspondence and a transformation label.

Textures
  poly      n independent diatonic lines (registers overlap, lines cross), one motif planted
            in several voices with labelled transformations, plus hard decoys.
  chordal   melody + block-chord accompaniment; query = a 3-chord rhythmic progression.
  arpeggio  melody + broken-chord accompaniment over a chord progression; query = one bar of
            the figure; every other bar of the figure is a related occurrence.
"""
from __future__ import annotations

import random

SCALE = [0, 2, 4, 5, 7, 9, 11]
POSITIVE = {"exact", "chrom", "dia", "aug", "rhythm_var", "ornament", "missing", "octave", "voicing", "arp_same", "arp_shift"}
RELATED = {"inversion", "retrograde", "arp_quality"}  # reported separately, never counted as FP
DECOY = {"rhythm_decoy", "head_decoy", "contour_decoy"}


def deg2pitch(d, tonic=60):
    o, r = divmod(d, 7)
    return tonic + 12 * o + SCALE[r]


class Builder:
    def __init__(self):
        self.notes = []  # (on, off, pitch, voice)

    def add(self, on, dur, pitch, voice):
        self.notes.append((round(on * 480) / 480, round((on + dur) * 480) / 480, int(pitch), voice))
        return len(self.notes) - 1


def make_motif(rng, L=8):
    """Diatonic motif: list of (degree offset, ioi, dur). Turning contour, mixed rhythm."""
    while True:
        steps = [rng.choice([-3, -2, -1, -1, 1, 1, 2, 3, 4, -4]) for _ in range(L - 1)]
        degs = [0]
        for s in steps:
            degs.append(degs[-1] + s)
        signs = {1 if s > 0 else -1 for s in steps}
        if len(signs) == 2 and max(degs) - min(degs) <= 9 and len(set(steps)) >= 3:
            break
    rhythms = [0.5, 0.5, 1.0, 0.25, 0.25, 0.75, 1.5]
    iois = [rng.choice(rhythms) for _ in range(L)]
    if sum(1 for x in iois if x != iois[0]) == 0:
        iois[2] = 1.0
    return [(d, ioi, ioi) for d, ioi in zip(degs, iois)]


def transform(motif, kind, rng, base_deg):
    """Return list of (pitch, ioi, dur, src_index or None) for an occurrence of this kind."""
    m = [(base_deg + d, ioi, dur) for d, ioi, dur in motif]
    out = [(deg2pitch(d), ioi, dur, i) for i, (d, ioi, dur) in enumerate(m)]
    if kind in ("exact",):
        return out
    if kind == "chrom":
        k = rng.choice([-5, -3, 2, 5, 7])
        return [(p + k, a, b, i) for p, a, b, i in out]
    if kind == "dia":
        k = rng.choice([-3, -2, 1, 2, 3, 4])
        return [(deg2pitch(d + k), ioi, dur, i) for i, (d, ioi, dur) in enumerate(m)]
    if kind == "aug":
        return [(p, a * 2, b * 2, i) for p, a, b, i in out]
    if kind == "rhythm_var":
        j = rng.randrange(1, len(out) - 1)
        o = list(out)
        p, a, b, i = o[j]; p2, a2, b2, i2 = o[j + 1]
        d = a / 2 if a >= 0.5 else a / 2
        o[j] = (p, a - d, a - d, i); o[j + 1] = (p2, a2 + d, b2 + d, i2)
        return o
    if kind == "ornament":
        j = rng.randrange(1, len(out) - 1)
        p, a, b, i = out[j]
        half = a / 2
        nb = (p + (1 if out[j + 1][0] > p else -1) * rng.choice([1, 2]), half, half, None)
        return out[:j] + [(p, half, half, i), nb] + out[j + 1:]
    if kind == "missing":
        j = rng.randrange(1, len(out) - 1)
        p, a, b, i = out[j - 1]
        o = list(out)
        o[j - 1] = (p, a + out[j][1], a + out[j][1], i)
        del o[j]
        return o
    if kind == "octave":
        j = rng.randrange(1, len(out) - 1)
        o = list(out)
        p, a, b, i = o[j]
        o[j] = (p + rng.choice([-12, 12]), a, b, i)
        return o
    if kind == "inversion":
        return [(deg2pitch(base_deg - d), ioi, dur, i) for i, (d, ioi, dur) in enumerate(motif)]
    if kind == "retrograde":
        rev = list(reversed(m))
        return [(deg2pitch(d), ioi, dur, len(m) - 1 - i) for i, (d, ioi, dur) in enumerate(rev)]
    if kind == "rhythm_decoy":
        degs = [0]
        for _ in range(len(m) - 1):
            degs.append(degs[-1] + rng.choice([-2, -1, 1, 2, 0]))
        return [(deg2pitch(base_deg + d), ioi, dur, None) for d, (_, ioi, dur) in zip(degs, m)]
    if kind == "head_decoy":
        h = out[:3]
        degs = [m[2][0]]
        for _ in range(len(m) - 3):
            degs.append(degs[-1] + rng.choice([-1, 1, -2, 2]))
        tail = [(deg2pitch(d), rng.choice([0.5, 1.0]), 0, None) for d in degs[1:]]
        tail = [(p, a, a, None) for p, a, _, _ in tail]
        return [(p, a, b, None) for p, a, b, _ in h] + tail
    if kind == "contour_decoy":
        # same up/down signs and rhythm, interval sizes changed
        degs = [base_deg]
        for (d0, _, _), (d1, _, _) in zip(motif, motif[1:]):
            s = d1 - d0
            degs.append(degs[-1] + (1 if s > 0 else -1) * rng.choice([1, 2, 3, 4]))
        return [(deg2pitch(d), ioi, dur, None) for d, (_, ioi, dur) in zip(degs, m)]
    raise ValueError(kind)


KINDS_POLY = ["exact", "chrom", "dia", "aug", "rhythm_var", "ornament", "missing", "octave", "inversion", "retrograde"]
DECOYS_POLY = ["rhythm_decoy", "head_decoy", "contour_decoy"]


def poly_case(seed, n_voices=4, motif_len=8, kinds=KINDS_POLY, decoys=DECOYS_POLY, filler=0.0, stretto=True):
    """Returns dict(notes, query, occurrences). notes = [(on, off, pitch, voice)].
    filler adds random short chord tones (density control) as an extra 'voice' -1."""
    rng = random.Random(seed)
    motif = make_motif(rng, motif_len)
    B = Builder()
    occ = []
    # schedule: prototype first, then each kind once and each decoy once, assigned to voices
    events = [("exact", True)] + [(k, False) for k in kinds] + [(d, False) for d in decoys]
    rng.shuffle(events[1:])
    voices_reg = [rng.randint(-4, 4) + 7 * (v % 3) - 7 for v in range(n_voices)]  # degree centres, overlap
    t_voice = [rng.choice([0.0, 0.5, 1.0]) for _ in range(n_voices)]
    deg_voice = list(voices_reg)

    def background(v, until):
        t = t_voice[v]
        d = deg_voice[v]
        while t < until - 1e-9:
            ioi = rng.choice([0.5, 1.0, 1.0, 1.5, 2.0])
            ioi = min(ioi, until - t)
            if ioi < 0.25:
                break
            if rng.random() < 0.12:  # rest
                t += ioi
                continue
            d = max(voices_reg[v] - 6, min(voices_reg[v] + 6, d + rng.choice([-2, -1, -1, 0, 1, 1, 2])))
            B.add(t, ioi * rng.choice([1.0, 1.0, 0.9]), deg2pitch(d), v)
            t += ioi
        t_voice[v] = until
        deg_voice[v] = d

    T = 4.0
    proto_voice = None
    proto_base = None
    for idx, (kind, is_proto) in enumerate(events):
        v = rng.randrange(n_voices)
        if stretto and idx == 2 and proto_voice is not None:
            v = (proto_voice + 1) % n_voices
        start = max(T, t_voice[v] + rng.choice([2.0, 3.0, 4.0]))
        start = round(start * 2) / 2
        for u in range(n_voices):
            if u != v:
                background(u, start)
        background(v, start)
        if proto_base is None:
            proto_base = voices_reg[v]
        base = voices_reg[v] if kind in ("rhythm_decoy", "head_decoy", "contour_decoy") else proto_base
        notes = transform(motif, kind, rng, base)
        t = start
        ids = []
        pairs = []
        for p, ioi, dur, src in notes:
            nid = B.add(t, dur * 0.95, p, v)
            ids.append(nid)
            if src is not None:
                pairs.append((src, nid))
            t += ioi
        t_voice[v] = t
        deg_voice[v] = voices_reg[v]
        occ.append({"kind": kind, "voice": v, "notes": ids, "pairs": pairs, "proto": is_proto})
        if is_proto:
            proto_voice = v
        # stretto: let the next event start before this one ends in another voice
        T = start + (rng.choice([1.0, 2.0]) if stretto and idx == 1 else 4.0)
    end = max(t_voice) + 4
    for v in range(n_voices):
        background(v, end)
    if filler > 0:
        n_fill = int(filler * len(B.notes))
        for _ in range(n_fill):
            t = round(rng.uniform(0, end) * 2) / 2
            B.add(t, 0.5, deg2pitch(rng.randint(-10, 14)), -1)
    return finish(B, occ, motif_len)


def finish(B, occ, motif_len):
    # dedupe identical (on, pitch): keep first; remap ids
    key2id = {}
    remap = {}
    notes = []
    for i, (on, off, p, v) in enumerate(B.notes):
        k = (on, p)
        if k in key2id:
            remap[i] = key2id[k]
            continue
        key2id[k] = len(notes); remap[i] = len(notes)
        notes.append((on, off, p, v))
    for o in occ:
        o["notes"] = sorted({remap[i] for i in o["notes"]})
        o["pairs"] = [(s, remap[i]) for s, i in o["pairs"]]
    proto = next(o for o in occ if o["proto"])
    return {"notes": notes, "query": proto["notes"], "proto_pairs": proto["pairs"], "occurrences": occ}


# ---------------------------------------------------------------------------- chordal / arpeggio

TRIADS = {"I": (0, 2, 4), "ii": (1, 3, 5), "iii": (2, 4, 6), "IV": (3, 5, 7), "V": (4, 6, 8), "vi": (5, 7, 9)}


def chord_pitches(root_deg_triplet, inversion=0, base=48):
    degs = list(root_deg_triplet)
    for _ in range(inversion):
        degs = degs[1:] + [degs[0] + 7]
    return [deg2pitch(d, base) for d in degs]


def chordal_case(seed, n_bars=24, melody=True):
    """Block chords (one per beat in 4/4) + melody. Query: 3 chords (beats 1-3 of bar q) with the
    accompaniment rhythm. Targets: the same progression elsewhere as exact, chromatic transposition
    (I-IV-V -> IV-bVII-I is not diatonic; we use exact major-triad shapes), voicing change
    (other inversions) and diatonic transposition (ii-V-vi shapes)."""
    rng = random.Random(seed)
    B = Builder()
    prog_q = ["I", "IV", "V"]
    plan = []
    kinds = ["exact", "voicing", "dia", "exact", "voicing", "dia"]
    rng.shuffle(kinds)
    slots = sorted(rng.sample(range(2, n_bars - 1), len(kinds) + 1))
    occ = []
    rhythm = rng.choice([[1, 1, 2], [1.5, 0.5, 2], [1, 0.5, 2.5]])
    qbar = slots[0]
    events = {qbar: "exact_proto"}
    for s, k in zip(slots[1:], kinds):
        events[s] = k
    for bar in range(n_bars):
        t = bar * 4.0
        if bar in events:
            k = events[bar]
            if k == "dia":
                shift = rng.choice([1, 3, 5])
                prog = [tuple(d + shift for d in TRIADS[c]) for c in prog_q]
                inv = [0, 0, 0]
            elif k == "voicing":
                prog = [TRIADS[c] for c in prog_q]
                inv = [rng.choice([1, 2]) for _ in prog_q]
            else:
                prog = [TRIADS[c] for c in prog_q]
                inv = [0, 0, 0]
            ids = []
            tt = t
            for ch, iv, r in zip(prog, inv, rhythm):
                for p in chord_pitches(ch, iv):
                    ids.append(B.add(tt, r * 0.95, p, 1))
                tt += r
            pairs = [(j, i) for j, i in enumerate(ids)] if k in ("exact_proto", "exact") else []
            occ.append({"kind": "exact" if k == "exact_proto" else k, "voice": 1, "notes": ids, "pairs": pairs, "proto": k == "exact_proto"})
        else:
            tt = t
            for _ in range(4):
                c = rng.choice(list(TRIADS))
                for p in chord_pitches(TRIADS[c], rng.choice([0, 1, 2])):
                    B.add(tt, 0.95, p, 1)
                tt += 1
        if melody:
            tt = t
            d = rng.randint(7, 11)
            while tt < t + 4 - 1e-9:
                ioi = rng.choice([0.5, 1.0, 1.0, 2.0])
                d += rng.choice([-1, 1, -2, 2])
                d = max(7, min(14, d))
                B.add(tt, ioi * 0.95, deg2pitch(d), 0)
                tt += ioi
    return finish(B, occ, 9)


ARP_SHAPES = [[0, 2, 1, 2], [0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2], [0, 1, 2, 3]]


def arpeggio_case(seed, n_bars=16):
    """Broken-chord accompaniment, one figure per bar (8 sixteenths... or 8 eighths), changing
    harmony + melody. Query: bar 1 figure. Every other bar is labelled:
    arp_same (same chord, same shape), arp_shift (major<->major or minor<->minor: exact
    chromatic transposition of the figure) or arp_quality (different chord quality: the same
    shape becomes a diatonic transposition; reported as 'related')."""
    rng = random.Random(seed)
    B = Builder()
    shape = rng.choice(ARP_SHAPES)
    step = 4.0 / len(shape) if len(shape) == 4 else 0.5
    if len(shape) == 4:
        shape = shape * 2
        step = 0.5
    quality = {"I": "M", "IV": "M", "V": "M", "ii": "m", "iii": "m", "vi": "m"}
    chords = ["I"] + [rng.choice(["I", "IV", "V", "ii", "vi", "V"]) for _ in range(n_bars - 1)]
    occ = []
    for bar, c in enumerate(chords):
        t = bar * 4.0
        pts = chord_pitches(TRIADS[c], 0, 48) + [chord_pitches(TRIADS[c], 0, 48)[0] + 12]
        ids = []
        for j, s in enumerate(shape):
            ids.append(B.add(t + j * step, step * 0.95, pts[s], 1))
        if bar == 0:
            kind = "exact"
        elif c == "I":
            kind = "arp_same"
        elif quality[c] == "M":
            kind = "arp_shift"
        else:
            kind = "arp_quality"
        pairs = [(j, i) for j, i in enumerate(ids)] if kind in ("exact", "arp_same", "arp_shift") else []
        occ.append({"kind": kind, "voice": 1, "notes": ids, "pairs": pairs, "proto": bar == 0})
        tt = t
        d = rng.randint(9, 13)
        while tt < t + 4 - 1e-9:
            ioi = rng.choice([1.0, 1.0, 2.0, 0.5])
            d = max(8, min(16, d + rng.choice([-1, 1, -2, 2])))
            B.add(tt, ioi * 0.95, deg2pitch(d), 0)
            tt += ioi
    return finish(B, occ, len(shape))
