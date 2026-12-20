# E2 handoff · Musician-seeded pattern search

For the coding agent implementing E2 in `EXAMPLE_USER/midi-voice-separator`. Self-contained; evidence in
[05](05-experiments.md), design reasons in [06](06-query-by-example-recommendations.md) and
[10](10-repository-architecture.md). Do not change separation defaults, E1 code or any existing behaviour.

## Goal

Given the ids of notes the musician selected, return other occurrences of that material in the same
document, each with a note-to-note correspondence and the transformation used, ordered and tiered, or
abstain with a reason. Pure engine function over an M2 `Timeline`; no voices, labels, tracks or UI state.

## Algorithm (port of `experiments/qbe/qbe.py`: `FingerprintIndex`, `m_hybrid`, `verify`, `m_hybrid_calibrated`)

1. **Index** (per timeline revision): for every pitched, non-drum event `i`, its next `fan = 6` events with
   strictly later onset within `window = 2 quarters`; key `(pitch_k − pitch_i, round((onset_k − onset_i)/ε))`
   → list of `i`. Also `pitch → sorted (onset, index)`. ε = PPQ/8 ticks.
2. **Query points**: selected events sorted by (onset, pitch); offsets relative to the first onset.
3. **Votes**: for each query pair `(a, b)` with `b` among `a`'s next 6 later-onset query notes within the
   window, look up the key; each hit `i` votes for `(bin((onset_i − q_onset_a)/ε), pitch_i − q_pitch_a)`.
   Mode Exact: only transposition 0. Mode Transposed: then require all notes (min fraction 1.0) at ε = 1 tick.
4. **Verify** the top 4 × limit candidates in vote order (prototype: limit 60; stop when votes fall below a
   third of the required match count), skipping duplicates: for each query note, text
   notes of the transposed pitch within ε of the shifted onset; solve one-to-one assignment minimising
   |onset error| (Hungarian; the `pathfinding` crate's Kuhn–Munkres or a small hand-written one; sizes ≤ 64).
   Keep if matched ≥ ⌈0.6 m⌉. Score = matched/m − mean onset error in quarters.
5. **Deduplicate**: greedy by score, drop a candidate that shares ≥ half of its notes with a kept one.
6. **Calibrate** (Similar mode; the prototype calibrates every query, but no chance matches were seen above
   20 notes, so skipping above 30 notes is a proposed optimisation): build 3 null documents by permuting pitches among
   events within each 4-quarter window (seeded from document key and query ids); remove null events inside
   the query's own span and insert the query unchanged; run steps 1–5; best null score `s₀`. Withhold any
   real occurrence with score ≤ s₀. Report `expected_hits` = mean count of null matches ≥ the occurrence's
   score.
7. **Tier**: Confident if matched ≥ 0.8 m; otherwise Possible. Exclude results sharing ≥ half their notes
   with the query.
8. **Abstain** with `TooShort` below 5 notes in Similar mode (allow Exact/Transposed from 3), with
   `NotDistinctive` when calibration withholds everything and `s₀ ≥ 1.0` (proposed, untested; the
   prototype simply returns nothing).

## Interfaces

See the `SearchIndex`, `Query`, `Occurrence` sketches and `search_similar` / `cancel_search` operations in
[10](10-repository-architecture.md#data-structures-e2). Results carry the timeline's document key; hosts
reject stale results. Use integer ticks throughout; tie-break by event index; no floating point in keys.

## Tests to write first

- Exact copy, transposed copy (+5), copy with an ornament, one missing note, one octave-displaced note,
  stretto overlap in another voice, rhythm-only decoy (must not match in Similar), contour decoy (must
  not match), first-3-notes decoy (must not match an 8-note query), unison-doubled occurrence.
- Invariance: identical results after PPQ ×2, after shuffling event input order, after any voice/label
  change.
- Abstention: 3-note query in a dense random texture returns `TooShort`.
- Budget: a 2,000-note document with a 200-note query finishes within the work limit or reports `Budget`.
- Parity: run `experiments/qbe/run_q1.py` seeds through the Rust port via a small lab binary and compare
  occurrences/pairs with the Python prototype (≥ 99% identical outside ties).

## Acceptance targets (development material only)

| | target |
| --- | --- |
| Q1 8 voices + filler, Similar + calibrate | ≥ 95% precision, ≥ 75% recall |
| JKU-PDD motifs (exposed development) | ≥ 90% precision |
| Q3 moderate combined perturbation | ≥ 95% precision |
| 2,000 notes, 8–20-note query | ≤ 5 ms uncalibrated, ≤ 50 ms calibrated |

## Fit with E1 (`feat/e1-interactive-part-extraction` @ ad856d3)

The selection comes from E1's workspace; positions from the snapshot must map back to note ids (as the
Analysis Laboratory does). Keep results in a temporary suggestion layer, never in `ExtractionState`;
accepting one (E3) is an ordinary `assignNotes` command. Do not change E1 files in E2.0 beyond the minimum
needed to show results.

## Out of scope for E2.0

Assignment of results to tracks, batch accept (E3); Same harmony, diatonic, any-speed and inverted modes
(E2.1+); multi-reading timing index (E2.1); any change to separators or to E1.

## Reproducing the evidence

```sh
pip install -r v3/requirements.txt
cd v3/experiments/qbe
python run_q1.py /tmp/q1.jsonl 40 4 && python analyze_q1.py /tmp/q1.jsonl /tmp/summary_q1
python run_q2.py /path/to/JKUPDD/groundTruth /tmp/q2.jsonl clean
```
