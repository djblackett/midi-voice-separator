# 13 · Error analyses and negative results

V2 was designed to falsify. Most of its hypotheses were falsified. This page lists every negative result with
its evidence, then the error analyses behind the positive ones, then the limits of the evidence itself.

## Verdicts on the pre-registered criteria ([success-criteria.md](success-criteria.md))

| Claim | Result | Verdict |
|---|---|---|
| H1. Direct search recovers notes no generator proposed (`range9`, ≥ 20% at ≤ 10% null false accepts) | 7% at 10% (pooled threshold); 11% with other-fold thresholds but 21% false accepts; 5% on the new pieces | **falsified** for range hints. With a named pitch: 34% [22–47%] at 10%, **supported** for that narrower claim |
| H2. A weak hint is enough (`attack`/`measure`: top-5 ≥ 30%, recovery ≥ 10%) | attack top-5 36% but recovery 4–5%; measure top-5 12%, recovery 0% | **falsified** |
| H3. Abstains when the musician is wrong (≤ 10% on nulls, ≤ 15% on wrong hints) | nulls 8–21% by kind; wrong hints 13–19% | **inconclusive**, leaning negative (calibration varies 3–38% by fold) |
| H4. Breadth beats depth (+5 points top-1 on some breadth axis) | no axis helped; more refits slightly worse | **falsified** |
| H5. Symbolic structure finds what detectors miss (≥ 10% of accepts new, precision ≥ 70%; unplayed accepted < half as often as played) | 71 of 599 accepts (12%) new, but precision 41%; unplayed notes accepted 3% vs 47% played, yet some other note added in 49% of those requests | **falsified** on precision |
| H6. Independent engines add coverage (+15 points) | Transkun +94 points on uncovered misses; classical NMF +37 | **supported**, as replacement rather than refinement |
| H7. A better objective rescues joint search (≥ independent + 0.02 F1) | evidence objective 0.71 vs independent 0.73 | **falsified** |

## Negative results

1. **Vague requests do not reach uncovered notes.** `measure`, `inner`, `between5`, `attack`: 0–5% recovered.
   Their accepted answers are mostly notes the detectors had already proposed (e.g. `measure`: 39 genuinely
   missing among 43 accepted, 4 of them new) ([03](03-targeted-hypothesis-generation.md)).
2. **Acceptance thresholds do not transfer between recordings.** With a threshold chosen for 10% false accepts
   on the other fold's nulls, the realised rate was 3–5% on pieces 8–15 and 17–38% on pieces 0–7; per
   performance 0–63%; 26% on a plucked synthetic instrument ([07](07-human-constraints.md), [12](12-benchmark-results.md)).
3. **More computation, of any kind, did not help** (refit breadth 5–1,390 cells, onset step 10–40 ms,
   durations, iterations 5–30, templates, resolutions, adaptive search, a second engine's candidates)
   ([04](04-computational-budget.md)).
4. **Stronger evidence models did not help**; re-strike vs sustain stayed at chance (AUC 0.52–0.54); the
   attack-constrained fit, designed for that case, changed nothing ([05](05-stronger-verifier.md)).
5. **A strong first pass leaves nothing for local analysis**: on Transkun's misses the verifier ranked below
   chance (AUC 0.43–0.46); named-pitch recovery 4% at 23% false accepts ([03](03-targeted-hypothesis-generation.md)).
6. **Joint evaluation lost to independent decisions** with either objective; the true subset was among the
   three best interpretations in 37% of bars ([09](09-competing-hypotheses.md)).
7. **Boundaries:** re-strike scan AUC 0.60; split-note removal AUC 0.74 with nearly as many real notes removed
   as false ones; acoustic sounding-end estimates 170–370 ms off ([10](10-note-boundaries-and-rhythm.md)).
8. **Auditioning renderings created no evidence** and the band-pass and residual renderings were the most
   misleading (16–20% of not-played pitches showed a ≥ 3 dB "attack") ([11](11-residual-and-auditioning.md)).
9. **Engine disagreement is not a useful flag on a weak input**: 88% of half-second cells contain a Basic
   Pitch error, so a 97%-precise flag still points almost everywhere ([06](06-engine-comparison.md)).
10. **Posteriorgrams give coverage without information**: Basic Pitch's onset posteriorgram held 76% of the
    uncovered misses among 54,000 false peaks ([06](06-engine-comparison.md)).
11. **Symbolic requests are imprecise**: 41% precision on real audio; asking about an expected note that was
    not played led to some other note being added in 49% of cases ([08](08-symbolic-guided-generation.md)).
12. **The method works best where it is needed least**: clean synthetic pianos and electric pianos gave
    2–3× the recovery of real recordings ([12](12-benchmark-results.md)).

## Error analyses

**Which misses are recoverable** (named-pitch requests, previously uncovered, [03](03-targeted-hypothesis-generation.md)):
merged repeated notes 36%, chord members 36%, inner voices 28%, notes at a harmonic interval above a sounding
note 28%, dense textures 20%, quiet notes (velocity < 40) 18%. With a pitch range instead of a named pitch every
category falls to 2–13%.

**Why uncovered notes are hard:** they are quieter, shorter (median reference duration 0.09–0.13 s among the
recovered ones) and more often in dense textures than the misses that V1 did propose; the same verifier
recovers 57% of V1-proposed misses with a named pitch against 34% of the others.

**Timing of what is recovered:** median onset error 19 ms (90th percentile 44 ms) against 6 ms for notes
Basic Pitch got right; the 20 ms search grid accounts for part of it ([10](10-note-boundaries-and-rhythm.md)).

**Per-performance spread:** `range9` recovery ranged 0–60% and null false accepts 0–63% across the 32 passages
([`results/targeted/targeted_results.json`](results/targeted/targeted_results.json), `per_performance`).

## Direct comparisons with V1

| Measure | V1 | V2 |
|---|---|---|
| Basic Pitch input F1, pieces 0–7 | 0.692 (windows) | 0.694 (passages, mir_eval) |
| + V1 refinement, pieces 0–7 (out-of-fold) | 0.737 | 0.737 |
| + V1 refinement, new pieces 8–15 (held out) | – | 0.668 → 0.700 (15 of 16 passages better) |
| V1 candidate coverage of missing notes | 43% (pieces 0–7) | 37% (pieces 8–15) |
| Missing notes recovered without a hint, same 376 targets | 18% (V1) | – |
| Missing notes recovered with a named pitch, same targets | – | 46% (34% of the previously uncovered) |
| Joint search vs independent | worse (0.63 vs 0.69) | still worse (0.71 vs 0.73), but better at leaving null bars alone |
| Iterations 5 vs 30 vs 120 | no effect | no effect (5 vs 30) |
| Transkun input | unchanged by refinement | unchanged; targeted search below chance |

## Limits of this evidence

- 16 performances, 32 excerpts of 15 s, all solo piano, all from one competition's Disklavier recordings
  (MAESTRO). Intervals by piece bootstrap are wide (e.g. 22–47% for the headline 34%).
- Targets were sampled (up to 12 per passage for Basic Pitch); null requests were placed where no note was
  missing, which tends to mean sparser textures than the targets.
- Hints are simulated from the reference: realistic placement and jitter, but no human ever made a request.
  Real musicians may name pitches less reliably than "the exact semitone", which is the one hint that works.
- Thresholds were chosen in-sample on the other fold; per-recording calibration was not tested.
- Categories of missing notes use the reference MIDI and are for analysis only.
- Melodyne, Kong et al., Onsets and Frames and MT3 could not be run; guitar and ensemble recordings were not
  reachable.
