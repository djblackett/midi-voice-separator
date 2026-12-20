"""Occurrence- and note-level scoring for QBE results."""
from __future__ import annotations

import numpy as np


def f1(a, b):
    i = len(a & b)
    return 0.0 if i == 0 else 2 * i / (len(a) + len(b))


def score_case(matches, gt_occ, query_ids, positive, related, min_f1=0.5, gt_pairs=None, proto_pairs=None):
    """matches: list of Match (any order). gt_occ: list of dict(kind, notes, pairs).
    Returns list of per-prediction rows and the set of positive occurrence indices.

    A prediction is first discarded if it shares >= half its notes with the query itself.
    It is then assigned greedily (by descending score) to the unused ground-truth occurrence
    with the highest note-set F1, if that F1 >= min_f1."""
    q = set(query_ids)
    preds = [m for m in matches if len(m.notes & q) < 0.5 * len(m.notes)]
    preds.sort(key=lambda m: -m.score)
    used = set()
    rows = []
    src_of = {}
    if proto_pairs:
        src_of = {src: nid for src, nid in proto_pairs}
    for m in preds:
        best, bi = 0.0, None
        for k, o in enumerate(gt_occ):
            if o.get("proto") or k in used:
                continue
            v = f1(m.notes, set(o["notes"]))
            if v > best:
                best, bi = v, k
        label = "fp"
        nP = nR = pairP = None
        kind = None
        if bi is not None and best >= min_f1:
            o = gt_occ[bi]
            kind = o["kind"]
            used.add(bi)
            if kind in positive:
                label = "tp"
            elif kind in related:
                label = "related"
            else:
                label = "decoy"
            inter = len(m.notes & set(o["notes"]))
            nP = inter / len(m.notes); nR = inter / len(o["notes"])
            if o.get("pairs") and src_of:
                truth = {(src_of[s], t) for s, t in o["pairs"] if s in src_of}
                if truth:
                    pairP = len(set(m.pairs) & truth) / max(1, len(m.pairs))
        rows.append({"score": m.score, "label": label, "kind": kind, "note_p": nP, "note_r": nR, "pair_p": pairP,
                     "n": len(m.notes)})
    pos = [k for k, o in enumerate(gt_occ) if not o.get("proto") and o["kind"] in positive]
    return rows, pos, used


def pr_curve(all_rows, n_pos):
    """Micro-averaged precision/recall over thresholds on prediction score. 'related'
    predictions are neither TP nor FP."""
    rows = sorted([r for r in all_rows if r["label"] != "related"], key=lambda r: -r["score"])
    tp = fp = 0
    out = []
    for r in rows:
        if r["label"] == "tp":
            tp += 1
        else:
            fp += 1
        out.append((r["score"], tp / (tp + fp), tp / max(1, n_pos), tp, fp))
    return out


def operating_points(curve, n_minutes=None):
    """Max-F1 point and the highest-recall points with precision >= 0.90 and >= 0.95."""
    res = {}
    if not curve:
        return {"maxF1": (0, 0, 0, None), "R@P90": 0.0, "R@P95": 0.0}
    best = max(curve, key=lambda c: 0 if c[1] + c[2] == 0 else 2 * c[1] * c[2] / (c[1] + c[2]))
    p, r = best[1], best[2]
    res["maxF1"] = (2 * p * r / (p + r) if p + r else 0.0, p, r, best[0])
    for lvl in (0.90, 0.95):
        ok = [c for c in curve if c[1] >= lvl]
        res[f"R@P{int(lvl * 100)}"] = max((c[2] for c in ok), default=0.0)
        if n_minutes:
            pts = [c for c in ok if c[2] == res[f"R@P{int(lvl * 100)}"]]
            res[f"FPmin@P{int(lvl * 100)}"] = pts[0][4] / n_minutes if pts else 0.0
    res["final"] = curve[-1]
    if n_minutes:
        res["FP/min@all"] = curve[-1][4] / n_minutes
    return res
