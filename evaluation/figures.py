"""M3 development scorer. Run with the locked release example and npm install present."""
from collections import Counter, defaultdict
from fractions import Fraction
from itertools import permutations
import json
from pathlib import Path
from statistics import mean
import subprocess

from benchmark import LAB, digest, ratio, verify_map
from figure_cases import cases
from graph import profile

KINDS = ("Melody", "Rhythm", "Ostinato", "Arpeggio")


def match(reference, predictions):
    """Maximum cardinality then summed Jaccard. One use per side, stable ties."""
    assert len(reference) <= 12
    states = {0: (Fraction(), [])}
    for i, pred in enumerate(map(set, predictions)):
        old = states.copy()
        for j, gold in enumerate(map(set, reference)):
            overlap = Fraction(len(gold & pred), len(gold | pred))
            if overlap < Fraction(3, 4):
                continue
            for mask, (total, pairs) in old.items():
                target = mask | (1 << j)
                if target != mask and (target not in states or states[target][0] < total + overlap):
                    states[target] = total + overlap, pairs + [(j, i)]
    return max(states.values(), key=lambda x: (len(x[1]), x[0]))[1]


def analyze(inputs):
    payload = "".join(json.dumps(sorted(events, reverse=reverse)) + "\n"
                      for events in inputs for reverse in (False, True))
    lines = subprocess.check_output([LAB, "figures"], input=payload.encode()).splitlines()
    assert lines[::2] == lines[1::2], "order-dependent result"
    outputs = list(map(json.loads, lines[::2]))
    for events, result in zip(inputs, outputs, strict=True):
        mapping = verify_map(events, result["events"])
        assert len(mapping) == len(events), "ambiguous event keys"
    return outputs


def shuffled_spacing():
    """Exhaustive local-density probes, separate from the labelled passages.

    A shuffle can preserve a genuine fragment. Report activity, not error rates.
    """
    probes = []
    for c in cases():
        if c.name not in ("up", "new-pitches"):
            continue
        group = c.groups[1]
        onsets = [c.events[i][0] for i in group]
        gaps = tuple(b - a for a, b in zip(onsets, onsets[1:]))
        for order in sorted(set(permutations(gaps)) - {gaps}):
            events = list(map(tuple, c.events))
            tick = onsets[0]
            for i, step in zip(group[1:], order, strict=True):
                tick += step
                a, b, p, ch, v = events[i]
                events[i] = (tick, tick + b - a, p, ch, v)
            assert tick == onsets[-1]
            probes.append((c, order, events))
    outputs = analyze([events for _, _, events in probes])
    for (c, order, _), result in zip(probes, outputs, strict=True):
        figures = result["result"]["figures"]
        yield dict(name=c.name, gaps=order, figures=figures)


def trials():
    rows = []
    for c in cases():
        for view in ("channels", "collapsed"):
            events = [(a, b, p, ch if view == "channels" or ch == 9 else 0, v)
                      for a, b, p, ch, v in c.events]
            rows.append((c, view, events))
    outputs = analyze([events for _, _, events in rows])
    controls = subprocess.check_output(["node", "scripts/figure-controls.mjs"],
        input=json.dumps([r["events"] for r in outputs]).encode()).splitlines()
    for (c, view, events), result, exact in zip(rows, outputs, controls, strict=True):
        mapping = {tuple(event): i for i, event in enumerate(result["events"])}
        ids = [mapping[e] for e in events]

        def keys(group):
            return [ids[i] for i in group]

        control = json.loads(exact)
        cycles = c.collapsed_cycles if view == "collapsed" and c.collapsed_cycles is not None else c.cycles
        assert control["cycles"] == [[keys(g), k] for g, k in cycles], (c.name, view, control)
        assert control["bars"] == ([[keys(g) for g in c.bars]] if c.bars else []), (c.name, view, control)
        reference = [keys(group) for group in c.groups]
        missing = [(i, j) for g in reference for i, j in zip(g, g[1:]) if j not in result["edges"][i]]
        pairs = []
        for other in reference[1:]:
            align = c.alignment or list(zip(range(len(reference[0])), range(len(other)), strict=True))
            pairs.append([[reference[0][i], other[j]] for i, j in align])
        for (offset, shift), links in zip(c.transfers, pairs, strict=True):
            for i, j in links:
                a, b = result["events"][i], result["events"][j]
                assert abs(b[0] - a[0] - offset) <= 15
                assert shift is None or b[2] - a[2] == shift
        yield dict(family=c.family, name=c.name, view=view, kind=c.kind, reference=reference,
                   pairs=pairs, transfers=c.transfers, period=c.period, exact=control,
                   missing_edges=missing, transposed=any(s for _, s in c.transfers),
                   routing_changed=any(e[3] not in (0, 9) for e in c.events), **result)


def score(row, kind):
    gold = row["reference"] if row["kind"] == kind else []
    figures = [f for f in row["result"]["figures"] if f["kind"] == kind]
    predictions = [(i, o) for i, f in enumerate(figures) for o in f["occurrences"]]
    candidates = [notes for k, notes in row["candidates"] if k == kind]
    matched = dict(match(gold, [o["notes"] for _, o in predictions]))
    counts = Counter(reference=len(gold), predicted=len(predictions), hits=len(matched),
                     retrieved=len(match(gold, candidates)))
    # Score translations only between matched occurrences of the same hypothesis.
    if 0 in matched:
        first, anchor = predictions[matched[0]]
        if kind == "Arpeggio":
            counts["periods"] = 1
            counts["period_ok"] = int(figures[first]["evidence"]["Cycle"]["period"] == row["period"])
        for index in sorted(set(matched) - {0}):
            other, copy = predictions[matched[index]]
            ticks, shift = row["transfers"][index - 1]
            counts["transfers"] += 1
            counts["transfer_ok"] += int(first == other and anchor["offset"] == 0
                and (copy["offset"], copy["transposition"]) == (ticks, shift))
            counts["map_ok"] += int(first == other and copy["pairs"] == row["pairs"][index - 1])
    return counts


def summary(rows, kind):
    groups = defaultdict(list)
    total = Counter()
    for row in rows:
        if row["kind"] == "Ambiguous":
            continue
        counts = score(row, kind)
        groups[row["family"]].append(counts)
        total.update(counts)
    metrics = {}
    for name, top, bottom in [("precision", "hits", "predicted"), ("recall", "hits", "reference"),
                              ("coverage", "retrieved", "reference"), ("transfer", "transfer_ok", "transfers"),
                              ("map", "map_ok", "transfers"), ("period", "period_ok", "periods")]:
        metrics[name] = ratio(total[top], total[bottom])
        means = [mean(c[top] / c[bottom] for c in group if c[bottom])
                 for group in groups.values() if any(c[bottom] for c in group)]
        metrics["macro_" + name] = mean(means) if means else None
    return dict(total=total, **metrics)


def comparison(rows):
    # Exact bars and cycles are generic occurrence finders here. Give both
    # methods the same type-blind target and charge all unmatched predictions.
    totals = defaultdict(Counter)
    for r in rows:
        if r["kind"] == "Ambiguous":
            continue
        exact = [notes for group in r["exact"]["bars"] for notes in group]
        exact += [notes for notes, _ in r["exact"]["cycles"]]
        new = [o["notes"] for f in r["result"]["figures"] for o in f["occurrences"]]
        for method, pred in [("editor", exact), ("M3", new)]:
            for subset, include in [("all", True), ("collapsed", r["view"] == "collapsed"),
                                    ("lost-routing", r["view"] == "collapsed" and r["routing_changed"]),
                                    ("transposed", r["transposed"])]:
                if include:
                    totals[method + "-" + subset].update(reference=len(r["reference"]),
                        predicted=len(pred), hits=len(match(r["reference"], pred)))
        if r["view"] == "collapsed":
            # Common target for both methods: at least three classes. Also
            # report raw editor results so this diagnostic restriction is visible.
            gold = r["reference"] if r["kind"] == "Arpeggio" else []
            raw = [notes for notes, _ in r["exact"]["cycles"]]
            pitched = [p for p in raw if len({r["events"][i][2] % 12 for i in p}) >= 3]
            cycles = [o["notes"] for f in r["result"]["figures"] if f["kind"] == "Arpeggio"
                      for o in f["occurrences"]]
            for method, pred in [("raw-cycle", raw), ("three-class-cycle", pitched), ("M3-cycle", cycles)]:
                totals[method].update(reference=len(gold), predicted=len(pred), hits=len(match(gold, pred)))
    return totals


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable Python assertions")
    rows = list(trials())
    for r in rows:
        r["scores"] = {} if r["kind"] == "Ambiguous" else {k: score(r, k) for k in KINDS}
        print(r["name"], r["view"], r["kind"], [len(g) for g in r["reference"]],
              [(f["kind"], [o["notes"] for o in f["occurrences"]]) for f in r["result"]["figures"]])
    stats = {k: summary(rows, k) for k in KINDS}
    controls = comparison(rows)
    shuffles = list(shuffled_spacing())
    print("shuffled", Counter((r["name"], bool(r["figures"])) for r in shuffles))
    manifest = digest(Path("evaluation/figure_cases.py").read_text(encoding="utf8"))
    print(manifest, stats, controls, sep="\n")
    profiles = {}
    for name in ("boss-battle-6-combined", "boss-battle-6-separate-tracks",
                 "repeat10k", "repeat50k", "ties50k", "sparse50k"):
        data = profile(name, "figure-profile")
        profiles[name] = data
        print(name, [data[k] for k in ("figures", "cold", "p95", "peak_kib", "bytes")])
    Path("target/figures.json").write_text(json.dumps(dict(
        manifest=manifest, rows=rows, stats=stats, comparison=controls, profiles=profiles,
        shuffles=shuffles), indent=2))
