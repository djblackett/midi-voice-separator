"""V4 symbolic baselines. Each detector reads only the observed notes (no reference, no parts)
and proposes Hyp objects with a score and features. None of them edits anything.

B1 grid      onset residual to the nearest 1/16 or 1/12 cell above 10 ms -> retime
B1 trim      a note overlapping a later note within 2 semitones -> duration (end at that attack)
B2 merge     same-pitch notes separated by < 40 ms -> merge (they were one sustained note)
B3 register  a note > 12 semitones from both time neighbours in its register band -> octave
B5 harmony   a short note whose pitch class has little support in the surrounding beat -> delete
B6 duplicate same pitch, attacks within 30 ms, overlapping -> delete the later
B7 ghost     a note 12/19/24 semitones above a note attacked within 30 ms, and shorter -> delete
B8 gap       an onset group missing a pitch held by both neighbouring groups -> insert
"""
from __future__ import annotations

import bisect
from collections import defaultdict

import numpy as np

from v4lib import Hyp, PPQ, ms

GRIDS = (PPQ // 4, PPQ // 3)


def onset_groups(obs, tol=ms(30)):
    order = sorted(range(len(obs)), key=lambda j: obs[j]["s"])
    groups, cur, start = [], [], None
    for j in order:
        if cur and obs[j]["s"] - start > tol:
            groups.append(cur); cur = []
        if not cur:
            start = obs[j]["s"]
        cur.append(j)
    if cur:
        groups.append(cur)
    return groups


class Ctx:
    """Shared lookups for detectors and evidence."""

    def __init__(self, obs):
        self.obs = obs
        self.order = sorted(range(len(obs)), key=lambda j: obs[j]["s"])
        self.starts = [obs[j]["s"] for j in self.order]
        self.groups = onset_groups(obs)

    def around(self, t0, t1):
        lo = bisect.bisect_left(self.starts, t0 - 8 * PPQ)
        hi = bisect.bisect_right(self.starts, t1)
        return [j for j in self.order[lo:hi] if self.obs[j]["e"] > t0 and self.obs[j]["s"] < t1]

    def pc_weight(self, t, pc, exclude=(), span=PPQ):
        """Share of sounding duration in [t - span, t + span] carried by pitch class pc."""
        tot = 0.0; w = 0.0
        for j in self.around(t - span, t + span):
            if j in exclude:
                continue
            o = self.obs[j]
            d = min(o["e"], t + span) - max(o["s"], t - span)
            if d <= 0:
                continue
            tot += d
            if o["p"] % 12 == pc:
                w += d
        return w / tot if tot else 0.0


def grid_residual(t):
    best = None
    for g in GRIDS:
        r = t - round(t / g) * g
        if best is None or abs(r) < abs(best[0]):
            best = (r, round(t / g) * g)
    return best


def detect_all(obs, ctx=None):
    ctx = ctx or Ctx(obs)
    H = []
    o = obs
    # B1 grid
    for j in range(len(o)):
        r, cell = grid_residual(o[j]["s"])
        if abs(r) > ms(10):
            H.append(Hyp("retime", (j,), s=cell, source="B1-grid", feats={"resid_ms": abs(r) / ms(1)}, score=abs(r) / ms(1) / 60))
    # B1 trim
    for j in range(len(o)):
        nxt = [k for k in ctx.around(o[j]["s"] + 1, o[j]["e"]) if o[k]["s"] > o[j]["s"] + ms(30) and abs(o[k]["p"] - o[j]["p"]) <= 2 and k != j]
        if nxt:
            k = min(nxt, key=lambda k: o[k]["s"])
            ov = o[j]["e"] - o[k]["s"]
            if ov > ms(20):
                H.append(Hyp("duration", (j,), e=o[k]["s"], source="B1-trim", feats={"overlap_ms": ov / ms(1)}, score=min(1.0, ov / ms(200))))
    # B2 merge
    by_p = defaultdict(list)
    for j in ctx.order:
        by_p[o[j]["p"]].append(j)
    for p, idx in by_p.items():
        for a, b in zip(idx, idx[1:]):
            gap = o[b]["s"] - o[a]["e"]
            if -ms(10) <= gap < ms(40):
                H.append(Hyp("merge", (a, b), source="B2-merge", feats={"gap_ms": gap / ms(1), "dur_b_ms": (o[b]["e"] - o[b]["s"]) / ms(1)},
                             score=1 - max(0.0, gap) / ms(40)))
    # B3 register
    for j in range(len(o)):
        nb = [k for k in ctx.around(o[j]["s"] - 2 * PPQ, o[j]["e"] + 2 * PPQ) if k != j]
        if len(nb) < 3:
            continue
        ps = np.array([o[k]["p"] for k in nb])
        near = ps[np.argsort(np.abs(ps - o[j]["p"]))[:3]]
        d = np.min(np.abs(near - o[j]["p"]))
        if d > 12:
            for sh in (12, -12):
                d2 = np.min(np.abs(ps - (o[j]["p"] + sh)))
                if d2 + 5 < d:
                    H.append(Hyp("octave", (j,), p=o[j]["p"] + sh, source="B3-register", feats={"gap_st": float(d), "gap_after": float(d2)}, score=min(1.0, (d - d2) / 24)))
    # B5 harmony
    for j in range(len(o)):
        dur = o[j]["e"] - o[j]["s"]
        w = ctx.pc_weight(o[j]["s"], o[j]["p"] % 12, exclude={j})
        if w < 0.05 and dur < ms(400):
            H.append(Hyp("delete", (j,), source="B5-harmony", feats={"pc_weight": w, "dur_ms": dur / ms(1)}, score=(0.05 - w) * 10 + (1 - min(1, dur / ms(400))) * 0.5))
    # B6 duplicate and B7 ghost
    for g in ctx.groups:
        for a in g:
            for b in g:
                if a == b:
                    continue
                if o[b]["p"] == o[a]["p"] and 0 < o[b]["s"] - o[a]["s"] <= ms(30) and o[b]["s"] < o[a]["e"]:
                    H.append(Hyp("delete", (b,), source="B6-duplicate", feats={"dt_ms": (o[b]["s"] - o[a]["s"]) / ms(1)}, score=0.9))
                iv = o[b]["p"] - o[a]["p"]
                if iv in (12, 19, 24) and (o[b]["e"] - o[b]["s"]) < (o[a]["e"] - o[a]["s"]) * 0.8 and abs(o[b]["s"] - o[a]["s"]) <= ms(30):
                    H.append(Hyp("delete", (b,), source="B7-ghost", feats={"interval": iv, "dur_ratio": (o[b]["e"] - o[b]["s"]) / max(1, o[a]["e"] - o[a]["s"])},
                                 score=0.5 + 0.5 * (1 - (o[b]["e"] - o[b]["s"]) / max(1, o[a]["e"] - o[a]["s"]))))
    # B8 gap
    G = ctx.groups
    for i in range(1, len(G) - 1):
        pa = {o[j]["p"] for j in G[i - 1]}; pb = {o[j]["p"] for j in G[i]}; pc = {o[j]["p"] for j in G[i + 1]}
        if len(pb) < min(len(pa), len(pc)):
            for p in (pa & pc) - pb:
                # only if no note of that pitch is sounding through the middle group
                t = min(o[j]["s"] for j in G[i])
                if any(o[k]["p"] == p and o[k]["s"] <= t < o[k]["e"] for k in ctx.around(t - 1, t + 1)):
                    continue
                d = int(np.median([o[j]["e"] - o[j]["s"] for j in G[i]]))
                H.append(Hyp("insert", (), s=t, e=t + d, p=p, source="B8-gap", feats={"group": len(pb)}, score=0.5))
    return dedupe(H)


def dedupe(H):
    best = {}
    for h in H:
        k = h.key()
        if k not in best or h.score > best[k].score:
            best[k] = h
    return list(best.values())
