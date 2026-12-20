"""Score repair hypotheses under evidence variants; precision-recall per kind; false corrections;
deliberate-variation and expressive-timing false corrections; asymmetric cost.

Usage:
  python analyze.py dev DEV.jsonl OUTPREFIX              grouped 5-fold cross-validation on dev
  python analyze.py eval DEV.jsonl EVAL.jsonl OUTPREFIX  train on all dev, test once on eval
"""
import hashlib
import json
import sys
from collections import Counter, defaultdict

import numpy as np

from evidence import A_FEATS, H_FEATS, S_FEATS, Logistic
from v4lib import REPAIRS

SOURCES = ["B1-grid", "B1-trim", "B2-merge", "B3-register", "B5-harmony", "B6-duplicate", "B7-ghost", "B8-gap", "P-consensus"]
VARIANTS = {
    "S-only (pattern support)": None,
    "S x match (double-counted)": None,
    "H-only (harmony/context)": ("H",),
    "A-only (local audio)": ("A",),
    "symbolic: heuristics + H": ("src", "H"),
    "symbolic + pattern: + S": ("src", "S", "H"),
    "audio-assisted: + A": ("src", "S", "H", "A"),
}
KINDS = ["delete", "insert", "octave", "merge", "split", "retime", "duration"]


def load(path):
    H, C = [], []
    for l in open(path):
        r = json.loads(l)
        (H if r["t"] == "hyp" else C).append(r)
    return H, C


def effective(h):
    """A retime or duration hypothesis counts as a repair only on a note whose primary error is
    that kind (a later end on a split fragment is not a duration repair)."""
    if h["kind"] in ("retime", "duration"):
        h["ok"] = bool(h["ok"]) and h["truth_kind"] == [REPAIRS[h["kind"]]]
    return h


def pool(H):
    """Baseline and guarded consensus hypotheses in one pool. The unguarded consensus run
    (sub consensus-noguard), the confirmed and the paired sets are kept for the separate
    comparisons in exp2.py and the table at the end of this report."""
    return [effective(h) for h in H if h["sub"] in ("baseline", "consensus")]


def X_of(rows, groups):
    cols = []
    if "src" in groups:
        cols += [f"src={s}" for s in SOURCES]
    if "S" in groups:
        cols += S_FEATS
    if "H" in groups:
        cols += H_FEATS
    if "A" in groups:
        cols += A_FEATS
    X = []
    for r in rows:
        x = []
        for c in cols:
            if c.startswith("src="):
                x.append(1.0 if r["source"] == c[4:] else 0.0)
            else:
                x.append(float(r["f"].get(c, 0.0)))
        X.append(x)
    return np.array(X), cols


def fold_of(piece):
    return int(hashlib.sha256(piece.encode()).hexdigest()[:4], 16) % 5


def score_variant(name, train, test):
    """Returns scores for test rows (per kind models)."""
    out = np.zeros(len(test))
    if name.startswith("S-only"):
        return np.array([r["f"]["support"] if r["source"] == "P-consensus" else r["bscore"] * 0.5 for r in test])
    if name.startswith("S x match"):
        return np.array([(r["f"]["support"] * max(r["f"]["related"], 0.01) * max(r["f"]["match"], 0.01)) if r["source"] == "P-consensus" else r["bscore"] * 0.5 for r in test])
    groups = VARIANTS[name]
    for k in KINDS:
        tr = [r for r in train if r["kind"] == k]
        idx = [i for i, r in enumerate(test) if r["kind"] == k]
        if not idx:
            continue
        if len(tr) < 20 or len({r["ok"] for r in tr}) < 2:
            out[idx] = 0.0
            continue
        Xtr, _ = X_of(tr, groups)
        m = Logistic(None, l2=1.0).fit(Xtr, [r["ok"] for r in tr])
        Xte, _ = X_of([test[i] for i in idx], groups)
        out[idx] = m.predict(Xte)
    return out


def dedupe(rows, scores):
    best = {}
    for r, s in zip(rows, scores):
        key = (r["piece"], r["cond"], r["timbre"], r["kind"], json.dumps(r["truth_kind"]), r["f"].get("pc_w"), r["f"].get("dur_log"), r["f"].get("a_sal"))
        if key not in best or s > best[key][1]:
            best[key] = (r, s)
    rs = [v[0] for v in best.values()]
    return rs, np.array([v[1] for v in best.values()])


def curve(rows, scores, n_err):
    o = np.argsort(-scores)
    tp = fp = fc = var = expr = 0
    pts = []
    for i in o:
        r = rows[i]
        if r["ok"]:
            tp += 1
        else:
            fp += 1
            fc += r["fc"]
            var += r["on_var"]
            expr += r["on_expr"]
        pts.append((float(scores[i]), tp / (tp + fp), tp / max(1, n_err), tp, fp, fc, var, expr))
    return pts


def at_precision(pts, p):
    ok = [x for x in pts if x[1] >= p]
    if not ok:
        return {"recall": 0.0, "tp": 0, "fp": 0, "fc": 0, "var": 0, "expr": 0}
    best = max(ok, key=lambda x: x[2])
    return {"recall": best[2], "tp": best[3], "fp": best[4], "fc": best[5], "var": best[6], "expr": best[7]}


def ap(pts):
    if not pts:
        return 0.0
    s, prev = 0.0, 0.0
    for x in pts:
        if x[2] > prev:
            s += x[1] * (x[2] - prev); prev = x[2]
    return s


def counts(C, subset):
    n = Counter()
    for c in C:
        if subset(c):
            for k, v in c["errors"].items():
                n[k] += v
    return n


def thresholds(rows, scores, primary, target=0.9):
    """Per kind, the lowest score whose cumulative precision on the primary subset is >= target."""
    th = {}
    for k in KINDS:
        rs = [(s, r["ok"]) for r, s in zip(rows, scores) if r["kind"] == k and primary(r)]
        rs.sort(key=lambda x: -x[0])
        tp = fp = 0
        best = None
        for s_, ok in rs:
            tp += ok; fp += (not ok)
            if tp / (tp + fp) >= target:
                best = s_
        th[k] = best if best is not None else float("inf")
    return th


def summarize(rows, scores, C, subset, label, th=None):
    rows_s = [(r, s) for r, s in zip(rows, scores) if subset(r)]
    if not rows_s:
        return []
    rs, ss = zip(*rows_s)
    rs, ss = dedupe(list(rs), np.array(ss))
    n = counts(C, subset)
    out = []
    for k in KINDS:
        idx = [i for i, r in enumerate(rs) if r["kind"] == k]
        if not idx:
            continue
        err = n.get(REPAIRS[k], 0)
        pts = curve([rs[i] for i in idx], ss[idx], err)
        sel = [rs[i] for i in idx if th is not None and ss[i] >= th.get(k, float("inf"))]
        op = {"tp": sum(r["ok"] for r in sel), "fp": sum(not r["ok"] for r in sel), "fc": sum(r["fc"] for r in sel if not r["ok"]),
              "var": sum(r["on_var"] for r in sel if not r["ok"]), "expr": sum(r["on_expr"] for r in sel if not r["ok"])}
        out.append({"subset": label, "kind": k, "errors": err, "hyps": len(idx), "AP": ap(pts) if err else None, "op": op,
                    "@P90": at_precision(pts, 0.9), "@P80": at_precision(pts, 0.8), "@P95": at_precision(pts, 0.95),
                    "all": {"tp": pts[-1][3], "fp": pts[-1][4], "fc": pts[-1][5], "var": pts[-1][6], "expr": pts[-1][7]}})
    return out


def subsets(split):
    if split == "dev":
        return [("synth design", lambda r: r["src"] == "synth" and r["cond"] == "design"),
                ("synth clean (variations only)", lambda r: r["src"] == "synth" and r["cond"] == "clean"),
                ("Basic Pitch (V2+V3 dev)", lambda r: r["src"] == "bp")]
    return [("synth design", lambda r: r["src"] == "synth" and r["cond"] == "design"),
            ("synth held-out families", lambda r: r["src"] == "synth" and r["cond"] == "heldout"),
            ("synth clean (variations only)", lambda r: r["src"] == "synth" and r["cond"] == "clean"),
            ("Basic Pitch held-out pieces", lambda r: r["src"] == "bp"),
            ("held-out pieces, design corruption", lambda r: r["src"] == "real+" and r["cond"] == "design"),
            ("held-out pieces, held-out families", lambda r: r["src"] == "real+" and r["cond"] == "heldout")]


def main():
    mode = sys.argv[1]
    if mode == "dev":
        H, C = load(sys.argv[2]); out = sys.argv[3]
        P = pool(H)
        res = []
        for name in VARIANTS:
            scores = np.zeros(len(P))
            for f in range(5):
                tr = [r for r in P if fold_of(r["piece"]) != f]
                te_idx = [i for i, r in enumerate(P) if fold_of(r["piece"]) == f]
                sc = score_variant(name, tr, [P[i] for i in te_idx])
                scores[te_idx] = sc
            th = thresholds(P, scores, lambda r: r["cond"] != "clean")
            for lab, sub in subsets("dev"):
                for row in summarize(P, scores, C, sub, lab, th):
                    row["variant"] = name
                    res.append(row)
        split = "dev"
    else:
        Hd, Cd = load(sys.argv[2]); He, C = load(sys.argv[3]); out = sys.argv[4]
        Pd, P = pool(Hd), pool(He)
        res = []
        for name in VARIANTS:
            # thresholds come from cross-validated dev scores only
            dsc = np.zeros(len(Pd))
            for f in range(5):
                tr = [r for r in Pd if fold_of(r["piece"]) != f]
                te_idx = [i for i, r in enumerate(Pd) if fold_of(r["piece"]) == f]
                dsc[te_idx] = score_variant(name, tr, [Pd[i] for i in te_idx])
            th = thresholds(Pd, dsc, lambda r: r["cond"] != "clean")
            scores = score_variant(name, Pd, P)
            for lab, sub in subsets("eval"):
                for row in summarize(P, scores, C, sub, lab, th):
                    row["variant"] = name
                    res.append(row)
        H = He
        split = "eval"
    json.dump(res, open(out + ".json", "w"), indent=1)
    L = [f"# V4 repair hypotheses, {split}", "",
         "R@P90 = recall at the best threshold whose precision is at least 90%; FC = false corrections (a",
         "correct note would be changed, or a note inserted where none is missing); var = false corrections",
         "on deliberate variations; expr = false retimes of expressive timing. All-hyp columns accept everything.", ""]
    for lab, _ in subsets(split):
        L.append(f"## {lab}")
        L.append("| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |")
        L.append("| --- | --- | --: | --: | --: | --- | --- |")
        for k in KINDS:
            for name in VARIANTS:
                rr = [r for r in res if r["subset"] == lab and r["kind"] == k and r["variant"] == name]
                if not rr:
                    continue
                r = rr[0]
                a = r["all"]
                op = r["op"]
                apv = "–" if r["AP"] is None else f"{100 * r['AP']:.1f}"
                rec = "–" if not r["errors"] else f"{100 * r['@P90']['recall']:.1f}"
                L.append(f"| {k} | {name} | {r['errors']} | {apv} | {rec} | {op['tp']} / {op['fp']} / {op['fc']} / {op['var']} / {op['expr']} | {a['tp']} / {a['fp']} |")
        L.append("")
    # single confirmed example vs consensus on the same figures
    L.append("## Single confirmed occurrence vs consensus, same figures (pattern support alone)")
    L.append("| subset | set | hyps | correct | precision | false corrections | on variations |")
    L.append("| --- | --- | --: | --: | --: | --: | --: |")
    for lab, sub in subsets(split):
        for st in ("confirmed", "consensus-paired"):
            rr = [r for r in H if r["t"] == "hyp" and r["set"] == st and sub(r)]
            if rr:
                ok = sum(r["ok"] for r in rr)
                L.append(f"| {lab} | {st} | {len(rr)} | {ok} | {100 * ok / len(rr):.1f} | {sum(r['fc'] for r in rr)} | {sum(r['on_var'] for r in rr)} |")
    open(out + ".md", "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    main()
