# 2 · Repository assessment

Basis: `EXAMPLE_USER/midi-voice-separator`, branch `feat/m4-5-analysis-lab`, commit
`5848df626737c5b95e58f4218fc37b0e0561fc99` (2026-12-19 13:01 -0400). See the [research log](research-log.md) for the
branch stack. `main` (`ba986fb`, 2026-07-16) does not contain any of the structure-aware work.

This assessment was made from the code and the repository's own research documents
(`docs/structure-aware-separation/`). It reproduces the repository's synthetic benchmark (it ran green on Linux) and
then adds independent measurements on real music ([07](07-experimental-findings.md)). It does not re-audit the editor,
persistence or UI, which are outside the research question.

## 2.1 What is implemented, planned and proposed here

| Capability | Status at `5848df6` | Where | Comment |
| --- | --- | --- | --- |
| Greedy, Global (beam), Contig separators × 4 cost presets | **Implemented**, production path | `crates/voice-engine/src/midi/voice_assignment.rs` | Cost verified in code (see 2.2). Algorithm version 1. |
| PPQ-, meter-, assignment-independent musical timeline | **Implemented** (M2), diagnostic only | `midi/timeline/mod.rs` | Rational quarter distances, half-open spans, prefix pitch-class occupancy. |
| Sparse successor graph (degree ≤ 12, default 7 for evidence) | **Implemented** (M2), not used by any separator | `midi/timeline/successors.rs` | 100% M1 link recall at degree 7; known long-gap re-entry miss. |
| Recurring figures: rhythm/melody recurrence, ostinato, pitch-class cycles | **Implemented** (M3), diagnostic only | `midi/figures/` | 88/98 synthetic occurrences; 9/11 precision where collapse removed routing. |
| Harmony: variable-span chord decoding, local key centres, pedal, resolutions | **Implemented** (M4), diagnostic only | `midi/harmony/` | Synthetic gains over quarter templates (+25.6 boundary F1). |
| Analysis Laboratory (read-only UI over M2–M4) | **Implemented** (M4.5) | `crates/voice-engine/src/analysis/`, `src/features/analysis-lab/` | Explicitly does not qualify any detector for separation. |
| Synthetic evaluation harness and frozen M0 baseline | **Implemented** (M0/M1) | `evaluation/*.py`, `freeze.tsv`, `passages.txt` | 32 passages / 16 families, ~250 links per view, development split only. |
| Frozen-evidence reranking of complete assignments (M5) | **Planned** | roadmap | First experiment that would let structure change an assignment. |
| Roles (M6), expanded search (M7), feedback/joint inference (M8) | **Planned, optional** | roadmap | M7 names min-cost path cover / bipartite matching as an exact comparator. |
| Preview and opt-in application (M9–M10) | **Planned** | roadmap | |
| Real-music benchmark, annotation pilot, validation/test split | **Planned, open** | evaluation.md, results.md | "Obtain at least twelve cleared works" is still open. |
| Exact min-cost path-cover comparator | **Proposed in repo, not implemented** → **implemented here as an isolated experiment** | [07](07-experimental-findings.md) | |
| Public-domain real-score benchmark (chorales, Renaissance polyphony) | **Not in repo** → **built here as an isolated experiment** | [07](07-experimental-findings.md), [06](06-datasets-and-evaluation.md) | |

## 2.2 Mathematical formulation of the existing separators

Notation: notes `n` sorted by (onset, pitch, end, track, channel, id); a voice state `v` carries last pitch `p_v`, last end
`e_v`, running min/max pitch, last channel `c_v`, note count. PPQ-independent constants are in **absolute ticks**.

**Local cost of appending `n` to `v`** (verified in `score_candidates`, lines 1638–1700):

```
cost(v, n) = |p_n − p_v|
           + r · max(0, p_n − max_v, min_v − p_n)        [only after 2 notes]
           + g · min((s_n − e_v) / 960, 1)               [g = 4; ticks, not quarters]
           + x · #{sounding voices u: min(p_v,p_n) < p_u < max(p_v,p_n)}
           − c · [c_n = c_v]
```
with presets (r, x, c) = Balanced (1.5, 2, 3), ChannelPriority (1.5, 2, 12), RegisterPriority (4, 3, 1),
StrictChannel (0, 0, 1000). Compatibility requires `e_v ≤ s_n` (strict monophony).

| Mode | Optimization problem actually solved | Complexity | Assumptions it bakes in |
| --- | --- | --- | --- |
| **Greedy** | `argmin_v cost(v, n)` per note in order; open a voice if none compatible. Myopic. | O(N·V) | Every note continues the cheapest compatible voice; never voluntarily opens a voice while one is free, so alternating non-overlapping lines merge. |
| **Global** | Beam search (width 32) over the next 16 unlocked notes, top-3 compatible reuses per parent plus a birth when below an interval-scheduling lower bound; minimizes the **sum** of local costs over the window; commits the oldest note and slides. | O(N · 16 · 32 · 3) ≈ O(1500 N) node expansions, plus replay | Additive local costs; dense onset groups exhaust the 16-note horizon; pruning before any non-local evidence. |
| **Contig** | Chew–Wu-style: split at polyphony changes; inside a contig pair voices by same channel then pitch order; join fragments across boundaries by a non-crossing sequence alignment using the first note, birth cost 100,000. | ~O(N log N) + alignment per boundary | Pitch order is preserved inside equal-polyphony regions, so a crossing inside a contig is unreachable. |

Confidence is a clipped local margin (`/6`) and is not a probability; the repository already says so.

## 2.3 Strengths

- **Discipline about evidence.** The roadmap's gates (frozen evidence before feedback, equal-work controls, paired
  family-level bootstrap, sealed test, "a failed gate ships nothing") are stricter than most of the literature reviewed.
  The circular-dependency problem is already handled by design: structure is computed assignment-independently and is
  frozen while candidate assignments are compared. I agree with this ordering (see [08](08-research-roadmap.md)).
- **Host-independent, assignment-independent analysis.** The timeline, figure and harmony modules take only note
  observations. That is exactly the property needed to avoid reinforcing separation errors, and it makes the analysis
  reusable in a DAW.
- **A correct diagnosis of why harmony alone cannot separate voices**: every partition of the same notes has the same
  pitch-class content, so only *which predecessor a note continues* can carry harmonic evidence (README §"A decision
  that harmony can change"). This is a sharp point that the joint-inference literature does not state as plainly.
- **Retrieval measured separately from ranking** (M2 recall curve). This separation is what the literature lacks.

## 2.4 Limitations and risks

1. **No real music anywhere in the evidence base.** Every number in `results.md`, `timeline.md`, `figures.md` and
   `harmony.md` comes from 32–44 short, original passages authored by the same process that designed the detectors.
   The documents acknowledge this. The consequence is stronger than stated: the ranking of the three modes on M1
   (Global/StrictChannel best with channels, Contig best collapsed) is a statement about those passages. Experiment A
   tests it on 498 real pieces.
2. **The benchmark is small enough that one passage moves a family mean.** M1 has ~250 links per view; a single
   changed link is 0.4 points micro, and family-macro averaging over 16 families makes each family worth 6.25 points.
   The proposed 1–2 point gates (M5, confirmation) cannot be resolved on this corpus.
3. **Gap cost is in ticks, capped at two quarters at 480 PPQ.** Beyond 960 ticks every rest costs the same (4), so a
   voice returning after a two-bar rest is not distinguished from one returning after a quarter rest; and the meaning
   changes with PPQ. The baseline doc flags the PPQ dependence; the cap is an additional, separate limitation for re-entry.
4. **No exact comparator.** Without an optimum of the same additive objective, one cannot tell whether a Global error
   is a search error (beam) or a model error (objective). The repo plans this for M7; it is cheap enough to have now.
5. **Contig's within-contig pitch-order pairing makes crossings unreachable** (documented). On chorales and Renaissance
   polyphony crossings are real; Experiment A measures how much this costs in practice.
6. **Ground-truth concept is "recoverable source chains" on tracker-like material.** That is a sensible primary target
   for this app, but there is no public corpus with that ground truth. Score-based corpora give *notated* voices, which
   is a different but well-defined target. Both should be reported, labelled as such.
7. **The evidence modules have only been evaluated for their own detection tasks on synthetic data.** None has yet been
   shown to change a contested link (that is M5, still open).

## 2.5 What not to duplicate

The repository already has, in writing, a protocol for: event-map verification, blinding, family grouping, link F1 and
membership metrics, ambiguity handling, paired bootstrap, ablations, resource budgets and integration contracts. This
research collection does **not** restate those. Where it proposes something, it says whether it extends a milestone
(e.g. "M1: add public-domain notated-voice corpus"), challenges one, or is new.
