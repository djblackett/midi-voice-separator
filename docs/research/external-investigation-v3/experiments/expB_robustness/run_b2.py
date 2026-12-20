"""Experiment B2: does a beat-relative interpretation layer rescue the hard-monophony separators?

Assumes the V2 initial target: a reliable tempo map. Variant `quant` snaps onsets and offsets of the
copy given to the separator to a 1/16-note grid (120 ticks); `quant+trim` additionally applies
run_b.tail_trim. Also adds finer onset-jitter levels (2 and 5 ms) to locate the failure threshold.
Scoring always uses the unquantized observations and the original correspondence.
Run: python3 -I run_b2.py PIECES LAB OUTDIR [workers]
"""
import json
import os
import sys
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "expA_real_corpus"))
import perturb  # noqa: E402
import run_b  # noqa: E402
from run import run_lab  # noqa: E402

GRID = 120


def quantize(notes):
    out = []
    for n in notes:
        s = int(round(n[0] / GRID)) * GRID
        e = int(round(n[1] / GRID)) * GRID
        if e <= s:
            e = s + GRID
        out.append([s, e] + list(n[2:]))
    # one sounding note per pitch again after snapping
    fixed = run_b.render([{"s": o[0], "e": o[1], "p": o[2], "ref": o[5], "frag": o[6]} for o in out])
    return fixed


def conditions():
    cs = [("clean", 0, {}, 0)]
    for lv in (2, 5, 10, 20, 40, 80):
        cs.append(("onset", lv, {"onset": lv}, 0))
    for lv in (0.1, 0.25, 0.5):
        cs.append(("duration", lv, {"duration": lv}, 0))
    for lv in (25, 50, 100):
        cs.append(("overlap", lv, {"overlap": lv}, 0))
    for name in ("mild", "moderate", "severe"):
        cs.append((f"combo-{name}", 0, perturb.COMBOS[name], 0))
    return cs


def run_condition(args):
    cond, pieces, lab = args
    kind, level, settings, rep = cond
    rendered = [run_b.render(perturb.apply(p["events"], p["id"], settings, rep)[0]) for p in pieces]
    variants = [("quant", [quantize(r) for r in rendered])]
    variants.append(("quant+trim", [run_b.tail_trim(q) for q in variants[0][1]]))
    if kind == "onset" and level in (2, 5):
        variants += [("raw", rendered), ("trim", [run_b.tail_trim(r) for r in rendered])]
    rows = []
    for variant, inputs in variants:
        outs = []
        lab_in = [[o[:5] for o in r] for r in inputs]
        for k in range(0, len(lab_in), 20):
            outs += run_lab(lab, lab_in[k:k + 20])
        for p, r_notes, inp, (events, outputs) in zip(pieces, rendered, inputs, outs):
            base = {"id": p["id"], "corpus": p["corpus"], "kind": kind, "level": level, "rep": rep, "variant": variant}
            # the separator saw `inp`; labels are carried back to r_notes by position when the
            # note count is unchanged, otherwise through each input note's (ref, frag) identity
            for name, vids, _ in outputs:
                if name not in run_b.MAIN:
                    continue
                labels = run_b.lab_map(inp, events, vids)
                if labels is None:
                    rows.append(dict(base, system=name, error="roundtrip"))
                    continue
                if len(inp) == len(r_notes):
                    scored_notes = [list(r[:5]) + list(q[5:7]) for r, q in zip(r_notes, inp)]
                else:
                    scored_notes = inp
                rows.append(dict(base, system=name, **run_b.score(scored_notes, labels, p["events"], set())))
            if variant in ("quant", "raw"):
                for nm, soft in (("PathCover/strict", False), ("PathCover/soft", True)):
                    labels = run_b.path_cover(inp, soft=soft)
                    sn = ([list(r[:5]) + list(q[5:7]) for r, q in zip(r_notes, inp)]
                          if len(inp) == len(r_notes) else inp)
                    rows.append(dict(base, system=nm, **run_b.score(sn, labels, p["events"], set())))
    return rows


def main(pieces_path, lab, outdir, workers="1"):
    os.makedirs(outdir, exist_ok=True)
    pieces = run_b.select([json.loads(l) for l in open(pieces_path)])
    with Pool(int(workers)) as pool, open(f"{outdir}/rows.jsonl", "w") as fh:
        for rows in pool.imap_unordered(run_condition, [(c, pieces, lab) for c in conditions()]):
            for r in rows:
                fh.write(json.dumps(r) + "\n")
            fh.flush()
            print("done", rows[0]["kind"], rows[0]["level"], len(rows), flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
