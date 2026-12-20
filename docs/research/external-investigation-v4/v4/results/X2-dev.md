# Experiment 2: independent evidence and confirmation bias

## 1. Pattern repair with and without the guards

The variant guard refuses an insert when a note one or two semitones away already fills the slot;
the delete guard refuses a delete unless the extra note also looks like an overtone, a duplicate
or a very short fragment. Pattern support alone, every hypothesis accepted.

| material | condition | run | kind | hyps | correct | precision | false corrections | on variations |
| --- | --- | --- | --- | --: | --: | --: | --: | --: |
| bp | basicpitch | consensus | delete | 652 | 341 | 52.3 | 249 | 0 |
| bp | basicpitch | consensus | insert | 15547 | 125 | 0.8 | 15422 | 0 |
| bp | basicpitch | consensus-noguard | delete | 7753 | 1617 | 20.9 | 5135 | 0 |
| bp | basicpitch | consensus-noguard | insert | 18914 | 135 | 0.7 | 18779 | 0 |
| synth | clean | consensus | delete | 158 | 0 | 0.0 | 158 | 7 |
| synth | clean | consensus | insert | 7113 | 0 | 0.0 | 7113 | 53 |
| synth | clean | consensus-noguard | delete | 4240 | 0 | 0.0 | 4240 | 94 |
| synth | clean | consensus-noguard | insert | 12025 | 0 | 0.0 | 12025 | 53 |
| synth | design | consensus | delete | 500 | 193 | 38.6 | 240 | 8 |
| synth | design | consensus | insert | 7902 | 336 | 4.3 | 7566 | 58 |
| synth | design | consensus-noguard | delete | 5486 | 316 | 5.8 | 4164 | 89 |
| synth | design | consensus-noguard | insert | 10819 | 336 | 3.1 | 10483 | 58 |

## 2. Does a stronger match mean the difference is an error?

Guarded consensus hypotheses, binned by how strongly the two windows matched (match score) and by
whether the match beat the per-piece chance check (related = 1: no hits on shuffled copies).

| material | related | match bin | hyps | correct | precision |
| --- | --- | --- | --: | --: | --: |
| bp | 1.0 | <0.6 | 10967 | 182 | 1.7 |
| bp | 1.0 | 0.6-0.8 | 12118 | 648 | 5.3 |
| bp | 1.0 | 0.8-0.9 | 2073 | 207 | 10.0 |
| bp | 1.0 | >=0.9 | 1097 | 172 | 15.7 |
| synth | 1.0 | <0.6 | 6041 | 433 | 7.2 |
| synth | 1.0 | 0.6-0.8 | 11000 | 1024 | 9.3 |
| synth | 1.0 | 0.8-0.9 | 831 | 140 | 16.8 |
| synth | 1.0 | >=0.9 | 158 | 40 | 25.3 |

## 3. One musician-confirmed occurrence vs consensus on the same figures, per kind

| material | condition | set | kind | hyps | correct | precision | on variations | on expressive timing |
| --- | --- | --- | --- | --: | --: | --: | --: | --: |
| bp | basicpitch | confirmed | delete | 30 | 5 | 16.7 | 0 | 0 |
| bp | basicpitch | confirmed | duration | 532 | 204 | 38.3 | 0 | 0 |
| bp | basicpitch | confirmed | insert | 281 | 40 | 14.2 | 0 | 0 |
| bp | basicpitch | confirmed | merge | 92 | 44 | 47.8 | 0 | 0 |
| bp | basicpitch | confirmed | octave | 139 | 0 | 0.0 | 0 | 0 |
| bp | basicpitch | confirmed | retime | 8 | 0 | 0.0 | 0 | 0 |
| bp | basicpitch | confirmed | split | 45 | 8 | 17.8 | 0 | 0 |
| bp | basicpitch | consensus-paired | delete | 72 | 32 | 44.4 | 0 | 0 |
| bp | basicpitch | consensus-paired | duration | 157 | 9 | 5.7 | 0 | 0 |
| bp | basicpitch | consensus-paired | insert | 465 | 8 | 1.7 | 0 | 0 |
| bp | basicpitch | consensus-paired | merge | 88 | 20 | 22.7 | 0 | 0 |
| bp | basicpitch | consensus-paired | octave | 155 | 0 | 0.0 | 0 | 0 |
| bp | basicpitch | consensus-paired | retime | 11 | 0 | 0.0 | 0 | 0 |
| bp | basicpitch | consensus-paired | split | 80 | 2 | 2.5 | 0 | 0 |
| synth | clean | confirmed | delete | 71 | 0 | 0.0 | 17 | 0 |
| synth | clean | confirmed | duration | 516 | 0 | 0.0 | 55 | 0 |
| synth | clean | confirmed | insert | 1016 | 0 | 0.0 | 59 | 0 |
| synth | clean | confirmed | merge | 205 | 0 | 0.0 | 63 | 0 |
| synth | clean | confirmed | octave | 180 | 0 | 0.0 | 74 | 0 |
| synth | clean | confirmed | retime | 102 | 0 | 0.0 | 0 | 27 |
| synth | clean | confirmed | split | 364 | 0 | 0.0 | 65 | 0 |
| synth | clean | consensus-paired | delete | 52 | 0 | 0.0 | 5 | 0 |
| synth | clean | consensus-paired | duration | 109 | 0 | 0.0 | 6 | 0 |
| synth | clean | consensus-paired | insert | 571 | 0 | 0.0 | 11 | 0 |
| synth | clean | consensus-paired | merge | 102 | 0 | 0.0 | 25 | 0 |
| synth | clean | consensus-paired | octave | 66 | 0 | 0.0 | 8 | 0 |
| synth | clean | consensus-paired | retime | 69 | 0 | 0.0 | 0 | 19 |
| synth | clean | consensus-paired | split | 138 | 0 | 0.0 | 13 | 0 |
| synth | design | confirmed | delete | 421 | 312 | 74.1 | 9 | 0 |
| synth | design | confirmed | duration | 2020 | 1119 | 55.4 | 39 | 0 |
| synth | design | confirmed | insert | 1573 | 592 | 37.6 | 49 | 0 |
| synth | design | confirmed | merge | 784 | 546 | 69.6 | 38 | 0 |
| synth | design | confirmed | octave | 666 | 395 | 59.3 | 66 | 0 |
| synth | design | confirmed | retime | 189 | 0 | 0.0 | 0 | 32 |
| synth | design | confirmed | split | 891 | 471 | 52.9 | 54 | 0 |
| synth | design | consensus-paired | delete | 233 | 128 | 54.9 | 2 | 0 |
| synth | design | consensus-paired | duration | 149 | 42 | 28.2 | 1 | 0 |
| synth | design | consensus-paired | insert | 767 | 115 | 15.0 | 16 | 0 |
| synth | design | consensus-paired | merge | 315 | 194 | 61.6 | 17 | 0 |
| synth | design | consensus-paired | octave | 238 | 30 | 12.6 | 6 | 0 |
| synth | design | consensus-paired | retime | 150 | 0 | 0.0 | 1 | 32 |
| synth | design | consensus-paired | split | 377 | 51 | 13.5 | 12 | 0 |

## 4. Confident matches that propose a wrong repair

Consensus: hypotheses whose windows passed the chance check (related = 1) with match >= 0.9.
Confirmed: every hypothesis toward a confirmed occurrence (all passed the chance check).
'wrong' counts all incorrect proposals; the last two columns count those that would undo a
deliberate variation or expressive timing.

| material | set | kind | confident hyps | wrong | on variations | on expressive timing |
| --- | --- | --- | --: | --: | --: | --: |
| bp | confirmed | delete | 30 | 25 | 0 | 0 |
| bp | confirmed | duration | 532 | 328 | 0 | 0 |
| bp | confirmed | insert | 281 | 241 | 0 | 0 |
| bp | confirmed | merge | 92 | 48 | 0 | 0 |
| bp | confirmed | octave | 139 | 139 | 0 | 0 |
| bp | confirmed | retime | 8 | 8 | 0 | 0 |
| bp | confirmed | split | 45 | 37 | 0 | 0 |
| bp | consensus | delete | 92 | 38 | 0 | 0 |
| bp | consensus | duration | 460 | 406 | 0 | 0 |
| bp | consensus | insert | 81 | 71 | 0 | 0 |
| bp | consensus | merge | 237 | 186 | 0 | 0 |
| bp | consensus | octave | 89 | 89 | 0 | 0 |
| bp | consensus | retime | 32 | 32 | 0 | 0 |
| bp | consensus | split | 106 | 103 | 0 | 0 |
| synth | confirmed | delete | 492 | 180 | 26 | 0 |
| synth | confirmed | duration | 2536 | 1417 | 94 | 0 |
| synth | confirmed | insert | 2589 | 1997 | 108 | 0 |
| synth | confirmed | merge | 989 | 443 | 101 | 0 |
| synth | confirmed | octave | 846 | 451 | 140 | 0 |
| synth | confirmed | retime | 291 | 291 | 0 | 59 |
| synth | confirmed | split | 1255 | 784 | 119 | 0 |
| synth | consensus | delete | 26 | 15 | 1 | 0 |
| synth | consensus | duration | 76 | 62 | 7 | 0 |
| synth | consensus | insert | 68 | 68 | 2 | 0 |
| synth | consensus | merge | 93 | 78 | 10 | 0 |
| synth | consensus | octave | 14 | 14 | 3 | 0 |
| synth | consensus | retime | 241 | 241 | 0 | 21 |
| synth | consensus | split | 6 | 6 | 4 | 0 |
