"""Generate, featurise and label repair hypotheses for every case. One JSON line per hypothesis
(kind 'hyp') plus one per case (kind 'case') holding error counts for recall denominators.

Cases
  dev  synth   synth4 seeds 1-30: clean and 'design' corruption (V2 families)
  dev  bp      Basic Pitch transcriptions from V2 (22 excerpts x 2 timbres) and V3 (5 JKU pieces x 2)
  eval synth   synth4 seeds 1000-1029: clean, design, and held-out families
  eval bp      Basic Pitch transcriptions of the 11 held-out pieces x 2 timbres
  eval real+   held-out pieces with synthetic design and held-out-family corruption
Usage: python gen_hyps.py SPLIT OUT.jsonl  (SPLIT = dev | eval)
"""
import json
import os
import sys
import time
from collections import Counter
from multiprocessing import Pool

import numpy as np

import detectors
import evidence
import pattern
import synth4
import v4lib
from v4lib import ms

DESIGN = dict(missing=0.05, spurious=0.05, octave=0.03, split=0.05, merge=0.5, onset=10, duration=0.25, overlap=25)
HELDOUT = dict(vibrato=0.3, chord_omission=0.3, transient=0.05, duplicate=0.05, onset=10, overlap=25)
V2_TRANS = os.environ.get("V2_TRANS", "v2_trans.jsonl")
V3_TRANS = os.environ.get("V3_TRANS", "v3_trans.jsonl")
HO_TRANS = os.environ.get("HO_TRANS", "heldout/trans.jsonl")
HO_PIECES = os.environ.get("HO_PIECES", "heldout/pieces.jsonl")


def bp_obs(rec):
    """Observations from a Basic Pitch transcription aligned to its reference (V2 alignment)."""
    al = v4lib._load("v2align", "experiments/expC_audio_roundtrip/align_and_separate.py")
    tr, kind_t, ref_obs, merged, missing = al.align(rec["ref"], rec["trans"])
    obs = []
    for j, (s, e, p, v) in enumerate(tr):
        k = kind_t[j]
        if k and k[0] in ("match", "octave", "fragment"):
            obs.append({"s": s, "e": e, "p": int(p), "ref": k[1], "frag": k[2], "tag": k[0]})
        else:
            obs.append({"s": s, "e": e, "p": int(p), "ref": None, "frag": 0, "tag": k[0] if k else "spurious"})
    obs.sort(key=lambda o: (o["s"], o["p"]))
    return obs, set(merged)


def cases(split):
    out = []
    if split == "dev":
        for s in range(1, 31):
            for cond in ("clean", "design"):
                out.append(("synth", f"synth4-{s}", cond, "piano" if s % 2 else "choir", s))
        for path in (V2_TRANS, V3_TRANS):
            for i, line in enumerate(open(path)):
                d = json.loads(line)
                out.append(("bp", d["id"], "basicpitch", d["timbre"], (path, i)))
    else:
        for s in range(1000, 1030):
            for cond in ("clean", "design", "heldout"):
                out.append(("synth", f"synth4-{s}", cond, "piano" if s % 2 else "choir", s))
        for i, line in enumerate(open(HO_TRANS)):
            d = json.loads(line)
            out.append(("bp", d["id"], "basicpitch", d["timbre"], (HO_TRANS, i)))
        for i, line in enumerate(open(HO_PIECES)):
            d = json.loads(line)
            for cond in ("design", "heldout"):
                out.append(("real+", d["id"], cond, "piano" if i % 2 else "choir", (HO_PIECES, i)))
    return out


def load_case(c):
    src, pid, cond, timbre, key = c
    var, omitted, expr = {}, [], set()
    if src == "synth":
        g = synth4.generate(key)
        ref, var, omitted, expr = g["ref"], g["var"], g["omitted"], g["expr"]
    elif src == "bp":
        path, i = key
        rec = json.loads(open(path).readlines()[i])
        ref = rec["ref"]
        obs, gone = bp_obs(rec)
        return ref, obs, gone, var, omitted, expr
    else:
        path, i = key
        ref = json.loads(open(path).readlines()[i])["events"]
    settings = {} if cond == "clean" else (DESIGN if cond == "design" else HELDOUT)
    obs, gone = v4lib.corrupt(ref, pid + cond, settings) if settings else (v4lib.perturb.clean(ref), set())
    for o in obs:
        o.setdefault("tag", "")
    obs.sort(key=lambda o: (o["s"], o["p"]))
    return ref, obs, gone, var, omitted, expr


def confirmed_obs(ref, obs, window_ticks):
    """The musician has corrected every note starting inside the window: observed notes there are
    replaced by the reference notes. Returns new obs and the indices of the corrected notes."""
    t0, t1 = window_ticks
    keep = [o for o in obs if not (t0 <= o["s"] < t1)]
    fixed = [{"s": s, "e": e, "p": p, "ref": i, "frag": 0, "tag": "confirmed"} for i, (s, e, p, part) in enumerate(ref) if t0 <= s < t1]
    new = sorted(keep + fixed, key=lambda o: (o["s"], o["p"]))
    q = [j for j, o in enumerate(new) if o["tag"] == "confirmed"]
    return new, q


def run(c):
    t_start = time.time()
    src, pid, cond, timbre, key = c
    split = "dev" if (src == "synth" and key < 1000) or (src == "bp" and "heldout" not in pid) else "eval"
    ref, obs, gone, var, omitted, expr = load_case(c)
    audio = v4lib.LocalAudio(v4lib.synthtr.render(ref, timbre))
    rows = []
    sets = {}
    ctx = detectors.Ctx(obs)
    sets["baseline"] = (obs, detectors.detect_all(obs, ctx), ctx)
    groups = pattern.find_groups(obs)
    sets["consensus"] = (obs, pattern.hypotheses(obs, groups, "consensus"), ctx)
    sets["consensus-noguard"] = (obs, pattern.hypotheses(obs, groups, "consensus", variant_guard=False, delete_guard=False), ctx)
    # musician-confirmed: the three windows whose figure has the most occurrences
    W = 4 * v4lib.PPQ
    best = sorted([g for g in groups if g["band"] == "all"], key=lambda g: -len(g["occ"]))[:3]
    conf_rows = []
    for g in best:
        t0 = int(g["t"] * v4lib.PPQ)
        cobs, q = confirmed_obs(ref, obs, (t0, t0 + W))
        if len(q) < 5:
            continue
        cg = pattern.find_groups(cobs, confirmed=q)
        cctx = detectors.Ctx(cobs)
        H = pattern.hypotheses(cobs, cg, "confirmed", min_related=0.5)
        # the same figure judged by consensus on the uncorrected observation, for a paired comparison
        Hc = [h for h in sets["consensus"][1] if h.feats.get("group") == groups.index(g)]
        conf_rows.append((cobs, H, cctx, Hc))
    cases_truth = {}
    for name, (ob, H, cx) in list(sets.items()) + [(f"confirmed-{k}", (cobs, H, cctx)) for k, (cobs, H, cctx, _) in enumerate(conf_rows)] + \
            [(f"consensus-paired-{k}", (obs, Hc, ctx)) for k, (_, _, _, Hc) in enumerate(conf_rows)]:
        if id(ob) not in cases_truth:
            cases_truth[id(ob)] = v4lib.truth(ref, ob, gone if ob is obs else gone_for(ref, ob, obs, gone))
        kinds, missing, absorb = cases_truth[id(ob)]
        claimed = set()
        H = sorted(H, key=lambda h: -(h.feats.get("support", 0) + h.score))
        for h in H:
            ok = v4lib.judge(h, ref, ob, kinds, missing, absorb, claimed)
            fc = (not ok) and v4lib.false_correction(h, kinds)
            on_var = any(ob[j]["ref"] in var for j in h.targets if ob[j]["ref"] is not None) or (
                h.kind == "insert" and any(abs(s - h.s) <= ms(60) and p == h.p for s, p, _ in omitted))
            on_expr = h.kind == "retime" and any(ob[j]["ref"] in expr for j in h.targets if ob[j]["ref"] is not None) and not ok
            f = evidence.features(h, ob, cx, audio)
            rows.append({"t": "hyp", "split": split, "src": src, "piece": pid, "cond": cond, "timbre": timbre,
                         "set": name.split("-")[0] if not name.startswith("consensus-") else name.rsplit("-", 1)[0],
                         "sub": name, "kind": h.kind, "source": h.source, "bscore": h.score, "f": f, "ok": ok, "fc": fc,
                         "on_var": on_var, "on_expr": on_expr, "truth_kind": [kinds[j] for j in h.targets]})
    kinds, missing, absorb = cases_truth[id(obs)]
    cnt = Counter(kinds)
    cnt["missing"] = len(missing)
    rows.append({"t": "case", "split": split, "src": src, "piece": pid, "cond": cond, "timbre": timbre, "n_obs": len(obs),
                 "n_ref": len(ref), "errors": dict(cnt), "n_var": len(var) + len(omitted), "secs": time.time() - t_start,
                 "audio_samples": audio.samples_read, "audio_len": len(audio.x)})
    return rows


def gone_for(ref, ob, obs, gone):
    """Merges inside a confirmed window were corrected by the musician."""
    present = {o["ref"] for o in ob if o["ref"] is not None}
    return {g for g in gone if g not in present}


def main():
    split, outp = sys.argv[1], sys.argv[2]
    cs = cases(split)
    with Pool(4) as pool, open(outp, "w") as fh:
        for rows in pool.imap_unordered(run, cs):
            for r in rows:
                fh.write(json.dumps(r) + "\n")
            fh.flush()


if __name__ == "__main__":
    main()
