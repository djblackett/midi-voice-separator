"""Summarize P1 (static few-example completion) and P2 (simulated correction effort)."""
import collections
import json
import statistics as st
import sys


def gestures_to(curve, target):
    for g, a in enumerate(curve):
        if a >= target - 1e-12:
            return g
    return None


def main():
    R = [json.loads(l) for l in open(sys.argv[1])]
    out = sys.argv[2]
    L = ["# P1/P2 part completion summary", ""]
    S = [r for r in R if r["kind"] == "static"]
    L += ["## P1 · accuracy on non-anchor notes, mean over pieces (k = confirmed 4-note fragments per part)", ""]
    for corp in ["all", "bach-chorales", "palestrina", "monteverdi"]:
        L.append(f"### {corp}")
        L.append("| method | k=1 | k=2 | k=4 | k=8 |")
        L.append("| --- | --: | --: | --: | --: |")
        for m in ["register", "cover+label", "anchored", "sweep", "lab:Global", "lab:Contig"]:
            cells = []
            for k in (1, 2, 4, 8):
                v = [r["acc"] for r in S if r["method"] == m and r["k"] == k and (corp == "all" or r["corpus"] == corp)]
                cells.append(f"{100 * st.mean(v):.1f}" if v else "–")
            L.append(f"| {m} | " + " | ".join(cells) + " |")
        L.append("")
    I = [r for r in R if r["kind"] == "iter"]
    L += ["## P2 · simulated correction effort from one fragment per part", "",
          "Gestures = corrections until every unmasked note is right (cap 120). 'start' = accuracy before any",
          "correction. Notes confirmed counts notes the musician explicitly assigned. Disturbed = previously",
          "correct notes made wrong by a re-solve. Medians over pieces; 'unfinished' = pieces still wrong at the cap.", ""]
    for corp in ["all", "bach-chorales", "palestrina", "monteverdi"]:
        L.append(f"### {corp}")
        L.append("| strategy | pieces | start | gestures to 95% | to 98% | to 100% | unfinished | notes confirmed | disturbed |")
        L.append("| --- | --: | --: | --: | --: | --: | --: | --: | --: |")
        for s in ["sweep-resolve", "sweep-scoped", "sweep-scoped-click", "anchored-scoped", "cover-fixed", "global-fixed", "contig-fixed", "register-fixed"]:
            rs = [r for r in I if r["strategy"] == s and (corp == "all" or r["corpus"] == corp)]
            if not rs:
                continue
            def med(t):
                v = [gestures_to(r["curve"], t) for r in rs]
                v = [x if x is not None else 999 for x in v]
                m = st.median(v)
                return ">cap" if m >= 999 else f"{m:.0f}"
            unf = sum(1 for r in rs if gestures_to(r["curve"], 1.0) is None)
            L.append(f"| {s} | {len(rs)} | {100 * st.median(r['curve'][0] for r in rs):.1f} | {med(0.95)} | {med(0.98)} | {med(1.0)} | {unf} | "
                     f"{st.median(r['corrected_notes'] for r in rs):.0f} | {st.median(r['disturbed'] for r in rs):.0f} |")
        L.append("")
    # notes per piece for scale
    n = [r["n"] for r in S if r["method"] == "register" and r["k"] == 1]
    L.append(f"Pieces: {len(n)}; notes per piece median {st.median(n):.0f} (range {min(n)}–{max(n)}).")
    open(out, "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
