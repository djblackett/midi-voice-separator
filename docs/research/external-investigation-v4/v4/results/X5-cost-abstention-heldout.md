# Asymmetric costs and abstention (held-out)

Net value = TP - c x FP at the thresholds chosen on development data (90% precision). Zero is
what an abstaining system (no suggestions) scores.

| subset | kind | variant | TP | FP | net c=1 | net c=2 | net c=5 |
| --- | --- | --- | --: | --: | --: | --: | --: |
| synth design | delete | symbolic: heuristics + H | 131 | 36 | 95 | 59 | -49 |
| synth design | octave | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| synth design | merge | symbolic: heuristics + H | 30 | 2 | 28 | 26 | 20 |
| synth held-out families | delete | symbolic: heuristics + H | 958 | 25 | 933 | 908 | 833 |
| synth held-out families | octave | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| synth held-out families | merge | symbolic: heuristics + H | 22 | 87 | -65 | -152 | -413 |
| synth clean (variations only) | delete | symbolic: heuristics + H | 0 | 19 | -19 | -38 | -95 |
| synth clean (variations only) | octave | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| synth clean (variations only) | merge | symbolic: heuristics + H | 0 | 1 | -1 | -2 | -5 |
| Basic Pitch held-out pieces | delete | symbolic: heuristics + H | 163 | 25 | 138 | 113 | 38 |
| Basic Pitch held-out pieces | octave | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| Basic Pitch held-out pieces | merge | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, design corruption | delete | symbolic: heuristics + H | 68 | 18 | 50 | 32 | -22 |
| held-out pieces, design corruption | octave | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, design corruption | merge | symbolic: heuristics + H | 9 | 7 | 2 | -5 | -26 |
| held-out pieces, held-out families | delete | symbolic: heuristics + H | 258 | 21 | 237 | 216 | 153 |
| held-out pieces, held-out families | octave | symbolic: heuristics + H | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, held-out families | merge | symbolic: heuristics + H | 7 | 50 | -43 | -93 | -243 |
| synth design | delete | symbolic + pattern: + S | 135 | 42 | 93 | 51 | -75 |
| synth design | octave | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| synth design | merge | symbolic + pattern: + S | 29 | 2 | 27 | 25 | 19 |
| synth held-out families | delete | symbolic + pattern: + S | 992 | 56 | 936 | 880 | 712 |
| synth held-out families | octave | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| synth held-out families | merge | symbolic + pattern: + S | 17 | 69 | -52 | -121 | -328 |
| synth clean (variations only) | delete | symbolic + pattern: + S | 0 | 19 | -19 | -38 | -95 |
| synth clean (variations only) | octave | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| synth clean (variations only) | merge | symbolic + pattern: + S | 0 | 1 | -1 | -2 | -5 |
| Basic Pitch held-out pieces | delete | symbolic + pattern: + S | 176 | 35 | 141 | 106 | 1 |
| Basic Pitch held-out pieces | octave | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| Basic Pitch held-out pieces | merge | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, design corruption | delete | symbolic + pattern: + S | 75 | 24 | 51 | 27 | -45 |
| held-out pieces, design corruption | octave | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, design corruption | merge | symbolic + pattern: + S | 2 | 1 | 1 | 0 | -3 |
| held-out pieces, held-out families | delete | symbolic + pattern: + S | 303 | 63 | 240 | 177 | -12 |
| held-out pieces, held-out families | octave | symbolic + pattern: + S | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, held-out families | merge | symbolic + pattern: + S | 7 | 30 | -23 | -53 | -143 |
| synth design | delete | audio-assisted: + A | 248 | 48 | 200 | 152 | 8 |
| synth design | octave | audio-assisted: + A | 60 | 1 | 59 | 58 | 55 |
| synth design | merge | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| synth held-out families | delete | audio-assisted: + A | 1830 | 241 | 1589 | 1348 | 625 |
| synth held-out families | octave | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| synth held-out families | merge | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| synth clean (variations only) | delete | audio-assisted: + A | 0 | 10 | -10 | -20 | -50 |
| synth clean (variations only) | octave | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| synth clean (variations only) | merge | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| Basic Pitch held-out pieces | delete | audio-assisted: + A | 673 | 224 | 449 | 225 | -447 |
| Basic Pitch held-out pieces | octave | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| Basic Pitch held-out pieces | merge | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, design corruption | delete | audio-assisted: + A | 127 | 227 | -100 | -327 | -1008 |
| held-out pieces, design corruption | octave | audio-assisted: + A | 2 | 0 | 2 | 2 | 2 |
| held-out pieces, design corruption | merge | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, held-out families | delete | audio-assisted: + A | 916 | 355 | 561 | 206 | -859 |
| held-out pieces, held-out families | octave | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |
| held-out pieces, held-out families | merge | audio-assisted: + A | 0 | 0 | 0 | 0 | 0 |

## Abstaining review queue: precision of the top k suggestions per piece (delete, octave, merge)

| subset | variant | k=5 | k=10 | k=20 |
| --- | --- | --: | --: | --: |
| synth design | symbolic: heuristics + H | 87% | 73% | 59% |
| synth held-out families | symbolic: heuristics + H | 89% | 89% | 86% |
| synth clean (variations only) | symbolic: heuristics + H | 0% | 0% | 0% |
| Basic Pitch held-out pieces | symbolic: heuristics + H | 66% | 64% | 59% |
| held-out pieces, design corruption | symbolic: heuristics + H | 87% | 70% | 54% |
| held-out pieces, held-out families | symbolic: heuristics + H | 80% | 80% | 77% |
| synth design | symbolic + pattern: + S | 89% | 77% | 60% |
| synth held-out families | symbolic + pattern: + S | 90% | 90% | 88% |
| synth clean (variations only) | symbolic + pattern: + S | 0% | 0% | 0% |
| Basic Pitch held-out pieces | symbolic + pattern: + S | 66% | 62% | 59% |
| held-out pieces, design corruption | symbolic + pattern: + S | 89% | 70% | 53% |
| held-out pieces, held-out families | symbolic + pattern: + S | 93% | 90% | 82% |
| synth design | audio-assisted: + A | 93% | 92% | 88% |
| synth held-out families | audio-assisted: + A | 100% | 100% | 100% |
| synth clean (variations only) | audio-assisted: + A | 0% | 0% | 0% |
| Basic Pitch held-out pieces | audio-assisted: + A | 83% | 77% | 71% |
| held-out pieces, design corruption | audio-assisted: + A | 95% | 80% | 66% |
| held-out pieces, held-out families | audio-assisted: + A | 100% | 100% | 99% |
