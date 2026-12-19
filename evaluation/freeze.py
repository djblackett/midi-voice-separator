"""Freeze complete operation results, excluding clocks and temporary filenames."""
from hashlib import sha256
import json
from pathlib import Path
import statistics
import subprocess
import sys

LAB = Path("target/release/examples/separation_lab")
GOLD = Path("evaluation/freeze.tsv")


def digest(value):
    return sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def capture(times):
    rows = ["case\tconfiguration\tsha256"]
    lines = iter(subprocess.check_output([LAB, "freeze"]).splitlines())
    for line in lines:
        name, *imported = json.loads(line)
        rows.append(f"{name}\tinput\t{digest(imported)}")
        events, suggestion, runs = json.loads(next(lines))
        assert len(runs) == 12
        for config, result, micros in runs:
            rows.append(f"{name}\t{config}\t{digest([events, suggestion, result])}")
            times.setdefault((name, config), []).append(micros)
    return "\n".join(rows) + "\n"


if __name__ == "__main__":
    times = {}
    snapshots = [capture(times) for _ in range(3)]
    assert len(set(snapshots)) == 1, "non-deterministic operation results"
    if sys.argv[1:] == ["--record"]:
        GOLD.write_text(snapshots[0], encoding="ascii")
    if GOLD.read_text() != snapshots[0]:
        sys.exit("Frozen outputs changed. Compare with the original engine before updating.")
    for (case, config), samples in times.items():
        if case.startswith("boss"):
            print(case, config, statistics.median(samples) / 1000, "ms")
