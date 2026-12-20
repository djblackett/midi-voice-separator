"""Experiment B: degradation curves and summary tables from rows.jsonl.

Outputs in OUTDIR: curves.csv (macro means per condition/system/variant/corpus group),
summary.md, curves_f1.png, curves_membership.png, trim_vs_raw.png.
Corpus groups: chorales (bach-chorales) and renaissance (palestrina + monteverdi); quartets are
pooled into ALL only (2 pieces).
Run: python3 -I analyze_b.py ROWS OUTDIR
"""
import csv
import json
import os
import sys
from collections import defaultdict
from statistics import mean

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

SYSTEMS = ["Greedy/Balanced", "Global/Balanced", "Contig/Balanced", "PathCover/strict", "PathCover/soft"]
COLORS = dict(zip(SYSTEMS, ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"]))
KINDS = ["onset", "duration", "overlap", "missing", "spurious", "octave", "split", "merge"]
UNITS = {"onset": "onset jitter sd (ms)", "duration": "duration log-sd", "overlap": "release bleed (ms)",
         "missing": "share deleted", "spurious": "ghost-note rate", "octave": "octave-error rate",
         "split": "split rate", "merge": "repeated-note merge prob."}
METRICS = ["f1", "p", "r", "memb", "coherent", "swap_rate", "split_rate"]


def group(c):
    return "chorales" if c == "bach-chorales" else ("renaissance" if c in ("palestrina", "monteverdi") else "other")


def main(rows_path, outdir):
    rows = [json.loads(l) for l in open(rows_path)]
    rows = [r for r in rows if "error" not in r and r.get("f1") is not None]
    agg = defaultdict(list)
    for r in rows:
        for g in (group(r["corpus"]), "ALL"):
            agg[(r["kind"], r["level"], r["system"], r["variant"], g)].append(r)
    with open(f"{outdir}/curves.csv", "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["kind", "level", "system", "variant", "group", "pieces"] + METRICS + ["chain_err"])
        for (k, lv, s, v, g), rs in sorted(agg.items(), key=lambda t: str(t[0])):
            w.writerow([k, lv, s, v, g, len(rs)] + [round(mean(r[m] for r in rs if r[m] is not None), 4) for m in METRICS]
                       + [round(mean(r["chains_with_ref"] - r["parts"] for r in rs), 2)])

    def val(kind, level, system, variant, g, m):
        rs = agg.get((kind, level, system, variant, g))
        return mean(r[m] for r in rs if r[m] is not None) if rs else None

    levels = json.load(open(os.path.join(os.path.dirname(rows_path), "conditions.json")))["levels"]
    # figures: small multiples, one panel per perturbation type, renaissance + chorales lines
    for metric, fname, label in (("f1", "curves_f1.png", "link F1"), ("memb", "curves_membership.png", "membership")):
        fig, axes = plt.subplots(4, 4, figsize=(16, 14), sharey=True)
        for col, kind in enumerate(KINDS):
            for row_off, g in enumerate(("chorales", "renaissance")):
                ax = axes[(col // 4) * 2 + row_off][col % 4]
                xs = [0] + levels[kind]
                for s in SYSTEMS:
                    ys = [val("clean", 0, s, "raw", g, metric)] + [val(kind, lv, s, "raw", g, metric) for lv in levels[kind]]
                    pts = [(x, y) for x, y in zip(xs, ys) if y is not None]
                    if pts:
                        ax.plot([p[0] for p in pts], [100 * p[1] for p in pts], color=COLORS[s], lw=2,
                                marker="o", ms=4, label=s)
                ax.set_title(f"{kind} — {g}", fontsize=10)
                ax.set_xlabel(UNITS[kind], fontsize=8)
                ax.grid(color="#e6e6e6", lw=0.6)
                ax.set_ylim(0, 100)
                for sp in ("top", "right"):
                    ax.spines[sp].set_visible(False)
        axes[0][0].set_ylabel(f"{label} (%)")
        handles, labels = axes[0][0].get_legend_handles_labels()
        fig.legend(handles, labels, loc="upper center", ncol=5, frameon=False)
        fig.suptitle(f"Experiment B: {label} vs perturbation severity (collapsed view; x = 0 is clean)", y=0.995)
        fig.tight_layout(rect=(0, 0, 1, 0.965))
        fig.savefig(f"{outdir}/{fname}", dpi=110)
        plt.close(fig)
    # trim vs raw for repo systems
    fig, axes = plt.subplots(1, 3, figsize=(15, 4.5), sharey=True)
    for ax, kind in zip(axes, ("overlap", "duration", "onset")):
        xs = [0] + levels[kind]
        for s in SYSTEMS[:3]:
            for v, ls in (("raw", "-"), ("trim", "--")):
                ys = [val("clean", 0, s, v, "ALL", "f1")] + [val(kind, lv, s, v, "ALL", "f1") for lv in levels[kind]]
                pts = [(x, y) for x, y in zip(xs, ys) if y is not None]
                if pts:
                    ax.plot([p[0] for p in pts], [100 * p[1] for p in pts], color=COLORS[s], ls=ls, lw=2,
                            marker="o", ms=4, label=f"{s} ({v})")
        ys = [val("clean", 0, "PathCover/soft", "raw", "ALL", "f1")] + [val(kind, lv, "PathCover/soft", "raw", "ALL", "f1") for lv in levels[kind]]
        pts = [(x, y) for x, y in zip(xs, ys) if y is not None]
        if pts:
            ax.plot([p[0] for p in pts], [100 * p[1] for p in pts], color=COLORS["PathCover/soft"], lw=2, marker="o", ms=4, label="PathCover/soft")
        ax.set_title(kind)
        ax.set_xlabel(UNITS[kind])
        ax.set_ylim(0, 100)
        ax.grid(color="#e6e6e6", lw=0.6)
        for sp in ("top", "right"):
            ax.spines[sp].set_visible(False)
    axes[0].set_ylabel("link F1 (%), all pieces")
    h, l = axes[0].get_legend_handles_labels()
    fig.legend(h, l, loc="upper center", ncol=4, frameon=False, fontsize=8)
    fig.tight_layout(rect=(0, 0, 1, 0.86))
    fig.savefig(f"{outdir}/trim_vs_raw.png", dpi=110)
    plt.close(fig)
    # markdown summary
    out = []
    out.append("Macro means over pieces, collapsed view. Cells: link F1 / membership (%). ALL = 160 pieces.\n")
    for g in ("chorales", "renaissance", "ALL"):
        out.append(f"\n### {g}\n")
        out.append("| Condition | " + " | ".join(f"`{s}`" for s in SYSTEMS) + " |")
        out.append("|" + "---|" * (len(SYSTEMS) + 1))
        conds = [("clean", 0)] + [(k, lv) for k in KINDS for lv in levels[k]] + [(f"combo-{c}", rep) for c in ("mild", "moderate", "severe") for rep in (0, 1)]
        for k, lv in conds:
            cells = []
            for s in SYSTEMS:
                f, m = val(k, lv, s, "raw", g, "f1"), val(k, lv, s, "raw", g, "memb")
                cells.append("—" if f is None else f"{100*f:.1f} / {100*m:.1f}")
            out.append(f"| {k} {lv} | " + " | ".join(cells) + " |")
    out.append("\n### Tail-trim preprocessing (repository separators), ALL pieces: link F1 raw → trim\n")
    out.append("| Condition | " + " | ".join(f"`{s}`" for s in SYSTEMS[:3]) + " |")
    out.append("|---|---|---|---|")
    for k, lv in [("clean", 0)] + [(k, lv) for k in ("onset", "duration", "overlap") for lv in levels[k]] + [(f"combo-{c}", 0) for c in ("mild", "moderate", "severe")]:
        cells = []
        for s in SYSTEMS[:3]:
            a, b = val(k, lv, s, "raw", "ALL", "f1"), val(k, lv, s, "trim", "ALL", "f1")
            cells.append("—" if a is None or b is None else f"{100*a:.1f} → {100*b:.1f}")
        out.append(f"| {k} {lv} | " + " | ".join(cells) + " |")
    out.append("\n### Swap and split rates (per reference link), ALL pieces, raw\n")
    out.append("| Condition | " + " | ".join(f"`{s}` swap/split" for s in SYSTEMS) + " |")
    out.append("|" + "---|" * (len(SYSTEMS) + 1))
    for k, lv in [("clean", 0), ("overlap", 50), ("onset", 40), ("duration", 0.5), ("spurious", 0.1), ("combo-moderate", 0)]:
        cells = []
        for s in SYSTEMS:
            a, b = val(k, lv, s, "raw", "ALL", "swap_rate"), val(k, lv, s, "raw", "ALL", "split_rate")
            cells.append("—" if a is None else f"{100*a:.1f} / {100*b:.1f}")
        out.append(f"| {k} {lv} | " + " | ".join(cells) + " |")
    open(f"{outdir}/summary.md", "w").write("\n".join(out) + "\n")
    print("\n".join(out))


if __name__ == "__main__":
    main(*sys.argv[1:])
