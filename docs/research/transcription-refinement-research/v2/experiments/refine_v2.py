"""V2: run the unchanged V1 refinement pipeline (refine.process) on the V2 passages, in parallel.
Gives the V1 baseline and the V1 candidate sets on 8 held-out performances.
Run: python -I refine_v2.py source [source ...]   -> cache/feat_v2_{source}.pkl"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import json, os, pickle, sys, warnings
from concurrent.futures import ProcessPoolExecutor
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trlib as T
import refine
C = os.path.join(T.ROOT, "cache")
NW = int(os.environ.get("NW", "3"))
def job(args):
    i, source = args
    P = pickle.load(open(os.path.join(C, "passages_v2.pkl"), "rb"))
    tkp = os.path.join(C, "transkun_v2.json")
    TK = json.load(open(tkp)) if os.path.exists(tkp) else {}
    bpc = {}
    r = refine.process(P[i], source, TK, bpc)
    r["bpcache"] = bpc
    print(source, P[i]["pid"], len(r["add"]), sum(x["label"] for x in r["add"]), flush=True)
    return r
if __name__ == "__main__":
    n = len(pickle.load(open(os.path.join(C, "passages_v2.pkl"), "rb")))
    for source in sys.argv[1:]:
        with ProcessPoolExecutor(NW) as ex:
            res = list(ex.map(job, [(i, source) for i in range(n)]))
        pickle.dump(res, open(os.path.join(C, f"feat_v2_{source}.pkl"), "wb"))
