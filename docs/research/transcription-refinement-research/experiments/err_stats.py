"""Characterise real transcription errors (Basic Pitch, Transkun) against MAESTRO ground truth."""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")

import json, os, pickle, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import trlib as T

def stats(P, key_fn, label):
    fn_vel, tp_vel, fp_rel, nfp, nfn, ntp, rep_merge = [], [], {}, 0, 0, 0, 0
    oct_err = 0
    for p in P:
        gt, est = p["gt"], key_fn(p)
        m = T.match(gt, est); mr = {i for i, _ in m}; me = {j for _, j in m}
        for i, n in enumerate(gt):
            (tp_vel if i in mr else fn_vel).append(n[3])
        ntp += len(m); nfn += len(gt) - len(m); nfp += len(est) - len(m)
        for j, e in enumerate(est):
            if j in me: continue
            snd = [g[2] for g in gt if g[0] - 0.05 <= e[0] <= g[1]]
            d = [e[2] - q for q in snd]
            cat = "none"
            for iv, nm in ((12, "+12"), (19, "+19"), (24, "+24"), (-12, "-12"), (0, "unison(timing)")):
                if iv in d: cat = nm; break
            else:
                if any(abs(x) in (1, 2) for x in d): cat = "+-1/2 semitone"
                elif any(x in (28, 31, 36) for x in d): cat = "+28/31/36"
            fp_rel[cat] = fp_rel.get(cat, 0) + 1
        # merged repeated notes: GT has two same-pitch notes within 0.3 s, est only one spanning both
        for i, n in enumerate(gt):
            if i in mr: continue
            prev = [g for g in gt if g[2] == n[2] and 0 < n[0] - g[0] < 0.4]
            if prev and any(e[2] == n[2] and e[0] < n[0] - 0.05 and e[1] > n[0] for e in est): rep_merge += 1
    print(f"## {label}: TP {ntp} FN {nfn} FP {nfp}  recall {ntp/(ntp+nfn):.3f} precision {ntp/(ntp+nfp):.3f}")
    print("  median velocity TP/FN:", np.median(tp_vel), np.median(fn_vel), " FN with vel<50:", round(np.mean(np.array(fn_vel)<50),3), "TP:", round(np.mean(np.array(tp_vel)<50),3))
    print("  FP relation to sounding GT note:", {k: f"{v} ({v/nfp:.0%})" for k, v in sorted(fp_rel.items(), key=lambda x:-x[1])})
    print("  FN that are repeated notes merged into a sustained estimate:", rep_merge, f"({rep_merge/max(nfn,1):.0%} of FN)")
    return dict(tp=ntp, fn=nfn, fp=nfp, fp_rel=fp_rel, rep_merge=rep_merge)

if __name__ == "__main__":
    C = os.path.join(T.ROOT, "cache"); P = pickle.load(open(os.path.join(C, "passages.pkl"), "rb"))
    res = {}
    res["bp_real"] = stats(P, lambda p: p["bp"], "Basic Pitch, real MAESTRO audio (whole-piece run)")
    res["bp_syn"] = stats(P, lambda p: p["bp_syn"], "Basic Pitch, Salamander render")
    tk = os.path.join(C, "transkun.json")
    if os.path.exists(tk):
        TK = json.load(open(tk))
        res["tk_real"] = stats(P, lambda p: [tuple(n) for n in TK[p["pid"] + "_audio"]], "Transkun, real MAESTRO audio")
        res["tk_syn"] = stats(P, lambda p: [tuple(n) for n in TK[p["pid"] + "_syn"]], "Transkun, Salamander render")
    json.dump(res, open(os.path.join(C, "err_stats.json"), "w"), indent=1)
