"""V4 synthetic passages: recurring figures with labelled deliberate variations and expressive
timing (original material, generated from a seed).

Layers (parts): 0 melody, 1 Alberti accompaniment, 2 bass. 4/4, C major, B bars.
Base figures per bar: accompaniment = 8 eighths [root, fifth, third, fifth] x 2 over the bar's
chord; bass = root (half note), fifth, fifth (quarters); melody = a one-bar cell moved by the chord.

Deliberate variations (correct notes that resemble transcription errors), about one bar in three:
  var_passing  an accompaniment eighth becomes two sixteenths with a passing tone   (~ spurious)
  var_omit     an accompaniment note is left out (a rest)                            (~ missing)
  var_octave   the bass fifth on beat 3 jumps an octave                              (~ octave)
  var_tie      the two bass fifths are tied into one half note                       (~ merged)
  var_repeat   the bass root is re-struck as two quarters                            (~ split)
  var_push     a melody note is anticipated by an eighth (syncopation)               (~ displaced)
  var_stacc    a melody note is played at 40% of its length                          (~ duration)
Negative controls also present: chromatic neighbour notes and suspensions in the melody.
Expressive timing (the performance is the truth): melody leads the beat by 15-30 ms and a
gentle tempo curve (+/- 3%) warps all onsets.

Returns dict(ref=[[s,e,p,part]], var={ref index: type}, omitted=[(t, p, type)], expr=set(ref idx)).
"""
import math
import random

from v4lib import PPQ

SCALE = [0, 2, 4, 5, 7, 9, 11]
TRIADS = {"I": 0, "ii": 1, "iii": 2, "IV": 3, "V": 4, "vi": 5}
VARS = ["var_passing", "var_omit", "var_octave", "var_tie", "var_repeat", "var_push", "var_stacc"]


def deg(d, base=60):
    o, r = divmod(d, 7)
    return base + 12 * o + SCALE[r]


def generate(seed, bars=16, var_rate=0.35, expressive=True):
    rng = random.Random(seed)
    prog = ["I"]
    for b in range(1, bars - 2):
        prog.append(rng.choice(["I", "IV", "V", "vi", "ii", "IV", "V"]))
    prog += ["V", "I"]
    cell = [(0, 1.0), (2, 0.5), (1, 0.5), (4, 1.0), (2, 1.0)]  # (degree above chord root, quarters)
    rng.shuffle(cell[1:4])
    ref, var, omitted, expr = [], {}, [], set()
    bar = 4 * PPQ

    def add(s, d, p, part, tag=None):
        ref.append([int(s), int(s + d), int(p), part])
        if tag:
            var[len(ref) - 1] = tag
        return len(ref) - 1

    for b, ch in enumerate(prog):
        t0 = b * bar
        r = TRIADS[ch]
        root, third, fifth = deg(r, 48), deg(r + 2, 48), deg(r + 4, 48)
        v = rng.choice(VARS) if (b not in (0, bars - 1) and rng.random() < var_rate) else None
        # accompaniment
        shape = [root, fifth, third, fifth] * 2
        omit = rng.randrange(1, 8) if v == "var_omit" else None
        passing = rng.randrange(0, 7) if v == "var_passing" else None
        for k, p in enumerate(shape):
            s = t0 + k * PPQ // 2
            if k == omit:
                omitted.append((s, p, "var_omit"))
                continue
            if k == passing:
                add(s, PPQ // 4 * 0.95, p, 1)
                nxt = shape[k + 1]
                pas = p + (1 if nxt > p else -1) * (2 if abs(nxt - p) > 2 else 1)
                add(s + PPQ // 4, PPQ // 4 * 0.95, pas, 1, "var_passing")
                continue
            add(s, PPQ // 2 * 0.95, p, 1)
        # bass
        broot, bfifth = root - 12, fifth - 12
        if v == "var_repeat":
            add(t0, PPQ * 0.95, broot, 2); add(t0 + PPQ, PPQ * 0.95, broot, 2, "var_repeat")
        else:
            add(t0, 2 * PPQ * 0.95, broot, 2)
        if v == "var_tie":
            add(t0 + 2 * PPQ, 2 * PPQ * 0.95, bfifth, 2, "var_tie")
        else:
            oct_ = 12 * rng.choice([-1, 1]) if v == "var_octave" else 0
            add(t0 + 2 * PPQ, PPQ * 0.95, bfifth + oct_, 2, "var_octave" if oct_ else None)
            add(t0 + 3 * PPQ, PPQ * 0.95, bfifth, 2)
        # melody: the cell above the chord root, with chromatic neighbours and suspensions
        t = t0
        notes = []
        for k, (d, q) in enumerate(cell):
            p = deg(r + d, 72)
            notes.append([t, q * PPQ, p])
            t += q * PPQ
        if rng.random() < 0.25:  # chromatic lower neighbour before the last note
            last = notes[-1]
            half = last[1] / 2
            notes[-1] = [last[0], half, last[2] - 1]
            notes.append([last[0] + half, half, last[2]])
        if b > 0 and rng.random() < 0.2:  # suspension: first note keeps the previous bar's last pitch
            notes[0][2] = prev_last
        push = rng.randrange(1, len(notes)) if v == "var_push" else None
        stacc = rng.randrange(0, len(notes)) if v == "var_stacc" else None
        for k, (s, d, p) in enumerate(notes):
            tag = None
            if k == push:
                s -= PPQ // 2; d += PPQ // 2; tag = "var_push"
                notes[k - 1][1] = max(PPQ // 4, s - notes[k - 1][0]) if k > 0 else notes[k - 1][1]
            if k == stacc:
                d *= 0.4; tag = "var_stacc"
            notes[k] = [s, d, p, tag]
        for k, (s, d, p, tag) in enumerate(notes):
            if k + 1 < len(notes):
                d = min(d, notes[k + 1][0] - s)
            i = add(s, d * 0.95, p, 0, tag)
            expr.add(i)
        prev_last = notes[-1][2]
    if expressive:
        L = bars * bar
        ph = rng.uniform(0, 2 * math.pi)

        def warp(x):
            return x + 0.03 * L / (2 * math.pi) * math.sin(2 * math.pi * x / L + ph) - 0.03 * L / (2 * math.pi) * math.sin(ph)
        for i, (s, e, p, part) in enumerate(ref):
            lead = -rng.uniform(15, 30) * PPQ / 500 if part == 0 else 0
            ref[i] = [int(warp(s) + lead), int(warp(e) + lead), p, part]
        omitted = [(int(warp(s)), p, tg) for s, p, tg in omitted]
    lo = min(r[0] for r in ref)
    if lo < 0:
        ref = [[s - lo, e - lo, p, part] for s, e, p, part in ref]
        omitted = [(s - lo, p, tg) for s, p, tg in omitted]
    order = sorted(range(len(ref)), key=lambda i: (ref[i][0], ref[i][2]))
    remap = {o: k for k, o in enumerate(order)}
    ref = [ref[i] for i in order]
    var = {remap[i]: t for i, t in var.items()}
    expr = {remap[i] for i in expr}
    return {"ref": ref, "var": var, "omitted": omitted, "expr": expr}
