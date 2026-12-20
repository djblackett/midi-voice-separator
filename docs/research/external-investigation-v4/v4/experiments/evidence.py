"""V4 evidence features for repair hypotheses, in three independent groups.

  S  symbolic-pattern  support, number of occurrences, relatedness (from the matcher), match fit
  H  harmonic/context  pitch-class support in the surrounding beat, overtone and duplicate relations,
                       register fit, duration
  A  local audio       harmonic salience, onset gain and odd-harmonic 'own' evidence at the exact
                       (time, pitch) the hypothesis concerns; computed only at those points

Each feature is oriented so that larger means "more likely a real error" where that is obvious;
the logistic combiner learns signs anyway. Features are computed without the reference.
"""
from __future__ import annotations

import numpy as np

from detectors import Ctx
from v4lib import PPQ, LocalAudio, ms, tick_sec

S_FEATS = ["support", "n_log", "related", "match"]
H_FEATS = ["pc_w", "overtone", "dup", "short", "reg_gap", "dur_log"]
A_FEATS = ["a_sal", "a_gain", "a_own", "a_fund", "a_alt"]


def features(h, obs, ctx: Ctx, audio: LocalAudio | None):
    f = {}
    o = obs
    # ---- S
    f["support"] = h.feats.get("support", 0.0)
    f["n_log"] = float(np.log1p(h.feats.get("n", 0)))
    f["related"] = h.feats.get("related", 0.0)
    f["match"] = h.feats.get("match", 0.0)
    # ---- H
    if h.kind == "insert":
        t, p = h.s, h.p
    elif h.kind in ("octave",):
        t, p = o[h.targets[0]]["s"], h.p
    else:
        j = h.targets[-1]
        t, p = (h.s if h.kind in ("split", "retime") else o[j]["s"]), o[j]["p"]
    excl = set(h.targets)
    f["pc_w"] = ctx.pc_weight(t, p % 12, exclude=excl)
    conc = [k for k in ctx.around(t - ms(40), t + ms(40)) if k not in excl and abs(o[k]["s"] - t) <= ms(40)]
    f["overtone"] = float(any(p - o[k]["p"] in (12, 19, 24) for k in conc))
    f["dup"] = float(any(o[k]["p"] == p for k in conc))
    if h.targets:
        j = h.targets[-1]
        d = o[j]["e"] - o[j]["s"]
    else:
        d = h.e - h.s
    f["short"] = float(d < ms(80))
    f["dur_log"] = float(np.log1p(d / ms(1)))
    nb = [o[k]["p"] for k in ctx.around(t - PPQ, t + PPQ) if k not in excl]
    f["reg_gap"] = float(min((abs(q - p) for q in nb), default=24)) / 12.0
    # ---- A
    if audio is not None:
        ts = tick_sec(t)
        f["a_sal"] = audio.salience(ts + 0.01, p)
        f["a_gain"] = audio.onset_gain(ts, p)
        own, fund = audio.own_evidence(ts + 0.01, p)
        f["a_own"] = own
        f["a_fund"] = fund
        if h.kind == "octave":
            j = h.targets[0]
            own2, _ = audio.own_evidence(ts + 0.01, o[j]["p"])
            f["a_alt"] = own - own2  # evidence for the proposed pitch over the observed one
        elif h.kind == "merge":
            b = h.targets[1]
            f["a_alt"] = -audio.onset_gain(tick_sec(o[b]["s"]), p)  # no new attack -> merge
        elif h.kind == "retime":
            j = h.targets[0]
            f["a_alt"] = audio.onset_gain(ts, p) - audio.onset_gain(tick_sec(o[j]["s"]), p)
        elif h.kind == "duration":
            j = h.targets[0]
            mid = tick_sec((min(h.e, o[j]["e"]) + max(h.e, o[j]["e"])) / 2)
            sal = audio.salience(mid, p, 0.04)
            f["a_alt"] = -sal if h.e < o[j]["e"] else sal  # sound still present supports the longer end
        elif h.kind == "delete":
            f["a_alt"] = -own
        else:
            f["a_alt"] = f["a_gain"]
    else:
        for k in A_FEATS:
            f[k] = 0.0
    return f


class Logistic:
    """L2-regularised logistic regression (numpy + scipy), standardised features."""

    def __init__(self, names, l2=1.0):
        self.names = names
        self.l2 = l2

    def fit(self, X, y):
        from scipy.optimize import minimize
        X = np.asarray(X, float); y = np.asarray(y, float)
        self.mu = X.mean(0); self.sd = X.std(0) + 1e-9
        Z = np.c_[np.ones(len(X)), (X - self.mu) / self.sd]

        def loss(w):
            z = Z @ w
            l = np.sum(np.logaddexp(0, z) - y * z) + 0.5 * self.l2 * np.sum(w[1:] ** 2)
            g = Z.T @ (1 / (1 + np.exp(-z)) - y) + self.l2 * np.r_[0, w[1:]]
            return l, g
        self.w = minimize(loss, np.zeros(Z.shape[1]), jac=True, method="L-BFGS-B").x
        return self

    def predict(self, X):
        X = np.asarray(X, float)
        Z = np.c_[np.ones(len(X)), (X - self.mu) / self.sd]
        return 1 / (1 + np.exp(-(Z @ self.w)))
