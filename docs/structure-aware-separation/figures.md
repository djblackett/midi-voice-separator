# M3 · Recurring musical figures

2026-12-19 · [Proposal](README.md) · [Protocol](evaluation.md) · [M2 graph](timeline.md) · [Gates](roadmap.md)

**Keep figure evidence diagnostic.** The detector found 88 of 98 labelled occurrences
in two views of 44 synthetic passages. When collapse actually removed routing information,
only 9 of 11 predictions were correct. A pair of different source constructions can produce
identical observations. No independent works, musician annotations, assignment gains or
calibrated confidence are established here. Proceed to M4 independently and keep the
M1 annotation pilot open.

## Engine contract

The [Rust module](../../crates/voice-engine/src/midi/figures/mod.rs) requires only
a validated M2 timeline. A DAW can construct one from its own events and signature map.

```rust
let timeline = Timeline::new("take", ppq, events, signatures)?;
let analysis = figures::recognize(&timeline);
for figure in &analysis.figures {
    for occurrence in &figure.occurrences {
        for &(original, copy) in &occurrence.pairs {
            let from = &timeline.events()[original].id;
            let to = &timeline.events()[copy].id;
            // Resolve both IDs in this document revision.
        }
    }
}
```

Results carry the document key and detector version. Keep the immutable timeline with
its results. Indices refer to canonical events in that revision only. Occurrences give
half-open ticks, meter and beat phase, time offset, signed pitch transfer where applicable,
all selected attacks and ordered note pairs from the first statement. Unpaired attacks
remain visible. A cycle is one occurrence with internal correspondence in its evidence.
A single primary type avoids giving the same statement separate melody and rhythm credit.

Neither host invokes this analysis. It reads no voices, labels, editor state or locks.
No change to import, separation, selection, repeat propagation, persistence or export.
A recurrence across sources need not imply the same voice. Even identical note pairs
do not authorize automatic edits.

## Detector v1

All arithmetic uses ticks and integer PPQ products. Both searches use the unchanged
degree-seven graph. Each step goes strictly forward at or after release. Skip
zero-duration events and channel 10 as path members. The graph can still spend
retrieval capacity on intervening events.

### Rhythmic and melodic recurrence

1. [Build one strand](../../crates/voice-engine/src/midi/figures/recurrence.rs) of up to
   12 attacks per anchor. Prefer small gaps, pitch proximity and same channel. Minimize
   `64 × gap + PPQ × (absolute motion + 10 × channel change)`, then target index.
   Permit at most a quarter of silence inside the strand. A separate recurrence
   index bridges any distance **between** statements without needing a successor.
2. Index the first signed interval and first inter-onset time rounded to 1/16 of a
   quarter. Query either key plus adjacent timing bins at any meter phase. Keep the
   latest eight anchors per bucket. Deduplicate and compare in chronological order.
   The first four events must fit before the new statement. No self-overlapping copies.
3. Hold the first-onset translation fixed and compare relative attack times within
   1/32 quarter. Skip the earlier unmatched attack once on either side, charging an
   edit only if alignment resumes. Require four pairs, or five with an edit.
   Stop at a second mismatch. An unmatched attack could be decoration or omission.
   The detector cannot resolve intent. Equal signed transfer on every pair makes
   this melodic, including zero transfer. Otherwise test rhythm alone.
4. Require either a turning contour with at least three different signed steps and
   uniform transfer, or at least five pairs, three distinct timing bins and all but
   one duration within 1/16 quarter. On a plain pulse require the turning contour
   and five pairs. Reject frequent track/channel switches (at least half the note
   count) or odd/even registers separated by an octave throughout. Inter-onset
   deltas, rests and intervals describe the aligned reference attacks.
5. Promote to ostinato only with three adjacent, pitch-stable, unedited statements.
   Check the third against twice the lag within the same tolerance. The second and
   third must fit in one strand. A repeated rhythm at new pitches can remain useful
   without a repeated bass claim.

Rank rhythms, melodies and ostinatos from bases 20, 40 and 90. Add five per matched
pair, one per duration match, one per distinct time bin and one for equal metrical
position. Subtract six per edit and the floor of 128 times the maximum timing error
in quarters. Counts use the first pair of statements, with the third included in
maximum error. Meter is a weak tie preference. These are engineering priorities.

### Pitch-class cycles

[Search](../../crates/voice-engine/src/midi/figures/cycles.rs) from every pitched anchor
with up to four paths per depth through 12 attacks. Limit duration and onset step
to one quarter each. Allow deviation up to a sixth of the initial pulse. Check partial
compatibility with periods 2–4 once a repeat is due. Rank paths by cumulative
`64 × gap + 128 × pulse error + PPQ × (absolute motion + 8 × channel change)`
then by canonical path. This can skip unrelated attacks on the very same channel.

Require six attacks and at least two cycles of the smallest matching period, three
or more distinct pitch classes and a span of at most 24 semitones. Octave changes
are allowed. One class supplies pulse evidence only and two are treated as potential
tremolo. Cycle support starts at 100 plus five per attack minus the floored pulse
error fraction times 24. A separate continuity indicator is zero with routing
switches or wide alternating registers, 20 with simultaneous attacks or a pulse
slower than an eighth, otherwise 50. None certifies one line. Retain a broken-chord
or independent-stream interpretation. There is no harmonic root or voice prediction.

### Limits and inspection

Keep the strongest cycle per start and recurrence per later anchor, first on ties.
Sort by decreasing support, kind in declaration order and first canonical index.
Greedily suppress proposals sharing any accepted attack. This drops rotations and
can hide real nested motifs. Disjoint simultaneous paths may coexist. Report the
first competing proposal attributed to each winner, including its occurrence maps,
alongside a qualitative rival. Rejection counts include repeated windows. One witness
per reason identifies sample notes or anchors. A missing retrieval has no score.

With graph degree seven, at most 28 extensions per cycle depth and 32 bucket entries
per recurrence lookup are examined. Fixed-length windows, bounded probes and ordered
indices keep time O(N log N) and storage O(N) including proposals. Diagnostics count
extensions, path and local pruning, bucket hits and evictions, comparisons, windows
and final overlap losses. The optional `inspect` visitor streams windows before final
support filtering. The lab materializes them only for cases of at most 256 notes.

## Reproduce offline

From the checkout root with installed locked npm dependencies, cached Rust crates,
Node 22+ and Python 3.12+ with assertions enabled, run

```sh
cargo build --release --locked --offline --example separation_lab
python -B evaluation/test_figures.py
python -B evaluation/figures.py
```

Use the [M0/M1](results.md) and [M2](timeline.md) commands for the regression baseline.
The [lab](../../crates/voice-engine/examples/separation_lab/figures.rs) reparses the
M1 in-memory SMF representation. Only sorted event tuples enter Rust. The scorer checks
the full event multiset, requires unique identities and reruns reversed serialization
input. The [control runner](../../scripts/figure-controls.mjs) uses installed Vite in
middleware mode to execute the original editor bar and channel-cycle functions directly
on the same parsed events. It receives no labels. No browser, external service or
audio device is needed.

[References](../../evaluation/figure_cases.py) are original, deterministic development
material in 14 families. The first 34 passages preceded implementation. Ten further
stress examples were specified after the first run. A duplicate collapsed unison
in the dense test was changed before scoring to make its event map unambiguous.
All passages use 480 PPQ, implicit 4/4, a single track and explicit ticks. Keep the
channel view and fold melodic channels to zero in the collapsed view. Preserve drums.
No random seed, validation split or sealed test. Manifest SHA-256 under the M1 digest
convention is `5183f03d0a3ec48de0d1d7e95d02b400244310c9aba4dbd807d644e53eda365a`.

[Scoring](../../evaluation/figures.py) writes `target/figures.json` with per-case
references, candidates, edges, hypotheses, controls, metrics and resource samples.
The release tests pin deterministic outputs separately from timings. Each of 27
positive, 15 negative and two ambiguous passages appears twice. Exclude the four
ambiguous views from accuracy while retaining their control checks. Match occurrences
one-to-one by note-set Jaccard ≥ 0.75, maximizing count then summed overlap.
Coverage uses distinct typed windows after path generation and initial alignment
or cycle search, before final filtering and competition. It is an upper bound,
since windows need not belong to the same hypothesis. Check exact offset, semitones
(or absent transfer for rhythm), ordered correspondence and cycle period separately
on matches. Occurrence credit alone does not certify the transformation.

## Results and gates

| Primary type | Gold | Retrieved | Predicted | Hits | Precision | Recall | Family macro P / R |
| ------------ | ---: | --------: | --------: | ---: | --------: | -----: | -----------------: |
| Melody       |   40 |        36 |        38 |   36 |     94.7% |  90.0% |       98.1 / 80.0% |
| Rhythm only  |   16 |        16 |        12 |   12 |      100% |  75.0% |        100 / 83.3% |
| Ostinato     |   24 |        24 |        24 |   24 |      100% |   100% |         100 / 100% |
| Arpeggio     |   18 |        16 |        16 |   16 |      100% |  88.9% |        100 / 93.3% |

Family means average defined passage-view ratios within families first. Empty
denominators are unavailable. Pooled coverage was 92/98, precision 88/90 and recall
88/98. All 40 matched transfers (18 melodic, six rhythmic, 16 ostinato) had the
expected offsets, pitch relation and exact pair lists. All 16 matched periods were
correct. Missing occurrences remain misses. The views are correlated and many are
identical. These percentages do not estimate performance on independent music.

- **Exact control gate passed.** All 88 bar checks (eight positive) and 88 cycle
  checks (15 positive) matched their own definitions including members and periods.
  For example, the editor intentionally accepts two-pitch cycles and identical
  drum bars. These need not be positives for the new task.
- **Provisional 90% precision / 60% recall.** Each type clears both on pooled
  synthetic data. When only genuinely changed routing views are counted, type-blind
  M3 precision falls to 9/11 (81.8%) with recall 9/10. No assignment eligibility.
- **Ten-point recall comparison.** On collapsed arpeggios, raw exact cycles hit
  3/9 with 3/5 precision. Restricting those same outputs to three or more classes
  gives 3/9 at 3/3 precision. M3 hits 8/9 at 8/8 precision, a 55.6 point recall gain
  at the floor on this exploratory, target-matched comparison. Both raw and filtered
  controls are reported because the latter excludes tremolos.
- Across all collapsed figures the type-blind union of editor bars and cycles gets
  7/49 at 7/13 precision versus 44/49 at 44/46 for M3. On transposed positives M3
  hits 24/28 with 24 predictions. The exact controls return none, so their precision
  is undefined. Neither raw comparison establishes a matched-precision gain.
  The annotated validation gate remains open for **every** detector.

### Examples and errors

- In `turn`, the six-note shape returns 1,680 ticks later and two semitones higher.
  The map is 0→6, 1→7, 2→9, 3→10, 4→11, 5→12. Attack 8 is unpaired. Support 74
  beats a shorter four-pair suffix at 67. In `lost` the reference attack at index 2
  is unpaired instead. In `down-jitter` a −8 transfer survives six ticks of error.
- `new-pitches` keeps the 120, 240, 90, 150, 240 onset spacings with no common
  transposition. `under-lead` recovers a five-note ground every 960 ticks.
  The collapsed `held-and-staggered` path uses indices 1, 2, 4, 5, 6, 8, 9, 11, 12.
  The 0–4–7 class cycle scores 145 with continuity only 20.
- Both false positives are the two collapsed `interlocked` statements. The resulting
  events are identical to `literal`. Channel-preserving inputs allow rejection.
  Zero accepted figures on plain pulses, tremolo, alternating bass/lead, widely split
  streams and parallel block motion. In ambiguous `braid` three independent streams
  reproduce a triad cycle. Continuity rises from zero to 50 after collapse even
  though authorship has not changed. The ambiguous trill is withheld in both views.
- M2 retained 484/488 internal reference steps. Both views of `cluster` lack 8→9
  and 16→18 at degree seven. Both `rest-inside` views have the required graph edges,
  but the strand stops at the 650-tick gap. Both `two-lengths` views reach alignment
  and fail the three-bin test. These account for all ten missed occurrences.
  The separate [M2 rest-leap](timeline.md) probe still loses 0→41 before degree
  pruning. Keep gathering independent re-entry cases before altering retrieval.

### Sensitivity to spacing

As a separate development probe, permute the five inter-onset gaps of the second
statement in `up` and `new-pitches`. Preserve the endpoints, note count, pitch
order, durations and multiset of spacings. Two equal gaps give 59 distinct changes
per passage after excluding the original order. Five transposed probes and two
changed-pitch probes still produce figures. All seven preserve four- or five-note
fragments. None reproduces the complete six-note result. For example, swapping
only the final two gaps leaves the first four attacks intact. These probes test
sensitivity and are excluded from the labelled precision denominator.

## Release resources

Windows x64, Rust 1.90.0, Python 3.13.1, single-threaded analysis, no affinity or
memory limit enforced. Other tests were running. Each child measures projection,
graph and figure search, excluding import, process startup and JSON encoding. Cold
is the first run, warm p95 uses nearest rank over 30 fixture runs or three stress
runs (maximum). Verify identical serialized results each time. Peak working set is
the entire process including input and serialization. Bytes describe the compact
analysis JSON only. No new host payload or interactive timing was measured.

| Input             | Extensions | Comparisons | Figures | Cold ms | Warm p95 ms | Peak KiB |  Bytes |
| ----------------- | ---------: | ----------: | ------: | ------: | ----------: | -------: | -----: |
| Combined 1,231    |     161738 |       14982 |      14 |   6.106 |       6.849 |     7344 |  17316 |
| Separate 3,770    |     569911 |       16768 |      41 |  20.812 |      25.509 |    10020 |  48603 |
| Repeat 10k        |    2990030 |       64644 |     227 | 128.954 |     140.694 |    31156 | 169776 |
| Repeat 50k        |   14977530 |      324644 |    1136 | 705.714 |     723.337 |   125108 | 891214 |
| Two groups of 25k |     350000 |           0 |       0 |  84.019 |      70.111 |    32864 |    236 |
| Sparse 50k        |     693656 |           0 |       0 | 129.754 |     131.936 |    67720 |    232 |

The two repository variants are unlabelled performance material from one work.
The 3,770-note run is inside the provisional one-second evidence target and the
whole process remained below 256 MiB on these inputs. The repeated 50k workload
evicted 99,904 bucket entries. Saturation can hide distant copies. No guarantee
for arbitrary files, constrained Linux, or a five-percent legacy latency bound follows.
