# V4 repair hypotheses, eval

R@P90 = recall at the best threshold whose precision is at least 90%; FC = false corrections (a
correct note would be changed, or a note inserted where none is missing); var = false corrections
on deliberate variations; expr = false retimes of expressive timing. All-hyp columns accept everything.

## synth design
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 362 | 36.2 | 0.6 | 0 / 0 / 0 / 0 / 0 | 298 / 1618 |
| delete | S x match (double-counted) | 362 | 37.7 | 3.6 | 0 / 0 / 0 / 0 / 0 | 298 / 1618 |
| delete | H-only (harmony/context) | 362 | 53.9 | 29.8 | 144 / 33 / 23 / 2 / 0 | 298 / 1618 |
| delete | A-only (local audio) | 362 | 66.0 | 1.7 | 242 / 56 / 6 / 1 / 0 | 298 / 1618 |
| delete | symbolic: heuristics + H | 362 | 52.4 | 30.4 | 131 / 36 / 22 / 3 / 0 | 298 / 1618 |
| delete | symbolic + pattern: + S | 362 | 52.1 | 31.8 | 135 / 42 / 26 / 3 / 0 | 298 / 1618 |
| delete | audio-assisted: + A | 362 | 70.1 | 43.9 | 248 / 48 / 12 / 1 / 0 | 298 / 1618 |
| insert | S-only (pattern support) | 380 | 26.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 339 / 7076 |
| insert | S x match (double-counted) | 380 | 25.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 339 / 7076 |
| insert | H-only (harmony/context) | 380 | 6.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 339 / 7076 |
| insert | A-only (local audio) | 380 | 32.6 | 0.8 | 0 / 0 / 0 / 0 / 0 | 339 / 7076 |
| insert | symbolic: heuristics + H | 380 | 6.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 339 / 7076 |
| insert | symbolic + pattern: + S | 380 | 25.0 | 0.3 | 0 / 0 / 0 / 0 / 0 | 339 / 7076 |
| insert | audio-assisted: + A | 380 | 42.5 | 0.0 | 3 / 1 / 1 / 0 / 0 | 339 / 7076 |
| octave | S-only (pattern support) | 206 | 38.4 | 1.5 | 111 / 125 / 107 / 12 / 0 | 168 / 2441 |
| octave | S x match (double-counted) | 206 | 32.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 168 / 2441 |
| octave | H-only (harmony/context) | 206 | 8.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 168 / 2441 |
| octave | A-only (local audio) | 206 | 68.4 | 49.0 | 39 / 0 / 0 / 0 / 0 | 168 / 2441 |
| octave | symbolic: heuristics + H | 206 | 9.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 168 / 2441 |
| octave | symbolic + pattern: + S | 206 | 47.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 168 / 2441 |
| octave | audio-assisted: + A | 206 | 76.6 | 63.6 | 60 / 1 / 0 / 0 / 0 | 168 / 2441 |
| merge | S-only (pattern support) | 341 | 61.8 | 0.3 | 0 / 0 / 0 / 0 / 0 | 305 / 280 |
| merge | S x match (double-counted) | 341 | 53.8 | 0.9 | 0 / 0 / 0 / 0 / 0 | 305 / 280 |
| merge | H-only (harmony/context) | 341 | 78.6 | 37.5 | 26 / 1 / 0 / 0 / 0 | 305 / 280 |
| merge | A-only (local audio) | 341 | 52.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 305 / 280 |
| merge | symbolic: heuristics + H | 341 | 79.0 | 55.4 | 30 / 2 / 0 / 0 / 0 | 305 / 280 |
| merge | symbolic + pattern: + S | 341 | 79.1 | 61.0 | 29 / 2 / 0 / 0 / 0 | 305 / 280 |
| merge | audio-assisted: + A | 341 | 75.5 | 39.9 | 0 / 0 / 0 / 0 / 0 | 305 / 280 |
| split | S-only (pattern support) | 283 | 13.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| split | S x match (double-counted) | 283 | 14.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| split | H-only (harmony/context) | 283 | 21.4 | 0.4 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| split | A-only (local audio) | 283 | 11.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| split | symbolic: heuristics + H | 283 | 21.4 | 0.4 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| split | symbolic + pattern: + S | 283 | 32.6 | 1.4 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| split | audio-assisted: + A | 283 | 33.6 | 0.7 | 0 / 0 / 0 / 0 / 0 | 210 / 3507 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6999 |
| duration | S-only (pattern support) | 572 | 29.8 | 0.0 | 329 / 536 / 256 / 14 / 0 | 442 / 1422 |
| duration | S x match (double-counted) | 572 | 29.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 442 / 1422 |
| duration | H-only (harmony/context) | 572 | 15.8 | 0.0 | 0 / 0 / 0 / 0 / 0 | 382 / 1482 |
| duration | A-only (local audio) | 572 | 29.6 | 0.3 | 0 / 0 / 0 / 0 / 0 | 441 / 1423 |
| duration | symbolic: heuristics + H | 572 | 29.9 | 0.2 | 0 / 0 / 0 / 0 / 0 | 441 / 1423 |
| duration | symbolic + pattern: + S | 572 | 32.7 | 1.0 | 0 / 0 / 0 / 0 / 0 | 442 / 1422 |
| duration | audio-assisted: + A | 572 | 32.1 | 0.0 | 0 / 1 / 0 / 0 / 0 | 442 / 1422 |

## synth held-out families
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 2378 | 59.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 2266 / 2653 |
| delete | S x match (double-counted) | 2378 | 59.3 | 0.4 | 0 / 0 / 0 / 0 / 0 | 2266 / 2653 |
| delete | H-only (harmony/context) | 2378 | 41.9 | 0.2 | 101 / 116 / 16 / 2 / 0 | 2266 / 2653 |
| delete | A-only (local audio) | 2378 | 85.6 | 65.7 | 1671 / 235 / 10 / 5 / 0 | 2266 / 2653 |
| delete | symbolic: heuristics + H | 2378 | 84.0 | 69.5 | 958 / 25 / 12 / 6 / 0 | 2266 / 2653 |
| delete | symbolic + pattern: + S | 2378 | 82.7 | 60.8 | 992 / 56 / 13 / 7 / 0 | 2266 / 2653 |
| delete | audio-assisted: + A | 2378 | 88.5 | 70.8 | 1830 / 241 / 36 / 4 / 0 | 2266 / 2653 |
| insert | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| insert | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| insert | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| insert | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| insert | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| insert | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| insert | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10986 |
| octave | S-only (pattern support) | 0 | – | – | 0 / 257 / 191 / 25 / 0 | 0 / 1245 |
| octave | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1245 |
| octave | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1245 |
| octave | A-only (local audio) | 0 | – | – | 0 / 1 / 0 / 0 / 0 | 0 / 1245 |
| octave | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1245 |
| octave | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1245 |
| octave | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1245 |
| merge | S-only (pattern support) | 1956 | 6.8 | 0.1 | 0 / 0 / 0 / 0 / 0 | 565 / 1071 |
| merge | S x match (double-counted) | 1956 | 6.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 565 / 1071 |
| merge | H-only (harmony/context) | 1956 | 11.0 | 0.0 | 25 / 79 / 1 / 3 / 0 | 565 / 1071 |
| merge | A-only (local audio) | 1956 | 16.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 565 / 1071 |
| merge | symbolic: heuristics + H | 1956 | 10.1 | 0.0 | 22 / 87 / 1 / 2 / 0 | 565 / 1071 |
| merge | symbolic + pattern: + S | 1956 | 9.9 | 0.0 | 17 / 69 / 0 / 2 / 0 | 565 / 1071 |
| merge | audio-assisted: + A | 1956 | 15.8 | 0.0 | 0 / 0 / 0 / 0 / 0 | 565 / 1071 |
| split | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| split | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| split | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| split | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| split | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| split | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| split | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3832 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 10504 |
| duration | S-only (pattern support) | 829 | 37.6 | 0.1 | 612 / 884 / 496 / 53 / 0 | 752 / 1737 |
| duration | S x match (double-counted) | 829 | 44.7 | 0.2 | 0 / 0 / 0 / 0 / 0 | 752 / 1737 |
| duration | H-only (harmony/context) | 829 | 60.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 752 / 1737 |
| duration | A-only (local audio) | 829 | 50.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 752 / 1737 |
| duration | symbolic: heuristics + H | 829 | 64.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 752 / 1737 |
| duration | symbolic + pattern: + S | 829 | 69.5 | 43.8 | 0 / 0 / 0 / 0 / 0 | 752 / 1737 |
| duration | audio-assisted: + A | 829 | 78.7 | 42.3 | 6 / 0 / 0 / 0 / 0 | 752 / 1737 |

## synth clean (variations only)
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1562 |
| delete | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1562 |
| delete | H-only (harmony/context) | 0 | – | – | 0 / 56 / 56 / 5 / 0 | 0 / 1562 |
| delete | A-only (local audio) | 0 | – | – | 0 / 4 / 4 / 0 / 0 | 0 / 1562 |
| delete | symbolic: heuristics + H | 0 | – | – | 0 / 19 / 19 / 9 / 0 | 0 / 1562 |
| delete | symbolic + pattern: + S | 0 | – | – | 0 / 19 / 19 / 9 / 0 | 0 / 1562 |
| delete | audio-assisted: + A | 0 | – | – | 0 / 10 / 10 / 0 / 0 | 0 / 1562 |
| insert | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| insert | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| insert | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| insert | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| insert | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| insert | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| insert | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6912 |
| octave | S-only (pattern support) | 0 | – | – | 0 / 119 / 119 / 23 / 0 | 0 / 595 |
| octave | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 595 |
| octave | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 595 |
| octave | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 595 |
| octave | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 595 |
| octave | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 595 |
| octave | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 595 |
| merge | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 684 |
| merge | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 684 |
| merge | H-only (harmony/context) | 0 | – | – | 0 / 1 / 1 / 0 / 0 | 0 / 684 |
| merge | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 684 |
| merge | symbolic: heuristics + H | 0 | – | – | 0 / 1 / 1 / 0 / 0 | 0 / 684 |
| merge | symbolic + pattern: + S | 0 | – | – | 0 / 1 / 1 / 0 / 0 | 0 / 684 |
| merge | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 684 |
| split | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| split | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| split | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| split | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| split | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| split | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| split | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1169 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6592 |
| duration | S-only (pattern support) | 0 | – | – | 0 / 100 / 100 / 29 / 0 | 0 / 287 |
| duration | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 287 |
| duration | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 287 |
| duration | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 287 |
| duration | symbolic: heuristics + H | 0 | – | – | 0 / 1 / 1 / 0 / 0 | 0 / 287 |
| duration | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 287 |
| duration | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 287 |

## Basic Pitch held-out pieces
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 1882 | 14.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 723 / 1730 |
| delete | S x match (double-counted) | 1882 | 15.1 | 0.1 | 0 / 0 / 0 / 0 / 0 | 723 / 1730 |
| delete | H-only (harmony/context) | 1882 | 28.8 | 9.8 | 126 / 13 / 0 / 0 / 0 | 723 / 1730 |
| delete | A-only (local audio) | 1882 | 30.8 | 15.7 | 647 / 311 / 151 / 0 / 0 | 723 / 1730 |
| delete | symbolic: heuristics + H | 1882 | 28.1 | 0.1 | 163 / 25 / 6 / 0 / 0 | 723 / 1730 |
| delete | symbolic + pattern: + S | 1882 | 28.0 | 0.1 | 176 / 35 / 8 / 0 / 0 | 723 / 1730 |
| delete | audio-assisted: + A | 1882 | 32.4 | 15.9 | 673 / 224 / 72 / 0 / 0 | 723 / 1730 |
| insert | S-only (pattern support) | 957 | 0.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 84 / 4201 |
| insert | S x match (double-counted) | 957 | 0.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 84 / 4201 |
| insert | H-only (harmony/context) | 957 | 0.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 84 / 4201 |
| insert | A-only (local audio) | 957 | 2.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 84 / 4201 |
| insert | symbolic: heuristics + H | 957 | 0.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 84 / 4201 |
| insert | symbolic + pattern: + S | 957 | 0.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 84 / 4201 |
| insert | audio-assisted: + A | 957 | 1.3 | 0.3 | 1 / 0 / 0 / 0 / 0 | 84 / 4201 |
| octave | S-only (pattern support) | 349 | 0.1 | 0.0 | 7 / 322 / 182 / 0 / 0 | 10 / 1079 |
| octave | S x match (double-counted) | 349 | 0.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 10 / 1079 |
| octave | H-only (harmony/context) | 349 | 0.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 10 / 1079 |
| octave | A-only (local audio) | 349 | 0.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 10 / 1079 |
| octave | symbolic: heuristics + H | 349 | 0.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 10 / 1079 |
| octave | symbolic + pattern: + S | 349 | 0.4 | 0.3 | 0 / 0 / 0 / 0 / 0 | 10 / 1079 |
| octave | audio-assisted: + A | 349 | 1.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 10 / 1079 |
| merge | S-only (pattern support) | 910 | 19.9 | 0.1 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| merge | S x match (double-counted) | 910 | 21.4 | 1.2 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| merge | H-only (harmony/context) | 910 | 19.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| merge | A-only (local audio) | 910 | 25.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| merge | symbolic: heuristics + H | 910 | 20.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| merge | symbolic + pattern: + S | 910 | 20.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| merge | audio-assisted: + A | 910 | 25.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 795 / 3653 |
| split | S-only (pattern support) | 256 | 1.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| split | S x match (double-counted) | 256 | 0.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| split | H-only (harmony/context) | 256 | 0.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| split | A-only (local audio) | 256 | 2.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| split | symbolic: heuristics + H | 256 | 0.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| split | symbolic + pattern: + S | 256 | 0.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| split | audio-assisted: + A | 256 | 1.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 36 / 721 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3656 |
| duration | S-only (pattern support) | 2006 | 3.1 | 0.0 | 106 / 431 / 251 / 0 / 0 | 315 / 1801 |
| duration | S x match (double-counted) | 2006 | 3.5 | 0.1 | 0 / 0 / 0 / 0 / 0 | 315 / 1801 |
| duration | H-only (harmony/context) | 2006 | 3.3 | 0.1 | 0 / 0 / 0 / 0 / 0 | 314 / 1802 |
| duration | A-only (local audio) | 2006 | 4.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 314 / 1802 |
| duration | symbolic: heuristics + H | 2006 | 3.4 | 0.1 | 0 / 0 / 0 / 0 / 0 | 315 / 1801 |
| duration | symbolic + pattern: + S | 2006 | 3.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 315 / 1801 |
| duration | audio-assisted: + A | 2006 | 5.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 314 / 1802 |

## held-out pieces, design corruption
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 241 | 12.4 | 0.8 | 0 / 0 / 0 / 0 / 0 | 150 / 1248 |
| delete | S x match (double-counted) | 241 | 13.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 150 / 1248 |
| delete | H-only (harmony/context) | 241 | 43.1 | 26.6 | 75 / 14 / 9 / 0 / 0 | 150 / 1248 |
| delete | A-only (local audio) | 241 | 50.7 | 22.4 | 142 / 122 / 90 / 0 / 0 | 150 / 1248 |
| delete | symbolic: heuristics + H | 241 | 38.3 | 24.9 | 68 / 18 / 10 / 0 / 0 | 150 / 1248 |
| delete | symbolic + pattern: + S | 241 | 38.7 | 24.5 | 75 / 24 / 14 / 0 / 0 | 150 / 1248 |
| delete | audio-assisted: + A | 241 | 48.7 | 26.6 | 127 / 227 / 179 / 0 / 0 | 150 / 1248 |
| insert | S-only (pattern support) | 229 | 2.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 57 / 1100 |
| insert | S x match (double-counted) | 229 | 5.0 | 0.4 | 0 / 0 / 0 / 0 / 0 | 57 / 1100 |
| insert | H-only (harmony/context) | 229 | 2.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 57 / 1100 |
| insert | A-only (local audio) | 229 | 4.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 57 / 1100 |
| insert | symbolic: heuristics + H | 229 | 2.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 57 / 1100 |
| insert | symbolic + pattern: + S | 229 | 4.8 | 0.0 | 0 / 0 / 0 / 0 / 0 | 57 / 1100 |
| insert | audio-assisted: + A | 229 | 12.6 | 0.4 | 1 / 1 / 1 / 0 / 0 | 57 / 1100 |
| octave | S-only (pattern support) | 152 | 5.5 | 0.0 | 29 / 66 / 60 / 0 / 0 | 33 / 287 |
| octave | S x match (double-counted) | 152 | 8.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 33 / 287 |
| octave | H-only (harmony/context) | 152 | 3.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 33 / 287 |
| octave | A-only (local audio) | 152 | 19.3 | 12.5 | 1 / 0 / 0 / 0 / 0 | 33 / 287 |
| octave | symbolic: heuristics + H | 152 | 2.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 33 / 287 |
| octave | symbolic + pattern: + S | 152 | 6.8 | 0.7 | 0 / 0 / 0 / 0 / 0 | 33 / 287 |
| octave | audio-assisted: + A | 152 | 16.3 | 7.2 | 2 / 0 / 0 / 0 / 0 | 33 / 287 |
| merge | S-only (pattern support) | 235 | 15.3 | 0.4 | 0 / 0 / 0 / 0 / 0 | 112 / 417 |
| merge | S x match (double-counted) | 235 | 13.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 112 / 417 |
| merge | H-only (harmony/context) | 235 | 19.8 | 0.9 | 10 / 10 / 2 / 0 / 0 | 112 / 417 |
| merge | A-only (local audio) | 235 | 15.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 112 / 417 |
| merge | symbolic: heuristics + H | 235 | 20.8 | 0.4 | 9 / 7 / 0 / 0 / 0 | 112 / 417 |
| merge | symbolic + pattern: + S | 235 | 20.5 | 0.9 | 2 / 1 / 0 / 0 / 0 | 112 / 417 |
| merge | audio-assisted: + A | 235 | 23.5 | 0.9 | 0 / 0 / 0 / 0 / 0 | 112 / 417 |
| split | S-only (pattern support) | 174 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| split | S x match (double-counted) | 174 | 0.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| split | H-only (harmony/context) | 174 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| split | A-only (local audio) | 174 | 0.8 | 0.6 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| split | symbolic: heuristics + H | 174 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| split | symbolic + pattern: + S | 174 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| split | audio-assisted: + A | 174 | 0.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 9 / 295 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 2313 |
| duration | S-only (pattern support) | 371 | 10.2 | 0.0 | 58 / 189 / 138 / 0 / 0 | 181 / 1766 |
| duration | S x match (double-counted) | 371 | 11.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 181 / 1766 |
| duration | H-only (harmony/context) | 371 | 3.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 173 / 1774 |
| duration | A-only (local audio) | 371 | 6.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 182 / 1765 |
| duration | symbolic: heuristics + H | 371 | 5.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 181 / 1766 |
| duration | symbolic + pattern: + S | 371 | 5.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 181 / 1766 |
| duration | audio-assisted: + A | 371 | 6.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 181 / 1766 |

## held-out pieces, held-out families
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 1377 | 49.4 | 1.2 | 0 / 0 / 0 / 0 / 0 | 1131 / 1390 |
| delete | S x match (double-counted) | 1377 | 49.9 | 0.1 | 0 / 0 / 0 / 0 / 0 | 1131 / 1390 |
| delete | H-only (harmony/context) | 1377 | 48.6 | 0.7 | 47 / 25 / 4 / 0 / 0 | 1131 / 1390 |
| delete | A-only (local audio) | 1377 | 74.3 | 61.7 | 891 / 191 / 101 / 0 / 0 | 1131 / 1390 |
| delete | symbolic: heuristics + H | 1377 | 57.8 | 20.4 | 258 / 21 / 5 / 0 / 0 | 1131 / 1390 |
| delete | symbolic + pattern: + S | 1377 | 56.6 | 11.4 | 303 / 63 / 10 / 0 / 0 | 1131 / 1390 |
| delete | audio-assisted: + A | 1377 | 71.2 | 47.2 | 916 / 355 / 192 / 0 / 0 | 1131 / 1390 |
| insert | S-only (pattern support) | 198 | 1.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| insert | S x match (double-counted) | 198 | 2.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| insert | H-only (harmony/context) | 198 | 1.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| insert | A-only (local audio) | 198 | 5.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| insert | symbolic: heuristics + H | 198 | 2.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| insert | symbolic + pattern: + S | 198 | 2.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| insert | audio-assisted: + A | 198 | 12.7 | 1.5 | 0 / 0 / 0 / 0 / 0 | 45 / 1237 |
| octave | S-only (pattern support) | 0 | – | – | 0 / 52 / 38 / 0 / 0 | 0 / 224 |
| octave | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 224 |
| octave | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 224 |
| octave | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 224 |
| octave | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 224 |
| octave | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 224 |
| octave | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 224 |
| merge | S-only (pattern support) | 1095 | 6.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 296 / 492 |
| merge | S x match (double-counted) | 1095 | 7.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 296 / 492 |
| merge | H-only (harmony/context) | 1095 | 9.5 | 0.0 | 13 / 60 / 5 / 0 / 0 | 296 / 492 |
| merge | A-only (local audio) | 1095 | 14.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 296 / 492 |
| merge | symbolic: heuristics + H | 1095 | 8.7 | 0.0 | 7 / 50 / 2 / 0 / 0 | 296 / 492 |
| merge | symbolic + pattern: + S | 1095 | 9.0 | 0.0 | 7 / 30 / 2 / 0 / 0 | 296 / 492 |
| merge | audio-assisted: + A | 1095 | 11.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 296 / 492 |
| split | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| split | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| split | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| split | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| split | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| split | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| split | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 202 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 3850 |
| duration | S-only (pattern support) | 441 | 3.3 | 0.0 | 35 / 153 / 104 / 0 / 0 | 56 / 2483 |
| duration | S x match (double-counted) | 441 | 2.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 56 / 2483 |
| duration | H-only (harmony/context) | 441 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 55 / 2484 |
| duration | A-only (local audio) | 441 | 4.6 | 0.2 | 0 / 0 / 0 / 0 / 0 | 56 / 2483 |
| duration | symbolic: heuristics + H | 441 | 2.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 56 / 2483 |
| duration | symbolic + pattern: + S | 441 | 1.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 56 / 2483 |
| duration | audio-assisted: + A | 441 | 2.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 56 / 2483 |

## Single confirmed occurrence vs consensus, same figures (pattern support alone)
| subset | set | hyps | correct | precision | false corrections | on variations |
| --- | --- | --: | --: | --: | --: | --: |
| synth design | confirmed | 5913 | 3788 | 64.1 | 1737 | 257 |
| synth design | consensus-paired | 2250 | 640 | 28.4 | 1383 | 42 |
| synth held-out families | confirmed | 8353 | 4454 | 53.3 | 2195 | 393 |
| synth held-out families | consensus-paired | 3650 | 851 | 23.3 | 2230 | 94 |
| synth clean (variations only) | confirmed | 1938 | 0 | 0.0 | 1938 | 377 |
| synth clean (variations only) | consensus-paired | 768 | 0 | 0.0 | 768 | 84 |
| Basic Pitch held-out pieces | confirmed | 707 | 372 | 52.6 | 249 | 0 |
| Basic Pitch held-out pieces | consensus-paired | 1045 | 95 | 9.1 | 745 | 0 |
| held-out pieces, design corruption | confirmed | 428 | 178 | 41.6 | 215 | 0 |
| held-out pieces, design corruption | consensus-paired | 420 | 74 | 17.6 | 313 | 0 |
| held-out pieces, held-out families | confirmed | 588 | 160 | 27.2 | 295 | 0 |
| held-out pieces, held-out families | consensus-paired | 386 | 59 | 15.3 | 273 | 0 |
