"""Summarise downstream.py rows: per subset and policy, mean export F1s and separation link F1,
pooled QBE recall/precision/correspondence accuracy, summed residual errors, false corrections
and repair debt; plus the oracle per-category gains used to prioritise repair work.

Usage: python summ_downstream.py ROWS.jsonl OUTPREFIX
"""
import json
import sys
from collections import defaultdict

import numpy as np

SUBSETS = [("synth design", lambda r: r["src"] == "synth" and r["cond"] == "design"),
           ("synth held-out families", lambda r: r["src"] == "synth" and r["cond"] == "heldout"),
           ("synth clean (variations only)", lambda r: r["src"] == "synth" and r["cond"] == "clean"),
           ("Basic Pitch held-out pieces", lambda r: r["src"] == "bp"),
           ("held-out pieces, design corruption", lambda r: r["src"] == "real+" and r["cond"] == "design"),
           ("held-out pieces, held-out families", lambda r: r["src"] == "real+" and r["cond"] == "heldout")]
ORDER = ["none", "preprocess", "symbolic", "symbolic+pattern", "audio-assisted", "recommended",
         "oracle-spurious", "oracle-octave", "oracle-split", "oracle-merged", "oracle-onset", "oracle-duration",
         "oracle-missing", "oracle-all"]


def agg(rs):
    m = lambda k: float(np.mean([r[k] for r in rs if r[k] is not None])) if any(r[k] is not None for r in rs) else None
    q = [r["qbe"] for r in rs if r["qbe"]]
    occ = sum(x["occ"] for x in q)
    rec = sum(x["recall"] * x["occ"] for x in q) / occ if occ else None
    prec = [x["precision"] for x in q if x["precision"] is not None]
    ca = [x["corr_acc"] for x in q if x["corr_acc"] is not None]
    return {"cases": len(rs), "note_f1": m("note_f1"), "onoff_f1": m("onoff_f1"), "link_f1": m("link_f1"),
            "qbe_recall": rec, "qbe_occ": occ, "qbe_precision": float(np.mean(prec)) if prec else None,
            "corr_acc": float(np.mean(ca)) if ca else None,
            "accepted": sum(r["accepted"] or 0 for r in rs), "false_corrections": sum(r["false_corrections"] or 0 for r in rs),
            "residual": sum(r["residual"] for r in rs), "debt": sum(r["debt"] for r in rs)}


def main():
    rows = [json.loads(l) for l in open(sys.argv[1])]
    out = sys.argv[2]
    T = [r for r in rows if r["policy"] == "_timing"]
    R = [r for r in rows if r["policy"] != "_timing"]
    res = {}
    f = lambda x, d=3: "–" if x is None else f"{x:.{d}f}"
    L = ["# Experiment 3: downstream effects of repair (held-out cases)", "",
         "Export F1 uses mir_eval's default tolerances (onset 50 ms; offset max(50 ms, 20% of the reference",
         "duration); exact pitch) with greedy one-to-one matching, not mir_eval itself. Link F1 is V2's",
         "PathCover/strict separation. QBE recall is pooled over reference occurrences of exactly repeating",
         "4-quarter figures; correspondence accuracy is the share of matched note pairs that pair the right",
         "reference notes. Debt = residual errors + 2 x accepted false corrections (a model, not a user study).", ""]
    for lab, sub in SUBSETS:
        rs = [r for r in R if sub(r)]
        if not rs:
            continue
        L += [f"## {lab}", "",
              "| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |",
              "| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |"]
        res[lab] = {}
        for pol in ORDER:
            pr = [r for r in rs if r["policy"] == pol]
            if not pr:
                continue
            a = agg(pr)
            res[lab][pol] = a
            acc = "–" if pol in ("none",) or pol.startswith("oracle") or pol == "preprocess" else str(a["accepted"])
            fc = "–" if pol.startswith("oracle") or pol in ("none", "preprocess") else str(a["false_corrections"])
            L.append(f"| {pol} | {acc} | {fc} | {f(a['note_f1'])} | {f(a['onoff_f1'])} | {f(a['link_f1'])} | {f(a['qbe_recall'], 2)} | "
                     f"{f(a['qbe_precision'], 2)} | {f(a['corr_acc'], 2)} | {a['residual']} | {a['debt']} |")
        base = res[lab]["none"]
        L += ["", "Oracle gain over no repair (prioritisation): change in each measure when one category is",
              "repaired perfectly.", "",
              "| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |", "| --- | --: | --: | --: | --: | --: |"]
        for cat in ("spurious", "octave", "split", "merged", "onset", "duration", "missing"):
            a = res[lab].get(f"oracle-{cat}")
            if not a:
                continue
            d = lambda k: None if a[k] is None or base[k] is None else a[k] - base[k]
            L.append(f"| {cat} | {f(d('note_f1'))} | {f(d('onoff_f1'))} | {f(d('link_f1'))} | {f(d('qbe_recall'), 2)} | {a['residual'] - base['residual']} |")
        L.append("")
    # timing
    L += ["## Cost", "", "| material | cases | mean audio (s) | hypotheses per case | hypothesis generation (s) | features incl. local audio (s) | audio samples read / audio length |",
          "| --- | --: | --: | --: | --: | --: | --: |"]
    by = defaultdict(list)
    for t in T:
        by[t["src"]].append(t)
    res["_timing"] = {}
    for src, ts in sorted(by.items()):
        a = {"cases": len(ts), "audio_sec": np.mean([t["audio_sec"] for t in ts]), "hyps": np.mean([t["hyps"] for t in ts]),
             "secs_hyp": np.mean([t["secs_hyp"] for t in ts]), "secs_feat": np.mean([t["secs_feat_audio"] for t in ts]),
             "ratio": np.mean([t["audio_samples_read"] / (t["audio_sec"] * 22050) for t in ts])}
        res["_timing"][src] = {k: float(v) for k, v in a.items()}
        L.append(f"| {src} | {a['cases']} | {a['audio_sec']:.1f} | {a['hyps']:.0f} | {a['secs_hyp']:.2f} | {a['secs_feat']:.2f} | {a['ratio']:.1f} |")
    json.dump(res, open(out + ".json", "w"), indent=1)
    open(out + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
