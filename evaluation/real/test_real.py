"""Run with python -B -m unittest evaluation.real.test_real from repository root."""
import csv
from itertools import combinations
from pathlib import Path
import sys
import unittest

from .contested import GLOBAL, CONTIG, evaluate, votes
from .manifest import MANIFEST
from .observe import observe
from .pool import edges, matching, metrics, partition, recombine, segments
from .report import decisions
from .run import lab_labels, path_cover, view

# The original synthetic harness runs as scripts in evaluation/.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import benchmark

OBS = [(t, t + 480, p, 0, 88) for t in range(0, 1920, 480) for p in (60, 67)]
GOLD = [0, 1] * 4
SWAP = [0, 1, 0, 1, 1, 0, 1, 0]


class Real(unittest.TestCase):
    def test_m1_parity(self):
        for labels in (GOLD, SWAP, list(range(8))):
            for mask in (set(), {2, 3}):
                m1 = benchmark.score(GOLD, labels, mask)
                real = metrics(OBS, labels, GOLD, mask)
                for key in ("precision", "recall", "f1", "membership"):
                    self.assertEqual(real[key], m1[key])

    def test_lab_is_blind_to_part_order_and_ids(self):
        events = [[s, e, p, i % 2] for i, (s, e, p, *_) in enumerate(OBS)]
        reversed_events = [[s, e, p, 1 - part] for s, e, p, part in reversed(events)]
        a, b = observe([{"events": events}, {"events": reversed_events}], benchmark.LAB)
        self.assertEqual(a, b)
        self.assertEqual(len(a["systems"]), 12)
        self.assertEqual(list(map(tuple, a["events"])), OBS)

    def test_windows_do_not_filter_votes_by_correctness(self):
        trials = [dict(tick=t, status=status, present=[], votes={"structure": v})
                  for t, status, v in [(0, "global", 1), (480, "neither", -1),
                                       (720, "masked", -1)]]
        self.assertEqual(list(decisions(trials, 2)), [(1, {"structure": -1}, set())])
        self.assertEqual(len(list(decisions(trials, 0))), 1)

    def test_frozen_groups(self):
        with MANIFEST.open() as f:
            rows = list(csv.DictReader(f, delimiter="\t"))
        self.assertEqual(len(set(r["id"] for r in rows)), 669)
        usable = [r for r in rows if r["excluded"] == "-"]
        self.assertEqual(len(usable), 498)
        groups = {(r["family"], r["fold"]) for r in usable}
        self.assertEqual(len(groups), 218)
        self.assertEqual(len({k for k, _ in groups}), len(groups))
        self.assertTrue(all(r["id"].split("/")[0] in ("bach", "monteverdi", "palestrina",
                            "josquin", "haydn", "mozart", "beethoven") for r in rows))

    def test_exchange_is_distinct_from_count_error(self):
        m = metrics(OBS, SWAP, GOLD, set())
        self.assertEqual(m["membership"], .5)
        self.assertEqual(m["f1"], 2 / 3)
        self.assertEqual((m["fragments"], m["switches"], m["exchanges"], m["absolute"]),
                         (2, 2, 1, 0))
        self.assertEqual(metrics(OBS, SWAP, SWAP, set())["membership"], 1)
        self.assertEqual(metrics(OBS, list(range(8)), GOLD, set())["absolute"], 6)
        self.assertNotIn((0, 4), edges(GOLD, {2}))

    def test_render_and_quarantine(self):
        events = [(0, 960, 60, 0), (0, 480, 60, 1)]
        obs, n = view(events, "collapsed")
        self.assertEqual(n, 1)
        self.assertEqual(obs[0], obs[1])
        self.assertIsNone(lab_labels(obs, [], []))
        self.assertEqual(view(events, "channels")[1], 0)

    def test_cover_and_constrained_oracle(self):
        self.assertEqual(edges(path_cover(OBS, range(8), 16, 32)), edges(GOLD))
        union = edges(GOLD) | edges(SWAP)
        result = matching(OBS, union, lambda i, j: int((i, j) in edges(GOLD)))
        self.assertEqual(result, edges(GOLD))
        # A correct edge can block two links. Exhaustively verify cardinality first.
        union = {(0, 2), (0, 4), (2, 4), (1, 3)}
        reward = lambda i, j: int((i, j) == (0, 4))
        feasible = []
        for size in range(5):
            for subset in combinations(union, size):
                try:
                    partition(OBS, subset)
                except ValueError:
                    continue
                feasible.append((size, sum(reward(*e) for e in subset)))
        chosen = matching(OBS, union, reward)
        self.assertEqual((len(chosen), sum(reward(*e) for e in chosen)), max(feasible))
        self.assertNotIn((0, 4), chosen)

    def test_segment_switch_is_atomic(self):
        left, right = edges(SWAP), edges(GOLD)
        groups = segments(OBS, left, right, 2)
        self.assertEqual(len(groups), 1)
        self.assertEqual(edges(recombine(OBS, left, groups, lambda i, j: (i, j) in right)), right)
        with self.assertRaises(ValueError):
            partition(OBS, {(0, 2), (1, 2)})
        with self.assertRaises(ValueError):
            partition(OBS, {(0, 1)})

    def test_evidence_is_blind_and_requires_actual_continuations(self):
        analysis = dict(events=OBS, systems={GLOBAL: GOLD, CONTIG: SWAP},
                        figures=[dict(kind="Melody", occurrences=[
                            dict(notes=[0, 2, 4, 6], transposition=5)])],
                        resolutions=[dict(before=1, **{"from": 2}, to=4, accepted=True)])
        trial = votes(analysis)[0][3]
        self.assertEqual((trial["Transposed"], trial["intact"], trial["resolution"]), (1, 1, 0))
        analysis["resolutions"][0]["before"] = 0
        a, b = [evaluate(analysis, truth, set())[0][0] for truth in (GOLD, SWAP)]
        self.assertEqual(a["votes"], b["votes"])
        self.assertEqual(a["votes"]["resolution"], 1)
        self.assertNotEqual(a["status"], b["status"])
        self.assertEqual(evaluate(analysis, GOLD, {4})[0][0]["status"], "masked")
        analysis.update(figures=[], resolutions=[])
        self.assertEqual(votes(analysis)[0][3]["structure"], 0)
