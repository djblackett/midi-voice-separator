"""Small synthetic development benchmark. Run from the repository root."""
from collections import Counter, defaultdict
from functools import cache
import json
from pathlib import Path
from statistics import mean
import subprocess

from freeze import LAB, digest

MANIFEST = Path("evaluation/passages.txt")


def passages():
    seen = set()
    for line in MANIFEST.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        title, parts, *alternatives = map(str.strip, line.split("|"))
        family, name = title.split()
        assert name not in seen
        seen.add(name)
        events, labels = [], []
        for part, sequence in enumerate(parts.split("/")):
            for step, token in enumerate(sequence.split()):
                tick = step * 120
                if token == "_":
                    assert labels[-1] == part and events[-1][1] == tick
                    events[-1][1] += 120
                elif token != ".":
                    pitch, _, channel = token.partition(":")
                    events.append([tick, tick + 120, int(pitch), int(channel or part), 88])
                    labels.append(part)
        assert all(0 <= e[3] < 9 for e in events)
        yield family, name, events, [labels, *alternatives]


def blind(events, collapsed):
    return [(a, b, p, 0 if collapsed else c, v) for a, b, p, c, v in events]


def verify_map(events, parsed):
    # Compare the multiset before using any event as a key. Never resolve ties
    # by source ordinal, even if the decoder happens to preserve it.
    keys = list(map(tuple, parsed))
    if Counter(events) != Counter(keys):
        raise ValueError("round trip changed observations")
    counts = Counter(events)
    return {key: i for i, key in enumerate(keys) if counts[key] == 1}


def links(labels, mask):
    last, edges = {}, set()
    for i, label in enumerate(labels):
        if label in last and i not in mask and last[label] not in mask:
            edges.add((last[label], i))
        last[label] = i
    return edges


def membership(rows, cols, overlap):
    # Rectangular maximum weight matching. Iterate the larger side, keeping
    # a bit per smaller-side chain. Count ties without permuting dummy nodes.
    if len(rows) < len(cols):
        return membership(cols, rows, {(b, a): n for (a, b), n in overlap.items()})
    assert len(cols) <= 12, "microcase scorer only"

    @cache
    def best(i, used):
        if used.bit_count() == len(cols):
            return 0, 1
        options = []
        if len(rows) - i > len(cols) - used.bit_count():
            options.append(best(i + 1, used))
        for j, col in enumerate(cols):
            if not used & (1 << j):
                mass, ways = best(i + 1, used | (1 << j))
                options.append((mass + overlap.get((rows[i], col), 0), ways))
        top = max(m for m, _ in options)
        return top, sum(w for m, w in options if m == top)

    return best(0, 0)


def ratio(a, b):
    return a / b if b else None


def score(gold, pred, mask=frozenset()):
    assert len(gold) == len(pred)
    g, p = links(gold, mask), links(pred, mask)
    hits = len(g & p)
    cells = Counter((a, b) for i, (a, b) in enumerate(zip(gold, pred)) if i not in mask)
    rows = Counter(a for i, a in enumerate(gold) if i not in mask)
    cols = Counter(b for i, b in enumerate(pred) if i not in mask)
    mass, ways = membership(list(rows), list(cols), cells)

    def pairs(counts):
        return sum(n * (n - 1) // 2 for n in counts.values())

    return dict(hits=hits, predicted=len(p), reference=len(g),
                precision=ratio(hits, len(p)), recall=ratio(hits, len(g)),
                f1=ratio(2 * hits, len(g) + len(p)), membership=ratio(mass, sum(rows.values())),
                matched=mass, events=sum(rows.values()), mappings=ways,
                splits=sum(n > 1 for n in Counter(a for a, b in cells).values()),
                merges=sum(n > 1 for n in Counter(b for a, b in cells).values()),
                count_error=abs(len(rows) - len(cols)), singletons=list(cols.values()).count(1),
                pair_precision=ratio(pairs(cells), pairs(cols)),
                pair_recall=ratio(pairs(cells), pairs(rows)))


def validate(events, labels):
    ends = {}
    assert len(events) == len(labels)
    for (start, end, *_), label in zip(events, labels):
        assert label != "" and start >= ends.get(label, 0), "overlapping or missing assignment"
        ends[label] = end


def reference_maps(observed, events, readings):
    index = verify_map(observed, events)
    tied = [i for i, e in enumerate(events) if tuple(e) not in index]
    if tied and len(tied) != 2:
        raise ValueError("only one duplicate pair supported")
    for reading in readings:
        assert len(reading) == len(events)
        order = sorted(range(len(events)), key=observed.__getitem__)
        validate([observed[i] for i in order], [reading[i] for i in order])
    for mapping in ([tied, tied[::-1]] if tied else [[]]):
        duplicates = iter(mapping)
        positions = [index[e] if e in index else next(duplicates) for e in observed]
        yield [[label for _, label in sorted(zip(positions, reading))] for reading in readings]


def evaluate():
    trials, requests = [], []
    for family, name, events, readings in passages():
        for view in ["channels", "collapsed"]:
            observed = blind(events, view == "collapsed")
            trials.append((family, name, view, observed, readings))
            # Reverse input on a second pass to catch serialization leakage.
            requests.extend([sorted(observed), sorted(observed, reverse=True)])
    payload = "".join(json.dumps(row) + "\n" for row in requests)
    out = subprocess.check_output([LAB], input=payload.encode()).splitlines()
    assert len(out) == len(requests)
    for trial, first, second in zip(trials, out[::2], out[1::2], strict=True):
        family, name, view, observed, readings = trial
        events, suggestion, runs = json.loads(first)
        other, hint, check = json.loads(second)
        assert events == other and hint == suggestion
        assert [r[:2] for r in runs] == [r[:2] for r in check]
        assert len(set(r[0] for r in runs)) == 12
        assert events == sorted(events, key=lambda e: e[0])
        for _, pred, _ in runs:
            validate(events, pred)
        maps = list(reference_maps(observed, events, readings))
        if len(maps) > 1:
            for config, pred, _ in runs:
                values = [score(refs[0], pred) for refs in maps]
                print(name, view, config, "excluded", {
                    k: sorted(v[k] for v in values) for k in ("f1", "membership")})
            continue
        refs = maps[0]
        g = links(refs[0], set())
        pool = set().union(*(links(pred, set()) for _, pred, _ in runs))
        oracle = max(score(refs[0], p)["f1"] for _, p, _ in runs)
        for config, pred, _ in runs:
            scores = [score(ref, pred) for ref in refs]
            missing = g - links(pred, set())
            # With no pins or caps Greedy considers every free last note.
            # If another attack already consumed the tail, this is prefix loss.
            available = [(a, b) for a, b in missing if pred[a] not in pred[a+1:b]]
            yield dict(family=family, name=name, view=view, config=config, suggestion=suggestion,
                       keys=events, references=refs, prediction=pred, scores=scores, oracle=oracle,
                       mean_reading=mean(s["f1"] for s in scores),
                       best_reading=max(s["f1"] for s in scores),
                       missed=sorted(missing), absent=sorted(g - pool),
                       greedy_rejected=sorted(available) if config.startswith("Greedy/") else None)


def report(rows):
    groups = defaultdict(list)
    for r in rows:
        groups[r["view"], r["config"]].append(r)
        if r["config"] == "Greedy/" + r["suggestion"].title().replace("_", ""):
            groups[r["view"], "Greedy/Suggested"].append(r)
    print("view config F1 membership TP/P/G pool-recall oracle")
    for (view, config), group in groups.items():
        def macro(metric):
            families = defaultdict(list)
            for r in group:
                families[r["family"]].append(metric(r))
            return f"{mean(map(mean, families.values())):.4f}"

        scores = [r["scores"][0] for r in group]
        counts = [sum(s[k] for s in scores) for k in ("hits", "predicted", "reference")]
        print(view, config, macro(lambda r: r["scores"][0]["f1"]),
              macro(lambda r: r["scores"][0]["membership"]), "/".join(map(str, counts)),
              f"{1 - sum(len(r['absent']) for r in group)/counts[2]:.4f}",
              macro(lambda r: r["oracle"]))
    print("family view Balanced F1 (Greedy Global Contig) absent/reference")
    for view in ("channels", "collapsed"):
        for family in sorted({r["family"] for r in rows}):
            values = []
            for mode in ("Greedy", "Global", "Contig"):
                cases = [r for r in groups[view, mode + "/Balanced"] if r["family"] == family]
                values.append(f"{mean(r['scores'][0]['f1'] for r in cases):.4f}")
            print(family, view, *values, sum(len(r["absent"]) for r in cases),
                  "/", sum(r["scores"][0]["reference"] for r in cases))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with Python assertions enabled")
    rows = list(evaluate())
    Path("target/separation.json").write_text(json.dumps(rows, indent=2))
    print("manifest", digest(MANIFEST.read_text()), "results", digest(rows))
    report(rows)
