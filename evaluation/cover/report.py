"""Pool counts on complete paired trials and fingerprint the ordered replay."""
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
from math import ceil
from pathlib import Path
import sys

from .study import OUT, plans


def rates(c):
    def ratio(a, b):
        return round(a/b, 6) if b else None
    h = c["hits"]
    return dict(precision=ratio(h, c["predicted"]), recall=ratio(h, c["common"]),
                f1=ratio(2*h, c["predicted"]+c["common"]),
                membership=ratio(c["correct"], c["known"]),
                retrieval=ratio(c["available"], c["common"]),
                full_precision=ratio(h, c["all_predicted"]), full_recall=ratio(h, c["original"]),
                full_f1=ratio(2*h, c["all_predicted"]+c["original"]))


def report(source):
    fingerprint = sha256()
    trials = defaultdict(dict)
    for line in source.read_text(encoding="utf8").splitlines():
        r = json.loads(line)
        stable = {k: v for k, v in r.items() if k not in ("ns", "graph_ns")}
        fingerprint.update((json.dumps(stable, sort_keys=True)+"\n").encode())
        trial = trials[r["group"], r["id"]]
        if r["system"] in trial:
            raise ValueError("duplicate run")
        trial[r["system"]] = r
    print(len(trials), "trials", fingerprint.hexdigest())
    counts = Counter(group for group, _ in trials)
    expected = dict(synthetic=36, mixed=1, held=1, development=498,
                    **{g: 160 for g in ("B-clean", "B-onset", "B-overlap", "B-combo-mild")})
    if "C-choir" in counts or "C-piano" in counts:
        expected.update({"C-choir": 22, "C-piano": 22})
    if counts != expected:
        raise ValueError(counts)
    systems = [name for _, runs in plans(1) for name in runs]
    groups = defaultdict(list)
    refused = Counter()
    for (group, ident), trial in trials.items():
        if list(trial) != systems:
            raise ValueError("incomplete trial")
        failures = [(name, r["error"]) for name, r in trial.items() if "error" in r]
        if failures:
            refused.update(failures)
            continue
        if len({(r["original"], r["common"], r["known"]) for r in trial.values()}) != 1:
            raise ValueError("unpaired observations")
        for name, row in trial.items():
            groups[group, name].append(row)
    print("refusals", refused)
    for (group, name), rows in groups.items():
        total = Counter()
        for row in rows:
            total.update({k: v for k, v in row.items() if isinstance(v, int)})
        p95 = sorted(r["ns"] for r in rows)[ceil(.95*len(rows))-1]
        yield dict(group=group, system=name, trials=len(rows), excluded=counts[group]-len(rows),
                   **rates(total), **total, solve_p95_ns=p95, work_max=max(r["work"] for r in rows))


if __name__ == "__main__":
    table = list(report(Path(sys.argv[1]) if len(sys.argv)>1 else OUT/"study-cover.jsonl"))
    with (OUT/"cover.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=table[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(table)
