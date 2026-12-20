# Roadmap and release gates

[Proposal](README.md) · [Baseline](baseline.md) · [Evaluation protocol](evaluation.md)

**Status** — [M0 freeze and M1 synthetic pilot](results.md),
[M2 timeline and successor measurements](timeline.md),
[M3 diagnostic figure recognition](figures.md) and
[M4 diagnostic harmonic analysis](harmony.md) are available alongside the
[M4.5 laboratory](analysis-lab.md) and [M1.5/M5A development results](real-music.md).
[T0/T1 timing](timing.md), [M5B additive covers](path-cover.md) and
[T2 timing-consistent covers](t2.md) are complete offline. Next study
diverse feasible alternatives and identity across rests in M5C.
Target coherent melodic streams and functional parts from general polyphony, particularly
transcription MIDI. Preserve alternatives where observations underdetermine identity.
See the [audio and part evaluation plan](transcription.md).
The independent work and annotation pilot remains open. The numbers below are provisional decision thresholds.
Use a pilot to estimate variance and feasibility, justify any
revisions in writing, then freeze the gates before confirmatory testing. A failed research
gate is a useful result. Ship no new default on that basis.

## Two complementary tracks

The [product vision](../product-vision.md) makes a mature manual workflow sufficient for product
success. The [consolidated development roadmap](../research/DEVELOPMENT-ROADMAP.md) sets priorities
across essential workflow improvements, assisted extraction and optional research integration.
The gates in this document govern the corresponding research milestones and automated capabilities.
Manual correction, audition, E1 extraction and export have independent usability and engineering
acceptance criteria. E3–E5 retain their sequence as assisted-extraction enhancements, scheduled
alongside essential workflow improvements according to observed musician benefit.

Automatic separation (M0–M10 and T0–T2) infers parts from the notes. Interactive
extraction (E1–E5) lets a musician state them. The two share the engine, the note
identities and the editor, and neither replaces the other. Interactive work is useful
now, while the automatic research gates stay open, and confirmed extractions show
where help is worth building.

| Step | Scope                                                                    | State       |
| ---- | ------------------------------------------------------------------------ | ----------- |
| E1   | [Manual extraction workspace](../part-extraction.md)                     | Implemented |
| E2   | [Musician-seeded pattern discovery](../pattern-discovery.md)             | Implemented |
| E3   | Reviewed and assisted batch extraction                                   | Proposed    |
| E4   | Destination-track profiles and proposed continuations                    | Proposed    |
| E5   | Automatic separation constrained by the notes the musician has confirmed | Proposed    |

E3 is the next extraction milestone. E2 provides a bounded geometric search, ranked
note correspondences, preview, audition and guarded single-occurrence acceptance.
The varied search retrieved six of eight controlled transformations and all twelve
injected real excerpts. Experimental one-note changes need independent musical
evaluation. The [E2 results](../pattern-discovery.md) include ranking failures,
chance-match controls and scope for E3. E3–E5 should progress through verified,
musician-reviewed proposals, preserving the confirmed ownership layer and its
undo/session invariants. Extractions made in the app require the
[evaluation protocol](evaluation.md) before use as reference labels.

## Order of work

This is the automatic track.

```text
M0 freeze → M1 synthetic controls → M1.5 real development and sealed reserve
M2 observations → M3 figures + M4 harmony → M4.5 read-only laboratory
M1.5 + M2–M4 → M5A contested links → T0 robustness benchmark → T1 timing hypotheses
M5B exact comparator on supplied graphs → T2 robust separation comparisons → M5C diverse covers
Measured feasible headroom + useful evidence → M5D frozen scoring
M6 functional parts → M7 integrated search where justified → M8 optional feedback
Independent confirmation → M9 preview → M10 opt-in application
```

M6 can study labels and representations alongside M5. Neither joint inference nor a
new default is a prerequisite for preview. Preserve M0–M4.5 as independent controls.

### M0 · Freeze current behaviour — engineering

- Record the baseline commit, toolchain, settings and release measurements. Capture canonical
  assignment IDs, reasons, confidence, summaries and provenance for the two dense fixtures,
  smoke file and targeted lock, cap, drum, creation and repair cases. Include restored exports.
- Run each mode/preset combination three times. Require identical normalized results across
  repeats, all existing automated gates green and no new default behaviour. Distinguish known
  manual checks from verified automation. Inventory any platform discrepancies first.

### M1 · Establish ground truth — research and evaluation engineering, after M0

- Build the offline manifest, blinding transform, annotation instructions and scorer described
  in [evaluation](evaluation.md). Use a test-only Rust harness or local CLI around the existing
  engine. Keep labels outside the solver and make no production command yet.
- Start with at least 24 independently specified microcases including matched counterexamples
  from every row of the proposal's failure table, and a pilot of at least 12 independent
  works with both channel-preserving and collapsed views. These are feasibility targets only.
- Require zero family leakage, verified event maps for every primary case, documented licences
  and expected scores on renaming, splitting, merging, swapping, empty, duplicate and masked
  cases. Require independent annotations on the ambiguity pilot. If usable real sources or
  raters are scarce, publish synthetic findings as such and defer external validity claims.

### M1.5 · Establish independent musical material

Keep M1 for isolation. Repeat A/A2, audit rendering and exclusions, freeze sources and
related-work groups and report links, membership, exchanges, fragmentation and counts
together. Retire the old split. [The score benchmark](real-music.md) establishes
feasibility on notated parts. Add paired render/transcription and real transcription
studies with independent alignments, supplied beat maps and multiple acceptable readings.
Retain known-channel material as a secondary regression stratum.

### M2 · Build a voice-independent index — engineering with a search experiment, after M0

Keep the musical timeline useful on its own to other Rust hosts, including a DAW.
Take observations independently of assignment and UI state. Measure structural
quality separately from the value of any downstream separation experiment.

- Build a pure Rust observation projection, event sweep and sparse successor graph. Use M1 for
  the recall gate. Include long rests, crossing, order changes after repair and dense ties.
- Require identical observation output after arbitrary voice, label, confidence and reason
  changes. Require equivalent musical distances after exact PPQ scaling and deterministic
  ID-mapped results under input shuffles. No note loss, mutation, overflow or invented
  overlap permission. A graph alone must not change any legacy assignment.
- Target at least 98% reference-link recall overall and 95% per supported challenge stratum
  on development data within the graph budget. If it fails, inspect missed re-entries and
  pruning before tuning scores. Report the full recall versus edge-count curve.

### M3 · Test rhythm and recurring figures — research, after M1 and M2

- Compare the existing exact bar and channel-cycle definitions against phase-aware rhythm
  retrieval, off-bar/transposed matches and graph paths through collapsed channels. Use
  tests shared as synthetic data, leaving the editor's selection and propagation unchanged.
- Reproduce all labelled exact positive and negative control cases under the corresponding
  definitions. For any family allowed to influence assignments, target occurrence precision
  ≥ 90% and recall ≥ 60% on the annotated validation subset. Require at least a 10 percentage
  point recall gain on collapsed or transposed positives over exact-only detection at the
  precision floor. Report tremolo, alternating streams and common-pulse false positives.
  Keep weak detectors diagnostic only.

### M4 · Test harmony and resolutions — research, after M1 and M2

- Compare fixed-grid templates with variable spans, then add local centres, inversions and
  non-chord paths one at a time. Use oracle boundaries separately to isolate segmentation error.
- On annotated validation material target ≥ 5 points of boundary F1 over fixed beats and
  ≥ 3 points of duration-weighted root agreement over beat templates. Require a local-centre
  gain over one global key on modulation material without more than one extra false switch
  per 100 quarters on stable passages. Require ≥ 85% precision at ≥ 50% recall for resolution
  links used as evidence. Score inversions separately against a lowest-note baseline.
- On paired null cases require no forced tonal decision on silence and no assignment bonus
  from unsupported harmony. If annotations disagree heavily, report agreement bounds and
  restrict use to supported distinctions. Do not block M3 on a failed M4.

### M4.5 · Musical Analysis Laboratory — experimental inspection, after M2–M4

Expose the existing diagnostic engines through an opt-in, read-only piano-roll workspace.
Use the [laboratory](analysis-lab.md) to inspect detected structures, musical evidence,
rival hypotheses, rejected examples and unresolved passages. The laboratory does not
qualify any detector for use in separation. M5 and every research threshold remain in force.

- Require host parity, a content-bound immutable snapshot, stale-result rejection,
  bounded execution and compact transport with explicit unavailability and trimming.
- Keep layer controls and a contextual inspector optional. Synchronize with the editor
  viewport, selected notes and playback position without changing the document or history.
- Verify real browser integration with dense compositions and failure/retry cases.
  Any observations collected locally remain diagnostic until independently reviewed.

### M5A · Do frozen structures distinguish contested predecessors?

Test each M3 family, M4 links and complete triples, register history and combinations
on blinded Global/Contig disagreements. Control pitch, timing, shared observations,
shuffled evidence, abstention and the stronger fixed side on matched support. Compare
individual decisions and windows. Preserve neither-correct, unison, crossing, boundary,
re-entry and misleading cases. Require incremental value across independent families
and the M3/M4 detector gates before production influence. The first
[development probes](real-music.md) justify studying selective cues only.

### T0 and T1 · Test transcription robustness before optimizing

Keep the [V2 replay and retrieval controls](timing.md) separate from clean M1.
Preserve the [preliminary gates](timing-gates.md), untouched observations, the
strict graph and alternative timing readings. The bounded policy misses several
targets. Keep the controls and report ambiguity and path infeasibility.

### M5B · Rust exact comparator on explicitly supplied graphs

[Implemented and measured](path-cover.md) on 1,220 development trials.
At identical per-note candidate counts, mild conditional F1 rises from 36.13%
strict to 72.42% bounded. Full F1 reaches 56.27%, membership only 18.91%,
and 34 of 160 bounded results are relaxed. Clean strict degree 12 retrieves
98.94% of common reference links but rejects 15,930 and selects none of
584 available long-rest returns. The additive comparator remains offline.

- Accept strict M2, the historical horizon and experimental tolerant adjacency
  explicitly. Report the graph, objective, budget and tie policy. The exact
  additive optimum is a relaxation when timing choices conflict. Check the
  whole path and report violations separately. Observed simultaneous polyphony
  bounds strict covers only.

- Keep the Python A comparator for parity. Add an offline host-independent Rust
  minimum-cost path cover over compatible forward links with one predecessor and
  successor at most. Compare the A horizon with M2 degree sweeps including re-entry.
  Use checked integers, canonical ties, explicit infeasibility and work limits.
- Minimize additive link cost plus a price per chain. Sweep birth prices and feasible
  count bounds separately. Use applicable lower bounds and no reference counts
  in inference. Allow dynamic births and ends. Enforce pins, scope and drum policy
  before editor use. Verify against enumeration up to eight events and compare costs
  with the Python optimum on common graphs. Ties may change partitions.
- Measure regret only under identical feasible sets and objectives. Global includes
  state-dependent terms. Its raw score cannot serve as this comparator. Report F1,
  membership, exchanges, fragmentation and resources. Use exact optimization as
  a control and complementary proposal generator.

### T2 · Timing-consistent separation

[Completed offline](t2.md) on 1,220 trials and 25 configurations. Conflict
branching proved every joint optimum within budget. On mild it removes
34 invalid bounded12 covers but adds 28 breaks. Membership changes by
+0.0015 percentage points. Conditional / full F1 reach 72.56 / 56.40,
below snap then trim at 76.24 / 59.34. Keep the continuous consistency
check as a feasibility constraint. Preserve preprocessing and permissive
controls. Calibration, discrete rhythm and independent rights-cleared
observations remain open. No production or Analysis Laboratory changes.

### M5C · Generate diverse alternatives and preserve identity

Follow the [T2 design brief](t2.md#m5c-design-brief). Clean strict12 lacks
1,389 of 1,973 long returns and prices all 584 retrieved above birth.
Duration-relative rest recovers 299 but raises exchanges from 2,567 to
2,910. Vary return routes and prices independently. Carry dormant identity
through splices and test consistent anchor permutations with M5B pins,
T2 timing constraints and bounded alternative generation.

The original complete-output experiment cannot reach +1 point on the old collapsed
sample. Even hindsight gained only +0.17. Expand with bounded k-best covers, alternative
retrieval budgets and births, and compatible segment switches. Protect long-lived
chains at splice boundaries, test identity anchors across rests and retain the controls.
Compare at matched work including a structure-free generator. Count distinct partitions,
union recall, feasible choices, missing links and both whole-output ceilings separately.

Before M5D require ≥2 points of **feasible** family-macro F1 headroom over the strongest
fixed control on the intended validation stratum while retaining membership within one
point of its own strong control. Check the same outputs against both gates. Reject
excess fragmentation and part loss. Improve retrieval and identity constraints first
if this fails. The current union recall and link-maximizing oracles do not establish
this joint headroom.

### M5D · Score a fixed expanded pool

Compare a common base score with and without frozen evidence, including shuffled,
PPQ-only, order-only, equal-search and oracle-structure controls. Separate gains
from more search. A frozen pair bonus is additive. Triples, figure completion, voice
interactions and role spans require contextual scoring. Avoid counting the same motif
at every edge. Require exact disabled parity, reconciled traces, ≥1 point validation
family-macro link F1 over the best preselected equal-work control, membership
non-inferiority, no meaningful part regression and no new violations. Require independent
musical evaluation and the stronger confirmation gates below before promotion.

### M6 · Infer roles and represent functional parts

Compare time-varying associations of streams with parts, chord groups with internal
voice links and overlapping role spans. Keep observed events, inferred structures,
candidate chains, part readings and confirmed edits distinct. Use the
[part criteria](transcription.md) for chords, handoffs and uncertain identities.

- Test path-local role scores first on reference paths, then on proposed chains. Compare with
  skyline, lowest-note and register-only baselines. Include exchanged roles and coequal parts.
- Target ≥ 5 points macro role F1 over simple baselines and positive incremental free-link
  F1 on validation at matched search cost. Reject role coupling if gains vanish when pitch
  rank, channel and repeated rhythm are controlled. Roles can remain optional diagnostics.

### M7 · Integrate higher-order search where M5C/D reveals losses

- Compare contextual Greedy, pre-pruning Global and boundary alternatives for Contig only
  where measured misses justify them. Test additional paid births separately. Include tiny
  exhaustive oracles with at most eight notes and canonical partitions.
- Require exact agreement with the enumerated optimum for the additive restricted comparator
  and for unpruned search over the same feasible set. Quantify bounded-search regret. Target
  ≥ 50% reduction in missing reference links at the affected pruning step and ≥ 1 point
  validation link F1 over an equal-work context-free search. Reject birth changes that trade
  fewer merges for worse global membership or increased count error.

### M8 · Test feedback against the best frozen model — optional research, after M4 and M5D

- Start only if structure errors explain residual assignment errors and held-out development
  examples show that correct links could disambiguate those structures. Use M6 or M7 only
  if separately qualified. Test seed disagreement, wrong keys, false cycles, misleading
  locks, isolated edits and equal-work restarts.
- Require monotone accepted energy, deterministic termination within three sweeps, zero pin
  drift and a gain of ≥ 1 point paired macro link F1 over the better of frozen and equal-work
  alternatives on validation. Require no increase in high-support error at matched coverage.
  If unstable, keep the frozen model. Confirm only the selected configuration on sealed data.

### M9 · Read-only preview — integration and UI, after a successful M5D or later candidate

- First expose a feature-gated, on-demand preview. Return compact alternatives, decision
  traces, tick ranges and disagreement counts. Reuse the second-opinion presentation and
  overlap correspondence. Show unmappable voices as such. Do not enable its lock actions
  in a read-only preview. Add detail on demand rather than another always-open analysis panel.
- Require matching serialized decisions across engine, real browser dispatch and native
  adapter tests. Prove cancellation, failure, stale-response rejection, read-only panes,
  unchanged undo depth, session dirtiness and export bytes for identical editor input.
  Test no audio, CPU-only rendering, blocked external traffic and budget exhaustion.
- An explanation should name the linked notes, evidence and strongest examined rival.
  Example wording — “C5 continues to B4 over the bass change. A4 could also lead to B4.
  The repeated pickup favours A4. Both readings are close.” Distinguish a scored loss from
  an infeasible or unsearched option. Users should be able to find the relevant notes.

### M10 · Opt-in application — engineering and human acceptance, after M9 and confirmation

- Apply only on explicit request, using the existing reassign transaction for a complete
  result. Individual accepted corrections use the normal override path. Keep all legacy
  presets and defaults. No automatic import analysis, persistent graph or export extension.
- Require one undo to restore the prior document, redo equivalence, snapshot and A/B
  isolation, correct labels and solo reconciliation, retained locks, zero outside movement,
  and save/reopen plus corrected MIDI download/reimport with existing verification verdicts.
  Require explicit version handling for older sessions and a tested disable path.
- Repeat manual listening and editing tasks on dense files and real native verification
  where available. Changing a default requires a separate decision after these results.

## Confirmation and rejection rules

Use the [paired protocol](evaluation.md) on previously unseen work families. Proposed minimum
worthwhile gain for a recovery claim is **2 absolute percentage points** of family-macro
consecutive-link F1 over the fixed strong baseline, with a paired 95% interval excluding
zero. Also report the default and all preset results. Require a lower confidence bound above
−1 point for global membership change and above −2 points for link F1 on predeclared
critical strata (real transcriptions, mapped performances, chordal parts, counterpoint and secondary channel controls). Underpowered strata are
inconclusive. Require zero new avoidable overlaps, lock violations, scope leaks or lost events.
Review all severe regressions even if the mean passes.

For a claim of improved editability, separately require a blinded paired preference interval
above chance among decisive judgements, disclose ties and abstentions, and target at least
10% fewer median correction gestures on paired tasks without worse readiness or completion
time. A source gain with an editorial loss stays experimental. An editorial gain alone may
justify an opt-in alternative after review, never a claim of source recovery. Freeze the
chosen target before collecting results. Do not repeatedly tune against a failed test set.

## Engineering contracts for all milestones

### Bounded offline computation

- Keep the root Cargo workspace independent of Tauri. Prefer existing Rust dependencies and
  standard collections, fixed ordering and checked fixed-point costs. Use deterministic
  tie keys including span start, template, note index and canonical partition. Avoid
  hash iteration in decisions. Record precision, pruning and tie rules by version.
- Pilot caps per run might be 12 retained successors per note, 8 candidate segment lengths
  per boundary, 8 retained chord states plus neutral, 3 complete structure paths and 4
  partial motif paths per anchor per depth up to length 12. Generate edges from bounded
  onset buckets and pitch indices, sample high-frequency motif buckets deterministically
  and record saturation. Cap proposals **before** Cartesian expansion. Always preserve
  constraints even if supporting links fall outside the shortlist.
- For `N` events, sorting costs `O(N log N)`. A sweep with fixed pitch bins avoids a dense
  tick array. With `B` boundaries, `L` allowed lengths, dictionary size `D` and `K` retained
  states, aim for `O(B L (D + K²))` work with prefix mass summaries and bounded predecessor
  states, and `O(B K)` backpointers for a fixed number of alternatives. Decode slow key
  states separately to avoid a full key/chord product. Store `O(N k)` edges at degree `k`.
  Bounding storage alone does not bound discovery. Count examined candidates, bucket hits,
  path extensions, transitions and peak beam states too.
- Avoid a second full search on every edit. Begin with explicit requests, one in flight
  per editor and a host-level concurrency limit. The browser server uses a thread per
  connection. Keep the native window responsive. Stale-result rejection protects state,
  but does not stop CPU work. Check deterministic work limits between phases, support
  cooperative cancellation and return an unavailable preview on timeout. Never choose
  a different partial partition based on machine speed.
- Measure cold and warm release runs separately, record OS, toolchain, 4-core limit, 16 GB
  target, peak resident memory, serialized size and end-to-end latency. Start with 30 warm
  repetitions per dense fixture. Historical Global timings in the
  [log](../history/PROGRESS_LOG.md) precede later changes. Remeasure on the same machine.
  Target p95 ≤ 1 s for evidence alone on 3,770 notes, ≤ 5 s for an interactive proposal,
  ≤ 256 MiB incremental memory and ≤ 4 MiB of additional response data. Keep legacy p95
  within 5% of control on the dense workload with the feature disabled. A slow research
  sweep over all presets belongs in the harness only.
- Stress 10,000 and 50,000 notes, giant simultaneous clusters, repeated identical patterns,
  huge sparse tick ranges and malformed meter. Require bounded completion or explicit
  budget refusal without partial writes. If targets fail, reduce retrieval, defer optional
  detectors or stay offline in the research harness. Preserve the original editing path.

### Host, editor and persistence

1. Add any future command in [engine operations](../../crates/voice-engine/src/operations/midi.rs),
   [browser dispatch](../../crates/browser-server/src/lib.rs), [Tauri wrappers](../../src-tauri/src/commands.rs)
   and [registration](../../src-tauri/src/lib.rs), plus [typed commands](../../src/lib/tauri/commands.ts)
   via [the platform boundary](../../src/platform/backend.ts). Send the materialized document
   and constraints. No new file access is required. Keep localhost, workspace validation,
   body limits and structured errors. Share Rust scoring across hosts. Existing TypeScript
   selectors keep their independent interaction semantics.
2. Capture document identity, branch, revision, monotonically issued request ID, immutable
   input reference and normalized settings including model version, cap, lock set and scope.
   Check authority and all of them again before display or commit. Undo can reuse a revision.
   Reject stale responses after switching side, importing, restoring or editing. Never use
   a viewport, selection filter or playback mix as the analysis universe.
3. Cache only after profiling. Key independent evidence by canonical content and relevant
   timing metadata, routing policy and detector version. Include source provenance where
   grouping uses it. Recompute assignment-dependent evidence on any changed pins or settings.
   Invalidate distant repeats and key paths too. Start with full recomputation. A session
   reopen must work with an empty cache.
4. Separate analysis support from legacy confidence. A new assignment-producing algorithm
   needs explicit backend provenance, model and parameter versions, search and fallback
   identity, and matching frontend types, snapshot settings and comparison gates. Follow
   the algorithm-version bump rule when changing base assignments. Never stamp an unchanged
   legacy result as a successful new solve. Do not compare unrelated confidence scales.
5. Before persisting a new mode, update the session reader, writer, recovery and tests.
   If a v2 reader would silently coerce it to Greedy, use a new format version with explicit
   migration of old files and rejection of unsupported newer ones. Preserve the assignment
   and user edits even when reanalysis is unavailable. Keep MIDI conductor, per-voice tracks,
   markers, melodic/percussion roles and strict readback semantics unchanged.

### Repeatable checks

For future engine changes run `npm run rust:fmt`, `npm run rust:clippy` and `npm run rust:test`
plus the versioned evaluation harness. For integration run `npm run verify`, `npm run test:e2e`
and `npm run test:browser` with provisioned Chromium. Add real-HTTP contract tests and mocked
race tests. Use the separate native gates and Windows harness when available. Maintain the
[manual checklist](../MANUAL_TEST_CASES.md). Report skipped and failed checks. If disabling a
feature cannot reproduce the legacy path, halt integration before interpreting accuracy.

## Decisions that still need evidence

| Question                                           | Evidence that would change the plan                                                                                                                                               |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which target matters on time-multiplexed channels? | If blinded musicians repeatedly prefer two streams where authors used one, retain separate task profiles and report the trade-off.                                                |
| Does harmony resolve enough contested edges?       | If even oracle chords fail to help beyond rhythm and register, stop coupling harmony and prioritize recurring paths.                                                              |
| What actually limits recovery?                     | Low candidate recall points to retrieval or births. High recall with poor ranking points to the objective. High annotator disagreement favours alternative display.               |
| How much key vocabulary is justified?              | Add modal or extended templates only for recurring supported errors with acceptable false positives. Defer additional MIDI metadata until measured omissions warrant parser work. |
| Can feedback be trusted?                           | Seed-sensitive decisions, self-dependent evidence or no gain over matched search support the frozen design.                                                                       |
| How often is abstention useful?                    | If the queue finds fewer real errors per review than current flags and disagreement, improve calibration or keep existing review defaults.                                        |
| Can the claim generalize?                          | Independent licensed work families and credible blinded annotations determine whether confirmation is possible. Lack of either limits the conclusion to the tested material.      |
