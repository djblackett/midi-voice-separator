"""Experiment B: degradation curves of the repository's separators and two comparators under
transcription-like perturbations, scored against the original ground-truth notes.

Run: python3 -I run_b.py PIECES LAB OUTDIR [workers]
Writes OUTDIR/rows.jsonl (one line per piece x condition x system) and OUTDIR/conditions.json.
"""
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict
from multiprocessing import Pool

import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import min_weight_full_bipartite_matching

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "expA_real_corpus"))
import perturb  # noqa: E402
from run import run_lab, split_of  # noqa: E402

VEL = 88
MAIN = ["Greedy/Balanced", "Global/Balanced", "Contig/Balanced", "Contig/StrictChannel"]


def select(pieces):
    test = [p for p in pieces if not p["excluded"] and split_of(p["id"]) == "test"]
    key = lambda p: hashlib.sha256(p["id"].encode()).hexdigest()
    chor = sorted([p for p in test if p["corpus"] == "bach-chorales"], key=key)[:60]
    rest = [p for p in test if p["corpus"] != "bach-chorales"]
    return chor + rest


def conditions():
    cs = [("clean", 0, {}, 0)]
    for kind, levels in perturb.LEVELS.items():
        for lv in levels:
            cs.append((kind, lv, {kind: lv}, 0))
    for name, settings in perturb.COMBOS.items():
        for rep in (0, 1):
            cs.append((f"combo-{name}", rep, settings, rep))
    return cs


def render(obs):
    """Integer ticks, one channel; one sounding note per pitch (sequencer rule)."""
    out = []
    for n in obs:
        s, e = int(round(n["s"])), int(round(n["e"]))
        if e <= s:
            e = s + 1
        out.append([s, e, int(n["p"]), 0, VEL, n["ref"], n["frag"]])
    by_pitch = defaultdict(list)
    for i, o in enumerate(out):
        by_pitch[o[2]].append(i)
    drop = set()
    for idx in by_pitch.values():
        idx.sort(key=lambda i: (out[i][0], out[i][1]))
        for a, b in zip(idx, idx[1:]):
            if out[b][0] < out[a][1]:
                if out[b][0] == out[a][0]:
                    m = min(out[a][1], out[b][1])
                    out[a][1] = out[b][1] = m
                else:
                    out[a][1] = out[b][0]
    return [o for i, o in enumerate(out) if i not in drop]


def tail_trim(notes, window=144, semis=5):
    """Hypothesis test of 'soft temporal compatibility' applied as preprocessing for the
    repository's hard-monophony separators: if a later note within +-semis starts during the
    last `window` ticks (150 ms) of a note, end the earlier note at that onset. Only the copy
    given to the separator is changed; scoring uses the untouched correspondence."""
    order = sorted(range(len(notes)), key=lambda i: notes[i][0])
    starts = [notes[i][0] for i in order]
    import bisect
    out = [list(n) for n in notes]
    for i, n in enumerate(notes):
        s, e, p = n[0], n[1], n[2]
        k = bisect.bisect_right(starts, max(s, e - window))
        best = None
        while k < len(order) and starts[k] < e:
            j = order[k]
            if j != i and notes[j][0] > s and abs(notes[j][2] - p) <= semis:
                best = notes[j][0] if best is None else min(best, notes[j][0])
            k += 1
        if best is not None and best > s:
            out[i][1] = best
    return out


def path_cover(notes, alpha=16.0, lam=32.0, soft=False, horizon=4, max_gap_q=8.0):
    """Exact min-cost path cover. soft=True allows j to start before i ends when the overlap is
    at most half of i's duration and j ends after i (McLeod & Steedman's overlap rule)."""
    import bisect
    n = len(notes)
    starts = sorted(set(x[0] for x in notes))
    by_start = defaultdict(list)
    for i, x in enumerate(notes):
        by_start[x[0]].append(i)
    rows, cols, vals = [], [], []
    C = 1e4
    for i, (s, e, p) in enumerate((x[0], x[1], x[2]) for x in notes):
        lo = s + (e - s) // 2 + 1 if soft else e
        k = bisect.bisect_left(starts, lo)
        for g in starts[k:k + horizon]:
            if g <= s:
                continue
            gap = max(0, g - e) / 480.0
            if gap > max_gap_q:
                break
            for j in by_start[g]:
                if soft and notes[j][1] <= e:
                    continue
                cost = abs(notes[j][2] - p) + alpha * gap - lam + (0.5 if g < e else 0.0)
                rows.append(i); cols.append(j); vals.append(C + cost)
        rows.append(i); cols.append(n + i); vals.append(C)
    m = csr_matrix((vals, (rows, cols)), shape=(n, 2 * n))
    _, col = min_weight_full_bipartite_matching(m)
    succ = {i: int(c) for i, c in enumerate(col) if c < n}
    pred = {j: i for i, j in succ.items()}
    label, nxt = {}, 0
    for i in sorted(range(n), key=lambda i: (notes[i][0], notes[i][2])):
        if i in pred:
            continue
        cur = i
        while True:
            label[cur] = nxt
            if cur not in succ:
                break
            cur = succ[cur]
        nxt += 1
    return [label[i] for i in range(n)]


def lab_map(notes, events, vids):
    where = defaultdict(list)
    for i, o in enumerate(notes):
        where[tuple(o[:5])].append(i)
    if Counter(map(tuple, events)) != Counter({k: len(v) for k, v in where.items()}):
        return None
    labels = [None] * len(notes)
    for ev, vid in zip(events, vids):
        labels[where[tuple(ev)].pop(0)] = vid
    return labels


def score(notes, labels, ref, gone):
    """Separation quality projected onto reference notes. notes carry [.., ref, frag]."""
    keys = Counter(tuple(o[:5]) for o in notes)
    masked = {o[5] for o in notes if keys[tuple(o[:5])] > 1 and o[5] is not None}
    first = {}
    for o, lab in sorted(zip(notes, labels), key=lambda t: (t[0][0], t[0][6])):
        r = o[5]
        if r is not None and r not in masked and r not in first:
            first[r] = lab
    survivors = set(first)
    parts = defaultdict(list)
    for i, (s, e, p, part) in enumerate(ref):
        if i in survivors:
            parts[part].append(i)
    ref_links = set()
    for idx in parts.values():
        idx.sort(key=lambda i: (ref[i][0], ref[i][2]))
        ref_links |= set(zip(idx, idx[1:]))
    chains = defaultdict(list)
    for o, lab in zip(notes, labels):
        chains[lab].append(o)
    pred_links = set()
    for seq in chains.values():
        seq.sort(key=lambda o: (o[0], o[2]))
        rs = [o[5] for o in seq if o[5] in survivors]
        rs = [r for k, r in enumerate(rs) if k == 0 or r != rs[k - 1]]
        pred_links |= set(zip(rs, rs[1:]))
    t = len(pred_links & ref_links)
    prec = t / len(pred_links) if pred_links else None
    rec = t / len(ref_links) if ref_links else None
    f1 = 2 * t / (len(pred_links) + len(ref_links)) if (pred_links or ref_links) else None
    # membership via Hungarian on survivors
    pl = sorted({first[r] for r in survivors}, key=str)
    tl = sorted(parts)
    pi = {v: k for k, v in enumerate(pl)}
    m = np.zeros((len(pl), len(tl)))
    for r in survivors:
        m[pi[first[r]], tl.index(ref[r][3])] += 1
    rr, cc = linear_sum_assignment(-m)
    memb = m[rr, cc].sum() / max(1, len(survivors))
    coherent = sum(1 for a, b in zip(rr, cc) if m[a, b] >= 0.9 * len(parts[tl[b]])) / max(1, len(tl))
    owner = {pl[k]: tl[int(np.argmax(m[k]))] for k in range(len(pl))}
    swaps = splits = 0
    for a, b in ref_links:
        if first[a] != first[b]:
            if owner[first[b]] != ref[a][3]:
                swaps += 1
            else:
                splits += 1
    n_ref = max(1, len(ref_links))
    return {"f1": f1, "p": prec, "r": rec, "memb": memb, "coherent": coherent,
            "chains": len(set(labels)), "chains_with_ref": len(pl), "parts": len(tl),
            "swap_rate": swaps / n_ref, "split_rate": splits / n_ref,
            "survivors": len(survivors), "ref_notes": len(ref), "obs_notes": len(notes),
            "spurious": sum(o[5] is None for o in notes)}


def run_condition(args):
    cond, pieces, lab = args
    kind, level, settings, rep = cond
    rendered, gones = [], []
    for p in pieces:
        obs, gone = perturb.apply(p["events"], p["id"], settings, rep)
        rendered.append(render(obs))
        gones.append(gone)
    trim = kind in ("clean", "onset", "duration", "overlap") or kind.startswith("combo")
    variants = [("raw", rendered)] + ([("trim", [tail_trim(r) for r in rendered])] if trim else [])
    rows = []
    for variant, inputs in variants:
        lab_in = [[o[:5] for o in r] for r in inputs]
        outs = []
        for k in range(0, len(lab_in), 20):
            outs += run_lab(lab, lab_in[k:k + 20])
        for p, r_notes, inp, gone, (events, outputs) in zip(pieces, rendered, inputs, gones, outs):
            base = {"id": p["id"], "corpus": p["corpus"], "kind": kind, "level": level,
                    "rep": rep, "variant": variant}
            for name, vids, _ in outputs:
                if name not in MAIN:
                    continue
                labels = lab_map(inp, events, vids)
                if labels is None:
                    rows.append(dict(base, system=name, error="roundtrip"))
                    continue
                rows.append(dict(base, system=name, **score(r_notes, labels, p["events"], gone)))
            if variant == "raw":
                for nm, soft in (("PathCover/strict", False), ("PathCover/soft", True)):
                    labels = path_cover(r_notes, soft=soft)
                    rows.append(dict(base, system=nm, **score(r_notes, labels, p["events"], gone)))
    return rows


def main(pieces_path, lab, outdir, workers="3"):
    os.makedirs(outdir, exist_ok=True)
    pieces = select([json.loads(l) for l in open(pieces_path)])
    conds = conditions()
    json.dump({"pieces": [p["id"] for p in pieces], "conditions": conds,
               "levels": perturb.LEVELS, "combos": perturb.COMBOS}, open(f"{outdir}/conditions.json", "w"))
    with Pool(int(workers)) as pool, open(f"{outdir}/rows.jsonl", "w") as fh:
        for rows in pool.imap_unordered(run_condition, [(c, pieces, lab) for c in conds]):
            for r in rows:
                fh.write(json.dumps(r) + "\n")
            fh.flush()
            print("done", rows[0]["kind"], rows[0]["level"], len(rows), flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
