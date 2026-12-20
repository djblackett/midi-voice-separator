"""P1/P2: few-example part completion and simulated correction effort on real scores.

Material: V1 Experiment A collapsed views of music21 corpus pieces (development material
already exposed in V1/V2; none of the repository's reserved families). Monophonic parts only.

P1 static: k confirmed 4-note fragments per part (k = 1, 2, 4, 8); every method completes the
rest; accuracy on non-anchor notes (unison duplicates masked).
P2 iterative: start from one fragment per part; a simulated musician repeatedly corrects the
earliest wrong *segment* (maximal run of consecutive notes of one true part that share one
wrong label) with one gesture. 'resolve' strategies re-solve after each gesture; 'fixed'
strategies only change the corrected notes. 'click' gestures confirm only the first note of
the segment and rely on re-solving for the rest.
Usage: python run_p1.py PIECES.jsonl LAB OUT_PREFIX [n_pieces]
"""
import hashlib
import json
import random
import sys
from collections import Counter, defaultdict
from multiprocessing import Pool

import anchored as A

sys.path.insert(0, __file__.rsplit("/", 3)[0] + "/../experiments/expA_real_corpus")
import run as v1  # noqa: E402

CORPORA = {"bach-chorales": 30, "palestrina": 15, "monteverdi": 15}
MAX_NOTES = 1400
GESTURE_CAP = 120


def select(pieces_path, n_total):
    by = defaultdict(list)
    for line in open(pieces_path):
        d = json.loads(line)
        if d.get("excluded") not in (None, "-", "") or d["corpus"] not in CORPORA:
            continue
        if len(d["events"]) > MAX_NOTES:
            continue
        by[d["corpus"]].append(d)
    out = []
    for c, k in CORPORA.items():
        lst = sorted(by[c], key=lambda d: hashlib.sha256(d["id"].encode()).hexdigest())
        out.extend(lst[: max(1, round(k * n_total / 60))])
    return out


def prepare(d):
    obs, _ = v1.view(d["events"], "collapsed")
    order = sorted(range(len(obs)), key=lambda i: (obs[i][0], obs[i][2], obs[i][1]))
    notes = [(obs[i][0], obs[i][1], obs[i][2]) for i in order]
    parts = [d["events"][i][3] for i in order]
    keys = Counter((s, p) for s, e, p in notes)
    mask = [keys[(s, p)] > 1 for s, e, p in notes]
    K = max(parts) + 1
    return notes, parts, mask, K


def pick_fragments(parts, notes, K, k, rng, L=4):
    """k fragments of L consecutive notes per part, spread over the piece."""
    anchors, frags = {}, set()
    for part in range(K):
        idx = [i for i in range(len(notes)) if parts[i] == part]
        if len(idx) < L:
            continue
        for f in range(k):
            lo = int(f * (len(idx) - L) / max(1, k))
            hi = int((f + 1) * (len(idx) - L) / max(1, k))
            st = rng.randint(lo, max(lo, hi))
            seg = idx[st:st + L]
            for a in seg:
                anchors[a] = part
            for a, b in zip(seg, seg[1:]):
                frags.add((a, b))
    return anchors, frags


def accuracy(labels, parts, mask, anchors):
    ok = tot = 0
    for i, (l, p) in enumerate(zip(labels, parts)):
        if mask[i] or i in anchors:
            continue
        tot += 1
        ok += (l == p)
    return ok / max(1, tot), tot


def overall(labels, parts, mask):
    ok = sum(1 for i, (l, p) in enumerate(zip(labels, parts)) if not mask[i] and l == p)
    return ok / max(1, sum(1 for m in mask if not m))


def segments(labels, parts, mask, anchors):
    """Earliest-first wrong segments: runs of consecutive notes of one true part with one wrong label."""
    by_part = defaultdict(list)
    for i, p in enumerate(parts):
        by_part[p].append(i)
    segs = []
    for p, idx in by_part.items():
        run = []
        for i in idx:
            wrong = labels[i] != p and not mask[i]
            if wrong and (not run or labels[run[-1]] == labels[i]):
                run.append(i)
            else:
                if run:
                    segs.append(run)
                run = [i] if wrong else []
        if run:
            segs.append(run)
    segs.sort(key=lambda r: r[0])
    return segs


SCOPE_Q = 8.0  # scoped re-solve window either side of a correction, in quarters


def iterate(strategy, notes, parts, mask, K, anchors0, frags0, lab_labels):
    """Simulated correction loop. Returns accuracy curve (all unmasked notes, anchors
    included), notes confirmed, and the number of previously correct notes that a re-solve
    turned wrong (disturbance)."""
    anchors = dict(anchors0); frags = set(frags0)
    solver, mode, gesture = {
        "sweep-resolve": ("sweep", "global", "segment"),
        "sweep-scoped": ("sweep", "scoped", "segment"),
        "sweep-scoped-click": ("sweep", "scoped", "click"),
        "anchored-scoped": ("anchored", "scoped", "segment"),
        "cover-fixed": ("cover+label", "fixed", "segment"),
        "global-fixed": ("lab:Global", "fixed", "segment"),
        "contig-fixed": ("lab:Contig", "fixed", "segment"),
        "register-fixed": ("register", "fixed", "segment"),
    }[strategy]
    labels = A.solve(solver, notes, anchors, frags, K, lab_labels.get(solver))
    curve = [overall(labels, parts, mask)]
    corrected = disturbed = 0
    for g in range(GESTURE_CAP):
        segs = segments(labels, parts, mask, anchors)
        if not segs:
            break
        seg = segs[0]
        p = parts[seg[0]]
        chosen = seg[:1] if gesture == "click" else seg
        for i in chosen:
            anchors[i] = p
        for a, b in zip(chosen, chosen[1:]):
            frags.add((a, b))
        corrected += len(chosen)
        before = list(labels)
        if mode == "fixed":
            for i in chosen:
                labels[i] = p
        else:
            pins = dict(anchors)
            if mode == "scoped":
                t0 = notes[seg[0]][0] - SCOPE_Q * A.PPQ
                t1 = notes[seg[-1]][1] + SCOPE_Q * A.PPQ
                for i, (s_, e_, _) in enumerate(notes):
                    if i not in pins and (e_ <= t0 or s_ >= t1):
                        pins[i] = labels[i]
            labels = A.solve(solver, notes, pins, frags, K)
            for i in chosen:
                labels[i] = p
        disturbed += sum(1 for i in range(len(notes)) if not mask[i] and before[i] == parts[i] and labels[i] != parts[i])
        curve.append(overall(labels, parts, mask))
    return curve, corrected, disturbed


def job(args):
    d, lab = args
    notes, parts, mask, K = prepare(d)
    # repository separators on the same collapsed observations (channel 0, as in V1)
    obs = [[s, e, p, 0, v1.VEL] for s, e, p in notes]
    lab_labels = {}
    try:
        (events, outputs), = v1.run_lab(lab, [obs])
        for cfg, vids, _ in outputs:
            lab_lbl = v1.lab_labels([tuple(o) for o in obs], events, vids)
            if lab_lbl is None:
                continue
            if cfg.startswith("Global") and "Balanced" in cfg and "lab:Global" not in lab_labels:
                lab_labels["lab:Global"] = lab_lbl
            if cfg.startswith("Contig") and "StrictChannel" in cfg:
                lab_labels["lab:Contig"] = lab_lbl
    except Exception as ex:  # noqa: BLE001
        lab_labels = {}
    rows = []
    rng = random.Random(d["id"])
    for k in (1, 2, 4, 8):
        anchors, frags = pick_fragments(parts, notes, K, k, rng)
        for m in ["register", "cover+label", "anchored", "sweep", "lab:Global", "lab:Contig"]:
            if m.startswith("lab:") and m not in lab_labels:
                continue
            labels = A.solve(m, notes, anchors, frags, K, lab_labels.get(m))
            acc, tot = accuracy(labels, parts, mask, anchors)
            rows.append({"kind": "static", "id": d["id"], "corpus": d["corpus"], "K": K, "n": len(notes), "k": k,
                         "method": m, "acc": acc, "scored": tot, "anchors": len(anchors)})
    anchors, frags = pick_fragments(parts, notes, K, 1, random.Random(d["id"] + "it"))
    for strat in ["sweep-resolve", "sweep-scoped", "sweep-scoped-click", "anchored-scoped", "cover-fixed", "global-fixed",
                  "contig-fixed", "register-fixed"]:
        if strat in ("global-fixed", "contig-fixed") and ("lab:" + strat.split("-")[0].capitalize()) not in lab_labels:
            continue
        curve, corrected, disturbed = iterate(strat, notes, parts, mask, K, anchors, frags, lab_labels)
        rows.append({"kind": "iter", "id": d["id"], "corpus": d["corpus"], "K": K, "n": len(notes), "strategy": strat,
                     "curve": curve, "corrected_notes": corrected, "disturbed": disturbed, "start_anchors": len(anchors),
                     "scored": sum(1 for m in mask if not m)})
    return rows


def main():
    pieces, lab, outp = sys.argv[1:4]
    n = int(sys.argv[4]) if len(sys.argv) > 4 else 60
    sel = select(pieces, n)
    with Pool(4) as pool, open(outp + ".jsonl", "w") as fh:
        for res in pool.imap_unordered(job, [(d, lab) for d in sel]):
            for r in res:
                fh.write(json.dumps(r) + "\n")
            fh.flush()


if __name__ == "__main__":
    main()
