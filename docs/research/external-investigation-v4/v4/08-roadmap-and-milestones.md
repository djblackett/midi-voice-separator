# V4 · 08 Repository integration and staged roadmap

The repair work is named **R1–R5** so it does not collide with E1 (done) or V3's proposed E2–E5. It sits beside
them: R1 needs nothing from E2–E5, and E1's ownership layer is a prerequisite only for the protection rule.

**Overall recommendation: do not modify imported MIDI automatically, by default or as an option.** Every stage
below produces suggestions that a musician accepts.

## R1 · Suspicious-note review queue (smallest useful feature; no audio)

**What the musician gets.** A "Suspicious notes" list in the separation editor and the extraction workspace:

- likely ghost notes (+12/+19/+24 above a sounding note, starting with it, shorter);
- isolated harmony-foreign short notes;
- same-pitch fragments separated by under 40 ms.

Each item says why it was flagged. At most 5 per section, and empty when nothing qualifies. Accept removes or joins
in the effective view; reject remembers. One undo step each.

**Why this first.**

- It is the only repair class that was useful without audio on held-out Basic Pitch output. Restricted to these
  rules, symbolic suggestions ran at 158 correct to 24 wrong (86.8%), almost all ghost deletions. On the 30 clean
  held-out pieces they made 19 wrong suggestions.
- It is cheap: a port of `detectors.py` B2, B5 and B7, without B6, plus the per-kind logistic model.
- It exercises the whole non-destructive architecture (proposal layer, effective view, protection, undo, session
  format) on low-risk kinds.

**Scope.**

- `repairs` layer in the document, beside `ownership`; `effectiveNotes()` derived view.
- Proposals in Rust (`voice-engine/src/repair/`) or TypeScript (`src/domain/midi/repair*.ts`). Rust is preferred
  so the lab binary can run parity tests against the Python prototype.
- Queue UI reusing `reviewQueue.ts` navigation.
- Protection of owned notes.
- New session format version.

**Acceptance targets.** These are parity targets on V4's material, which is no longer independent now that its results are known; claims about real users' material need R5:

- precision of accepted-at-default suggestions ≥ 85% on V4's held-out Basic Pitch set, reproduced by the port;
- zero suggestions on V4's clean synth set at the default threshold, or at most 1 per piece;
- zero proposals targeting owned notes;
- undo round-trip exact.

## R2 · Attach source audio and verify locally

**What the musician gets.** "Attach the recording this MIDI came from." Once attached and checked for alignment,
the queue adds octave fixes and audio-verified ghost and transient deletions. Each says, for example, "the energy
at D#7 is explained by the D#5 below."

**Scope.**

- Local audio decode (a new dependency, to be chosen; none exists in `voice-engine` today).
- A cached constant-Q slice per suspicious region.
- Alignment check (length and onset agreement).
- Audio features as in `evidence.py`.
- Kinds that depend on audio switch off when audio is absent or misaligned.

**Evidence.** On held-out synth, octave fixes at 90% precision recalled 63.6%; deletions recalled 43.9% (design
errors) and 70.8% (held-out families). On new real pieces precision fell (§6 of [05](05-results.md)), which is why
R2 keeps the queue and the protection rule.

## R3 · Objective setting and doubling-aware handling

**What the musician gets.** A one-time project question: "What is this MIDI for? Playback / score / practice
parts / arranging". Duplicates are then handled per objective:

- *performance*: a duplicate on one channel is a collision. Offer "merge into one note".
- *score*, *parts* or *arranging*: a duplicate is presumed a doubling. Offer "these belong to different parts",
  which is an interpretation that feeds extraction, not a deletion.

**Evidence.** Notated unison doublings caused 134 of 227 false deletions on held-out pieces with design corruption.
E1 already keeps identical unisons.

## R4 · Pattern-aware review (after E2)

**What the musician gets.** When E2's seeded search finds occurrences of a figure, a side-by-side alignment of the
occurrences shows where one differs from the others. A difference is not a correction. Optionally, "make this
occurrence match the confirmed one" for a *selected* difference, routed through the same verifier.

**Evidence.**

- Repair toward a confirmed occurrence was twice as precise as consensus, but at match ≥ 0.9 differences were errors
  only 25–39% of the time.
- On clean pieces, 100% of such repairs were wrong.
- The alignment view is valuable on its own and safe; the "make it match" action must stay per-difference and
  explicit.

## R5 · Real-material calibration and evaluation

**What it is.** Before claiming numbers for R1–R2 on real users' material:

- build an evaluation set from MAESTRO or ASAP audio with aligned MIDI (licences permitting; ASAP is
  CC BY-NC-SA 4.0, research only), transcribed by Basic Pitch;
- if the user provides them, add Melodyne exports with their source audio;
- measure precision at the shipped thresholds, and per-project recalibration from accept and reject decisions.

**Why.** V4's dev thresholds did not transfer to new real pieces: 90% → 75% on Basic Pitch held-out. Synthetic
renders with additive timbres are not real pianos, voices or rooms.

## Not on the roadmap (measured as not ready)

| Repair | Why not |
| --- | --- |
| Inserting missing notes | 0.8–4% precision from pattern consensus; audio salience is confounded by harmonics |
| Splitting merged repeated notes | R@P90 ≤ 0.7% with any evidence |
| Duration repair | No variant reached 90% precision; the largest export gain lies here, so improve it upstream (offset-regressing transcription) or with a dedicated decay model, then re-test |
| Retiming | Every proposal wrong; it is quantisation, a user action |
| DAW-style preprocessing as default | Lowered Basic Pitch note F1 from 0.786 to 0.644 |
| Note repair to improve separation | Overlap handling in the separator is worth 4–10× more |

## Dependencies on existing work

| Existing work | Use |
| --- | --- |
| E1 ownership layer (`partExtraction.ts`, `noteOwnership.ts`) | Protection rule; the effective view must feed extraction |
| E1 session format 3 | Precedent for the next format version |
| `reviewQueue.ts` | Navigation pattern |
| M5c (V3 prototype, E2 port) | Relatedness for R4 |
| T2 timing-consistent cover and V2 soft overlap rule | Where separation's overlap problem should be solved |
| Rust exporter and round-trip verifier | Export of effective notes; serialization defects stay there, not in repair |
