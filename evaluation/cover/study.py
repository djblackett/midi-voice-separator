"""M5B paired development study. Only the first five observed fields cross into Rust."""
import argparse
from bisect import bisect_left
from collections import Counter, defaultdict
from hashlib import sha256
from itertools import pairwise
import json
from pathlib import Path
import subprocess
import sys

from evaluation.real.a2_membership import membership
from evaluation.real.run import canonical, links_from_labels, path_cover
from evaluation.robustness import historical as v2, perturb
from evaluation.robustness.controls import CASES
from evaluation.robustness.replay import cases, control, excerpts, pieces, selection
from evaluation.robustness.retrieval import CONTROLS, reference

OUT = Path("target/m5b")
LAB = "target/release/examples/cover_lab"
BASE = (16, 32, 0, None)
FLAT = (16, 32, 240, None)


def trials(trans):
    sys.path.insert(0, str(Path("evaluation").resolve()))
    from benchmark import passages
    from graph import challenges
    for _, name, notes, labels in [*passages(), *challenges()]:
        ref = [[a, b, p, part] for (a, b, p, _, _), part in zip(notes, labels[0], strict=True)]
        yield "synthetic", name, ref, v2.render(perturb.clean(ref))
    for name in ("mixed", "held"):
        notes, required, _, _ = CASES[name]
        labels = list(range(len(notes)))
        for i, j in required:
            labels[j] = labels[i]
        ref = [[*note, labels[i]] for i, note in enumerate(notes)]
        yield name, name, ref, [list(n[:3])+[0, 88, i, 0] for i, n in enumerate(ref)]
    index = pieces()
    for p in index.values():
        yield "development", p["id"], p["events"], v2.render(perturb.clean(p["events"]))
    for cond in v2.grid_conditions():
        if cond[:2] not in (("onset", 10), ("overlap", 25), ("combo-mild", 0), ("clean", 0)):
            continue
        for key, ref, obs, _ in cases("B2", cond, selection(index)):
            yield "B-" + key["kind"], key["id"], ref, v2.render(obs)
    if trans:
        for key, ref, obs, _ in cases("C", None, excerpts(index, trans)):
            if key["ladder"] == "L3-full":
                yield "C-" + key["timbre"], key["id"], ref, v2.render(obs)


def plans(n):
    yield "A", {"A": BASE}
    yield "strict7", {"strict7": BASE}
    yield "strict12", {"strict12": BASE, "birth8": (16, 8, 0, None),
                       "birth64": (16, 64, 0, None),
                       "min5pct": (16, 32, 0, ((n+19)//20, n))}
    yield "matched", {"matched": BASE}
    for graph in ("bounded12", "bounded16", "half12", "soft"):
        yield graph, {graph: BASE, graph+"+flat": FLAT}
    for name in CONTROLS:
        yield name, {name: BASE}


def horizon(obs, soft):
    groups = defaultdict(list)
    for i, n in enumerate(obs):
        groups[n[0]].append(i)
    ticks = sorted(groups)
    for s, e, *_ in obs:
        k = bisect_left(ticks, (s+e)//2+1 if soft else e)
        yield [j for g in ticks[k:k+4] if g-e <= 3840 for j in groups[g]
               if not soft or obs[j][1] > e]


def objective(obs, links, config):
    alpha, birth, flat, _ = config
    return 480*birth*(len(obs)-len(links)) + sum(
        480*abs(obs[i][2]-obs[j][2]) + alpha*max(0, obs[j][0]-obs[i][1])
        + flat*(obs[j][0] < obs[i][1]) for i, j in links)


def verify(obs, rows, result, config, parity=None):
    paths = result["paths"]
    assert all(paths) and sorted(i for p in paths for i in p) == list(range(len(obs)))
    links = {edge for p in paths for edge in pairwise(p)}
    assert all(j in rows[i] and obs[i][0] < obs[j][0] for i, j in links)
    assert objective(obs, links, config) == result["objective"]
    if config[3]:
        assert config[3][0] <= len(paths) <= config[3][1]
    if parity:
        alpha, birth = config[:2]
        order = canonical(obs)
        if parity == "A":
            labels = path_cover(obs, order, alpha, birth)
        else:
            labels = v2.path_cover(obs, soft=True)
        python = links_from_labels(order, labels, set())
        assert all(j in rows[i] for i, j in python)
        assert objective(obs, python, config) == result["objective"], (config, parity)
    return links


def support(ref, raw, views):
    original, targets, known = reference(ref, raw)
    for notes in views.values():
        counts = Counter(tuple(o[:5]) for o in notes)
        known = {i for i in known if counts[tuple(notes[i][:5])] == 1}
    gold = {(i, j) for i, j in targets.items() if i in known and j in known}
    return original, gold, known


def metrics(ref, raw, shared, rows, result, links):
    original, gold, known = shared
    predicted = {(i, j) for i, j in links if i in known and j in known}
    hits = predicted & gold
    available = {(i, j) for i, j in gold if j in rows[i]}
    rests = {(i, j) for i, j in gold if ref[raw[j][5]][0] - ref[raw[i][5]][1] >= 1920}
    truth = [ref[n[5]][3] if i in known else None for i, n in enumerate(raw)]
    labels = [None]*len(raw)
    for chain, path in enumerate(result["paths"]):
        for i in path:
            labels[i] = chain
    switches = Counter((raw[j][0], truth[i], truth[j]) for i, j in predicted if truth[i] != truth[j])
    exchanges = sum(min(n, switches[t, b, a]) for (t, a, b), n in switches.items() if a < b)
    mask = set(range(len(raw)))-known
    correct = round(membership(labels, truth, mask)*len(known)) if known else 0
    return dict(notes=len(raw), known=len(known), correct=correct, original=original,
                common=len(gold), available=len(available), rejected=len(available-hits),
                hits=len(hits), predicted=len(predicted), all_predicted=len(links),
                rests=len(rests), retrieved_rest=len(rests & available), hit_rest=len(rests & hits),
                breaks=sum(labels[i] != labels[j] for i, j in gold), exchanges=exchanges,
                switches=sum(switches.values()), chains=len(result["paths"]),
                candidates=sum(map(len, rows)), objective=result["objective"],
                work=result["work"], ns=result["ns"], relaxed=int(result["relaxed"]),
                bad_paths=len(result["conflicts"]), shared=int(result["shared"] is not None))


def query(lab, notes, graph, configs):
    obs = [n[:5] for n in notes]
    payload = dict(notes=obs, graph=graph, runs=list(configs))
    lab.stdin.write(json.dumps(payload)+"\n")
    lab.stdin.flush()
    data = json.loads(lab.stdout.readline())
    if "error" in data:
        raise ValueError(data)
    if graph in ("A", "soft"):
        assert list(map(sorted, data["rows"])) == list(map(sorted, horizon(obs, graph == "soft")))
    return obs, data


def study(lab, group, ident, ref, notes):
    raw = sorted(notes, key=lambda n: n[:5])
    views = {name: control(raw, name) for name in CONTROLS}
    shared = support(ref, raw, views)
    for graph, runs in plans(len(raw)):
        obs, data = query(lab, views.get(graph, raw), "strict12" if graph in views else graph,
                          runs.values())
        rows = data["rows"]
        if graph == "strict12":
            slots = list(map(len, rows))
        if graph == "matched":
            assert list(map(len, rows)) == slots
        if graph not in ("A", "soft", "bounded16"):
            assert max(map(len, rows), default=0) <= 12
        for (name, config), result in zip(runs.items(), data["runs"], strict=True):
            base = dict(group=group, id=ident, system=name)
            if "error" in result:
                yield dict(base, error=result["error"])
                continue
            parity = graph if name in ("A", "soft+flat") else None
            links = verify(obs, rows, result, config, parity)
            if graph in ("strict7", "strict12", "A", *CONTROLS):
                assert not result["relaxed"]
            scores = metrics(ref, raw, shared, rows, result, links)
            trace = sha256(json.dumps([rows, result["paths"]]).encode()).hexdigest()
            yield dict(base, **scores, graph_ns=data["graph_ns"], trace=trace,
                       conflicts=result["conflicts"], shared_failure=result["shared"])


def main():
    if not __debug__:
        raise RuntimeError("enable assertions")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trans", type=Path)
    parser.add_argument("--output", type=Path, default=OUT/"study-cover.jsonl")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    last = None
    with subprocess.Popen([LAB], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as lab, \
            args.output.open("w", encoding="utf8", newline="\n") as f:
        for trial in trials(args.trans):
            if last != trial[0]:
                last = trial[0]
                print(last, flush=True)
            for row in study(lab, *trial):
                print(json.dumps(row, sort_keys=True), file=f)
        lab.stdin.close()
        if lab.wait():
            raise ValueError("lab failed")


if __name__ == "__main__":
    main()
