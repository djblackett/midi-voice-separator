import copy
import unittest

from . import audio, historical, perturb
from .audit import note_match
from .replay import control
from .retrieval import reference


class RobustnessTests(unittest.TestCase):
    def test_perturbation_is_local(self):
        ref = [[0, 480, 60, 0], [480, 960, 60, 0], [960, 1440, 64, 0]]
        original = copy.deepcopy(ref)
        for settings in perturb.COMBOS.values():
            self.assertEqual(perturb.apply(ref, "line", settings), perturb.apply(ref, "line", settings))
        self.assertEqual(ref, original)
        notes, gone = perturb.apply(ref, "line", {"merge": 1.0})
        self.assertEqual(gone, {1})
        self.assertEqual(reference(ref, historical.render(notes))[:2], (2, {}))

    def test_controls_only_transform_copies(self):
        raw = [[2, 500, 60, 0, 88, 0, 0], [480, 960, 62, 0, 88, 1, 0]]
        original = copy.deepcopy(raw)
        self.assertEqual(control(raw, "quant")[0][:2], [0, 480])
        self.assertEqual(control(raw, "trim")[0][:2], [2, 480])
        self.assertEqual(control(raw, "quant+trim")[0][:2], [0, 480])
        self.assertEqual(raw, original)

    def test_projection_bridges_but_retrieval_does_not(self):
        ref = [[i*480, (i+1)*480, 60+i, 0] for i in range(3)]
        raw = historical.render(perturb.clean(ref))
        del raw[1]
        self.assertEqual(historical.score(raw, [1, 1], ref)["f1"], 1)
        self.assertEqual(reference(ref, raw)[:2], (2, {}))
        raw = historical.render(perturb.clean(ref))
        raw.append([650, 900, 61, 0, 88, 1, 1])
        self.assertEqual(reference(ref, raw)[:2], (2, {}))
        raw[-1] = raw[1][:5] + [None, 0]
        self.assertEqual(reference(ref, raw)[:2], (2, {}))

    def test_exact_match_precedes_octave_and_fragment(self):
        ref = [[0, 480, 60, 0], [0, 480, 72, 1], [480, 960, 60, 0], [960, 1440, 61, 0]]
        trans = [[0, .8, 60, 1], [.04, .5, 84, 1], [.2, .4, 60, 1],
                 [.1, .2, 79, 1], [2, 2.1, 40, 1]]
        tr, kinds, mapping, merged, missing = audio.align(ref, trans)
        self.assertEqual([k[0] for k in kinds],
                         ["match", "octave", "fragment", "spurious-harmonic", "spurious-other"])
        self.assertEqual((merged, missing), ({2}, [3]))
        self.assertEqual(note_match(ref, tr, 48), (1, 0))
        self.assertEqual(note_match(ref, tr, 48, True), (0, 0))
        self.assertEqual(list(map(len, audio.ladders(ref, tr, kinds, mapping).values())), [4, 2, 2, 5])

    def test_v2_soft_excludes_exact_half(self):
        for start, linked in [(240, False), (241, True)]:
            labels = historical.path_cover([[0, 480, 60], [start, 720, 60]], soft=True)
            self.assertEqual(labels[0] == labels[1], linked)
