"""V4 shared library: corruption with truth logs, truth labelling, hypotheses and their scoring,
local audio evidence.

Time unit: ticks at 480 PPQ, 120 quarters per minute (1 ms = 0.96 ticks), as in V2/V3.
A reference piece is a list of [start, end, pitch, part]. An observation is a dict
{s, e, p, ref, frag, tag} where ref is the reference index it derives from (None for an inserted
note), frag numbers fragments of a split note, and tag names the corruption that created or
changed it ('' when untouched).
"""
from __future__ import annotations

import hashlib
import importlib.util
import math
import os
import random
from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
PPQ = 480
TPMS = PPQ / 500.0


def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, rel))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


perturb = _load("v2perturb", "experiments/expB_robustness/perturb.py")
synthtr = _load("v2synth", "experiments/expC_audio_roundtrip/synth_transcribe.py")  # render(), note_wave()


def ms(x):
    return x * TPMS


def rng_for(*parts):
    return random.Random(int(hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()[:16], 16))


# ----------------------------------------------------------------------------- corruption

DESIGN_FAMILIES = ["missing", "spurious", "octave", "split", "merge", "onset", "duration", "overlap"]
HELDOUT_FAMILIES = ["vibrato", "chord_omission", "transient", "duplicate"]  # never used to design detectors


def corrupt(ref, pid, settings, rep=0):
    """Design families via V2's generator (unchanged), then held-out families. Returns
    (obs, gone) where gone holds reference indices absorbed by merges."""
    design = {k: v for k, v in settings.items() if k in DESIGN_FAMILIES}
    obs, gone = perturb.apply(ref, pid, design, rep) if design else (perturb.clean(ref), set())
    for o in obs:
        o.setdefault("tag", "")
        if o["ref"] is None:
            o["tag"] = "spurious"
        elif o["p"] != ref[o["ref"]][2]:
            o["tag"] = "octave"
        elif o["frag"] > 0:
            o["tag"] = "split"
    for fam in HELDOUT_FAMILIES:
        if fam in settings:
            obs = globals()["_" + fam](obs, ref, rng_for(pid, fam, settings[fam], rep), settings[fam])
    obs.sort(key=lambda o: (o["s"], o["p"]))
    return obs, gone


def _vibrato(obs, ref, rng, p):
    """A long note's pitch tracker wobbles: the middle third becomes 2-4 alternating fragments
    at the note's pitch and a semitone away (split + spurious semitone notes)."""
    out = []
    for o in obs:
        d = o["e"] - o["s"]
        if o["ref"] is not None and d > ms(400) and rng.random() < p:
            k = rng.randint(2, 4)
            a = o["s"] + d / 3
            b = o["s"] + 2 * d / 3
            out.append(dict(o, e=a))
            step = (b - a) / k
            off = rng.choice([1, -1])
            for j in range(k):
                pitch = o["p"] + (off if j % 2 == 0 else 0)
                nn = {"s": a + j * step, "e": a + (j + 1) * step - ms(5), "p": pitch,
                      "ref": o["ref"] if pitch == o["p"] else None, "frag": o["frag"] + 1 + j,
                      "tag": "vibrato" if pitch != o["p"] else "split"}
                out.append(nn)
            out.append(dict(o, s=b, frag=o["frag"] + 1 + k, tag="split"))
        else:
            out.append(o)
    return out


def _chord_omission(obs, ref, rng, p):
    """Dense chords lose inner notes (onset groups of 4+ notes; neither the top nor the bottom)."""
    groups = defaultdict(list)
    for i, o in enumerate(obs):
        groups[round(o["s"] / ms(30))].append(i)
    drop = set()
    for idx in groups.values():
        if len(idx) >= 4:
            idx = sorted(idx, key=lambda i: obs[i]["p"])
            for i in idx[1:-1]:
                if obs[i]["ref"] is not None and rng.random() < p:
                    drop.add(i)
    return [o for i, o in enumerate(obs) if i not in drop]


def _transient(obs, ref, rng, p):
    """Attack transients detected as very short notes at unrelated nearby pitches."""
    extra = []
    for o in obs:
        if o["ref"] is not None and rng.random() < p:
            s = o["s"] + ms(rng.uniform(0, 15))
            extra.append({"s": s, "e": s + ms(rng.uniform(15, 45)), "p": o["p"] + rng.choice([-6, -5, -3, 2, 3, 5, 6]),
                          "ref": None, "frag": 0, "tag": "transient"})
    return obs + extra


def _duplicate(obs, ref, rng, p):
    """The same note detected twice, the copy slightly later and overlapping."""
    extra = []
    for o in obs:
        if o["ref"] is not None and rng.random() < p:
            s = o["s"] + ms(rng.uniform(5, 25))
            extra.append({"s": s, "e": min(o["e"], s + ms(rng.uniform(60, 200))), "p": o["p"], "ref": None,
                          "frag": 0, "tag": "duplicate"})
    return obs + extra


# ----------------------------------------------------------------------------- truth

ONSET_ERR_MS = 50     # an attack displaced by more than this is an error
DUR_ERR_RATIO = 1.6   # duration off by more than this factor (and > 80 ms) is an error


def truth(ref, obs, gone):
    """Per-observation truth kind and the set of unobserved reference notes.
    kinds: ok | spurious (inserted note of any cause) | octave | split (2nd+ fragment) |
           merged (absorbs a later reference note) | onset | duration"""
    kinds = []
    seen = defaultdict(list)
    for j, o in enumerate(obs):
        if o["ref"] is not None:
            seen[o["ref"]].append(j)
    absorbed_by = {}
    for g in gone:
        # the absorbing note is the earlier same-pitch reference note of the same part
        s, e, p, part = ref[g]
        cands = [j for j, o in enumerate(obs) if o["ref"] is not None and o["p"] == p and o["s"] < s + ms(5) and o["e"] >= s]
        if cands:
            absorbed_by[g] = max(cands, key=lambda j: obs[j]["s"])
    absorbers = defaultdict(list)
    for g, j in absorbed_by.items():
        absorbers[j].append(g)
    for j, o in enumerate(obs):
        if o["ref"] is None:
            kinds.append("spurious")
            continue
        r = ref[o["ref"]]
        if o["p"] != r[2]:
            kinds.append("octave")
        elif o["frag"] > 0 or (len(seen[o["ref"]]) > 1 and j != min(seen[o["ref"]], key=lambda x: obs[x]["s"])):
            kinds.append("split")
        elif j in absorbers:
            kinds.append("merged")
        elif abs(o["s"] - r[0]) > ms(ONSET_ERR_MS):
            kinds.append("onset")
        else:
            d0 = r[1] - r[0]; d1 = o["e"] - o["s"]
            if max(d0, d1) / max(1.0, min(d0, d1)) > DUR_ERR_RATIO and abs(d1 - d0) > ms(80):
                kinds.append("duration")
            else:
                kinds.append("ok")
    observed_refs = set(seen)
    missing = [i for i in range(len(ref)) if i not in observed_refs and i not in gone]
    return kinds, missing, absorbers


# ----------------------------------------------------------------------------- hypotheses

KINDS = ["insert", "delete", "octave", "merge", "split", "retime", "duration"]
# which truth kind a hypothesis kind repairs
REPAIRS = {"delete": "spurious", "octave": "octave", "merge": "split", "split": "merged", "retime": "onset",
           "duration": "duration", "insert": "missing"}


@dataclass
class Hyp:
    kind: str
    targets: tuple          # observation indices it changes (empty for insert)
    s: float = 0.0          # proposed new attack (insert, split, retime)
    e: float = 0.0
    p: int = 0              # proposed pitch (insert, octave)
    source: str = ""
    feats: dict = field(default_factory=dict)
    score: float = 0.0

    def key(self):
        return (self.kind, self.targets, round(self.s / ms(30)), self.p)


def judge(h, ref, obs, kinds, missing, absorbers, claimed):
    """True if the hypothesis repairs an actual error; claimed tracks reference notes already
    credited to an insert/split. A false hypothesis that changes a correct note is a
    'false correction'."""
    if h.kind == "insert":
        for i in missing:
            if i in claimed:
                continue
            s, e, p, _ = ref[i]
            if p == h.p and abs(s - h.s) <= ms(60):
                claimed.add(i)
                return True
        return False
    if h.kind == "split":
        j = h.targets[0]
        for g in absorbers.get(j, []):
            if g not in claimed and abs(ref[g][0] - h.s) <= ms(60):
                claimed.add(g)
                return True
        return False
    if h.kind == "merge":
        a, b = h.targets
        oa, ob = obs[a], obs[b]
        return oa["ref"] is not None and oa["ref"] == ob["ref"] and oa["p"] == ob["p"]
    if h.kind == "delete":
        return kinds[h.targets[0]] == "spurious"
    if h.kind == "octave":
        j = h.targets[0]
        return kinds[j] == "octave" and obs[j]["ref"] is not None and ref[obs[j]["ref"]][2] == h.p
    if h.kind == "retime":
        j = h.targets[0]
        if obs[j]["ref"] is None:
            return False
        r = ref[obs[j]["ref"]][0]
        return abs(obs[j]["s"] - r) > ms(ONSET_ERR_MS) and abs(h.s - r) < abs(obs[j]["s"] - r) - ms(20)
    if h.kind == "duration":
        j = h.targets[0]
        if obs[j]["ref"] is None:
            return False
        r = ref[obs[j]["ref"]]
        return abs(h.e - r[1]) < abs(obs[j]["e"] - r[1]) - ms(40)
    raise ValueError(h.kind)


def false_correction(h, kinds):
    """A wrong hypothesis that would change a note that is actually correct (or insert a note
    where none is missing)."""
    if h.kind == "insert":
        return True
    return all(kinds[j] == "ok" for j in h.targets)


# ----------------------------------------------------------------------------- local audio evidence

SR = synthtr.SR


def midi_hz(p):
    return 440.0 * 2 ** ((p - 69) / 12)


class LocalAudio:
    """Local constant-Q-style evidence at specific (time, pitch) points only.
    For each query the cost is O(H * L) samples (H harmonics, window length L ~ Q*SR/f0)."""

    def __init__(self, audio, sr=SR, q=17.0, harmonics=6):
        self.x = audio
        self.sr = sr
        self.q = q
        self.h = harmonics
        self.samples_read = 0

    def _mag(self, t_sec, f, dur=None):
        L = int(min(0.25 * self.sr, max(0.04 * self.sr, self.q * self.sr / f)))
        if dur is not None:
            L = int(min(L, max(0.03 * self.sr, dur * self.sr)))
        a = int(t_sec * self.sr)
        if a < 0 or a + L > len(self.x):
            return 0.0
        seg = self.x[a:a + L]
        w = np.hanning(L)
        n = np.arange(L)
        c = np.exp(-2j * np.pi * f * n / self.sr)
        self.samples_read += L
        return float(abs(np.dot(seg * w, c)) / (w.sum() / 2))

    def salience(self, t_sec, p, dur=None):
        """Harmonic-sum salience of pitch p in the frame starting at t (log magnitudes, 1/k weights)."""
        f0 = midi_hz(p)
        tot = 0.0
        for k in range(1, self.h + 1):
            if f0 * k > self.sr / 2 - 500:
                break
            tot += math.log1p(1000 * self._mag(t_sec, f0 * k, dur)) / k
        return tot

    def fundamental(self, t_sec, p):
        return math.log1p(1000 * self._mag(t_sec, midi_hz(p)))

    def onset_gain(self, t_sec, p, win=0.06):
        """Increase of pitch-p salience across t (after minus before)."""
        return self.salience(t_sec + 0.005, p, win) - self.salience(max(0.0, t_sec - win - 0.005), p, win)

    def own_evidence(self, t_sec, p):
        """Energy at p's odd harmonics (1, 3, 5), which a note an octave or two below does not
        explain; and at p's fundamental relative to the semitone neighbours."""
        f0 = midi_hz(p)
        own = sum(math.log1p(1000 * self._mag(t_sec, f0 * k)) / k for k in (1, 3, 5) if f0 * k < self.sr / 2 - 500)
        nb = 0.5 * (math.log1p(1000 * self._mag(t_sec, midi_hz(p - 1))) + math.log1p(1000 * self._mag(t_sec, midi_hz(p + 1))))
        return own, math.log1p(1000 * self._mag(t_sec, f0)) - nb


def tick_sec(t):
    return t * synthtr.SEC_PER_TICK
