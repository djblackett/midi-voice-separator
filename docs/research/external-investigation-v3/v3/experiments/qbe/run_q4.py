"""Q4: QBE on Basic Pitch transcriptions of rendered JKU-PDD pieces (audio-derived MIDI).

Not Melodyne. Rendering uses V2's additive 'piano' and 'choir' synthesis at 120 qpm, so one
quarter is 0.5 s and the tempo map is exact. Ground-truth occurrences are mapped to observed
notes with V2's alignment (exact pitch within 50 ms, then octave, then fragments).
The query is the *observed* notes of the prototype occurrence.
Usage: python run_q4.py JKU_GROUNDTRUTH TRANS.jsonl OUT.jsonl
"""
import importlib.util
import json
import os
import sys
import time
from multiprocessing import Pool

import jku
import qbe
import score
from run_q2 import METHODS, run_method, snap

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("v2align", os.path.join(HERE, "..", "..", "..", "experiments", "expC_audio_roundtrip", "align_and_separate.py"))
v2align = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v2align)


def job(args):
    root, rec, variant = args
    name = rec["id"]
    rows = jku.load_piece(root, name)
    m0 = min(r[0] for r in rows)
    ref = rec["ref"]  # ticks, shifted by m0
    tr, kind_t, ref_obs, merged, missing = v2align.align(ref, rec["trans"])
    obs = []
    for j, (s, e, p, v) in enumerate(tr):
        k = kind_t[j]
        r = k[1] if k and k[0] in ("match", "octave", "fragment") else None
        obs.append((s / 480.0 + m0, e / 480.0 + m0, int(p), r))
    if variant == "snap4":
        obs = snap([(a - m0, b - m0, p, r) for a, b, p, r in obs], 4)
        obs = [(a + m0, b + m0, p, r) for a, b, p, r in obs]
    key = {}; notes = []; r2o = {}
    for on, off, p, r in obs:
        k = (round(on * 480), p)
        if k not in key:
            key[k] = len(notes); notes.append([on, off, p])
        else:
            notes[key[k]][1] = max(notes[key[k]][1], off)
        if r is not None:
            r2o.setdefault(r, set()).add(key[k])
    P, perm = qbe.make_piece(notes, name)
    inv = {o: i for i, o in enumerate(perm)}
    refkey = {}
    for i, (on, off, p, _, _) in enumerate(rows):
        refkey.setdefault((round(on * 480), p), []).append(i)

    def occ_to_obs(pts):
        return sorted({inv[o] for on, p in pts for r in refkey.get((round(on * 480), p), []) for o in r2o.get(r, ())})
    eps = 0.125
    ti = qbe.TimeIndex(P); fp = qbe.FingerprintIndex(P, eps=eps)
    minutes = (P.offset.max() - P.onset.min()) / 120.0
    out = []
    for pat in jku.load_patterns(root, name):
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
            rws, pos, used = score.score_case(ms, gt, q, {"occ"}, set())
            out.append({"piece": name, "spec": "basicpitch-" + rec["timbre"], "variant": variant, "pattern": pat["id"],
                        "qlen": size, "band": band, "method": mname, "n_notes": len(P), "minutes": minutes,
                        "n_pos": len(pos), "latency_s": lat, "rows": rws})
    return out


def main():
    root, tp, outp = sys.argv[1:4]
    recs = [json.loads(l) for l in open(tp)]
    jobs = [(root, r, v) for r in recs for v in ("raw", "snap4")]
    with Pool(4) as pool, open(outp, "w") as fh:
        for res in pool.imap_unordered(job, jobs):
            for r in res:
                fh.write(json.dumps(r) + "\n")


if __name__ == "__main__":
    main()
