"""Melodyne comparison procedure for the project owner to run locally (Melodyne could not be used in the research environment).

Step 1 (here or locally, after prep.py and prep_v2.py):
    python -I melodyne_compare.py export OUTDIR
  writes OUTDIR/{pid}.wav (the 32 passages, 15 s each, 22.05 kHz) and OUTDIR/{pid}_reference.mid.
Step 2 (Melodyne, by hand): open each WAV in Melodyne (editor or studio, polyphonic algorithm, default detection),
  export MIDI without quantisation as OUTDIR/melodyne/{pid}.mid. Note the Melodyne version and algorithm.
Step 3:
    python -I melodyne_compare.py evaluate OUTDIR
  reports, per passage and pooled: onset F1 of Melodyne vs Basic Pitch vs Transkun; how many of Melodyne's missing
  notes the V1 candidate generators propose; how many the V2 targeted search recovers for 'range9' and 'attack'
  requests, and false accepts on null requests. Writes OUTDIR/melodyne_results.json.
Go/no-go (from the V2 roadmap): continue the acoustic-review work for Melodyne users only if Melodyne leaves at
least 5% of notes missing on the target material AND the targeted search recovers at least 20% of them at <= 10%
null false accepts.
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf
import trlib as T
import v2lib as L
import v2_collect as VC
from audit_v1 import me, f1


def export(outdir):
    import pretty_midi
    os.makedirs(outdir, exist_ok=True)
    for p in VC.passages():
        sf.write(os.path.join(outdir, f"{p['pid']}.wav"), p["audio"], T.SR)
        pm = pretty_midi.PrettyMIDI()
        inst = pretty_midi.Instrument(0)
        for on, off, pitch, v in p["gt"]:
            inst.notes.append(pretty_midi.Note(int(v), int(pitch), float(on), float(off)))
        pm.instruments.append(inst)
        pm.write(os.path.join(outdir, f"{p['pid']}_reference.mid"))
    print("exported", len(VC.passages()), "passages to", outdir)


def evaluate(outdir):
    import pretty_midi
    from v2_symbolic import answer, models_for
    rows = {}
    tot = dict(mel=[0, 0, 0], bp=[0, 0, 0], tk=[0, 0, 0])
    rec = dict(range9=[0, 0], attack=[0, 0], null=[0, 0], v1_cov=[0, 0])
    for p in VC.passages():
        path = os.path.join(outdir, "melodyne", f"{p['pid']}.mid")
        if not os.path.exists(path):
            continue
        pm = pretty_midi.PrettyMIDI(path)
        mel = sorted((n.start, n.end, n.pitch, n.velocity) for i in pm.instruments for n in i.notes)
        res = {}
        for name, est in (("mel", mel), ("bp", p["bp"]), ("tk", VC.tk_notes(p["pid"]))):
            m = me(p["gt"], est)
            tot[name][0] += m["m"]; tot[name][1] += len(est); tot[name][2] += len(p["gt"])
            res[name + "_F1"] = round(f1(m["m"], len(est), len(p["gt"])), 3)
        miss = VC.missing_notes(p["gt"], mel)
        res["missing_rate"] = round(len(miss) / max(1, len(p["gt"])), 3)
        cheap, full, thr = models_for(p["piece"])
        ctx = L.Ctx(p["audio"], mel, p["raw_note"], p["raw_onset"], generic=True)
        bps = T.basic_pitch(p["audio"], 0.3, 0.25)
        rng = np.random.default_rng(3)
        for g in [g for g in miss if 0.7 <= g[0] <= 14.1][:10]:
            rec["v1_cov"][1] += 1
            rec["v1_cov"][0] += any(b[2] == g[2] and abs(b[0] - g[0]) <= 0.05 for b in bps)
            c0 = g[0] + rng.uniform(-0.1, 0.1)
            lo = g[2] - int(rng.integers(0, 9))
            for kind, req in (("range9", L.Request(range(lo, lo + 9), c0 - 0.15, c0 + 0.15, "range9")),
                              ("attack", L.Request(range(21, 109), c0 - 0.15, c0 + 0.15, "attack"))):
                a = answer(ctx, req, cheap, full)
                rec[kind][1] += 1
                rec[kind][0] += bool(a and a["score"] >= thr[kind] and a["p"] == g[2] and abs(a["on"] - g[0]) <= 0.05)
        for _ in range(5):
            t0 = rng.uniform(0.6, 14.0)
            if any(t0 - 0.06 <= g[0] <= t0 + 0.36 for g in miss):
                continue
            a = answer(ctx, L.Request(range(21, 109), t0, t0 + 0.3, "attack"), cheap, full)
            rec["null"][1] += 1
            rec["null"][0] += bool(a and a["score"] >= thr["attack"])
        rows[p["pid"]] = res
        print(p["pid"], res, flush=True)
    out = dict(per_passage=rows,
               pooled_F1={k: round(f1(*v), 3) for k, v in tot.items()},
               melodyne_missing_notes_proposed_by_bp_sensitive=f"{rec['v1_cov'][0]}/{rec['v1_cov'][1]}",
               targeted_recovery={k: f"{v[0]}/{v[1]}" for k, v in rec.items() if k in ("range9", "attack")},
               null_false_accepts=f"{rec['null'][0]}/{rec['null'][1]}")
    json.dump(out, open(os.path.join(outdir, "melodyne_results.json"), "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    {"export": export, "evaluate": evaluate}[sys.argv[1]](sys.argv[2])
