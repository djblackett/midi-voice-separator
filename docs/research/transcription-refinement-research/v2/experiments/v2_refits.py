"""V2 experiment T, stage 2: train the cheap screening model per fold (pieces 0-7 vs 8-15) and complete the
refit evidence for every cell that the other fold's screening model ranks in its top 60 for a request.

Run: python -I v2_refits.py SOURCE [...]     (updates cache/v2/collect_*.pkl in place; writes cheap models)
"""
import os as _os
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    _os.environ.setdefault(_v, "1")
import glob, os, pickle, sys, warnings
from concurrent.futures import ProcessPoolExecutor
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import trlib as T
import v2lib as L
import v2_collect as VC

OUT = VC.OUT
KMAX = 60
NW = int(os.environ.get("NW", "3"))


def fold(piece):
    return 0 if int(piece) < 8 else 1


def nms_top(cells, score, k, nms=0.06):
    keep = []
    for i in np.argsort(-score):
        p, on = cells[i]
        if any(p == cells[j][0] and abs(on - cells[j][1]) < nms for j in keep):
            continue
        keep.append(int(i))
        if len(keep) >= k:
            break
    return keep


def train_cheap(files, f, max_neg=300000, seed=0):
    Xs, ys = [], []
    for path in files:
        d = pickle.load(open(path, "rb"))
        if fold(d["piece"]) == f:
            continue
        for r in d["requests"]:
            if len(r["cells"]):
                Xs.append(r["X"])
                ys.append(r["y"])
    X, y = np.vstack(Xs).astype(float), np.concatenate(ys)
    rng = np.random.default_rng(seed)
    neg = np.where(y == 0)[0]
    if len(neg) > max_neg:
        keep = np.concatenate([np.where(y == 1)[0], rng.choice(neg, max_neg, replace=False)])
        X, y = X[keep], y[keep]
    m = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=3000))
    m.fit(X, y)
    return m


def complete(args):
    path, models_path = args
    models = pickle.load(open(models_path, "rb"))
    d = pickle.load(open(path, "rb"))
    m = models[(d["source"], fold(d["piece"]))]
    todo = []
    for ri, r in enumerate(d["requests"]):
        if not len(r["cells"]):
            continue
        sc = m.predict_proba(r["X"].astype(float))[:, 1]
        r["p_cheap"] = sc.astype(np.float32)
        cells = [tuple(c) for c in r["cells"]]
        top = nms_top(cells, sc, KMAX)
        r["topk"] = top
        todo += [(ri, i) for i in top if i not in r["ref"]]
    if todo:
        P = VC.passages()
        p = [q for q in P if q["pid"] == d["pid"]][0]
        ctx = L.Ctx(p["audio"], d["inp"], p["raw_note"], p["raw_onset"], generic=True)
        for ri, i in todo:
            pp, on = d["requests"][ri]["cells"][i]
            d["requests"][ri]["ref"][i] = {dd: L.refit_feats(ctx, int(pp), float(on), dd, n_iter=5, generic=(dd == 0.4))
                                           for dd in (0.15, 0.4, 1.0)}
    pickle.dump(d, open(path, "wb"))
    print(d["source"], d["pid"], "completed", len(todo), flush=True)


if __name__ == "__main__":
    srcs = sys.argv[1:]
    models = {}
    mp = os.path.join(OUT, "cheap_models.pkl")
    if os.path.exists(mp):
        models = pickle.load(open(mp, "rb"))
    for s in srcs:
        files = sorted(glob.glob(os.path.join(OUT, f"collect_{s}_*.pkl")))
        for f in (0, 1):
            models[(s, f)] = train_cheap(files, f)
        pickle.dump(models, open(mp, "wb"))
        print("trained cheap models", s, flush=True)
    files = [p for s in srcs for p in sorted(glob.glob(os.path.join(OUT, f"collect_{s}_*.pkl")))]
    with ProcessPoolExecutor(NW) as ex:
        list(ex.map(complete, [(p, mp) for p in files]))
