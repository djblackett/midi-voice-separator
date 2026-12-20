"""Experiment 3: downstream effects of repair, on the held-out (eval) cases.

For every eval case the observation is repaired under several policies and each result is scored
on four downstream measures:
  export     note F1 (onset within 50 ms, exact pitch) and onset+offset F1 (offset within
             max(50 ms, 20% of the reference duration)), i.e. fidelity of an exported MIDI file;
  separation consecutive-note link F1 of V2's exact minimum-cost path cover (PathCover/strict, the
             Python re-implementation used in V2; not the repository engine);
  QBE        query-by-example with V3's M5c (calibrated hybrid) matcher. Queries are the observed
             notes of a reference figure that repeats exactly (transposition allowed) elsewhere
             in the reference; an occurrence is found when a returned match covers at least half of
             its reference notes. Also reports note-correspondence accuracy inside found matches;
  manual     a repair-debt model: residual errors + 2 x accepted false corrections (a wrong change
             costs the musician noticing it and undoing it). This is a model, not a user study.

Policies
  none, preprocess (DAW-style: drop notes < 40 ms, join same-pitch gaps < 30 ms, drop exact
  duplicates), oracle-<category> (perfect repair of one error category, for prioritisation),
  oracle-all, and predicted repairs from models trained on all dev rows and accepted above the
  dev-derived 90%-precision thresholds: symbolic, symbolic+pattern, audio-assisted, and
  'recommended' (audio-assisted, but only delete/octave/merge, and no B6 duplicate deletes).

Usage: python downstream.py DEV_HYPS.jsonl OUT_PREFIX [max_cases]
"""
import json
import os
import pickle
import sys
import time
from collections import Counter, defaultdict
from multiprocessing import Pool

import numpy as np

import analyze as A
import detectors
import evidence
import gen_hyps as G
import pattern
import v4lib
from v4lib import ms

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "experiments", "expB_robustness"))
import run_b  # noqa: E402  V2 render / path cover / link scoring

sys.path.insert(0, os.path.join(HERE, "..", "..", "v3", "experiments", "qbe"))
import qbe  # noqa: E402

MODEL_PATH = os.environ.get("V4_MODELS", "models.pkl")
POLICY_VARIANTS = {"symbolic": "symbolic: heuristics + H", "symbolic+pattern": "symbolic + pattern: + S",
                   "audio-assisted": "audio-assisted: + A"}
CATEGORIES = ["spurious", "octave", "split", "merged", "onset", "duration", "missing"]
TOL = ms(50)


# ----------------------------------------------------------------------------- models
def train(dev_path):
    H, _ = A.load(dev_path)
    P = A.pool(H)
    models = {}
    for pol, name in POLICY_VARIANTS.items():
        dsc = np.zeros(len(P))
        for f in range(5):
            tr = [r for r in P if A.fold_of(r["piece"]) != f]
            ti = [i for i, r in enumerate(P) if A.fold_of(r["piece"]) == f]
            dsc[ti] = A.score_variant(name, tr, [P[i] for i in ti])
        th = A.thresholds(P, dsc, lambda r: r["cond"] != "clean")
        groups = A.VARIANTS[name]
        per = {}
        for k in A.KINDS:
            tr = [r for r in P if r["kind"] == k]
            if len(tr) < 20 or len({r["ok"] for r in tr}) < 2:
                continue
            X, cols = A.X_of(tr, groups)
            per[k] = (evidence.Logistic(None, l2=1.0).fit(X, [r["ok"] for r in tr]), groups)
        models[pol] = {"th": th, "m": per}
    pickle.dump(models, open(MODEL_PATH, "wb"))
    return models


def score_hyps(rows, models, pol):
    out = np.zeros(len(rows))
    for k, (m, groups) in models[pol]["m"].items():
        idx = [i for i, r in enumerate(rows) if r["kind"] == k]
        if idx:
            X, _ = A.X_of([rows[i] for i in idx], groups)
            out[idx] = m.predict(X)
    return out


# ----------------------------------------------------------------------------- applying repairs
def apply(obs, hyps, gone, missing, ref):
    """Apply accepted hypotheses (already conflict-free) to a copy of obs. Inserted and split-off
    notes are given the reference note they most plausibly restore, for scoring only."""
    ob = [dict(o) for o in obs]
    drop = set()
    new = []
    gone = set(gone)
    miss = set(missing)
    for h in hyps:
        if h.kind == "delete":
            drop.add(h.targets[0])
        elif h.kind == "octave":
            ob[h.targets[0]]["p"] = h.p
        elif h.kind == "merge":
            a, b = h.targets
            ob[a]["e"] = max(ob[a]["e"], ob[b]["e"]); drop.add(b)
        elif h.kind == "split":
            j = h.targets[0]
            o = ob[j]
            if not (o["s"] < h.s < o["e"]):
                continue
            g = next((g for g in gone if ref[g][2] == o["p"] and abs(ref[g][0] - h.s) <= ms(60)), None)
            new.append({"s": h.s, "e": o["e"], "p": o["p"], "ref": g, "frag": 0, "tag": "split"})
            o["e"] = h.s
            if g is not None:
                gone.discard(g)
        elif h.kind == "retime":
            o = ob[h.targets[0]]
            if h.s < o["e"]:
                o["s"] = h.s
        elif h.kind == "duration":
            o = ob[h.targets[0]]
            if h.e > o["s"]:
                o["e"] = h.e
        elif h.kind == "insert":
            g = next((g for g in miss if ref[g][2] == h.p and abs(ref[g][0] - h.s) <= ms(60)), None)
            new.append({"s": h.s, "e": h.e, "p": h.p, "ref": g, "frag": 0, "tag": "insert"})
            if g is not None:
                miss.discard(g)
    out = [o for j, o in enumerate(ob) if j not in drop] + new
    out.sort(key=lambda o: (o["s"], o["p"]))
    present = {o["ref"] for o in out if o["ref"] is not None}
    return out, {g for g in gone if g not in present}


def oracle(obs, ref, gone, cats):
    kinds, missing, absorbers = v4lib.truth(ref, obs, gone)
    ob = [dict(o) for o in obs]
    drop, new = set(), []
    gone = set(gone)
    first = {}
    for j, o in enumerate(ob):
        if o["ref"] is not None and kinds[j] != "split":
            first.setdefault(o["ref"], j)
    for j, (o, k) in enumerate(zip(ob, kinds)):
        r = ref[o["ref"]] if o["ref"] is not None else None
        if k == "spurious" and "spurious" in cats:
            drop.add(j)
        elif k == "octave" and "octave" in cats:
            o["p"] = r[2]
        elif k == "split" and "split" in cats:
            a = first.get(o["ref"])
            if a is not None:
                ob[a]["e"] = max(ob[a]["e"], o["e"]); drop.add(j)
        elif k == "onset" and "onset" in cats:
            o["s"] = r[0]
            o["e"] = max(o["e"], r[0] + 1)
        elif k == "duration" and "duration" in cats:
            o["e"] = r[1]
        elif k == "merged" and "merged" in cats:
            for g in sorted(absorbers[j], key=lambda g: ref[g][0]):
                if o["s"] < ref[g][0] < o["e"]:
                    new.append({"s": ref[g][0], "e": o["e"], "p": o["p"], "ref": g, "frag": 0, "tag": "split"})
                    o["e"] = ref[g][0]
                    gone.discard(g)
    if "missing" in cats:
        for g in missing:
            s, e, p, part = ref[g]
            new.append({"s": s, "e": e, "p": p, "ref": g, "frag": 0, "tag": "insert"})
    out = [o for j, o in enumerate(ob) if j not in drop] + new
    out.sort(key=lambda o: (o["s"], o["p"]))
    present = {o["ref"] for o in out if o["ref"] is not None}
    return out, {g for g in gone if g not in present}


def preprocess(obs, gone):
    ob = sorted((dict(o) for o in obs), key=lambda o: (o["p"], o["s"]))
    out = []
    for o in ob:
        if o["e"] - o["s"] < ms(40):
            continue
        if out and out[-1]["p"] == o["p"]:
            prev = out[-1]
            if o["s"] == prev["s"]:
                continue  # exact duplicate
            if 0 <= o["s"] - prev["e"] < ms(30):
                prev["e"] = max(prev["e"], o["e"])
                continue
        out.append(o)
    out.sort(key=lambda o: (o["s"], o["p"]))
    present = {o["ref"] for o in out if o["ref"] is not None}
    return out, {g for g in gone if g not in present}


def resolve(H, scores, th):
    """Accept hypotheses above their kind's threshold, best first, each note changed at most once."""
    order = np.argsort(-scores)
    used, ins, acc = set(), set(), []
    for i in order:
        h = H[i]
        if scores[i] < th.get(h.kind, float("inf")):
            continue
        if h.kind == "insert":
            key = (h.p, round(h.s / ms(60)))
            if key in ins:
                continue
            ins.add(key)
        elif any(t in used for t in h.targets):
            continue
        used.update(h.targets)
        acc.append(h)
    return acc


# ----------------------------------------------------------------------------- measures
def note_f1(obs, ref):
    """Greedy one-to-one matching by onset distance; exact pitch."""
    by_p = defaultdict(list)
    for i, (s, e, p, _) in enumerate(ref):
        by_p[p].append(i)
    cand = []
    for j, o in enumerate(obs):
        for i in by_p.get(o["p"], ()):
            d = abs(o["s"] - ref[i][0])
            if d <= TOL:
                cand.append((d, j, i))
    cand.sort()
    uj, ui, pairs = set(), set(), []
    for d, j, i in cand:
        if j not in uj and i not in ui:
            uj.add(j); ui.add(i); pairs.append((j, i))
    n_on = len(pairs)
    n_off = 0
    for j, i in pairs:
        rd = ref[i][1] - ref[i][0]
        if abs(obs[j]["e"] - ref[i][1]) <= max(TOL, 0.2 * rd):
            n_off += 1
    f = lambda t: 2 * t / max(1, len(obs) + len(ref))
    return f(n_on), f(n_off)


def separation(obs, ref, gone):
    notes = run_b.render(obs)
    if len(notes) < 2:
        return None
    labels = run_b.path_cover(notes, soft=False)
    return run_b.score(notes, labels, ref, gone)["f1"]


def gt_queries(ref, max_q=6):
    """Reference figures (4 quarters, all notes) that repeat exactly, transposition allowed, onsets
    within 0.08 quarter (40 ms) so the synthetic pieces' expressive timing does not hide repeats."""
    P, perm = qbe.make_piece([(s / v4lib.PPQ, e / v4lib.PPQ, p) for s, e, p, _ in ref])
    inv = {o: i for i, o in enumerate(perm)}
    ti = qbe.TimeIndex(P)
    end = max(r[0] for r in ref) / v4lib.PPQ
    out = []
    t = 0.0
    while t < end and len(out) < max_q:
        rows = [i for i in range(len(P)) if t <= P.onset[i] < t + 4]
        if 5 <= len(rows) <= 40:
            ms_ = qbe.m_exact(P, rows, transpose=True, tol=0.08, index=ti)  # 0.08 q = 40 ms absorbs expressive timing
            occ = [m for m in ms_ if not (m.notes & set(rows))]
            if occ:
                qref = [perm[i] for i in rows]
                occs = []
                for m in occ:
                    pairs = {perm[a]: perm[b] for a, b in m.pairs}
                    occs.append(pairs)
                out.append((qref, occs))
        t += 4.0
    return out


def qbe_eval(obs, queries):
    if not queries:
        return None
    P, perm = pattern.to_piece(obs)
    inv = {o: i for i, o in enumerate(perm)}
    ref_of = [obs[perm[i]]["ref"] for i in range(len(P))]
    found = total = hits = good_hits = pc = pt = 0
    for qref, occs in queries:
        qset = set(qref)
        q = sorted(i for i in range(len(P)) if ref_of[i] in qset)
        if len(q) < 3:
            total += len(occs)
            continue
        ms_ = qbe.m_hybrid_calibrated(P, q, n_null=3, seed=0, eps=pattern.EPS_Q, min_frac=0.6)
        ms_ = [m for m in ms_ if len(m.notes & set(q)) < 0.5 * len(m.notes)]
        total += len(occs)
        got = set()
        for m in ms_:
            hits += 1
            mrefs = {ref_of[i] for i in m.notes if ref_of[i] is not None}
            best = None
            for k, pairs in enumerate(occs):
                tgt = set(pairs.values())
                if len(mrefs & tgt) >= 0.5 * len(tgt):
                    best = k
                    break
            if best is None:
                continue
            good_hits += 1
            got.add(best)
            pairs = occs[best]
            for a, b in m.pairs:
                ra, rb = ref_of[a], ref_of[b]
                if ra is None:
                    continue
                pt += 1
                pc += pairs.get(ra) == rb
        found += len(got)
    return {"recall": found / max(1, total), "precision": good_hits / hits if hits else None,
            "corr_acc": pc / pt if pt else None, "occ": total}


def debt(obs, ref, gone, n_fc):
    kinds, missing, _ = v4lib.truth(ref, obs, gone)
    resid = sum(k != "ok" for k in kinds) + len(missing)
    return resid, resid + 2 * n_fc


# ----------------------------------------------------------------------------- one case
def run(c):
    models = pickle.load(open(MODEL_PATH, "rb"))
    t0 = time.time()
    src, pid, cond, timbre, key = c
    ref, obs, gone, var, omitted, expr = G.load_case(c)
    kinds, missing, absorb = v4lib.truth(ref, obs, gone)
    audio = v4lib.LocalAudio(v4lib.synthtr.render(ref, timbre))
    ctx = detectors.Ctx(obs)
    H = detectors.detect_all(obs, ctx) + pattern.hypotheses(obs, pattern.find_groups(obs), "consensus")
    t_hyp = time.time() - t0
    rows = []
    for h in H:
        rows.append({"kind": h.kind, "source": h.source, "bscore": h.score, "f": evidence.features(h, obs, ctx, audio)})
    t_feat = time.time() - t0 - t_hyp
    claimed = set()
    okv = [v4lib.judge(h, ref, obs, kinds, missing, absorb, claimed) for h in H]
    queries = gt_queries(ref)
    pols = {"none": (obs, set(gone), 0, 0), "preprocess": preprocess(obs, gone) + (None, None)}
    for cat in CATEGORIES:
        pols[f"oracle-{cat}"] = oracle(obs, ref, gone, {cat}) + (0, None)
    pols["oracle-all"] = oracle(obs, ref, gone, set(CATEGORIES)) + (0, None)
    for pol in POLICY_VARIANTS:
        sc = score_hyps(rows, models, pol)
        acc = resolve(H, sc, models[pol]["th"])
        n_fc = sum(1 for h in acc if not okv[H.index(h)] and v4lib.false_correction(h, kinds))
        ob2, g2 = apply(obs, acc, gone, missing, ref)
        pols[pol] = (ob2, g2, n_fc, len(acc))
        if pol == "audio-assisted":
            keep = [h for h in acc if h.kind in ("delete", "octave", "merge") and h.source != "B6-duplicate"]
            n_fc2 = sum(1 for h in keep if not okv[H.index(h)] and v4lib.false_correction(h, kinds))
            ob3, g3 = apply(obs, keep, gone, missing, ref)
            pols["recommended"] = (ob3, g3, n_fc2, len(keep))
    out = []
    for name, (ob, g, n_fc, n_acc) in pols.items():
        f_on, f_off = note_f1(ob, ref)
        resid, dbt = debt(ob, ref, g, n_fc or 0)
        q = qbe_eval(ob, queries)
        out.append({"src": src, "piece": pid, "cond": cond, "timbre": timbre, "policy": name, "n_obs": len(ob),
                    "accepted": n_acc, "false_corrections": n_fc, "note_f1": f_on, "onoff_f1": f_off,
                    "link_f1": separation(ob, ref, g), "qbe": q, "residual": resid, "debt": dbt})
    out.append({"src": src, "piece": pid, "cond": cond, "timbre": timbre, "policy": "_timing", "hyps": len(H),
                "secs_hyp": t_hyp, "secs_feat_audio": t_feat, "secs_total": time.time() - t0,
                "audio_sec": len(audio.x) / v4lib.SR, "audio_samples_read": audio.samples_read})
    return out


def main():
    dev, outp = sys.argv[1], sys.argv[2]
    lim = int(sys.argv[3]) if len(sys.argv) > 3 else None
    if not os.path.exists(MODEL_PATH):
        train(dev)
    cs = G.cases("eval")
    if lim:
        cs = cs[::max(1, len(cs) // lim)][:lim]
    with Pool(4) as pool, open(outp + ".jsonl", "w") as fh:
        for rows in pool.imap_unordered(run, cs):
            for r in rows:
                fh.write(json.dumps(r) + "\n")
            fh.flush()


if __name__ == "__main__":
    main()
