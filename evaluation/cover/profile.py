"""Cold and warm costs for the two M0 dense observations at benchmark PPQ."""
import json
from math import ceil
from pathlib import Path
import subprocess
import sys
from time import perf_counter_ns

from .study import BASE, LAB

sys.path.insert(0, str(Path("evaluation").resolve()))
from graph import peak_kib
from freeze import LAB as FREEZE


def profile(notes, graph, joint=False):
    options = {"joint": dict(nodes=64, features=["Base"])} if joint else {}
    payload = json.dumps(dict(notes=notes, graph=graph, runs=[BASE], **options))+"\n"
    times = []
    with subprocess.Popen([LAB], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as lab:
        for i in range(31):
            start = perf_counter_ns()
            lab.stdin.write(payload)
            lab.stdin.flush()
            line = lab.stdout.readline()
            elapsed = perf_counter_ns()-start
            response = json.loads(line)
            run, = response["runs"]
            times.append((response["graph_ns"], run["ns"], elapsed))
            del run["ns"]
            if i == 0:
                first = run
            assert run == first
        peak = peak_kib(lab.pid)
        lab.stdin.close()
        assert lab.wait() == 0
    p95 = [sorted(series)[ceil(.95*30)-1] for series in zip(*times[1:])]
    print(graph, "cold ns", times[0], "warm p95 ns", p95, "peak KiB", peak,
          "output bytes", len(line), "scans", first.get("scans", first.get("work")),
          "relaxed", first.get("additive", first)["relaxed"])
    if joint:
        print(first["status"], "nodes", first["nodes"], "cuts", first["cuts"],
              "root", first["additive"]["objective"], "lower", first["lower"],
              "best", first["best"]["objective"] if first["best"] else None)


if __name__ == "__main__":
    lines = iter(subprocess.check_output([FREEZE, "freeze"]).splitlines())
    for line in lines:
        name, *_ = json.loads(line)
        events, *_ = json.loads(next(lines))
        if name.startswith("boss"):
            print(name, len(events))
            for graph in ("strict12", "bounded12"):
                profile(events, graph, "--joint" in sys.argv)
