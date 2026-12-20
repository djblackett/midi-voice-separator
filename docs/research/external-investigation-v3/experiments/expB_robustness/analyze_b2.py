"""Experiment B2 summary: raw / tail-trim (from B) versus grid snapping and snapping + trim (from B2).
Run: python3 -I analyze_b2.py B2_ROWS B_ROWS OUTDIR
"""
import json
import sys
from collections import defaultdict
from statistics import mean

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

SYSTEMS = ["Greedy/Balanced", "Global/Balanced", "Contig/Balanced", "PathCover/strict", "PathCover/soft"]
VARIANTS = ["raw", "trim", "quant", "quant+trim"]


def load(path):
    return [r for r in map(json.loads, open(path)) if "error" not in r and r.get("f1") is not None]


def main(b2_rows, b_rows, outdir):
    rows = load(b2_rows) + load(b_rows)
    agg = defaultdict(list)
    seen = set()
    for r in rows:
        key = (r["id"], r["kind"], r["level"], r["rep"], r["variant"], r["system"])
        if key in seen:
            continue
        seen.add(key)
        g = "chorales" if r["corpus"] == "bach-chorales" else "renaissance" if r["corpus"] in ("palestrina", "monteverdi") else "other"
        for gg in (g, "ALL"):
            agg[(r["kind"], r["level"], r["rep"], r["variant"], r["system"], gg)].append(r)

    def v(k, lv, var, s, g, m="f1", rep=0):
        rs = agg.get((k, lv, rep, var, s, g))
        return mean(r[m] for r in rs) if rs else None

    conds = [("clean", 0)] + [("onset", x) for x in (2, 5, 10, 20, 40, 80)] + [("duration", x) for x in (0.1, 0.25, 0.5)] \
        + [("overlap", x) for x in (25, 50, 100)] + [(f"combo-{c}", 0) for c in ("mild", "moderate", "severe")]
    out = ["Link F1 / membership (%), ALL 160 pieces. Columns per system: raw | tail-trim | 1/16 grid | grid + trim.\n"]
    for s in SYSTEMS:
        out.append(f"\n### `{s}`\n")
        out.append("| Condition | raw | trim | quant | quant+trim |")
        out.append("|---|---|---|---|---|")
        for k, lv in conds:
            cells = []
            for var in VARIANTS:
                f, m = v(k, lv, var, s, "ALL"), v(k, lv, var, s, "ALL", "memb")
                cells.append("—" if f is None else f"{100*f:.1f} / {100*m:.1f}")
            out.append(f"| {k} {lv} | " + " | ".join(cells) + " |")
    open(f"{outdir}/summary_b2.md", "w").write("\n".join(out) + "\n")
    print("\n".join(out))
    fig, axes = plt.subplots(1, 3, figsize=(15, 4.5), sharey=True)
    colors = {"raw": "#257de0", "trim": "#f47230", "quant": "#00b894", "quant+trim": "#f2a600"}
    for ax, s in zip(axes, ["Global/Balanced", "Contig/Balanced", "PathCover/soft"]):
        xs = [0, 2, 5, 10, 20, 40, 80]
        for var in VARIANTS:
            ys = [v("clean", 0, var, s, "ALL")] + [v("onset", x, var, s, "ALL") for x in xs[1:]]
            pts = [(x, y) for x, y in zip(xs, ys) if y is not None]
            if len(pts) > 1:
                ax.plot([p[0] for p in pts], [100 * p[1] for p in pts], color=colors[var], lw=2, marker="o", ms=4, label=var)
        ax.set_title(s)
        ax.set_xlabel("onset jitter sd (ms)")
        ax.set_ylim(0, 100)
        ax.grid(color="#e6e6e6", lw=0.6)
        for sp in ("top", "right"):
            ax.spines[sp].set_visible(False)
    axes[0].set_ylabel("link F1 (%), all pieces")
    h, l = axes[0].get_legend_handles_labels()
    fig.legend(h, l, loc="upper center", ncol=4, frameon=False)
    fig.tight_layout(rect=(0, 0, 1, 0.9))
    fig.savefig(f"{outdir}/onset_variants.png", dpi=110)


if __name__ == "__main__":
    main(*sys.argv[1:])
