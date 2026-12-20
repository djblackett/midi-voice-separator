"""V2: prepare passages for the 8 new MAESTRO test performances (pieces 8-15), same protocol as prep.py.
Output: cache/passages_v2.pkl.  Run: python -I prep_v2.py"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import trlib as T
DUR = 15.0
def manifest_v2():
    rows = []
    for line in open(os.path.join(T.DATA, "maestro", "manifest_v2.tsv")):
        c, title, year, midi, audio, dur = line.rstrip("\n").split("\t")
        rows.append(dict(composer=c, title=title, year=year, midi=midi, audio=audio, duration=float(dur)))
    return rows
def main():
    out = []
    for k0, r in enumerate(manifest_v2()):
        pi = 8 + k0
        gt_all = T.load_maestro_notes(r["midi"])
        full = T.load_maestro_audio(r["audio"], 0, r["duration"])
        tm = T.Timer(); bp_full = T.basic_pitch(full); t_full = tm()
        for k, start in enumerate([10.0, round(r["duration"] * 0.55, 1)]):
            x = full[int(start * T.SR): int((start + DUR) * T.SR)].copy()
            gt = T.crop_notes(gt_all, start, DUR); bp = T.crop_notes(bp_full, start, DUR)
            tm(); bp_crop, raw = T.basic_pitch(x, return_raw=True); t_crop = tm()
            syn = T.render(gt, DUR + 0.5)[: len(x)]; syn = syn / (np.abs(syn).max() + 1e-9) * 0.8
            bp_syn, raw_syn = T.basic_pitch(syn, return_raw=True)
            out.append(dict(pid=f"{pi}{'ab'[k]}", piece=pi, composer=r["composer"], title=r["title"], year=r["year"],
                            start=start, audio=x, syn=syn, gt=gt, bp=bp, bp_passage=bp_crop, bp_syn=bp_syn,
                            raw_note=raw["note"], raw_onset=raw["onset"], raw_note_syn=raw_syn["note"],
                            raw_onset_syn=raw_syn["onset"], t_bp_full=t_full, full_dur=r["duration"], t_bp_passage=t_crop))
            print(out[-1]["pid"], r["composer"], len(gt), "BP F1", round(T.prf(gt, bp)[2], 3), flush=True)
    pickle.dump(out, open(os.path.join(T.ROOT, "cache", "passages_v2.pkl"), "wb"))
if __name__ == "__main__":
    main()
