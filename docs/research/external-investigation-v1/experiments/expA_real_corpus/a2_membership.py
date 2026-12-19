"""Experiment A2: fragmentation, global membership and link-union recall, collapsed view.

Reuses run.py's rendering, scoring and path cover. For each test piece and each of the
12 repository configurations plus the chosen path cover (alpha=16, lam=32):
  chains     number of output chains (minus true part count = chain-count error)
  membership max one-to-one note overlap between output chains and true parts, divided by
             unmasked notes (Hungarian on the overlap matrix)
and, per piece, link-union recall: the fraction of reference links that appear in at least
one of the 13 outputs (the ceiling for any reranker that can splice outputs link by link).
Run: python3 -I a2_membership.py PIECES LAB OUT.json
"""
import json
import sys
from collections import Counter, defaultdict
from statistics import mean

import numpy as np
from scipy.optimize import linear_sum_assignment

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from run import (canonical, lab_labels, links_from_labels, path_cover, run_lab,  # noqa: E402
                 split_of, view)


def membership(labels, truth, mask):
    keep = [i for i in range(len(labels)) if i not in mask]
    pl = sorted({labels[i] for i in keep}, key=str)
    tl = sorted({truth[i] for i in keep})
    pi = {v: k for k, v in enumerate(pl)}
    ti = {v: k for k, v in enumerate(tl)}
    m = np.zeros((len(pl), len(tl)))
    for i in keep:
        m[pi[labels[i]], ti[truth[i]]] += 1
    r, c = linear_sum_assignment(-m)
    return m[r, c].sum() / len(keep)


def main(pieces_path, lab, out_path):
    pieces = [json.loads(l) for l in open(pieces_path)]
    usable = [p for p in pieces if not p["excluded"] and split_of(p["id"]) == "test"]
    obs_list = [view(p["events"], "collapsed")[0] for p in usable]
    lab_out = []
    for k in range(0, len(obs_list), 20):
        lab_out += run_lab(lab, obs_list[k:k + 20])
    rows = []
    for p, obs, (events, outputs) in zip(usable, obs_list, lab_out):
        order = canonical(obs)
        keys = Counter(map(tuple, obs))
        mask = {i for i, o in enumerate(obs) if keys[tuple(o)] > 1}
        truth = [e[3] for e in p["events"]]
        ref = links_from_labels(order, truth, mask)
        systems = {}
        ok = True
        for name, vids, _ in outputs:
            labels = lab_labels(obs, events, vids)
            if labels is None:
                ok = False
                break
            systems[name] = labels
        if not ok:
            continue
        systems["pathcover a=16 lam=32"] = path_cover(obs, order, 16.0, 32.0)
        row = {"id": p["id"], "corpus": p["corpus"], "parts": p["parts"], "systems": {}}
        union = set()
        for name, labels in systems.items():
            lk = links_from_labels(order, labels, mask)
            union |= lk
            t = len(lk & ref)
            row["systems"][name] = {
                "f1": 2 * t / (len(lk) + len(ref)),
                "chains": len(set(labels)),
                "membership": membership(labels, truth, mask),
            }
        row["union_recall"] = len(union & ref) / len(ref)
        rows.append(row)
    json.dump(rows, open(out_path, "w"))
    names = list(rows[0]["systems"])
    for corpus in sorted({r["corpus"] for r in rows}) + ["ALL"]:
        sub = [r for r in rows if corpus == "ALL" or r["corpus"] == corpus]
        print(f"\n### {corpus} ({len(sub)} test pieces)\n")
        print("| System | link F1 | membership | chain-count error (mean) |")
        print("|---|---|---|---|")
        for n in names:
            print(f"| `{n}` | {100 * mean(r['systems'][n]['f1'] for r in sub):.2f} | "
                  f"{100 * mean(r['systems'][n]['membership'] for r in sub):.2f} | "
                  f"{mean(r['systems'][n]['chains'] - r['parts'] for r in sub):+.1f} |")
        best_single = mean(max(r["systems"][n]["f1"] for n in names) for r in sub)
        print(f"\nLink-union recall over all 13 outputs: {100 * mean(r['union_recall'] for r in sub):.2f}% "
              f"(best single output per piece, F1: {100 * best_single:.2f}; "
              f"best fixed recall reference: Contig/StrictChannel F1 "
              f"{100 * mean(r['systems']['Contig/StrictChannel']['f1'] for r in sub):.2f})")


if __name__ == "__main__":
    main(*sys.argv[1:4])
