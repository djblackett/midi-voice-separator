# 1 · Executive summary

**Question.** How can a computational system distinguish an incorrectly transcribed note from an intentional departure from the prevailing musical context?

**Answer.** From notes alone it often cannot, and it should say so. It can rank notes by how much evidence speaks against them, and that ranking is useful for one kind of mistake: isolated semitone errors in music that repeats. It is no use for the mistakes that the one real transcription engine tested here actually makes. Which kind Melodyne makes on Dave's material is unknown, and it decides what is worth building.

Claims are marked **[E]** established, **[R]** evidence-supported recommendation, **[H]** hypothesis, **[S]** speculative. "Held-out" means composers never used to design or tune anything here.

## What was found

1. **Context finds isolated semitone errors far better than the scale does. [R]** With 2 % of notes moved a semitone (*injected* errors, 451 held-out pieces, 316,253 notes), average precision was 0.615 for all evidence combined and 0.106 for "outside the key". About 8 % of notes in correct classical scores lie outside the local key even when minor is given its raised sixth and seventh, so a scale rule buries the errors.
2. **Repetition is the strongest single source of evidence, and the scale adds nothing once the rest is used. [R]** Removing repetition cost 0.198; removing the chord context cost 0.022; removing local pitch use 0.024; removing key membership cost 0.000.
3. **On real transcription errors the same method does worse than chance. [R for Basic Pitch, unknown for others]** On 33 excerpts of real piano and 33 rendered scores transcribed by Basic Pitch (*natural* errors), the detector's AUC was 0.41 and 0.43. False notes fit the harmony slightly *better* than correct ones, because most are octaves, overtones and fragments of notes that are really there. Semitone substitutions were 2.1 % and 0.6 % of the false notes.
4. **Declaring a key hardly improves chord recognition or the ranking (70.2 → 70.5 % of chord roots, 0.615 → 0.615). Its real use is one note name wrong everywhere. [R]** That is exactly the E Phrygian example. If every C in a part was transcribed as C♯, the automatic key reading absorbs the error: it calls 52 % of the wrong notes outside, a declared key 85 %; when the whole texture is affected, 11 % against 84 %.
5. **Two identical passages can have opposite truths. [E]** The fixtures contain pairs with the same notes, one an error and one a deliberate variation. Any notes-only method must give both the same answer. Only audio or the musician can separate them.
6. **A scorecard of eight simple rules gets most of the way. [R]** It needs no training data at run time, every point is traceable to a sentence, and it reached 0.531 on held-out music (0.566 before the rule that protects passing notes was added) against 0.615 for the fitted model and 0.632 for boosted trees.
7. **Thresholds do not transfer. [R]** A setting that was right 80 % of the time in development was right 79 % of the time on held-out music with 2 % errors, but 52 % with 0.5 % errors. Never show these scores as percentages.

## Recommendations in order

Numbers are the milestones of [chapter 12](12-roadmap.md).

| # | Do | Why | Label |
|---|---|---|---|
| 0 | **Compare one raw Melodyne export with its corrected version** using `tools/error_profile.py` | It counts what kinds of mistakes occur and says which milestone applies. Nothing else in this package can settle that. | [R] |
| 1 | **Declared scale regions with a counted list of outside notes, per part, by note name.** Quiet marking, select all, audition, mark as intentional. | Handles the "every C is C♯" case, needs no detector, extends the existing *Select every note of one pitch*, and is a manual aid, so it does not cross the pause on automation. | [R] |
| 2 | **Repetition compare**: "five of six statements have C" beside the odd one out | Strongest evidence and easiest to judge; builds on the seeded pattern engine and stays a manual aid | [R] |
| 3, 4 | **Review list from the eight-rule scorecard**, each entry with its reasons and *keep* as the first choice, on a chord reading that leaves the judged note out | Only if step 0 shows isolated semitone errors in real exports, and automation is resumed | [R], conditional |
| 5 | **Audio check at the flagged note** once reference audio (W4) exists | Only route to octave, overtone and identical-passage cases | [H] |
| – | Do not build: automatic correction, large models, whole-piece re-scoring of note groups, a scale-only alarm | See [chapter 3](03-algorithm-comparison.md) and [chapter 12](12-roadmap.md) | [R] |

## What contradicts the brief

- The brief expects harmonic context to be the main evidence. Repetition is stronger, and on real Basic Pitch errors harmony points the wrong way.
- The brief expects manual tonal constraints to help chord recognition. The gain was 0.3 points with perfect regions; the wrong relative key cost 6 points.
- "All flagged notes outside the declared scale" would mark 1 note in 13 in *correct* classical music. In diatonic pop it is 1 in 100, and there it works well.

## What was not tested

No Melodyne output, no audio-based check, no musicians, no jazz, film or contemporary orchestral recordings (only written examples and Bartók, Ravel, Debussy and Wagner scores or reductions), and the application itself was not run. Details in [chapter 13](13-limitations.md).
