"""Hand-specified timing probes. No answer keys cross the lab boundary."""
import csv
import json
import subprocess

from .replay import OUT, control
from .retrieval import LAB, CONTROLS, POLICIES

# Observed (attack, release, pitch), required, forbidden and unresolved adjacencies.
# Each control describes a local musical question, not a complete editorial solution.
CASES = {
    "clean": ([(0, 480, 60), (480, 960, 62), (960, 1440, 64)], [(0, 1), (1, 2)], [], []),
    "retrigger": ([(0, 490, 60), (480, 965, 60), (960, 1440, 60)], [(0, 1), (1, 2)], [], []),
    "mixed": ([(0, 170, 60), (161, 332, 62), (317, 487, 64), (481, 727, 65), (719, 962, 67)],
              [(0, 1), (1, 2), (2, 3), (3, 4)], [], []),
    "grace": ([(0, 24, 69), (21, 52, 70), (49, 480, 72)], [(0, 1), (1, 2)], [], []),
    "independent": ([(0, 480, 60), (20, 500, 62), (20, 520, 67)], [], [(0, 1), (0, 2), (1, 2)], []),
    "held": ([(0, 3840, 48), (0, 3840, 52), (0, 3840, 55), (0, 960, 60),
              (960, 1920, 62), (1920, 2880, 64), (2880, 4320, 60)],
             [(3, 4), (4, 5), (5, 6)], [(i, j) for i in range(3) for j in range(3, 7)], []),
    "legato-or-bleed": ([(0, 510, 60), (480, 960, 62)], [], [], [(0, 1)]),
    "rolled-or-grace": ([(0, 30, 60), (21, 480, 64), (21, 480, 67)], [], [(1, 2)], [(0, 1), (0, 2)]),
}


def probe(notes):
    raw = [[s, e, pitch, 0, 88, None, 0] for s, e, pitch in notes]
    inputs = [raw] + [control(raw, name) for name in CONTROLS]
    payload = "".join(json.dumps([i == 0, sorted(o[:5] for o in view)]) + "\n"
                      for i, view in enumerate(inputs))
    lines = subprocess.check_output([LAB], input=payload, text=True).splitlines()
    for i, (name, view, line) in enumerate(zip(("strict", *CONTROLS), inputs, lines, strict=True)):
        result = json.loads(line)
        order = sorted(range(len(view)), key=lambda j: view[j][:5])
        if len({tuple(o[:5]) for o in view}) != len(view):
            raise ValueError("control no longer has unique observations")
        strict = {(order[a], order[b]) for a, row in enumerate(result["strict"]) for b in row}
        yield name, strict, set()
        if i == 0:
            for policy in POLICIES:
                extra = {(order[a], order[b]): ambiguous
                         for a, row in enumerate(result[policy][1]) for b, ambiguous in row}
                yield policy, strict | set(extra), {edge for edge in extra if extra[edge]}


def main():
    OUT.mkdir(exist_ok=True)
    with (OUT / "controls.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["case", "graph", "required", "recovered", "forbidden", "admitted",
                         "unresolved", "retained", "flagged_ambiguous"])
        for name, (notes, required, forbidden, unresolved) in CASES.items():
            for graph, edges, ambiguous in probe(notes):
                writer.writerow([name, graph, len(required), len(edges.intersection(required)),
                                 len(forbidden), len(edges.intersection(forbidden)),
                                 len(unresolved), len(edges.intersection(unresolved)),
                                 len(ambiguous.intersection(unresolved))])


if __name__ == "__main__":
    main()
