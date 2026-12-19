"""Check every non-clock result against the supplied investigation, without its files."""
import gzip
import json
import sys

from .manifest import digest

EXPECTED = (
    "819113cb47a18f8fb6d25ab554f259b225fba905fd483c946f0e12257023251e",
    "3a4550e53d941f27e3dbc6a30748622666b455def26f2a2129f599610995bd74",
)


def load(path):
    with (gzip.open if path.endswith(".gz") else open)(path, "rt", encoding="utf8") as f:
        return json.load(f)


def verify(a, a2):
    results, membership = load(a), load(a2)
    for kind in ("collapsed", "channels"):
        results.pop("lab_seconds_" + kind)
    for row in results["results"]:
        row.pop("micros", None)
    actual = digest(results), digest(membership)
    if actual != EXPECTED:
        raise ValueError(f"A/A2 result drift: {actual}")
    print(f"Matched {len(results['results'])} A views and {len(membership)} A2 works")


if __name__ == "__main__":
    verify(*sys.argv[1:])
