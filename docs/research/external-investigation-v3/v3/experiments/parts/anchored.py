"""Musician-anchored part completion on collapsed polyphony (Investigations E and F).

Anchors are notes the musician has confirmed as belonging to a destination part. The engine
completes the remaining notes. Everything here sees only (onset, end, pitch) and the anchors.

Solvers
  register     per-onset Hungarian assignment of notes to parts by distance to each part's
               anchor register (no continuity)
  cover+label  unconstrained min-cost path cover, then chains labelled from anchors
  anchored     min-cost path cover in which edges between differently anchored notes are
               forbidden and edges inside a confirmed fragment are forced; then labelled
  lab:<cfg>    the repository's separators (via V1 lab output), then labelled
Labelling: cut any chain holding anchors of two parts at its costliest link between them;
anchored chains take their anchor's part; unanchored chains go, longest first, to the part
with the fewest time overlaps and the closest register.
"""
from __future__ import annotations

import bisect
from collections import defaultdict

import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import min_weight_full_bipartite_matching

PPQ = 480
C = 1e4


def cover(notes, alpha=2.0, lam=16.0, horizon=4, max_gap_q=8.0, anchors=None, fragments=None):
    """notes: list of (s, e, p) ticks, sorted. anchors: {i: part}. fragments: set of (i, j)
    confirmed consecutive pairs. Returns successor dict and edge costs."""
    n = len(notes)
    anchors = anchors or {}
    fragments = fragments or set()
    starts = sorted(set(s for s, _, _ in notes))
    by_start = defaultdict(list)
    for i, (s, _, _) in enumerate(notes):
        by_start[s].append(i)
    rows, cols, vals = [], [], []
    cost_of = {}
    forced_targets = defaultdict(list)
    for i, j in fragments:
        forced_targets[i].append(j)
    for i, (s, e, p) in enumerate(notes):
        k = bisect.bisect_left(starts, e)
        cand = []
        for g in starts[k:k + horizon]:
            gap = (g - e) / PPQ
            if gap > max_gap_q:
                break
            cand.extend(by_start[g])
        for j in forced_targets.get(i, []):
            if j not in cand and notes[j][0] >= e:
                cand.append(j)
        for j in cand:
            ai, aj = anchors.get(i), anchors.get(j)
            if ai is not None and aj is not None and ai != aj:
                continue
            gap = (notes[j][0] - e) / PPQ
            c = abs(notes[j][2] - p) + alpha * gap - lam
            cost_of[(i, j)] = c
            if (i, j) in fragments:
                c = -1000.0
            rows.append(i); cols.append(j); vals.append(C + c)
        rows.append(i); cols.append(n + i); vals.append(C)
    m = csr_matrix((vals, (rows, cols)), shape=(n, 2 * n))
    _, col = min_weight_full_bipartite_matching(m)
    succ = {i: int(c) for i, c in enumerate(col) if c < n}
    return succ, cost_of


def chains_from_succ(n, succ):
    pred = {j: i for i, j in succ.items()}
    out = []
    for i in range(n):
        if i in pred:
            continue
        ch = [i]
        while ch[-1] in succ:
            ch.append(succ[ch[-1]])
        out.append(ch)
    return out


def chains_from_labels(notes, labels):
    by = defaultdict(list)
    for i, l in enumerate(labels):
        by[l].append(i)
    return [sorted(v, key=lambda i: (notes[i][0], notes[i][2])) for v in by.values()]


def repair(chains, anchors, notes, cost_of=None):
    """Cut chains holding anchors of different parts at the costliest link between them."""
    out = []
    stack = list(chains)
    while stack:
        ch = stack.pop()
        lab = [(k, anchors[i]) for k, i in enumerate(ch) if i in anchors]
        cut = None
        for (k1, a1), (k2, a2) in zip(lab, lab[1:]):
            if a1 != a2:
                best, bk = -1e18, None
                for k in range(k1, k2):
                    i, j = ch[k], ch[k + 1]
                    c = cost_of.get((i, j)) if cost_of else None
                    if c is None:
                        c = abs(notes[j][2] - notes[i][2]) + 2.0 * max(0, notes[j][0] - notes[i][1]) / PPQ
                    if c > best:
                        best, bk = c, k
                cut = bk
                break
        if cut is None:
            out.append(ch)
        else:
            stack.append(ch[:cut + 1]); stack.append(ch[cut + 1:])
    return out


def label_chains(chains, anchors, notes, K):
    """Assign every chain to a part. Returns labels list."""
    n = len(notes)
    labels = [None] * n
    part_notes = defaultdict(list)
    pending = []
    for ch in chains:
        a = {anchors[i] for i in ch if i in anchors}
        if a:
            k = a.pop()
            for i in ch:
                labels[i] = k
            part_notes[k].extend(ch)
        else:
            pending.append(ch)
    # parts with no notes at all (no anchors) cannot be chosen except by register order
    intervals = {k: sorted((notes[i][0], notes[i][1]) for i in part_notes[k]) for k in range(K)}

    def overlaps(k, ch):
        iv = intervals[k]
        starts = [a for a, _ in iv]
        cnt = 0
        for i in ch:
            s, e, _ = notes[i]
            lo = bisect.bisect_left(starts, s - 64 * PPQ)
            for a, b in iv[lo:bisect.bisect_left(starts, e)]:
                if a < e and b > s:
                    cnt += 1
                    break
        return cnt
    pending.sort(key=lambda ch: -len(ch))
    # per-part sorted (start, end, pitch) for local continuity lookups
    seq = {k: sorted((notes[i][0], notes[i][1], notes[i][2]) for i in part_notes[k]) for k in range(K)}

    def local_cost(k, ch):
        sq = seq[k]
        if not sq:
            return None
        st = [a for a, _, _ in sq]
        s0, e0, p0 = notes[ch[0]]
        s1, e1, p1 = notes[ch[-1]]
        lo = bisect.bisect_left(st, s0)
        hi = bisect.bisect_left(st, e1)
        c = 0.0
        # predecessor in part k (latest note starting before the chain)
        if lo > 0:
            a, b, p = sq[lo - 1]
            c += abs(p0 - p) + 2.0 * max(0.0, (s0 - b) / PPQ) * 0.25
            if b > s0:
                c += 30.0
        else:
            c += 6.0
        if hi < len(sq):
            a, b, p = sq[hi]
            c += abs(p - p1) + 2.0 * max(0.0, (a - e1) / PPQ) * 0.25
        else:
            c += 6.0
        # notes of part k sounding inside the chain's span are overlaps
        ov = 0
        for a, b, p in sq[max(0, lo - 1):hi]:
            if any(a < notes[i][1] and b > notes[i][0] for i in ch):
                ov += 1
        return c + 30.0 * ov

    for ch in pending:
        best, bk = None, 0
        for k in range(K):
            c = local_cost(k, ch)
            if c is None:
                continue
            if best is None or c < best:
                best, bk = c, k
        for i in ch:
            labels[i] = bk
            bisect.insort(seq[bk], (notes[i][0], notes[i][1], notes[i][2]))
    return labels


def solve(method, notes, anchors, fragments, K, lab_labels=None):
    if method == "register":
        return register_assign(notes, anchors, K)
    if method == "sweep":
        return anchored_sweep(notes, anchors, K)
    if method == "cover+label":
        succ, cost_of = cover(notes)
        chains = chains_from_succ(len(notes), succ)
    elif method == "anchored":
        succ, cost_of = cover(notes, anchors=anchors, fragments=fragments)
        chains = chains_from_succ(len(notes), succ)
    elif method.startswith("lab:"):
        chains = chains_from_labels(notes, lab_labels)
        cost_of = None
    else:
        raise ValueError(method)
    chains = repair(chains, anchors, notes, cost_of)
    return label_chains(chains, anchors, notes, K)


def register_assign(notes, anchors, K):
    mus = {}
    for k in range(K):
        ps = [notes[i][2] for i, a in anchors.items() if a == k]
        mus[k] = np.mean(ps) if ps else 60.0
    labels = [None] * len(notes)
    groups = defaultdict(list)
    for i, (s, e, p) in enumerate(notes):
        groups[s].append(i)
    for s, idx in groups.items():
        cost = np.array([[abs(notes[i][2] - mus[k]) for k in range(K)] for i in idx])
        if len(idx) <= K:
            r, c = linear_sum_assignment(cost)
            for a, b in zip(r, c):
                labels[idx[a]] = b
        else:
            for a, i in enumerate(idx):
                labels[i] = int(np.argmin(cost[a]))
    for i, a in anchors.items():
        labels[i] = a
    return labels


def _pass(notes, groups, order, anchors, K, mus, forward=True, w_reg=0.15):
    """One directional sweep. Returns labels."""
    labels = [None] * len(notes)
    last = {k: (None, mus[k]) for k in range(K)}  # (boundary time, pitch) of the adjacent note
    for s in order:
        idx = groups[s]
        fixed = {i: anchors[i] for i in idx if i in anchors}
        taken = set(fixed.values())
        free = [i for i in idx if i not in fixed]
        for i, k in fixed.items():
            labels[i] = k
        if free:
            parts = [k for k in range(K) if k not in taken] or list(range(K))
            cost = []
            for i in free:
                st, en, p = notes[i]
                row = []
                for k in parts:
                    b, lp = last[k]
                    busy = 0.0
                    if b is not None:
                        busy = 40.0 if (forward and b > st) or ((not forward) and b < en) else 0.0
                    row.append(abs(p - lp) + busy + w_reg * abs(p - mus[k]))
                cost.append(row)
            cost = np.array(cost)
            if len(free) <= len(parts):
                r, c = linear_sum_assignment(cost)
                for a, b in zip(r, c):
                    labels[free[a]] = parts[b]
            else:
                for a, i in enumerate(free):
                    labels[i] = parts[int(np.argmin(cost[a]))]
        for i in idx:
            st, en, p = notes[i]
            last[labels[i]] = (en if forward else st, p)
    return labels


def anchored_sweep(notes, anchors, K):
    """Bidirectional anchored sweep: a forward pass and a backward pass, each re-synchronised
    by every anchor; each note takes the label of the pass whose nearest anchor (in that
    pass's direction) is closer in time."""
    mus = {}
    for k in range(K):
        ps = [notes[i][2] for i, a in anchors.items() if a == k]
        mus[k] = float(np.mean(ps)) if ps else 60.0
    groups = defaultdict(list)
    for i, (s, e, p) in enumerate(notes):
        groups[s].append(i)
    times = sorted(groups)
    fw = _pass(notes, groups, times, anchors, K, mus, True)
    bw = _pass(notes, groups, list(reversed(times)), anchors, K, mus, False)
    at = sorted(notes[i][0] for i in anchors)
    out = []
    for i, (s, e, p) in enumerate(notes):
        if i in anchors:
            out.append(anchors[i]); continue
        k = bisect.bisect_right(at, s)
        dprev = s - at[k - 1] if k > 0 else float("inf")
        dnext = at[k] - s if k < len(at) else float("inf")
        out.append(fw[i] if dprev <= dnext else bw[i])
    return out
