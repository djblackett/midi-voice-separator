"""Figures for V4 (static PNGs, light surface, reference palette slots 1-4 in fixed order).

fig1  precision-recall for deletion hypotheses on two held-out subsets, four evidence variants
fig2  oracle gain in onset+offset F1 per error category (export fidelity), Basic Pitch held-out
fig3  separation link F1: no repair / perfect repair / overlap trim / both, per held-out subset

Usage: python figures.py DEV_HYPS EVAL_HYPS DOWNSTREAM_SUMMARY.json SEP_OVERLAP.json OUTDIR
"""
import json
import os
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

import analyze as A

SURF, TEXT, TEXT2, GRID = "#ffffff", "#191919", "#666666", "#e6e6e6"
S = ["#257de0", "#f47230", "#00b894", "#f2a600"]
VARS = ["S-only (pattern support)", "symbolic: heuristics + H", "A-only (local audio)", "audio-assisted: + A"]
LABELS = ["Pattern support only", "Symbolic heuristics + context", "Local audio only", "Symbolic + pattern + audio"]


def style(ax):
    ax.set_facecolor(SURF)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color(GRID)
    ax.tick_params(colors=TEXT2, labelsize=9)
    ax.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)


def fig1(dev, ev, out):
    Hd, _ = A.load(dev); He, Ce = A.load(ev)
    Pd, P = A.pool(Hd), A.pool(He)
    subs = [("Synthetic pieces, held-out error families", lambda r: r["src"] == "synth" and r["cond"] == "heldout"),
            ("Basic Pitch transcriptions of held-out pieces", lambda r: r["src"] == "bp")]
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.6), facecolor=SURF)
    for ax, (title, sub) in zip(axes, subs):
        style(ax)
        n_err = A.counts(Ce, sub).get("spurious", 0)
        for k, (v, lab) in enumerate(zip(VARS, LABELS)):
            sc = A.score_variant(v, Pd, P)
            rs = [(r, s) for r, s in zip(P, sc) if sub(r) and r["kind"] == "delete"]
            rr, ss = A.dedupe([x[0] for x in rs], np.array([x[1] for x in rs]))
            pts = A.curve(rr, ss, n_err)
            rec = [p[2] for p in pts]; prec = [p[1] for p in pts]
            ax.plot(rec, prec, color=S[k], linewidth=2, label=lab)
        ax.axhline(0.9, color=TEXT2, linewidth=1, linestyle=(0, (4, 3)))
        ax.text(0.99, 0.905, "90% precision", color=TEXT2, fontsize=8, ha="right", va="bottom")
        ax.set_xlim(0, 1); ax.set_ylim(0, 1.02)
        ax.set_xlabel("Recall of spurious notes", color=TEXT, fontsize=10)
        ax.set_ylabel("Precision of deletions", color=TEXT, fontsize=10)
        ax.set_title(title, color=TEXT, fontsize=10.5, loc="left")
    axes[0].legend(frameon=False, fontsize=8.5, loc="lower left", labelcolor=TEXT)
    fig.suptitle("Deleting spurious notes: audio evidence is what reaches high precision (held-out test)",
                 color=TEXT, fontsize=12, x=0.01, ha="left")
    fig.tight_layout()
    fig.savefig(os.path.join(out, "fig1-delete-pr-heldout.png"), dpi=150, facecolor=SURF)


def fig2(summ, out):
    d = json.load(open(summ))["Basic Pitch held-out pieces"]
    base = d["none"]["onoff_f1"]
    cats = [("duration", "Wrong durations"), ("split", "Split notes"), ("missing", "Missing notes"), ("spurious", "Spurious notes"),
            ("merged", "Merged repeated notes"), ("octave", "Octave errors"), ("onset", "Late or early attacks")]
    vals = [(lab, d[f"oracle-{c}"]["onoff_f1"] - base) for c, lab in cats]
    vals.sort(key=lambda x: x[1])
    fig, ax = plt.subplots(figsize=(7.5, 3.8), facecolor=SURF)
    style(ax)
    ax.grid(True, axis="x", color=GRID); ax.grid(False, axis="y")
    y = np.arange(len(vals))
    ax.barh(y, [v for _, v in vals], color=S[0], height=0.6)
    for i, (_, v) in enumerate(vals):
        ax.text(v + 0.002, i, f"+{v:.3f}", va="center", fontsize=8.5, color=TEXT)
    ax.set_yticks(y); ax.set_yticklabels([l for l, _ in vals], color=TEXT, fontsize=9)
    ax.set_xlabel(f"Gain in onset+offset note F1 if this category were repaired perfectly (baseline {base:.3f})", color=TEXT, fontsize=9)
    ax.set_title("Which errors cost exported MIDI most: Basic Pitch, held-out pieces", color=TEXT, fontsize=11, loc="left")
    fig.tight_layout()
    fig.savefig(os.path.join(out, "fig2-oracle-gain-export.png"), dpi=150, facecolor=SURF)


def fig3(sep, out):
    d = json.load(open(sep))
    rows = [("synth|design", "Synthetic,\ndesign errors"), ("synth|heldout", "Synthetic,\nheld-out families"),
            ("bp|basicpitch", "Basic Pitch,\nheld-out pieces"), ("real+|design", "Held-out pieces,\ndesign errors"),
            ("real+|heldout", "Held-out pieces,\nheld-out families")]
    keys = [("none", "No repair"), ("oracle_all", "Perfect repair of every error"), ("trim", "Overlap trim only"),
            ("oracle_all_trim", "Perfect repair + overlap trim")]
    fig, ax = plt.subplots(figsize=(10, 4.2), facecolor=SURF)
    style(ax); ax.grid(False, axis="x")
    w = 0.19
    x = np.arange(len(rows))
    for k, (key, lab) in enumerate(keys):
        vals = [d[r][key] for r, _ in rows]
        ax.bar(x + (k - 1.5) * (w + 0.01), vals, width=w, color=S[k], label=lab)
    ax.set_xticks(x); ax.set_xticklabels([l for _, l in rows], color=TEXT, fontsize=8.5)
    ax.set_ylabel("Separation link F1 (V2 PathCover/strict)", color=TEXT, fontsize=9)
    ax.set_ylim(0, 1)
    ax.legend(frameon=False, fontsize=8.5, ncol=4, loc="upper left", labelcolor=TEXT)
    ax.set_title("Separation is limited by small note overlaps more than by note errors", color=TEXT, fontsize=11, loc="left")
    fig.tight_layout()
    fig.savefig(os.path.join(out, "fig3-separation-overlap.png"), dpi=150, facecolor=SURF)


if __name__ == "__main__":
    dev, ev, summ, sep, out = sys.argv[1:6]
    os.makedirs(out, exist_ok=True)
    fig2(summ, out)
    fig3(sep, out)
    fig1(dev, ev, out)
