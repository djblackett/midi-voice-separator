"""Regression gates for the release adapter, separate from the M1 digest."""
import unittest

from graph import BUDGETS, curve, summarize


class GraphTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = list(curve())

    def test_prefixes_and_pruning(self):
        cases = {}
        for row in self.rows:
            cases.setdefault((row["name"], row["view"]), []).append(row)
        self.assertEqual(len(cases), 63 + 8)
        for rows in cases.values():
            self.assertEqual(tuple(r["budget"] for r in rows), BUDGETS)
            for left, right in zip(rows, rows[1:]):
                self.assertLessEqual(left["edges"], left["notes"] * left["budget"])
                self.assertLessEqual(left["edges"], right["edges"])
                self.assertTrue(set(right["missing"]) <= set(left["missing"]))

    def test_coverage_and_size(self):
        for view, count, edges in [("channels", 252, 1199), ("collapsed", 246, 1175)]:
            group = [r for r in self.rows if r["family"].isdigit()
                     and r["view"] == view and r["budget"] == 7]
            result = summarize(group)
            self.assertEqual(result["reference"], count)
            self.assertEqual(result["hits"], count)
            self.assertEqual(result["edges"], edges)
            self.assertEqual(result["macro"], 1)

    def test_distinguish_retrieval_and_pruning(self):
        def losses(k):
            return [(r["name"], r["missing"]) for r in self.rows
                    if r["view"] == "collapsed" and r["budget"] == k and r["missing"]]

        self.assertEqual(losses(None), [("rest-leap", [(0, 41)])])
        self.assertEqual(losses(7), losses(None))
        self.assertEqual(losses(6), [("reentry", [(2, 12)]), *losses(None)])


if __name__ == "__main__":
    unittest.main()
