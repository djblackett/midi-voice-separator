# Transcription robustness and timing evidence · T0/T1

2026-12-19 · Windows CPU · base 2b29016 ·
[Reproduce](../../evaluation/robustness/README.md) · [Prior criteria](timing-gates.md) ·
[Roadmap](roadmap.md) · [M1.5 and M5A](real-music.md)

**Build M5B as an offline comparator that takes an explicit graph.** Keep
strict M2 as the control. Test the bounded additions alongside simple copy-only
preprocessing and proportional overlap. The bounded graph rescues most small
boundary losses. It misses the incremental-benefit gate and cannot establish
better separation. No timing rule is ready to become a default.

## T0 · Replay and audit

The supplied V2 study used the earlier 5848df6 lab. The
[curves](timing/curves.csv) reproduce its piece-macro conditional scores.
All 49,600 B, 28,800 B2 and 1,760 C rows matched as multisets. Three
log-duration profile fields differed by at most 6 × 10⁻¹⁷. All 44 profiles
matched at 12 decimals. The V2 “test” works are already exposed development
data. No sampling from the [reserved families](transcription.md#reservation-and-confirmation)
or inference from labels. Nothing here estimates human agreement.

### Controlled perturbations

The 160 scores include 60 chorales, 61 and 37 early vocal works from two
collections and two quartet movements. At 480 PPQ and 120 quarters/minute,
one millisecond is 0.96 ticks. B runs clean, eight families at four levels
and two replicates of three mixtures. B2 adds 2 and 5 ms jitter and grid
controls. SHA-256 seeds include work ID, error kind, level and replicate.
A level reused across mixtures reuses a random stream. Most conditions have
only one realization. Rates below are percentages, rounded. Combined examples
use replicate zero.

| Global/Balanced | Raw link F1 / membership |        Trim |        Snap | Snap then trim |
| --------------- | -----------------------: | ----------: | ----------: | -------------: |
| Clean           |              86.2 / 77.8 | 86.1 / 77.7 | 85.3 / 76.2 |    85.3 / 76.3 |
| Onset σ 2 ms    |              45.5 / 41.5 | 76.7 / 65.4 | 83.2 / 74.7 |    83.2 / 74.8 |
| Onset σ 20 ms   |              39.5 / 40.1 | 75.6 / 64.6 | 82.4 / 73.9 |    82.8 / 74.5 |
| Onset σ 80 ms   |              38.6 / 39.9 | 70.2 / 57.6 | 55.9 / 45.5 |    72.7 / 61.0 |

- The generator first merges eligible repeated pitches within 60 ms in
  the same part, deletes observations and splits selected notes longer than
  50 ms at 30–70% with a 0–10 ms gap. A split can leave less than 20 ms.
  Then come log-normal duration scaling (natural log), uniform positive bleed
  between half and 1.5 times nominal, Gaussian onset jitter with fixed ends,
  octave errors and short, mostly harmonic ghosts. Clipping where invoked
  changes negative starts, very short durations and extreme pitches. Neither
  the marginals nor the independence assumptions are a transcriber model.
- Rounding and adjacent same-pitch truncation happen on evaluation copies,
  even for “raw”. Equal attacks can acquire identical releases and remain
  duplicated. This reduces some artificial overlap. The single-track SMF
  round trip still changes some multisets. V2 drops **2,180 B and 76 B2
  system rows** (545 and 19 four-mode inputs). Cover scores can include
  them. Compare scored counts before attributing a difference to the model.
- Trim takes the first later attack within five semitones strictly inside the
  last 144 ticks. Snapping rounds both endpoints to 120 ticks with ties to
  even, enforces one cell minimum and repeats same-pitch rendering. These
  controls can destroy ornaments, shorten held notes or create unisons.
  They are isolated copies and never reach playback or persistence.
- Historical scoring drops duplicate raw keys, bridges missing notes and
  ghosts, collapses consecutive fragments and uses the earliest fragment for
  rectangular maximum-overlap membership. The projection can hide errors.
  Transformed duplicates can still inherit arbitrary labels by position.
  The SciPy controls preserve historical row order for tie replay, which can
  reflect part order. They receive only five observable fields. Treat those
  tie results as historical diagnostics. New graph runs canonicalize first.
- The soft cover starts at **strictly more** than half the observed duration,
  requires a later end and charges 0.5 for any overlap. Its four-group
  horizon also moves earlier, changing the search space. Under 25 ms bleed
  it scores 85.5 F1 but only 39.1 membership. The strict cover scores 19.7
  and 12.7. This is the same local versus whole-voice problem as M5A.
  Counting only link F1 would hide fragmentation.

For example, the clean Global mean covers 152 pieces and the 25 ms bleed
mean covers 147. Its F1 falls to 16.0% and membership to 37.2%. On mild
combined errors raw Global scores 28.4% / 36.8% (157 pieces). Snap then
trim reaches 68.2% / 53.1% and Contig reaches 71.7% / 44.7% (160 each).
These comparisons mix a change in support with changes in performance.
At 20% ghosts, Contig still scores 87.2% F1 but only 57.1% membership,
with 26 of 160 inputs omitted. Global reaches 73.1% / 53.2%. At 20%
deletions Global reaches 78.8% / 74.2%, and at 20% splits 86.2% / 77.3%.
At 12% octaves it falls to 68.6% / 58.7%. The V2 claims of immunity to
ghost notes and a universal threshold at zero go beyond the finite,
projected measurements.

### Audio-derived observations

The additive renderer regenerated all 22 paired, first-48-quarter excerpts
in memory. Local concatenated PCM SHA-256 was
`62473faa378f2219376bf91e85d66d6a97859fef100644d1dfb77a802a5ecb9b`.
No archived PCM comparison was available. Python 3.11, Basic Pitch and
ONNX Runtime were unavailable. We used the digest-checked archived Basic
Pitch 0.4.0 output and verified every clipped reference against M1.5.
These are actual model observations from synthetic mixtures at known tempo.
There are no field recordings, pedal labels or Melodyne measurements.

[Alignment counts](timing/audio.csv) use 3,118 reference notes per timbre.
Exact-pitch one-to-one matching minimizes onset distance within 50 ms,
then allows ±12 or ±24 on remaining notes. Fragment assignment uses the
first matched transcription pitch inside a reference span after its first
50 ms. Merges use the previous same-pitch reference within the part, possibly
skipping intervening pitches. Harmonic ghosts are inferred from sounding
reference pitches. These are alignment hypotheses. Ties and unison identities
need independent review. No latency correction was fitted.

| Pooled note diagnostic                                  |                 Piano |                 Choir |
| ------------------------------------------------------- | --------------------: | --------------------: |
| Transcribed notes                                       |                 4,801 |                 3,590 |
| Exact onset matches at 25 / 50 / 100 ms                 | 3,048 / 3,056 / 3,056 | 3,035 / 3,046 / 3,048 |
| Onset F1 at 50 ms                                       |                  77.2 |                  90.8 |
| With offset within max(50 ms, 20% duration), F1         |                  61.8 |                  71.3 |
| Octaves / fragments / merged / missing                  |     36 / 245 / 2 / 24 |     7 / 212 / 11 / 54 |
| Harmonic / other ghosts                                 |             797 / 667 |             213 / 112 |
| Mean excerpt share of detected legato pairs overlapping |                   33% |                   48% |

The independent onset and onset-plus-offset counts maximize cardinality.
49 observations per timbre have multiple eligible references at 50 ms.
Nearly 98% reference coverage coexists with substantially lower precision.
Median excerpt median absolute onset errors were 3.9 and 4.4 ms. Mean
within-excerpt log2 duration standard deviations were 0.38 and 0.35.
Do not compare those directly to B's natural-log levels.

| Global/Balanced, raw       |    Clean L0 | Detected at true timing and pitch L1 | Observed timing L2 |     Full L3 |
| -------------------------- | ----------: | -----------------------------------: | -----------------: | ----------: |
| Piano link F1 / membership | 90.3 / 85.6 |                          90.3 / 85.1 |        48.6 / 52.9 | 45.2 / 48.0 |
| Choir link F1 / membership | 90.3 / 85.6 |                          89.4 / 83.3 |        39.3 / 46.6 | 36.7 / 44.7 |

L1 removes missing and merged notes. L2 changes boundaries on that subset.
L3 also changes pitches, introduces fragments and ghosts, and can change
the mask. These are conditional contrasts with interactions. They do not
isolate causal effects or show that missing notes are harmless.

## T1 · Model and interface

[View](../../crates/voice-engine/src/midi/timeline/observations.rs) borrows
the canonical M2 timeline and indexes by the same event indices. Original
IDs, tracks, onset and end ticks, duration, pitch, velocity, tempo and
meter stay untouched. Supply a reliable tempo map. Empty or pre-first
segments use 500,000 µs per quarter. Duplicate identical changes coalesce
on a copy. Conflicts, zero rates and out-of-budget inputs fail.

- Physical time integrates across all tempo changes with integer µs × PPQ.
  Beat-relative time uses M2 reduced quarters and its separate meter position.
  Each boundary also has a free reading and nearest cells at 2, 3, 4 and 6
  subdivisions per quarter. Signed tick residuals have the subdivision as
  denominator. Halfway cells round upward. Start and release alternatives
  can differ. A coarse reading can collapse an ornament. These hypotheses
  are descriptive, with no winning grid or calibrated probability.
- Strict compatibility requires pitched notes, strictly increasing attacks
  and nonnegative gap. The experimental overlap policies also require a
  later release. They compare 150 ms, the elapsed last ¼ quarter (floor
  to whole ticks), half physical duration, and the minimum of all three.
  Half-duration alone can accept a full second of overlap in a four-second
  pad. Keep it as a stress ablation. Its inclusive midpoint differs from B's
  exact comparator, as do the retrieval routes and horizon.
- For bounded allowance A, release shortening R = A − min(20 ms, A/5).
  Onsets may move ±20 ms. Releases range from observed end − R to end
  - 20 ms. Clamp times to zero and retain duration at least observed
    duration − R (at least one scaled unit for positive spans). Other
    policies use no attack shift and R = A. Thus the half-duration control
    explicitly tests the V2 interval. The overlap cap still applies.
- Return signed physical gap, attack distance, cap, attack proximity,
  release order and class. Incompatible edges have no finite penalty.
  Strict edges cost zero, even when the close-attack flag is set.
  A feasible overlap is ambiguous when attacks are within 40 ms, when the
  second onset must move later, or when overlap exceeds a third of duration.
  Otherwise it is plausible. Overlap costs 1 + floor(1000 × overlap/A),
  plus 500 for ambiguity. The observations cannot decide between genuine
  legato, bleed and a different voice. Equal onsets never become a sequence.
- The continuous interval check propagates the earliest legal start and
  release. Later choices can only delay the suffix. With 200 ms notes at
  0, 105 and 210 ms the middle note needs 120 ms between 120 and 230.
  Both pairs fit separately. The path fails. A future solver choosing grid
  cells must also validate the chosen discrete reading for each shared note.
  Continuous feasibility alone supplies no such witness.

The original strict graph is a fully preserved prefix. On each source inspect
at most 32 earlier-than-release targets backwards from release, stop beyond
the allowance, rank compatible overlaps by penalty + 100 × semitone distance,
break ties by M2 index, keep four. This is a retrieval heuristic. Dense ties
can exhaust the window. Expose the ordered strict rows, additions with evidence,
target iteration, direct compatibility and whole-path check separately.
The view costs O(T log T + N log(T+1)) for T tempo changes and N notes.
Extra retrieval uses O(N log N) time and O(N) space with fixed caps.
No UI, host command, session format, assignment mode or optimizer is involved.

### Retrieval measurements

[Full counts and costs](timing/retrieval.csv) use pooled original directed
adjacencies. Each reference endpoint must have one observation, unique in
the raw rendering. Never bridge a missing or split note. Treat new control
collisions as unrecovered, also report common support across copies. The
blind graph lab bypasses SMF readback, retaining all 498 M1.5 inputs,
including the nine quarantined for the historical MIDI pipeline.
The table gives conditional recall in percent. M2 and copy controls use
degree 12. Bounded adds up to four. Bounded12 prioritizes additions and
truncates to the same maximum of 12. Actual counts differ.

| Input             |    M2 |  Trim |  Snap |  Both | 150 ms |  Beat |  Half | Bounded | Bounded12 |
| ----------------- | ----: | ----: | ----: | ----: | -----: | ----: | ----: | ------: | --------: |
| Development clean | 98.93 | 98.93 | 98.50 | 98.50 |  98.93 | 98.93 | 98.93 |   98.93 |     98.93 |
| B onset 10 ms     | 62.61 | 94.07 | 85.91 | 85.93 |  95.77 | 95.77 | 95.77 |   95.77 |     95.77 |
| B onset 80 ms     | 60.74 | 90.72 | 75.71 | 87.84 |  92.59 | 90.70 | 93.37 |   90.07 |     90.07 |
| B bleed 25 ms     | 28.15 | 93.07 | 94.37 | 94.38 |  98.43 | 98.43 | 98.42 |   98.43 |     98.33 |
| B bleed 100 ms    | 28.06 | 92.73 | 35.50 | 92.48 |  98.19 | 81.19 | 97.47 |   80.80 |     80.72 |
| B bleed 200 ms    | 27.89 | 44.43 | 26.53 | 55.15 |  46.35 | 37.64 | 93.72 |   37.51 |     37.50 |
| B duration σ 0.5  | 62.46 | 74.96 | 67.65 | 76.11 |  75.64 | 73.96 | 89.40 |   73.94 |     73.92 |
| B combined mild   | 46.42 | 87.27 | 68.47 | 81.65 |  89.15 | 87.21 | 94.62 |   87.15 |     87.14 |
| B moderate        | 44.49 | 72.23 | 53.44 | 69.51 |  74.68 | 71.62 | 91.99 |   71.20 |     71.20 |
| B severe          | 37.65 | 55.54 | 42.91 | 55.58 |  58.48 | 55.56 | 79.44 |   55.07 |     55.07 |
| C full piano      | 60.78 | 96.13 | 85.40 | 97.56 |  97.87 | 96.52 | 98.37 |   96.52 |     96.52 |
| C full choir      | 49.81 | 95.97 | 77.66 | 97.40 |  97.71 | 95.00 | 98.72 |   95.00 |     95.00 |

**Decision.** Bounded passed the clean, extra-edge, 25 ms and 90% C
gates. It missed 98% at 10 ms jitter, 90% mild, 98% C and the two-point
increment over preprocessing. On common mild support, snap then trim gets
93.06% versus 89.21% bounded. On all original links including missing
endpoints, bounded mild drops to 72.94%, piano to 82.39% and choir to
80.93%. No evidence warrants selecting this complexity as a general rule.
Grid alternatives were never used for ranking. The result measures
availability under interval compatibility, without crediting untested
rhythmic inference.

- Of 50,774 artificially overlapping eligible forward B links under 25 ms
  bleed, bounded retrieved 50,768. At 20 ms jitter, among attacks observed
  within 40 ms but strictly ordered, retrieval rose from 32 to 108 of 151.
  Twelve more links had tied or reversed onsets. At 80 ms those figures
  were 154 to 199 of 542 and 635 tied or reversed. No forced reorder.
- The 36 collapsed synthetic trials recovered 494/495 clean links,
  242/242 bleed overlaps and 106/108 jitter overlaps. Mild bounded recall
  was 97.34% versus 98.45% for both copy transforms. Clean development
  re-entry after at least four quarters stayed at 588/1,993. Both full C
  timbres missed every such return (six and seven). Changing the overlap
  rule cannot repair a missing distant route.
- Of 2,583 eligible piano links, 1,570 are present in M2. Global selects
  1,055 of those and one absent link. Of 2,578 choir links, it selects
  910 of 1,284 present and none absent. Global has its own search space.
  This cross-tabulation diagnoses missed opportunities, without attributing
  its decisions to M2. Direct, unbridged F1 against all original links and
  all predicted links is 27.65% and 28.22%. Compare with the survivor
  projection above. No solver selected from the new graph in T1.
- Extra non-reference candidates per note were 0.003 clean, 1.472 at 25 ms
  bleed, 0.858 mild and 0.933/1.086 on full C. This upper count includes
  unknown endpoints. On known endpoints only, bleed added 97,683 false
  edges. Clean half-duration alone added 20,021 known false edges versus
  bounded's 428. The held-chord test rejects all internal attacks under
  bounded. Close independent attacks can still receive ambiguous edges.
- On 80,424 notes at 25 ms bleed, density rose from 3.02% to 3.58% of
  unordered pairs. Strict retrieval took 86 ms and view plus bounded graph
  118 ms summed across pieces. Mild rose from 10.24 to 11.45 edges per
  note and 65 to 80 ms. The clean 173,072-note pool took 214 and 219 ms.
  Single release runs under concurrent load exclude M2 construction, IPC,
  copies and scoring. Cache order and scheduling limit speed comparisons.

CSV fields include original and eligible counts, hits, common support and
hits, masked observations, edges, possible pairs, known false edges,
non-reference upper counts, ambiguous additions, group counts and their
hits, and summed graph nanoseconds. Order counts tied or reversed attacks.
Bounded12 reuses bounded construction cost. Groups can intersect.

### Independent controls

[Eight explicit cases](timing/controls.csv) bypass same-pitch truncation.
Bounded retains all 13 required links and rejects all 16 forbidden links.
Strict M2 retains five required links. Snap then trim retains eleven,
collapsing both grace-note transitions. All four mixed triplet and binary
links survive the simple trim and bounded policies. Half-duration admits
three forbidden transitions from the held chord to the moving melody.
Bounded keeps both rolled-chord or ornament readings as ambiguous. It
also keeps the genuine-legato or bleed link as plausible. Its class
describes feasibility, leaving the musical question open. See the
[Rust controls](../../crates/voice-engine/tests/observations.rs) for the
spanning tempo change, signed residuals and contradictory path.

### Dependencies and next use

- M2 onset groups, release sweep, phase and occupancy use exact ticks.
  Keep the strict index. Consumers can explicitly choose a candidate graph
  and annotate its edges. A DAW can build a view without an editor project.
- M3 uses onset groups, strict successor strands and binned timing with
  residual tolerances. Test alternative boundaries on repeated figures
  while keeping the same event IDs and controlling for extra search.
- M4 occupancy, lowest pitch and span boundaries follow exact changes.
  Compare sustained and shortened occupancy near changes and validate
  resolution order separately. Preserve the observed harmony analysis.
- In `voice_assignment.rs`, Greedy and Global test availability against
  previous ends. Contig sweeps exact releases and arrivals, continuing on
  equal counts. Frontend overlap diagnostics and correction, export and
  playback describe literal events. None consumes this experiment.
- M5B should optimize supplied forward edges exactly for its additive cost,
  verify small cases by enumeration, and flag incompatible joint timing.
  T2 should compare graph choice, evidence costs and rhythmic constraints
  separately. M5C needs identity-preserving alternatives across rests.
  M5D should use frozen structure only on equal candidate pools. M6 can
  group multiple streams into polyphonic parts and test alternative role
  readings. A gain on these scores cannot establish functional part quality.
