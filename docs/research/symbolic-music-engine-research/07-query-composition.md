# 07 · Semantic query composition (experiments E2 and E3)

**Question.** Can musicians combine explicit musical predicates such as "this motif over a different harmony" or "the same progression with a different voicing", and how can such queries compose without producing excessive false positives? This builds on V3's finding that chance matches dominate short selections and that calibration against a null model restores precision.

## 7.1 Setup

- **Pieces.** For each of the six 4/4 base passages, one long piece: the passage, its 14 transformations and 25 transformed passages from the other bases as fillers, in shuffled order (164–176 bars, about 2,400 notes each).
- **Selection.** The first 1 or 2 bars of the untransformed passage, as it sits inside the piece.
- **Ground truth.** For each segment, whether the query's relation holds between the selection and the same-length excerpt of the segment, computed from the construction specification. A hit counts as correct when it starts on the first beat of such a segment; anything else is a false hit.
- **Queries** (each an anchor predicate plus optional filters):

| Query | Anchor | Filter |
|---|---|---|
| Motif | same chromatic intervals (melody) | — |
| MotifOverDifferentHarmony | same chromatic intervals | Roman numerals over the hit ≠ selection's |
| …Robust | same | **no plausible reading** of the hit's harmony (chord alternatives × key alternatives, compared as triads) matches the selection's |
| SameProgressionDifferentVoicing | same Roman numerals over a bar-aligned window | accompaniment notes ≠ selection's (up to translation) |
| RhythmicVariant | same chromatic intervals | exact rhythm ≠ |
| ContourKeptIntervalsChanged | same contour | chromatic intervals ≠ |
| AccompanimentFunctionDifferentSurface | same accompaniment chord + bass sequence | accompaniment notes ≠ |
| SameDegreesDifferentFunction | same diatonic steps (needs key) | harmonic functions ≠ |
| …Robust | same | no plausible functional reading matches |

- **Configurations.** The unified engine with inferred keys; the unified engine with **musician-asserted keys** (one key assertion per segment, standing in for a musician confirming key regions); and two independent-tool configurations (chapter 04).
- **Null model.** Six shuffled copies of each piece, keeping the selection itself intact: melody pitches permuted within each bar for melodic anchors, accompaniment bars rotated within four-bar groups for harmonic anchors. "Chance hits per piece" is the mean number of hits in the null copies.

## 7.2 Results (unified engine)

| query | bars | architecture | true occurrences | found | false hits (at a segment start) | precision % | recall % | chance hits per piece (null) |
|---|---|---|---|---|---|---|---|---|
| Motif | 1 | unified | 60 | 60 | 1 (0) | 98 | 100 | 1.03 |
| Motif | 1 | unified + musician-asserted keys | 60 | 60 | 1 (0) | 98 | 100 |  |
| Motif | 2 | unified | 60 | 60 | 0 (0) | 100 | 100 | 0.08 |
| Motif | 2 | unified + musician-asserted keys | 60 | 60 | 0 (0) | 100 | 100 |  |
| MotifOverDifferentHarmony | 1 | unified | 8 | 8 | 18 (17) | 31 | 100 | 0.53 |
| MotifOverDifferentHarmony | 1 | unified + musician-asserted keys | 8 | 8 | 3 (2) | 73 | 100 |  |
| MotifOverDifferentHarmony | 2 | unified | 11 | 11 | 19 (19) | 37 | 100 | 0.00 |
| MotifOverDifferentHarmony | 2 | unified + musician-asserted keys | 11 | 11 | 7 (7) | 61 | 100 |  |
| SameProgressionDifferentVoicing | 1 | unified | 32 | 18 | 27 (0) | 40 | 56 | 11.92 |
| SameProgressionDifferentVoicing | 1 | unified + musician-asserted keys | 32 | 31 | 31 (0) | 50 | 97 |  |
| SameProgressionDifferentVoicing | 2 | unified | 19 | 10 | 1 (0) | 91 | 53 | 1.11 |
| SameProgressionDifferentVoicing | 2 | unified + musician-asserted keys | 19 | 15 | 0 (0) | 100 | 79 |  |
| RhythmicVariant | 1 | unified | 12 | 12 | 1 (0) | 92 | 100 | 0.53 |
| RhythmicVariant | 1 | unified + musician-asserted keys | 12 | 12 | 1 (0) | 92 | 100 |  |
| RhythmicVariant | 2 | unified | 12 | 12 | 0 (0) | 100 | 100 | 0.08 |
| RhythmicVariant | 2 | unified + musician-asserted keys | 12 | 12 | 0 (0) | 100 | 100 |  |
| ContourKeptIntervalsChanged | 1 | unified | 30 | 30 | 278 (1) | 10 | 100 | 31.36 |
| ContourKeptIntervalsChanged | 1 | unified + musician-asserted keys | 30 | 30 | 278 (1) | 10 | 100 |  |
| ContourKeptIntervalsChanged | 2 | unified | 19 | 19 | 28 (0) | 40 | 100 | 3.42 |
| ContourKeptIntervalsChanged | 2 | unified + musician-asserted keys | 19 | 19 | 28 (0) | 40 | 100 |  |
| AccompanimentFunctionDifferentSurface | 1 | unified | 12 | 12 | 16 (0) | 43 | 100 | 7.25 |
| AccompanimentFunctionDifferentSurface | 1 | unified + musician-asserted keys | 12 | 12 | 16 (0) | 43 | 100 |  |
| AccompanimentFunctionDifferentSurface | 2 | unified | 12 | 11 | 1 (0) | 92 | 92 | 1.64 |
| AccompanimentFunctionDifferentSurface | 2 | unified + musician-asserted keys | 12 | 11 | 1 (0) | 92 | 92 |  |
| SameDegreesDifferentFunction | 1 | unified | 8 | 7 | 24 (23) | 23 | 88 | 0.97 |
| SameDegreesDifferentFunction | 1 | unified + musician-asserted keys | 8 | 8 | 2 (1) | 80 | 100 |  |
| SameDegreesDifferentFunction | 2 | unified | 10 | 10 | 24 (24) | 29 | 100 | 0.14 |
| SameDegreesDifferentFunction | 2 | unified + musician-asserted keys | 10 | 10 | 3 (3) | 77 | 100 |  |
| MotifOverDifferentHarmonyRobust | 1 | unified | 8 | 7 | 14 (13) | 33 | 88 | 0.53 |
| MotifOverDifferentHarmonyRobust | 1 | unified + musician-asserted keys | 8 | 7 | 2 (1) | 78 | 88 |  |
| MotifOverDifferentHarmonyRobust | 2 | unified | 11 | 11 | 14 (14) | 44 | 100 | 0.00 |
| MotifOverDifferentHarmonyRobust | 2 | unified + musician-asserted keys | 11 | 11 | 2 (2) | 85 | 100 |  |
| SameDegreesDifferentFunctionRobust | 1 | unified | 8 | 4 | 19 (18) | 17 | 50 | 0.89 |
| SameDegreesDifferentFunctionRobust | 1 | unified + musician-asserted keys | 8 | 5 | 1 (0) | 83 | 62 |  |
| SameDegreesDifferentFunctionRobust | 2 | unified | 10 | 9 | 17 (17) | 35 | 90 | 0.11 |
| SameDegreesDifferentFunctionRobust | 2 | unified + musician-asserted keys | 10 | 10 | 0 (0) | 100 | 100 |  |

### Where the false hits come from

Columns: hits at the start of a variant of the *same* passage (the right material wrongly accepted by a filter), at the start of an unrelated passage, and mid-passage (chance configurations).

| query | bars | same passage | unrelated passage | mid-passage |
|---|---|---|---|---|
| Motif | 1 | 0 | 0 | 1 |
| Motif | 2 | 0 | 0 | 0 |
| MotifOverDifferentHarmony | 1 | 17 | 0 | 1 |
| MotifOverDifferentHarmony | 2 | 19 | 0 | 0 |
| SameProgressionDifferentVoicing | 1 | 0 | 0 | 27 |
| SameProgressionDifferentVoicing | 2 | 0 | 0 | 1 |
| RhythmicVariant | 1 | 0 | 0 | 1 |
| RhythmicVariant | 2 | 0 | 0 | 0 |
| ContourKeptIntervalsChanged | 1 | 1 | 0 | 277 |
| ContourKeptIntervalsChanged | 2 | 0 | 0 | 28 |
| AccompanimentFunctionDifferentSurface | 1 | 0 | 0 | 16 |
| AccompanimentFunctionDifferentSurface | 2 | 0 | 0 | 1 |
| SameDegreesDifferentFunction | 1 | 23 | 0 | 1 |
| SameDegreesDifferentFunction | 2 | 24 | 0 | 0 |
| MotifOverDifferentHarmonyRobust | 1 | 13 | 0 | 1 |
| MotifOverDifferentHarmonyRobust | 2 | 14 | 0 | 0 |
| SameDegreesDifferentFunctionRobust | 1 | 18 | 0 | 1 |
| SameDegreesDifferentFunctionRobust | 2 | 17 | 0 | 0 |

### The same degree query in the independent configurations

| query | bars | architecture | true occurrences | found | false hits (at a segment start) | precision % | recall % | chance hits per piece (null) |
|---|---|---|---|---|---|---|---|---|
| SameDegreesDifferentFunction | 1 | independent (own defaults) | 8 | 6 | 24 (23) | 20 | 75 |  |
| SameDegreesDifferentFunction | 1 | independent (same parameters) | 8 | 7 | 24 (23) | 23 | 88 |  |
| SameDegreesDifferentFunction | 1 | unified | 8 | 7 | 24 (23) | 23 | 88 | 0.97 |
| SameDegreesDifferentFunction | 1 | unified + musician-asserted keys | 8 | 8 | 2 (1) | 80 | 100 |  |
| SameDegreesDifferentFunction | 2 | independent (own defaults) | 10 | 8 | 25 (25) | 24 | 80 |  |
| SameDegreesDifferentFunction | 2 | independent (same parameters) | 10 | 10 | 24 (24) | 29 | 100 |  |
| SameDegreesDifferentFunction | 2 | unified | 10 | 10 | 24 (24) | 29 | 100 | 0.14 |
| SameDegreesDifferentFunction | 2 | unified + musician-asserted keys | 10 | 10 | 3 (3) | 77 | 100 |  |

## 7.3 Findings

1. **Positive anchors on exact line-level views are precise and complete** [measured]. *Motif* (2 bars) found 60/60 true occurrences with no false hits; *RhythmicVariant* 12/12 with none. The null model predicted 0.08 chance hits per piece for both, which matches.
2. **Short selections are not distinctive, and the null model says so in advance** [measured]. With a 1-bar selection, *ContourKeptIntervalsChanged* returned 278 false hits for 30 true ones (10% precision); the null model predicted 31 chance hits per piece. At 2 bars the prediction fell to 3.4 and precision rose to 40%. A rule such as "abstain when the composed predicate expects more than one chance hit per piece" would have withheld the 1-bar contour, voicing and accompaniment queries (predicted 31, 12 and 7 chance hits) and kept every 2-bar positive query. This extends V3's per-match calibration to composed predicates.
3. **Negated filters turn analysis errors into false hits, and chance calibration cannot see them** [measured]. *MotifOverDifferentHarmony* (2 bars) found all 11 true occurrences but also 19 false hits, all at the start of variants of the same passage, while the null model predicted 0.00 chance hits. These are true repeats of the motif *over the same harmony* that the harmony analyser read differently (transposed segments analysed under the previous segment's key, bass inversions, revoicings, texture changes; see the per-transformation list in `results/queries/queries.md`). A negation accepts every analysis error as a difference. *SameDegreesDifferentFunction* shows the same pattern (24 false hits, all same-passage).
4. **Robust negation helps; shared interpretations help more** [measured]. Requiring that *no plausible reading* match (chord alternatives × the top key alternatives) raised *MotifOverDifferentHarmony* from 37% to 44% precision at 2 bars. Asserting the keys raised it to 61%; both together to **85%** with full recall. *SameDegreesDifferentFunction* went from 29% to 77% with asserted keys and to **100%** with both. Key regions, not chord labels, were the dominant error source.
5. **Asserted keys also fix recall of harmonic anchors** [measured]. *SameProgressionDifferentVoicing* (2 bars) rose from 53% to 79% recall and from 91% to 100% precision, because Roman numerals in transposed segments are only equal when each segment is read in its own key.
6. **Architecture does not change detection; interpretation consistency does** [measured]. The independent tools with the engine's parameters reproduced every unified result. With each tool's own defaults (key windows of 4 bars without smoothing for the melodic tool), the degree query lost recall (8/10 vs 10/10) and the degree and harmony tools disagreed about the key for 31 of the candidates they examined. Robust negation and asserted keys cannot be expressed through tools that return only their preferred label.

## 7.4 How composed queries should work

From these results, the query layer in chapter 05 follows five rules:

1. **Every query needs a positive anchor** on a distinctive view (exact intervals, diatonic steps, rhythm, or a long enough harmonic window). Coarse views (functions, phrase function, skeleton rhythm) are filters, never anchors: they coincide between 9–31% of unrelated passages (chapter 06).
2. **Estimate chance hits for the composed predicate**, not only for the anchor, on a null model that preserves what the anchor does not test. Abstain and suggest extending the selection when the estimate is above about one hit per piece.
3. **Negations are robust by default**: "different" means different under every plausible reading. Report hits that are only different under the preferred reading in a separate "possibly different" group, as V3 recommended for "Also possible".
4. **Show which interpretation each hit relied on** (the key and chord claims), so that a musician can correct the interpretation once and have every query benefit. In this experiment one correction per segment (the key) did more for precision than any query-side technique.
5. **Scope by part and by note identity.** Predicates join on note ids; an anchor in the bass part is found in the bass part, and its notes, not its time span, are what a following edit acts on.

## Reproduce

`cd prototype && cargo run --release --bin exp_queries` (about 30 s). Full tables, per-transformation false-hit lists, timing and counters: `results/queries/queries.md`, `queries.json`.
