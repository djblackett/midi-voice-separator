"""Experiment A, step 2: score the repository's twelve separator configurations and two
independent comparators on real public-domain scores.

Inputs
  PIECES   JSON lines from extract.py
  LAB      path to the repository's `separation_lab` release example (read-only use)
  OUT      results JSON

Views
  collapsed  every note on MIDI channel 0 (the hard case: no routing information)
  channels   part index -> channel (sanity check; StrictChannel should be near perfect)

Comparators implemented here (independent of the repository code)
  pathcover  exact minimum-cost path cover by sparse bipartite matching.
             link cost = |pitch step| + alpha * gap_quarters - lam ; end-of-chain cost 0.
             Equivalent to charging lam per chain. Chains are monophonic by construction
             because a link i->j requires onset_j >= end_i.
  rank       oracle-count pitch-rank baseline: a note's voice is its pitch rank (top=0)
             among the notes sounding at its onset, clipped to (parts - 1). Uses the true
             number of parts, so it is an optimistic baseline.

Tuning: alpha and lam are chosen on the DEV split only (sha256(id) first hex digit in
0-4), then frozen and reported on the TEST split. Repository settings are untuned.

Scoring follows the repository's evaluation.md: consecutive-note links in temporal order,
masking events whose observable key (onset, end, pitch, channel, velocity) is not unique.
Run: python3 -I run.py PIECES LAB OUT
"""
import hashlib
import json
import subprocess
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import min_weight_full_bipartite_matching

PPQ = 480
VEL = 88


def split_of(ident):
    return "dev" if hashlib.sha256(ident.encode()).hexdigest()[0] in "01234" else "test"


def view(events, kind):
    """Observation tuples. In the collapsed view one MIDI channel cannot hold two sounding
    notes of the same pitch, so we render as a sequencer would: an earlier note is cut at
    a later same-pitch attack; equal attacks both take the shorter end (and are then
    indistinguishable, so the scorer masks them). Counts of edits are returned."""
    out = []
    for s, e, p, part in events:
        ch = 0 if kind == "collapsed" else (part if part < 9 else part + 1)
        out.append([s, e, p, ch, VEL])
    edits = 0
    if kind == "collapsed":
        by_pitch = defaultdict(list)
        for i, o in enumerate(out):
            by_pitch[o[2]].append(i)
        for idx in by_pitch.values():
            idx.sort(key=lambda i: (out[i][0], out[i][1]))
            for a, b in zip(idx, idx[1:]):
                if out[b][0] < out[a][1]:
                    edits += 1
                    if out[b][0] == out[a][0]:
                        m = min(out[a][1], out[b][1])
                        out[a][1] = out[b][1] = m
                    else:
                        out[a][1] = out[b][0]
    return [tuple(o) for o in out], edits


def canonical(obs):
    """Indices sorted the way the repository parser sorts notes (onset, pitch, end, channel)."""
    return sorted(range(len(obs)), key=lambda i: (obs[i][0], obs[i][2], obs[i][1], obs[i][3]))


def links_from_labels(order, labels, mask):
    last, edges = {}, set()
    for i in order:
        lab = labels[i]
        if lab in last and i not in mask and last[lab] not in mask:
            edges.add((last[lab], i))
        last[lab] = i
    return edges


def f1(pred, ref):
    t = len(pred & ref)
    if not pred and not ref:
        return None
    return 2 * t / (len(pred) + len(ref)), t, len(pred), len(ref)


def path_cover(obs, order, alpha, lam, horizon_groups=4, max_gap_q=8.0):
    """Minimum-cost path cover. Returns chain label per event index."""
    n = len(obs)
    starts = sorted(set(o[0] for o in obs))
    by_start = defaultdict(list)
    for i, o in enumerate(obs):
        by_start[o[0]].append(i)
    import bisect
    rows, cols, vals = [], [], []
    C = 1e4  # positive offset: scipy treats explicit zeros as absent
    for i, (s, e, p, ch, v) in enumerate(obs):
        k = bisect.bisect_left(starts, e)
        for g in starts[k:k + horizon_groups]:
            gap = (g - e) / PPQ
            if gap > max_gap_q:
                break
            for j in by_start[g]:
                cost = abs(obs[j][2] - p) + alpha * gap - lam
                rows.append(i); cols.append(j); vals.append(C + cost)
        rows.append(i); cols.append(n + i); vals.append(C)  # end of chain
    m = csr_matrix((vals, (rows, cols)), shape=(n, 2 * n))
    _, col = min_weight_full_bipartite_matching(m)
    succ = {i: int(c) for i, c in enumerate(col) if c < n}
    pred = {j: i for i, j in succ.items()}
    label = {}
    nxt = 0
    for i in order:
        if i in pred:
            continue
        cur = i
        while True:
            label[cur] = nxt
            if cur not in succ:
                break
            cur = succ[cur]
        nxt += 1
    return [label[i] for i in range(n)]


def pitch_rank(obs, parts):
    labels = []
    for i, (s, e, p, ch, v) in enumerate(obs):
        sounding = [o[2] for o in obs if o[0] <= s < o[1]]
        rank = sorted(sounding, reverse=True).index(p)
        labels.append(min(rank, parts - 1))
    return labels


def run_lab(lab, batch):
    """batch: list of observation lists. Returns per-input (events, outputs)."""
    payload = "".join(json.dumps(b) + "\n" for b in batch)
    res = subprocess.run([lab], input=payload, capture_output=True, text=True, check=True)
    out = []
    for line in res.stdout.splitlines():
        events, _suggestion, outputs = json.loads(line)
        out.append((events, outputs))
    if len(out) != len(batch):
        raise ValueError("incomplete lab batch")
    return out


def lab_labels(obs, events, voice_ids):
    """Map lab output (parser order) back to our indices through unique keys."""
    if len(events) != len(voice_ids) or not all(voice_ids):
        raise ValueError("missing assignment")
    keyed = Counter(map(tuple, obs))
    if Counter(map(tuple, events)) != keyed:
        return None  # round trip changed the observations
    where = defaultdict(list)
    for i, o in enumerate(obs):
        where[tuple(o)].append(i)
    labels = [None] * len(obs)
    for ev, vid in zip(events, voice_ids):
        idx = where[tuple(ev)].pop(0)  # duplicates are masked in scoring anyway
        labels[idx] = vid
    return labels


def main(pieces_path, lab, out_path):
    pieces = [json.loads(line) for line in Path(pieces_path).read_text().splitlines()]
    usable = [p for p in pieces if not p["excluded"]]
    record = {"pieces": len(pieces), "usable": len(usable),
              "excluded": Counter(p["excluded"].split(":")[0] for p in pieces if p["excluded"]),
              "results": []}
    grid = [(a, l) for a in (0.0, 2.0, 4.0, 8.0, 16.0) for l in (8.0, 16.0, 32.0, 64.0, 128.0)]
    for kind in ("collapsed", "channels"):
        views = [view(p["events"], kind) for p in usable]
        obs_list = [v[0] for v in views]
        edit_counts = [v[1] for v in views]
        t0 = time.time()
        lab_out = []
        for k in range(0, len(obs_list), 20):
            chunk = obs_list[k:k + 20]
            try:
                lab_out += run_lab(lab, chunk)
            except subprocess.CalledProcessError:
                for one in chunk:  # isolate inputs the lab adapter rejects
                    try:
                        lab_out += run_lab(lab, [one])
                    except subprocess.CalledProcessError:
                        lab_out.append((None, []))
        lab_secs = time.time() - t0
        for p, obs, edits, (events, outputs) in zip(usable, obs_list, edit_counts, lab_out):
            order = canonical(obs)
            keys = Counter(map(tuple, obs))
            mask = {i for i, o in enumerate(obs) if keys[tuple(o)] > 1}
            truth = [e[3] for e in p["events"]]
            ref = links_from_labels(order, truth, mask)
            row = {"id": p["id"], "corpus": p["corpus"], "split": split_of(p["id"]),
                   "view": kind, "notes": len(obs), "masked": len(mask), "ref_links": len(ref),
                   "parts": p["parts"], "scores": {}, "lab_rejected": events is None,
                   "unison_edits": edits}
            for name, vids, micros in outputs:
                labels = lab_labels(obs, events, vids)
                if labels is None:
                    row["scores"][name] = "roundtrip-mismatch"
                    continue
                row["scores"][name] = f1(links_from_labels(order, labels, mask), ref)
                row.setdefault("micros", {})[name] = micros
            row["scores"]["rank-oracle-count"] = f1(
                links_from_labels(order, pitch_rank(obs, p["parts"]), mask), ref)
            for a, l in grid:
                labels = path_cover(obs, order, a, l)
                row["scores"][f"pathcover a={a} lam={l}"] = f1(
                    links_from_labels(order, labels, mask), ref)
                row.setdefault("chains", {})[f"pathcover a={a} lam={l}"] = len(set(labels))
            record["results"].append(row)
        record[f"lab_seconds_{kind}"] = lab_secs
        print(kind, "done", len(obs_list), "pieces", round(lab_secs, 1), "s in lab", flush=True)
    Path(out_path).write_text(json.dumps(record))


if __name__ == "__main__":
    main(*sys.argv[1:4])
