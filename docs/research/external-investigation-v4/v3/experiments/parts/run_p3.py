"""P3: few-example profiles for POLYPHONIC destination parts (piano hands in JKU-PDD).

Destination parts are the two staves (right hand / left hand) of three piano pieces (Beethoven
Op. 2 No. 1/iii, Chopin Op. 24 No. 4, Mozart K. 282/ii). Each hand holds chords and several
lines, so path covers do not apply. Staff labels are used only for anchors and scoring.

The musician confirms k one-bar examples of each hand (bars spread over the piece).
Methods
  split-fixed   one global split pitch halfway between the two hands' anchor means
  profile-nb    naive-Bayes profile per hand: pitch, log duration, beat phase, number of
                simultaneous attacks and rank within the onset group (Laplace-smoothed
                histograms from anchors only)
  split-dp      a time-varying split point: at each onset group choose a cut pitch; cost =
                profile-nb log-loss of the resulting two subsets + jump penalty between
                consecutive cuts (Viterbi over 40 candidate cuts)
Usage: python run_p3.py JKU_GROUNDTRUTH OUT_PREFIX
"""
import json
import math
import random
import sys
from collections import defaultdict

import numpy as np

sys.path.insert(0, __file__.rsplit("/", 2)[0] + "/qbe")
import jku  # noqa: E402

PIECES = ["beethovenOp2No1Mvt3", "chopinOp24No4", "mozartK282Mvt2"]
BAR = {"beethovenOp2No1Mvt3": 3.0, "chopinOp24No4": 3.0, "mozartK282Mvt2": 2.0}  # quarters per bar (3/4, 3/4, 2/4)


def features(notes):
    """notes: list of (on, off, pitch). Returns per-note feature tuples (binned)."""
    groups = defaultdict(list)
    for i, (on, off, p) in enumerate(notes):
        groups[round(on * 48)].append(i)
    F = [None] * len(notes)
    for g, idx in groups.items():
        idx.sort(key=lambda i: notes[i][2])
        for r, i in enumerate(idx):
            on, off, p = notes[i]
            dur = max(off - on, 1 / 48)
            F[i] = {
                "pitch": p // 2,
                "dur": int(round(math.log2(dur) * 2)),
                "phase": int(round((on % 1.0) * 4)) % 4,
                "simul": min(len(idx), 5),
                "rank_top": min(len(idx) - 1 - r, 3),
                "rank_bot": min(r, 3),
            }
    return F, groups


def profile(F, ids, alpha=1.0):
    H = {}
    for f in F[0]:
        c = defaultdict(float)
        for i in ids:
            c[F[i][f]] += 1
        H[f] = (c, len(ids))
    return H


def loglik(H, x, vocab):
    s = 0.0
    for f, (c, n) in H.items():
        s += math.log((c.get(x[f], 0) + 1.0) / (n + vocab[f]))
    return s


def run_piece(root, name, k, seed):
    rows = jku.load_piece(root, name)
    key = {}
    notes, staff = [], []
    for on, off, p, _, st in rows:
        kk = (round(on * 480), p)
        if kk in key:
            continue
        key[kk] = len(notes); notes.append((on, off, p)); staff.append(0 if st == 0 else 1)
    F, groups = features(notes)
    vocab = {f: len({x[f] for x in F}) + 1 for f in F[0]}
    bar = BAR[name]
    nbars = int(max(n[0] for n in notes) // bar) + 1
    rng = random.Random(f"{name}{k}{seed}")
    anchors = {}
    chosen = sorted(rng.sample(range(nbars), min(nbars, 2 * k)))
    for h in (0, 1):
        for b in chosen[h::2]:
            for i, (on, off, p) in enumerate(notes):
                if b * bar <= on < (b + 1) * bar and staff[i] == h:
                    anchors[i] = h
    pos = {h: [i for i, a in anchors.items() if a == h] for h in (0, 1)}
    if not pos[0] or not pos[1]:
        return None
    H = {h: profile(F, pos[h]) for h in (0, 1)}
    res = {}
    # split-fixed
    mu = {h: np.mean([notes[i][2] for i in pos[h]]) for h in (0, 1)}
    cut = (mu[0] + mu[1]) / 2
    res["split-fixed"] = [0 if p >= cut else 1 for _, _, p in notes]
    # profile-nb
    nb = [0 if loglik(H[0], F[i], vocab) >= loglik(H[1], F[i], vocab) else 1 for i in range(len(notes))]
    res["profile-nb"] = nb
    # split-dp
    cuts = list(range(36, 84))
    times = sorted(groups)
    INF = 1e18
    prev = {c: 0.0 for c in cuts}
    back = []
    jump = 1.5
    for g in times:
        idx = groups[g]
        cost = {}
        for c in cuts:
            v = 0.0
            for i in idx:
                h = 0 if notes[i][2] >= c else 1
                if i in anchors and anchors[i] != h:
                    v += 1e6
                v -= loglik(H[h], F[i], vocab)
            cost[c] = v
        cur = {}; bk = {}
        best_prev = min(prev, key=prev.get)
        for c in cuts:
            stay = prev[c]
            moved = prev[best_prev] + jump * 4
            # local moves cheaper than arbitrary jumps
            loc = min((prev[c2] + jump * abs(c2 - c) / 2, c2) for c2 in range(max(36, c - 4), min(83, c + 4) + 1))
            choice = min((stay, c), loc, (moved, best_prev))
            cur[c] = choice[0] + cost[c]; bk[c] = choice[1]
        back.append(bk)
        prev = cur
    c = min(prev, key=prev.get)
    path = [c]
    for bk in reversed(back[1:]):
        c = bk[c]; path.append(c)
    path.reverse()
    dp = [None] * len(notes)
    for g, c in zip(times, path):
        for i in groups[g]:
            dp[i] = 0 if notes[i][2] >= c else 1
    res["split-dp"] = dp
    out = []
    for m, lab in res.items():
        for i, a in anchors.items():
            lab[i] = a
        sc = [i for i in range(len(notes)) if i not in anchors]
        acc = sum(lab[i] == staff[i] for i in sc) / len(sc)
        lh = [i for i in sc if staff[i] == 1]
        lhP = sum(1 for i in sc if lab[i] == 1 and staff[i] == 1) / max(1, sum(1 for i in sc if lab[i] == 1))
        lhR = sum(1 for i in lh if lab[i] == 1) / max(1, len(lh))
        out.append({"piece": name, "k": k, "seed": seed, "method": m, "acc": acc, "lh_precision": lhP, "lh_recall": lhR,
                    "anchors": len(anchors), "n": len(notes)})
    return out


def main():
    root, outp = sys.argv[1:3]
    R = []
    for name in PIECES:
        for k in (1, 2, 4, 8):
            for seed in range(5):
                r = run_piece(root, name, k, seed)
                if r:
                    R.extend(r)
    with open(outp + ".jsonl", "w") as fh:
        for r in R:
            fh.write(json.dumps(r) + "\n")
    L = ["# P3 polyphonic hand profiles (JKU piano pieces), mean accuracy over 5 anchor draws", "",
         "| piece | method | k=1 | k=2 | k=4 | k=8 |", "| --- | --- | --: | --: | --: | --: |"]
    for name in PIECES + ["all"]:
        for m in ("split-fixed", "profile-nb", "split-dp"):
            cells = []
            for k in (1, 2, 4, 8):
                v = [r["acc"] for r in R if r["method"] == m and r["k"] == k and (name == "all" or r["piece"] == name)]
                cells.append(f"{100 * np.mean(v):.1f}" if v else "–")
            L.append(f"| {name} | {m} | " + " | ".join(cells) + " |")
    open(outp + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
