"""Summarize Q1 rows: operating points, per-kind recall, decoys, correspondence, latency."""
import collections
import json
import statistics
import sys

import score


def load(p):
    return [json.loads(l) for l in open(p)]


def group_key(r):
    if r["tex"] == "poly":
        return f"poly v{r['voices']}" + ("+fill" if r["fill"] else "")
    if r["tex"] == "poly-trunc":
        return f"trunc L{r['trunc']}"
    return r["tex"]


def summarize(R):
    G = collections.defaultdict(list)
    for r in R:
        G[(group_key(r), r["method"])].append(r)
    table = []
    for (g, m), rs in sorted(G.items()):
        rows = [x for r in rs for x in r["rows"]]
        npos = sum(r["n_pos"] for r in rs)
        mins = sum(r["minutes"] for r in rs)
        cur = score.pr_curve(rows, npos)
        op = score.operating_points(cur, mins)
        kinds = collections.Counter(k for r in rs for k in r["pos_kinds"])
        found = collections.Counter(x["kind"] for x in rows if x["label"] == "tp")
        rel = collections.Counter(k for r in rs for k in r["rel_kinds"])
        relf = collections.Counter(x["kind"] for x in rows if x["label"] == "related")
        dec = sum(1 for x in rows if x["label"] == "decoy")
        fp = sum(1 for x in rows if x["label"] == "fp")
        pairp = [x["pair_p"] for x in rows if x["label"] == "tp" and x["pair_p"] is not None]
        notep = [x["note_p"] for x in rows if x["label"] == "tp"]
        noter = [x["note_r"] for x in rows if x["label"] == "tp"]
        lat = sorted(r["latency_s"] for r in rs)
        table.append({
            "group": g, "method": m, "cases": len(rs), "positives": npos,
            "maxF1": op["maxF1"][0], "P@maxF1": op["maxF1"][1], "R@maxF1": op["maxF1"][2],
            "R@P90": op["R@P90"], "R@P95": op["R@P95"],
            "recall_any": (op["final"][3] / npos) if cur else 0.0,
            "precision_any": (op["final"][1]) if cur else 0.0,
            "decoy_hits": dec, "other_fp": fp, "FP/min_any": op.get("FP/min@all", 0.0),
            "note_P": statistics.mean(notep) if notep else None, "note_R": statistics.mean(noter) if noter else None,
            "pair_P": statistics.mean(pairp) if pairp else None,
            "lat_med_ms": 1000 * lat[len(lat) // 2], "lat_p95_ms": 1000 * lat[int(0.95 * (len(lat) - 1))],
            "kind_recall": {k: found[k] / kinds[k] for k in kinds},
            "related_found": {k: relf[k] / rel[k] for k in rel},
            "notes_med": statistics.median(r["n_notes"] for r in rs),
            "index_ms_med": 1000 * statistics.median(r["index_s"] for r in rs),
            "index_entries_med": statistics.median(r["index_entries"] for r in rs),
            "index_peak_kb_med": statistics.median(r["index_peak_bytes"] for r in rs) / 1024,
        })
    return table


def fmt(x, d=1):
    return "–" if x is None else f"{100 * x:.{d}f}"


def main():
    R = load(sys.argv[1])
    T = summarize(R)
    out = sys.argv[2]
    json.dump(T, open(out + ".json", "w"), indent=1)
    L = ["# Q1 synthetic QBE summary", "",
         "Micro-averaged over cases. `any` = every returned match (no threshold). R@P90/95 = highest recall at a score",
         "threshold whose precision is at least 90/95%. Decoys are planted hard negatives; 'other FP' are chance matches.",
         "Percentages except latency (ms) and FP/min (false positives per minute at 120 qpm, no threshold).", ""]
    L.append("| group | method | maxF1 | R@P90 | R@P95 | recall any | prec any | decoys | other FP | FP/min | note P | pair P | latency med / p95 ms |")
    L.append("| --- | --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |")
    for t in T:
        L.append(f"| {t['group']} | {t['method']} | {fmt(t['maxF1'])} | {fmt(t['R@P90'])} | {fmt(t['R@P95'])} | {fmt(t['recall_any'])} | {fmt(t['precision_any'])} | {t['decoy_hits']} | {t['other_fp']} | {t['FP/min_any']:.2f} | {fmt(t['note_P'])} | {fmt(t['pair_P'])} | {t['lat_med_ms']:.1f} / {t['lat_p95_ms']:.1f} |")
    L += ["", "## Recall by transformation (any returned match), poly v4", ""]
    kinds = ["exact", "chrom", "dia", "aug", "rhythm_var", "ornament", "missing", "octave"]
    L.append("| method | " + " | ".join(kinds) + " | inversion | retrograde |")
    L.append("| --- |" + " --: |" * (len(kinds) + 2))
    for t in T:
        if t["group"] != "poly v4":
            continue
        kr = t["kind_recall"]; rf = t["related_found"]
        L.append(f"| {t['method']} | " + " | ".join(fmt(kr.get(k), 0) for k in kinds) + f" | {fmt(rf.get('inversion'), 0)} | {fmt(rf.get('retrograde'), 0)} |")
    L += ["", "## Chordal and arpeggio textures by kind (any returned match)", ""]
    for g, ks in (("chordal", ["exact", "voicing", "dia"]), ("arpeggio", ["arp_same", "arp_shift"])):
        L.append(f"| {g} method | " + " | ".join(ks) + " | arp_quality (related) |")
        L.append("| --- |" + " --: |" * (len(ks) + 1))
        for t in T:
            if t["group"] == g:
                L.append(f"| {t['method']} | " + " | ".join(fmt(t['kind_recall'].get(k), 0) for k in ks) + f" | {fmt(t['related_found'].get('arp_quality'), 0)} |")
        L.append("")
    L += ["## Index cost (median per piece)", "", "| group | notes | index build ms | fingerprint entries | peak KiB |", "| --- | --: | --: | --: | --: |"]
    seen = set()
    for t in T:
        if t["group"] in seen:
            continue
        seen.add(t["group"])
        L.append(f"| {t['group']} | {t['notes_med']:.0f} | {t['index_ms_med']:.1f} | {t['index_entries_med']:.0f} | {t['index_peak_kb_med']:.0f} |")
    open(out + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
