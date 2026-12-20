"""V4 correspondence-guided repair hypotheses, built on V3's calibrated matcher (imported
unchanged from v3/experiments/qbe/qbe.py).

1. Figures: for every window of W quarters, three queries (all notes, lower half, upper half by
   pitch) of >= 5 observed notes. V3's M5 finds occurrences; V3's M5c null calibration gives each
   group a chance level. Groups with >= 2 other occurrences beating chance are kept.
2. Template: the query's notes are slots. Unmatched notes that recur at the same relative position
   in at least half of the occurrences become extra slots (the query itself lacked them).
3. Differences: for each occurrence and each template slot it lacks, an octave, split or insert
   hypothesis; for each matched note, retime/duration hypotheses if it deviates from the slot's
   consensus; for unmatched notes unique to one occurrence, merge or delete hypotheses.

Two separate confidences are recorded on every hypothesis:
  related  = how unlikely the occurrence is to be a chance match (from V3 calibration)
  support  = share of the other occurrences that agree with the template at this slot
A confident match alone is never turned into a correction score (see run_v4 scoring variants).

Mode "confirmed": the musician has corrected one occurrence; its notes become the template with
no consensus (support = 1 for every slot, n = 1).
"""
from __future__ import annotations

import math
import os
import sys
from collections import defaultdict

import numpy as np

from v4lib import Hyp, PPQ, ms

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "v3", "experiments", "qbe"))
import qbe  # noqa: E402  (V3 prototype, unchanged)

EPS_Q = 0.125


def to_piece(obs):
    notes = [(o["s"] / PPQ, o["e"] / PPQ, int(o["p"])) for o in obs]
    P, perm = qbe.make_piece(notes)
    return P, perm  # perm[row] = obs index


def windows(obs, W=4.0):
    if not obs:
        return []
    end = max(o["s"] for o in obs) / PPQ
    out = []
    t = 0.0
    while t < end:
        idx = [j for j, o in enumerate(obs) if t * PPQ <= o["s"] < (t + W) * PPQ]
        if len(idx) >= 5:
            med = np.median([obs[j]["p"] for j in idx])
            out.append(("all", t, idx))
            lo = [j for j in idx if obs[j]["p"] < med]; hi = [j for j in idx if obs[j]["p"] >= med]
            if len(lo) >= 5:
                out.append(("low", t, lo))
            if len(hi) >= 5:
                out.append(("high", t, hi))
        t += W
    return out


def find_groups(obs, W=4.0, n_null=3, seed=0, min_other=2, confirmed=None):
    """Returns list of groups: dict(query=obs ids, occ=[dict(notes, pairs(qobs->obs), shift_q, transpose, related)])"""
    P, perm = to_piece(obs)
    inv = {o: i for i, o in enumerate(perm)}
    ti = qbe.TimeIndex(P)
    fp = qbe.FingerprintIndex(P, eps=EPS_Q)
    groups = []
    seen = set()
    wins = windows(obs, W) if confirmed is None else [("confirmed", None, confirmed)]
    for band, t, idx in wins:
        q = sorted(inv[j] for j in idx)
        real = qbe.m_hybrid(P, q, eps=EPS_Q, min_frac=0.6, fp=fp, index=ti)
        real = [m for m in real if len(m.notes & set(q)) < 0.5 * len(m.notes)]
        if len(real) < min_other:
            continue
        cal = qbe.m_hybrid_calibrated(P, q, eps=EPS_Q, min_frac=0.6, n_null=n_null, seed=seed)
        cal = [m for m in cal if len(m.notes & set(q)) < 0.5 * len(m.notes)]
        nmax = cal[0].extra["null_max"] if cal else None
        occ = []
        for m in real:
            null_hits = None
            for c in cal:
                if c.notes == m.notes:
                    null_hits = c.extra["null_hits"]
            related = 1.0 if null_hits is not None and null_hits == 0 else (0.5 if null_hits is not None else 0.0)
            occ.append({"notes": [perm[i] for i in m.notes], "pairs": [(perm[a], perm[b]) for a, b in m.pairs],
                        "shift_q": m.shift, "transpose": m.transpose, "score": m.score, "related": related,
                        "null_hits": null_hits})
        key = frozenset(frozenset(o["notes"]) for o in occ)
        if key in seen:
            continue
        seen.add(key)
        groups.append({"band": band, "t": t, "query": [perm[i] for i in q], "occ": occ})
    return groups


def hypotheses(obs, groups, mode="consensus", min_related=0.5, variant_guard=True, delete_guard=True):
    """Turn groups into hypotheses. mode: consensus | confirmed."""
    H = []
    o = obs
    order = sorted(range(len(o)), key=lambda j: o[j]["s"])
    starts = [o[j]["s"] for j in order]
    import bisect

    def near_fn(t, win=ms(400)):
        lo = bisect.bisect_left(starts, t - 16 * PPQ)
        hi = bisect.bisect_right(starts, t + win)
        return [j for j in order[lo:hi] if o[j]["e"] + win >= t]

    def span_notes(t0, t1):
        lo = bisect.bisect_left(starts, t0); hi = bisect.bisect_right(starts, t1)
        return order[lo:hi]

    for gi, g in enumerate(groups):
        q = g["query"]
        q0 = min(o[j]["s"] for j in q)
        occ = [x for x in g["occ"] if x["related"] >= min_related]
        if len(occ) < (1 if mode == "confirmed" else 2):
            continue
        # slot positions relative to query start (ticks, pitch)
        slots = {j: (o[j]["s"] - q0, o[j]["p"], o[j]["e"] - o[j]["s"]) for j in q}
        maps = []  # per occurrence: slot -> text note
        for x in occ:
            m = {a: b for a, b in x["pairs"] if a in slots}
            maps.append(m)
            # occurrence start from its matched notes (the vote's shift is quantised to 1/8 quarter)
            x["base"] = float(np.median([o[b]["s"] - slots[a][0] for a, b in m.items()])) if m else x["shift_q"] * PPQ
        N = len(occ)
        # consensus durations per slot across the occurrences that have it
        rel_du = defaultdict(list)
        for x, m in zip(occ, maps):
            for sj, tj in m.items():
                rel_du[sj].append(o[tj]["e"] - o[tj]["s"])
        # extras recurring at the same relative position -> slots the query lacks
        extra_clusters = defaultdict(list)
        qp = [slots[j][1] for j in q]
        lo_p, hi_p = min(qp) - 2, max(qp) + 2
        span = max(o[j]["e"] for j in q) - q0
        for k, (x, m) in enumerate(zip(occ, maps)):
            base = x["base"]
            used = set(m.values())
            for j in span_notes(base - ms(30), base + span):
                if j in used:
                    continue
                rt = o[j]["s"] - base
                rp = o[j]["p"] - x["transpose"]
                if -ms(30) <= rt <= span and lo_p <= rp <= hi_p:
                    extra_clusters[(round(rt / ms(40)), rp)].append((k, j))
        for (rb, rp), members in extra_clusters.items():
            ks = {k for k, _ in members}
            if mode == "consensus" and len(ks) >= max(2, math.ceil(0.5 * N)):
                # the query itself lacks this slot: propose an insert in the query occurrence
                t = q0 + rb * ms(40)
                if not any(o[j]["p"] == rp and abs(o[j]["s"] - t) <= ms(60) for j in q):
                    du = int(np.median([o[j]["e"] - o[j]["s"] for _, j in members]))
                    H.append(Hyp("insert", (), s=t, e=t + du, p=int(rp), source=f"P-{mode}",
                                 feats={"support": len(ks) / N, "n": N, "related": 1.0, "group": gi, "query_slot": 1}))
        # per occurrence differences
        for x, m in zip(occ, maps):
            base = x["base"]
            tr = x["transpose"]
            for sj, (rt, p, du) in slots.items():
                have = [k for k, mm in enumerate(maps) if sj in mm]
                # share of the other occurrences (plus the query) that have this slot
                support = 1.0 if mode == "confirmed" else (len(have) - (1 if sj in m else 0) + 1) / N
                exp_t = base + rt
                exp_p = p + tr
                feats = {"support": support, "n": N, "related": x["related"], "match": x["score"], "group": gi}
                if sj not in m:
                    near = near_fn(exp_t)
                    octv = [j for j in near if o[j]["p"] in (exp_p + 12, exp_p - 12) and abs(o[j]["s"] - exp_t) <= ms(60)]
                    cover = [j for j in near if o[j]["p"] == exp_p and o[j]["s"] < exp_t - ms(40) and o[j]["e"] > exp_t + ms(20)]
                    if octv:
                        H.append(Hyp("octave", (octv[0],), p=int(exp_p), source=f"P-{mode}", feats=feats))
                    elif cover:
                        H.append(Hyp("split", (cover[0],), s=exp_t, source=f"P-{mode}", feats=feats))
                    elif any(0 < abs(o[j]["p"] - exp_p) <= 2 and abs(o[j]["s"] - exp_t) <= ms(60) for j in near) and variant_guard:
                        pass  # a note a step away sits in the slot: a pitch variant (e.g. another chord quality), not a gap
                    elif not any(o[j]["p"] == exp_p and abs(o[j]["s"] - exp_t) <= ms(60) for j in near):
                        H.append(Hyp("insert", (), s=exp_t, e=exp_t + du, p=int(exp_p), source=f"P-{mode}", feats=feats))
                else:
                    tj = m[sj]
                    # onset: compare to the slot's position under this occurrence's shift
                    dev = o[tj]["s"] - exp_t
                    if abs(dev) > ms(50):
                        H.append(Hyp("retime", (tj,), s=exp_t, source=f"P-{mode}", feats=dict(feats, dev_ms=abs(dev) / ms(1))))
                    ref_du = du if mode == "confirmed" else float(np.median(rel_du[sj] + [du]))
                    d = o[tj]["e"] - o[tj]["s"]
                    if max(d, ref_du) / max(1, min(d, ref_du)) > 1.6 and abs(d - ref_du) > ms(80):
                        H.append(Hyp("duration", (tj,), e=o[tj]["s"] + ref_du, source=f"P-{mode}", feats=dict(feats, ratio=max(d, ref_du) / max(1, min(d, ref_du)))))
            # unmatched notes unique to this occurrence, inside the figure's register band
            used = set(m.values())
            for j in span_notes(base, base + span):
                if j in used:
                    continue
                rt = o[j]["s"] - base
                rp = o[j]["p"] - tr
                if not (0 <= rt <= span and lo_p <= rp <= hi_p):
                    continue
                c = extra_clusters.get((round(rt / ms(40)), rp), [])
                if len({k for k, _ in c}) > 1:
                    continue
                same = [tj for tj in used if o[tj]["p"] == o[j]["p"] and o[tj]["s"] < o[j]["s"] <= o[tj]["e"] + ms(40)]
                f2 = {"support": 1.0 - 1.0 / max(1, N), "n": N, "related": x["related"], "match": x["score"], "group": gi}
                if same:
                    H.append(Hyp("merge", (same[0], j), source=f"P-{mode}", feats=f2))
                    continue
                # an unmatched note inside the figure is usually another part's note; propose deletion
                # only when the note has a transcription-like signature (a concurrent matched note at
                # an overtone interval or the same pitch, or a very short duration)
                conc = [tj for tj in used if abs(o[tj]["s"] - o[j]["s"]) <= ms(40)]
                overtone = any(o[j]["p"] - o[tj]["p"] in (0, 12, 19, 24) for tj in conc)
                short = o[j]["e"] - o[j]["s"] < ms(80)
                if overtone or short or not delete_guard:
                    H.append(Hyp("delete", (j,), source=f"P-{mode}", feats=dict(f2, overtone=float(overtone), short=float(short))))
    best = {}
    for h in H:
        k = h.key()
        if k not in best or h.feats.get("support", 0) > best[k].feats.get("support", 0):
            best[k] = h
    return list(best.values())

