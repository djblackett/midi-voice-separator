# V2 · Timing and architectural implications

Version 2 · 2026-12-19. Scope as briefed: a reliable tempo map is assumed; beat tracking and rubato analysis are out of
scope for now. Labels: **[measured]**, **[published]**, **[inferred]**, **[hypothesis]**.

## 1. Three clocks

| Clock | Meaning | Source in the repo | Should be |
| --- | --- | --- | --- |
| Physical time (ticks under the file's tempo map) | when the transcriber heard the note | parser ticks | the source of truth; never rewritten (repo already says so) |
| Beat-relative musical time | position on the user-supplied tempo grid | M2 `quarters`, `position` | a derived, rational view |
| Inferred rhythmic intent | which grid value a performed note *means* (e.g. "this is an eighth that ends at the next beat") | not implemented | a **separate, revisable hypothesis layer** with alternatives |

The repository already separates the first two. V2's measurements say the third is required, and that the
separators currently consume the first directly.

## 2. Where the current architecture breaks on transcribed input

**Hard monophony and exact boundaries [measured].** Every separator mode requires `end_prev ≤ start_next` inside a
voice; Contig requires exact equality of polyphony inside a contig; the M2 successor graph allows only "strictly later
onsets at or after release". On real-music test pieces:

- onset jitter of **2 ms** standard deviation already drops Global/Balanced from 86 to 46 link F1 and Contig from 88 to
  50 (Experiment B2); at 10 ms all repository modes sit at 40–44;
- a release bleed of **25 ms** (every note held slightly long) drops all repository modes to **15–17** link F1, because
  every legato successor now overlaps its predecessor and the voices are forced to alternate;
- in the render → Basic Pitch round trip, onsets were accurate (median |error| ≈ 4 ms) yet 33–48% of legato pairs
  overlapped after transcription, and timing alone took Global from 90 to 39–49 link F1 (Experiment C, L1 → L2).

The failure is a **threshold at zero**: there is no graceful region. This is a property of the compatibility rule,
not of the cost weights.

**M2 successor graph [inferred].** Its eligibility rule ("at or after release") will drop the true successor
whenever a release bleeds, so retrieval recall on transcribed input will collapse in the same way before any scoring
happens. M2's 100% recall figure applies to clean input only.

**M3 figures [inferred].** Recurrence matching uses 1/32-quarter timing tolerance and 1/16-quarter bins; 1/32 quarter
is 15.6 ms at 120 qpm, so onset jitter above ~10 ms will split matches across bins. Its strands also walk the graph,
so they inherit the eligibility problem.

**M4 harmony [inferred].** Duration-weighted occupancy is fairly robust to small timing noise, but release bleed adds
spurious overlap mass at every chord change and the variable-span segmentation keys on change points (attacks and
releases), which multiply under jitter. Expect boundary F1 to degrade before root agreement does.

## 3. Non-destructive remedies and what was measured

| Remedy | What it changes | Result | Status |
| --- | --- | --- | --- |
| **Soft compatibility** (allow overlap ≤ half the earlier note, successor must end later; McLeod & Steedman's rule) | eligibility rule in the solver | Path cover with it: 85 link F1 at 25–100 ms bleed vs 20 strict; 75 at 10–40 ms onset jitter **[measured, B]** | proposed for the separators and M2 |
| **Tail trim** (end a note at a nearby-pitch onset that starts in its last 150 ms) | a preprocessing copy only | recovers much of the loss for the repo modes (see B summary) **[measured]** | heuristic; can cut real held notes |
| **Grid snapping** to 1/16 under the given tempo map | a preprocessing copy only | at 2 ms jitter, Global 46 → 83; at 20 ms Contig 43 → 83 **[measured, B2]**; costs ~1 point on clean pieces; fails for 50–100 ms bleed | cheapest fix given a reliable tempo map |
| **Grid + trim** | both, on a copy | mild combined errors: Contig 29 → 72, Global 28 → 68; still nothing above 52 at duration log-sd 0.5 **[measured, B2]** | best measured preprocessing |
| **Rhythmic-intent hypotheses** (keep k candidate grid interpretations per note with costs) | new layer between parser and analysis | not implemented | **[hypothesis]** best long-term design |

**Recommendation.** Keep physical ticks untouched. Add an *observation view* layer that the separators and M2–M4
consume: (a) onsets snapped to the tempo grid within a tolerance, with the residual kept as a feature; (b) ends
replaced by an *interval* `[earliest plausible end, latest plausible end]` rather than a point; (c) a compatibility
predicate that is soft (cost grows with overlap) instead of boolean. All three are reversible, have no effect on the
document, and each can be ablated.

## 4. What not to build yet

Beat tracking, tempo-map inference and unrestricted rubato. The measurements show the separators fail at noise far
below what a tempo-map error would produce, so tolerance comes first; tempo inference adds a second error source on
top of an unsolved first one.
