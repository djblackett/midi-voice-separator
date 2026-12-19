"""T2 checks on explicit observations. Requires the release cover_lab."""
from copy import deepcopy
import json
import subprocess
import unittest

from .joint import BASE, LAB, feasible, study
from .joint_report import bootstrap, pool


class JointTests(unittest.TestCase):
    def setUp(self):
        self.lab = subprocess.Popen([LAB], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def tearDown(self):
        self.lab.stdin.close()
        self.lab.stdout.close()
        self.assertEqual(self.lab.wait(), 0)

    def send(self, notes, nodes, configs=(BASE,)):
        payload = dict(graph="bounded12", notes=notes, runs=configs,
                       joint=dict(nodes=nodes, features=["Base"]*len(configs)))
        self.lab.stdin.write(json.dumps(payload)+"\n")
        self.lab.stdin.flush()
        return json.loads(self.lab.stdout.readline())

    def test_synchronization(self):
        notes = [[s, s+192, p, 0, 88] for s, p in [(0, 40), (101, 40), (101, 90), (202, 90)]]
        links = [(0, 1), (2, 3)]
        for edge in links:
            self.assertTrue(feasible(notes, [edge], "bounded12"))
        self.assertFalse(feasible(notes, links, "bounded12"))
        self.assertTrue(feasible(notes, links, "half12"))
        result = self.send(notes, 64)["runs"][0]
        self.assertIn("Synchronized", result["additive"]["shared"])
        self.assertEqual(result["status"], "Optimal")
        self.assertFalse(result["best"]["relaxed"])

    def test_limits_and_atomic_refusal(self):
        notes = [[s, s+192, 60, 0, 88] for s in [0, 101, 202]]
        for budget in (0, 65):
            self.assertEqual(set(self.send(notes, budget)), {"error"})
        self.assertEqual(self.send(notes, 1, [BASE, (16, 32, 0, [0, 0])]), {"error": "Infeasible"})
        short = self.send(notes, 1)["runs"][0]
        full = self.send(notes, 64)["runs"][0]
        self.assertEqual(short["status"], "Feasible")
        self.assertEqual(short["best"], full["repair"])
        self.assertEqual(short["lower"], full["additive"]["objective"])
        self.assertLess(short["lower"], full["lower"])
        self.assertEqual(full["lower"], full["best"]["objective"])
        self.assertEqual(self.send(notes, 1, [(16, 32, 0, [1, 1])])["runs"][0]["status"],
                         "Unresolved")

    def test_paired_support_and_determinism(self):
        ref = [[s, s+192, 60+i, i//3] for i, s in enumerate([0, 101, 202, 2400, 4800])]
        notes = [[s, e, p, 0, 88, i, 0] for i, (s, e, p, _) in enumerate(ref)]
        saved = deepcopy(notes)

        def run():
            return {r["system"]: {k: v for k, v in r.items() if k not in ("ns", "graph_ns")}
                    for r in study(self.lab, "probe", "one", ref, notes)}

        first = run()
        self.assertEqual(first, run())
        self.assertEqual(notes, saved)
        self.assertEqual(len({r["mask"] for r in first.values()}), 1)
        self.assertEqual(first["bounded12-half"]["pool"], first["bounded12"]["pool"])
        self.assertEqual(first["bounded12/add"]["relaxed"], 1)
        self.assertEqual(first["bounded12/add"]["status"], "Additive")
        self.assertNotIn("proven", first["bounded12/add"])
        self.assertEqual(first["bounded12/cut"]["status"], "Feasible")
        self.assertEqual(first["bounded12/cut"]["nodes"], 1)
        self.assertEqual(first["bounded12"]["status"], "Optimal")
        self.assertEqual(first["bounded12"]["relaxed"], 0)
        self.assertEqual(first["strict12"]["dear"], 1)
        for r in first.values():
            r["ns"] = 1
        table = {r["system"]: r for r in pool({"probe": {"one": first}})}
        self.assertEqual(table["bounded12/cut"]["limited"], 1)
        self.assertEqual(table["bounded12"]["gap"], 0)
        comparisons = list(bootstrap({"one": first, "two": first}, {"one": 1, "two": 1}))
        self.assertTrue(all(c["families"] == 1 and c["low"] is None for c in comparisons))


if __name__ == "__main__":
    unittest.main()
