"""Verify the archived V2 row multisets and aggregate degradation curves."""
import argparse
import csv
import hashlib
import json
from collections import defaultdict
from statistics import mean

from .replay import OUT

EXPECTED = {
    "B": "8e93b731a06b8f7eefe4ac2d98291c7477e908cb9e1d0b91dbc5d5ccc1db8691",
    "B2": "77441aadde7ed425bd5245a1ac95ea2dc18bb180975110cb6c0b69e52280339f",
    "C": "c6df290fa91a79bb5955f21f5af4a3c02b3069fad17fbef611de42b38a1f8b7c",
}
PROFILE = "b9e57d2f43379b59fb4ff128740ac1c5cf07b0bfaaa6aa2927115627075d5d5b"
FIELDS = ("p", "r", "f1", "memb", "coherent", "swap_rate", "split_rate", "chains",
          "chains_with_ref", "parts", "survivors", "ref_notes", "obs_notes", "spurious")


def verify(suite):
    with (OUT / (suite+".jsonl")).open() as f:
        rows = list(map(json.loads, f))
    canonical = "\n".join(sorted(json.dumps(r, sort_keys=True) for r in rows))
    if hashlib.sha256(canonical.encode()).hexdigest() != EXPECTED[suite]:
        raise ValueError("row drift in " + suite)
    print(suite, len(rows), "matched including", sum("error" in r for r in rows), "errors")
    return rows


def profiles():
    rows = json.loads((OUT / "profiles.json").read_text())
    rounded = [{k: round(v, 12) if isinstance(v, float) else v for k, v in r.items()} for r in rows]
    if hashlib.sha256(json.dumps(rounded, sort_keys=True).encode()).hexdigest() != PROFILE:
        raise ValueError("profile drift")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scores-only", action="store_true")
    args = parser.parse_args()
    groups = defaultdict(list)
    for suite in EXPECTED:
        if suite == "C":
            if args.scores_only:
                continue
            profiles()
        for r in verify(suite):
            key = (suite, r.get("timbre", ""), r.get("ladder", r.get("kind")), r.get("level", ""),
                   r["variant"], r["system"])
            for corpus in ("all", r["corpus"]):
                groups[key + (corpus,)].append(r)
    with (OUT / "curves.csv").open("w", newline="") as f:
        csvout = csv.writer(f, lineterminator="\n")
        csvout.writerow(["suite", "timbre", "condition", "level_or_rep", "variant", "system",
                         "corpus", "scored", "omitted", *FIELDS])
        for key, rows in sorted(groups.items()):
            valid = [r for r in rows if r.get("f1") is not None]
            values = []
            for k in FIELDS:
                nums = [r[k] for r in valid if r[k] is not None]
                values.append(round(mean(nums), 6) if nums else "")
            csvout.writerow([*key, len(valid), len(rows)-len(valid), *values])


if __name__ == "__main__":
    main()
