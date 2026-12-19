"""M4 development evaluation. Only the separate oracle invocation sees boundaries."""
from collections import Counter, defaultdict
import json
from pathlib import Path
from random import Random
from statistics import mean
import subprocess

from benchmark import LAB, digest, verify_map
from graph import profile
from harmony_cases import cases

MODES = ("beat", "variable", "local", "bass", "full", "oracle")
CHORD_TOLERANCE = 60
KEY_TOLERANCE = 480


def match(expected, predicted, tolerance):
    """Maximum cardinality for ordered points with a common tolerance."""
    left, right = sorted(expected), sorted(predicted)
    i = j = hits = 0
    while i < len(left) and j < len(right):
        if left[i] + tolerance < right[j]:
            i += 1
        elif right[j] + tolerance < left[i]:
            j += 1
        else:
            i += 1
            j += 1
            hits += 1
    return hits, len(left), len(right)


def overlap(a, b, span):
    return max(0, min(b, span["end"]) - max(a, span["start"]))


def bass_label(value):
    return value["Inversion"] if isinstance(value, dict) else value


def count_chords(ref, result):
    counts = Counter()
    segments = result["paths"][0]["segments"]
    changes = [y["start"] for x, y in zip(segments, segments[1:])
               if x["selected"]["chord"] != y["selected"]["chord"]]
    spans = ref["spans"]
    reference = [y[0] for x, y in zip(spans, spans[1:]) if x[2:4] != y[2:4]]
    hits, gold, predicted = match(reference, changes, CHORD_TOLERANCE)
    counts.update(boundary_hits=hits, boundaries=gold, changes=predicted)
    for a, b, root, quality, bass in ref["spans"]:
        counts["ticks"] += b - a
        for span in segments:
            time = overlap(a, b, span)
            if not time:
                continue
            selected = span["selected"]
            chord = selected["chord"] or {}
            exact = dict(root=root, quality=quality)
            top = [selected, *span["alternatives"]][:3]
            counts["root"] += time * (chord.get("root") == root)
            counts["quality"] += time * (chord.get("quality") == quality)
            counts["chord"] += time * (chord == exact)
            counts["top3"] += time * any(c["chord"] == exact for c in top)
            counts["unknown"] += time * (not chord)
            counts["ambiguous"] += time * span["ambiguous"]
            if bass is not None:
                counts["bass_ticks"] += time
                for field in ("lowest_reading", "bass"):
                    counts[field] += time * (chord == exact and bass_label(selected[field]) == bass)
                if bass == "Pedal" or bass != 0:
                    counts["pedal_ticks" if bass == "Pedal" else "inverted_ticks"] += time
                    counts["pedal" if bass == "Pedal" else "inverted"] += time * (
                        chord == exact and bass_label(selected["bass"]) == bass)
    for i, function in ref["functions"]:
        tick = ref["spans"][i][0]
        actual = next(s["function"] for s in segments if s["start"] <= tick < s["end"])
        counts["functions"] += 1
        counts["function_hits"] += function == (next(iter(actual)) if isinstance(actual, dict) else actual)
    return counts


def count_keys(ref, result):
    counts = Counter()
    local = result["centres"]
    for a, b, key in ref["centres"]:
        counts["key_ticks"] += b-a
        counts["global"] += (b-a) * (result["global"][0]["key"] == list(key))
        for span in local:
            time = overlap(a, b, span)
            top = [span["selected"], *span["alternatives"]][:3]
            counts["local"] += time * (top[0]["key"] == list(key))
            counts["key_top3"] += time * any(c["key"] == list(key) for c in top)
            counts["key_unknown"] += time * (top[0]["key"] is None)
    if len(ref["centres"]) == 1:
        keys = [s["selected"]["key"] for s in local if s["selected"]["key"] is not None]
        counts["switches"] += sum(a != b for a, b in zip(keys, keys[1:]))
        counts["stable_ticks"] += counts["key_ticks"]
    if len(ref["centres"]) > 1:
        # One authored move per modulation example. Both keys must match.
        (a, tick, old), (_, b, new) = ref["centres"]
        moves = result["modulations"]
        counts["moves"] += 1
        counts["reported"] += len(moves)
        counts["matched"] += any(m["from"] == list(old) and m["to"] == list(new)
                                 and abs(m["tick"] - tick) <= KEY_TOLERANCE for m in moves)
    return counts


def count_links(gold, result):
    typed = {(l["from"], l["to"], l["kind"]) for l in result["resolutions"] if l["accepted"]}
    predicted = {(i, j) for i, j, _ in typed}
    edges = {(i, j) for i, j, _ in gold}
    counts = Counter(links=len(edges), proposals=len(predicted), hits=len(predicted & edges),
                     typed=len(typed & gold))
    for kind in ("Passing", "Neighbour", "Suspension", "Chromatic"):
        counts[kind] = sum(k == kind for _, _, k in gold)
        counts[kind+"_hits"] = sum(k == kind for _, _, k in typed & gold)
        counts[kind+"_pred"] = sum(k == kind for _, _, k in typed)
    return counts


def invoke(command, inputs):
    payload = "".join(json.dumps(x)+"\n" for x in inputs)
    return [json.loads(line) for line in subprocess.check_output(
        [LAB, command], input=payload.encode()).splitlines()]


def trials():
    for ref in cases():
        for view in ("channels", "collapsed"):
            events = sorted([a, b, p, c if view == "channels" or c == 9 else 0, v]
                            for a, b, p, c, v in ref["events"])
            row, repeat = invoke("harmony", [events, events[::-1]])
            assert row == repeat
            parsed = row["events"]
            assert len(verify_map(list(map(tuple, events)), parsed)) == len(events)
            if ref["spans"]:
                spans = ref["spans"]
                bounds = [0, *(y[0] for x, y in zip(spans, spans[1:]) if x[2:4] != y[2:4]),
                          spans[-1][1]]
                row["oracle"], = invoke("harmony-oracle", [(events, bounds)])
            gold = set()
            if ref["links"] is not None:
                def endpoint(unit, pitch):
                    i, = [i for i, (a, _, p, _, _) in enumerate(parsed) if a == unit*120 and p == pitch]
                    return i
                gold = {(endpoint(a, p), endpoint(b, q), kind) for a, p, b, q, kind in ref["links"]}
            scores = {}
            for mode in MODES:
                if mode not in row or ref["ambiguous"]:
                    continue
                analysis = row[mode]
                counts = Counter()
                if ref["spans"]:
                    counts.update(count_chords(ref, analysis))
                if ref["centres"]:
                    counts.update(count_keys(ref, analysis))
                if ref["links"] is not None:
                    counts.update(count_links(gold, analysis))
                scores[mode] = dict(counts)
            yield dict(**row, reference=ref, family=ref["family"], name=ref["name"],
                       view=view, gold=sorted(gold), scores=scores)


def ratios(c):
    def ratio(n, d):
        return n/d if d else None
    return dict(boundary=ratio(2*c["boundary_hits"], c["boundaries"]+c["changes"]),
                false_per_100=ratio(48000*(c["changes"]-c["boundary_hits"]), c["ticks"]),
                root=ratio(c["root"], c["ticks"]), quality=ratio(c["quality"], c["ticks"]),
                chord=ratio(c["chord"], c["ticks"]), top3=ratio(c["top3"], c["ticks"]),
                unknown=ratio(c["unknown"], c["ticks"]), ambiguous=ratio(c["ambiguous"], c["ticks"]),
                bass=ratio(c["bass"], c["bass_ticks"]), lowest=ratio(c["lowest_reading"], c["bass_ticks"]),
                global_key=ratio(c["global"], c["key_ticks"]), local=ratio(c["local"], c["key_ticks"]),
                key_top3=ratio(c["key_top3"], c["key_ticks"]), key_unknown=ratio(c["key_unknown"], c["key_ticks"]),
                switches_per_100=ratio(48000*c["switches"], c["stable_ticks"]),
                precision=ratio(c["hits"], c["proposals"]), recall=ratio(c["hits"], c["links"]),
                f1=ratio(2*c["hits"], c["links"]+c["proposals"]))


def summarize(rows, mode):
    families = defaultdict(lambda: defaultdict(list))
    total = Counter()
    for r in rows:
        if mode not in r["scores"]:
            continue
        c = Counter(r["scores"][mode])
        total.update(c)
        for k, value in ratios(c).items():
            if value is not None:
                families[r["family"]][k].append(value)
    by_family = {name: {k: mean(v) for k, v in group.items()} for name, group in families.items()}
    macro = {k: mean(d[k] for d in by_family.values() if k in d)
             for k in ratios(total) if any(k in d for d in by_family.values())}
    return dict(total=dict(total), micro=ratios(total), macro=macro, families=by_family)


def paired(stats, metric):
    # Use the same defined families on both sides, excluding empty/empty F1.
    a, b = [stats[k]["families"] for k in ("beat", "variable")]
    values = [b[f][metric]-a[f][metric] for f in sorted(a)
              if metric in a[f] and metric in b[f]]
    rng = Random(4)
    samples = sorted(mean(rng.choices(values, k=len(values))) for _ in range(10000))
    return dict(n=len(values), delta=mean(values), low=samples[249], high=samples[9749])


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable Python assertions")
    rows = list(trials())
    stats = {mode: summarize(rows, mode) for mode in MODES}
    intervals = {k: paired(stats, k) for k in ("boundary", "root")}
    manifest = digest(list(cases()))
    print(manifest, digest(rows), intervals)
    for mode, data in stats.items():
        print(mode, data["total"], data["micro"], data["macro"])
    for family, data in stats["full"]["families"].items():
        print(family, data)
    profiles = {}
    for name in ("boss-battle-6-combined", "boss-battle-6-separate-tracks",
                 "repeat10k", "repeat50k", "ties50k", "sparse50k"):
        profiles[name] = profile(name, "harmony-profile")
        print(name, profiles[name])
    Path("target/harmony.json").write_text(json.dumps(dict(
        manifest=manifest, rows=rows, stats=stats, intervals=intervals, profiles=profiles)))
