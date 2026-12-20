"""V3 query-by-example (QBE) matchers for polyphonic MIDI.

A *piece* is a numpy structured view: arrays on (onset, offset, pitch) in quarter notes plus
an integer note id (row index). No part or channel labels are ever passed to a matcher.

A *query* is a list of row indices into the same piece (the musician's selection).

Every matcher returns a list of Match objects: the set of text note ids it proposes, the
query->text correspondence, the transformation it used and a raw score. Matchers never
return the query's own notes as an occurrence (callers filter by overlap with the query).

Methods (see v3/03-algorithm-analysis.md):
  M1 exact        time translation only, exact pitch, exact relative onsets (tol = 1 tick)
  M2 transposed   P1-style time + pitch translation, all query points present (tol = 1 tick)
  M3 tolerant     translation voting (SIA/MTP-style) with onset tolerance eps, partial match
  M4 align        dynamic-programming alignment through polyphony on interval/IOI sequence
  M5 hybrid       pair/triplet fingerprint index -> candidate (shift, transposition, scale)
                  -> tolerant bipartite verification -> null-calibrated abstention
All tolerances are in quarter notes.
"""
from __future__ import annotations

import bisect
import math
from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np
from scipy.optimize import linear_sum_assignment

TICK = 1.0 / 480.0


@dataclass
class Piece:
    onset: np.ndarray  # float64 quarters
    offset: np.ndarray
    pitch: np.ndarray  # int
    name: str = ""

    def __post_init__(self):
        order = np.lexsort((self.pitch, self.onset))
        assert np.all(order == np.arange(len(order))), "piece must be sorted by (onset, pitch)"

    def __len__(self):
        return len(self.onset)


def make_piece(notes, name=""):
    """notes: iterable of (onset, offset, pitch). Returns (Piece, perm) where perm[i] is the
    input index of sorted row i."""
    arr = sorted(((float(s), float(e), int(p), i) for i, (s, e, p) in enumerate(notes)), key=lambda r: (r[0], r[2], r[3]))
    on = np.array([r[0] for r in arr]); off = np.array([r[1] for r in arr]); pi = np.array([r[2] for r in arr], dtype=int)
    perm = [r[3] for r in arr]
    return Piece(on, off, pi, name), perm


@dataclass
class Match:
    notes: frozenset  # text note ids
    pairs: tuple  # ((query_note, text_note), ...)
    score: float  # higher is better
    shift: float = 0.0
    transpose: int = 0
    scale: float = 1.0
    method: str = ""
    extra: dict = field(default_factory=dict)


# ---------------------------------------------------------------------------- helpers

class TimeIndex:
    """Sorted-onset index with (onset, pitch) lookup within a tolerance."""

    def __init__(self, piece: Piece):
        self.p = piece
        self.on = piece.onset.tolist()
        self.by_pitch = defaultdict(list)  # pitch -> sorted onsets with ids
        for i, (t, q) in enumerate(zip(piece.onset.tolist(), piece.pitch.tolist())):
            self.by_pitch[q].append((t, i))
        self.keys = {q: [t for t, _ in v] for q, v in self.by_pitch.items()}

    def near(self, t, pitch, tol):
        """Ids with this pitch and |onset - t| <= tol, nearest first."""
        ks = self.keys.get(pitch)
        if not ks:
            return []
        lo = bisect.bisect_left(ks, t - tol - 1e-9)
        hi = bisect.bisect_right(ks, t + tol + 1e-9)
        v = self.by_pitch[pitch][lo:hi]
        return [i for _, i in sorted(v, key=lambda x: abs(x[0] - t))]


def query_points(piece: Piece, q):
    q = sorted(q, key=lambda i: (piece.onset[i], piece.pitch[i]))
    t0 = piece.onset[q[0]]
    return q, [(piece.onset[i] - t0, int(piece.pitch[i])) for i in q]


def verify(index: TimeIndex, qpts, qids, t_shift, p_shift, scale, tol, used_ok=None):
    """Tolerant one-to-one correspondence between transformed query points and text notes.
    Returns (pairs, mean_abs_onset_error). Exact pitch after transposition."""
    cand = []  # (qi, tj, cost)
    for qi, (dt, p) in enumerate(qpts):
        t = t_shift + dt * scale
        for tj in index.near(t, p + p_shift, tol):
            cand.append((qi, tj, abs(index.p.onset[tj] - t)))
    if not cand:
        return [], 0.0
    qs = sorted({c[0] for c in cand}); ts = sorted({c[1] for c in cand})
    qpos = {v: k for k, v in enumerate(qs)}; tpos = {v: k for k, v in enumerate(ts)}
    big = 1e6
    C = np.full((len(qs), len(ts)), big)
    for qi, tj, c in cand:
        C[qpos[qi], tpos[tj]] = min(C[qpos[qi], tpos[tj]], c)
    r, c = linear_sum_assignment(C)
    pairs = [(qids[qs[a]], ts[b]) for a, b in zip(r, c) if C[a, b] < big]
    err = float(np.mean([C[a, b] for a, b in zip(r, c) if C[a, b] < big])) if pairs else 0.0
    return pairs, err


def _dedupe(matches, overlap=0.5):
    """Greedy non-maximum suppression on shared text notes (keeps legitimately overlapping
    occurrences that share fewer than `overlap` of their notes)."""
    out = []
    for m in sorted(matches, key=lambda m: -m.score):
        if all(len(m.notes & o.notes) < overlap * min(len(m.notes), len(o.notes)) for o in out):
            out.append(m)
    return out


# ---------------------------------------------------------------------------- M1 / M2

def m_exact(piece: Piece, query, transpose=False, tol=TICK, index=None):
    """M1 (transpose=False) and M2 (transpose=True): all query points must be present."""
    index = index or TimeIndex(piece)
    qids, qpts = query_points(piece, query)
    dt0, p0 = qpts[0]
    out = []
    starts = range(len(piece)) if transpose else [i for i in range(len(piece)) if piece.pitch[i] == p0]
    for j in starts:
        ps = int(piece.pitch[j]) - p0
        t = float(piece.onset[j])
        pairs = []
        used = set()
        ok = True
        for qi, (dt, p) in zip(qids, qpts):
            hits = [h for h in index.near(t + dt, p + ps, tol) if h not in used]
            if not hits:
                ok = False
                break
            used.add(hits[0]); pairs.append((qi, hits[0]))
        if ok:
            out.append(Match(frozenset(used), tuple(pairs), 1.0, t, ps, 1.0, "M2" if transpose else "M1"))
    return _dedupe(out)


# ---------------------------------------------------------------------------- M3

def m_tolerant(piece: Piece, query, eps=0.125, min_frac=0.75, transpose=True, index=None, max_cands=400):
    """M3: vote on (time shift bin, transposition) over all query-text point pairs, then verify
    each well-supported translation with tolerance eps. Partial matches allowed."""
    index = index or TimeIndex(piece)
    qids, qpts = query_points(piece, query)
    m = len(qpts)
    votes = defaultdict(int)
    qp = [p for _, p in qpts]
    for qi, (dt, p) in enumerate(qpts):
        for j in range(len(piece)):
            ps = int(piece.pitch[j]) - p
            if not transpose and ps != 0:
                continue
            b = round((piece.onset[j] - dt) / eps)
            votes[(b, ps)] += 1
    need = max(2, math.ceil(min_frac * m))
    # merge adjacent time bins
    cands = []
    for (b, ps), v in votes.items():
        tot = v + votes.get((b - 1, ps), 0) // 2 + votes.get((b + 1, ps), 0) // 2
        if tot >= need:
            cands.append((tot, b, ps))
    cands.sort(reverse=True)
    out = []
    for tot, b, ps in cands[:max_cands]:
        pairs, err = verify(index, qpts, qids, b * eps, ps, 1.0, eps)
        if len(pairs) >= need:
            out.append(Match(frozenset(t for _, t in pairs), tuple(pairs), len(pairs) / m - err, b * eps, ps, 1.0, "M3"))
    return _dedupe(out)


# ---------------------------------------------------------------------------- M4

def m_align(piece: Piece, query, window=4.0, skip_q=1.5, w_int=1.0, w_ioi=2.0, max_cost=None, transpose=True, beam=4000):
    """M4: local alignment of the query's (pitch-interval, inter-onset-ratio) sequence against
    any time-ordered path through the polyphonic text. Pattern notes may be skipped at cost
    skip_q; text notes inside the window are skipped free (the path need not be a voice).
    Chords in the query are serialized by (onset, pitch); zero IOIs compare by absolute gap.
    Returns occurrences whose normalized cost is below max_cost."""
    qids, qpts = query_points(piece, query)
    m = len(qpts)
    if max_cost is None:
        max_cost = 0.5 * m
    on = piece.onset; pi = piece.pitch
    n = len(piece)
    INF = float("inf")
    # D[i][j] = best cost aligning query[0..i] with query i -> text j (path end)
    prev_cost = {}
    prev_back = {}
    q0p = qpts[0][1]
    for j in range(n):
        if transpose or pi[j] == q0p:
            prev_cost[j] = 0.0
            prev_back[j] = None
    back = [prev_back]
    costs = [prev_cost]
    for i in range(1, m):
        cur = {}
        cb = {}
        dq_t = qpts[i][0] - qpts[i - 1][0]
        dq_p = qpts[i][1] - qpts[i - 1][1]
        # from i-1 (direct), or from i-2 (skip one query note)
        for src_i, src, pen in ((i - 1, costs[i - 1], 0.0), (i - 2, costs[i - 2] if i >= 2 else None, skip_q)):
            if src is None:
                continue
            if src_i != i - 1:
                dq_t2 = qpts[i][0] - qpts[src_i][0]; dq_p2 = qpts[i][1] - qpts[src_i][1]
            else:
                dq_t2, dq_p2 = dq_t, dq_p
            for j, cj in src.items():
                if cj + pen > max_cost:
                    continue
                lo = j + 1
                hi = int(np.searchsorted(on, on[j] + max(window, 2.5 * dq_t2) + 1e-9, side="right"))
                tj = on[j]; pj = int(pi[j])
                for k in range(lo, hi):
                    dt = on[k] - tj
                    if dq_t2 <= 1e-9:
                        if dt > 0.125:
                            break
                        ct = w_ioi * dt * 4
                    else:
                        if dt <= 1e-9:
                            continue
                        ct = w_ioi * abs(math.log2(dt / dq_t2))
                    cp = w_int * abs((int(pi[k]) - pj) - dq_p2)
                    c = cj + pen + ct + min(cp, 6.0)
                    if c < cur.get(k, INF):
                        cur[k] = c
                        cb[k] = (src_i, j)
        if len(cur) > beam:
            keep = sorted(cur, key=cur.get)[:beam]
            cur = {k: cur[k] for k in keep}
            cb = {k: cb[k] for k in keep}
        costs.append(cur)
        back.append(cb)
    out = []
    final = dict(costs[m - 1])
    # also allow skipping the last query note
    if m >= 2:
        for j, c in costs[m - 2].items():
            if c + skip_q < final.get(j, INF):
                final[j] = c + skip_q
    for j, c in final.items():
        if c > max_cost:
            continue
        # backtrack
        i = m - 1 if j in costs[m - 1] and costs[m - 1][j] <= c + 1e-12 else m - 2
        pairs = []
        k = j
        while k is not None and i >= 0:
            pairs.append((qids[i], k))
            b = back[i].get(k) if i > 0 else None
            if b is None:
                break
            i, k = b
        pairs.reverse()
        if len(pairs) < max(2, m // 2):
            continue
        out.append(Match(frozenset(t for _, t in pairs), tuple(pairs), -c / m, float(on[pairs[0][1]]), 0, 1.0, "M4", {"cost": c}))
    return _dedupe(out)


# ---------------------------------------------------------------------------- M5

class FingerprintIndex:
    """Pairs (dp, dt-bin) and triplets (dp1, dp2, ioi-ratio-bin) from each note to the next
    few notes within a time window (Arzt, Böck & Widmer 2012-style symbolic fingerprints)."""

    def __init__(self, piece: Piece, fan=6, window=2.0, eps=0.125, ratio_bins=16):
        self.p = piece
        self.eps = eps
        self.fan = fan
        self.window = window
        self.ratio_bins = ratio_bins
        self.pairs = defaultdict(list)
        self.trip = defaultdict(list)
        on = piece.onset; pi = piece.pitch
        n = len(piece)
        nexts = []
        for i in range(n):
            hi = int(np.searchsorted(on, on[i] + window + 1e-9, side="right"))
            nx = [k for k in range(i + 1, hi) if on[k] > on[i] + 1e-9][:fan]
            nexts.append(nx)
            for k in nx:
                self.pairs[(int(pi[k] - pi[i]), round((on[k] - on[i]) / eps))].append(i)
        for i in range(n):
            for a in nexts[i]:
                for b in nexts[a][:3]:
                    r = (on[b] - on[a]) / (on[a] - on[i])
                    self.trip[(int(pi[a] - pi[i]), int(pi[b] - pi[a]), self._rbin(r))].append((i, a))
        self.nexts = nexts

    def _rbin(self, r):
        return round(math.log2(max(r, 1e-6)) * 4)

    def size(self):
        return sum(len(v) for v in self.pairs.values()) + sum(len(v) for v in self.trip.values())


def m_hybrid(piece: Piece, query, eps=0.125, min_frac=0.7, transpose=True, scale_invariant=False,
             fp: FingerprintIndex | None = None, index: TimeIndex | None = None, top=60,
             null_trials=0, rng=None):
    """M5: fingerprint candidate retrieval + tolerant verification.

    Candidate generation: every query note pair (i, k) with k among the next `fan` onsets
    looks up text pairs with the same (pitch interval, onset gap). A hit votes for the
    translation (text onset - query onset, text pitch - query pitch). With scale_invariant,
    query triplets look up text triplets with the same intervals and IOI ratio and vote for
    (shift, transposition, scale) estimated from the first gap.
    Verification: one-to-one tolerant correspondence (Hungarian) at the voted transform.
    Score = matched fraction - mean onset error (quarters)."""
    fp = fp or FingerprintIndex(piece, eps=eps)
    index = index or TimeIndex(piece)
    qids, qpts = query_points(piece, query)
    m = len(qpts)
    on = piece.onset; pi = piece.pitch
    votes = defaultdict(int)
    # query pairs
    qon = [t for t, _ in qpts]; qpi = [p for _, p in qpts]
    for a in range(m):
        nx = [b for b in range(a + 1, m) if qon[b] > qon[a] + 1e-9 and qon[b] - qon[a] <= fp.window][: fp.fan]
        for b in nx:
            key = (qpi[b] - qpi[a], round((qon[b] - qon[a]) / eps))
            for i in fp.pairs.get(key, ()):
                ps = int(pi[i]) - qpi[a]
                if not transpose and ps != 0:
                    continue
                votes[(round((on[i] - qon[a]) / eps), ps, 1.0)] += 1
        if scale_invariant:
            for b in nx:
                for c in [c for c in range(b + 1, m) if qon[c] > qon[b] + 1e-9][:3]:
                    r = (qon[c] - qon[b]) / (qon[b] - qon[a])
                    key = (qpi[b] - qpi[a], qpi[c] - qpi[b], fp._rbin(r))
                    for i, i2 in fp.trip.get(key, ()):
                        s = (on[i2] - on[i]) / (qon[b] - qon[a])
                        s = 2 ** (round(math.log2(s) * 4) / 4)
                        if abs(math.log2(s)) < 0.1:
                            s = 1.0
                        ps = int(pi[i]) - qpi[a]
                        if not transpose and ps != 0:
                            continue
                        votes[(round((on[i] - qon[a] * s) / eps), ps, s)] += 1
    need = max(2, math.ceil(min_frac * m))
    cands = sorted(votes.items(), key=lambda kv: -kv[1])[: top * 4]
    out = []
    seen = set()
    for (b, ps, s), v in cands:
        if v < max(1, need // 3):
            break
        if (b, ps, s) in seen:
            continue
        seen.add((b, ps, s))
        pairs, err = verify(index, qpts, qids, b * eps, ps, s, eps * max(1.0, s))
        if len(pairs) >= need:
            out.append(Match(frozenset(t for _, t in pairs), tuple(pairs), len(pairs) / m - err, b * eps, ps, s, "M5", {"votes": v}))
        if len(out) >= top:
            break
    return _dedupe(out)


# ---------------------------------------------------------------------------- null calibration

def shuffled_piece(piece: Piece, rng: np.random.Generator):
    """Destroy recurrence but keep density, register and onset grid: permute pitches among
    notes within each 4-quarter window (a local pitch shuffle)."""
    pi = piece.pitch.copy()
    w = np.floor(piece.onset / 4.0)
    for b in np.unique(w):
        idx = np.where(w == b)[0]
        pi[idx] = pi[rng.permutation(idx)]
    notes = list(zip(piece.onset.tolist(), piece.offset.tolist(), pi.tolist()))
    return make_piece(notes, piece.name + ":null")[0]


def m_hybrid_calibrated(piece: Piece, query, n_null=3, seed=0, **kw):
    """M5c: M5 plus per-query, per-piece null calibration. The same query is run against
    `n_null` locally pitch-shuffled copies of the piece; any real match that does not beat the
    best null score is withheld (abstention). Each match carries `null_max` and `null_hits`
    (mean number of null matches at or above its score) so the UI can say 'this would match
    by chance about k times in this piece' instead of a percentage."""
    rng = np.random.default_rng(seed)
    real = m_hybrid(piece, query, **kw)
    qids, qpts = query_points(piece, query)
    null_scores = []
    for _ in range(n_null):
        nul = shuffled_piece(piece, rng)
        # the query keeps its own notes: plant it unchanged so only chance matches elsewhere count
        notes = list(zip(nul.onset.tolist(), nul.offset.tolist(), nul.pitch.tolist()))
        qset = set(qids)
        base = [n for i, n in enumerate(zip(piece.onset.tolist(), piece.offset.tolist(), piece.pitch.tolist())) if i in qset]
        # remove null notes inside the query span to avoid trivially re-finding the query
        t0, t1 = piece.onset[qids[0]], piece.offset[qids].max()
        notes = [n for n in notes if not (t0 - 1e-9 <= n[0] <= t1)] + base
        P2, perm = make_piece(notes)
        inv = {o: i for i, o in enumerate(perm)}
        start = len(notes) - len(base)
        q2 = [inv[start + k] for k in range(len(base))]
        kw2 = {k: v for k, v in kw.items() if k not in ("fp", "index")}
        ms = [m for m in m_hybrid(P2, q2, **kw2) if len(m.notes & set(q2)) < 0.5 * len(m.notes)]
        null_scores.append([m.score for m in ms])
    flat = [s for ss in null_scores for s in ss]
    nmax = max(flat) if flat else -1.0
    out = []
    for m in real:
        m.extra["null_max"] = nmax
        m.extra["null_hits"] = sum(1 for s in flat if s >= m.score - 1e-9) / n_null
        if m.score > nmax + 1e-9:
            m.method = "M5c"
            out.append(m)
    return out
