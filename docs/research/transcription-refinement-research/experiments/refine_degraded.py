"""Experiment R on domain-shifted audio: Transkun output on reverberant and phone-like versions of the first
excerpt of each piece (degrade.py), refined with the same pipeline. Output: cache/feat_tkdeg_<name>.pkl
Run: python -I refine_degraded.py"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trlib as T
import refine

C = os.path.join(T.ROOT, "cache")


def main():
    P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    TKD = json.load(open(os.path.join(C, "transkun_degraded.json")))
    AUD = pickle.load(open(os.path.join(C, "degraded_audio.pkl"), "rb"))
    for name in ("reverb", "phone"):
        res = []
        for p in P:
            key = f"{p['pid']}_{name}"
            if key not in TKD:
                continue
            x = AUD[key]
            _, raw = T.basic_pitch(x, return_raw=True)
            ov = dict(x=x, gt=p["gt"], inp=[tuple(n) for n in TKD[key]], raw_note=raw["note"], raw_on=raw["onset"],
                      kind="deg_" + name)
            r = refine.process(p, "tkdeg_" + name, {}, {}, override=ov)
            res.append(r)
            print(name, p["pid"], "F1 in", round(T.prf(p["gt"], ov["inp"])[2], 3), "add pos", sum(a["label"] for a in r["add"]),
                  "rem pos", sum(a["label"] for a in r["rem"]), flush=True)
        pickle.dump(res, open(os.path.join(C, f"feat_tkdeg_{name}.pkl"), "wb"))


if __name__ == "__main__":
    main()
