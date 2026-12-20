# V3 · Comparative algorithm analysis

How the candidate query-by-example (QBE) and part-completion methods compare, what each assumes, and which
representation suits which kind of musician query. Measured numbers refer to [05](05-experiments.md).

## 1. Two different problems

| | Find another occurrence (E2/E3) | Find more notes of the same part (E4/E5) |
| --- | --- | --- |
| Input | a selected set of notes, possibly polyphonic | one or more confirmed fragments of a destination track |
| Output | other note sets, each with a note-to-note correspondence and a transformation | individual notes, or runs of notes, with a destination |
| What makes it right | the notes realise the same musical object under a stated transformation | continuity of identity: register, line, texture, rhythm vocabulary, role |
| Natural model | point-set matching under a transformation group | sequence labelling / constrained separation |
| Failure that costs most | chance configurations in dense texture | identity swaps that propagate across long spans |
| Evidence here | Q1–Q4 | P1–P3 |

They meet in one place: an accepted occurrence of a motif in a known part is strong evidence that the
occurrence's notes belong to that part. They should share data structures (the M2 timeline) but not one
scoring function.

## 2. Query-by-example methods

| Method | Core operation | Time (query m, text n) | Handles | Fails on | Measured role |
| --- | --- | --- | --- | --- | --- |
| M1 exact | translate in time, test all points | O(n·m) worst, ~O(n_p·m) via pitch index | literal repeats, ornamented copies containing every query note | any transposition, any timing error | baseline; the editor's bar-repeat hash is a stricter bar-aligned case |
| M2 transposed (P1) | translate in time and pitch | O(n·m) | chromatic transpositions, sequences | diatonic shifts, jitter > 1 tick, missing notes | high-precision tier; 43% recall synthetic, 43% JKU motifs |
| M3 tolerant voting (SIA(M)ESE/P2 family) | vote on difference vectors, verify with ε and one-to-one assignment | O(n·m) votes + O(c·m log) verification | partial matches, ornaments, missing/extra notes, octave slips, diatonic shifts partially | dense chance matches, short queries, voicing changes | best general recall per ms |
| M4 DP alignment | path through polyphony with interval and IOI-ratio costs | O(m·n·w) | local tempo change, skipped notes | precision in density; latency | refinement / explanation of a candidate |
| M5 fingerprint hybrid | index (Δpitch, Δonset) pairs; vote; verify | index O(n·f); query O(m·f·hits) | as M3, faster on long pieces | as M3 | recommended retrieval stage |
| M5s triplet ratios | (Δp₁, Δp₂, IOI ratio) triplets | as M5 | augmentation/diminution | precision; extra noise | opt-in "any speed" mode |
| M5c calibrated | rerun on shuffled copies; withhold matches not beating chance | (1 + n_null) × M5 | the precision problem | loses ~5–20% recall; ~10× latency in Python | recommended acceptance stage |
| EMD/PTD (Typke et al. 2004) | transport weighted points | O(n³) per comparison window | graded similarity, weighted notes | cost; needs candidate windows | candidate re-ranking only [inferred] |
| MTP with transformation classes (Meredith) | SIA over chosen bijection class | O(n^(2β) log n) | inversion, retrograde, augmentation as explicit classes | cost grows fast | use per explicit mode on a candidate window [inferred] |

Notes:
- The one-to-one Hungarian verification is what keeps **note-correspondence precision at 99%+** in every
  condition: it never reuses a text note for two query notes and always reports which note matched which.
- Every geometric method treats a note as `(onset, pitch)` only. That is why release bleed and duration error
  have no effect (Q2b, Q3) and why it is safe to run on raw transcription MIDI.

## 3. Representation per query type

| Query type | Recommended representation | Why | Status |
| --- | --- | --- | --- |
| Monophonic melodic | point set (onset, MIDI pitch); verify with ε | intervals are preserved under chromatic transposition; tolerant voting finds partial and ornamented copies | measured |
| Diatonic sequence / tonal answer | point set (onset, diatonic pitch number) using spelled pitch or a key estimate | chromatic matching only finds the notes whose interval sizes happen to survive (90% recall as *partial* matches) | analysed, untested |
| Polyphonic chordal (block chords) | sequence of (onset, pitch-class set or root + quality) per onset group | voicing and inversion change every pitch; point sets found 0–36% of re-voiced progressions | measured failure; alternative untested |
| Arpeggiated figure | point set for "same shape" (M2: 100%); chord-relative degree sequence for "same figure over another chord" | same-quality chords are exact transpositions; other qualities shift by a semitone (M3 found 84% as partials) | measured |
| Rhythmic | onset set only (pitch ignored), plus beat phase | the pitch dimension adds nothing and filters nothing | analysed |
| Multi-voice contrapuntal figure | point set of all selected voices | preserves vertical intervals and relative timing; requires no voice assignment | measured (stretto cases, JKU fugue) |
| With rests / discontinuities | point set (rests cost nothing) or DP with skips | point sets are indifferent to gaps; sequence methods need explicit gap handling | measured |

## 4. One configurable framework or separate query types?

Recommendation: **one retrieval engine, a few named query modes, never a continuous similarity slider**.

- The retrieval and verification machinery (fingerprint index, voting, Hungarian correspondence,
  calibration) is shared. Modes change only the representation and the transformation group:
  *Exact*, *Transposed*, *Similar* (tolerant, default), *Same rhythm*, *Same harmony*, *Any speed*,
  *Inverted / backwards*.
- Separate modes are interpretable ("found as a transposition up a fourth, 1 note missing") and testable.
  A single weighted similarity cannot say what was relaxed, and a percentage is not comparable across
  pieces: in Q1 a 100% fit was a chance match in dense texture and a real one in sparse texture.
- Each result reports: the transformation (shift, transposition, scale), matched/unmatched query notes,
  extra notes inside the span, timing error, and how often a match this good occurs by chance in this
  piece (M5c's `null_hits`). That replaces "87% similar".

## 5. Competing interpretations

- Overlapping occurrences (stretto, Q1) are kept if they share fewer than half their notes; the UI shows both.
- When two candidate correspondences for one occurrence differ only in which of two doubled or adjacent notes
  matched, report the cheaper one and mark the alternative (Hungarian gives a unique optimum; ties should be
  resolved canonically by note id and flagged).
- A note already assigned to a destination is not removed from the search: an occurrence that overlaps
  assigned notes is shown with those notes marked, because a recurrence can legitimately span parts.

## 6. Part-completion methods

| Method | Principle | Measured (chorales, k=1 → 8) | Why it behaves so |
| --- | --- | --- | --- |
| Register only | per-onset assignment by distance to anchor means | 81 → 93 | strong in non-crossing SATB; ignores continuity |
| Path cover then label | exact min-cost cover, chains labelled by anchors | 57 → 84 | 91% of links right, but one wrong link swaps a whole chain; anchors only fix conflicts they witness |
| Constrained path cover | forbid cannot-links, force must-links | 59 → 91 | must-link/cannot-link act only on *direct* edges (as in M5B's `required`/`forbidden`) |
| Bidirectional anchored sweep | greedy forward and backward passes re-synchronised at each anchor | 80 → 97 | each anchor heals the assignment near it; errors stay local |
| Repository Global, then label | existing beam separator, then anchors name the voices | **93 → 94** | already good membership; anchors add naming, not much accuracy |
| Fixed split pitch (polyphonic hands) | one cut between example registers | 86 → 89 (piano) | the dominant cue in piano textures |

The central lesson [measured]: identity anchors matter most where the automatic separator *loses* identity
(swaps across long spans), and the cheapest way to use them is as hard constraints in a re-solve that is
scoped to the neighbourhood of the correction.
