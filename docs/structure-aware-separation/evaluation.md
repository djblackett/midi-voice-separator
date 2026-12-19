# How to tell whether separation improved

[Proposal](README.md) · [Baseline](baseline.md) · [Roadmap](roadmap.md)

The [real-score study](real-music.md) implements M1.5 and the first M5A probes.
Use the [transcription and part protocol](transcription.md) for the primary objective.
The [synthetic development pilot](results.md) implements part of this protocol.
The [M4 report](harmony.md) applies the structural metrics to original synthetic passages.
Freeze the version, split, metrics, exclusions and thresholds before opening a test set.

## Two questions, two verdicts

| Question                                    | Reference                                                                                 | Primary observation                                                                                                        |
| ------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Did we recover the authored chains?         | Verified source membership with a reliable event map                                      | Consecutive-link F1 per piece and whole-piece partition agreement                                                          |
| Could a musician reasonably use this split? | Independently annotated alternatives and blinded comparisons under a stated editing brief | Agreement on required and prohibited links, acceptance of a coherent full reading, paired preference and correction effort |

For a known rapid C–G–C–G hardware stream, splitting out two pulses loses source links.
A musician transcribing perceived layers might prefer the split. Publish both findings with
their task descriptions. Conversely a perfect channel reconstruction can produce an unusable
monophonic part when a channel contains block chords. Mark such parts as outside the
monophonic recovery domain, report their frequency and retain them for the editorial study.

## Constructing a corpus

1. **Synthetic controls.** Author short independent parts with explicit event keys and
   generation seeds. Write expected chains and acceptable alternatives before running a
   separator. Include diagnostic pairs differing by only a bass change, a pickup, a held note,
   a repeated pattern, or a crossing. Include genuine nulls where structure adds no information.
   Use multiple independent generators or hand-authored examples to avoid rewarding the
   detector for reproducing its own grammar.
2. **Known-source pieces.** Collect original or redistribution-cleared general arrangements with
   independently authored monophonic parts and verify against the source representation. Audit
   shared channels, within-part overlap, percussion, ornamentation, missing releases and ties.
   Tag tracker channels, score voices and instrument stems separately. A track name or the
   current editor's export marker is insufficient evidence.
3. **Controlled degradation.** Derive all views from the same event table. Preserve a clean
   channel view, flatten track/channel for pitched notes, then separately test channel swaps,
   partial merging, quantization jitter, dynamics normalization and PPQ rescaling. Preserve
   drum policy explicitly. Strip labels, markers and source-encoding IDs. Canonicalize or
   permute equal-time serialization and check that residual order does not leak the answer.
   Keep raw imports for the product benchmark and matched observations for causal comparisons.
4. **Editorial challenge set.** Sample dense collapsed channels, sparse solos, fast fake
   chords, counterpoint, crossing, deliberate dissonance, unstable metre, non-tonal passages,
   effects and long rests. Include intact-channel and ambiguous cases. Sample easy and hard
   passages before seeing candidate results. Preserve entire works for long-range tests.
5. **Independent structural annotation.** On a stratified subset, record chord spans and
   alternative roots, bass or pedal, centre changes with tolerances, uncertain boundaries,
   resolution links, figure occurrences and transformations, local roles, and explicit
   silence, unknown and unannotated regions. Keep structure and assignment annotation passes
   independent. Unannotated material is missing evidence.

The [current fixtures](../../fixtures/README.md) remain regression and performance material.
The two dense variants contain 1,231 versus 3,770 notes. Treating one as the other's answer
key would confound missing notes with assignment errors. Keep both in development as one
work family. The two-note file
tests mechanics. The [matching fixtures](../../crates/voice-engine/tests/fixtures/content_matching)
test identity policies. None supplies expert voice judgements.

### Identity and reproducibility

Maintain a versioned manifest per work with an opaque family ID, licence and redistribution
evidence, source type, file digest, transform recipe and seed, split, PPQ, meter, warnings,
texture tags, annotation version, exclusions and adjudication status. Audit embedded metadata,
record redistribution terms in [fixture provenance](../../fixtures/README.md) and ship only
approved synthetic or licensed material. Keep identifiers anonymous and annotations local.
No network fetch, account, listening device or model download belongs in automated evaluation.

Keep a separate reference table with an event key, true part, ordinal in part, source span,
transformed event key, acceptable alternative set and certainty. The solver receives only the
blinded observations. Parse every derived file back through Rust. Verify the expected multiset
of pitch, normalized onset/end, velocity and channel **after** transformation. Join via the
generation map and verified unique events. Reject or quarantine FIFO changes and missing events.
For indistinguishable duplicates keep equivalence classes. Record the range over all consistent
matchings on tiny cases, otherwise mask incident links and report the lost denominator. Never
choose an occurrence ordering to maximize apparent recovery.

For external comparisons, use document-qualified trusted pairs from the current matcher for
diagnostics. Report exact, fuzzy, ambiguous and missing counts by side. Its 50% comparability
gate is too weak for gold scoring. Require verified bijection on the primary blind benchmark.
Report incomplete external matches separately. Do not drop unmatched interior events and link
their neighbours artificially.

Group all arrangements, loops, mutations, transpositions, repeated excerpts and generator
families before splitting. Check interval/rhythm fingerprints for near duplicates across
splits. Keep a development set for feature design, a validation set for choosing a configuration
and a sealed test set for one decision. Use grouped cross-validation for a small pilot and
label its results exploratory. Determine the required independent work count from pilot
variance of paired differences and the desired precision. More windows of one song cannot
resolve a shortage of works. After inspecting test errors, retire that split to development
and obtain new held-out material for the next confirmatory claim.

## Measuring recovery

For each monophonic reference or prediction, form directed edges between consecutive events
in a part, including across rests. Use event keys and temporal order. A chain of one has no
edge. Exclude percussion and mask unscorable endpoints symmetrically after constructing the
edges. In locked trials report free–free and free–pinned separately and exclude pinned–pinned.
Never count a lock as a successful prediction. Use a separate strict lock-violation count.

```text
T = number of predicted links also in the reference
P = number of predicted links
G = number of reference links
precision = T / P      recall = T / G      link F1 = 2T / (P + G)
```

Undefined ratios are marked unavailable. One empty edge set against a nonempty one gives F1
zero. When both are empty, report that count and evaluate the partition and singleton count
instead. This follows the consecutive-note idea in
[HMM-based voice separation, §4.2](https://homepages.inf.ed.ac.uk/steedman/papers/music/VoiceSeparation.pdf).
Score returned control fallbacks too. Missing assignments, illegal overlaps or lost notes on
feasible primary cases fail the run. Do not average invalid outputs away.

**A useful unit test** — Reference chains `a b c d` and `e f g h`, with simultaneous
pairs in the two rows, become `a b g h` and `e f c d`. Four of six links survive, so F1
is 2/3. Maximum one-to-one overlap recovers only four of eight note memberships. A single
exchange in a long piece can leave almost all links correct while swapping half the work.
Pure renumbering gives both scores one.

### Companion metrics

- **Global membership.** Maximize shared notes over a one-to-one assignment of predicted and
  reference chains, padding by empty rows or columns. Divide matched mass by all scorable
  events. Use one mapping per work, never a fresh one per bar. Validate fixtures against
  [voice correspondence](../../src/domain/midi/voiceCorrespondence.ts). Report ties, splits,
  merges, singleton counts, absolute voice-count error and co-membership precision/recall.
- **Where errors happen.** Segment at crossings, long rests, chord boundaries, recurring
  figures and role handoffs. Report supported denominators and broken links by stratum.
  Separate typical recovery from cap-infeasible, contradictory-lock and drum stress tests.
- **Where search fails.** Measure reference successor recall before and after pruning, best
  F1 among complete generated candidates, selected F1 and their difference. On tiny exhaustive
  cases compare best reachable energy, selected energy and reference quality. An optimal
  solution of a bad objective is a scoring failure.
- **Uncertainty.** Measure link error among proposals accepted above successive support
  thresholds, coverage at each threshold, and errors found in the first 10% of the review
  queue versus random, existing flags and second opinion. If fitting probabilities, calibrate
  on validation families only. Report reliability bins and Brier score on held-out, uniquely
  labelled links. Never treat a deterministic pin or pruned singleton as observed certainty.

### Musical legitimacy

Have at least two musicians independently annotate a passage without system identities or
source tracks. Give them the same brief, e.g. “produce monophonic editable lines preserving
perceived continuity”. Ask for complete partitions where possible, required links, forbidden
links, interchangeable decisions, uncertain passages and rationale. Record inter-annotator
link F1 and disagreement before adjudication. A third review can resolve factual errors while
retaining mutually defensible readings. Keep original and adjudicated records separate.

Report agreement against each reference, the mean and the best **whole coherent** alternative
on the fixed passage. Score the fraction of required links kept and prohibited links taken
on adjudicated regions, listing coverage. A union of locally permitted edges can create an
impossible hybrid. For example, two valid ways to pair two departures with two arrivals do
not authorize both arrivals to follow the same departure. The best-of score is optimistic
and grows with the reference count. Report that count and never substitute it for recovery.
Allow a novel reading to receive blinded review under the same criteria for both systems.

Randomize A/B order and anonymize colours and names consistently. Use the same viewport,
context, controls, mix and optional instrument. Permit ties, both unacceptable and abstention.
Record blind preference, severity of breaks, number of affected notes, correction gestures
and time to agreed readiness. Counterbalance task order and separate learning effects from
algorithmic improvement. Use visual-only and listening trials as separate strata. Keep these
human judgements distinct from automated regression tests.

## What to compare

| Experiment          | Hold fixed                                               | Vary or measure                                                                                                                                                                    |
| ------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product controls    | Exact baseline commit, import policy, files and pins     | Default Balanced/Greedy, suggested preset, all 3 modes × 4 presets. Choose one strong fixed comparator on validation. Report the best per test piece only as an oracle.            |
| Confound checks     | Identical observation table and local costs              | Input order alone, PPQ-aware gap alone, cap, channel availability, then search capacity alone                                                                                      |
| Structural ablation | Same candidates, search and budget                       | Each cue alone, full minus one, all disabled, shuffled context and deliberately incorrect keys. Compare truth-supplied structure on annotated development cases only as a ceiling. |
| Inference           | Same features, constraints and total expansion allowance | Frozen selection, contextual beam, extra single-pass work and bounded feedback with multiple seeds                                                                                 |
| Editing             | Same held-out passages and predefined lock schedules     | No pins, sparse correct seeds, misleading fixed anchors and scoped solves. Measure free-link quality and outside drift.                                                            |

For chord and key paths, measure duration-weighted agreement at root, quality, inversion and
centre levels separately on annotated time, top-k recall and unknown coverage. Match boundaries
one-to-one within a preregistered tolerance (start with 1/8 quarter for chord changes and the
annotated interval for modulation). Report false changes per 100 quarters and missed boundaries.
Score resolution edges by F1. Match figure occurrences one-to-one by note-set
Jaccard at least 0.75 and verify the transfer interval. Report precision and recall by type.
Use per-role F1 on annotated note spans, preserving multi-label readings. A good chord score
alone cannot promote a separator.

Average views within work families before averaging families equally. Report micro counts too.
Resample **paired families** with replacement using a fixed seed, e.g. 10,000 replicates,
for 95% intervals on differences. Preserve nested passages and raters, report rater sensitivity
and avoid independent-note significance tests. Predeclare one primary contrast and label
other comparisons exploratory. Publish a per-family regression table, coverage, fallbacks,
release timing and memory, versions, configuration and split digest. The [roadmap](roadmap.md)
sets provisional decision thresholds. A small or inconclusive test supports further study only.
