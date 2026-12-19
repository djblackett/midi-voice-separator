"""Freeze source and extraction hashes, exclusions and conservative development groups."""
from difflib import SequenceMatcher
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

from .run import split_of

MANIFEST = Path(__file__).with_name("manifest.tsv")


def digest(row):
    return sha256(json.dumps(row, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def families(pieces, root, catalogue):
    # Join connected components, including transitive title/incipit/work matches.
    parents = {p["id"]: p["id"] for p in pieces}
    keys = {}
    tunes = {}

    def find(i):
        while i != parents[i]:
            i = parents[i]
        return i

    def join(a, b):
        a, b = sorted((find(a), find(b)))
        parents[b] = a

    for p in pieces:
        i, c = p["id"], p["corpus"]
        stem = Path(i).stem
        tags = []
        if c == "bach-chorales":
            bwv = stem.removeprefix("bwv")
            tags.append("work-" + bwv.split(".")[0])
            if bwv in catalogue:
                tags.append("title-" + re.sub(r"\W", "", catalogue[bwv]["title"].casefold()))
            pitches = [pitch for _, _, pitch, part in p["events"] if part == 0]
            tune = tuple(b - a for a, b in zip(pitches, pitches[1:]) if a != b)
            for j, other in tunes.items():
                match = SequenceMatcher(None, tune, other, autojunk=False)
                if (len(tune) >= 12 and tune[:12] == other[:12]) or (
                    match.quick_ratio() >= .80 and match.ratio() >= .80
                ):
                    join(i, j)
            tunes[i] = tune
        elif c == "palestrina":
            text = (root / i).read_text(encoding="utf8", errors="replace")
            title = re.search(r"^!!!OPR:\s*(.+)$", text, re.M)
            if title:
                tags.append(re.sub(r"\W", "", title[1].casefold()))
            if number := re.search(r"\d+", stem):
                tags.append(number[0])
        elif c == "monteverdi":
            tags.append(stem.rsplit(".", 1)[0])  # whole book
        else:
            tags.append(Path(i).parent.as_posix())
        for tag in tags:
            join(i, keys.setdefault((c, tag), i))
    return {i: sha256(find(i).encode()).hexdigest()[:16] for i in parents}


def read(path):
    with open(path, encoding="utf8") as f:
        return [json.loads(line) for line in f]


def record(path):
    from music21 import corpus
    from music21.corpus.chorales import ChoraleListRKBWV

    pieces = read(path)
    root = Path(corpus.__file__).parent
    groups = families([p for p in pieces if not p["excluded"]], root, ChoraleListRKBWV().byBWV)
    print("id\tcorpus\tsource_sha256\trow_sha256\tfamily\tfold\tlegacy\texcluded")
    for row in pieces:
        i = row["id"]
        group = groups.get(i)
        print(i, row["corpus"], sha256((root / i).read_bytes()).hexdigest(), digest(row),
              group or "-", int(group, 16) % 5 if group else "-", split_of(i),
              row["excluded"] or "-", sep="\t")


def verified(path):
    import csv
    with MANIFEST.open(encoding="utf8") as f:
        records = list(csv.DictReader(f, delimiter="\t"))
    rows = read(path)
    if len(rows) != len(records) or len({r["id"] for r in rows}) != len(rows):
        raise ValueError("incomplete or duplicate corpus")
    for p, r in zip(rows, records):
        if p["id"] != r["id"] or digest(p) != r["row_sha256"]:
            raise ValueError(f"extraction drift at {r['id']}")
    return [(p, r) for p, r in zip(rows, records) if not p["excluded"]]


if __name__ == "__main__":
    record(sys.argv[1])
