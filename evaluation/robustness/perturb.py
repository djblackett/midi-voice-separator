"""Experiment B: reproducible transcription-like perturbations with ground-truth correspondence.

A reference piece is a list of notes [start, end, pitch, part] in ticks at PPQ 480.
A perturbed observation is a list of dicts {s, e, p, ref, frag} where `ref` is the index of
the reference note it derives from (None for a spurious note) and `frag` numbers the
fragments of a split note (0 for an unsplit note).

Physical time: we assume a constant tempo of 120 quarter notes per minute, so a quarter is
500 ms and 1 ms = 0.96 ticks. The initial V2 target assumes a reliable tempo map, so
millisecond-scale timing errors map linearly to ticks.

Every perturbation draws from its own random.Random seeded by (piece id, kind, level, rep).
"""
import hashlib
import random

PPQ = 480
TICKS_PER_MS = PPQ / 500.0
MIN_MS = 20  # shortest note a perturbation may leave


def ms(x):
    return x * TICKS_PER_MS


def rng_for(*parts):
    h = hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()
    return random.Random(int(h[:16], 16))


def clean(ref):
    return [{"s": s, "e": e, "p": p, "ref": i, "frag": 0} for i, (s, e, p, part) in enumerate(ref)]


def _clip(n):
    n["s"] = max(0.0, n["s"])
    n["e"] = max(n["e"], n["s"] + ms(MIN_MS))
    n["p"] = min(108, max(21, n["p"]))
    return n


def onset_jitter(obs, rng, sigma_ms):
    """Onsets move by N(0, sigma); offsets stay (an onset detector error)."""
    for n in obs:
        n["s"] += rng.gauss(0.0, ms(sigma_ms))
        _clip(n)
    return obs


def duration_error(obs, rng, sigma_log):
    """Durations scaled by exp(N(0, sigma)) (offset-detection error)."""
    for n in obs:
        d = (n["e"] - n["s"]) * pow(2.718281828, rng.gauss(0.0, sigma_log))
        n["e"] = n["s"] + d
        _clip(n)
    return obs


def overlap(obs, rng, bleed_ms):
    """Every note sustains bleed_ms too long (late release / reverberant tail)."""
    for n in obs:
        n["e"] += ms(bleed_ms) * (0.5 + rng.random())  # 0.5x to 1.5x the nominal bleed
    return obs


def missing(obs, rng, p):
    return [n for n in obs if rng.random() >= p]


def spurious(obs, rng, p):
    """Ghost notes near real onsets, mostly at harmonic intervals (octave, 12th, 2 octaves),
    sometimes a semitone away (pitch-tracking wobble). Short durations."""
    extra = []
    for n in obs:
        if rng.random() < p:
            step = rng.choices([12, 19, 24, -12, 1, -1, 7], weights=[4, 3, 2, 2, 1, 1, 1])[0]
            s = n["s"] + ms(rng.uniform(0, 30))
            extra.append(_clip({"s": s, "e": s + ms(rng.uniform(50, 250)), "p": n["p"] + step,
                                "ref": None, "frag": 0}))
    return obs + extra


def octave(obs, rng, p):
    for n in obs:
        if rng.random() < p:
            n["p"] += rng.choice([12, -12])
            _clip(n)
    return obs


def split(obs, rng, p):
    out = []
    for n in obs:
        if rng.random() < p and n["e"] - n["s"] > ms(2 * MIN_MS + 10):
            cut = n["s"] + (n["e"] - n["s"]) * rng.uniform(0.3, 0.7)
            a = dict(n, e=cut)
            b = dict(n, s=cut + ms(rng.uniform(0, 10)), frag=n["frag"] + 1)
            out += [a, b]
        else:
            out.append(n)
    return out


def merge(obs, rng, p, ref):
    """Repeated notes merge: an observed note absorbs the next same-pitch note of the same part
    that starts within 60 ms of its end. The absorbed reference note becomes unobserved."""
    by_ref = {n["ref"]: n for n in obs if n["ref"] is not None and n["frag"] == 0}
    parts = {}
    for i, (s, e, pi, part) in enumerate(ref):
        parts.setdefault(part, []).append(i)
    gone = set()
    for idx in parts.values():
        idx.sort(key=lambda i: ref[i][0])
        for a, b in zip(idx, idx[1:]):
            if a in gone or b in gone:
                continue
            na, nb = by_ref.get(a), by_ref.get(b)
            if na is None or nb is None or na["p"] != nb["p"]:
                continue
            if 0 <= nb["s"] - na["e"] <= ms(60) and rng.random() < p:
                na["e"] = max(na["e"], nb["e"])
                gone.add(b)
    return [n for n in obs if n["ref"] not in gone or n["ref"] is None], gone


LEVELS = {
    "onset": [10, 20, 40, 80],          # ms standard deviation
    "duration": [0.1, 0.25, 0.5, 1.0],  # log-scale standard deviation
    "overlap": [25, 50, 100, 200],      # ms nominal bleed
    "missing": [0.02, 0.05, 0.10, 0.20],
    "spurious": [0.02, 0.05, 0.10, 0.20],
    "octave": [0.01, 0.03, 0.06, 0.12],
    "split": [0.02, 0.05, 0.10, 0.20],
    "merge": [0.25, 0.5, 0.75, 1.0],
}

COMBOS = {
    "mild": dict(onset=10, duration=0.1, overlap=25, missing=0.02, spurious=0.02, octave=0.01, split=0.02, merge=0.25),
    "moderate": dict(onset=20, duration=0.25, overlap=50, missing=0.05, spurious=0.05, octave=0.03, split=0.05, merge=0.5),
    "severe": dict(onset=40, duration=0.5, overlap=100, missing=0.10, spurious=0.10, octave=0.06, split=0.10, merge=1.0),
}

ORDER = ["merge", "missing", "split", "duration", "overlap", "onset", "octave", "spurious"]


def apply(ref, piece_id, settings, rep=0):
    """settings: dict kind -> level value. Applied in a fixed order. Returns obs, merged-away refs."""
    obs = clean(ref)
    gone = set()
    for kind in ORDER:
        if kind not in settings:
            continue
        rng = rng_for(piece_id, kind, settings[kind], rep)
        v = settings[kind]
        if kind == "merge":
            obs, gone = merge(obs, rng, v, ref)
        elif kind == "missing":
            obs = missing(obs, rng, v)
        elif kind == "spurious":
            obs = spurious(obs, rng, v)
        else:
            obs = {"onset": onset_jitter, "duration": duration_error, "overlap": overlap,
                   "octave": octave, "split": split}[kind](obs, rng, v)
    return obs, gone
