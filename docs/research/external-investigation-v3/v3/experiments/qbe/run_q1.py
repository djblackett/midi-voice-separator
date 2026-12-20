"""Q1: synthetic controlled query-by-example benchmark.

Writes one JSON line per (case, method) with every scored prediction, the number of positive
targets, per-kind availability, latency, index build time and index size.
Usage: python run_q1.py OUT.jsonl [n_seeds] [workers]
"""
import json
import sys
import time
import tracemalloc
from multiprocessing import Pool

import qbe
import score
import synth

METHODS = {
    "M1-exact": lambda P, q, ctx: qbe.m_exact(P, q, False, index=ctx["ti"]),
    "M2-transposed": lambda P, q, ctx: qbe.m_exact(P, q, True, index=ctx["ti"]),
    "M3-tolerant": lambda P, q, ctx: qbe.m_tolerant(P, q, eps=0.125, min_frac=0.6, index=ctx["ti"]),
    "M4-align": lambda P, q, ctx: qbe.m_align(P, q, max_cost=0.6 * len(q)),
    "M5-hybrid": lambda P, q, ctx: qbe.m_hybrid(P, q, eps=0.125, min_frac=0.6, fp=ctx["fp"], index=ctx["ti"]),
    "M5c-hybrid-calibrated": lambda P, q, ctx: qbe.m_hybrid_calibrated(P, q, eps=0.125, min_frac=0.6, fp=ctx["fp"], index=ctx["ti"]),
    "M5s-hybrid-scale": lambda P, q, ctx: qbe.m_hybrid(P, q, eps=0.125, min_frac=0.6, scale_invariant=True, fp=ctx["fp"], index=ctx["ti"]),
}

DENSITY = [(2, 0.0), (4, 0.0), (6, 0.0), (8, 0.0), (8, 1.0)]


def cases(n_seeds):
    for nv, fill in DENSITY:
        for s in range(n_seeds):
            yield ("poly", nv, fill, 1000 * nv + int(fill * 10) * 100000 + s, None)
    for s in range(n_seeds):
        for L in (3, 4, 5, 6):
            yield ("poly-trunc", 4, 0.0, 4000 + s, L)
    for s in range(n_seeds):
        yield ("chordal", 0, 0.0, 70000 + s, None)
        yield ("arpeggio", 0, 0.0, 80000 + s, None)


def build(tex, nv, fill, seed):
    if tex.startswith("poly"):
        return synth.poly_case(seed, n_voices=nv, filler=fill)
    if tex == "chordal":
        return synth.chordal_case(seed)
    return synth.arpeggio_case(seed)


def run(case):
    tex, nv, fill, seed, L = case
    c = build(tex, nv, fill, seed)
    piece, perm = qbe.make_piece([(a, b, p) for a, b, p, v in c["notes"]])
    inv = {o: i for i, o in enumerate(perm)}
    q = [inv[i] for i in c["query"]]
    pp = [(s, inv[i]) for s, i in c["proto_pairs"]]
    occ = [dict(o, notes=[inv[i] for i in o["notes"]], pairs=[(s, inv[i]) for s, i in o["pairs"]]) for o in c["occurrences"]]
    if L is not None:
        keep_src = set(range(L))
        qs = sorted(q, key=lambda i: (piece.onset[i], piece.pitch[i]))
        q = qs[:L]
        pp = [(s, i) for s, i in pp if s in keep_src]
        for o in occ:
            if o["pairs"]:
                o["notes"] = sorted({i for s, i in o["pairs"] if s in keep_src})
                o["pairs"] = [(s, i) for s, i in o["pairs"] if s in keep_src]
            else:
                o["notes"] = sorted(o["notes"], key=lambda i: piece.onset[i])[:L]
    t = time.perf_counter()
    tracemalloc.start()
    ti = qbe.TimeIndex(piece)
    fp = qbe.FingerprintIndex(piece, eps=0.125)
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    t_index = time.perf_counter() - t
    ctx = {"ti": ti, "fp": fp}
    out = []
    minutes = (piece.offset.max() - piece.onset.min()) / 120.0
    for name, f in METHODS.items():
        t = time.perf_counter()
        ms = f(piece, q, ctx)
        lat = time.perf_counter() - t
        rows, pos, used = score.score_case(ms, occ, q, synth.POSITIVE, synth.RELATED, proto_pairs=pp)
        out.append({"tex": tex, "voices": nv, "fill": fill, "seed": seed, "qlen": len(q), "trunc": L, "method": name,
                    "n_notes": len(piece), "minutes": minutes, "n_pos": len(pos),
                    "pos_kinds": [occ[k]["kind"] for k in pos],
                    "rel_kinds": [o["kind"] for o in occ if o["kind"] in synth.RELATED],
                    "latency_s": lat, "index_s": t_index, "index_entries": fp.size(), "index_peak_bytes": peak,
                    "rows": rows})
    return out


def main():
    outp = sys.argv[1]
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 4
    cs = list(cases(n))
    with Pool(w) as pool, open(outp, "w") as fh:
        for res in pool.imap_unordered(run, cs, chunksize=2):
            for r in res:
                fh.write(json.dumps(r) + "\n")


if __name__ == "__main__":
    main()
