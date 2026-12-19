"""T2 offline study. Reuse M5B trials and masks, verify objective and timing independently."""
import argparse
from hashlib import sha256
from itertools import pairwise, product
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from .study import BASE, FLAT, LAB, CONTROLS, control, metrics, objective, support, trials

OUT = Path("target/t2")
NODES = 64
SCANS = 12_000_000
ADDITIVE = {"bounded12", "half12", "absolute12", "beat12", "matched"}


def plans():
    strict = {"strict12": (BASE, "Base")}
    for gap, birth in product((0, 4, 16), (8, 32, 64)):
        if (gap, birth) != BASE[:2]:
            strict[f"g{gap}b{birth}"] = ((gap, birth, 0, None), "Base")
    for name in ("FixedRest", "RelativeRest", "DurationChange"):
        strict[name] = ((4 if name == "DurationChange" else 0, 32, 0, None), name)
    yield "strict12", strict
    yield "matched", {"matched": (BASE, "Base")}
    for graph in ("bounded12", "half12"):
        yield graph, {graph: (BASE, "Base"), graph+"+flat": (FLAT, "Base"),
                      graph+"+ratio": (BASE, "RelativeOverlap")}
    for graph in ("bounded12-half", "absolute12", "beat12", *CONTROLS):
        yield graph, {graph: (BASE, "Base")}


def extra(a, b, feature):
    d, other = a[1]-a[0], b[1]-b[0]
    gap = max(0, b[0]-a[1])
    if feature == "RelativeOverlap":
        return 960*max(0, a[1]-b[0])//max(d, 1)
    if feature == "FixedRest":
        return 3840*int(gap > 0)
    if feature == "RelativeRest":
        return min(11520, 3840*gap//max(d, 1))
    if feature == "DurationChange":
        return 960*abs(d-other)//max(1, d, other)
    assert feature == "Base"
    return 0


def feasible(obs, links, graph):
    """Independent default-tempo T1 check. Work in 1/480 microseconds."""
    policy = {"bounded12": "bounded", "matched": "bounded", "half12": "half",
              "bounded12-half": "half", "absolute12": "absolute", "beat12": "beat"}.get(graph)
    tick = 500_000
    jitter = 20_000*480 if policy == "bounded" else 0
    incoming = {}
    for i, j in links:
        a, b = obs[i], obs[j]
        if a[0] >= b[0] or a[3] == 9 or b[3] == 9:
            return False
        incoming[j] = i
    # Equal attacks share one earliest possible start. Propagate minimum
    # releases into the next groups, including across a change of chain.
    ends, limits = {}, {}
    groups = {}
    for i, note in enumerate(obs):
        groups.setdefault(note[0], []).append(i)
    for onset, indices in sorted(groups.items()):
        start = max([0, onset*tick-jitter] + [ends[incoming[i]] for i in indices if i in incoming])
        if start > onset*tick+jitter:
            return False
        for i in indices:
            s, e = obs[i][:2]
            d = (e-s)*tick
            absolute, beat = 150_000*480, min(e, 120)*tick
            allowance = {"absolute": absolute, "beat": beat, "half": d//2,
                         "bounded": min(absolute, beat, d//2), None: 0}[policy]
            shorten = allowance-min(jitter, allowance//5)
            ends[i] = max(e*tick-shorten, start+max(int(d > 0), d-shorten))
            if ends[i] > e*tick+jitter:
                return False
            if i in incoming:
                p = incoming[i]
                if obs[p][1] > s and (obs[p][1] >= e or (obs[p][1]-s)*tick > limits[p]):
                    return False
            limits[i] = allowance
    return True


def verify(obs, rows, cover, graph, config, feature):
    paths = cover["paths"]
    assert all(paths) and sorted(i for p in paths for i in p) == list(range(len(obs)))
    links = {edge for p in paths for edge in pairwise(p)}
    assert all(j in rows[i] for i, j in links)
    assert objective(obs, links, config) + sum(
        extra(obs[i], obs[j], feature) for i, j in links) == cover["objective"]
    assert feasible(obs, links, graph) == (not cover["relaxed"])
    return links


def request(lab, obs, graph, runs):
    payload = dict(notes=obs, graph="strict12" if graph in CONTROLS else graph,
                   runs=[c for c, _ in runs.values()],
                   joint=dict(nodes=NODES, features=[f for _, f in runs.values()]))
    lab.stdin.write(json.dumps(payload)+"\n")
    lab.stdin.flush()
    data = json.loads(lab.stdout.readline())
    if "error" in data:
        raise ValueError(data["error"])
    return data


def digest(value):
    return sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def diagnose(ref, raw, obs, shared, rows, links, config, feature):
    gold = shared[1]
    rests = {(i, j) for i, j in gold if ref[raw[j][5]][0]-ref[raw[i][5]][1] >= 1920}
    rejected = {(i, j) for i, j in rests-links if j in rows[i]}
    outgoing, incoming = dict(links), {j: i for i, j in links}
    def price(i, j):
        return objective(obs, [(i, j)], (config[0], 0, config[2], None)) + extra(obs[i], obs[j], feature)
    dear = {(i, j) for i, j in rejected if price(i, j) > 480*config[1]}
    blocked = sum(i in outgoing or j in incoming for i, j in rejected-dear)
    return dict(dear=len(dear), contested=blocked, rest_ties=len(rejected-dear)-blocked)


def certificate(system, cover, result):
    """Report only the proof and work available to this particular comparator."""
    root = result["additive"]
    if system.endswith("/add"):
        return dict(status="Additive", ns=None)
    if system.endswith("/cut"):
        gap = cover["objective"]-root["objective"]
        return dict(status="Feasible" if gap else "Optimal", lower=root["objective"],
                    gap=gap, proven=int(not gap), limited=int(bool(gap)), nodes=1,
                    scans=root["work"], cuts=result["cuts"], ns=None)
    return dict(status=result["status"], lower=result["lower"],
                gap=cover["objective"]-result["lower"], proven=int(result["status"] == "Optimal"),
                limited=int(result["limited"]), nodes=result["nodes"], scans=result["scans"],
                cuts=result["cuts"], ns=result["ns"])


def study(lab, group, ident, ref, notes):
    raw = sorted(notes, key=lambda n: n[:5])
    views = {name: control(raw, name) for name in CONTROLS}
    assert all([o[5:] for o in copy] == [o[5:] for o in raw] for copy in views.values())
    shared = support(ref, raw, views)
    mask = digest([shared[0], sorted(shared[1]), sorted(shared[2])])
    parts = len({n[3] for n in ref})
    for graph, runs in plans():
        obs = [o[:5] for o in views.get(graph, raw)]
        data = request(lab, obs, graph, runs)
        rows = data["rows"]
        assert len(rows) == len(raw) and all(len(set(row)) == len(row) <= 12 for row in rows)
        if graph == "strict12":
            slots = list(map(len, rows))
        if graph == "matched":
            assert list(map(len, rows)) == slots
        if graph == "bounded12":
            bounded = rows
        if graph == "bounded12-half":
            assert rows == bounded
        pool = digest(rows)
        for (name, (config, feature)), result in zip(runs.items(), data["runs"], strict=True):
            root, best = result["additive"], result["best"]
            root_links = verify(obs, rows, root, graph, config, feature)
            if result["status"] not in ("Optimal", "Feasible") or best is None:
                raise ValueError((group, ident, name, result["status"]))
            assert root["objective"] <= result["lower"] <= best["objective"]
            assert (result["status"] == "Optimal") == (result["lower"] == best["objective"])
            assert root["work"] <= result["scans"] <= SCANS and 1 <= result["nodes"] <= NODES
            assert result["cuts"] <= 64
            assert not best["relaxed"]
            if not root["relaxed"]:
                assert best == root and result["nodes"] == 1
            variants = [(name, best)]
            if graph in ADDITIVE:
                variants.append((name+"/add", root))
            if name == "bounded12":
                variants.append((name+"/cut", result["repair"] or root))
            for system, cover in variants:
                if not system.endswith("/add"):
                    assert not cover["relaxed"]
                links = root_links if cover == root else verify(obs, rows, cover, graph, config, feature)
                score = metrics(ref, raw, shared, rows, dict(cover, ns=result["ns"]), links)
                score.update(diagnose(ref, raw, obs, shared, rows, links, config, feature))
                score.update(certificate(system, cover, result))
                # Use raw (untransformed) indices for all trace comparisons.
                if system == "strict12":
                    baseline = links
                against = root_links if graph == "bounded12" else baseline
                changed = sorted((links-against) & shared[1])
                err = score["chains"]-parts
                yield dict(group=group, id=ident, system=system, mask=mask, pool=pool,
                           trace=digest(cover["paths"]), **score, count_error=err, abs_error=abs(err),
                           other_handoffs=score["switches"]-2*score["exchanges"],
                           raw_invalid=int(not feasible(raw, links, "bounded12")),
                           root_cost=root["objective"], root_scans=root["work"],
                           graph_ns=data["graph_ns"], witness=result["witness"],
                           gained=len(changed), example=changed[:1],
                           lost=len((against-links) & shared[1]))


def main():
    if not __debug__:
        raise RuntimeError("enable assertions")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trans", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=OUT/"joint.jsonl")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as folder, \
            (Path(folder)/"study").open("w", encoding="utf8", newline="\n") as tmp:
        with subprocess.Popen([LAB], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as lab:
            last = None
            for trial in trials(args.trans):
                if trial[0] != last:
                    last = trial[0]
                    print(last, flush=True)
                for row in study(lab, *trial):
                    print(json.dumps(row, sort_keys=True), file=tmp)
            lab.stdin.close()
            if lab.wait():
                raise ValueError("lab failed")
        tmp.close()
        Path(tmp.name).replace(args.output)


if __name__ == "__main__":
    main()
