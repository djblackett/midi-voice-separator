"""V2 experiment T (targeted hypothesis search), data collection.

For every passage (8 V1 + 8 new MAESTRO performances, 2 x 15 s each) and input source
  bp       Basic Pitch on the real recording (weak first pass, real errors)
  tk       Transkun on the real recording (strong first pass, real errors)
  corrupt  ground truth with V1's controlled corruptions, real audio
we simulate musician requests and evaluate every (pitch, onset) cell they allow, independently of any
detector. Cheap evidence is computed for every cell; refit evidence for the cells that any later ranking
could put in its top 60 (completed in stage 2, see v2_refits.py).

Request kinds (targets = notes missing from the input; realistic placement, never centred on the truth):
  point        one pitch named, onset interval 0.3 s (jittered centre)             "this pitch, about here"
  range9       9 semitones containing the truth at a random position, interval 0.3 s
  between5     5 semitones (random position) over a 2 s region                   "between E4 and A4, this bar"
  attack       any pitch 21-108, interval 0.3 s                                   "an attack not in the MIDI"
  measure      any pitch, 2 s region                                              "a missing note in this bar"
  inner        pitches strictly between the lowest and highest sounding notes, 2 s  "another inner voice here"
wrong hints:   point_wrong_pitch (+-1, +-2 or +-12), range9_wrong (adjacent range), attack_wrong_time (0.35-0.7 s off)
null requests: the same shapes where no missing note exists (the musician's belief is wrong)

Run: python -I v2_collect.py SOURCE [SOURCE ...]   -> cache/v2/collect_{source}_{pid}.pkl
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, time, warnings
from concurrent.futures import ProcessPoolExecutor
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import trlib as T
import v2lib as L
from refine import corrupt

C = os.path.join(T.ROOT, "cache")
OUT = os.path.join(C, "v2")
os.makedirs(OUT, exist_ok=True)
NW = int(os.environ.get("NW", "3"))
N_T = {"bp": 12, "tk": 40, "corrupt": 8}      # targets per passage (all if fewer)
N_MEAS = {"bp": 5, "tk": 6, "corrupt": 4}       # targets per passage for the expensive 'measure' kind
N_NULL = 4                                      # null requests per kind per passage
LO, HI = 0.5, 14.3


def passages():
    P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    P2 = pickle.load(open(os.path.join(C, "passages_v2.pkl"), "rb"))
    return P + P2


def tk_notes(pid):
    d = {}
    for f in ("transkun.json", "transkun_v2.json"):
        path = os.path.join(C, f)
        if os.path.exists(path):
            d.update(json.load(open(path)))
    return [tuple(n) for n in d[pid + "_audio"]]


def get_input(p, source):
    if source == "bp":
        return list(p["bp"])
    if source == "tk":
        return tk_notes(p["pid"])
    return corrupt(p["gt"], seed=int(p["piece"]) * 10 + ord(p["pid"][-1]))


def missing_notes(gt, inp):
    from audit_v1 import me
    m = me(gt, inp)
    hit = {i for i, _ in m["pairs"]} if m["m"] else set()
    return [g for i, g in enumerate(gt) if i not in hit]


def v1_candidates(p, source):
    """V1 candidate set (Basic Pitch at high sensitivity + residual peaks) for this passage, if computed."""
    for f in (f"feat_{source}.pkl", f"feat_v2_{source}.pkl"):
        path = os.path.join(C, f)
        if not os.path.exists(path):
            continue
        for r in pickle.load(open(path, "rb")):
            if r["wins"][0]["pid"] == p["pid"]:
                return [(a["on"], a["pitch_midi"]) for a in r["add"]]
    return None


def make_requests(p, inp, miss, source, rng):
    reqs = []
    tg = [g for g in miss if LO + 0.2 <= g[0] <= HI - 0.2 and 21 <= g[2] <= 108]
    rng.shuffle(tg)
    targets = tg[:N_T[source]]
    snd_range = lambda t0, t1: [n[2] for n in inp if n[0] < t1 and n[1] > t0]
    for k, g in enumerate(targets):
        on, p0 = g[0], g[2]
        c = on + rng.uniform(-0.1, 0.1)
        t0, t1 = max(LO, c - 0.15), min(HI, c + 0.15)
        meta = dict(target=g)
        reqs.append(L.Request([p0], t0, t1, "point", meta))
        lo = p0 - int(rng.integers(0, 9))
        reqs.append(L.Request(range(lo, lo + 9), t0, t1, "range9", meta))
        reqs.append(L.Request(range(21, 109), t0, t1, "attack", meta))
        r0 = on - rng.uniform(0.1, 1.9)
        r0 = min(max(LO, r0), HI - 2.0)
        lo5 = p0 - int(rng.integers(0, 5))
        reqs.append(L.Request(range(lo5, lo5 + 5), r0, r0 + 2.0, "between5", meta))
        if k < N_MEAS[source]:
            reqs.append(L.Request(range(21, 109), r0, r0 + 2.0, "measure", meta))
        sr = snd_range(r0, r0 + 2.0)
        if len(sr) >= 2 and min(sr) < p0 < max(sr):
            reqs.append(L.Request(range(min(sr) + 1, max(sr)), r0, r0 + 2.0, "inner", meta))
        # wrong hints
        dp = int(rng.choice([-12, -2, -1, 1, 2, 12]))
        reqs.append(L.Request([p0 + dp], t0, t1, "point_wrong_pitch", dict(meta, dp=dp)))
        side = rng.choice([-1, 1])
        lo_w = lo - 9 if side < 0 else lo + 9
        reqs.append(L.Request(range(lo_w, lo_w + 9), t0, t1, "range9_wrong", meta))
        sh = rng.uniform(0.35, 0.7) * rng.choice([-1, 1])
        if LO <= t0 + sh and t1 + sh <= HI:
            reqs.append(L.Request(range(21, 109), t0 + sh, t1 + sh, "attack_wrong_time", dict(meta, shift=sh)))
    # null requests: no missing note anywhere in the region (any pitch, with 0.06 s margin)
    def clean(t0, t1, pitches=None):
        return not any(t0 - 0.06 <= g[0] <= t1 + 0.06 and (pitches is None or g[2] in pitches) for g in miss)
    for kind, width in (("point", 0.3), ("range9", 0.3), ("attack", 0.3), ("between5", 2.0), ("measure", 2.0), ("inner", 2.0)):
        n, tries = 0, 0
        while n < (N_NULL if kind != "measure" else 3) and tries < 400:
            tries += 1
            t0 = rng.uniform(LO, HI - width)
            t1 = t0 + width
            snd = [x for x in inp if x[0] < t1 and x[1] > t0]
            if not snd:
                continue
            if kind == "point":
                q = int(rng.choice([x[2] for x in snd])) + int(rng.choice([-12, -7, -5, -3, 3, 4, 5, 7, 12]))
                pitches = [q]
            elif kind in ("range9", "between5"):
                w = 9 if kind == "range9" else 5
                q = int(rng.choice([x[2] for x in snd])) - int(rng.integers(0, w))
                pitches = list(range(q, q + w))
            elif kind == "inner":
                sr = [x[2] for x in snd]
                if max(sr) - min(sr) < 3:
                    continue
                pitches = list(range(min(sr) + 1, max(sr)))
            else:
                pitches = list(range(21, 109))
            if not clean(t0, t1, None if kind in ("attack", "measure") else set(pitches)):
                continue
            reqs.append(L.Request(pitches, t0, t1, "null_" + kind))
            n += 1
    return reqs


def heuristic(X):
    i = {k: j for j, k in enumerate(L.CHEAP)}
    return X[:, i["oe1024"]] / 0.5 + X[:, i["bp_note"]] * 2 + X[:, i["res_rise"]] - 0.5 * X[:, i["harm_up"]] * 2


def job(args):
    idx, source = args
    P = passages()
    p = P[idx]
    path = os.path.join(OUT, f"collect_{source}_{p['pid']}.pkl")
    if os.path.exists(path):
        return path
    rng = np.random.default_rng(1000 + idx + 100 * ["bp", "tk", "corrupt"].index(source))
    inp = get_input(p, source)
    gt = p["gt"]
    miss = missing_notes(gt, inp)
    v1c = v1_candidates(p, source)
    ctx = L.Ctx(p["audio"], inp, p["raw_note"], p["raw_onset"], generic=True)
    reqs = make_requests(p, inp, miss, source, rng)
    out = []
    for r in reqs:
        tm = time.perf_counter()
        cells, X = L.cell_features(ctx, r.pitches, L.grid(r.t0, r.t1, 0.02))
        t_cheap = time.perf_counter() - tm
        y = np.array([int(L.hit(c, miss)) for c in cells], np.int8)
        # refits now for positives, heuristic top 25 and 6 random negatives; v2_refits.py completes the rest
        sel = set(np.where(y == 1)[0].tolist())
        if len(cells):
            sel |= set(np.argsort(-heuristic(X))[:25].tolist())
            neg = np.where(y == 0)[0]
            if len(neg):
                sel |= set(rng.choice(neg, min(6, len(neg)), replace=False).tolist())
        ref = {}
        for i in sel:
            ref[i] = {d: L.refit_feats(ctx, cells[i][0], cells[i][1], d, n_iter=5, generic=(d == 0.4)) for d in (0.15, 0.4, 1.0)}
        tgt = r.meta.get("target")
        out.append(dict(kind=r.kind, t0=r.t0, t1=r.t1, pitches=r.pitches, meta={k: v for k, v in r.meta.items()},
                        cells=np.array(cells, np.float32), X=X.astype(np.float32), y=y, ref=ref, t_cheap=t_cheap,
                        target_covered_v1=(None if tgt is None or v1c is None else
                                           bool(any(c[1] == tgt[2] and abs(c[0] - tgt[0]) <= 0.05 for c in v1c)))))
    res = dict(pid=p["pid"], piece=p["piece"], source=source, inp=inp, gt=gt, miss=miss, requests=out,
               t_global=ctx.t_global, v1_cands=v1c)
    pickle.dump(res, open(path, "wb"))
    print(source, p["pid"], len(out), "requests", sum(len(r["cells"]) for r in out), "cells",
          f"{ctx.t_global:.1f}s global", flush=True)
    return path


if __name__ == "__main__":
    n = len(passages())
    todo = [(i, s) for s in sys.argv[1:] for i in range(n)]
    with ProcessPoolExecutor(NW) as ex:
        for _ in ex.map(job, todo):
            pass
