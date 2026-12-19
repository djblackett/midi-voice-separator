"""Independent adapter, scoring and historical checks. Build release examples first."""
from itertools import product
import json
import subprocess
import unittest

from evaluation.robustness import perturb, historical
from evaluation.robustness.retrieval import LAB as TIMING
from .study import BASE, LAB, query, support, verify, study


class Tests(unittest.TestCase):
    def setUp(self):
        self.lab = subprocess.Popen([LAB], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def tearDown(self):
        self.lab.stdin.close()
        self.lab.stdout.close()
        self.assertEqual(self.lab.wait(), 0)

    def test_grid_and_repeat(self):
        configs = [(a, b, 0, None) for a, b in product((0, 2, 4, 8, 16), (8, 16, 32, 64, 128))]
        notes = [[s, s+97, 52+(j*7+i)%14, 0, 88]
                 for i, s in enumerate(range(0, 4000, 131)) for j in range(3)]
        obs, data = query(self.lab, notes, "A", configs)
        _, repeat = query(self.lab, notes, "A", configs)
        for config, result, again in zip(configs, data["runs"], repeat["runs"], strict=True):
            verify(obs, data["rows"], result, config, "A")
            del result["ns"], again["ns"]
            self.assertEqual(result, again)

    def test_ordered_parity_and_blinding(self):
        notes = [[i*105, i*105+200, 60+i%5, 0, 88, i, 0] for i in range(30)]
        raw = [n[:5] for n in notes]
        data = json.loads(subprocess.check_output([TIMING], input=json.dumps([True, raw])+"\n", text=True))
        for graph in ("strict12", "bounded16", "bounded12", "half12"):
            policy = "HalfDuration" if graph == "half12" else "Bounded"
            expected = []
            for strict, extra in zip(data["strict"], data[policy][1], strict=True):
                additions = [j for j, _ in extra]
                expected.append(strict if graph == "strict12" else strict+additions
                                if graph == "bounded16" else (additions+strict)[:12])
            _, first = query(self.lab, notes, graph, [BASE])
            self.assertEqual(first["rows"], expected)
            _, second = query(self.lab, [n[:5]+[None, 4] for n in notes], graph, [BASE])
            self.assertEqual(first["runs"][0]["paths"], second["runs"][0]["paths"])

    def test_no_bridge_or_collision_credit(self):
        ref = [[i*240, i*240+240, 60, 1] for i in range(4)]
        notes = historical.render(perturb.clean(ref))
        del notes[1]
        self.assertEqual(support(ref, notes, {}), (3, {(1, 2)}, {0, 1, 2}))
        copied = [notes[0], notes[1], notes[1]]
        self.assertEqual(support(ref, notes, {"copy": copied}), (3, set(), {0}))
        rows = list(study(self.lab, "test", "probe", ref, notes))
        for row in rows:
            self.assertEqual((row["hits"], row["original"], row["common"]), (1, 3, 1))
            self.assertEqual(row["rejected"]+row["hits"], row["available"])

    def test_relaxed_and_refusal(self):
        notes = [[i*101, i*101+192, 60, 0, 88] for i in range(3)]
        _, data = query(self.lab, notes, "bounded12", [BASE, (16, 32, 0, (0, 0))])
        self.assertTrue(data["runs"][0]["relaxed"])
        self.assertIn("Prefix", data["runs"][0]["conflicts"][0])
        self.assertEqual(data["runs"][1], {"error": "Infeasible"})


if __name__ == "__main__":
    unittest.main()
