# 1 · Executive summary

**Version 1 · 2026-12-19 ·** based on `EXAMPLE_USER/midi-voice-separator` branch `feat/m4-5-analysis-lab`, commit
`5848df6` (2026-12-19 13:01 -0400). This is a living document; see the [research log](research-log.md) for what changed.

## Where the project stands

- **Implemented:** three separators (Greedy, Global beam, Contig) × four cost presets; and, as diagnostics only, an
  assignment-independent Rust timeline (M2), a sparse successor graph, recurring-figure detection (M3), harmonic paths,
  local keys and resolution hypotheses (M4), and a read-only Analysis Laboratory (M4.5).
- **Planned:** using that structure to choose between assignments (M5), roles (M6), expanded search (M7), feedback /
  joint inference (M8), preview and opt-in application (M9–M10), a real-music annotation pilot.
- **The design is sound and unusually careful.** Structure is computed without voice assignments and frozen while
  assignments are compared, which is the right answer to the circular-dependency problem. I recommend keeping it.
- **The evidence base is the weak point.** Every measured number comes from 32–44 short synthetic passages written for
  the project. `main` is five months behind and contains none of the research work.

## Principal findings

1. **On 346 real public-domain pieces (Bach chorales, Palestrina, Monteverdi) with all channels collapsed, the import
   default Greedy/Balanced is the worst mode on every metric** (link F1 82.4, membership 47.6). **Contig has the best
   local links (94.1) but Global keeps whole voices together far better** (membership 88.6 vs 78.6; Palestrina 69 vs 46):
   Contig's errors are voice exchanges. The repository's synthetic benchmark predicted the link-F1 ranking correctly.
   ([07](07-experimental-findings.md), Experiments A and A2)
2. **The existing twelve outputs make the same whole-piece mistakes.** Choosing the best of them for each piece with
   hindsight gains only 0.17 points of link F1. The planned M5 milestone (rerank complete existing outputs using frozen
   structure, gate +1 point) therefore cannot succeed with the current candidate pool, regardless of how good the
   structural evidence is. **Link-level recombination does have room:** 96.1% of reference links appear in at least one
   output (88% vs 83% best-fixed on Palestrina).
3. **An exact minimum-cost path cover (implemented here) is not a replacement.** With only pitch and gap costs it loses
   2.8 points of link F1 to Contig on chorales; its apparent 0.9-point win on Palestrina comes from fragmenting pieces
   into ~28 extra chains (lowest membership of all systems) — a demonstration that link F1 must never be reported alone.
4. **Renaissance polyphony is a free, large, hard benchmark** (~83–85 F1) for exactly the cases the synthetic passages
   imitate: crossings, unisons, staggered entries, rests.
5. **Literature:** the field converges on "score links, then enforce one predecessor/one successor exactly"; the best
   published systems (CPJKU 2023/2024) use a Hungarian assignment as their last step. Long rests and voice re-entry are
   a named failure of every family. No published work evaluates on chip or tracker music, and none demonstrates that
   joint structure-and-voice inference improves separation itself. ([03](03-literature-review.md))

## Highest-value recommendations

| # | Recommendation | Type | Effort |
| --- | --- | --- | --- |
| R1 | Add a public-domain real-music development set (the Experiment A extractor and scorer) beside the synthetic controls | extends M1 | small |
| R2 | Diversify M5's candidate pool (exact cover, k-best covers, segment recombination) and gate M5 on measured oracle headroom | challenges M5 | medium |
| R3 | Implement the exact min-cost path cover in Rust now as a comparator and evidence host | moves part of M7 earlier | small–medium |
| R6 | Re-examine the Greedy import default (worst on every metric here) once confirmed on chip material with known source channels; pick Contig or Global by target (local links vs whole voices) | new | small |

Details, hypotheses, falsification criteria and Rust integration points are in the [roadmap](08-research-roadmap.md).

## What is not yet established

Nothing here has been tested on chiptune or tracker music with known source channels, on performed timing, or against
human judgements. The real-music results use notated voices as ground truth. Treat finding 1 as strong evidence about
notated polyphony and as a hypothesis for the app's own repertoire.
