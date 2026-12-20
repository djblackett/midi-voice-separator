# 19 · Prioritised proof-of-concept experiments

**Bottom line.** Run these before committing to development, in this order. The first two can stop the
project cheaply; none needs product code.

| Priority | Experiment | Question | Method | Cost | Decision it drives |
|---|---|---|---|---|---|
| 1 | **Melodyne error budget** (G1) | How many errors does the first pass users actually have leave, and are they reachable? | Export Melodyne editor polyphonic MIDI for the 16 MAESTRO excerpts used here plus 10 of the target users' typical recordings; rerun `err_stats.py` and `refine.py` with `source=melodyne` | 2–4 days, needs Melodyne editor | Stop the piano plan if < 3% of notes are wrong or candidate coverage < 40% |
| 2 | **Hinted targeted fit** (G3) | Can "missing note about here, around this pitch" find notes no detector proposed? | For each missing note, fit a note at every pitch in the hinted range and onset grid (±150 ms, 10 ms steps), score with the same evidence model, report success including uncovered notes | 2–3 days in this repository | If < 50% of *all* misses are found, the interactive story reduces to inspection |
| 3 | **Engine-aware priors** (G7) | Can the system tell from the audio and the MIDI whether the input is "strong" and stay quiet? | Estimate per-recording error rate from agreement between the input and a second engine's posteriors; gate the queue; rerun the transfer test | 2 days | Required before any suggestion is shown on unknown input |
| 4 | **Attack-constrained verifier** (G8) | Does requiring an attack at the claimed onset reduce false additions at harmonic positions? | Replace free activations for candidates with attack+exponential-decay shapes in local refits | 3–5 days | Adopt in M2 if AP rises ≥ 0.05 on Basic Pitch input |
| 5 | **Guitar** (G5) | Does any of this hold for solo guitar? | GuitarSet hexaphonic stems: rerun B1 (harmonic) and B2 (refinement) with Basic Pitch and a guitar-capable engine | 1 week (data access permitting) | Decides whether guitar is the better first market |
| 6 | **Real-recording hallucination test** (G6) | Do unplayed but expected notes pass the acoustic gate on real audio? | Find MAESTRO performances with repeated sections played differently; plant the other repetition's notes as candidates | 2–3 days | Sets the margin for M8 |
| 7 | **Out-of-domain piano** (G4) | Does a strong engine stay at F1 ≥ 0.95 on uprights and home recordings? | 10 pieces recorded on a phone in a home with careful hand annotation of 30 s each | 1–2 weeks of annotation | Refines R1 |
| 8 | **Inspection-only workbench pilot** (G2, part) | Do musicians check a transcription faster with spectrogram + roll + harmonic lines + slow-down than with their tool? | Clickable prototype (Python/Qt or the Rust app's first audio view); 3–5 musicians; timed task | 2–3 weeks | M1 go/no-go |

## Already run here (small scale)

| Experiment | Script | Main result | Where |
|---|---|---|---|
| Harmonic identifiability | `harmonic.py` | octave simultaneous at −18 dB: AUC ≤ 0.72; twelfth/double octave ≥ 0.94 with adapted templates; non-harmonic trivial | [05](05-harmonic-ambiguity.md) |
| Local refinement, conditions 1–8 | `refine.py`, `analyze.py` | BP input F1 0.692 → 0.737; Transkun input unchanged at 0.977 (flagged) | [06](06-missing-notes-and-residuals.md) |
| Residuals | `residual.py` | masked residual −6.6 dB SI-SDR; pointer top-1 58% on real audio; render-subtract useless | [06](06-missing-notes-and-residuals.md) |
| Compute budget and joint search | `budget.py` | iterations 5/30/120: same AUC; joint search F1 0.63 vs independent 0.69 (negative) | [07](07-localized-computation.md) |
| Symbolic hallucination | `hallucination.py`, `hallucination_eval.py` | pure symbolic AUC 0.48 played-missing vs unplayed; acoustic gate accepts 0/96 unplayed | [09](09-acoustic-symbolic-integration.md) |
| Simulated human constraints and effort | `analyze.py`, `effort.py` | onset+range hint: top candidate right 35–61%; queue saves 5–30% of actions | [08](08-human-in-the-loop.md) |
| Domain shift of a strong engine | `degrade.py`, `refine_degraded.py` | Transkun F1 0.972 (reverb), 0.982 (phone-like); no useful suggestions | [06](06-missing-notes-and-residuals.md), [16](16-commercial-assessment.md) |
| Cross-engine transfer | `transfer.py` | models trained on weak-engine errors: 16–576 wrong suggestions, ≤ 2 correct, on Transkun output | [08](08-human-in-the-loop.md), [17](17-risk-register.md) |
