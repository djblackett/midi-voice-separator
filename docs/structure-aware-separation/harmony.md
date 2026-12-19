# M4 · Harmonic paths and melodic resolutions

2026-12-19 · [Proposal](README.md) · [Protocol](evaluation.md) · [Timeline](timeline.md) · [Gates](roadmap.md)

**Keep harmony diagnostic.** On synthetic development material, changing from
quarter templates to variable spans gained 25.57 points of family-macro boundary
F1 and 9.58 points of root agreement. Context rejected every spurious resolution
in the scored set but also withheld two contested links and missed two neighbours
per view. No independent works, musician judgements, validation split or separation
benefit were measured. All promotion gates remain open.

## Independent Rust use

The [module](../../crates/voice-engine/src/midi/harmony/mod.rs) takes one immutable
M2 timeline. A DAW can use its own MIDI events, document revision and meter map.

```rust
let t = Timeline::new("take", ppq, events, signatures)?;
let result = harmony::analyze(&t)?;
for span in &result.paths[0].segments {
    let heard = &span.observed.sounding;
    let inferred = span.selected.chord;
    let exceptions = span.witnesses(&t, span.selected.contrary);
    // Each pair is a canonical event index and its overlap in ticks.
    // Resolve the index against t.events() in this exact revision.
}
```

All spans are half-open. Bit zero denotes C. Each observation has 12 actual
occupancies, ticks spent lowest, accent sums and a possible held bass. Inspect
individual vertical sets via `t.state_at(tick).sounding`. A span can contain all
three triad classes without ever sounding them together. Each candidate records
supporting, contrary and missing class masks. Ask for witnesses on demand to
include doublings. A missing fifth has no witnesses. Silence has zero occupancy
and no chord. A nonempty set can also have no chord. Empty input has one empty
path and no centre spans. No percussion or zero-length event contributes pitch.

Output includes detector version, document, PPQ, work counts, alternatives, scores
and link indices. Keep the timeline and chosen `Options` with the result. These are
relative scores over limited hypotheses. They have no interpretation as assignment
confidence. Neither host calls this code. There is no assignment bonus on any input,
no change to import, separation, review, undo, persistence or export, and no new
dependency, transport or analysis cache.

## Decoder v1

1. [Integrate observations](../../crates/voice-engine/src/midi/harmony/evidence.rs)
   with M2 occupancy and prefix counts. Per-class mass is floor of 1,000 times
   occupied fraction plus 18 times at most four accent units. Give simultaneous
   attacks per class one vote, worth 1 off beat, 2 on the denominator beat, 3 at
   bar start. Default meter follows M2. Ties and sustains add occupancy without
   new attacks. A pedal requires an uninterrupted lowest MIDI pitch for at least
   two quarters in total, extending past a span edge, with no reattack and
   a change adding and removing classes with at least two attacked classes.
   A short ornament over a held triad initially triggered false pedals. The upper
   replacement test was added after inspection. Repeated pedals remain difficult.
2. [Decode keys](../../crates/voice-engine/src/midi/harmony/tonal.rs) independently
   on the pitched event intervals. Compare 24 transposed major/minor profiles and
   neutral 85. The major and minor thirds are mode-specific. Minor admits both
   sevenths. Weight tonic, third and fifth 3, 1 and 2, other admitted classes 0,
   outsiders −6, lowest tonic an extra 3. Scale by 100 over total class ticks.
   Fewer than five classes or an absent tonic scores −100. Compare a global fit
   to Viterbi emissions on each interval padded by two and eight quarters each
   side. Limit one third of the wide-minus-near difference to ±30 after the
   original wide influence erased both sides of a remote change. Penalize a key
   switch 140, fifth relation 115, transition involving neutral 80. Force neutral
   on silence. Weight emissions by elapsed quarters capped at eight.
3. Merge consecutive equal centres, rescore the whole region and retain rivals
   including neutral, relative and parallel. A chosen key less than 15 above
   its best regional rival is ambiguous. Withhold its chord influence and
   function. A modulation requires adjacent unambiguous keys lasting at least
   four quarters each and a gain of 25 over extending the old key. Return a
   ±1 quarter inspection interval, a fixed allowance with no statistical claim.
4. [Rank chords](../../crates/voice-engine/src/midi/harmony/chords.rs) at all
   roots for major, minor, diminished, augmented, sus2, sus4, dominant, major,
   minor, half-diminished and diminished sevenths, major sixth and open fifth.
   Require two heard members. From 1,000 subtract 1,800 times the uncovered mass
   fraction, 155 per missing perfect fifth, 320 for absent root, 265 per other
   omission, and 0–95 for complexity. Compare with an unexplained score of 700.
   The optional mid-span centre adds 12 for diatonic membership, another 6 for
   tonic root or subtracts 12 for outsiders. This is one bounded adjustment to
   shared evidence. A unique longest-lowest class determines the baseline
   inversion by template position. Root bass adds 35, changing bass under mean
   occupancy of at least three classes costs 15. An identified pedal replaces
   the inversion reading while retaining it as an alternative and rebates the
   nonmember bass penalty less 35. A tied or foreign low can remain unknown.
5. Search the last eight starts per pitched onset or release without crossing
   silence. Retain eight templates plus neutral per span. Accumulate fit above
   neutral times quarters capped at 16, less 88 for a change on beat, 100 off
   beat or 4 for another span of the same chord. Durations use 256 units per
   quarter rounded down, minimum one. Each end keeps eight backpointers with
   at most two histories per chord, plus neutral if missing. Break score ties
   by earlier start, chord order then predecessor. Recover up to three complete
   paths. These are beam survivors and may differ only in subdivision. Each
   segment retains three local rivals if available plus neutral. Flag a chord
   within 40 of a rival or locally beaten. Sum segment deltas to replay the path.
   Keep bass and evidence subdivisions, merge adjacent equal chord labels when
   counting changes. The quarter and supplied-boundary controls disable change
   costs and allow only consecutive grid points.
6. Read function from supported centres and chords. Recognize tonic, ii/IV
   into V, dominant arrivals, deceptive V–vi or V–VI and a chromatic dominant
   seventh resolving down a fifth to another diatonic root as possible
   tonicization. Leave other functions empty. Functions do not feed back.
7. [Test links](../../crates/voice-engine/src/midi/harmony/resolution.rs) on
   the M2 degree-seven graph with gaps up to 1/8 quarter. The control requires
   a nonmember just before release followed by a member at arrival. Context
   checks each chord path. Require a one- or two-semitone step to a tone of
   both relevant chords. A prepared member held into dissonance then stepping
   down suggests suspension. With up to seven incoming close predecessors,
   test same-direction steps or return to a stable pitch. A residual semitone
   is a possible chromatic approach, without a spelling claim. Except suspensions,
   require duration at most half a quarter and accented notes no longer than
   the target. Path bit zero is the winner. Other bits record supporting and
   dissenting paths, including lack of support. Count only winner-supported
   links and withhold competing forks and joins. Acceptance is for this
   diagnostic benchmark only.

All searches use integer comparisons. With fixed caps, event indexing and graph
retrieval are O(N log N). Per boundary the key pass checks 25² transitions and
the chord pass checks up to eight spans with a fixed 156-template dictionary
and at most 9 × 9 transitions per span. Sorting bounded pools, backpointers and
binary timeline lookups avoid dense tick enumeration. Return an error for over
50,000 events, 16,384 intervals or grid cells, or 100,000 resolution records.
Malformed inputs first pass through M2 validation. No partial analysis is returned.

## Reproduction and reference design

From the root with Python assertions enabled and cached locked crates, run

```sh
cargo build --release --locked --offline --example separation_lab
cargo test --offline --locked --test harmony
python -B evaluation/test_harmony.py
python -B evaluation/harmony.py
```

The [lab](../../crates/voice-engine/examples/separation_lab/harmony.rs) reuses the
M1 in-memory SMF round trip. Only the dedicated oracle invocation also receives
reference chord boundaries. The [scorer](../../evaluation/harmony.py) verifies the
parsed multiset and unique event map, reruns reversed input, and checks labelled
endpoints by unique onset and pitch. See `target/harmony.json` for all references,
observations, complete paths, scores, work and profiles. Release tests pin the
deterministic result digest separately from timings.

[Original reference scores](../../evaluation/harmony_cases.py) use 480 PPQ,
implicit 4/4, velocity 88, one track and exact 120-tick units. No generator seed.
The first 42 passages were written before implementing the model. Eight additional
development probes tested changing inversions, accented motion and competing
links. The changing-bass penalty followed these probes. All are development data.
Manifest SHA-256 under the M1 convention is
`3548005932320f37584a9278823862097df3db8a08d7f5296f3a581981869d77`.

Each of 50 passages has a channel view and a collapsed view preserving drums.
The full outputs coincided across views, so these are repeated measurements.
There are 39 chord references, 16 centre annotations, 34 passages with positive
or explicit negative link annotation, four nulls and seven ambiguous challenges.
These sets overlap. Unlabelled regions contribute no denominator. Ambiguous
challenges are excluded entirely from single-answer accuracy. Family means
average defined passage-view ratios then weight families equally. An empty/empty
F1 is undefined, a one-sided empty F1 is zero. Report pooled counts as well.
An extra change on an otherwise static passage can therefore dominate the
macro F1 of its family. The paired bootstrap resamples nine synthetic families
10,000 times with seed 4. Intervals describe sensitivity to these examples only.

## Results and gates

Percentages below pool both views. Match changes one-to-one within 60 ticks
(1/8 quarter), excluding endpoints and inversion-only changes. Weight label
agreement by intersection ticks out of 151,680. Quality alone ignores root.
Top three checks the chosen chord and its first two local alternatives. Unknown
counts as a miss on labelled chords. Ambiguous winners remain scored.

| Pass                                | Boundary hits / proposed / gold |    F1 |  Root | Quality |  Both | Top three | Unknown | Ambiguous |
| ----------------------------------- | ------------------------------: | ----: | ----: | ------: | ----: | --------: | ------: | --------: |
| Quarter templates                   |                 112 / 162 / 156 | 70.44 | 89.72 |   85.13 | 85.13 |     91.93 |    6.96 |      5.70 |
| Variable only                       |                 146 / 150 / 156 | 95.42 | 96.99 |   92.72 | 92.56 |     99.21 |    2.06 |      6.80 |
| Add local centres                   |                 152 / 156 / 156 | 97.44 | 97.63 |   93.35 | 93.20 |     99.84 |    1.42 |      6.80 |
| Add bass, then paths for resolution |                 152 / 156 / 156 | 97.44 | 99.05 |   94.78 | 94.62 |     99.84 |    0.79 |      6.01 |
| Supplied chord boundaries           |                 156 / 156 / 156 |   100 |   100 |   96.20 | 96.20 |       100 |       0 |      5.22 |

- **Segmentation.** Changing the grid alone raised family-macro boundary F1
  from 57.91 to 83.48 (paired gain 25.57 points, exploratory 95% interval
  9.26–42.65) and root agreement from 85.97 to 95.55 (9.58, interval
  1.46–19.36). Point estimates exceed +5 and +3. The root interval includes
  smaller gains. False changes per 100 quarters fell from 15.82 to 1.27.
  The full run missed four boundaries across views. Supplied boundaries
  isolate segmentation loss and give no independent boundary evidence.
- **Centre.** Global versus local agreement on three modulation passages was
  33.33% versus 88.89%. Across all annotated time it was 76% versus 96%
  (96,000 ticks). Local top three also reached 96%, with 4% unknown.
  Four of six moves matched both keys and the ±480 tick interval. No false
  reports. On 128 stable quarters across both views there were zero switches
  between keys, within the +1 per 100 limit. Seven targeted function labels
  matched in both views. These are sparse positives, insufficient for a
  function precision claim.
- **Bass.** Require correct root, quality and bass together on 143,040 ticks.
  The local pass with lowest-note interpretation scored 87.58%. With full
  chord paths fixed the lowest-note reading scored 91.78% versus 94.46%
  with pedal interpretation. Both fixed-path readings recovered all 7,200
  inverted ticks. The difference is entirely the 3,840 pedal ticks. Before
  bass conditioning only 3,360 inverted ticks matched. Supplying chord-only
  boundaries also hides inversion changes inside the same chord.
- **Resolution.** On the same inferred chords, membership alone got 20 hits
  from 34 proposals against 24 reference edges (58.82% precision, 83.33%
  recall, 68.97% F1). Context got 16/16 against 24 (100%, 66.67%, 80%).
  All accepted types matched, with 8/12 passing, 2/6 neighbour, 2/2 suspension
  and 4/4 chromatic. The pooled 85/50 target is reached on only twelve
  distinct gold links. Family-macro precision/recall were 100/80, omitting
  undefined ratios. No eligibility for assignment follows.
- **Nulls.** Drums, leading rest with only a drum, solitary note and all-class
  saturation produced no primary chord, key or resolution across inferred modes.
  In the unchanged-bass hold there was no suspension. No solver consumes any
  of the outputs.

### Family regressions

Each cell gives root agreement / boundary F1 in percent. The line family has
no reference boundaries. Spurious changes score zero where F1 is defined.

| Family     |          Beat |    Variable |        Full |
| ---------- | ------------: | ----------: | ----------: |
| Rhythm     |    42.50 / 20 |     80 / 80 |   100 / 100 |
| Bass       |    90 / 76.19 |    95 / 100 |   100 / 100 |
| Colour     | 78.12 / 41.67 | 92.19 / 100 |   100 / 100 |
| Cadence    |     100 / 100 | 100 / 96.30 | 100 / 96.30 |
| Modulation |     100 / 100 |   100 / 100 |   100 / 100 |
| Minor      |     100 / 100 |   100 / 100 |   100 / 100 |
| Broken     | 66.67 / 33.33 |  97.22 / 75 |  97.22 / 75 |
| Line       |     96.43 / 0 |   95.54 / 0 |   95.54 / 0 |
| Hold       |      100 / 50 |   100 / 100 |   100 / 100 |

## Complete readings and errors

Intervals below use consecutive start ticks and a final exclusive end. Chord
symbols are convenient spellings of pitch classes. All basses are root position
unless indicated. No resolution links were accepted in the first four examples.

| Passage   | Boundaries                                       | Winning chords in order            | Functions in order                                                       |
| --------- | ------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------ |
| applied   | 0, 960, 1440, 1920, 2880, 3840                   | C, F, D7, G7, C                    | tonic, unknown, applied to G, dominant, tonic                            |
| deceptive | 0, 960, 1440, 1920, 2400, 2880, 3840             | C, F, G7, Am, G7, C                | tonic, predominant, deceptive dominant, unknown, dominant, tonic         |
| to-minor  | 0, 960, 1440, 1920, 2880, 3840, 4320, 4800, 5760 | C, F, G7, C, Am, Dm, E7, Am        | tonic, predominant, dominant, tonic, tonic, predominant, dominant, tonic |
| pedal     | 0, 480, 960, 1440, 1920                          | C, F, G7, C throughout over held C | tonic, predominant, dominant, tonic                                      |
| prepared  | 0, 480, 720, 960                                 | C, G, G                            | all unknown                                                              |

- The first two retain C major. In `applied`, F♯ contradicts that centre
  but D7 resolves to G. The model anticipates G7 by 480 ticks. The complete
  runner-up at 569,856 versus 578,304 correctly separates G and G7 at 2400.
  In `relative`, E7 into brief Am likewise keeps C. In `to-minor` both
  regions score 215 and holding C after 2880 loses 158. The move interval
  is 2400–3360. In `to-fsharp` the centre is unknown from 1920 to 3840
  between C and F♯. No adjacent supported move survives.
- The pedal example keeps C major. MIDI 36 lasts all 1,920 ticks. At 960
  the sounding set C D F G B includes contrary C. G7 scores 596 plus 314
  for the pedal and 12 for key fit versus neutral 700. Calling C an inversion
  of G7 would be unjustified. Moving the low note with the chord removes
  the pedal reading.
- In `prepared`, C major 192 and G major 184 leave function uncertain.
  C5 spans 240–720. G B D and held C coexist at 480. G major scores 597
  locally versus neutral 700 and Gsus4 554. Continuity keeps G through
  the B4 arrival at 720. Two paths support 3→7, the third withholds G.
  In `broken` the shared G at tick 600 moves the first boundary 120 ticks
  early. In `repeat` repeated D causes a false unknown region after 360.
- In `lower` Cmaj7 beats the C reading with a B neighbour. In `return`
  C6 absorbs A. Both neighbours survive on the second path only.
  `unchanged` also acquires a spurious major seventh. In `fork` event 4
  can return to 5 or pass to 6. In `two-in` both 5 and 6 can reach 7.
  Context abstains on both, missing the authored passing links. The same
  ambiguities persist after collapsing channels.

### Separate ambiguous challenges

| Passage       | Retained or missing readings                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| relative-loop | C–Am–F–G twice favours C major. A minor remains a relative alternative.                                                                              |
| sixth         | Am7 at 143,360, C6/A at 125,440, neutral at zero. Ambiguous chord and unknown key.                                                                   |
| symmetric     | B diminished seventh wins on bass. D, F and A♭ roots explain the same classes. Unknown centre.                                                       |
| dorian        | Dm–G–Dm–C twice is called D minor. This misses the modal distinction and overstates tonic function.                                                  |
| quartal       | All four parallel stacks get ambiguous suspended readings. The key stays unknown.                                                                    |
| imitative     | Two displaced lines elicit five chord labels and C major. Vertical overinterpretation remains possible.                                              |
| rivals        | The proposal's six-note contest gets Csus2 then G at tick 720. No path captures the earlier G support needed to test the C–B suspension against A–B. |

## Regression evidence

On Windows, `npm run verify` passed lint, formatting, 1,033 Vitest tests,
production build, Rust formatting, Clippy and 214 Rust tests. The mocked
Playwright suite passed 248 tests and the offline real-browser suite passed
nine. The first mock run needed its Vite child stopped during cleanup. The
repeat completed normally. The [M0 freeze and M1](results.md), [M2](timeline.md),
[M3](figures.md) and M4 release regression tests passed. Native desktop,
manual listening and restricted Linux runs were outside this engine-only pass.

## Release resources

Windows x64, Rust 1.90.0, Python 3.13.1, one analysis thread, no enforced CPU
affinity or RAM limit. Other tests ran concurrently. Fresh child per input,
projection through analysis, excluding import, JSON encoding and startup.
Check identical serialized results over cold plus 30 warm runs per dense file
or three per stress case. Nearest-rank warm p95 is the maximum for three.
Peak KiB covers the whole child including serialization. Bytes are compact
analysis JSON. The two dense files are one unlabelled family.

| Input             | Proposed spans | Chord transitions |  Cold ms | Warm p95 ms | Peak KiB |     Bytes |
| ----------------- | -------------: | ----------------: | -------: | ----------: | -------: | --------: |
| Combined 1,231    |         10,671 |           719,068 |    61.18 |       74.38 |   14,240 |   771,842 |
| Separate 3,770    |         10,990 |           724,416 |    68.92 |       98.17 |   17,820 |   958,678 |
| Repeat 10k        |         19,972 |         1,437,480 |   238.44 |      229.44 |   22,800 |   906,485 |
| Repeat 50k        |         99,972 |         7,197,480 | 1,112.79 |    1,353.72 |   86,084 | 4,524,620 |
| Two groups of 25k |              3 |                90 |    95.01 |      115.36 |   33,952 |     5,785 |
| Sparse 50k        |        refused |                 — |    64.58 |       78.70 |   56,576 |         — |

The dense run is below one second, 256 MiB and 4 MiB here. Repeated 50k exceeds
the response-size target. Giant ties omit 174,433 incoming predecessors and
sparse 50k exceeds the interval budget. This establishes neither Linux performance
nor interactive latency, a legacy p95 bound or a safe host payload for all inputs.

**Next experiment.** M5 can measure whole-proposal oracle headroom and frozen
selection offline with the original controls. Keep the independent annotation
pilot open. Investigate whether alternate boundaries preserve contested links,
whether an explicit modal alternative improves abstention and whether any link
advantage remains after controlling register, rhythm and search capacity.
Require independent structural validation before letting these cues influence
assignments. No preview or joint inference is warranted from this pilot.
