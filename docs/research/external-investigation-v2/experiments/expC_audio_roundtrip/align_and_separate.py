"""Experiment C, step 2: align transcriptions to their known-source scores, profile the transcription
errors, and decompose separation loss into detection, timing and spurious/pitch components.

Alignment (each step only uses notes left unmatched by the previous steps):
  1. match      same pitch, |onset difference| <= 50 ms; optimal one-to-one by onset distance
  2. octave     pitch differs by exactly 12 or 24, |onset difference| <= 50 ms
  3. fragment   same pitch as a matched reference note, onset inside that note's span (a split)
  4. merged     unmatched reference note whose onset is covered by a transcribed note of the same
                pitch already matched to the previous same-pitch reference note
  5. spurious   remaining transcribed notes ("harmonic" if 12/19/24 semitones above a sounding
                reference note at its onset)
  6. missing    remaining reference notes
Ladder of inputs to the separators (all scored against the same reference notes):
  L0 clean     the reference excerpt
  L1 detect    reference notes that the transcriber detected (matched or octave), reference
               timing and pitch: isolates missing/merged notes
  L2 timing    same notes, transcribed onset/offset, reference pitch: adds timing error
  L3 full      the complete transcription with correspondence: adds octave, split and spurious
Run: python3 -I align_and_separate.py TRANS_JSONL LAB OUT_DIR
"""
import json
import os
import sys
from collections import Counter, defaultdict
from statistics import mean, median, pstdev

import numpy as np
from scipy.optimize import linear_sum_assignment

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "expB_robustness"))
sys.path.insert(0, os.path.join(HERE, "..", "expA_real_corpus"))
from run import run_lab  # noqa: E402
from run_b import MAIN, lab_map, path_cover, render, score, tail_trim  # noqa: E402

TPS = 960.0  # ticks per second at 120 qpm, PPQ 480
TOL = 0.050 * TPS


def align(ref, trans):
    tr = [[a * TPS, b * TPS, p, v] for a, b, p, v in trans]
    n, m = len(ref), len(tr)
    kind_t = [None] * m  # (category, ref index, frag)
    ref_obs = {}
    # 1 and 2: optimal matching within tolerance, exact pitch first then octave
    for cat, ok in (("match", lambda a, b: a == b), ("octave", lambda a, b: abs(a - b) in (12, 24))):
        free_r = [i for i in range(n) if i not in ref_obs]
        free_t = [j for j in range(m) if kind_t[j] is None]
        if not free_r or not free_t:
            continue
        big = 1e9
        cost = np.full((len(free_r), len(free_t)), big)
        for a, i in enumerate(free_r):
            for b, j in enumerate(free_t):
                d = abs(tr[j][0] - ref[i][0])
                if d <= TOL and ok(tr[j][2], ref[i][2]):
                    cost[a, b] = d
        ra, cb = linear_sum_assignment(cost)
        for a, b in zip(ra, cb):
            if cost[a, b] < big:
                i, j = free_r[a], free_t[b]
                kind_t[j] = (cat, i, 0)
                ref_obs[i] = (cat, j)
    # 3 fragments
    frag_count = Counter()
    for j in range(m):
        if kind_t[j] is not None:
            continue
        for i, (cat, jj) in ref_obs.items():
            s, e, p, part = ref[i]
            if tr[j][2] == tr[jj][2] and s + TOL < tr[j][0] < e:
                frag_count[i] += 1
                kind_t[j] = ("fragment", i, frag_count[i])
                break
    # 4 merged
    merged = set()
    by_pitch_part = defaultdict(list)
    for i, (s, e, p, part) in enumerate(ref):
        by_pitch_part[(p, part)].append(i)
    for idx in by_pitch_part.values():
        idx.sort(key=lambda i: ref[i][0])
        for a, b in zip(idx, idx[1:]):
            if b in ref_obs or a not in ref_obs:
                continue
            j = ref_obs[a][1]
            if tr[j][0] <= ref[b][0] < tr[j][1] and tr[j][2] == ref[b][2]:
                merged.add(b)
    # 5 spurious
    for j in range(m):
        if kind_t[j] is None:
            sounding = [p for s, e, p, part in ref if s <= tr[j][0] < e]
            harm = any(tr[j][2] - p in (12, 19, 24) for p in sounding)
            kind_t[j] = ("spurious-harmonic" if harm else "spurious-other", None, 0)
    missing = [i for i in range(n) if i not in ref_obs and i not in merged]
    return tr, kind_t, ref_obs, merged, missing


def profile(ref, tr, kind_t, ref_obs, merged, missing):
    c = Counter(k[0] for k in kind_t)
    on = [(tr[j][0] - ref[i][0]) / TPS * 1000 for i, (cat, j) in ref_obs.items()]
    dr = [np.log2(max(1e-3, (tr[j][1] - tr[j][0])) / (ref[i][1] - ref[i][0])) for i, (cat, j) in ref_obs.items()]
    # overlap between consecutive reference notes of one part, measured on their transcriptions
    parts = defaultdict(list)
    for i, r in enumerate(ref):
        parts[r[3]].append(i)
    ov = []
    for idx in parts.values():
        idx.sort(key=lambda i: ref[i][0])
        for a, b in zip(idx, idx[1:]):
            if a in ref_obs and b in ref_obs and ref[b][0] - ref[a][1] < 1:  # legato in the score
                ov.append((tr[ref_obs[a][1]][1] - tr[ref_obs[b][1]][0]) / TPS * 1000)
    return {"ref": len(ref), "trans": len(tr), "matched": c["match"], "octave": c["octave"],
            "fragments": c["fragment"], "spurious_harmonic": c["spurious-harmonic"],
            "spurious_other": c["spurious-other"], "merged": len(merged), "missing": len(missing),
            "onset_ms_mean": mean(on) if on else None, "onset_ms_sd": pstdev(on) if on else None,
            "onset_ms_abs_median": median(map(abs, on)) if on else None,
            "dur_log2_mean": mean(dr) if dr else None, "dur_log2_sd": pstdev(dr) if dr else None,
            "legato_overlap_ms_median": median(ov) if ov else None,
            "legato_overlap_share_positive": mean(x > 0 for x in ov) if ov else None}


def ladders(ref, tr, kind_t, ref_obs):
    det = sorted(ref_obs)
    L0 = [{"s": s, "e": e, "p": p, "ref": i, "frag": 0} for i, (s, e, p, part) in enumerate(ref)]
    L1 = [dict(L0[i]) for i in det]
    L2 = [{"s": tr[ref_obs[i][1]][0], "e": tr[ref_obs[i][1]][1], "p": ref[i][2], "ref": i, "frag": 0} for i in det]
    L3 = [{"s": t[0], "e": t[1], "p": t[2], "ref": k[1], "frag": k[2]} for t, k in zip(tr, kind_t)]
    return {"L0-clean": L0, "L1-detect": L1, "L2-timing": L2, "L3-full": L3}


def main(trans_path, lab, outdir):
    os.makedirs(outdir, exist_ok=True)
    items = [json.loads(l) for l in open(trans_path)]
    profiles, rows = [], []
    inputs, keys = [], []
    for it in items:
        ref = it["ref"]
        tr, kind_t, ref_obs, merged, missing = align(ref, it["trans"])
        pr = dict(profile(ref, tr, kind_t, ref_obs, merged, missing), id=it["id"], corpus=it["corpus"], timbre=it["timbre"])
        profiles.append(pr)
        for lname, obs in ladders(ref, tr, kind_t, ref_obs).items():
            notes = render(obs)
            for variant, inp in (("raw", notes), ("trim", tail_trim(notes))):
                inputs.append([o[:5] for o in inp])
                keys.append((it, lname, variant, notes, inp))
    outs = []
    for k in range(0, len(inputs), 20):
        outs += run_lab(lab, inputs[k:k + 20])
    for (it, lname, variant, notes, inp), (events, outputs) in zip(keys, outs):
        base = {"id": it["id"], "corpus": it["corpus"], "timbre": it["timbre"], "ladder": lname, "variant": variant}
        for name, vids, _ in outputs:
            if name in MAIN:
                labels = lab_map(inp, events, vids)
                if labels is not None:
                    rows.append(dict(base, system=name, **score(notes, labels, it["ref"], set())))
        if variant == "raw":
            for nm, soft in (("PathCover/strict", False), ("PathCover/soft", True)):
                rows.append(dict(base, system=nm, **score(notes, path_cover(notes, soft=soft), it["ref"], set())))
    json.dump(profiles, open(f"{outdir}/profiles.json", "w"), indent=1)
    with open(f"{outdir}/rows.jsonl", "w") as fh:
        for r in rows:
            fh.write(json.dumps(r) + "\n")
    # summary
    print("## Transcription error profile (Basic Pitch 0.4.0, synthetic audio)\n")
    for timbre in ("piano", "choir"):
        ps = [p for p in profiles if p["timbre"] == timbre]
        R = sum(p["ref"] for p in ps)
        tot = lambda k: sum(p[k] for p in ps)
        print(f"- **{timbre}** ({len(ps)} excerpts, {R} reference notes, {tot('trans')} transcribed): "
              f"matched {100*tot('matched')/R:.1f}%, octave {100*tot('octave')/R:.1f}%, merged {100*tot('merged')/R:.1f}%, "
              f"missing {100*tot('missing')/R:.1f}% of reference notes; fragments {100*tot('fragments')/R:.1f}%, "
              f"harmonic ghosts {100*tot('spurious_harmonic')/R:.1f}%, other spurious {100*tot('spurious_other')/R:.1f}% "
              f"(per reference note). Onset error median |{median([p['onset_ms_abs_median'] for p in ps]):.1f}| ms, "
              f"mean sd {mean([p['onset_ms_sd'] for p in ps]):.1f} ms; duration log2 ratio mean "
              f"{mean([p['dur_log2_mean'] for p in ps]):+.2f} (sd {mean([p['dur_log2_sd'] for p in ps]):.2f}); "
              f"legato pairs overlapping after transcription {100*mean([p['legato_overlap_share_positive'] for p in ps if p['legato_overlap_share_positive'] is not None]):.0f}%, "
              f"median overlap {median([p['legato_overlap_ms_median'] for p in ps if p['legato_overlap_ms_median'] is not None]):.0f} ms.")
    print("\n## Separation along the ladder (macro over excerpts; link F1 / membership, %)\n")
    systems = MAIN + ["PathCover/strict", "PathCover/soft"]
    for timbre in ("piano", "choir"):
        print(f"\n### {timbre}\n")
        print("| System | variant | " + " | ".join(["L0-clean", "L1-detect", "L2-timing", "L3-full"]) + " |")
        print("|---|---|---|---|---|---|")
        for sysname in systems:
            for variant in ("raw", "trim"):
                cells = []
                for L in ("L0-clean", "L1-detect", "L2-timing", "L3-full"):
                    sub = [r for r in rows if r["timbre"] == timbre and r["system"] == sysname
                           and r["variant"] == variant and r["ladder"] == L and r["f1"] is not None]
                    cells.append(f"{100*mean(r['f1'] for r in sub):.1f} / {100*mean(r['memb'] for r in sub):.1f}" if sub else "—")
                if any(c != "—" for c in cells):
                    print(f"| `{sysname}` | {variant} | " + " | ".join(cells) + " |")


if __name__ == "__main__":
    main(*sys.argv[1:])
