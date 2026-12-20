"""Concrete error and repair examples for 11-error-examples.md (held-out material only).

For a few named cases, regenerates hypotheses, scores them with the trained models
(downstream.MODEL_PATH) and prints representative instances of:
  A  a correct audio-verified ghost deletion (Basic Pitch)
  B  a correct audio-verified octave fix (synth design)
  C  a confident wrong repair toward a confirmed occurrence on a deliberate variation (synth clean)
  D  a false duplicate deletion of a notated unison doubling (Beach, design corruption)
  E  a plausible but wrong pattern insert (Basic Pitch)
Usage: python examples.py OUT.json
"""
import json
import pickle
import sys

import numpy as np

import detectors
import downstream as D
import evidence
import gen_hyps as G
import pattern
import v4lib

NAMES = "C C# D D# E F F# G G# A A# B".split()


def name(p):
    return f"{NAMES[p % 12]}{p // 12 - 1}"


def bar_beat(t):
    q = t / v4lib.PPQ
    return f"bar {int(q // 4) + 1}, beat {q % 4 + 1:.2f}"


def describe(h, obs, ref, kinds, sc=None, f=None):
    d = {"kind": h.kind, "source": h.source}
    if h.targets:
        o = obs[h.targets[0]]
        d["target"] = f"{name(o['p'])} at {bar_beat(o['s'])} ({(o['e'] - o['s']) / v4lib.ms(1):.0f} ms)"
        d["truth"] = kinds[h.targets[0]]
        if o["ref"] is not None:
            d["reference"] = f"{name(ref[o['ref']][2])} at {bar_beat(ref[o['ref']][0])}"
    if h.kind in ("insert", "octave"):
        d["proposed_pitch"] = name(h.p)
    if h.kind in ("insert", "split", "retime"):
        d["proposed_time"] = bar_beat(h.s)
    if sc is not None:
        d["score"] = round(float(sc), 3)
    if f is not None:
        d["evidence"] = {k: round(v, 2) for k, v in f.items() if k in ("support", "related", "match", "a_sal", "a_own", "a_fund", "a_alt", "pc_w", "overtone", "dup")}
    return d


def case(src, pid_part, cond):
    for c in G.cases("eval"):
        if c[0] == src and pid_part in c[1] and c[2] == cond:
            return c


def main():
    models = pickle.load(open(D.MODEL_PATH, "rb"))
    out = {}

    def run(c, want, pol="audio-assisted", conf=False):
        ref, obs, gone, var, omitted, expr = G.load_case(c)
        kinds, missing, absorb = v4lib.truth(ref, obs, gone)
        audio = v4lib.LocalAudio(v4lib.synthtr.render(ref, c[3]))
        if conf:
            groups = pattern.find_groups(obs)
            g = sorted([g for g in groups if g["band"] == "all"], key=lambda g: -len(g["occ"]))[0]
            t0 = int(g["t"] * v4lib.PPQ)
            obs, q = G.confirmed_obs(ref, obs, (t0, t0 + 4 * v4lib.PPQ))
            kinds, missing, absorb = v4lib.truth(ref, obs, gone)
            H = pattern.hypotheses(obs, pattern.find_groups(obs, confirmed=q), "confirmed", min_related=0.5)
        else:
            H = detectors.detect_all(obs, detectors.Ctx(obs)) + pattern.hypotheses(obs, pattern.find_groups(obs), "consensus")
        ctx = detectors.Ctx(obs)
        rows = [{"kind": h.kind, "source": h.source, "bscore": h.score, "f": evidence.features(h, obs, ctx, audio)} for h in H]
        sc = D.score_hyps(rows, models, pol)
        claimed = set()
        ok = [v4lib.judge(h, ref, obs, kinds, missing, absorb, claimed) for h in H]
        found = []
        for i in np.argsort(-sc):
            h = H[i]
            if want(h, ok[i], kinds, obs, var):
                found.append(describe(h, obs, ref, kinds, sc[i], rows[i]["f"]) | {"correct": ok[i], "on_variation": any(obs[j]["ref"] in var for j in h.targets if obs[j]["ref"] is not None),
                                                                              "threshold": round(float(models[pol]["th"].get(h.kind, float("inf"))), 3)})
            if len(found) >= 3:
                break
        return found

    out["A_bp_ghost_delete_correct"] = run(case("bp", "Lindenbaum", "basicpitch"), lambda h, ok, k, o, v: h.kind == "delete" and h.source == "B7-ghost" and ok)
    out["B_synth_octave_correct"] = run(case("synth", "synth4-1001", "design"), lambda h, ok, k, o, v: h.kind == "octave" and ok)
    out["C_confirmed_wrong_on_variation"] = run(case("synth", "synth4-1002", "clean"), lambda h, ok, k, o, v: (not ok) and any(o[j]["ref"] in v for j in h.targets if o[j]["ref"] is not None), conf=True)
    out["D_beach_false_duplicate_delete"] = run(case("real+", "beach", "design"), lambda h, ok, k, o, v: h.kind == "delete" and h.source == "B6-duplicate" and not ok)
    out["E_bp_wrong_pattern_insert"] = run(case("bp", "Lindenbaum", "basicpitch"), lambda h, ok, k, o, v: h.kind == "insert" and h.source.startswith("P-") and not ok)
    json.dump(out, open(sys.argv[1], "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
