"""Q3: QBE robustness on synthetic poly cases with V2 perturbations of the searched text.

The query is the prototype's *observed* notes (so the query is perturbed too, as it would be
when a musician selects notes in a transcription). Ground-truth occurrences are mapped through
the perturbation's reference correspondence. Variants: raw (eps 1/8 q), wide (eps 1/4 q),
snap4 (copy snapped to 1/16 grid), snap12 (copy snapped to 1/48 grid).
Usage: python run_q3.py OUT.jsonl [n_seeds]
"""
import json
import sys
import time
from multiprocessing import Pool

import qbe
import score
import synth
from run_q2 import observe, run_method, snap

SPECS = ["clean", "onset:10", "onset:20", "onset:40", "onset:80", "overlap:50", "overlap:200", "duration:0.5",
         "missing:0.1", "spurious:0.1", "spurious:0.2", "octave:0.06", "split:0.1", "merge:1.0", "mild", "moderate", "severe"]
VARIANTS = {"clean": ["raw", "snap4", "wide"], "onset:20": ["raw", "snap4", "snap12", "wide"], "onset:40": ["raw", "snap4", "snap12", "wide"],
            "onset:80": ["raw", "snap4", "wide"], "mild": ["raw", "snap4", "wide"], "moderate": ["raw", "snap4", "wide"], "severe": ["raw", "snap4", "wide"]}
METHODS = ["M2-transposed", "M3-tolerant", "M4-align", "M5-hybrid", "M5c-hybrid-calibrated"]


def job(args):
    seed, spec, variant = args
    c = synth.poly_case(seed, n_voices=4)
    rows = [(a, b, p, 0, v) for a, b, p, v in c["notes"]]
    obs = observe(rows, f"synth{seed}", spec)
    if variant == "snap4":
        obs = snap(obs, 4)
    elif variant == "snap12":
        obs = snap(obs, 12)
    key = {}; notes = []; r2o = {}
    for on, off, p, ref in obs:
        k = (round(on * 480), p)
        if k not in key:
            key[k] = len(notes); notes.append([on, off, p])
        else:
            notes[key[k]][1] = max(notes[key[k]][1], off)
        if ref is not None:
            r2o.setdefault(ref, set()).add(key[k])
    P, perm = qbe.make_piece(notes)
    inv = {o: i for i, o in enumerate(perm)}

    def m(ids):
        return sorted({inv[o] for i in ids for o in r2o.get(i, ())})
    occ = [dict(o, notes=m(o["notes"]), pairs=[]) for o in c["occurrences"]]
    q = m(c["query"])
    if len(q) < 3:
        return []
    eps = {"raw": 0.125, "wide": 0.25, "snap4": 0.125, "snap12": 0.125}[variant]
    ti = qbe.TimeIndex(P); fp = qbe.FingerprintIndex(P, eps=eps)
    out = []
    for name in METHODS:
        t = time.perf_counter()
        ms = run_method(name, P, q, ti, fp, eps)
        lat = time.perf_counter() - t
        rws, pos, used = score.score_case(ms, occ, q, synth.POSITIVE, synth.RELATED)
        out.append({"seed": seed, "spec": spec, "variant": variant, "method": name, "n_pos": len(pos), "qlen": len(q),
                    "minutes": (P.offset.max() - P.onset.min()) / 120, "latency_s": lat, "rows": rws})
    return out


def main():
    outp = sys.argv[1]
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 30
    jobs = [(4000 + s, sp, v) for sp in SPECS for v in VARIANTS.get(sp, ["raw"]) for s in range(n)]
    with Pool(2) as pool, open(outp, "w") as fh:
        for res in pool.imap_unordered(job, jobs, chunksize=4):
            for r in res:
                fh.write(json.dumps(r) + "\n")


if __name__ == "__main__":
    main()
