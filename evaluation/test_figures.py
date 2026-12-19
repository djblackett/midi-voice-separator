"""Release regression checks. These are synthetic development expectations."""
from copy import deepcopy
import unittest

from figures import KINDS, comparison, digest, match, score, shuffled_spacing, summary, trials


class FigureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = list(trials())
        cls.index = {(r["name"], r["view"]): r for r in cls.rows}

    def test_jaccard_boundary_and_one_use(self):
        self.assertEqual(match([[1, 2, 3, 4]], [[1, 2]]), [])
        self.assertEqual(match([[1, 2, 3, 4]], [[1, 2, 3]]), [(0, 0)])
        self.assertEqual(match([[1, 2, 3]], [[1, 2, 3, 4], [1, 2, 3]]), [(0, 1)])
        self.assertEqual(len(match([[1, 2, 3], [2, 3, 4]], [[1, 2, 3, 4]])), 1)
        self.assertEqual(len(match([[1, 2, 3], [2, 3, 4]], [[1, 2, 3, 4], [1, 2, 3]])), 2)

    def test_exact_controls_and_decisions(self):
        self.assertEqual(len(self.index), 88)
        self.assertEqual(digest(self.rows),
                         "dcbb549e03aef596ac8d4c143f37d43a40b345e4700c637b0e82981f98df564e")
        for kind, expected in zip(KINDS, [(40, 36, 38, 36), (16, 16, 12, 12),
                                         (24, 24, 24, 24), (18, 16, 16, 16)], strict=True):
            total = summary(self.rows, kind)["total"]
            self.assertEqual(tuple(total[k] for k in ("reference", "retrieved", "predicted", "hits")), expected)
            self.assertEqual(total["transfer_ok"], total["transfers"])
            self.assertEqual(total["map_ok"], total["transfers"])
            self.assertEqual(total["period_ok"], total["periods"])
        counts = comparison(self.rows)
        self.assertEqual(counts["M3-cycle"], dict(reference=9, predicted=8, hits=8))
        self.assertEqual(counts["three-class-cycle"], dict(reference=9, predicted=3, hits=3))

    def test_transfer_and_link_errors_do_not_get_occurrence_credit_twice(self):
        row = deepcopy(self.index["turn", "collapsed"])
        copy = row["result"]["figures"][0]["occurrences"][1]
        copy["transposition"] = -2
        copy["pairs"].pop()
        result = score(row, "Melody")
        self.assertEqual((result["hits"], result["transfer_ok"], result["map_ok"]), (2, 0, 0))

    def test_negative_and_indistinguishable_views(self):
        for name in ("plain", "scales", "tremolo", "alternating", "two-streams", "parallel-triads"):
            for view in ("channels", "collapsed"):
                self.assertFalse(self.index[name, view]["result"]["figures"])
        for left, right in [("literal", "interlocked"), ("cycle", "braid")]:
            a, b = [self.index[name, "collapsed"] for name in (left, right)]
            self.assertEqual(a["events"], b["events"])
            self.assertEqual(a["result"], b["result"])
            self.assertNotEqual(a["kind"], b["kind"])
        self.assertEqual(sum(r["kind"] == "Ambiguous" for r in self.rows), 4)

    def test_graph_vs_filter_losses(self):
        self.assertEqual(self.index["cluster", "collapsed"]["missing_edges"], [(8, 9), (16, 18)])
        self.assertFalse(self.index["rest-inside", "collapsed"]["missing_edges"])
        row = self.index["two-lengths", "channels"]
        self.assertEqual(score(row, "Rhythm")["retrieved"], 2)
        self.assertIn("WeakShape", row["result"]["diagnostics"]["rejected"])

    def test_spacing_permutations_retain_only_fragments(self):
        rows = list(shuffled_spacing())
        self.assertEqual(len(rows), 118)
        self.assertEqual(sum(bool(r["figures"]) for r in rows), 7)
        for r in rows:
            for figure in r["figures"]:
                self.assertTrue(all(len(o["notes"]) < 6 for o in figure["occurrences"]))


if __name__ == "__main__":
    unittest.main()
