# 15 · Incremental implementation roadmap

**Bottom line.** Start with the cheapest falsifier, not with code: get real Melodyne polyphonic exports of
piano recordings with known ground truth and measure how much error is left. If a strong engine leaves
almost nothing (as Transkun did here, F1 0.985), the solo-piano refinement product has no job to do and
the plan should move to guitar or small ensembles, or stop. If errors remain, build an inspection
workbench first (useful with zero inference), then a high-precision review queue, then hinted search.
Joint acoustic–symbolic inference is last and optional.

Effort is in **focused developer-weeks for one experienced developer** (Rust + Python), excluding UI
polish and packaging. They are estimates, not measurements.

| # | Milestone | Prerequisites | Algorithms | Expected difficulties | Evaluation | Effort | Go / no-go |
|---|---|---|---|---|---|---|---|
| M0 | **Reality check**: error budget of the transcribers users have | this repository; Melodyne editor (owned or trial); 10–20 piano recordings with ground truth (MAESTRO test, own Disklavier-free recordings with careful hand annotation) | none new; run B2 with Melodyne, NeuralNote v2, Transkun as inputs | Melodyne export settings; aligning Melodyne's tempo map to audio | note F1 and error mix per engine; candidate coverage | 1–2 | **Stop the piano plan** if the best engine available to users leaves < 3% of notes wrong on the target material; **go** if ≥ 8% wrong with ≥ 40% candidate coverage |
| M1 | **Inspection workbench** (no inference) | Rust app with MIDI import (exists) | decode, STFT, spectrogram texture with piano-roll overlay; synced playback; loop; pitch-preserving slow-down; A/B audio vs MIDI synth; harmonic lines at cursor | spectrogram/roll synchronisation; audio latency; Signalsmith quality on attacks | 3–5 musicians transcribe one passage with it vs their usual tool | 4–6 | Go if ≥ 3 of 5 prefer it to Sonic Visualiser/Transcribe! for checking a MIDI against audio |
| M2 | **Baseline acoustic engine** | M1 audio pipeline | masked KL-NMF with template adaptation; residual salience; onset flux; ΔKL local refits (port of `trlib.py`/`refine.py`) | numerical parity with Python; speed | parity test on this repo's B2 inputs (F1 within 0.01) and < 20 ms per hypothesis | 3–4 | Go if parity and speed met |
| M3 | **Harmonic evidence view** | M2 | per-note partial positions, shared/unshared partials, "explained by" links; comb-filter audition of one candidate's unshared partials | not over-claiming: a visible partial is not a note | blind ghost-octave identification task, time and accuracy | 2–3 | Go if musicians identify ghost octaves faster with no accuracy loss |
| M4 | **Review queue** for additions and removals | M2, coefficients from Python | logistic acoustic support with BP/engine posteriors as optional features; 3 display levels; per-window cap; abstention | calibration across recordings; empty queue on clean input | B2/B3 on held-out real outputs (BP, NeuralNote, Melodyne) | 3–4 | Go if top-1 precision ≥ 0.85 on weak-engine output **and** the queue is empty in ≥ 80% of windows of strong-engine output |
| M5 | **Hinted search** ("something is missing about here, around this pitch") | M4 | targeted fit at user-chosen (pitch, onset) cells even when no detector fired; onset-attack requirement | candidates outside the generators' reach (43–69% coverage today) | B4 with uncovered notes included | 2–3 | Go if hinted success ≥ 70% of all missing notes (not only covered ones) |
| M6 | **Recording-specific templates from confirmed notes** | M4 | template learning from notes the user confirms, then from high-support notes; inharmonicity per register | template drift; propagation of wrong confirmations | AP on held-out excerpts of the same recording | 2 | Go if AP +0.05 with confirmed templates; otherwise keep MIDI-learned templates |
| M7 | **Human constraints** | M4–M6 | locks, rejects, pitch ranges, polyphony caps fed into F | UI clutter | B4 + user study B9 | 2 | Go if B9 shows ≥ 25% less time with no more final errors |
| M8 | **Symbolic context** | M4, existing voice engine, V4 repair layer | symbolic anomalies → SearchRequests; M shown beside A; never raises A | hallucination; doubling and variation cases | B8 on *real* recordings with planted variations; V4 doubling set | 2–3 | Go if false acceptances do not rise and errors found per review minute rise ≥ 10% |
| M9 | Iterative joint inference (research) | all above, and a user study showing ambiguous chords are the bottleneck | joint subset search with symbolic priors; Bayesian or factor-graph scoring | combinatorics; self-reinforcement | B2/B7 | 6+ | Only if M4–M8 succeed; this repository found joint search adds little ([07](07-localized-computation.md)) |

**Total to a credible product (M0–M5):** about 15–22 weeks of focused work, of which M1 (useful
without any inference) is reached after 5–8.

## Order of risk retirement

1. *Is there anything to fix?* M0 answers it in two weeks and can kill the piano plan cheaply.
2. *Do musicians want an inspection tool at all?* M1, before any inference code.
3. *Can suggestions be trusted?* M4's precision and empty-queue criteria.
4. *Can the hard misses be reached?* M5's hinted search is the only route to notes no detector proposes.

## Do not attempt in the first implementation

- Full commercial mixes, dense orchestral recordings, electronic music ([16](16-commercial-assessment.md) §3).
- Residual audition as a headline feature (it plays mostly modelling error; [06](06-missing-notes-and-residuals.md)).
- Automatic retiming or rhythm reinterpretation (V4: every automatic retime was harmful).
- Exact counts as a constraint (they add false notes when the true note is not a candidate).
- Within-recording threshold learning (negative here).
- Exhaustive joint search beyond K ≈ 8 (exponential, and little gain).
- Training or fine-tuning neural models.
- Browser deployment (possible later via WebAssembly; not a differentiator).
