"""Experiment A, step 3: summarise results.json.

Selection rules (fixed before looking at test numbers):
- For each view, the path-cover (alpha, lam) and the "best repository configuration" are each
  chosen by macro link F1 over DEV pieces of all corpora pooled.
- Test numbers are then reported per corpus (macro over pieces) and pooled.
- Paired bootstrap over test pieces (10,000 replicates, seed 0) for the difference
  path cover - best repository configuration, per corpus.
Run: python3 -I analyze.py results.json > summary.md
"""
import json
import random
import sys
from collections import defaultdict
from statistics import mean


def score(row, name):
    v = row["scores"].get(name)
    return v[0] if isinstance(v, list) else None


def macro(rows, name):
    vals = [score(r, name) for r in rows]
    vals = [v for v in vals if v is not None]
    return mean(vals) if vals else None, len(vals)


def main(path):
    with open(path) as f:
        data = json.load(f)
    rows = data["results"]
    print(f"Pieces read: {data['pieces']}, usable: {data['usable']}.")
    print(f"Excluded: {dict(data['excluded'])}\n")
    for kind in ("collapsed", "channels"):
        vr = [r for r in rows if r["view"] == kind and not r["lab_rejected"]
              and all(isinstance(v, list) for v in r["scores"].values())]
        mismatch = [r["id"] for r in rows if r["view"] == kind and not r["lab_rejected"]
                    and not all(isinstance(v, list) for v in r["scores"].values())]
        rej = [r["id"] for r in rows if r["view"] == kind and r["lab_rejected"]]
        names = sorted({k for r in vr for k in r["scores"]})
        repo = [n for n in names if "/" in n]
        pcs = [n for n in names if n.startswith("pathcover")]
        dev = [r for r in vr if r["split"] == "dev"]
        test = [r for r in vr if r["split"] == "test"]
        best_repo = max(repo, key=lambda n: macro(dev, n)[0] or -1)
        best_pc = max(pcs, key=lambda n: macro(dev, n)[0] or -1)
        print(f"## View: {kind}\n")
        print(f"Dev pieces {len(dev)}, test pieces {len(test)}, rejected by lab adapter {len(rej)}, "
              f"excluded for a changed round trip {len(mismatch)}: {', '.join(mismatch) or 'none'}.")
        print(f"Chosen on dev: repository `{best_repo}` (dev {macro(dev, best_repo)[0]:.4f}); "
              f"comparator `{best_pc}` (dev {macro(dev, best_pc)[0]:.4f}).\n")
        corpora = sorted({r["corpus"] for r in vr})
        cols = ["Greedy/Balanced", "Global/Balanced", "Contig/Balanced", best_repo,
                "rank-oracle-count", best_pc]
        cols = list(dict.fromkeys(cols))
        print("| Corpus (test) | pieces | notes | " + " | ".join(f"`{c}`" for c in cols) + " |")
        print("|" + "---|" * (len(cols) + 3))
        for c in corpora + ["ALL"]:
            sub = [r for r in test if c == "ALL" or r["corpus"] == c]
            if not sub:
                continue
            cells = []
            for col in cols:
                m, n = macro(sub, col)
                cells.append("—" if m is None else f"{100 * m:.2f}")
            print(f"| {c} | {len(sub)} | {sum(r['notes'] for r in sub)} | " + " | ".join(cells) + " |")
        print()
        # all twelve repo configurations on test, pooled and per corpus
        print("All repository configurations, test macro link F1 (%):\n")
        print("| Configuration | " + " | ".join(corpora) + " | ALL |")
        print("|" + "---|" * (len(corpora) + 2))
        for n in repo + ["rank-oracle-count"]:
            cells = []
            for c in corpora + ["ALL"]:
                sub = [r for r in test if c == "ALL" or r["corpus"] == c]
                m, _ = macro(sub, n)
                cells.append("—" if m is None else f"{100 * m:.2f}")
            print(f"| `{n}` | " + " | ".join(cells) + " |")
        print()
        # selection headroom: best of the twelve repo outputs per piece, and with the comparator added
        print("Whole-piece selection headroom on test (macro F1 %): best fixed configuration, best of twelve per piece, "
              "best of twelve plus comparator per piece:\n")
        print("| Corpus | best fixed | oracle over 12 | oracle over 12 + comparator |")
        print("|---|---|---|---|")
        for c in corpora + ["ALL"]:
            sub = [r for r in test if c == "ALL" or r["corpus"] == c]
            if not sub:
                continue
            o12 = [max(score(r, n) for n in repo) for r in sub]
            o13 = [max(o, score(r, best_pc)) for o, r in zip(o12, sub)]
            print(f"| {c} | {100 * macro(sub, best_repo)[0]:.2f} | {100 * mean(o12):.2f} | {100 * mean(o13):.2f} |")
        print()
        # bootstrap
        rng = random.Random(0)
        print(f"Paired bootstrap, test: `{best_pc}` minus `{best_repo}` (points of macro F1):\n")
        print("| Corpus | mean diff | 95% interval | pieces where comparator better / worse |")
        print("|---|---|---|---|")
        for c in corpora + ["ALL"]:
            sub = [r for r in test if (c == "ALL" or r["corpus"] == c)
                   and score(r, best_pc) is not None and score(r, best_repo) is not None]
            if len(sub) < 3:
                continue
            d = [score(r, best_pc) - score(r, best_repo) for r in sub]
            reps = sorted(mean(rng.choice(d) for _ in d) for _ in range(10000))
            better = sum(x > 1e-12 for x in d)
            worse = sum(x < -1e-12 for x in d)
            print(f"| {c} | {100 * mean(d):+.2f} | [{100 * reps[249]:+.2f}, {100 * reps[9749]:+.2f}] | {better} / {worse} |")
        print()
        # path cover sensitivity on dev
        print("Comparator sensitivity on dev (macro F1 %, rows alpha, columns lambda):\n")
        alphas = sorted({float(n.split("a=")[1].split()[0]) for n in pcs})
        lams = sorted({float(n.split("lam=")[1]) for n in pcs})
        print("| alpha \\ lambda | " + " | ".join(f"{l:g}" for l in lams) + " |")
        print("|" + "---|" * (len(lams) + 1))
        for a in alphas:
            cells = [f"{100 * macro(dev, f'pathcover a={a} lam={l}')[0]:.2f}" for l in lams]
            print(f"| {a:g} | " + " | ".join(cells) + " |")
        print()
        # chain-count error for the chosen comparator vs true parts
        errs = defaultdict(list)
        for r in test:
            ch = r.get("chains", {}).get(best_pc)
            if ch is not None:
                errs[r["corpus"]].append(ch - r["parts"])
        print("Comparator chain count minus true part count on test (mean, min, max): " +
              "; ".join(f"{c}: {mean(v):+.1f} ({min(v)}, {max(v)})" for c, v in sorted(errs.items())) + "\n")
        # timings
        mic = defaultdict(list)
        for r in vr:
            for k, v in r.get("micros", {}).items():
                mic[k.split("/")[0]].append((v, r["notes"]))
        print("Repository engine time per piece (median ms; largest piece ms, notes): " + "; ".join(
            f"{k}: {sorted(x for x, _ in v)[len(v)//2]/1000:.2f} ({max(v)[0]/1000:.1f}, {max(v)[1]})" for k, v in sorted(mic.items())) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
