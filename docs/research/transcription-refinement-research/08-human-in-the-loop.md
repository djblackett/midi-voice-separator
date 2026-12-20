# 08 · Human-in-the-loop inference

**Bottom line.** The most informative thing a musician can give is **where and roughly what**: an
approximate onset plus a pitch range for one suspected missing note made the system's top remaining
candidate correct **35–61%** of the time, against **8–16%** with no hint (simulated, flagged windows).
Counts ("there are k missing notes here") look attractive but *hurt* when the true note is not among the
candidates: forcing k picks added 256–641 false notes. A ranked review queue was precise at the top
(87–95% of first proposals correct on Basic Pitch and corrupted input), and the simulated effort saving
was **5–30%**, depending on how expensive finding an error by ear is assumed to be. Learning from a
recording's first corrections did **not** help. Against all of this, **switching Basic Pitch for a strong
piano transcriber removed 94% of the errors** (1,589 → 90 on the same excerpts) without any interaction.

Results: `human_constraints_one_missing_note`, `review_queue` and `within_recording_recalibration_*` in
[`results/refine/refine_results.json`](results/refine/refine_results.json);
[`results/refine/effort_simulation.json`](results/refine/effort_simulation.json).
Code: [`experiments/analyze.py`](experiments/analyze.py), [`experiments/effort.py`](experiments/effort.py).
All "users" here are simulated from ground truth. No person was tested.

## 1. Constraint types and what each buys

| Constraint | How it enters inference | Measured effect (BP / corrupt / rendered) | Search-space effect |
|---|---|---|---|
| Confirm a note | locks its activation cells; its template is trusted for adaptation | not separately measured; it removes one removal hypothesis and cleans the template mask | −1 hypothesis; better templates |
| Reject a suspected note | removes its cells; refit | equivalent to an accepted removal | −1 hypothesis |
| "At least one note is missing here" | turns on candidate search in the span; lowers the acceptance threshold | (see counts) | none by itself |
| Exact count of missing/false notes | accept the top-k candidates / removals | **F1 down**: 0.737→0.694 (BP), 0.872→0.865 (corrupt), 0.898→0.889 (rendered); 641 / 307 / 256 new false notes | collapses decision to a ranking, but only helps if coverage is high |
| Pitch range (±4 semitones) | filter candidates | top candidate correct 18% / 31% / 35% (vs 8% / 15% / 16%) | ~88 → 9 pitches |
| Approximate onset (±100 ms, searched ±150 ms) | filter candidates | 26% / 41% / 47% | window 2 s → 0.3 s |
| Onset **and** range | both filters | **35% / 57% / 61%** | ~60× fewer (pitch, time) cells |
| "This is a harmonic" | remove; optionally attach the note's energy to the named fundamental | direct; equivalent to a removal | – |
| Expected polyphony | caps simultaneous notes in joint search | not tested; joint search added little ([07](07-localized-computation.md)) | prunes subsets |
| Two notes in the same voice | symbolic only; constrains voice assignment, not acoustics | not tested | – |
| Candidate rhythm | proposes onsets on a grid; acoustic check at each | not tested; V4 found every automatic retime harmful | – |
| "Analyse this pitch/time more sensitively" | lowers threshold locally, raises iterations | iterations barely matter ([07](07-localized-computation.md)); threshold lowering alone hurts (condition 3) | – |

Coverage caps everything: with onset+range hints, success *among missing notes that had a candidate* was
about 82% (BP 375/458, corrupt 330/400). For the rest, the right move is a **targeted generator** in the
hinted cell (for example, fitting a template at that exact pitch and onset even though no detector fired),
which this repository did not implement and is the first proof-of-concept in
[19](19-proof-of-concept-experiments.md).

## 2. Which question to ask next (active learning)

Two simple policies are sensible and were partly simulated:

- **Highest probability first** (a review queue). Precision of the top proposal per window: 0.87 (BP),
  0.96 (corrupt), 0.95 (rendered), but **0.09 on Transkun windows**. The queue must therefore be allowed
  to be empty, exactly as V4 concluded, and it must not be shown on clean input.
- **Most uncertain first** (p near 0.5) is the textbook active-learning query. It maximises information
  for a model that will be updated, but this model barely benefits from updates (§4), so it wastes the
  musician's time. Recommended only once a per-recording model demonstrably improves with labels.

Expected-information heuristics worth implementing later: ask about a *template* (confirm one clean,
isolated note per register) before asking about individual notes, because one confirmed template
improves every hypothesis at that pitch.

## 3. Effort model

Per flagged window, manual correction costs `(c_find + 1)` actions per error (finding by ear, then one
edit). With the review queue the musician reviews proposals with p ≥ stop (one action each; each correct
one fixes an error) and fixes the rest manually.

| Input | c_find = 1 | c_find = 2 | c_find = 4 |
|---|---|---|---|
| Basic Pitch, stop 0.5 | 0.92 | 0.86 | 0.81 |
| Basic Pitch, stop 0.8 | 0.96 | 0.94 | 0.92 |
| Corrupted, stop 0.5 | 0.86 | 0.77 | 0.70 |
| Transkun | 1.00 | 1.00 | 1.00 |

(queue actions ÷ manual actions; lower is better). This agrees with the only published measurement found,
Valero-Mas & Iñesta's simulated onset correction, "up to about 40%" less work. It is a modest saving.
Its size depends mostly on how hard errors are to find by ear, which only a real user study can measure
(benchmark B9 in [13](13-benchmark-designs.md)).

## 4. Learning from corrections within a recording

After the musician reviewed the first 8 proposals of an excerpt, a one-parameter recalibration (logit
shift with a Gaussian prior) was fitted to their answers and applied to the rest of that excerpt:

| Input | Additions: precision before → after | Removals: precision before → after | ECE change |
|---|---|---|---|
| Basic Pitch | 0.738 → 0.732 | 0.510 → 0.522 | none / worse |
| Corrupted | 0.690 → 0.608 | 0.618 → 0.630 | worse |
| Rendered | 0.757 → 0.709 | 0.730 → 0.704 | worse |

A negative result. The first proposals reviewed are the most confident ones, so they are a biased sample
of the recording; a shift fitted to them over-corrects. Two consequences: corrections should update
**templates and masks** (physical facts about this piano), not decision thresholds; and any threshold
learning (as AnthemScore's "learn note threshold from edits" offers) needs edits from across the
confidence range, which a review queue does not produce. Propagation risk is real: an accepted wrong
template would bias every later hypothesis at that pitch, so template updates should come only from
notes the musician confirmed or that have very high acoustic support.

## 5. A model trained on one engine's errors misfires on another's

Within-source training was impossible for Transkun (2 true missing notes among 2,755 candidates), so the
models trained on corrupted MAESTRO and on Basic Pitch output were applied to Transkun's output
([`results/refine/transfer.json`](results/refine/transfer.json)):

| Trained on → applied to | Additions accepted (correct) at p ≥ 0.5 / 0.8 | Removals accepted (correct) at p ≥ 0.5 / 0.8 |
|---|---|---|
| corrupted → Transkun, clean | 23 (0) / 1 (0) | 78 (0) / 15 (0) |
| corrupted → Transkun, reverb | 32 (0) / 2 (0) | 26 (2) / 2 (0) |
| Basic Pitch → Transkun, clean | 186 (1) / 21 (0) | 390 (1) / 63 (0) |
| corrupted → Basic Pitch | 157 (141) / 77 (73) | 43 (33) / 6 (6) |

A model that is well calibrated for a weak engine becomes a generator of wrong suggestions on a strong
engine, because the base rate of errors fell by a factor of about 20. Transfer in the other direction
(corrupted → Basic Pitch) was precise (90% for additions). The workbench must estimate the input's error
rate per recording before it suggests anything, and fall back to inspection-only when the input looks
strong. This is PoC 3 in [19](19-proof-of-concept-experiments.md).

## 6. Calibration and what to show

Out-of-fold, the logistic models were well calibrated in aggregate (ECE 0.01–0.03 for both decision
types on BP, corrupted and rendered input), while Basic Pitch's raw note posterior used as a probability
was not (ECE 0.23–0.29 for additions, 0.42–0.56 for removals, where it is anti-correlated with being
false). Aggregate calibration is not per-recording calibration (§4), so the interface should show
**ranks and reasons**, with a coarse three-level confidence ("strong", "possible", "can't tell"), not
percentages. The "can't tell" level is the abstention the brief asks for; on the harmonic trials
([05](05-harmonic-ambiguity.md)) it is the honest answer for a quiet octave played together with its
fundamental.
