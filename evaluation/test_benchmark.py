import unittest

from benchmark import blind, evaluate, links, membership, passages, reference_maps, score, validate
from freeze import digest


class Metrics(unittest.TestCase):
    def test_renaming_and_exchange(self):
        ref = "abababab"
        perfect = score(ref, "21212121")
        self.assertEqual((perfect["f1"], perfect["membership"]), (1, 1))
        swap = score(ref, "ababbaba")
        self.assertEqual((swap["f1"], swap["membership"], swap["mappings"]), (2/3, .5, 2))

    def test_split_and_merge(self):
        split = score("aaaa", "aabb")
        merge = score("aabb", "aaaa")
        self.assertEqual((split["splits"], split["membership"], split["recall"]), (1, .5, 2/3))
        self.assertEqual((merge["merges"], merge["membership"], merge["precision"]), (1, .5, 2/3))

    def test_correspondence_global_optimum(self):
        # Same non-greedy matrix as voiceCorrespondence.test.ts.
        mass, ways = membership([0, 1], [0, 1], {(0, 0): 9, (0, 1): 8, (1, 0): 8})
        self.assertEqual((mass, ways), (16, 1))

    def test_empty_and_singletons(self):
        self.assertIsNone(score("", "")["membership"])
        self.assertIsNone(score("ab", "cd")["f1"])
        self.assertEqual(score("ab", "aa")["f1"], 0)
        self.assertIsNone(score("aa", "ab")["precision"])

    def test_mask_never_bridges(self):
        self.assertEqual(links("aaaa", {1}), {(2, 3)})
        self.assertEqual(score("aaaa", "aaaa", {1})["reference"], 1)

    def test_duplicates_and_missing(self):
        events = [(0, 120, 60, 0, 88)] * 2
        self.assertEqual(list(reference_maps(events, events, ["ab"])),
                         [[["a", "b"]], [["b", "a"]]])
        with self.assertRaises(ValueError):
            list(reference_maps(events, events[:1], ["ab"]))
        with self.assertRaises(AssertionError):
            validate(events, "aa")

    def test_blinding(self):
        corpus = {name: events for _, name, events, _ in passages()}
        for a, b in [("echo", "stolen"), ("solo", "handoff")]:
            self.assertNotEqual(corpus[a], corpus[b])
            self.assertEqual(sorted(blind(corpus[a], True)), sorted(blind(corpus[b], True)))

    def test_release_matrix(self):
        rows = list(evaluate())
        self.assertEqual(len(rows), 63 * 12)
        self.assertEqual(len({r["family"] for r in rows}), 16)
        self.assertEqual(digest(rows), "4d2bc07d3158c359e42bf463b48f4e7e754ac38d6aa0ec0abad7a31aab27c979")
        for config in {r["config"] for r in rows}:
            predictions = {r["name"]: r["prediction"] for r in rows
                           if r["view"] == "collapsed" and r["config"] == config}
            self.assertEqual(predictions["solo"], predictions["handoff"])
            self.assertEqual(predictions["echo"], predictions["stolen"])


if __name__ == "__main__":
    unittest.main()
