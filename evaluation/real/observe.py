"""Send observations only. Both adapters parse a fresh, single-track SMF."""
from collections import Counter
import json
import subprocess

from .run import run_lab, view


def observe(pieces, lab):
    for offset in range(0, len(pieces), 8):
        batch = [sorted(view(p["events"], "collapsed")[0]) for p in pieces[offset:offset + 8]]
        results = run_lab(lab, batch)
        payload = "".join(json.dumps(obs) + "\n" for obs in batch)
        frozen = subprocess.check_output([lab, "evidence"], input=payload, text=True).splitlines()
        for obs, (events, outputs), line in zip(batch, results, frozen, strict=True):
            analysis = json.loads(line)
            if Counter(obs) != Counter(map(tuple, events)):
                yield {"error": "roundtrip-mismatch"}
                continue
            if analysis["events"] != events:
                raise ValueError("timeline and separator orders differ")
            if "Err" in analysis["resolutions"]:
                raise ValueError(analysis["resolutions"]["Err"])
            analysis["resolutions"] = analysis["resolutions"]["Ok"]
            if any(len(labels) != len(events) or not all(labels) for _, labels, _ in outputs):
                raise ValueError("missing assignment")
            analysis["systems"] = {k: labels for k, labels, _ in outputs}
            yield analysis
