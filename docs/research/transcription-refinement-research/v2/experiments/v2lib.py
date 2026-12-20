"""V2 library: targeted hypothesis search (generation independent of any detector) and the stronger verifier.

Modules (kept separate so each can be tested alone):
  Ctx            global preprocessing for one recording + imported MIDI (templates, spectra, posteriors)
  cell features  cheap evidence for every (pitch, onset) cell in a request region, vectorised
  refit          local KL-NMF refits for (pitch, onset, duration) hypotheses, free or attack-constrained
  Request        a musician's or a symbolic/engine request: pitch set, onset interval, duration options
  search         generate -> cheap screen -> refit top-K -> rank -> accept or abstain

A hypothesis is always compared with the null hypothesis "no additional note": every refit feature is the
loss of the current MIDI explanation minus the loss with the hypothesis added, in the same frames.
"""
import functools
import time

import numpy as np

import trlib as T

ONSET_TOL = 0.05


# ------------------------------------------------------------------ spectra
def flux_spec(x, nfft):
    import librosa
    S = np.abs(librosa.stft(x, n_fft=nfft, hop_length=T.HOP, window="hann", center=True))
    L = np.log1p(100 * S)
    return np.maximum(0, np.diff(L, axis=1, prepend=L[:, :1])).astype(np.float32)


@functools.lru_cache(maxsize=None)
def partial_bins(p, nfft, kmax=12):
    f = T.partial_freqs(p, kmax)
    return np.round(f / (T.SR / nfft)).astype(int), f


class Ctx:
    """Global preprocessing for one passage. inp = imported (imperfect) MIDI notes."""

    def __init__(self, x, inp, raw_note=None, raw_on=None, generic=True, nffts=(512, 1024, 2048)):
        tm = time.perf_counter()
        self.x, self.inp = x, list(inp)
        self.V, _ = T.pitch_spec(x)
        self.TT = self.V.shape[1]
        self.flux = {n: flux_spec(x, n) for n in nffts}
        self.W, self.H, self.Hm = T.fit_passage(self.V, self.inp, "adapted")
        if generic:
            self.Wg, self.Hg, _ = T.fit_passage(self.V, self.inp, "generic")
        S, _ = T.residual_salience(self.V, self.W, self.H)
        from scipy.ndimage import uniform_filter1d
        Sm = uniform_filter1d(S, 3, axis=1)
        rise = np.maximum(0, np.diff(Sm, axis=1, prepend=Sm[:, :1]))
        self.res_rise = rise / (np.percentile(rise[rise > 0], 99) + 1e-9 if np.any(rise > 0) else 1.0)
        self.raw_note, self.raw_on = raw_note, raw_on
        self.L0 = {}
        self.t_global = time.perf_counter() - tm
        # per-note arrays for fast "sounding at t" queries
        a = np.array([[n[0], n[1], n[2]] for n in self.inp]) if self.inp else np.zeros((0, 3))
        self._on, self._off, self._p = a[:, 0], a[:, 1], a[:, 2].astype(int)

    def sounding(self, t, tol=0.05):
        m = (self._on - tol <= t) & (t <= self._off)
        return self._p[m]

    def existing(self, p, t, tol=ONSET_TOL):
        return bool(np.any((self._p == p) & (np.abs(self._on - t) <= tol)))


# ------------------------------------------------------------------ cheap cell features
CHEAP = ["oe512", "oe1024", "oe2048", "n_unshared", "harm_up", "harm_dn", "res_rise", "bp_note", "bp_onset",
         "restrike", "pitch"]


def shared_mask(snd, nfft, nbins, tol_cents=40.0):
    """Bins (at this nfft) within tol of a partial (k<=24) of any sounding note."""
    m = np.zeros(nbins, bool)
    binhz = T.SR / nfft
    for q in snd:
        for f in T.partial_freqs(int(q), 24):
            c = f / binhz
            w = max(1.0, c * (2 ** (tol_cents / 1200) - 1))
            m[max(0, int(np.floor(c - w))):min(nbins, int(np.ceil(c + w)) + 1)] = True
    return m


def cell_features(ctx, pitches, onsets):
    """Feature matrix for every (pitch, onset) cell. Returns (cells list, X array)."""
    cells, X = [], []
    for on in onsets:
        snd = ctx.sounding(on)
        t = int(round(on * T.FPS))
        masks = {n: shared_mask(snd, n, ctx.flux[n].shape[0]) for n in ctx.flux}
        for p in pitches:
            if ctx.existing(p, on):
                continue
            row = {}
            nu = 0
            for n, F in ctx.flux.items():
                bins, _ = partial_bins(int(p), n)
                bins = bins[bins < F.shape[0] - 1]
                keep = bins[~masks[n][bins]]
                if n == 1024:
                    nu = len(keep)
                a, b = max(0, t - 2), min(F.shape[1], t + 4)
                if len(keep) == 0 or b <= a:
                    row[f"oe{n}"] = 0.0
                    continue
                val = F[keep, a:b].max(axis=1).mean()
                ba, bb = max(0, t - 25), max(1, t - 5)
                base = F[keep, ba:bb].mean() if bb > ba else 0.0
                row[f"oe{n}"] = float(val - base)
            hu, hd = T.harmonic_relation(int(p), [int(q) for q in snd])
            i = int(p) - 21
            rr = float(ctx.res_rise[i, max(0, t - 2):t + 4].max()) if 0 <= i < 88 else 0.0
            bn = bo = 0.0
            if ctx.raw_note is not None and 0 <= i < 88:
                s, e = max(0, t - 3), min(ctx.raw_note.shape[0], t + 6)
                bn = float(ctx.raw_note[s:e, i].max()) if e > s else 0.0
                s, e = max(0, t - 2), min(ctx.raw_on.shape[0], t + 3)
                bo = float(ctx.raw_on[s:e, i].max()) if e > s else 0.0
            row.update(n_unshared=nu, harm_up=hu, harm_dn=hd, res_rise=rr, bp_note=bn, bp_onset=bo,
                       restrike=float(int(p) in set(snd.tolist())), pitch=(p - 21) / 87.0)
            cells.append((int(p), float(on)))
            X.append([row[k] for k in CHEAP])
    return cells, np.array(X, float).reshape(-1, len(CHEAP))


# ------------------------------------------------------------------ local refits
def _lfit(V, W, H, Hm, a, b, n_iter, add=None, attack=False):
    """KL refit of activations in frames [a,b). add=(p, on, off) adds a hypothesis row/cells.
    attack=True constrains the hypothesis cells to an attack-then-decay profile: zero before the onset,
    free for 3 frames, then non-increasing (it cannot absorb energy that rises later)."""
    rows = list(np.where(Hm[:, a:b].any(axis=1))[0])
    M = Hm[:, a:b]
    hr = None
    if add is not None:
        p, on, off = add
        hr = int(p) - 21
        c0 = max(0, T.t2f(on - 0.03) - a)
        c1 = min(b - a, T.t2f(off + 0.35) + 1 - a)
        M = M.copy()
        M[hr, c0:c1] = 1.0
        if hr not in rows:
            rows.append(hr)
            rows.sort()
    rows = np.array(rows)
    Ml = M[rows]
    Wl = W[:, rows]
    floor = 0.05 * (H[H > 0].mean() if np.any(H > 0) else 1.0)
    Hl = np.where(Ml > 0, np.maximum(H[rows, a:b], floor), 0).astype(np.float32)
    Vl = V[:, a:b]
    den = Wl.sum(axis=0)[:, None] + T.EPS
    if add is not None and attack:
        k = int(np.where(rows == hr)[0][0])
        own = np.zeros(b - a, bool)
        own[c0:c1] = True
        # cells of the hypothesis row that belong to other notes stay free
        other = Hm[hr, a:b] > 0
    for _ in range(n_iter):
        Hl *= (Wl.T @ (Vl / (Wl @ Hl + T.EPS))) / den
        Hl *= Ml
        if add is not None and attack:
            seg = Hl[k, c0 + 3:c1]
            if len(seg):
                free = other[c0 + 3:c1]
                cm = np.minimum.accumulate(np.concatenate([[Hl[k, c0:c0 + 3].max()], seg]))[1:]
                Hl[k, c0 + 3:c1] = np.where(free, seg, cm)
    return T.kl(Vl, Wl @ Hl)


def refit_feats(ctx, p, on, dur, n_iter=5, generic=False, attack=True):
    a = max(0, T.t2f(on - 0.25))
    b = min(ctx.TT, T.t2f(on + min(dur, 1.2) + 0.25) + 1)
    out = {}
    models = [("", ctx.W, ctx.H)] + ([("_gen", ctx.Wg, ctx.Hg)] if generic else [])
    for tag, W, H in models:
        key = (a, b, n_iter, tag)
        if key not in ctx.L0:
            ctx.L0[key] = _lfit(ctx.V, W, H, ctx.Hm, a, b, n_iter)
        L0 = ctx.L0[key]
        L1 = _lfit(ctx.V, W, H, ctx.Hm, a, b, n_iter, add=(p, on, on + dur))
        out["dl_rel" + tag] = (L0 - L1) / (L0 + 1e-9)
        out["dl_log" + tag] = float(np.log1p(max(L0 - L1, 0)))
        if attack and tag == "":
            La = _lfit(ctx.V, W, H, ctx.Hm, a, b, n_iter, add=(p, on, on + dur), attack=True)
            out["dl_rel_att"] = (L0 - La) / (L0 + 1e-9)
            out["att_ratio"] = (L0 - La) / (abs(L0 - L1) + 1e-9)
    return out


REFIT = ["dl_rel", "dl_log", "dl_rel_att", "att_ratio"]


# ------------------------------------------------------------------ requests and search
class Request:
    """pitches: iterable of MIDI pitches; t0,t1: onset interval (s); kind: label for reporting."""

    def __init__(self, pitches, t0, t1, kind, meta=None):
        self.pitches = [int(p) for p in pitches if 21 <= p <= 108]
        self.t0, self.t1, self.kind = float(t0), float(t1), kind
        self.meta = meta or {}


def grid(t0, t1, step):
    return list(np.round(np.arange(t0, t1 + 1e-9, step), 4))


def search(ctx, req, cheap_model, full_model, step=0.02, durs=(0.15, 0.4, 1.0), top_k=30, n_iter=5,
           generic=False, adaptive=False, nms=0.06, return_all=False):
    """Returns ranked hypotheses [(p, on, dur, p_full, p_cheap)], plus timing and counts."""
    tm = time.perf_counter()
    on_grid = grid(req.t0, req.t1, step * (2 if adaptive else 1))
    cells, X = cell_features(ctx, req.pitches, on_grid)
    t_cheap = time.perf_counter() - tm
    if not cells:
        return dict(hyps=[], t=time.perf_counter() - tm, n_cells=0, n_refits=0, t_cheap=t_cheap)
    pc = cheap_model.predict_proba(X)[:, 1]
    order = np.argsort(-pc)
    # non-maximum suppression in onset within a pitch, then top-K
    keep = []
    for i in order:
        p, on = cells[i]
        if any(p == cells[j][0] and abs(on - cells[j][1]) < nms for j in keep):
            continue
        keep.append(i)
        if len(keep) >= top_k:
            break
    if adaptive:   # refine onsets of survivors at the fine step
        extra = []
        for i in keep:
            p, on = cells[i]
            for d in (-step, step):
                if req.t0 <= on + d <= req.t1:
                    extra.append((p, round(on + d, 4)))
        if extra:
            c2, X2 = [], []
            for p, on in extra:
                cc, xx = cell_features(ctx, [p], [on])
                c2 += cc
                X2 += list(xx)
            if c2:
                cells = cells + c2
                X = np.vstack([X, np.array(X2)])
                pc = np.concatenate([pc, cheap_model.predict_proba(np.array(X2))[:, 1]])
                keep = keep + list(range(len(cells) - len(c2), len(cells)))
    hyps, n_ref = [], 0
    for i in keep:
        p, on = cells[i]
        best = None
        for d in durs:
            if d > 0.2 and on + 0.2 > ctx.TT / T.FPS:
                continue
            f = refit_feats(ctx, p, on, d, n_iter=n_iter, generic=generic)
            n_ref += 3 if not generic else 5
            row = np.concatenate([X[i], [f[k] for k in REFIT]])
            pf = float(full_model.predict_proba(row[None, :])[0, 1])
            if best is None or pf > best[3]:
                best = (p, on, d, pf, float(pc[i]), row)
        hyps.append(best)
    hyps.sort(key=lambda h: -h[3])
    out = dict(hyps=[h[:5] for h in hyps], rows=[h[5] for h in hyps], t=time.perf_counter() - tm, n_cells=len(cells),
               n_refits=n_ref, t_cheap=t_cheap)
    if return_all:
        out["cells"], out["X"], out["pc"] = cells, X, pc
    return out


def hit(h, targets, tol=ONSET_TOL):
    """Does hypothesis (p, on, ...) match any target note (on, off, p, v)?"""
    return any(h[0] == g[2] and abs(h[1] - g[0]) <= tol for g in targets)


def lfit_multi(ctx, adds, a, b, n_iter=5, W=None, H=None):
    """Local refit in frames [a,b) with several hypotheses (p, on, off) added at once."""
    W = ctx.W if W is None else W
    H = ctx.H if H is None else H
    M = ctx.Hm[:, a:b].copy()
    for p, on, off in adds:
        c0 = max(0, T.t2f(on - 0.03) - a)
        c1 = min(b - a, T.t2f(off + 0.35) + 1 - a)
        M[int(p) - 21, c0:c1] = 1.0
    rows = np.where(M.any(axis=1))[0]
    Ml, Wl = M[rows], W[:, rows]
    floor = 0.05 * (H[H > 0].mean() if np.any(H > 0) else 1.0)
    Hl = np.where(Ml > 0, np.maximum(H[rows, a:b], floor), 0).astype(np.float32)
    Vl = ctx.V[:, a:b]
    den = Wl.sum(axis=0)[:, None] + T.EPS
    for _ in range(n_iter):
        Hl *= (Wl.T @ (Vl / (Wl @ Hl + T.EPS))) / den
        Hl *= Ml
    return T.kl(Vl, Wl @ Hl)
