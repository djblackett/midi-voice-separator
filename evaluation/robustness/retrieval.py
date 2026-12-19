"""T1 candidate recall. References, masks and lineage never enter the lab."""
import argparse
import csv
import json
import subprocess
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from . import historical as v2, perturb
from .replay import RESULTS, OUT, cases, control, excerpts, pieces, selection

LAB = "target/release/examples/timing_lab"
CONTROLS = ("trim", "quant", "quant+trim")
POLICIES = ("Absolute", "Beat", "HalfDuration", "Bounded")


def reference(ref, notes):
    """Build original chains before masking, also for deleted and split events."""
    parts = defaultdict(list)
    for i, (s, e, pitch, part) in enumerate(ref):
        parts[part].append((s, pitch, i))
    links = {}
    for part in parts.values():
        order = [i for _, _, i in sorted(part)]
        links.update(zip(order, order[1:]))
    multiplicity = Counter(n[5] for n in notes)
    keys = Counter(tuple(n[:5]) for n in notes)
    observed = {n[5]: i for i, n in enumerate(notes)
                if n[5] is not None and multiplicity[n[5]] == keys[tuple(n[:5])] == 1}
    targets = {observed[i]: observed[j] for i, j in links.items() if i in observed and j in observed}
    return len(links), targets, set(observed.values())


def metrics(ref, raw, views, result):
    total, gold, known = reference(ref, raw)
    masks = []
    for notes in views:
        freq = Counter(tuple(o[:5]) for o in notes)
        masks.append({i for i, n in enumerate(notes) if freq[tuple(n[:5])] > 1})
    strict = result[0]["strict"]
    base = Counter(pieces=1, notes=len(raw), original=total, eligible=len(gold),
                   masked=len(raw)-len(known), possible=len(raw)*(len(raw)-1)//2)
    groups = defaultdict(set)
    for i, j in gold.items():
        a, b = raw[i], raw[j]
        delta = b[0]-a[0]
        if delta <= 0:
            groups["order"].add(i)
        if 0 < delta <= 38.4:
            groups["near"].add(i)
        if ref[b[5]][0] - ref[a[5]][1] >= 1920:
            groups["rest"].add(i)
        if 0 < delta and b[0] < a[1] and ref[b[5]][0] >= ref[a[5]][1]:
            groups["overlap"].add(i)
    for key in ("near", "order", "rest", "overlap"):
        base[key] = len(groups[key])
    common = set().union(*masks)
    base["common"] = sum(i not in common and j not in common for i, j in gold.items())

    def count(rows, mask, ns, ambiguous=0):
        r = base.copy()
        hits = {i for i, j in gold.items() if i not in mask and j not in mask and j in rows[i]}
        r["hits"] = len(hits)
        r["common_hits"] = sum(i not in common and gold[i] not in common for i in hits)
        for name, group in groups.items():
            r[name + "_hits"] = len(hits & group)
        r["edges"] = sum(map(len, rows))
        r["nonref"] = r["edges"] - len(hits)
        r["known_false"] = sum(j in known for i in known if i not in mask
                               for j in rows[i] if j not in mask) - len(hits)
        r["ambiguous"] = ambiguous
        r["graph_ns"] = ns
        return r

    yield "strict", count(strict, masks[0], result[0]["strict_ns"])
    for name, mask, data in zip(CONTROLS, masks[1:], result[1:], strict=True):
        yield name, count(data["strict"], mask, data["strict_ns"])
    for name in POLICIES:
        ns, additions = result[0][name]
        extra = [[j for j, _ in row] for row in additions]
        ambiguous = sum(flag for row in additions for _, flag in row)
        union = [a+b for a, b in zip(strict, extra, strict=True)]
        yield name, count(union, masks[0], ns + result[0]["view_ns"], ambiguous)
        if name == "Bounded":
            capped = [(b+a)[:12] for a, b in zip(strict, extra, strict=True)]
            yield "Bounded12", count(capped, masks[0], ns + result[0]["view_ns"], ambiguous)


def batch(items):
    payload, trials = [], []
    for group, ref, raw in items:
        # Canonicalize by observations only. Control indices refer to this same order.
        raw = sorted(raw, key=lambda n: n[:5])
        views = [raw] + [control(raw, name) for name in CONTROLS]
        for i, notes in enumerate(views):
            payload.append(json.dumps([i == 0, [o[:5] for o in notes]]))
        trials.append((group, ref, raw, views))
    output = subprocess.check_output([LAB], input="\n".join(payload)+"\n", text=True)
    lines = iter(output.splitlines())
    for_trial = 1 + len(CONTROLS)
    results = []
    for group, ref, raw, views in trials:
        data = [json.loads(next(lines)) for _ in range(for_trial)]
        results.extend(((group, name), r) for name, r in metrics(ref, raw, views, data))
    if next(lines, None) is not None:
        raise ValueError("unexpected graph rows")
    return results


def trials(trans):
    # Reuse M1's primary reading as a control, without pooling alternate answers.
    sys.path.insert(0, str(Path("evaluation").resolve()))
    from benchmark import passages
    from graph import challenges
    for _, name, events, labels in [*passages(), *challenges()]:
        ref = [[s, e, p, part] for (s, e, p, _, _), part in zip(events, labels[0], strict=True)]
        for kind, settings in [("clean", {}), ("bleed25", {"overlap": 25}),
                               ("jitter20", {"onset": 20}), ("mild", perturb.COMBOS["mild"])]:
            yield "synthetic-" + kind, ref, v2.render(perturb.apply(ref, name, settings)[0])
    index = pieces()
    for p in index.values():
        yield "development", p["events"], v2.render(perturb.clean(p["events"]))
    selected = selection(index)
    for cond in v2.grid_conditions() + [("duration", 1.0, {"duration": 1.0}, 0),
                                        ("overlap", 200, {"overlap": 200}, 0)]:
        for key, ref, obs, _ in cases("B2", cond, selected):
            yield f"B-{key['kind']}-{key['level']}", ref, v2.render(obs)
    if trans:
        for key, ref, obs, _ in cases("C", None, excerpts(index, trans)):
            yield f"C-{key['timbre']}-{key['ladder']}", ref, v2.render(obs)


def batches(items):
    from itertools import batched
    yield from batched(items, 8)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--trans", type=Path, default=RESULTS / "expC/transcriptions.jsonl.gz")
    parser.add_argument("--scores-only", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    totals = defaultdict(Counter)
    with ProcessPoolExecutor(args.workers) as pool:
        for rows in pool.map(batch, batches(trials(None if args.scores_only else args.trans))):
            for key, r in rows:
                if key not in totals and key[1] == "strict":
                    print(key[0], flush=True)
                totals[key].update(r)
    with (OUT / "retrieval.csv").open("w", newline="") as f:
        cols = sorted({k for row in totals.values() for k in row})
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["group", "graph", *cols])
        for (group, graph), row in totals.items():
            writer.writerow([group, graph, *(row[k] for k in cols)])


if __name__ == "__main__":
    main()
