# V4 · 09 Negative results, limitations and open questions

## Negative results (measured)

1. **Pattern correspondence is not evidence of error.**
   - Pattern support alone never reached 90% precision for any kind, on dev or held-out data.
   - At the strongest, chance-checked matches, a difference was an error 25–39% of the time.
2. **Double counting adds nothing.** Multiplying match confidence into repair confidence did not improve any kind.
3. **Repair toward a musician-confirmed occurrence is the most persuasive wrong-change generator on clean music.**
   On clean held-out synth it made 1,938 proposals, all wrong, 377 of them undoing written variations.
4. **Inserts, splits, durations and retimes are not trustworthy** with any evidence tried:
   - inserts: at most 4% from pattern consensus, and R@P90 ≤ 1.5% combined;
   - splits: R@P90 ≤ 0.7%;
   - durations: no 90%-precision operating point on real material;
   - retimes: every proposal wrong.
5. **Thresholds did not transfer.**
   - The 90%-precision dev threshold gave 75% on new Basic Pitch pieces.
   - It gave 36% for audio-assisted deletion on corrupted held-out pieces.
6. **Notated doublings defeat both symbolic and audio duplicate detection.** Unison doublings sum to one louder
   tone; octave doublings share partials with "ghosts".
7. **Basic Pitch octave errors were not repairable** (0 accepted), unlike the synthetic octave displacements.
   - 97 of the false ghost deletions on Basic Pitch held-out targeted notes the aligner labels as octave errors.
     Deleting them would lose the only trace of a real note.
   - Why the octave proposals fail on Basic Pitch output was not diagnosed further.
8. **Vibrato fragments were not merged.** Cross-pitch fragments need a different rule from same-pitch gaps.
9. **Note repair barely helps separation or QBE.**
   - Even perfect repair of every category moved separation link F1 by −0.05 to +0.04.
   - It left QBE recall almost unchanged.
   - Overlap handling in the separator matters far more.
10. **DAW-style preprocessing hurts** real transcriptions and clean input.

## Limitations of the evidence

- **No Melodyne material.** All transcription evidence is Basic Pitch on additive-synthesis renders, piano-like and
  choir-like, at an exact 120 qpm. Melodyne relevance in [02](02-error-taxonomy-and-identifiability.md) is reasoned,
  not measured.
- **Synthetic timbres.** Real pianos (inharmonicity, pedal, room) and real voices (vibrato, breath) will move the
  audio features. The R2 thresholds must be recalibrated on real recordings (R5).
- **Design leakage on synthetic families.** B7-ghost's rule (+12/+19/+24, within 30 ms, shorter) mirrors V2's
  spurious-note perturbation, so design-family deletion results are optimistic. Basic Pitch output and the held-out
  families are the fairer tests.
- **No displaced attacks above 50 ms were labelled.** Onset jitter was 10 ms. In Basic Pitch output a large
  displacement becomes a spurious plus a missing note. The brief's "displaced attacks" category is therefore
  untested as such.
- **Small held-out real set.** 11 pieces, 96 quarters each, two timbres. One piece (Beach) dominated the doubling
  failures.
- **Downstream manual effort is a cost model** (debt = residual + 2 × false corrections), not a user study or an E1
  simulation.
- **Export F1 uses greedy matching** with mir_eval's tolerances, not mir_eval's bipartite matching, so it can
  slightly undercount matches.
- **A post-hoc policy.** The "recommended" policy (no B6) was chosen after seeing the held-out doubling failure. Its
  held-out numbers are not an unbiased estimate.
- **One analysis fix after the freeze**, before any held-out result was read: the pooling defect in `analyze.py`
  ([04](04-methodology.md) §4). The detector code was unchanged, as the checksums show.
- **Development material reuse.** JKU-PDD and V2/V3 synthetic material were used only for development and are not
  claimed as confirmation. No JKU data is shipped.

## Open questions

1. **Can doublings be identified at all without the musician?**
   - Velocity (doubled notes often differ), channel, timbre in the audio (two instruments), and part-writing context
     (a voice that continues on both sides) are candidates.
   - The objective setting (R3) sidesteps the question; it does not answer it.
2. **Would an upstream fix beat downstream repair for durations?** Offset-regressing transcription (Kong et al.
   2021) and pedal estimation target exactly the largest measured export loss.
3. **How much does per-project recalibration from accept and reject decisions recover?** Simulating it on V4 data
   is possible (an online logistic update per decision) but was not done.
4. **Does musician confirmation help more as audio evidence than as symbolic reference?** For example, refining the
   expected harmonic profile of this instrument, in the spirit of Kirchhoff, Dixon & Klapuri 2013. That was not
   tested.
5. **What precision do musicians need before a queue is worth opening?**
   - The asymmetric-cost analysis shows the answer hinges on the cost ratio c.
   - V3's musician-benefit protocol (V3 doc 09) can measure c directly.
6. **Melodyne specifics.** Melodyne exports note blobs with pitch drift and vibrato inside one note. Which taxonomy
   rows actually occur, at what rates? This needs user-provided exports with their source audio.
7. **Cross-pitch fragment merging** for vibrato and portamento: does a continuous-f0 check in the audio make it safe?
