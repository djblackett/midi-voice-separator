"""Frozen evidence probes. No reference, corpus, work ID or part count in votes()."""
from collections import Counter, defaultdict
from itertools import pairwise
from random import Random
from statistics import median

from .pool import edges
from .run import PPQ

GLOBAL = "Global/Balanced"
CONTIG = "Contig/StrictChannel"
FIGURES = ("Melody", "Transposed", "Rhythm", "Ostinato", "Arpeggio")


def sign(x):
    return int(x > 0) - int(x < 0)


def predecessors(labels):
    return {j: i for i, j in edges(labels)}


def motifs(figures):
    index = defaultdict(list)
    for figure in figures:
        kinds = [figure["kind"]]
        if kinds == ["Melody"] and any(o["transposition"] for o in figure["occurrences"]):
            kinds.append("Transposed")
        for occurrence in figure["occurrences"]:
            path = list(pairwise(occurrence["notes"]))
            for edge in path:
                index[edge].append((kinds, path))
    return index


def features(obs, pred, i, j, patterns, motions):
    start, end, pitch, *_ = obs[i]
    onset, release, target, *_ = obs[j]
    history = [i]
    while len(history) < 8 and history[-1] in pred:
        history.append(pred[history[-1]])
    register = [obs[k][2] for k in history]
    step = abs(target - pitch)
    gap = onset - end
    costs = {
        "pitch": step, "gap": gap, "duration": abs((release - onset) - (end - start)),
        "register": max(0, min(register) - target, target - max(register)),
        "median8": abs(target - median(register)),
        "contour": abs(target - 2 * pitch + register[1]) if len(history) > 1 else step,
        "spacing": abs(onset - 2 * start + obs[history[1]][0]) if len(history) > 1 else gap,
        "local": PPQ * step + 2 * gap,
    }
    flags = set()
    for kinds, path in patterns.get((i, j), []):
        flags.update(kinds)
        if all(pred.get(b) == a for a, b in path):
            flags.add("intact")
    for r in motions.get((i, j), []):
        if r["before"] is None or pred.get(i) == r["before"]:
            flags.add("resolution" if r["accepted"] else "withheld")
    return costs, flags


def votes(analysis):
    obs = analysis["events"]
    preds = [predecessors(analysis["systems"][k]) for k in (GLOBAL, CONTIG)]
    patterns = motifs(analysis["figures"])
    motions = defaultdict(list)
    for r in analysis["resolutions"]:
        motions[r["from"], r["to"]].append(r)
    trials = []
    for j in range(len(obs)):
        a, b = (p.get(j) for p in preds)
        if a == b:
            continue
        if a is None or b is None:
            trials.append((j, a, b, {}, []))
            continue
        (x, g), (y, c) = [features(obs, p, i, j, patterns, motions)
                          for p, i in zip(preds, (a, b))]
        # +1 favours Global. Presence shared by both candidates cancels.
        v = {k: sign(y[k] - x[k]) for k in x}
        for k in (*FIGURES, "intact", "resolution", "withheld"):
            v[k] = int(k in g) - int(k in c)
        # Pool one vote per family. The transposition and intact probes
        # overlap the main figure families and stay separate.
        v["structure"] = sign(sum(v[k] for k in ("Melody", "Rhythm", "Ostinato",
                                                 "Arpeggio", "resolution")))
        v["history"] = sign(sum(v[k] for k in ("local", "median8", "contour", "spacing")))
        v["combined"] = sign(v["history"] + v["structure"])
        v["tieBreak"] = v["history"] or v["structure"]
        trials.append((j, a, b, v, sorted(g | c)))
    # Keep the piece's vote frequency, abstentions and side bias.
    shuffled = [v["structure"] for _, _, _, v, _ in trials if v]
    Random(1505).shuffle(shuffled)
    for _, _, _, v, _ in trials:
        if v:
            v["shuffled"] = shuffled.pop()
            v["shuffledTie"] = v["history"] or v["shuffled"]
    return trials


def strata(obs, truth, mask):
    gold = predecessors(truth)
    delta = Counter(o[0] for o in obs)
    delta.subtract(o[1] for o in obs)
    attacks = defaultdict(list)
    for j in gold:
        attacks[obs[j][0]].append(j)
    tags = defaultdict(list)
    for j, i in gold.items():
        t, _, pitch, *_ = obs[j]
        if i in mask or j in mask:
            tags[j].append("masked")
            continue
        if delta[t]:
            tags[j].append("boundary")
        if t - obs[i][1] > PPQ:
            tags[j].append("rest")
        if any(k not in mask and gold[k] not in mask and
               (pitch - obs[k][2]) * (obs[i][2] - obs[gold[k]][2]) < 0 for k in attacks[t]):
            tags[j].append("crossing")
        if any(k in mask for k in attacks[t]):
            tags[j].append("unison")
    return tags


def evaluate(analysis, truth, mask):
    trials = votes(analysis)
    obs = analysis["events"]
    tags = strata(obs, truth, mask)
    gold = predecessors(truth)
    results = []
    for j, a, b, v, present in trials:
        ref = gold.get(j)
        if mask.intersection((a, b, j, ref)):
            status = "masked"
        elif not v:
            status = "birth"
        elif ref not in (a, b):
            status = "neither"
        else:
            status = "global" if a == ref else "contig"
        if set(FIGURES).intersection(present):
            tags[j].append("figure")
            if "intact" not in present:
                tags[j].append("broken")
        if "withheld" in present:
            tags[j].append("withheld")
        results.append(dict(j=j, globalPred=a, contigPred=b, tick=obs[j][0], status=status,
                            tags=tags[j], votes=v, present=present))
    recall = {}
    for k in (GLOBAL, CONTIG):
        predicted = predecessors(analysis["systems"][k])
        cells = defaultdict(Counter)
        for j, i in gold.items():
            if i in mask or j in mask:
                continue
            for tag in ["all", *tags[j]]:
                cells[tag].update(total=1, hit=int(predicted.get(j) == i))
        recall[k] = cells
    return results, recall
