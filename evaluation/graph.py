"""M2 development curves and process-level resource measurements."""
from collections import defaultdict
import json
from math import ceil
from pathlib import Path
from statistics import mean
import subprocess
import sys

from benchmark import LAB, MANIFEST, blind, digest, links, passages, reference_maps

BUDGETS = (*range(1, 13), None)


def challenges():
    # A distant bass return underneath continuous activity, then a register jump.
    lead = [[i * 120, i * 120 + 97, 72 + i % 5, 1, 88] for i in range(40)]
    bass = [[0, 120, 36, 0, 88], [4800, 4920, 38, 0, 88], [4920, 5040, 62, 0, 88]]
    yield "rest", "long-rest", bass + lead, [[0] * len(bass) + [1] * len(lead)]
    # Limit probe. Moving the return outside the pitch neighbourhood also
    # removes the last retrieval cue when intervening notes share a channel.
    jump = [bass[0], [4800, 4920, 57, 0, 88], bass[2]]
    yield "rest", "rest-leap", jump + lead, [[0] * len(jump) + [1] * len(lead)]
    for name, width in [("irregular", 3), ("dense", 8)]:
        events, labels = [], []
        for part in range(width):
            for i in range(16):
                offset = (17 * part + 29 * i) % 37 if name == "irregular" else 0
                tick = 171 * i + offset
                events.append([tick, tick + 97 + i % 7, 36 + 6 * part + i % 4, part, 88])
                labels.append(part)
        yield name, name, events, [labels]


def curve():
    trials = [(family, name, view, blind(events, view == "collapsed"), refs)
              for family, name, events, refs in [*passages(), *challenges()]
              for view in ("channels", "collapsed")]
    payload = "".join(json.dumps(sorted(events, reverse=reverse)) + "\n"
                      for _, _, _, events, _ in trials for reverse in (False, True))
    output = subprocess.check_output([LAB, "graph"], input=payload.encode()).splitlines()
    for (family, name, view, observed, refs), line, repeat in zip(
            trials, output[::2], output[1::2], strict=True):
        result = json.loads(line)
        events, ranked = result["events"], result["ranked"]
        check = json.loads(repeat)
        assert events == check["events"] and ranked == check["ranked"]
        maps = list(reference_maps(observed, events, refs))
        if len(maps) != 1:
            assert (name, view) == ("unison", "collapsed")
            continue
        gold = links(maps[0][0], set())
        assert len(events) == len(ranked)
        for i, row in enumerate(ranked):
            assert len(set(row)) == len(row) <= 44
            assert all(i < j and events[i][1] <= events[j][0] for j in row)
        for k in BUDGETS:
            edges = {(i, j) for i, row in enumerate(ranked) for j in row[:k]}
            yield dict(family=family, name=name, view=view, budget=k, notes=len(events),
                       edges=len(edges), reference=len(gold), hits=len(gold & edges),
                       missing=sorted(gold - edges), micros_at_12=result["micros"],
                       ranked=ranked if k is None else None, events=events if k is None else None)


def summarize(rows):
    families = defaultdict(list)
    for row in rows:
        families[row["family"]].append(row["hits"] / row["reference"])
    counts = {key: sum(row[key] for row in rows) for key in ("hits", "reference", "edges", "notes")}
    return dict(**counts, macro=mean(map(mean, families.values())),
                per_note=counts["edges"] / counts["notes"])


def peak_kib(pid):
    if sys.platform.startswith("linux"):
        for line in Path(f"/proc/{pid}/status").read_text().splitlines():
            if line.startswith("VmHWM:"):
                return int(line.split()[1])
    elif sys.platform == "win32":
        import ctypes as c
        kernel = c.WinDLL("kernel32", use_last_error=True)
        kernel.OpenProcess.restype = c.c_void_p
        handle = c.c_void_p(kernel.OpenProcess(0x410, False, pid))
        # PROCESS_MEMORY_COUNTERS starts with two DWORDs, then eight SIZE_Ts.
        counters = (c.c_size_t * (8 + 8 // c.sizeof(c.c_size_t)))()
        try:
            if not c.WinDLL("psapi", use_last_error=True).GetProcessMemoryInfo(
                    handle, c.byref(counters), c.sizeof(counters)):
                raise c.WinError(c.get_last_error())
            return counters[-8] // 1024
        finally:
            kernel.CloseHandle(handle)
    return None


def profile(name, command="profile"):
    with subprocess.Popen([LAB, command, name], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE) as child:
        data = json.loads(child.stdout.readline())
        data["peak_kib"] = peak_kib(child.pid)
        child.stdin.close()
        assert child.wait() == 0
    cold, *warm = data["micros"]
    data.update(cold=cold, p95=sorted(warm)[ceil(.95 * len(warm)) - 1])
    if command == "profile":
        assert data["edges"] <= 12 * data["notes"] and data["probes"] <= 44 * data["notes"]
    return data


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable Python assertions")
    rows = list(curve())
    for k in BUDGETS:
        subset = [r for r in rows if r["budget"] == k]
        for view in ("channels", "collapsed"):
            group = [r for r in subset if r["view"] == view]
            print(k, view, summarize([r for r in group if r["family"].isdigit()]),
                  [(r["name"], r["hits"], r["reference"], r["edges"])
                   for r in group if not r["family"].isdigit()])
        if k in (12, None):
            print("misses", [(r["name"], r["view"], r["missing"]) for r in subset if r["missing"]])
    profiles = {}
    for workload in ("boss-battle-6-combined", "boss-battle-6-separate-tracks",
                     "repeat10k", "repeat50k", "ties50k", "sparse50k"):
        profiles[workload] = profile(workload)
        print(workload, profiles[workload])
    Path("target/graph.json").write_text(json.dumps(dict(
        manifest=digest(MANIFEST.read_text()), curves=rows, profiles=profiles), indent=2))
