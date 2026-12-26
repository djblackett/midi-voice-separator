#!/usr/bin/env python3
"""python3 -I tools/test_error_profile.py  (from the package folder)"""
import os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); import error_profile as E
fx = lambda n: E.read_midi(f'{here}/../fixtures/{n}.mid'); clean = fx('p01-phrygian-clean')
def kinds(n): return {k: v for k, (v, _) in E.profile(fx(n), clean, declare='E:phrygian')['kinds'].items() if v}
assert kinds('p01-phrygian-clean') == {}
assert kinds('p02-phrygian-one-wrong') == {'semitone': 1}
assert kinds('p04-phrygian-every-c-wrong') == {'semitone': 9}
assert kinds('p08-overtone-ghost') == {'removed, at an overtone of a kept note': 1}
assert kinds('x01-octave-error') == {'octave': 1}
assert kinds('x02-missing-note') == {'added (the transcription missed it)': 1}
assert kinds('x03-split-note') == {'length changed': 1, 'fragment or repeat removed': 1}
assert kinds('x04-late-onset') == {'moved in time': 1}
g = E.profile(fx('p04-phrygian-every-c-wrong'), clean)['same_note_name_wrong_repeatedly']
assert [(x['should_be'], x['came_out_as'], x['wrong'], x['of_all_such_notes']) for x in g] == [('C', 'C#', 9, 9)], g
random.seed(1); base = sorted((i * .5, .5, random.choice([60, 62, 64, 65, 67, 69, 71, 72]), 0) for i in range(600))
say = lambda raw: ' '.join(E.profile(sorted(raw), base)['reading'])
a = say([(t, d, p + (i % 10 == 0), k) for i, (t, d, p, k) in enumerate(base)]); assert 'milestone 4) has' in a and 'milestone 1' not in a, a
b = say([(t, d, 61 if p == 60 else p, k) for t, d, p, k in base]); assert 'milestone 1' in b and 'do not build' in b, b
c = say(base + [(t, d, p + 12, k) for i, (t, d, p, k) in enumerate(base) if i % 12 == 0]); assert 'Octaves' in c, c
print('error_profile: all checks passed')
