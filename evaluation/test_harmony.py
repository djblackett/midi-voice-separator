"""M4 release regressions, including explicit failures and abstentions."""
from collections import Counter
import unittest

from harmony import cases, digest, match, paired, ratios, summarize, trials


class HarmonyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = list(trials())
        cls.index = {(r["name"], r["view"]): r for r in cls.rows}

    def test_tolerance_is_inclusive_and_one_to_one(self):
        self.assertEqual(match([120, 240], [180], 60), (1, 2, 1))
        self.assertEqual(match([120], [59, 181], 60), (0, 1, 2))
        self.assertEqual(match([120, 240], [60, 180, 181], 60), (2, 2, 3))
        self.assertIsNone(ratios(Counter())["boundary"])
        self.assertEqual(ratios(Counter(boundaries=1))["boundary"], 0)
        self.assertIsNone(ratios(Counter(links=1))["precision"])

    def test_release_outputs_and_views(self):
        self.assertEqual(len(self.index), 100)
        self.assertEqual(digest(list(cases())),
                         "3548005932320f37584a9278823862097df3db8a08d7f5296f3a581981869d77")
        self.assertEqual(digest(self.rows),
                         "bb4753335a48bd6489f0fd89b4e24ad758cc59f6e3ef7d17e65d8890bef84023")
        for ref in cases():
            left, right = [self.index[ref["name"], v] for v in ("channels", "collapsed")]
            self.assertEqual(left["full"], right["full"])
            self.assertEqual(left["full"]["paths"], left["bass"]["paths"])
            if ref["ambiguous"]:
                self.assertEqual(left["scores"], {})
                self.assertNotIn("oracle", left)
            if ref["spans"]:
                self.assertEqual(left["scores"]["oracle"]["ticks"],
                                 sum(b-a for a, b, *_ in ref["spans"]))
        self.assertEqual(sum(bool(r["reference"]["ambiguous"]) for r in self.rows), 14)

    def test_chord_and_key_contrasts(self):
        stats = {k: summarize(self.rows, k) for k in ("beat", "variable", "full", "oracle")}
        self.assertGreater(paired(stats, "root")["delta"], .03)
        self.assertGreater(paired(stats, "boundary")["delta"], .05)
        full = stats["full"]
        c = full["total"]
        self.assertEqual((c["matched"], c["moves"], c["switches"]), (4, 6, 0))
        self.assertEqual((c["functions"], c["function_hits"]), (14, 14))
        self.assertEqual(c["inverted"], c["inverted_ticks"])
        self.assertEqual(c["bass"] - c["lowest_reading"], c["pedal_ticks"])
        self.assertGreater(stats["oracle"]["micro"]["root"], full["micro"]["root"])
        self.assertGreater(full["families"]["modulation"]["local"],
                           full["families"]["modulation"]["global_key"])
        self.assertEqual(self.index["walk", "channels"]["scores"]["full"]["changes"], 0)
        self.assertFalse(self.index["to-fsharp", "channels"]["full"]["modulations"])

    def test_nulls_and_missing_annotations(self):
        for r in self.rows:
            if r["family"] == "null":
                for mode in ("beat", "variable", "local", "bass", "full"):
                    result = r[mode]
                    self.assertIsNone(result["global"][0]["key"])
                    self.assertTrue(all(c["selected"]["key"] is None for c in result["centres"]))
                    self.assertTrue(all(s["selected"]["chord"] is None for s in result["paths"][0]["segments"]))
                    self.assertFalse(result["resolutions"])
                self.assertNotIn("ticks", r["scores"]["full"])
            if r["reference"]["links"] is None and r["scores"]:
                self.assertNotIn("links", r["scores"]["full"])

    def test_melodic_context_and_rivals(self):
        for mode, expected in [("bass", (20, 34, 24)), ("full", (16, 16, 24))]:
            c = summarize(self.rows, mode)["total"]
            self.assertEqual((c["hits"], c["proposals"], c["links"]), expected)
        for name in ("two-in", "fork"):
            rivals = self.index[name, "collapsed"]["full"]["resolutions"]
            self.assertGreaterEqual(len(rivals), 2)
            self.assertTrue(all(r["competing"] and not r["accepted"] for r in rivals))
        lower = self.index["lower", "channels"]["full"]["resolutions"]
        self.assertTrue(any(r["kind"] == "Neighbour" and r["contrary_paths"] & 1 for r in lower))


if __name__ == "__main__":
    unittest.main()
