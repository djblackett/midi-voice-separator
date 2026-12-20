"""Experiment 2: independent evidence and confirmation bias.

Reads the hypothesis rows written by gen_hyps.py and reports
  1. guarded vs unguarded pattern repair (variant and delete guards on/off),
  2. whether the confidence that two occurrences are related predicts whether a difference
     between them is an error (it should not be enough),
  3. single confirmed occurrence vs consensus, per kind, including the clean condition where
     every difference is a deliberate variation or expressive timing,
  4. how often a confident match proposes a wrong repair on a deliberate variation.

Usage: python exp2.py HYPS.jsonl OUTPREFIX
"""
import json
import sys
from collections import Counter, defaultdict

from v4lib import REPAIRS


def effective(h):
    if h["kind"] in ("retime", "duration"):
        h["ok"] = bool(h["ok"]) and h["truth_kind"] == [REPAIRS[h["kind"]]]
    return h


def main():
    path, out = sys.argv[1], sys.argv[2]
    rows = [effective(r) for r in map(json.loads, open(path)) if r["t"] == "hyp" and r["set"] != "baseline"]
    res = {}
    L = ["# Experiment 2: independent evidence and confirmation bias", ""]

    # 1. guards
    L += ["## 1. Pattern repair with and without the guards", "",
          "The variant guard refuses an insert when a note one or two semitones away already fills the slot;",
          "the delete guard refuses a delete unless the extra note also looks like an overtone, a duplicate",
          "or a very short fragment. Pattern support alone, every hypothesis accepted.", "",
          "| material | condition | run | kind | hyps | correct | precision | false corrections | on variations |",
          "| --- | --- | --- | --- | --: | --: | --: | --: | --: |"]
    g = defaultdict(lambda: Counter())
    for r in rows:
        if r["sub"] in ("consensus", "consensus-noguard"):
            k = (r["src"], r["cond"], r["sub"], r["kind"])
            g[k]["n"] += 1; g[k]["ok"] += r["ok"]; g[k]["fc"] += (r["fc"] and not r["ok"]); g[k]["var"] += (r["on_var"] and not r["ok"])
    res["guards"] = {"|".join(k): dict(v) for k, v in g.items()}
    for k in sorted(g):
        v = g[k]
        if k[3] in ("insert", "delete"):
            L.append(f"| {k[0]} | {k[1]} | {k[2]} | {k[3]} | {v['n']} | {v['ok']} | {100 * v['ok'] / max(1, v['n']):.1f} | {v['fc']} | {v['var']} |")
    L.append("")

    # 2. relatedness vs error
    L += ["## 2. Does a stronger match mean the difference is an error?", "",
          "Guarded consensus hypotheses, binned by how strongly the two windows matched (match score) and by",
          "whether the match beat the per-piece chance check (related = 1: no hits on shuffled copies).", "",
          "| material | related | match bin | hyps | correct | precision |", "| --- | --- | --- | --: | --: | --: |"]
    b = defaultdict(Counter)
    for r in rows:
        if r["sub"] != "consensus" or r["cond"] == "clean":
            continue
        m = r["f"]["match"]
        mb = "<0.6" if m < 0.6 else "0.6-0.8" if m < 0.8 else "0.8-0.9" if m < 0.9 else ">=0.9"
        k = (r["src"], r["f"]["related"], mb)
        b[k]["n"] += 1; b[k]["ok"] += r["ok"]
    order = {"<0.6": 0, "0.6-0.8": 1, "0.8-0.9": 2, ">=0.9": 3}
    for k in sorted(b, key=lambda k: (k[0], k[1], order[k[2]])):
        v = b[k]
        L.append(f"| {k[0]} | {k[1]} | {k[2]} | {v['n']} | {v['ok']} | {100 * v['ok'] / v['n']:.1f} |")
    res["match_bins"] = {"|".join(map(str, k)): dict(v) for k, v in b.items()}
    L.append("")

    # 3. confirmed vs paired consensus per kind
    L += ["## 3. One musician-confirmed occurrence vs consensus on the same figures, per kind", "",
          "| material | condition | set | kind | hyps | correct | precision | on variations | on expressive timing |",
          "| --- | --- | --- | --- | --: | --: | --: | --: | --: |"]
    c = defaultdict(Counter)
    for r in rows:
        if r["set"] in ("confirmed", "consensus-paired"):
            k = (r["src"], r["cond"], r["set"], r["kind"])
            c[k]["n"] += 1; c[k]["ok"] += r["ok"]; c[k]["var"] += (r["on_var"] and not r["ok"]); c[k]["expr"] += (r["on_expr"] and not r["ok"])
    for k in sorted(c):
        v = c[k]
        L.append(f"| {k[0]} | {k[1]} | {k[2]} | {k[3]} | {v['n']} | {v['ok']} | {100 * v['ok'] / v['n']:.1f} | {v['var']} | {v['expr']} |")
    res["confirmed"] = {"|".join(k): dict(v) for k, v in c.items()}
    L.append("")

    # 4. confident match, wrong repair
    L += ["## 4. Confident matches that propose a wrong repair", "",
          "Consensus: hypotheses whose windows passed the chance check (related = 1) with match >= 0.9.",
          "Confirmed: every hypothesis toward a confirmed occurrence (all passed the chance check).",
          "'wrong' counts all incorrect proposals; the last two columns count those that would undo a",
          "deliberate variation or expressive timing.", "",
          "| material | set | kind | confident hyps | wrong | on variations | on expressive timing |",
          "| --- | --- | --- | --: | --: | --: | --: |"]
    d = defaultdict(Counter)
    for r in rows:
        if r["sub"] in ("consensus",) or r["set"] == "confirmed":
            if r["f"]["related"] == 1.0 and (r["f"]["match"] >= 0.9 or r["set"] == "confirmed"):
                k = (r["src"], r["set"], r["kind"])
                d[k]["n"] += 1; d[k]["bad"] += (not r["ok"]); d[k]["var"] += (r["on_var"] and not r["ok"]); d[k]["expr"] += (r["on_expr"] and not r["ok"])
    for k in sorted(d):
        v = d[k]
        L.append(f"| {k[0]} | {k[1]} | {k[2]} | {v['n']} | {v['bad']} | {v['var']} | {v['expr']} |")
    res["confident_wrong"] = {"|".join(k): dict(v) for k, v in d.items()}
    json.dump(res, open(out + ".json", "w"), indent=1)
    open(out + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
