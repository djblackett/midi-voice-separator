"""Summarize robustness rows (Q2 JKU robust, Q3 synthetic, Q4 Basic Pitch).
Usage: python analyze_robust.py ROWS.jsonl OUT_PREFIX [group-field ...]"""
import collections
import json
import sys

import score


def main():
    R = [json.loads(l) for l in open(sys.argv[1])]
    out = sys.argv[2]
    extra = sys.argv[3:]
    G = collections.defaultdict(list)
    for r in R:
        G[tuple(r.get(f, "-") for f in ["spec", "variant", "method"] + extra)].append(r)
    T = []
    for k, rs in G.items():
        rows = [x for r in rs for x in r["rows"]]
        npos = sum(r["n_pos"] for r in rs)
        mins = sum(r["minutes"] for r in rs)
        cur = score.pr_curve(rows, npos)
        op = score.operating_points(cur, mins)
        tp = sum(1 for x in rows if x["label"] == "tp")
        fp = sum(1 for x in rows if x["label"] in ("fp", "decoy"))
        T.append({"key": list(k), "queries": len(rs), "positives": npos, "recall_any": tp / max(1, npos),
                  "precision_any": tp / max(1, tp + fp), "R@P90": op["R@P90"], "R@P95": op["R@P95"],
                  "maxF1": op["maxF1"][0], "FP/min": fp / max(1e-9, mins) * len({r.get('pattern', r.get('seed')) for r in rs}) / max(1, len(rs)),
                  "fp": fp, "tp": tp})
    order = ["clean", "onset:10", "onset:20", "onset:40", "onset:80", "overlap:25", "overlap:50", "overlap:100", "overlap:200",
             "duration:0.25", "duration:0.5", "missing:0.05", "missing:0.1", "missing:0.2", "spurious:0.05", "spurious:0.1",
             "spurious:0.2", "octave:0.03", "octave:0.06", "split:0.05", "split:0.1", "merge:0.5", "merge:1.0", "mild", "moderate", "severe"]
    T.sort(key=lambda t: (order.index(t["key"][0]) if t["key"][0] in order else 99, t["key"][1:]))
    json.dump(T, open(out + ".json", "w"), indent=1)
    cols = ["spec", "variant", "method"] + extra
    L = [f"| {' | '.join(cols)} | queries | positives | recall any | precision any | R@P90 | R@P95 | false positives |",
         "| " + " | ".join("---" for _ in cols) + " | --: | --: | --: | --: | --: | --: | --: |"]
    for t in T:
        L.append(f"| {' | '.join(map(str, t['key']))} | {t['queries']} | {t['positives']} | {100 * t['recall_any']:.1f} | {100 * t['precision_any']:.1f} | {100 * t['R@P90']:.1f} | {100 * t['R@P95']:.1f} | {t['fp']} |")
    open(out + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
