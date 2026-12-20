# Experiment 2: independent evidence and confirmation bias

## 1. Pattern repair with and without the guards

The variant guard refuses an insert when a note one or two semitones away already fills the slot;
the delete guard refuses a delete unless the extra note also looks like an overtone, a duplicate
or a very short fragment. Pattern support alone, every hypothesis accepted.

| material | condition | run | kind | hyps | correct | precision | false corrections | on variations |
| --- | --- | --- | --- | --: | --: | --: | --: | --: |
| bp | basicpitch | consensus | delete | 352 | 128 | 36.4 | 140 | 0 |
| bp | basicpitch | consensus | insert | 4244 | 84 | 2.0 | 4160 | 0 |
| bp | basicpitch | consensus-noguard | delete | 3838 | 505 | 13.2 | 2262 | 0 |
| bp | basicpitch | consensus-noguard | insert | 5614 | 86 | 1.5 | 5528 | 0 |
| real+ | design | consensus | delete | 133 | 34 | 25.6 | 79 | 0 |
| real+ | design | consensus | insert | 1135 | 54 | 4.8 | 1081 | 0 |
| real+ | design | consensus-noguard | delete | 1578 | 81 | 5.1 | 1196 | 0 |
| real+ | design | consensus-noguard | insert | 1376 | 55 | 4.0 | 1321 | 0 |
| real+ | heldout | consensus | delete | 570 | 358 | 62.8 | 59 | 0 |
| real+ | heldout | consensus | insert | 1195 | 45 | 3.8 | 1150 | 0 |
| real+ | heldout | consensus-noguard | delete | 2348 | 603 | 25.7 | 1136 | 0 |
| real+ | heldout | consensus-noguard | insert | 1569 | 45 | 2.9 | 1524 | 0 |
| synth | clean | consensus | delete | 165 | 0 | 0.0 | 165 | 6 |
| synth | clean | consensus | insert | 6884 | 0 | 0.0 | 6884 | 39 |
| synth | clean | consensus-noguard | delete | 4089 | 0 | 0.0 | 4089 | 91 |
| synth | clean | consensus-noguard | insert | 11815 | 0 | 0.0 | 11815 | 39 |
| synth | design | consensus | delete | 520 | 184 | 35.4 | 243 | 7 |
| synth | design | consensus | insert | 7411 | 339 | 4.6 | 7072 | 44 |
| synth | design | consensus-noguard | delete | 5322 | 311 | 5.8 | 3978 | 86 |
| synth | design | consensus-noguard | insert | 10643 | 340 | 3.2 | 10303 | 44 |
| synth | heldout | consensus | delete | 3054 | 1672 | 54.7 | 433 | 26 |
| synth | heldout | consensus | insert | 10798 | 0 | 0.0 | 10798 | 38 |
| synth | heldout | consensus-noguard | delete | 7813 | 2055 | 26.3 | 3696 | 130 |
| synth | heldout | consensus-noguard | insert | 15895 | 0 | 0.0 | 15895 | 38 |

## 2. Does a stronger match mean the difference is an error?

Guarded consensus hypotheses, binned by how strongly the two windows matched (match score) and by
whether the match beat the per-piece chance check (related = 1: no hits on shuffled copies).

| material | related | match bin | hyps | correct | precision |
| --- | --- | --- | --: | --: | --: |
| bp | 1.0 | <0.6 | 3688 | 153 | 4.1 |
| bp | 1.0 | 0.6-0.8 | 3590 | 306 | 8.5 |
| bp | 1.0 | 0.8-0.9 | 621 | 106 | 17.1 |
| bp | 1.0 | >=0.9 | 174 | 51 | 29.3 |
| real+ | 1.0 | <0.6 | 2023 | 175 | 8.7 |
| real+ | 1.0 | 0.6-0.8 | 2933 | 456 | 15.5 |
| real+ | 1.0 | 0.8-0.9 | 329 | 72 | 21.9 |
| real+ | 1.0 | >=0.9 | 113 | 38 | 33.6 |
| synth | 1.0 | <0.6 | 15189 | 949 | 6.2 |
| synth | 1.0 | 0.6-0.8 | 22626 | 2466 | 10.9 |
| synth | 1.0 | 0.8-0.9 | 2026 | 560 | 27.6 |
| synth | 1.0 | >=0.9 | 579 | 226 | 39.0 |

## 3. One musician-confirmed occurrence vs consensus on the same figures, per kind

| material | condition | set | kind | hyps | correct | precision | on variations | on expressive timing |
| --- | --- | --- | --- | --: | --: | --: | --: | --: |
| bp | basicpitch | confirmed | delete | 13 | 9 | 69.2 | 0 | 0 |
| bp | basicpitch | confirmed | duration | 387 | 237 | 61.2 | 0 | 0 |
| bp | basicpitch | confirmed | insert | 120 | 24 | 20.0 | 0 | 0 |
| bp | basicpitch | confirmed | merge | 67 | 28 | 41.8 | 0 | 0 |
| bp | basicpitch | confirmed | octave | 57 | 7 | 12.3 | 0 | 0 |
| bp | basicpitch | confirmed | retime | 4 | 0 | 0.0 | 0 | 0 |
| bp | basicpitch | confirmed | split | 59 | 30 | 50.8 | 0 | 0 |
| bp | basicpitch | consensus-paired | delete | 63 | 29 | 46.0 | 0 | 0 |
| bp | basicpitch | consensus-paired | duration | 127 | 15 | 11.8 | 0 | 0 |
| bp | basicpitch | consensus-paired | insert | 515 | 15 | 2.9 | 0 | 0 |
| bp | basicpitch | consensus-paired | merge | 82 | 22 | 26.8 | 0 | 0 |
| bp | basicpitch | consensus-paired | octave | 139 | 1 | 0.7 | 0 | 0 |
| bp | basicpitch | consensus-paired | retime | 5 | 0 | 0.0 | 0 | 0 |
| bp | basicpitch | consensus-paired | split | 114 | 6 | 5.3 | 0 | 0 |
| real+ | design | confirmed | delete | 24 | 8 | 33.3 | 0 | 0 |
| real+ | design | confirmed | duration | 146 | 62 | 42.5 | 0 | 0 |
| real+ | design | confirmed | insert | 83 | 22 | 26.5 | 0 | 0 |
| real+ | design | confirmed | merge | 81 | 40 | 49.4 | 0 | 0 |
| real+ | design | confirmed | octave | 59 | 16 | 27.1 | 0 | 0 |
| real+ | design | confirmed | retime | 3 | 0 | 0.0 | 0 | 0 |
| real+ | design | confirmed | split | 32 | 9 | 28.1 | 0 | 0 |
| real+ | design | consensus-paired | delete | 26 | 9 | 34.6 | 0 | 0 |
| real+ | design | consensus-paired | duration | 54 | 15 | 27.8 | 0 | 0 |
| real+ | design | consensus-paired | insert | 182 | 20 | 11.0 | 0 | 0 |
| real+ | design | consensus-paired | merge | 55 | 18 | 32.7 | 0 | 0 |
| real+ | design | consensus-paired | octave | 48 | 4 | 8.3 | 0 | 0 |
| real+ | design | consensus-paired | retime | 6 | 0 | 0.0 | 0 | 0 |
| real+ | design | consensus-paired | split | 49 | 0 | 0.0 | 0 | 0 |
| real+ | heldout | confirmed | delete | 190 | 124 | 65.3 | 0 | 0 |
| real+ | heldout | confirmed | duration | 124 | 27 | 21.8 | 0 | 0 |
| real+ | heldout | confirmed | insert | 125 | 8 | 6.4 | 0 | 0 |
| real+ | heldout | confirmed | merge | 83 | 1 | 1.2 | 0 | 0 |
| real+ | heldout | confirmed | octave | 37 | 0 | 0.0 | 0 | 0 |
| real+ | heldout | confirmed | retime | 4 | 0 | 0.0 | 0 | 0 |
| real+ | heldout | confirmed | split | 25 | 0 | 0.0 | 0 | 0 |
| real+ | heldout | consensus-paired | delete | 61 | 36 | 59.0 | 0 | 0 |
| real+ | heldout | consensus-paired | duration | 41 | 10 | 24.4 | 0 | 0 |
| real+ | heldout | consensus-paired | insert | 171 | 10 | 5.8 | 0 | 0 |
| real+ | heldout | consensus-paired | merge | 39 | 1 | 2.6 | 0 | 0 |
| real+ | heldout | consensus-paired | octave | 33 | 0 | 0.0 | 0 | 0 |
| real+ | heldout | consensus-paired | retime | 2 | 0 | 0.0 | 0 | 0 |
| real+ | heldout | consensus-paired | split | 39 | 0 | 0.0 | 0 | 0 |
| synth | clean | confirmed | delete | 54 | 0 | 0.0 | 12 | 0 |
| synth | clean | confirmed | duration | 535 | 0 | 0.0 | 104 | 0 |
| synth | clean | confirmed | insert | 603 | 0 | 0.0 | 31 | 0 |
| synth | clean | confirmed | merge | 190 | 0 | 0.0 | 62 | 0 |
| synth | clean | confirmed | octave | 170 | 0 | 0.0 | 68 | 0 |
| synth | clean | confirmed | retime | 52 | 0 | 0.0 | 1 | 13 |
| synth | clean | confirmed | split | 334 | 0 | 0.0 | 99 | 0 |
| synth | clean | consensus-paired | delete | 38 | 0 | 0.0 | 4 | 0 |
| synth | clean | consensus-paired | duration | 87 | 0 | 0.0 | 9 | 0 |
| synth | clean | consensus-paired | insert | 323 | 0 | 0.0 | 9 | 0 |
| synth | clean | consensus-paired | merge | 105 | 0 | 0.0 | 25 | 0 |
| synth | clean | consensus-paired | octave | 61 | 0 | 0.0 | 9 | 0 |
| synth | clean | consensus-paired | retime | 32 | 0 | 0.0 | 1 | 9 |
| synth | clean | consensus-paired | split | 122 | 0 | 0.0 | 27 | 0 |
| synth | design | confirmed | delete | 403 | 280 | 69.5 | 13 | 0 |
| synth | design | confirmed | duration | 1876 | 1055 | 56.2 | 58 | 0 |
| synth | design | confirmed | insert | 1406 | 623 | 44.3 | 28 | 0 |
| synth | design | confirmed | merge | 745 | 555 | 74.5 | 24 | 0 |
| synth | design | confirmed | octave | 566 | 316 | 55.8 | 46 | 0 |
| synth | design | confirmed | retime | 205 | 0 | 0.0 | 1 | 40 |
| synth | design | confirmed | split | 712 | 432 | 60.7 | 77 | 0 |
| synth | design | consensus-paired | delete | 221 | 106 | 48.0 | 6 | 0 |
| synth | design | consensus-paired | duration | 186 | 63 | 33.9 | 5 | 0 |
| synth | design | consensus-paired | insert | 748 | 138 | 18.4 | 5 | 0 |
| synth | design | consensus-paired | merge | 284 | 182 | 64.1 | 7 | 0 |
| synth | design | consensus-paired | octave | 256 | 35 | 13.7 | 6 | 0 |
| synth | design | consensus-paired | retime | 169 | 0 | 0.0 | 0 | 25 |
| synth | design | consensus-paired | split | 386 | 61 | 15.8 | 11 | 0 |
| synth | heldout | confirmed | delete | 3644 | 2636 | 72.3 | 47 | 0 |
| synth | heldout | confirmed | duration | 2494 | 1686 | 67.6 | 101 | 0 |
| synth | heldout | confirmed | insert | 836 | 1 | 0.1 | 35 | 0 |
| synth | heldout | confirmed | merge | 631 | 39 | 6.2 | 61 | 0 |
| synth | heldout | confirmed | octave | 217 | 0 | 0.0 | 65 | 0 |
| synth | heldout | confirmed | retime | 223 | 0 | 0.0 | 4 | 44 |
| synth | heldout | confirmed | split | 308 | 0 | 0.0 | 65 | 0 |
| synth | heldout | consensus-paired | delete | 917 | 542 | 59.1 | 8 | 0 |
| synth | heldout | consensus-paired | duration | 452 | 260 | 57.5 | 15 | 0 |
| synth | heldout | consensus-paired | insert | 1136 | 0 | 0.0 | 12 | 0 |
| synth | heldout | consensus-paired | merge | 223 | 28 | 12.6 | 11 | 0 |
| synth | heldout | consensus-paired | octave | 195 | 0 | 0.0 | 10 | 0 |
| synth | heldout | consensus-paired | retime | 180 | 0 | 0.0 | 3 | 30 |
| synth | heldout | consensus-paired | split | 547 | 0 | 0.0 | 33 | 0 |

## 4. Confident matches that propose a wrong repair

Consensus: hypotheses whose windows passed the chance check (related = 1) with match >= 0.9.
Confirmed: every hypothesis toward a confirmed occurrence (all passed the chance check).
'wrong' counts all incorrect proposals; the last two columns count those that would undo a
deliberate variation or expressive timing.

| material | set | kind | confident hyps | wrong | on variations | on expressive timing |
| --- | --- | --- | --: | --: | --: | --: |
| bp | confirmed | delete | 13 | 4 | 0 | 0 |
| bp | confirmed | duration | 387 | 150 | 0 | 0 |
| bp | confirmed | insert | 120 | 96 | 0 | 0 |
| bp | confirmed | merge | 67 | 39 | 0 | 0 |
| bp | confirmed | octave | 57 | 50 | 0 | 0 |
| bp | confirmed | retime | 4 | 4 | 0 | 0 |
| bp | confirmed | split | 59 | 29 | 0 | 0 |
| bp | consensus | delete | 23 | 12 | 0 | 0 |
| bp | consensus | duration | 53 | 40 | 0 | 0 |
| bp | consensus | insert | 12 | 10 | 0 | 0 |
| bp | consensus | merge | 46 | 22 | 0 | 0 |
| bp | consensus | octave | 18 | 18 | 0 | 0 |
| bp | consensus | retime | 2 | 2 | 0 | 0 |
| bp | consensus | split | 20 | 19 | 0 | 0 |
| real+ | confirmed | delete | 214 | 82 | 0 | 0 |
| real+ | confirmed | duration | 270 | 181 | 0 | 0 |
| real+ | confirmed | insert | 208 | 178 | 0 | 0 |
| real+ | confirmed | merge | 164 | 123 | 0 | 0 |
| real+ | confirmed | octave | 96 | 80 | 0 | 0 |
| real+ | confirmed | retime | 7 | 7 | 0 | 0 |
| real+ | confirmed | split | 57 | 48 | 0 | 0 |
| real+ | consensus | delete | 36 | 16 | 0 | 0 |
| real+ | consensus | duration | 33 | 22 | 0 | 0 |
| real+ | consensus | insert | 2 | 1 | 0 | 0 |
| real+ | consensus | merge | 40 | 34 | 0 | 0 |
| real+ | consensus | octave | 1 | 1 | 0 | 0 |
| real+ | consensus | split | 1 | 1 | 0 | 0 |
| synth | confirmed | delete | 4101 | 1185 | 72 | 0 |
| synth | confirmed | duration | 4905 | 2164 | 263 | 0 |
| synth | confirmed | insert | 2845 | 2221 | 94 | 0 |
| synth | confirmed | merge | 1566 | 972 | 147 | 0 |
| synth | confirmed | octave | 953 | 637 | 179 | 0 |
| synth | confirmed | retime | 480 | 480 | 6 | 97 |
| synth | confirmed | split | 1354 | 922 | 241 | 0 |
| synth | consensus | delete | 210 | 68 | 2 | 0 |
| synth | consensus | duration | 138 | 82 | 6 | 0 |
| synth | consensus | insert | 52 | 52 | 0 | 0 |
| synth | consensus | merge | 173 | 146 | 13 | 0 |
| synth | consensus | octave | 7 | 7 | 1 | 0 |
| synth | consensus | retime | 320 | 320 | 1 | 41 |
| synth | consensus | split | 5 | 4 | 3 | 0 |
