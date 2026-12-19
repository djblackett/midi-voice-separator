"""T2 pooled paired counts and grouped bootstrap contrasts, always on complete trials."""
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
from math import ceil
from pathlib import Path
import sys

import numpy as np

from .joint import ADDITIVE, OUT, plans
from .report import rates

EXPECTED = dict(synthetic=36, mixed=1, held=1, development=498,
                **{g: 160 for g in ("B-clean", "B-onset", "B-overlap", "B-combo-mild")},
                **{"C-piano": 22, "C-choir": 22})
PRIMARY = "bounded12"
COMPARISONS = [(PRIMARY, control) for control in (
    "bounded12/add", "bounded12/cut", "strict12", "matched", "half12", "trim", "quant", "quant+trim"
)] + [("matched", "strict12"), ("bounded12+flat", PRIMARY), ("bounded12+ratio", PRIMARY),
      ("half12", "bounded12-half"), ("FixedRest", "strict12"), ("RelativeRest", "strict12"),
      ("g4b32", "strict12"), ("g16b64", "strict12"), ("DurationChange", "g4b32")]
METRICS = ("f1", "full_f1", "membership")


def read(source):
    fingerprint = sha256()
    groups = defaultdict(dict)
    for line in source.open(encoding="utf8"):
        row = json.loads(line)
        stable = {k: v for k, v in row.items() if k not in ("ns", "graph_ns")}
        fingerprint.update((json.dumps(stable, sort_keys=True)+"\n").encode())
        trial = groups[row["group"]].setdefault(row["id"], {})
        if row["system"] in trial:
            raise ValueError("duplicate result")
        trial[row["system"]] = row
    expected = {s for _, runs in plans() for s in runs}
    expected.update(n+"/add" for g, runs in plans() if g in ADDITIVE for n in runs)
    expected.add("bounded12/cut")
    if {g: len(v) for g, v in groups.items()} != EXPECTED:
        raise ValueError("population drift")
    for group in groups.values():
        for trial in group.values():
            if set(trial) != expected or len({r["mask"] for r in trial.values()}) != 1:
                raise ValueError("incomplete comparison or support drift")
            for name, row in trial.items():
                if name.endswith(("/add", "/cut")):
                    if row["pool"] != trial[name.split("/")[0]]["pool"]:
                        raise ValueError("pool drift")
                if name.endswith("/add"):
                    if row["status"] != "Additive" or row["objective"] != row["root_cost"]:
                        raise ValueError("invalid relaxation")
                elif (row["relaxed"] or row["gap"] != row["objective"]-row["lower"]
                      or not row["root_cost"] <= row["lower"] <= row["objective"]
                      or row["status"] != ("Optimal" if row["proven"] else "Feasible")
                      or bool(row["proven"]) != (row["gap"] == 0)):
                    raise ValueError("invalid feasible output")
    print("ordered digest", fingerprint.hexdigest())
    return groups


def pool(groups):
    for group, trials in groups.items():
        for name in next(iter(trials.values())):
            rows = [t[name] for t in trials.values()]
            total = Counter()
            for r in rows:
                total.update({k: v for k, v in r.items() if isinstance(v, int)
                              and k not in ("work", "gained", "lost")})
            times = sorted(r["ns"] for r in rows if r["ns"] is not None)
            peaks = {"max_"+k: max((r[k] for r in rows if k in r), default=None)
                     for k in ("scans", "nodes", "gap")}
            yield dict(group=group, system=name, trials=len(rows), **rates(total), **total,
                       solve_p95_ns=times[ceil(.95*len(times))-1] if times else None, **peaks)


def bootstrap(trials, families):
    # Resample connected families together, recomputing pooled rates on both
    # sides of every contrast from the very same multiplicities.
    ids = sorted({families[i] for i in trials})
    names = sorted({name for contrast in COMPARISONS for name in contrast})
    stats = np.zeros((len(ids), len(names), 5), dtype=np.int64)
    for ident, trial in trials.items():
        for k, name in enumerate(names):
            r = trial[name]
            stats[ids.index(families[ident]), k] += (
                2*r["hits"], r["predicted"]+r["common"], r["all_predicted"]+r["original"],
                r["correct"], r["known"])
    rng = np.random.default_rng(2502)
    weights = rng.multinomial(len(ids), np.full(len(ids), 1/len(ids)), 10000)
    totals = (np.vstack([np.ones(len(ids)), weights]) @ stats.reshape(len(ids), -1))
    h, cond, full, correct, known = totals.reshape(-1, len(names), 5).transpose(2, 0, 1)
    for metric, values in zip(METRICS, (h/cond, h/full, correct/known), strict=True):
        for treatment, control in COMPARISONS:
            delta = (values[:, names.index(treatment)]-values[:, names.index(control)])*100
            interval = np.percentile(delta[1:], [2.5, 97.5]) if len(ids) >= 10 else (None, None)
            yield dict(treatment=treatment, control=control, metric=metric, families=len(ids),
                       **{col: round(float(x), 5) if x is not None else None
                          for col, x in zip(("delta_pp", "low", "high"), (delta[0], *interval))})


def contrasts(groups):
    with Path("evaluation/real/manifest.tsv").open(encoding="utf8") as f:
        families = {r["id"]: r["family"] for r in csv.DictReader(f, delimiter="\t")
                    if r["family"] != "-"}
    for group, trials in groups.items():
        if group in ("mixed", "held", "synthetic"):
            continue
        for row in bootstrap(trials, families):
            yield dict(group=group, **row)


def write(name, rows):
    data = list(rows)
    with (OUT/name).open("w", newline="", encoding="utf8") as f:
        writer = csv.DictWriter(f, fieldnames=data[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(data)


if __name__ == "__main__":
    data = read(Path(sys.argv[1]) if len(sys.argv)>1 else OUT/"joint.jsonl")
    write("joint.csv", pool(data))
    write("paired.csv", contrasts(data))
