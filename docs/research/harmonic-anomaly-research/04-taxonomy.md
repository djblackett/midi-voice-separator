# 4 · Taxonomy of errors and evidence

## 4.1 Seven things that must not be confused

| Kind | Definition | From notes alone? | What the interface may say |
|---|---|---|---|
| Outside the scale | pitch class not in the declared or inferred collection | yes, exactly | "outside E Phrygian": a fact, not a fault |
| Non-chord tone | not a member of the chord read at that moment | yes, given the reading | "not part of the F chord read here" |
| Unusual but legitimate | rare in this context, intended | no, only guessed | nothing, or "for keeping it: …" |
| Likely pitch error | several *different* kinds of evidence speak against it and a specific neighbour fits | partly | "worth checking" with reasons |
| Likely timing or duration error | same pitch, implausible start or length | weakly | outside this design |
| Likely spurious note | nothing was played there | weakly; loudness or audio needed | "sits on an overtone; check by ear" |
| Cannot be classified | reasons conflict, or the surroundings are unpredictable | – | "this rests on little" |

How often do legitimate notes look like errors? Clean held-out scores, percentage flagged:

| Legitimate note | Scale rule | Eight-rule scorecard, normal |
|---|---|---|
| Chord tone in the key | 1.2 | 0.5 |
| Chord tone outside the local key (borrowed, altered) | 38 | 3.9 |
| Chromatic passing note | 64 | 3.6 |
| Chromatic neighbour | 65 | 4.1 |
| Chromatic, resolves by semitone (includes appoggiaturas) | 57 | **26** |
| Other chromatic non-chord tone | 38 | 11 |

With the fitted model at its 50 % setting, suspensions were flagged 2.0 % of the time, grace notes 5.2 %, notes just after a key change 1.4 % and tones of applied dominants 6.6 %. **Accented chromatic notes that resolve by semitone remain the weak spot.** They look exactly like semitone errors.

## 4.2 Transcription errors: what can be diagnosed

*Natural errors, Basic Pitch 0.4.0.* Share of false notes in 33 excerpts of real piano (MAESTRO) and 33 rendered scores:

| Error | Real piano | Rendered | Notes alone | Needs audio or loudness |
|---|---|---|---|---|
| Octave | 37 % | 21 % | rarely: it fits the harmony (AUC 0.33, 0.36) | yes |
| Wrong start, or fragments of a held note | 26 % | 65 % | partly: short, same pitch, touching | helps |
| Overtone other than octaves (twelfth and so on) | 3 % | 6 % | a hint only | yes |
| Semitone substitution | 2.1 % | 0.6 % | best case: AUC 0.71, 0.70 | helps |
| Extra note a semitone from a real one | 0.6 % | 0.2 % | clash is visible | yes |
| None of these | 30 % | 7 % | AUC 0.46, 0.51 | yes |

Missing notes are counted separately: 33 % and 23 % of the true notes were absent. Notes alone can only show them as a gap in a repeated passage. The AUC values here and in chapter 10 compare wrong-pitch and spurious notes with correct ones; fragments of a right pitch are left out as a different task.

What that means for single cues on natural false notes: being out of key carried no information (12.5 % of false notes against 14.2 % of correct ones on real piano). Short duration reached AUC 0.64 and 0.74, the engine's own loudness 0.82 and 0.93. **A transcription's loudness values are better evidence than its harmony.** **[R for Basic Pitch]** Whether Melodyne's exported velocities carry the same information is unknown **[H]**.

**The fifth-partial idea.** The C♯ of the brief's example lies two octaves and a major third above A, the fifth partial of an A2 bass. Notes in that relation were 3 to 5 times as common among false out-of-key notes as among false notes in the key, so the mechanism exists. As a rule it was right only 16 % and 33 % of the time. Use it as a remark, "check by ear", never as a detector. **[R]**

**Recommendation on audio.** Do not make audio a requirement. Once reference audio exists (W4), use it only at notes already in question: does energy start here at the proposed pitch, or at the original one? The earlier transcription package found such local checks useful for a weak transcription, and unable to settle quiet octaves played together. **[H] until measured on Dave's material.**

## 4.3 Families of evidence

| Family | Signals | Independent of the others? | Measured use |
|---|---|---|---|
| **Pitch context** | scale, chord (leave-one-out), local pitch use, key continuity | the four are views of one thing: count once | harmony 0.5 × gain, rarity 0.5 |
| **Repetition** | other statements agree or have the semitone neighbour; also transposed | yes, the most independent | +3.5 / −5.0 · ln(1+n); transposed +2.5 / −4.0 · ln(1+n) |
| **Simultaneity** | semitone clash that would vanish with the neighbour | mostly | +0.5 |
| **Melodic motion** | short, stepwise in and out | mostly; evidence *for keeping* | −1.5 |
| **Rhythm** | position, duration | could not be tested with uniform injection | none |
| **Structure** | phrase position, cadence | not measured | none |
| **Source** | loudness, overtone relation, attack | fully independent of pitch context | strongest on natural errors; not in the scorecard |

Repetition as votes: when a note stands alone and *k* other statements have its semitone neighbour, the share that are errors (2 % injected) was 40 % for k = 1, 77 % for 2, 90 % for 3 and 91 % for 4. One disagreeing statement is a question; three are strong evidence. Only 31 % of errors had any repetition to speak for or against them.

**Failure cases of repetition**

| Case | What happens |
|---|---|
| Answer, sequence or variation changes one note on purpose | false flag, and unavoidable (fixture pair p02 and p03) |
| The error was copied, or the engine errs the same way each time | votes *protect* the error (fixture p04) |
| Diatonic transposition | semitone differences are correct. Only exact transposition may vote strongly. |
| Ornamented repeat | extra notes do not vote; surrounding notes must match (r03 still gives three false flags) |
| Short figures | they match by chance; at least five surrounding notes are required |
| A trusted statement chosen by the musician | that statement should count more than the majority. Not measured **[H]** |
