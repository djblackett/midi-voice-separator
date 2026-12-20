# V4 · 10 Coding-agent handoff · R1 suspicious-note review queue

This is for an agent implementing R1 in `EXAMPLE_USER/midi-voice-separator`, on a feature branch, with the owner's
approval. V4 itself changed nothing in the repository.

## Goal

Musicians see a short, explained list of notes that look like transcription artefacts. They accept or reject each
one, and accepting never rewrites the imported notes. Scope is limited to three kinds:

- delete likely ghosts (B7);
- delete harmony-foreign short notes (B5);
- merge same-pitch fragments (B2).

No audio is involved (that is R2). No duplicate deletion (B6). No inserts, splits, durations or retimes.

## Read first

- `docs/part-extraction.md`: the ownership layer, its invariants and the session format 3 precedent.
- `src/domain/midi/partExtraction.ts`, `noteOwnership.ts`, `reviewQueue.ts`, `assignmentProvenance.ts`.
- This archive: [07-repair-architecture.md](07-repair-architecture.md) for the data model, and
  [`experiments/detectors.py`](experiments/detectors.py) and [`experiments/evidence.py`](experiments/evidence.py)
  for the rules and features.

## Port

From `detectors.py`, port these rules with exactly these thresholds (ticks at the file's PPQ; ms through the tempo
map):

- **B2-merge**: same pitch, gap between −10 ms and 40 ms. Score `1 − max(0, gap)/40 ms`.
- **B5-harmony**: delete when the pitch-class weight around the note (excluding itself) is under 0.05 and the
  duration is under 400 ms.
- **B7-ghost**: delete b when b is +12, +19 or +24 above a, `|start_b − start_a| ≤ 30 ms` and
  `dur_b < 0.8 · dur_a`.

From `evidence.py`, port the H features: pitch-class weight, overtone flag, duplicate flag, short flag, register gap
and log duration. Then add a per-kind logistic model with coefficients exported from V4's trained models.
`downstream.train()` writes them to `models.pkl`; export them to JSON, symbolic variant only. Thresholds come from
the same file.

Recommended placement is `crates/voice-engine/src/repair/{mod.rs,rules.rs,features.rs,model.rs}`, plus an
adapter in `examples/separation_lab.rs` so Python parity tests can run.

## Data model and invariants

As in [07](07-repair-architecture.md) §2: a `repairs` layer beside `ownership`, holding proposals, decisions,
objective and calibration, and a derived `effectiveNotes()`.

Invariants to test with seeded random sessions, mirroring E1's tests:

- Observations are byte-identical before and after any repair command, undo and redo.
- No proposal targets a note owned by a destination track.
- Accepting then undoing restores the effective notes exactly.
- An added or joined note starts unassigned.
- A proposal whose targets changed becomes `stale` and leaves the queue.
- A command that changes nothing creates no undo step.
- The queue shows at most k items per section and only items above threshold. It can be empty.

## Tests to write first

1. Unit tests per rule:
   - a ghost at +12 and +19 starting 10 ms after the fundamental and half its length → proposed;
   - the same at 40 ms → not proposed;
   - a written octave doubling of equal length → not proposed by B7 (the length rule);
   - fragments with a 20 ms gap → merge proposed; 60 ms → not.
2. Protection: a ghost-shaped note owned by a track → no proposal.
3. Clean-input test: the 30 clean held-out synth4 pieces (`synth4.generate(1000..1029)`, ported or exported as MIDI
   fixtures) → at most one queue item per piece at the default threshold.
4. Parity: on V4's held-out Basic Pitch cases, the port's accepted set equals the Python symbolic variant's accepted
   set, restricted to B2/B5/B7 hypotheses, to within 1%. Basic Pitch transcriptions of the 11 held-out pieces are reproducible with
   [REPRODUCE.md](REPRODUCE.md); they are not shipped.

## Acceptance targets (parity, not new claims)

| Measure (V4 material) | Target |
| --- | --- |
| Precision of default-threshold suggestions, Basic Pitch held-out | ≥ 85% (Python, B2/B5/B7 only: 158 / 182 = 86.8%, all from B7) |
| Suggestions per clean synth piece | ≤ 1 (Python: 19 over 30 pieces, all wrong by construction) |
| Proposals on owned notes | 0 |
| Observations changed by any command | 0 |

## Out of scope for R1

Audio, objective setting, pattern-aware review, batch accept (add it in R1.1 once the single-item path is solid),
and any change to the separator or exporters beyond reading `effectiveNotes()`.

## Do not

- Do not auto-apply.
- Do not show percentages.
- Do not reuse the separator's `assignmentConfidence` as repair confidence.
- Do not store audio or proposals in the MIDI file.
