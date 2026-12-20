# V4 repair hypotheses, dev

R@P90 = recall at the best threshold whose precision is at least 90%; FC = false corrections (a
correct note would be changed, or a note inserted where none is missing); var = false corrections
on deliberate variations; expr = false retimes of expressive timing. All-hyp columns accept everything.

## synth design
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 377 | 40.4 | 0.3 | 0 / 0 / 0 / 0 / 0 | 316 / 1548 |
| delete | S x match (double-counted) | 377 | 39.3 | 2.4 | 0 / 0 / 0 / 0 / 0 | 316 / 1548 |
| delete | H-only (harmony/context) | 377 | 55.5 | 36.3 | 168 / 45 / 39 / 2 / 0 | 316 / 1548 |
| delete | A-only (local audio) | 377 | 67.4 | 0.3 | 265 / 60 / 7 / 5 / 0 | 316 / 1548 |
| delete | symbolic: heuristics + H | 377 | 54.9 | 31.8 | 145 / 54 / 42 / 2 / 0 | 316 / 1548 |
| delete | symbolic + pattern: + S | 377 | 54.5 | 31.8 | 143 / 57 / 46 / 2 / 0 | 316 / 1548 |
| delete | audio-assisted: + A | 377 | 72.8 | 48.0 | 272 / 50 / 13 / 3 / 0 | 316 / 1548 |
| insert | S-only (pattern support) | 389 | 25.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 336 / 7576 |
| insert | S x match (double-counted) | 389 | 23.4 | 0.5 | 0 / 0 / 0 / 0 / 0 | 336 / 7576 |
| insert | H-only (harmony/context) | 389 | 5.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 336 / 7576 |
| insert | A-only (local audio) | 389 | 27.5 | 0.3 | 1 / 0 / 0 / 0 / 0 | 336 / 7576 |
| insert | symbolic: heuristics + H | 389 | 5.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 336 / 7576 |
| insert | symbolic + pattern: + S | 389 | 22.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 336 / 7576 |
| insert | audio-assisted: + A | 389 | 41.3 | 0.8 | 3 / 0 / 0 / 0 / 0 | 336 / 7576 |
| octave | S-only (pattern support) | 213 | 35.5 | 0.0 | 110 / 132 / 100 / 20 / 0 | 184 / 2691 |
| octave | S x match (double-counted) | 213 | 34.1 | 0.5 | 0 / 0 / 0 / 0 / 0 | 184 / 2691 |
| octave | H-only (harmony/context) | 213 | 8.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 184 / 2691 |
| octave | A-only (local audio) | 213 | 69.9 | 40.4 | 40 / 2 / 0 / 0 / 0 | 184 / 2691 |
| octave | symbolic: heuristics + H | 213 | 8.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 184 / 2691 |
| octave | symbolic + pattern: + S | 213 | 44.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 184 / 2691 |
| octave | audio-assisted: + A | 213 | 78.0 | 60.6 | 66 / 2 / 0 / 0 / 0 | 184 / 2691 |
| merge | S-only (pattern support) | 326 | 57.1 | 1.2 | 0 / 0 / 0 / 0 / 0 | 295 / 280 |
| merge | S x match (double-counted) | 326 | 51.6 | 0.9 | 0 / 0 / 0 / 0 / 0 | 295 / 280 |
| merge | H-only (harmony/context) | 326 | 79.8 | 54.0 | 26 / 1 / 0 / 0 / 0 | 295 / 280 |
| merge | A-only (local audio) | 326 | 52.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 295 / 280 |
| merge | symbolic: heuristics + H | 326 | 80.3 | 52.8 | 29 / 0 / 0 / 0 / 0 | 295 / 280 |
| merge | symbolic + pattern: + S | 326 | 80.7 | 52.5 | 36 / 0 / 0 / 0 / 0 | 295 / 280 |
| merge | audio-assisted: + A | 326 | 75.2 | 46.9 | 0 / 0 / 0 / 0 / 0 | 295 / 280 |
| split | S-only (pattern support) | 278 | 17.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| split | S x match (double-counted) | 278 | 19.0 | 1.1 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| split | H-only (harmony/context) | 278 | 23.9 | 0.4 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| split | A-only (local audio) | 278 | 12.2 | 0.0 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| split | symbolic: heuristics + H | 278 | 23.9 | 0.4 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| split | symbolic + pattern: + S | 278 | 36.2 | 0.4 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| split | audio-assisted: + A | 278 | 38.6 | 0.7 | 0 / 0 / 0 / 0 / 0 | 230 / 3652 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7088 |
| duration | S-only (pattern support) | 568 | 28.6 | 0.0 | 325 / 549 / 263 / 11 / 0 | 444 / 1448 |
| duration | S x match (double-counted) | 568 | 27.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 444 / 1448 |
| duration | H-only (harmony/context) | 568 | 17.2 | 0.2 | 0 / 0 / 0 / 0 / 0 | 390 / 1502 |
| duration | A-only (local audio) | 568 | 26.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 444 / 1448 |
| duration | symbolic: heuristics + H | 568 | 30.7 | 0.2 | 1 / 0 / 0 / 0 / 0 | 444 / 1448 |
| duration | symbolic + pattern: + S | 568 | 32.8 | 0.2 | 0 / 0 / 0 / 0 / 0 | 442 / 1450 |
| duration | audio-assisted: + A | 568 | 32.2 | 0.7 | 4 / 0 / 0 / 0 / 0 | 443 / 1449 |

## synth clean (variations only)
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1553 |
| delete | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1553 |
| delete | H-only (harmony/context) | 0 | – | – | 0 / 48 / 48 / 2 / 0 | 0 / 1553 |
| delete | A-only (local audio) | 0 | – | – | 0 / 5 / 5 / 0 / 0 | 0 / 1553 |
| delete | symbolic: heuristics + H | 0 | – | – | 0 / 13 / 13 / 2 / 0 | 0 / 1553 |
| delete | symbolic + pattern: + S | 0 | – | – | 0 / 16 / 16 / 2 / 0 | 0 / 1553 |
| delete | audio-assisted: + A | 0 | – | – | 0 / 9 / 9 / 0 / 0 | 0 / 1553 |
| insert | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| insert | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| insert | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| insert | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| insert | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| insert | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| insert | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 7138 |
| octave | S-only (pattern support) | 0 | – | – | 0 / 145 / 145 / 21 / 0 | 0 / 697 |
| octave | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 697 |
| octave | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 697 |
| octave | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 697 |
| octave | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 697 |
| octave | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 697 |
| octave | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 697 |
| merge | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| merge | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| merge | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| merge | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| merge | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| merge | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| merge | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 706 |
| split | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| split | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| split | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| split | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| split | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| split | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| split | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 1320 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 6648 |
| duration | S-only (pattern support) | 0 | – | – | 0 / 87 / 87 / 14 / 0 | 0 / 292 |
| duration | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 292 |
| duration | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 292 |
| duration | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 292 |
| duration | symbolic: heuristics + H | 0 | – | – | 0 / 3 / 3 / 0 / 0 | 0 / 292 |
| duration | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 292 |
| duration | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 292 |

## Basic Pitch (V2+V3 dev)
| kind | variant | errors | AP | R@P90 | at dev threshold: TP / FP / FC / var / expr | all: TP / FP |
| --- | --- | --: | --: | --: | --- | --- |
| delete | S-only (pattern support) | 5432 | 24.4 | 0.0 | 2 / 0 / 0 / 0 / 0 | 2321 / 3000 |
| delete | S x match (double-counted) | 5432 | 24.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 2321 / 3000 |
| delete | H-only (harmony/context) | 5432 | 37.5 | 21.1 | 269 / 5 / 1 / 0 / 0 | 2321 / 3000 |
| delete | A-only (local audio) | 5432 | 41.1 | 40.0 | 2137 / 204 / 63 / 0 / 0 | 2321 / 3000 |
| delete | symbolic: heuristics + H | 5432 | 37.7 | 21.4 | 350 / 7 / 1 / 0 / 0 | 2321 / 3000 |
| delete | symbolic + pattern: + S | 5432 | 37.6 | 21.3 | 391 / 8 / 1 / 0 / 0 | 2321 / 3000 |
| delete | audio-assisted: + A | 5432 | 41.7 | 41.3 | 2218 / 222 / 83 / 0 / 0 | 2321 / 3000 |
| insert | S-only (pattern support) | 711 | 0.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| insert | S x match (double-counted) | 711 | 0.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| insert | H-only (harmony/context) | 711 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| insert | A-only (local audio) | 711 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| insert | symbolic: heuristics + H | 711 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| insert | symbolic + pattern: + S | 711 | 0.4 | 0.0 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| insert | audio-assisted: + A | 711 | 6.5 | 0.6 | 0 / 0 / 0 / 0 / 0 | 126 / 15703 |
| octave | S-only (pattern support) | 143 | 0.0 | 0.0 | 1 / 456 / 327 / 0 / 0 | 5 / 3181 |
| octave | S x match (double-counted) | 143 | 0.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 5 / 3181 |
| octave | H-only (harmony/context) | 143 | 0.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 5 / 3181 |
| octave | A-only (local audio) | 143 | 0.1 | 0.0 | 0 / 2 / 0 / 0 / 0 | 5 / 3181 |
| octave | symbolic: heuristics + H | 143 | 0.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 5 / 3181 |
| octave | symbolic + pattern: + S | 143 | 0.0 | 0.0 | 0 / 0 / 0 / 0 / 0 | 5 / 3181 |
| octave | audio-assisted: + A | 143 | 0.2 | 0.0 | 0 / 5 / 0 / 0 / 0 | 5 / 3181 |
| merge | S-only (pattern support) | 1480 | 26.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 1453 / 4961 |
| merge | S x match (double-counted) | 1480 | 24.9 | 0.1 | 1 / 0 / 0 / 0 / 0 | 1453 / 4961 |
| merge | H-only (harmony/context) | 1480 | 35.2 | 0.0 | 0 / 2 / 0 / 0 / 0 | 1453 / 4961 |
| merge | A-only (local audio) | 1480 | 35.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 1453 / 4961 |
| merge | symbolic: heuristics + H | 1480 | 36.3 | 0.0 | 1 / 3 / 0 / 0 / 0 | 1453 / 4961 |
| merge | symbolic + pattern: + S | 1480 | 36.7 | 0.1 | 3 / 4 / 0 / 0 / 0 | 1453 / 4961 |
| merge | audio-assisted: + A | 1480 | 39.6 | 0.0 | 0 / 0 / 0 / 0 / 0 | 1453 / 4961 |
| split | S-only (pattern support) | 154 | 0.8 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| split | S x match (double-counted) | 154 | 0.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| split | H-only (harmony/context) | 154 | 0.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| split | A-only (local audio) | 154 | 0.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| split | symbolic: heuristics + H | 154 | 0.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| split | symbolic + pattern: + S | 154 | 0.7 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| split | audio-assisted: + A | 154 | 1.3 | 0.0 | 0 / 0 / 0 / 0 / 0 | 34 / 2461 |
| retime | S-only (pattern support) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| retime | S x match (double-counted) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| retime | H-only (harmony/context) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| retime | A-only (local audio) | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| retime | symbolic: heuristics + H | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| retime | symbolic + pattern: + S | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| retime | audio-assisted: + A | 0 | – | – | 0 / 0 / 0 / 0 / 0 | 0 / 4536 |
| duration | S-only (pattern support) | 1889 | 4.9 | 0.0 | 287 / 1950 / 1154 / 0 / 0 | 689 / 6178 |
| duration | S x match (double-counted) | 1889 | 5.2 | 0.1 | 1 / 0 / 0 / 0 / 0 | 689 / 6178 |
| duration | H-only (harmony/context) | 1889 | 6.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 698 / 6169 |
| duration | A-only (local audio) | 1889 | 7.1 | 0.0 | 0 / 0 / 0 / 0 / 0 | 689 / 6178 |
| duration | symbolic: heuristics + H | 1889 | 5.5 | 0.0 | 0 / 0 / 0 / 0 / 0 | 689 / 6178 |
| duration | symbolic + pattern: + S | 1889 | 5.9 | 0.0 | 0 / 0 / 0 / 0 / 0 | 689 / 6178 |
| duration | audio-assisted: + A | 1889 | 6.8 | 0.0 | 0 / 0 / 0 / 0 / 0 | 689 / 6178 |

## Single confirmed occurrence vs consensus, same figures (pattern support alone)
| subset | set | hyps | correct | precision | false corrections | on variations |
| --- | --- | --: | --: | --: | --: | --: |
| synth design | confirmed | 6544 | 4013 | 61.3 | 2106 | 259 |
| synth design | consensus-paired | 2229 | 599 | 26.9 | 1398 | 57 |
| synth clean (variations only) | confirmed | 2454 | 0 | 0.0 | 2454 | 333 |
| synth clean (variations only) | consensus-paired | 1107 | 0 | 0.0 | 1107 | 68 |
| Basic Pitch (V2+V3 dev) | confirmed | 1127 | 331 | 29.4 | 650 | 0 |
| Basic Pitch (V2+V3 dev) | consensus-paired | 1028 | 77 | 7.5 | 801 | 0 |
