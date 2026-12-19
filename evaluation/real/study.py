"""Real score development experiment. Run as python -B -m evaluation.real.study."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path

from .contested import evaluate, GLOBAL, CONTIG
from .manifest import digest, verified
from .observe import observe
from .pool import investigate
from .run import path_cover, view


def score(piece, record, analysis):
    row = dict(id=piece["id"], corpus=piece["corpus"], family=record["family"],
               fold=record["fold"], legacy=record["legacy"])
    if "error" in analysis:
        return dict(row, error=analysis["error"])
    obs = list(map(tuple, analysis["events"]))
    rendered, edits = view(piece["events"], "collapsed")
    counts = Counter(rendered)
    if counts != Counter(obs):
        raise ValueError("unverified event map")
    # Keep every duplicate in each chain, then mask all incident links.
    parts = defaultdict(list)
    for event, (_, _, _, part) in zip(rendered, piece["events"], strict=True):
        parts[event].append(part)
    truth = [parts[event].pop() for event in obs]
    mask = {i for i, event in enumerate(obs) if counts[event] > 1}
    systems = dict(analysis["systems"])
    # Unlike historical A, tie breaking sees canonical observations only.
    systems["cover"] = path_cover(obs, range(len(obs)), 16, 32)
    stats, pool = investigate(obs, systems, truth, mask, GLOBAL, CONTIG)
    trials, recall = evaluate(analysis, truth, mask)
    return dict(row, notes=len(obs), masked=len(mask), edits=edits, stats=stats,
                pool=pool, trials=trials, recall=recall)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pieces", default="target/pieces.jsonl")
    parser.add_argument("--lab", default="target/release/examples/separation_lab")
    parser.add_argument("--output", type=Path, default=Path("target/study.jsonl"))
    args = parser.parse_args()
    pairs = verified(args.pieces)
    results = observe([p for p, _ in pairs], args.lab)
    with args.output.open("w", encoding="utf8", newline="\n") as f:
        for (p, r), analysis in zip(pairs, results, strict=True):
            print(json.dumps(score(p, r, analysis), sort_keys=True), file=f)
    print(digest([json.loads(line) for line in args.output.read_text().splitlines()]))


if __name__ == "__main__":
    main()
