# Research log

Living record of what was inspected, read, run and concluded. Newest entries at the bottom of each section.
Every repository statement in this collection names the commit it was based on.

## Repository snapshots

| Date (UTC) | Branch | Commit | Commit time | What was assessed |
| --- | --- | --- | --- | --- |
| 2026-12-19 17:03 | `feat/m4-5-analysis-lab` (newest; stacks on all milestone branches below) | `5848df626737c5b95e58f4218fc37b0e0561fc99` | 2026-12-19 13:01 -0400 | Docs in `docs/structure-aware-separation/`, `voice_assignment.rs` cost function, evaluation harness, M1 benchmark reproduced |

Branch stack at that time (each an ancestor of the next):
`main` `ba986fb` (2026-07-16) → `prep/offline-browser-baseline` `82daed4` → `docs/structure-aware-separation` `101ac04` →
`feat/separation-baselines` `799ab07` → `feat/m2-musical-timeline` `7f38eb3` → `feat/m3-musical-figures` `51f9589` →
`feat/m4-harmonic-analysis` `0908f9c` → `feat/m4-5-analysis-lab` `5848df6`. `feat/session-and-shortcuts` `708522c` (2026-08-10) is an older side branch.

Note: `main` is five months behind the research branches. All "implemented" claims in these documents refer to the branch stack, not `main`.

How to check for new work without re-auditing: `git ls-remote --heads https://github.com/EXAMPLE_USER/midi-voice-separator`
and compare with the table above. Only re-read files whose paths appear in `git diff --stat <old> <new>`.

## Environment used here

Linux container, 4 cores, 15 GB RAM. rustc/cargo 1.97.0, Python 3.13.18, music21 10.5.2, numpy 2.5.3, scipy 1.18.1.
The repository was cloned read-only and built locally (`cargo build --release --locked --example separation_lab`).
Nothing was committed, pushed or changed in the repository. Experiments live in `experiments/`.

## Reproduction of the repository's own results

- 2026-12-19: `python -B evaluation/test_benchmark.py` passed (8 tests). `python -B evaluation/benchmark.py` ran to completion on
  Linux; per-family numbers printed match the structure of `results.md`. (Digest pinning is platform-independent JSON; not separately re-verified.)

## Sources examined

See `../external-investigation-v1/03-literature-review.md` and `../external-investigation-v1/09-annotated-bibliography.md`. Each entry there is marked with how it was verified:
**read** (full text or substantial portion fetched and read), **abstract** (abstract or publisher page only), or **listed**
(bibliographic record confirmed, content not read). Papers that could not be accessed are never described beyond their record.

Access notes: Crossref's REST API could not be reached from the container shell (proxy refused); it was reachable through the
web-fetch tool but rate-limited. Some DOIs are therefore given as publisher or archive URLs instead.

## Experiments

| ID | Date | Question | Status | Where |
| --- | --- | --- | --- | --- |
| A, A2 | 2026-12-19 | How do the repository's 12 configurations compare with an exact min-cost path cover and a pitch-rank baseline on real, public-domain polyphony with notated voices? | done (v1) | `experiments/expA_real_corpus/`, `../external-investigation-v1/07-experimental-findings.md` |

## Open threads

- Confirm with the project owner that `EXAMPLE_USER/midi-voice-separator` and the `feat/m4-5-analysis-lab` stack are the intended basis.
- Quartets were mostly excluded because of double stops inside a part; a divisi-splitting extractor would recover them.
- Josquin files in the music21 corpus failed to parse with music21 10.5.2 (8/8); not investigated.

## Entries

- 2026-12-19 17:25 UTC — Experiment A complete. Contig best collapsed (94.07 test macro link F1), import default
  Greedy/Balanced 82.37; best-of-12 per piece only +0.17; exact path cover −1.90 overall, +0.93 on Palestrina.
  Wrote first versions of documents 01–10. Literature: 13 sources read, ~25 confirmed by record only.
- 2026-12-19 ~17:40 UTC — Experiment A2: membership reverses the Contig/Global ranking (Global 88.6 vs Contig 78.6
  membership; Contig's errors are voice exchanges). Path cover's Palestrina link-F1 win is a fragmentation artefact.
  Link-union recall 96.1% (Palestrina 88.1%) shows link-level recombination headroom. Docs 01, 04, 07, 08 revised.

## 2026-12-19 — V2 (transcribed MIDI, robustness, functional parts, timing)

- Repo rechecked with `git ls-remote` at ~17:40 and ~18:20 UTC: no new commits after `5848df6`. M1.5 and M5A are not named anywhere in the repo; V2 treats them as V1-R1 (real-music benchmark) and V1-R2 (contested-link evidence and candidate pool) and does not reimplement either.
- Exp B: 8 perturbation families × 4 levels plus 3 combined levels on 160 pieces, with ground-truth correspondence. Boundary errors (onset jitter, release bleed, duration error) collapse every hard-monophony mode at the smallest level; count errors (missing, spurious, octave, split, merge) degrade gracefully.
- Exp B2: 1/16 grid snapping and tail trimming under the given tempo map. Complementary: grid fixes jitter, trim fixes bleed; together Contig goes 28.8 → 71.7 at mild combined error. Duration error is still unsolved (≤ 52 for repo modes).
- Exp C: 22 excerpts rendered with additive synthesis and transcribed with Basic Pitch 0.4.0. Detection is near complete; timing is what breaks separation. Not representative of Melodyne; the only Melodyne evidence found is FiloBass (bass stems).
- V2 documents in `v2/`; archive `midi-voice-research-v2.zip`. Production repository untouched.

## 2026-12-20 — V3 (musician-guided reconstruction)

- Repository read at `c3e2167` (T2); E1 branch `feat/e1-interactive-part-extraction` @ `ad856d3` appeared during the run and was read only. Nothing modified.
- Built five QBE matchers (exact, P1 transposed, tolerant voting, DP alignment, fingerprint hybrid) plus scale-invariant and null-calibrated variants. Q1 synthetic (590 cases), Q2 JKU-PDD (27 patterns, unofficial mirror, no licence; not redistributed), Q2b/Q3 perturbations, Q4 Basic Pitch on JKU renders.
- Key result: calibration against shuffled copies of the same piece is what makes suggestions trustworthy (JKU motifs 46% → 94% precision).
- P1–P3: anchors with Global beat anchor-first solvers; scoped re-solve cuts disturbance; split pitch beats richer profiles for piano hands.
- Archive: `midi-voice-research-v3.zip`.

## 2026-12-20 — V4 (repair of audio-derived MIDI)

- Repo rechecked at ~00:50 and ~01:30 UTC: heads unchanged (E1 ad856d3, T2 c3e2167). Read only; nothing modified.
- Built repair hypotheses: baselines B1–B8 plus pattern repair (consensus and toward one confirmed occurrence) on V3's M5/M5c. Built a per-kind verifier over pattern, context and local constant-Q audio evidence.
- Partitions: dev was synth4 seeds 1–30, V2 and V3 Basic Pitch output (JKU as dev only). Held-out was synth4 seeds 1000–1029 with held-out error families, plus 11 never-used music21 pieces (Basic Pitch transcriptions and corrupted renders). Design frozen by checksum, held-out run once. One analysis pooling fix was made before any held-out result was read.
- Key results:
  - pattern evidence alone never reaches 90% precision;
  - at match ≥ 0.9, only 25–39% of differences are errors;
  - a confirmed occurrence doubles precision but was 100% wrong on clean pieces;
  - audio verification makes octave fixes and ghost deletion reliable on synth;
  - notated unison and octave doublings break duplicate and ghost deletion on real pieces (Beach: 194 unisons);
  - durations are the largest export loss;
  - separation is limited by small overlaps, not note errors;
  - DAW-style clean-up hurts.
- Recommendation: R1 suspicious-note review queue (no audio, 86.8% precision on held-out Basic Pitch), then R2 attach audio, R3 output objective. Never auto-modify imports.
- Archive: `midi-voice-research-v4.zip`.
