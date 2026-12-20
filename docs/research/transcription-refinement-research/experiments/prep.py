"""Prepare passages: real MAESTRO audio excerpts, Salamander renders of the same notes, ground truth,
Basic Pitch transcriptions (whole piece, then cropped) and Basic Pitch posteriors on each passage.

Output: cache/passages.pkl (list of dicts). Run: python -I prep.py  (from exp/, with TR_DATA set if needed)
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")

import pickle
import sys
import os
import warnings

warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import trlib as T

DUR = 15.0
OUT = os.path.join(T.ROOT, "cache")
os.makedirs(OUT, exist_ok=True)


def main():
    man = T.maestro_manifest()
    passages = []
    for pi, r in enumerate(man):
        gt_all = T.load_maestro_notes(r["midi"])
        full = T.load_maestro_audio(r["audio"], 0, r["duration"])
        tm = T.Timer()
        bp_full = T.basic_pitch(full)
        t_full = tm()
        for k, start in enumerate([10.0, round(r["duration"] * 0.55, 1)]):
            x = full[int(start * T.SR): int((start + DUR) * T.SR)].copy()
            gt = T.crop_notes(gt_all, start, DUR)
            bp = T.crop_notes(bp_full, start, DUR)
            tm()
            bp_crop, raw = T.basic_pitch(x, return_raw=True)
            t_crop = tm()
            syn = T.render(gt, DUR + 0.5)[: len(x)]
            syn = syn / (np.abs(syn).max() + 1e-9) * 0.8
            bp_syn, raw_syn = T.basic_pitch(syn, return_raw=True)
            passages.append(dict(pid=f"{pi}{'ab'[k]}", piece=pi, composer=r["composer"], title=r["title"],
                                 start=start, audio=x, syn=syn, gt=gt, bp=bp, bp_passage=bp_crop,
                                 bp_syn=bp_syn, raw_note=raw["note"], raw_onset=raw["onset"],
                                 raw_note_syn=raw_syn["note"], raw_onset_syn=raw_syn["onset"],
                                 t_bp_full=t_full, full_dur=r["duration"], t_bp_passage=t_crop))
            print(passages[-1]["pid"], r["composer"], len(gt), "BP F1 whole/crop/syn",
                  round(T.prf(gt, bp)[2], 3), round(T.prf(gt, bp_crop)[2], 3), round(T.prf(gt, bp_syn)[2], 3),
                  flush=True)
    pickle.dump(passages, open(os.path.join(OUT, "passages.pkl"), "wb"))


if __name__ == "__main__":
    main()
