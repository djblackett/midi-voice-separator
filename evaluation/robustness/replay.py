"""Offline B/B2/C replay. Nothing from the score index is sent to Rust."""
import argparse
import csv
import gzip
import hashlib
import json
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from evaluation.real.run import lab_labels
from . import audio, historical as v2, perturb

HERE = Path(__file__).parent
RESULTS = Path("docs/research/external-investigation-v2/v2/results")
LAB = "target/release/examples/separation_lab"
OUT = Path("target/robustness")
PIECES = "8af63ce638b42a2e53e9f188a800eb1f53c8e4f4450dddf3f964cca2c0399760"
TRANS = "b7754d729b09f7d71ba76f8f4f07d1dbce1577db9e4329c4db49412097e35c26"


def checked(data, digest):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("unexpected corpus digest")
    return [json.loads(line) for line in data.splitlines()]


def pieces():
    raw = Path("target/pieces.jsonl").read_bytes().replace(b"\r\n", b"\n")
    return {p["id"]: p for p in checked(raw, PIECES) if not p["excluded"]}


def manifest(name):
    with (HERE / name).open() as f:
        return {row[0]: int(row[-1]) for row in list(csv.reader(f, delimiter="\t"))[1:]}


def selection(index):
    ids = manifest("expB_pieces.tsv")
    if len(ids) != 160 or any(len(index[i]["events"]) != n for i, n in ids.items()):
        raise ValueError("B manifest mismatch")
    return [index[i] for i in ids]


def excerpts(index, source):
    data = checked(gzip.decompress(source.read_bytes()), TRANS)
    ids = manifest("expC_excerpts.tsv")
    expected = {(i, t) for i in ids for t in ("piano", "choir")}
    for item in data:
        i = item["id"]
        expected.remove((i, item["timbre"]))
        ref = [[s, min(e, 23040), p, part] for s, e, p, part in index[i]["events"] if s < 23040]
        if item["ref"] != ref or len(ref) != ids[i]:
            raise ValueError("C reference mismatch")
        yield item
    if expected or len(data) != 44:
        raise ValueError("incomplete C inputs")


def cases(suite, condition, items):
    for p in items:
        base = dict(id=p["id"], corpus=p["corpus"])
        if suite == "C":
            aligned = audio.align(p["ref"], p["trans"])
            for ladder, obs in audio.ladders(p["ref"], *aligned[:3]).items():
                yield dict(base, timbre=p["timbre"], ladder=ladder), p["ref"], obs, ["raw", "trim"]
            continue
        kind, level, settings, rep = condition
        variants = ["raw"]
        if suite == "B2":
            variants = ["quant", "quant+trim"]
            if kind == "onset" and level in (2, 5):
                variants += ["raw", "trim"]
        elif kind in ("clean", "onset", "duration", "overlap") or kind.startswith("combo"):
            variants.append("trim")
        obs, _ = perturb.apply(p["events"], p["id"], settings, rep)
        yield dict(base, kind=kind, level=level, rep=rep), p["events"], obs, variants


def control(raw, variant):
    notes = v2.quantize(raw) if variant.startswith("quant") else raw
    return v2.tail_trim(notes) if variant.endswith("trim") else notes


def replay(job):
    suite, condition, items = job
    batch = []
    for key, ref, obs, variants in cases(*job):
        raw = v2.render(obs)
        for variant in variants:
            inp = control(raw, variant)
            blind = [o[:5] for o in inp]
            batch.append((dict(key, variant=variant), ref, raw, blind))
    payload = "".join(json.dumps(sorted(notes)) + "\n" for *_, notes in batch)
    result = subprocess.run([LAB, "robust"], input=payload, capture_output=True, text=True, check=True)
    rows = []
    for (key, ref, raw, notes), line in zip(batch, result.stdout.splitlines(), strict=True):
        events, _, systems = json.loads(line)
        if [s[0] for s in systems] != v2.MAIN:
            raise ValueError("unexpected lab systems")
        for name, ids, _ in systems:
            labels = lab_labels(notes, events, ids)
            scores = dict(error="roundtrip") if labels is None else v2.score(raw, labels, ref)
            rows.append(dict(key, system=name, **scores))
        if key["variant"] in ("raw", "quant"):
            # Preserve historical row ordering for SciPy ties. No part/lineage fields.
            for name, soft in (("strict", False), ("soft", True)):
                labels = v2.path_cover(notes, soft=soft)
                rows.append(dict(key, system="PathCover/" + name, **v2.score(raw, labels, ref)))
    return rows


def jobs(suite, items):
    if suite == "C":
        for p in items:
            yield suite, None, [p]
        return
    for condition in v2.conditions() if suite == "B" else v2.grid_conditions():
        for i in range(0, len(items), 10):
            yield suite, condition, items[i:i + 10]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--trans", type=Path, default=RESULTS / "expC/transcriptions.jsonl.gz")
    parser.add_argument("--suites", nargs="+", choices=["B", "B2", "C"], default=["C", "B2", "B"])
    args = parser.parse_args()
    index = pieces()
    OUT.mkdir(exist_ok=True)
    with ProcessPoolExecutor(args.workers) as pool:
        for suite in args.suites:
            items = selection(index)
            if suite == "C":
                items = list(excerpts(index, args.trans))
                profiles = [dict(audio.profile(p["ref"], *audio.align(p["ref"], p["trans"])),
                                 id=p["id"], corpus=p["corpus"], timbre=p["timbre"]) for p in items]
                (OUT / "profiles.json").write_text(json.dumps(profiles))
            start = time.monotonic()
            count = 0
            with (OUT / (suite + ".jsonl")).open("w") as f:
                for i, batch in enumerate(pool.map(replay, jobs(suite, items))):
                    f.writelines(json.dumps(row) + "\n" for row in batch)
                    count += len(batch)
                    if i % 16 == 0:
                        print(suite, count, round(time.monotonic() - start, 1), flush=True)
            print("done", suite, count, round(time.monotonic() - start, 1), flush=True)


if __name__ == "__main__":
    main()
