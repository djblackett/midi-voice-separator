"""Q2: query-by-example on JKU-PDD (collapsed polyphony, staff labels never used).

For every annotated pattern with >= 2 occurrences, the prototype (occ1) is the musician's
selection and every other occurrence is a target. Notes with identical (onset, pitch) are
merged before matching (collapsed MIDI cannot distinguish them).

Also runs perturbed variants of the text (V2 perturbation families) when PERTURB is given.
Usage: python run_q2.py JKU_GROUNDTRUTH OUT.jsonl [perturb-spec ...]
  perturb-spec: clean | onset:20 | overlap:50 | duration:0.25 | missing:0.05 | spurious:0.05 |
                octave:0.03 | split:0.05 | merge:0.5 | mild | moderate
"""
import json
import os
import sys
import time
from multiprocessing import Pool

import numpy as np

import jku
import qbe
import score

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "experiments", "expB_robustness"))
import perturb  # noqa: E402  (V2 perturbation generator, unchanged)

QPM = 120.0  # 1 quarter = 500 ms for physical-time perturbations
METHODS = ["M1-exact", "M2-transposed", "M3-tolerant", "M4-align", "M5-hybrid", "M5c-hybrid-calibrated", "M5s-hybrid-scale"]
M4_MAX_QUERY = 48


def run_method(name, P, q, ti, fp, eps):
    if name == "M1-exact":
        return qbe.m_exact(P, q, False, tol=eps if eps > qbe.TICK else qbe.TICK, index=ti)
    if name == "M2-transposed":
        return qbe.m_exact(P, q, True, tol=eps if eps > qbe.TICK else qbe.TICK, index=ti)
    if name == "M3-tolerant":
        return qbe.m_tolerant(P, q, eps=eps, min_frac=0.6, index=ti)
    if name == "M4-align":
        if len(q) > M4_MAX_QUERY:
            return None
        return qbe.m_align(P, q, max_cost=0.6 * len(q))
    if name == "M5-hybrid":
        return qbe.m_hybrid(P, q, eps=eps, min_frac=0.6, fp=fp, index=ti)
    if name == "M5c-hybrid-calibrated":
        return qbe.m_hybrid_calibrated(P, q, eps=eps, min_frac=0.6, fp=fp, index=ti)
    if name == "M5s-hybrid-scale":
        return qbe.m_hybrid(P, q, eps=eps, min_frac=0.6, scale_invariant=True, fp=fp, index=ti)


def spec_settings(spec):
    if spec == "clean":
        return {}
    if spec in perturb.COMBOS:
        return dict(perturb.COMBOS[spec])
    k, v = spec.split(":")
    return {k: float(v)}


def observe(rows, name, spec, rep=0):
    """rows: (on, off, pitch, morph, staff) in quarters. Returns observed notes in quarters
    with a reference index (or None) per observed note."""
    ref = [[on * 480, off * 480, p, st] for on, off, p, _, st in rows]
    settings = spec_settings(spec)
    if not settings:
        return [(on, off, p, i) for i, (on, off, p, _, _) in enumerate(rows)]
    obs, gone = perturb.apply(ref, name, settings, rep)
    return [(o["s"] / 480.0, o["e"] / 480.0, int(o["p"]), o["ref"]) for o in obs]


def snap(obs, grid):
    """T1-style 'nearest cell' reading on a copy: onsets (and releases) to 1/grid quarter."""
    out = []
    for on, off, p, ref in obs:
        s = round(on * grid) / grid
        e = max(s + 1.0 / grid, round(off * grid) / grid)
        out.append((s, e, p, ref))
    return out


def job(args):
    root, name, spec = args
    variant = "raw"
    if "@" in spec:
        spec, variant = spec.split("@")
    rows = jku.load_piece(root, name)
    pats = jku.load_patterns(root, name)
    obs = observe(rows, name, spec)
    if variant == "snap4":
        obs = snap(obs, 4)
    elif variant == "snap12":
        obs = snap(obs, 12)
    # merge identical (onset, pitch) after rounding to 1/480 quarter
    key = {}
    notes = []
    ref_to_obs = {}
    for on, off, p, ref in obs:
        k = (round(on * 480), p)
        if k not in key:
            key[k] = len(notes)
            notes.append([on, off, p])
        else:
            notes[key[k]][1] = max(notes[key[k]][1], off)
        if ref is not None:
            ref_to_obs.setdefault(ref, set()).add(key[k])
    P, perm = qbe.make_piece(notes, name)
    inv = {o: i for i, o in enumerate(perm)}
    # reference (onset, pitch) -> ref rows
    refkey = {}
    for i, (on, off, p, _, _) in enumerate(rows):
        refkey.setdefault((round(on * 480), p), []).append(i)

    def occ_to_obs(pts):
        ids = set()
        for on, p in pts:
            for r in refkey.get((round(on * 480), p), []):
                for o in ref_to_obs.get(r, ()):
                    ids.add(inv[o])
        return sorted(ids)

    t = time.perf_counter()
    ti = qbe.TimeIndex(P)
    eps = {"raw": 0.125, "wide": 0.25, "snap4": 0.125, "snap12": 0.125}[variant]
    fp = qbe.FingerprintIndex(P, eps=eps)
    t_index = time.perf_counter() - t
    minutes = (P.offset.max() - P.onset.min()) / QPM
    out = []
    for pat in pats:
        occs = [occ_to_obs(pts) for _, pts in pat["occurrences"]]
        if len(occs) < 2 or len(occs[0]) < 3:
            continue
        q = occs[0]
        gt = [{"kind": "occ", "notes": o, "pairs": [], "proto": k == 0} for k, o in enumerate(occs)]
        size = len(q)
        band = "motif<=20" if size <= 20 else ("theme<=80" if size <= 80 else "section>80")
        for mname in METHODS:
            t = time.perf_counter()
            ms = run_method(mname, P, q, ti, fp, eps)
            lat = time.perf_counter() - t
            if ms is None:
                continue
            rows_, pos, used = score.score_case(ms, gt, q, {"occ"}, set())
            out.append({"piece": name, "spec": spec, "variant": variant, "pattern": pat["id"], "annotator": pat["annotator"], "qlen": size,
                        "band": band, "method": mname, "n_notes": len(P), "minutes": minutes, "n_pos": len(pos),
                        "latency_s": lat, "index_s": t_index, "index_entries": fp.size(), "rows": rows_})
    return out


def main():
    root, outp = sys.argv[1], sys.argv[2]
    specs = sys.argv[3:] or ["clean"]
    jobs = [(root, n, s) for s in specs for n in jku.PIECES]
    with Pool(4) as pool, open(outp, "w") as fh:
        for res in pool.imap_unordered(job, jobs):
            for r in res:
                fh.write(json.dumps(r) + "\n")


if __name__ == "__main__":
    main()
