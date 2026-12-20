# Musician-seeded pattern discovery (E2)

Implemented on the E1 extraction workspace. Start with a known set of musical notes,
review other occurrences in the complete MIDI timeline, and extract each occurrence
you confirm into a destination track.

In W1, pattern search opens in a separately resizable dock beside the arrangement and piano roll. Selecting a result still navigates to its musical passage; opening, closing and resizing the dock preserve the current tick and pitch window. See the [reconstruction workspace guide](reconstruction-workspace.md).

## Workflow

1. Open **Part extraction** and select 3–64 pitched notes using click, Shift-click
   or a marquee. To search from a phrase you already extracted, choose its
   destination, switch to **Active track** or **All tracks**, and select it.
2. Choose **Find similar**. Search always considers the complete live pitched
   timeline, including notes that belong to other destination tracks.
3. Pick a result. The workspace focuses its time range and highlights only the
   corresponding target notes in teal, even when the chosen visibility mode would
   ordinarily hide them. Regular selection and ownership remain independent.
4. Inspect the correspondences, missing seed notes, and surrounding attacks. Use
   **Show seed**, **Audition seed**, and **Audition match** to compare the passages.
   Audition uses their actual ticks, durations and tempo map with the chosen
   playback sound. The transport stops at the end of the excerpt.
5. Adjust **Pattern variation**, reject an irrelevant result, or choose
   **Extract match to …**. The destination is the active track. A proposal with
   a note already on a different track is blocked in its entirety. Notes already
   on the destination are accounted for, and only new ownership is acquired.
   Correct an existing ownership explicitly with the ordinary extraction controls.
6. Undo or redo accepted matches using the ordinary editor history. Saving and
   reopening keeps the confirmed tracks. Closing the search or reopening the
   workspace discards its temporary results and rejections.

## Search modes and evidence

| Control                                     | Transformations                                                                                   | Development evidence                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Exact repetition                            | Onset translation, identical pitch and duration                                                   | Controlled exact baseline                                   |
| Allow transposition                         | Also a uniform chromatic pitch shift                                                              | Controlled transposed baseline                              |
| Allow timing and rhythm variation (default) | Chromatic shift, global scale, modest onset and length differences, arbitrary intervening attacks | Controlled and injected real excerpts                       |
| Experimental                                | Also one missing or semitone-altered non-anchor note for seeds of at least six notes              | Controlled positives, negative cases and null controls only |

The first two modes require identical relative onsets and durations in ticks.
Variation evaluates scale hypotheses ½, ⅔, ¾, 1, 1¼, 1⅓, 1½ and 2 with an onset
tolerance of 1/16 quarter note relative to the anchor. Three-note and single-onset
seeds use the exact-duration transposed search in the wider modes, and the UI
warns on seeds shorter than five notes or contained in one onset group.

Each result supplies the correspondence between observed note IDs, time span,
semitone shift and tested scale. It reports signed onset, duration and pitch
residuals after the transformation, missing seed IDs, and the number of other
attacks within the matched interval (with up to 128 IDs). Surrounding attacks are
context. They may be ornaments, accompaniment or other music.

An exact structure has full coverage and zero residuals under its reported
transformation. Approximate results have differing observations. The ranking
uses a heuristic similarity score from 0 to 1 with the following components.

- Coverage is the fraction of seed notes mapped to distinct target IDs.
- Pitch fit is the fraction of mapped notes with the predicted shifted pitch.
- Timing fit is one minus the mean absolute onset residual, normalized by the
  tolerance and capped per note.
- Articulation fit uses absolute duration residuals normalized by the larger of
  the scaled seed duration and 1/16 quarter, capped per note.
- Multiply coverage by the weighted sum of pitch (0.45), timing (0.35) and
  articulation (0.20). Varied results require articulation fit at least 0.55
  and overall score at least 0.75.

A score measures geometric agreement. It carries no calibrated probability of
musical identity or suitability for the destination part.

## Implementation

The [Rust matcher](../crates/voice-engine/src/midi/patterns.rs) uses the existing
[M2 timeline](structure-aware-separation/timeline.md), canonical `Event` facts,
stable IDs and its sorted pitched attack indexes. The seed is the ordered subset
of these observations. Absolute pitch, relative intervals and contour are encoded
by pitch coordinates. Relative attack offsets encode inter-onset relationships,
rhythmic proportions, simultaneity and gaps. End ticks supply articulation
evidence. No quantization is needed. Automatic voice identities, velocity and
routing impose no restrictions on pattern correspondence.

The existing [M3 detector](structure-aware-separation/figures.md) discovers
recurrences from short paths on the successor graph. Its anchor and relative
interval/time evidence motivate E2 retrieval. A user seed can be polyphonic,
noncontiguous or overlap across voice boundaries, so E2 evaluates the selected
point set directly. It does not need a graph path or a pre-existing M3 recurrence.
[M4 harmonic readings](structure-aware-separation/harmony.md) offer potential
future contextual evidence, but their competing tonal readings make reliable
diatonic matching a separate experiment. Separate MIDI V3/V4 and symbolic
engine research reports were not present in the checked-out research documents.

Candidate retrieval enumerates one anchor observation and a bounded set of
scale hypotheses, computes its shift, and queries the expected distant endpoint
with a binary search in the pitch index. A surviving hypothesis queries the other
seed points in narrow time windows. Pick the nearest available observation based
on onset and length residuals and enforce unique target IDs. Exclude source IDs
from retrieval. This allows unrelated simultaneous or intervening notes and
cross-track/channel matches. The evaluator scores the resulting correspondence,
deduplicates target sets and ranks strongest first with deterministic tie breaks.
No enumeration over note subsets is required.

The work limits are 100,000 timeline observations, 64 seed notes, 4 million
pitch-window probes, 128 observations per queried pitch window, and 100 returned
matches. Candidate storage is periodically reduced to the strongest 200 unique
sets after reaching 300. A work-limit violation returns a structured refusal.
A result cap is visibly reported. Both hosts share the M4.5 controller with
two concurrent workers, cancellation and a ten-second wall-clock allowance.
The browser sends only event observations, PPQ, meter, stable seed IDs and mode.
The frontend accepts only the latest request for the current immutable snapshot.

## Proposal lifecycle

The [proposal contract](../src/domain/midi/patternProposals.ts) stores the
algorithm version, mode, immutable project read dependency, seed IDs and
correspondence evidence. Its target IDs form the proposed write set.
Any changed note array or PPQ invalidates the ranking. When the destination or
ownership changes, acceptance preconditions are re-evaluated against live
ownership. The extraction reducer repeats the ownership and live-ID guard
atomically for the entire protected write set.

Acceptance is an ordinary, undoable E1 `assignNotes` command. It preserves
the same imported and edited note observations, and all session/export mechanics.
No suggestion, missing-note inference, or rejection enters the saved document.
The teal preview is a canvas overlay outside selection and hit testing.

## Reproducible development benchmarks

Run the benchmark against the Rust matcher used by both hosts.

```sh
cargo test --release -p chiptune-voice-engine --test pattern_discovery -- --nocapture --test-threads=1
```

[Tests](../crates/voice-engine/tests/pattern_discovery.rs) use original numeric
controls and the licensed, existing CC0 development MIDI variants (one work
family, see [provenance](../fixtures/README.md)). The controlled mixture and
multi-excerpt experiment replace generation labels with permuted opaque IDs
before search, then join them to the known correspondence table for scoring.
No reserved partition or externally sourced score annotation was used.

### Controlled passage

One seven-note seed contains a simultaneous onset group, repeated pitch,
unequal lengths, gaps and changing routing. The eight true occurrences embedded
with accompaniment comprise an identical copy, chromatic transposition, doubled
and halved rhythm, expressive onset/length jitter, ornamentation, one missing
and one altered note. An altered unrelated passage and sustained bass attacks
act as distractors.
All modes use the same eight-occurrence denominator.

| Mode         | Retrieved / 8 | Precision | Recall | Top-5 recall | Pair precision | Pair recall | False matches |
| ------------ | ------------: | --------: | -----: | -----------: | -------------: | ----------: | ------------: |
| Exact        |             1 |      100% |  12.5% |        12.5% |           100% |       12.7% |             0 |
| Transposed   |             3 |      100% |  37.5% |        37.5% |           100% |       38.2% |             0 |
| Varied       |             6 |      100% |    75% |        62.5% |           100% |       76.4% |             0 |
| Experimental |             8 |      100% |   100% |        62.5% |           100% |        100% |             0 |

Retrieval precision measures fully correct occurrence correspondences. Pair
recall uses 55 reference pairs (the missing note has no target). These are
development results from one controlled pattern family. A separate experiment
returned zero of four constructed reordered, multi-interval diatonic,
off-grid 1.13× scale and missing-anchor copies, even in experimental mode.

### Real music and chance matches

- The combined CC0 fixture plus one injected exact double-duration excerpt
  (1,238 notes) found it at rank 1 of 1 in 1.10 ms.
- Twelve seven-note excerpts sampled deterministically from the separate-track
  variant, then injected with transposition, ½×/1×/2× scaling and, in six cases,
  small timing variation, gave **12/12 complete retrieval**, **7/12 top-five
  retrieval**, and 84/84 best correspondence pairs. There were 70 returned
  candidates overall, including 58 unlabelled results. Mean search was 2.65 ms.
  Natural candidates have no independent labels, so their precision is unknown.
- On the unmodified combined fixture, twelve queries each of length 3, 5 and 7
  had zero literal transposed repetitions according to the independent exact
  multiset oracle. The transposed baseline also found zero. Varied search
  returned 0, 7 and 5 candidates respectively. A pitch-rotated null seed per
  query returned 1, 0 and 0 candidates, the same in experimental mode.
- An intentionally repetitive three-note pulse yielded 75 identical structural
  occurrences among 80 attacks in a null passage. A longer unrelated seed
  returned no matches. This demonstrates why a perfect match can be ambiguous
  and why the short-seed warning matters.

The null controls are illustrative, insufficient for chance-match calibration.
There is no estimate of general musical precision from the real passages.

### Performance and memory

Windows release build, seven-note seed. Each synthetic dense case contains 14
seed/target observations plus the specified random background. Single-run
index and search wall times from the isolated test processes; peak working set
is the observed entire Rust test process, sampled through Windows
`System.Diagnostics.Process.PeakWorkingSet64`, including fixture construction
and indexing. Results exclude frontend transport and rendering.

|  Notes | Background attacks per onset | Index ms | Search ms |  Probes | Target rank / returned |   Peak working set |
| -----: | ---------------------------: | -------: | --------: | ------: | ---------------------: | -----------------: |
|  1,014 |                            8 |     0.44 |      0.74 |   8,488 |                    1/1 |           5.16 MiB |
| 10,014 |                            8 |     4.68 |      9.50 |  84,331 |                    1/1 |           8.81 MiB |
| 50,014 |                            8 |    22.00 |     56.30 | 421,636 |                    1/1 |          20.96 MiB |
| 10,014 |                            1 |     8.18 |      8.46 |  80,558 |                    1/1 |       See next row |
| 10,014 |                           32 |     3.39 |     11.04 |  95,192 |                    1/1 | 15.59 MiB combined |

For independent memory measurement, execute the compiled release test binary
with `--exact dense_1000 --nocapture` (or `dense_10000`, `dense_50000`,
`dense_polyphony`). On Linux, if present, `/usr/bin/time -v` reports peak RSS.
The tests also print the inline Event storage lower bound and index probe count.

The real-browser Playwright suite also searches a 10,012-note synthetic import.
Clicking **Find similar** through the first exact transposed result rendering
took 358–420 ms across two runs on the same Windows development machine,
including HTTP transport and frontend rendering.

## Limits and E3 starting points

- Missing or substituted anchor notes, nonuniform scaling, larger timing
  deviations, reordered fragments, and general diatonic transformations remain
  unsupported. Experimental matches require particularly careful review.
- Very short or common repeated motifs can coincide. Ambiguous identical
  unisons and nearby same-pitch candidates use a deterministic nearest-note
  choice; the musician should inspect ownership and correspondence.
- The matcher currently searches pitched events and rejects percussion seeds.
  Harmonic context, routing and dynamic accent evidence are possible future
  discriminators, subject to independent validation.
- The real-browser scenario exercises search, evidence, visible teal preview,
  audition scheduling (isolated pitches and onset gaps), rejection, protected
  acceptance, undo/redo, persistence and independent note-content export
  comparison. Listening and actual native
  window usability remain [manual acceptance cases](MANUAL_TEST_CASES.md).
- E3 can build a reviewed batch queue on these proposal sets. Preserve the
  distinction between suggested and confirmed relationships, expose competing
  overlapping occurrences, and revalidate the complete ownership write set
  before applying a reviewed batch. First add independent musical annotation,
  more varied seed families and rank/ambiguity evaluation to determine where
  reviewing multiple occurrences saves actual correction time.
