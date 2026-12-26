# 13 · Limitations and open questions

## Limits of the evidence

1. **No Melodyne output.** The whole case for or against the review list rests on an unmeasured error mix. Basic Pitch is a different engine; nothing here says Melodyne behaves like it.
2. **Injected errors are kind to the method.** They are isolated, uniform and exactly a semitone. Real ones cluster in hard passages and take other forms.
3. **Styles.** Classical keyboard and chamber music, and pop. Jazz, film and contemporary orchestral music appear only as passages written for this package. No claim about them is measured. Bartók, Ravel, Mahler and Wagner show clearly lower results.
4. **Clean timing.** Scores have exact onsets. The harmony model assumes beats; a performance without a tempo map would weaken it. On natural errors the beats came from annotations, which a user does not have.
5. **Rhythm and structure** were not tested as evidence: uniform injection makes duration and metre uninformative by design.
6. **Modes** were tested by recasting major and minor pieces into other collections, not on modal music.
7. **Chord truth** is one analyst's reading. Some "wrong" roots are defensible.
8. **The natural-error detector** was fitted and tested within Basic Pitch output, cross-validated. It is not in the scorecard.
9. **One question per clash** made no measurable difference to precision (0.454 against 0.457); it is recommended for clarity only.
10. **The app was not run**, and the open pull requests could not be read. Capability statements come from code and documents at `947e3e1`.
11. **Incremental update** is a design. Only the reach of one edit was measured.
12. **Speed** was measured on a cloud machine, not on Dave's computer, and in the browser not at all.

## Open questions

| Question | How to settle it |
|---|---|
| Which mistakes does Melodyne make on Dave's music? | milestone 0 |
| Do its exported velocities separate real from false notes? | same files |
| Does a list save time, or slow the ear down? | 10.3 |
| Is a trusted statement better than a majority? | corrected files with repeats |
| Can a local audio check separate the twins? | W4, then a small set of real C and C♯ cases |
| How often do whole note names go wrong? | the profile prints it |
| Does quiet marking still push musicians towards the scale? | in the study, count correct chromatic notes changed |

## What only Dave can supply

1. **One raw Melodyne MIDI export and the version corrected by hand**, same timeline. Three pieces if possible. Counts are enough; the files need not leave his computer.
2. Which corrections were taste rather than error.
3. A few chromatic passages of his own that he knows are right.
4. Whether automation may resume before W6. This package assumes it may not.
