# V2 success criteria (fixed before the targeted-search results were analysed)

Written on 2026-12-20 while the data collection was still running, before any targeted-search result was seen.
All rates are measured on requests whose target note was **not** proposed by V1's candidate generators
("previously uncovered missing notes"), Basic Pitch input on real recordings, with models and thresholds
trained on the other fold of pieces (two-fold cross-fitting by piece; the new pieces 8–15 are never used to
train the models that score them).

| Claim | Test | Supported if | Falsified if |
|---|---|---|---|
| H1. Direct local search recovers notes absent from every candidate generator | `range9` requests (a 9-semitone range, random placement, 0.3 s onset interval): accepted and correct | recovery ≥ 20% with ≤ 10% false accepts on null requests of the same shape | recovery < 10% at that false-accept rate |
| H2. A weak hint is enough | `attack` (any pitch, 0.3 s) and `measure` (any pitch, 2 s) requests | top-5 recall ≥ 30% and recovery ≥ 10% at ≤ 10% null false accepts | top-5 < 15% or recovery < 5% |
| H3. The system abstains when the musician is wrong | null requests and wrong hints (wrong pitch, wrong range, wrong time) | false accepts ≤ 10% on nulls (by construction of the threshold on the other fold) and ≤ 15% on wrong hints | > 25% on any wrong-hint kind |
| H4. Breadth beats depth | accuracy-versus-time curves (B) | some breadth axis (more refits, pitches, onsets, durations, templates) raises top-1 by ≥ 5 points where more iterations do not | no axis changes top-1 by ≥ 3 points |
| H5. Symbolic structure finds notes detectors miss | symbolic requests, real audio | ≥ 10% of accepted symbolic requests are previously uncovered missing notes and precision of accepts ≥ 70% | precision < 50%, or the synthetic unplayed notes are accepted at ≥ half the rate of played ones |
| H6. Independent engines add coverage | coverage of Basic Pitch's uncovered missing notes by Transkun / classical NMF | union raises coverage by ≥ 15 points | < 5 points |
| H7. A better objective rescues joint search | held-out F1 of the evidence objective vs independent decisions | evidence objective F1 ≥ independent + 0.02 | evidence objective ≤ independent |

A result between "supported" and "falsified" is reported as inconclusive.
