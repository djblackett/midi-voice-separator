# Musical structure as evidence for voice separation

**Architecture proposal · 2026-12-19** · [M0 baseline and M1 synthetic results](results.md)
· [M2 timeline and successor coverage](timeline.md)
· [M3 figure recognition and evaluation](figures.md)
· [M4 harmonic paths and resolutions](harmony.md)
· [T0/T1 transcription robustness and timing evidence](timing.md)
· [M5B exact path cover](path-cover.md)
· [T2 timing-consistent covers and M5C design](t2.md)

**Current research objective.** Recover coherent voices and functional musical parts
from general polyphony, especially audio-derived MIDI. Chiptune remains supported.
The [revised roadmap](roadmap.md), [real-score results](real-music.md) and
[transcription protocol](transcription.md) supersede the original milestone order.

Musical structure analysis has independent value for inspection and composition.
Keep its observations and hypotheses in host-independent Rust, usable by a DAW
without a separator session, voice assignments or editor state. Evaluate each
analysis on its own musical task. A separation gain is a separate gate for using
that evidence in assignment.

[Repository investigation](baseline.md) · [Corpus and evaluation](evaluation.md) · [Implementation roadmap](roadmap.md)

External research archives:

- [V1 voice separation](../research/external-investigation-v1/README.md)
- [V2 transcription robustness and timing](../research/external-investigation-v2/v2/README.md)
- [V3 musician-guided extraction and pattern retrieval](../research/external-investigation-v3/v3/README.md)
- [V4 repair hypotheses and verification](../research/external-investigation-v4/v4/README.md)
- [Symbolic musical intelligence engine](../research/symbolic-music-engine-research/README.md)
- [Interactive acoustic–symbolic transcription refinement](../research/transcription-refinement-research/README.md)

Consult these alongside the implementation roadmap when planning further research and evaluating changes.

**Recommendation** — First test whether independent musical evidence can choose between
two plausible continuations. Keep the existing import and three search modes as controls.
Build a small, labelled benchmark before building a new solver. Start with repeated figures
and resolutions that can change a specific decision. Introduce feedback only if it improves
on frozen evidence in a controlled comparison. Here “frozen” means that the analysis is
computed once from the note events and stays fixed while comparing assignments.

A chord label alone cannot separate voices. Every partition of the same notes has the same
pitch-class histogram. Adding “fits C major” to every assignment costs every candidate the
same amount. What can help is **which preceding note a new note continues**, whether that
connection completes a repeated figure, and whether an alternative connection explains
the same dissonance equally well. A useful implementation should be able to show that
difference even if it declines to choose.

## What counts as a voice?

Use a monophonic chain of note events as the initial editing target, with rests allowed.
Keep three other concepts independent.

- A **source part** has provenance, such as a known tracker channel or authored part. It may
  play chords, change function or be stolen for an effect. MIDI channels alone do not certify it.
- A **perceived line** can continue across instruments or split one rapidly alternating channel
  into two streams. It need not agree with the source.
- A **role** varies over time. Bass, foreground melody, accompaniment and inner motion may
  coexist, swap, or be undefined. Several lines can be equally salient.

The first experiment targets recoverable source chains on monophonic material and separately
scores acceptable editorial splits. Keep polyphonic parts and inherently ambiguous passages in
a challenge set. Do not make a solver look better by discarding them without reporting coverage.

## A decision that harmony can change

Consider this synthetic passage at 480 PPQ. All pitches are on one channel. At tick 480 a
bass change supports G major. A previously held C5 could resolve over it.

| ID  | Pitch | Tick span | Observation                          |
| --- | ----- | --------- | ------------------------------------ |
| b1  | C3    | 0–480     | Low anchor                           |
| b2  | G2    | 480–960   | New low anchor                       |
| h   | D4    | 480–960   | Supports G but leaves the third open |
| p   | C5    | 240–720   | Held across the boundary             |
| q   | A4    | 480–720   | Shorter competing predecessor        |
| x   | B4    | 720–960   | First clear major third above G      |

The edge `p → x` explains preparation, a suspended fourth and downward resolution. The edge
`q → x` explains a step up into the third. Both complete **the same vertical sonority**.
A recurring A–B pickup elsewhere can reverse the preference. A third reading sustains a
suspended harmony until tick 720, weakening the resolution bonus. No spelling or analytical
label is present in the MIDI.

For illustration, suppose the rest of a passage puts the local costs of these two entire
alternatives at 5 and 4. A resolution adjustment of −1.5 versus 0 makes the first cost 3.5.
If an independent pickup pattern supports the second by −1, its cost is 3. An uncertainty
margin of 1 would leave both cases for review. These costs are hypothetical.
Lock `x` to a different chain and the explanation must show the
constraint. Remove the bass change and the analysis should lose support for the suspension.

## Proposed engine boundaries

Keep the computation in a pure module under `crates/voice-engine/src/midi/`. Use small internal
records first. The names below describe responsibilities, without committing the wire format.

```text
materialized notes + PPQ + meter
        │  discard assignment fields
        ▼
ordered events ────► onset groups / active spans ────► meter, chord and key paths
        │                                                     │
        └──────────► possible successor edges ──► figures ─────┤
                                                              ▼
locks + scope + cap ──► feasible assignments ─────────► score alternatives
                                 ▲                            │
                                 └── optional bounded pass ───┤
                                                              │
                         validated proposal + trace ◄─────────┘
```

| Value           | Contents and invariants                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Observation     | Document-qualified local ID, pitch, channel, velocity, source-track provenance, onset and end ticks. Exclude voice ID, role, label, reason, confidence, selection, solo and current thread. |
| Time index      | Sorted note indices, simultaneous onsets, half-open active intervals, change points and PPQ-relative distances. Keep raw ticks. Never rewrite source events or snap repairs.                |
| Edge            | Possible immediate successor with endpoints, gap, signed pitch motion, onset interval, channel relation, rhythmic phase and alternatives. Include explicit start and stop options.          |
| Span hypothesis | Type, half-open bounds, parameters, supporting and contrary note/edge IDs, score components, alternative group, evidence origin and detector version.                                       |
| Path            | Compatible ordered spans and cumulative cost, with shared backpointers. Overlapping figures can coexist. Competing segmentations are separate paths.                                        |
| Assignment      | Partition and immediate links, pinned identities, exceptional overlaps and optional role spans. Canonicalize anonymous chains by their first ordered note.                                  |
| Decision record | Input identity, settings and versions, candidate coverage, alternatives considered, signed deltas, ambiguity, pruning, constraints, fallback and termination reason.                        |

Check positive PPQ, unique IDs, ordered spans, safe integer transport, bounded counts and
consistent durations at entry. Keep zero-length events addressable, give them zero sounding
mass and avoid zero-time cycles. Preserve parser warnings and flag suspect spans. Index by
the parser's stable sort keys, retain a reverse index and scatter results back into input
order. At shared ticks release before attack and evaluate the onset group against the same
prior context. Never infer a melody from pitch sorting within a chord.

Use rational quarter distances or checked integer cross-products for comparisons. Ticks remain
the source of truth. Unlocked channel-10 percussion can contribute onset accents in a separate
ablation, never pitch classes. Keep explicit routing exceptions in the constraint layer. If an
exported role and channel disagree, surface that ambiguity and withhold affected evidence.

## Generating evidence without trusted voices

### Pulse, grouping and change points

Sweep note boundaries once. Maintain active counts by pitch and pitch class, separate attack
and sustained mass, low-register occupancy, onset density and gaps. Integrate occupancy over
a span by intersection. Cap doublings and repeated attacks so a 32nd-note trill cannot cast
eight independent votes against one held note. Retain raw counts for inspection.

Use the meter map and the editor's bar conventions as a prior. Test a small set of phases and
subdivisions around each plausible pulse, including straight, triplet and compound groupings.
Score alignment of onset accents, duration contrasts and repeated inter-onset intervals against
a uniform-phase null. Penalize frequent changes, allow pickups and restart candidates at meter
changes. A missing signature supplies a weak 4/4 hypothesis. A flat score permits no pulse.
Keep off-grid onsets, releases, rests and abrupt pitch-distribution changes as possible harmonic
boundaries. A barline can support a change without requiring one.

### Chords, inversions and harmonic rhythm

For each proposed span, form a 12-bin occupancy vector `h` with a capped attack contribution.
One starting definition for class `j` is the fraction of the span with any active `j`, plus
a small capped accent-weighted attack count. Normalize by total mass, keeping mass as a
reliability feature. Also compute how long each class was the actual lowest sounding pitch.
A separate pedal hypothesis covers a sustained low pitch across changing upper sets.

Enumerate all roots for a small dictionary of triads, suspensions, sevenths, sixths and open
fifths. Keep silence, unexplained pitched texture and possibly a pitch-set-only reading.
Test incomplete templates with an omission penalty. For a candidate `c`, begin with

```text
fit(c) = covered mass − a × unexplained mass − b × missing defining tones
         − d × template complexity + e × compatible bass support
```

Penalize missing characteristic tones more than an omitted fifth. Fit constants on development
data. Within any fixed normalized vector, covered and unexplained mass are complements, so
fix one coefficient to avoid fitting the same contrast twice. Compare against a background
pitch model with the same duration weighting. A larger dictionary otherwise wins by explaining
everything. Inversion is the position of a supported bass **in a particular template**.
Retain alternative basses, pedal and unknown. A–C–E–G can be Am7 or C6 with different bass
interpretations. Ambiguity here need not make the chain uncertain.

Decode a sequence of variable-length spans. For boundary indices `s < t` and chord state `c`,
minimize over allowed starts and predecessor states `p`.

```text
D[t,c] = min (D[s,p] + emissionCost(s,t,c) + durationCost(s,t)
                       + changeCost(p,c,s) + keyCompatibility(c,s,t))
```

Start with zero key influence. Use negative fit weighted by span duration, a cost per change
and a soft duration prior in quarter units. Reward boundary evidence once. Merge adjacent equal
states when reporting harmonic rhythm. Distinguish root/quality changes from bass changes
and re-articulations. Compare with a fixed beat grid. Too much change cost erases fast harmony,
too little turns every passing note into a new chord.

### Tonal centres and modulation

Across longer overlapping windows, compare duration-weighted pitch evidence against transposed
major/minor profiles and a flat background. Start with two scales of context, for example
4 and 16 quarters. Add modal profiles only against annotated confusions. Retain relative and
parallel alternatives, with a separate unknown state. Use a slow state sequence with a stay
preference and small transition discounts for common tones, fifth relationships or a compatible
pivot. Require sustained gain over holding the old centre and evidence on both sides before
reporting a modulation. Report a boundary interval when the change point is unstable.

Compare raw pitch profiles alone against a second chord pass conditioned on these centres.
Do not multiply chord fit by a key likelihood derived from the same histogram as if independent.
Test the incremental effect with a shared evidence budget. A transient applied dominant can
support a tonicization candidate. A persistent new hierarchy supports modulation. A loop may
have neither. Avoid forcing enharmonic spelling, cadence labels or a single home key.

### Candidate lines, figures and resolutions

Build a directed acyclic graph of possible successors. Search bounded future onset groups for
non-overlapping notes, retaining several nearest by pitch, same-channel, phase-matched and
contrary-motion options, plus an explicit rest/re-entry route. Keep a separate index for
distant repetitions. Reserve capacity for diverse edges before pruning. Record truncation and
measure how many reference links survive. A missing edge is a search failure even if all
retrieved choices are scored perfectly.

| Hypothesis                               | Generation                                                                                                                                                                                   | Positive and contrary evidence                                                                                                                                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Passing or neighbour tone                | Enumerate short paths `i → j → k` over nearby groups. Compare the middle pitch to each retained chord path.                                                                                  | Small steps in the same direction or a return to the first pitch, stable endpoints and short duration help. Strong repeated dissonance or a better chord change weakens the claim. Include accented and chromatic alternatives.      |
| Suspension, anticipation or appoggiatura | Test holds across a boundary and arrivals just before it. Also allow a leap in and step out.                                                                                                 | Preparation, change of membership and resolution into a supported tone help. A pedal or chord extension can explain the same notes. Record the proposed resolution edge.                                                             |
| Rhythmic motif or ostinato               | Index short sequences of PPQ-relative onset deltas, durations and rests across onset groups and bounded paths. Retrieve matching windows at any phase.                                       | Verify actual intervals with a bounded alignment cost for jitter, missing attacks and insertions. Repetition at a stable lag raises ostinato support. Downweight ubiquitous pulses and overlapping copies of one run.                |
| Arpeggio or tremolo                      | Start with the current exact cycle tests as controls. Search short graph paths for repeated pitch periods, pulse regularity, narrow pitch sets and stable order even on a collapsed channel. | Compare a single cycling line against interleaved independent streams and simple two-note ornaments. A slow broken chord can suggest harmony with weak single-chain support.                                                         |
| Sequence or imitation                    | Index signed interval and rhythm patterns, then verify a common transposition and time offset. Test contour-only or diatonic variants separately with penalties.                             | Repeated transformations across successive statements support a sequence. Entries in overlapping registers may be imitation in different voices. Reward consistent internal links, never identical absolute voice IDs across copies. |

Start from exact n-grams, extend only promising pairs, cap occurrences per bucket and require
at least two distinct occurrences. Score verified matches by length and distinctiveness minus
alignment and transformation costs. Compare against shuffled onsets or intervals preserving
local density. Repetition of one pitch on every eighth is weak identity evidence. A distinctive
rest–leap–return shape is stronger. Keep the match map between individual notes so a user can
inspect a claimed recurrence. No automatic correction propagation follows.

### Roles at the right scale

Compute relative pitch rank while sounding, time spent lowest or highest, onset prominence,
rhythm repetition, duration share, independence from onset clusters and contour salience on
short candidate paths. Evaluate a small score vector per path and span. A stable low pattern
supports bass, distinctive sustained motion supports melody, synchronized repeating attacks
support accompaniment and embedded independent motion supports an inner voice. Treat velocity
as weak and optional. Allow unknown, multiple roles and role changes near phrase boundaries.

Only after proposing chains, smooth role scores within each chain with a modest switch cost.
Compare rival chains by role continuity **beyond** what register and rhythm already predict.
If a role classifier simply rediscovers the highest pitch, keep it out of separation. Never
rename a user's voice, change its export role or require a fixed number of melody parts.

## How evidence changes search

### Frozen scoring design for M5D, subject to the M5C headroom gate

Keep the existing algorithms intact. In a separate engine experiment, run several complete
assignments on identical content, locks, cap and scope. Deduplicate equal partitions after
respecting pinned IDs. Use Greedy, Global and Contig as proposal generators. Rescore all with
one common objective. Their native scores have different scales and feasible sets. Include
the chosen legacy control even when pruning. Measure the best available reference result
in this pool as a diagnostic upper bound on **selection** gains. Give the selector no access
to those reference scores.

For assignment `A`, observations `X` and independent structure paths `H`, start with

```text
cost(A | X) = base(A, X) + birthCost × numberOfChains
              + sum over selected links of bounded expected link adjustments
              + sum over completed paths of bounded figure and resolution adjustments
```

- Replay one fixed local preset on the same sorted order for all candidates. Initially compare
  equal-count valid assignments so birth cost cancels. Keep violations outside this arithmetic.
  Later tune birth and termination costs together against both splitting and merging.
- For each relevant structure alternative use support weights proportional to
  `exp(−(pathCost − bestCost) / T)` over retained paths, including a neutral path. Compute
  the weighted mean of signed **assignment-dependent** adjustments. Fix the temperature on
  development data. Treat these as relative support on a pruned set. They are uncalibrated.
- Example link adjustment: discount a leap only when the edge is part of a supported cycle.
  Apply the completion reward only when successive notes really follow each other within a
  chain. Charge a triple when its last event arrives. Count a repeated occurrence once,
  normalize by length and cap aggregate influence per note and evidence family. Avoid charging
  both every edge and the full figure for the same fact.
- Reduce influence with low coverage, contradictory evidence or unstable boundaries. Sum
  support across labels that imply the same action. Equally plausible chords may agree on
  a continuation. If alternatives reverse the preferred action, show the conflict and keep
  the control unless a predefined margin is met.

One concrete test uses a feature for each resolution triple. Give it value one when both
links are selected, zero otherwise. Multiply by the difference between resolution support
across retained chord paths and support under a matched context with the harmonic boundary
removed. Bound the difference to [−1, 1] and multiply by a fixed negative cost weight. This
asks how much the boundary adds beyond ordinary stepwise motion. Test the subtraction by
ablation. For a rhythm-only control, measure the fraction of corresponding links retained
in both occurrences of a distinctive rhythmic pattern. Subtract the fraction expected from
equally dense unrelated windows and cap the adjustment once per occurrence pair.

Compare whole feasible assignments, keeping the best rival with a different predecessor for
each contested note. A missing rival means “no alternative examined”. Normalize the full cost
gap by the number of changed predecessor decisions when gating a proposal and report both
values. Combining the best individual links can create an invalid partition. If only part
of the proposal is supported, offer a constrained re-solve or retain the control.

Hard eligibility precedes cost. Enforce one assignment per live note, all locks including
out-of-scope pins, reserved IDs, drum routing and the requested cap with its legacy exceptions.
Check half-open intervals against future pins too. Separate forced overlaps and pre-existing
lock conflicts from avoidable ones. If no clean candidate exists, return the unchanged control
with diagnostics. Never release a pin or conceal a forced overlap to improve a score.

### When the right assignment is absent

Use the candidate-recall report to decide where to intervene.

- **Greedy** can test cheap, precomputed edge deltas. Carry the last note ID per proposed
  chain. A possible future resolution is weaker than a completed triple.
- **Global** is the preferred incremental experiment. Apply contextual scores before the
  three-target cut, reserve a slot for a structurally supported alternative, and retain the
  control in a separate comparison. Carry the last two indices and bounded motif state per
  chain. Charge incremental deltas once in a window, replay the final partition from scratch
  for reporting. Compare against the same beam with extra capacity but no musical features.
- **Contig** can score boundary matches using more of the fragment and a candidate chain's
  context. Internal links and crossed alignments remain inaccessible. Test a separate local
  alternative at uncertain boundaries if oracle coverage justifies it. Keep classic Contig.
- **Birth policy** is an independent experiment. Two alternating, never simultaneous lines
  can require two chains while structural minimum polyphony is one. Allow a bounded paid
  birth or re-entry only in the experimental search. Compare to a count-matched control and
  retain the user cap. A fake chord may want exactly the opposite decision.

## Joint inference as a falsifiable extension

Freeze a candidate universe derived from observations for a small experiment. Let `H` contain
pulse, harmony, key and figure choices and `R` the span roles. Minimize a single versioned
energy over feasible assignments.

```text
J(A,H,R) = local(A,X) + structural(H,X) + roles(R,A,X) + coupling(A,H,R,X)
```

The structural term anchors every pass to the original notes. Coupling can favour a prepared
resolution linked in one chain or a coherent bass trajectory supporting an inversion. If
that resolution is severed, a chord change can become cheaper than the suspension reading.
Store a fixed potential for each observation and interaction. Do not add the previous
iteration's confidence as fresh evidence.

1. Initialize from the independent analysis and at least two distinct feasible partitions
   when available. Include the frozen result, a local baseline and a deliberately different
   seed. Keep one common candidate budget.
2. With each assignment fixed, re-evaluate the bounded harmonic paths and role sequences
   using only explicit coupling terms. Retain the old state and the observation-only path.
   Test removing the focal edge's contribution when explaining that edge. If the evidence
   disappears, mark the conclusion as self-dependent and abstain from proposing that change.
3. With those structures fixed, search alternative assignments under the same constraints.
   Recompute full `J` for the proposed tuple and incumbent. Only accept a strict improvement
   above a fixed tolerance. Use fixed weights across passes. If damping is tested, use it
   for proposing candidates only.
4. Stop on no improvement, equal canonical state, repeated state, or three sweeps. Keep the
   best feasible state seen. If seeds disagree materially, the graph was truncated severely
   or an independent support check fails, retain the frozen proposal and expose ambiguity.
   Record seed, trace, rejected moves and reason for stopping.

A finite strictly descending search terminates but can settle in a bad local minimum. Better
energy is **not** evidence of better separation. Require a held-out advantage over frozen
evidence and an equal-work single-pass search. Include wrong-key, wrong-seed, shuffled-figure
and withheld-lock tests. If feedback only amplifies certainty, leave it disabled.

## Method choice

| Method                                    | Best use here                                                                                                                                  | Cost or failure mode                                                                                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Explicit constraints, bounded enumeration | Locks, scope, occupancy and exact small-case oracle. Enumerate anonymous labels in first-use order.                                            | Enumeration grows rapidly. A rule that forbids crossings or dissonance removes legitimate answers. Avoid a new solver dependency.                               |
| Probabilistic sequence models             | Viterbi or segmental dynamic programming for centre and chord paths. Forward/backward inference if a normalized model is later justified.      | Duration and key states multiply the search. Marginals on a pruned model still omit hypotheses. Priors may encode repertoire bias.                              |
| Graph paths and matching                  | Sparse successor candidates. Minimum-cost path cover via bipartite matching is a useful exact comparator for additive link and endpoint costs. | Whole-chain register, simultaneous crossings, lock identities and triple rewards break the simple independent-edge reduction.                                   |
| Beam search and reranking                 | Reuse current proposals, then add limited history to Global if necessary.                                                                      | Search width can mimic a better model. Earlier pruning or forced minimum chain count limits recall.                                                             |
| Factor graph or alternating search        | Express interactions explicitly, measure feedback incrementally.                                                                               | Loops, initialization sensitivity and duplicated observations. No global guarantee for the proposed approximation.                                              |
| Learned models                            | Later fit a small regularized linear edge model on verified labels and compare with explicit weights.                                          | A graph network needs suitable training data, reproducible weights, licensing, CPU inference and attribution checks. Defer until a measured error justifies it. |

Research precedents inform these choices. [Joint polyphonic analysis](https://davidtemperley.com/wp-content/uploads/2015/11/temperley-jnmr09.pdf)
models meter, harmony and streams together under style assumptions.
[Voice separation as link prediction](https://www.ijcai.org/proceedings/2023/430) motivates
the graph view independently of the choice of learned scorer.
[HMM-based voice separation](https://homepages.inf.ed.ac.uk/steedman/papers/music/VoiceSeparation.pdf)
provides a search and evaluation reference. None establishes transfer to tracker idioms.
The links are reading material only. No runtime lookup or external corpus is required.

## Counterexamples that should shape the model

| Passage                                                                    | Seductive shortcut                                                   | Required response or experiment                                                                       |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Fugue, canon, invertible counterpoint                                      | One salient melody, simultaneous notes form a succession of chords   | Allow coequal lines and displaced entries. Compare with harmony disabled.                             |
| Voice exchange through a unison                                            | Keep pitch order or forbid crossings                                 | Preserve both linkings, reward motif continuation and mark indistinguishable instances.               |
| Modal loop, parallel planing, quartal or non-functional harmony            | Select a major/minor key and force dominant resolution               | Retain set-only or unknown readings. Verify that low tonal support suppresses key influence.          |
| Chromatic enclosure, applied dominant, symmetric diminished set            | Treat every outlier as a mistake or modulation                       | Compare ornament, sustained colour and new-centre readings. Retain multiple roots.                    |
| Syncopation, hemiola, pickups and swing                                    | Strongest onset equals downbeat or chord change                      | Compete phases and offbeat boundaries. Test unchanged music shifted across barlines.                  |
| Pedal bass or sustained upper suspension                                   | Lowest note defines root, all non-members move                       | Distinguish inversion, pedal and held dissonance. Avoid penalizing the same sustain per slice.        |
| Rapid chip cycling, trill, alternating bass and lead                       | Every periodic run is one voice, or every large jump is a new one    | Compare single-channel continuity and two perceptual streams. Score each declared task separately.    |
| Channel stealing, octave doubling, echo, sampled drums on melodic channels | One track or channel always means one role                           | Degrade channel evidence experimentally, retain routing contracts and expose conflicts.               |
| Legato tails, missing note-offs, bends and quantization                    | MIDI key-down intervals perfectly represent heard pitch and duration | Report representational limits. Never shorten notes or synthesize pitches to make inference feasible. |

The experimental [Musical Analysis Laboratory](analysis-lab.md) exposes the M2–M4 diagnostics for interactive inspection. The [roadmap](roadmap.md) gives resource limits, integration rules and explicit points at which
to stop. The [evaluation protocol](evaluation.md) defines what would count as improvement.
