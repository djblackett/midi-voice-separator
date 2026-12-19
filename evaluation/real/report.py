"""Summarise study.jsonl without rerunning the engine. All rates are fractions."""
from collections import Counter, defaultdict
import csv
from itertools import groupby
from pathlib import Path
from random import Random
from statistics import mean
import sys

from .contested import GLOBAL, CONTIG, FIGURES, PPQ, sign
from .manifest import read

SCOPES = ("all", "crossing", "boundary", "rest", "unison", "figure", "broken", "withheld")


def average(rows, key):
    values = [r[key] for r in rows if r.get(key) is not None]
    return mean(values) if values else None


def summary(rows):
    return {k: average(rows, k) for k in rows[0]}


def write(prefix, name, table):
    with Path(f"{prefix}-{name}.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, table[0], lineterminator="\n")
        writer.writeheader()
        for row in table:
            writer.writerow({k: round(v, 7) if isinstance(v, float) else v for k, v in row.items()})


def decisions(trials, width):
    usable = [t for t in trials if t["status"] in ("global", "contig")]
    if not width:
        for t in usable:
            yield (1 if t["status"] == "global" else -1), t["votes"], t["present"]
        return
    # Include votes on neither-correct decisions, too. Only the outcome
    # compares to gold. Match the better of the two outputs within a window.
    for _, group in groupby(trials, lambda t: t["tick"] // (width * PPQ)):
        group = [t for t in group if t["votes"]]
        if len(group) < 2:
            continue
        winner = sign(sum((t["status"] == "global") - (t["status"] == "contig") for t in group))
        votes = {k: sign(sum(t["votes"][k] for t in group)) for k in group[0]["votes"]}
        yield winner, votes, set().union(*(t["present"] for t in group))


def probes(rows, width, scope):
    counts = defaultdict(Counter)
    works = defaultdict(list)
    for row in rows:
        trials = [t for t in row["trials"] if scope == "all" or scope in t["tags"]]
        if not width:
            for t in trials:
                if t["status"] in ("neither", "masked"):
                    for key, value in t["votes"].items():
                        counts[key][t["status"]] += bool(value)
        per_work = defaultdict(list)
        for winner, votes, present in decisions(trials, width):
            for key, v in votes.items():
                c = counts[key]
                if not winner:
                    c["equal_outcome"] += 1
                    continue
                c["total"] += 1
                c["present"] += key in present
                if v:
                    c["decided"] += 1
                    c["correct"] += v == winner
                    per_work[key].append(int(v == winner))
        for key, values in per_work.items():
            works[key].append(mean(values))
    for k, c in sorted(counts.items()):
        yield dict(scope=scope, quarters=width, probe=k, total=c["total"], tied_windows=c["equal_outcome"],
                   neither_votes=c["neither"] if not width else None,
                   masked_votes=c["masked"] if not width else None,
                   present=c["present"] if k in (*FIGURES, "intact", "resolution", "withheld") else None,
                   decided=c["decided"], correct=c["correct"],
                   wrong=c["decided"] - c["correct"], works=len(works[k]),
                   coverage=c["decided"] / c["total"] if c["total"] else None,
                   accuracy=c["correct"] / c["decided"] if c["decided"] else None,
                   work_accuracy=mean(works[k]) if works[k] else None)


def paired(rows, width):
    """Compare on identical support. Resample whole families, never links."""
    groups = defaultdict(lambda: defaultdict(list))
    for row in rows:
        for winner, v, _ in decisions(row["trials"], width):
            if not winner:
                continue
            for probe in (*FIGURES, "intact", "resolution", "structure"):
                if v[probe]:
                    # Two simple fully decisive policies, including the stronger
                    # separator as a deterministic fallback for gap ties.
                    groups[probe][row["family"]].append(
                        (v[probe] == winner, winner == -1, (v["gap"] or -1) == winner,
                         (v["local"] or -1) == winner, (v["history"] or -1) == winner))
    for probe, families in sorted(groups.items()):
        records = [v for group in families.values() for v in group]
        differences = [mean(a - b for a, _, b, *_ in group) for group in families.values()]
        rng = Random(1505)
        samples = sorted(sum(rng.choices(differences, k=len(differences))) / len(differences)
                         for _ in range(10000)) if len(differences) >= 10 else []
        yield dict(quarters=width, probe=probe, decisions=len(records), groups=len(differences),
                   **dict(zip(("accuracy", "contig", "gap", "local", "history"),
                              map(mean, zip(*records)))),
                   family_delta=mean(differences), low=samples[249] if samples else None,
                   high=samples[9749] if samples else None)


def report(path, prefix):
    rows = read(path)
    valid = [r for r in rows if "error" not in r]
    if len(rows) != 498 or len(valid) != 489 or len({r["id"] for r in rows}) != len(rows):
        raise ValueError("incomplete or changed development sample")
    for row in valid:
        # A lower bound on attainable joint oracle headroom. Only the
        # explicitly generated witnesses can be picked, including Global.
        stats = row["stats"]
        floor = stats["Global/ChannelPriority"]["membership"]
        stats["guarded-oracle"] = max(
            (s for s in stats.values() if s["membership"] >= floor),
            key=lambda s: (s["f1"], s["membership"]))
    systems, diversity, evidence, challenges, outcomes, matched = [], [], [], [], [], []
    for corpus in ["all", *sorted({r["corpus"] for r in valid})]:
        sub = [r for r in valid if corpus == "all" or r["corpus"] == corpus]
        families = defaultdict(list)
        for r in sub:
            families[r["family"]].append(r)
        key = dict(corpus=corpus, pieces=len(sub), families=len(families))
        diversity.append(dict(**key, **summary([r["pool"] for r in sub])))
        for width in (0, 2, 8, 16):
            matched.extend(dict(**key, **v) for v in paired(sub, width))
        for system in sorted(sub[0]["stats"]):
            scores = [r["stats"][system] for r in sub]
            family = summary([summary([r["stats"][system] for r in group]) for group in families.values()])
            systems.append(dict(**key, system=system, **summary(scores),
                                family_f1=family["f1"], family_membership=family["membership"]))
        for scope in SCOPES:
            for name in (GLOBAL, CONTIG):
                cells = Counter()
                for row in sub:
                    cells.update(row["recall"][name].get(scope, {}))
                challenges.append(dict(**key, scope=scope, system=name, reference=cells["total"],
                                       recovered=cells["hit"], missed=cells["total"] - cells["hit"]))
            statuses = Counter(t["status"] for r in sub for t in r["trials"]
                               if scope == "all" or scope in t["tags"])
            outcomes.append(dict(**key, scope=scope, **{s: statuses[s] for s in
                                 ("global", "contig", "neither", "birth", "masked")}))
            for width in ((0, 2, 8, 16) if scope == "all" else (0,)):
                evidence.extend(dict(**key, **v) for v in probes(sub, width, scope))
    for name, table in [("systems", systems), ("pool", diversity), ("probes", evidence),
                        ("challenges", challenges), ("outcomes", outcomes), ("matched", matched)]:
        write(prefix, name, table)


if __name__ == "__main__":
    report(*sys.argv[1:])
