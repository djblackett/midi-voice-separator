# V2 · Experiments B, B2 and C: separation on imperfect and audio-derived MIDI

Version 2 · 2026-12-19. Repository basis unchanged: `feat/m4-5-analysis-lab` @ `5848df6` (no new commits at 18:20 UTC),
built locally and used read-only. All code under `experiments/`, raw results under `results/`.
Labels: **[measured]** unless stated.

## Common setup

- **Pieces.** Experiment B and B2: 160 test-split pieces from the V1 public-domain set — 60 Bach chorales (fixed
  hash order), all 61 Palestrina and 37 Monteverdi test pieces, 2 quartet movements (`manifests/expB_pieces.tsv`).
  Experiment C: 22 excerpts (first 48 quarters) — 12 chorales, 6 Palestrina, 4 Monteverdi (`manifests/expC_excerpts.tsv`).
- **View.** Collapsed (one MIDI channel), PPQ 480, tempo fixed at 120 qpm (1 ms = 0.96 ticks), so that the V2
  assumption of a reliable tempo map holds exactly.
- **Systems.** Repository Greedy/Global/Contig with the Balanced preset (Contig/StrictChannel also run; on one channel
  it differs little), and two exact min-cost path covers from V1: *strict* (successor must start at or after the
  predecessor's end) and *soft* (overlap up to half of the predecessor allowed, successor must end later — McLeod &
  Steedman's rule; +0.5 cost for any overlap).
- **Scoring** projected onto ground-truth notes ([07-evaluation-methodology-v2.md](07-evaluation-methodology-v2.md)):
  link P/R/F1, membership, coherent parts, swap rate, split rate, chain-count error, macro over pieces.

## Experiment B — degradation curves

Eight perturbation families, four severities each, plus three combined levels × two seeds (`perturb.py`; all seeded,
deterministic). Rows digest `3f470e02…dfd846f4`. Figures: `results/expB/curves_f1.png`,
`results/expB/curves_membership.png`, `results/expB/trim_vs_raw.png`. Full tables: `results/expB/summary.md`,
`results/expB/curves.csv`.

**All 160 pieces, link F1 / membership (%):**

| Condition | Greedy | Global | Contig | PathCover strict | PathCover soft |
| --- | --: | --: | --: | --: | --: |
| clean | 77.4 / 44.4 | 86.2 / 77.8 | 87.6 / 64.8 | 86.2 / 39.7 | 86.1 / 39.5 |
| onset jitter 10 ms | 43.9 / 31.5 | 40.3 / 40.1 | 43.9 / 31.0 | 50.1 / 13.3 | **74.9** / 25.6 |
| onset jitter 80 ms | 42.5 / 31.2 | 38.6 / 39.9 | 42.5 / 31.0 | 48.1 / 13.6 | **71.2** / 23.2 |
| duration log-sd 0.1 | 41.2 / 30.7 | 41.1 / 40.2 | 43.5 / 34.7 | 50.6 / 15.1 | **84.4** / 38.9 |
| duration log-sd 0.5 | 37.7 / 30.1 | 38.0 / 38.0 | 39.7 / 32.9 | 44.5 / 15.3 | **65.6** / 24.7 |
| release bleed 25 ms | 15.9 / 27.0 | 16.0 / 37.2 | 17.0 / 31.7 | 19.7 / 12.7 | **85.5** / 39.1 |
| release bleed 200 ms | 15.0 / 27.0 | 14.8 / 35.1 | 15.8 / 30.5 | 18.8 / 13.6 | **74.9** / 31.9 |
| missing 5% / 20% | 75.4 / 69.8 | 84.5 / 78.8 | 84.4 / 73.3 | 84.0 / 75.7 | 83.9 / 75.3 |
| spurious 5% / 20% | 76.3 / 75.6 | 78.4 / 73.1 | **87.2 / 87.2** | 85.3 / 82.0 | 85.1 / 81.4 |
| octave 3% / 12% | 73.2 / 62.2 | 81.0 / 68.6 | 82.3 / 69.6 | 82.3 / 72.2 | 82.2 / 72.1 |
| split 20% | 77.3 | 86.2 | 87.3 | 86.0 | 85.6 |
| merge 100% of eligible | 75.1 | 84.1 | 85.6 | 84.0 | 83.8 |
| combined mild | 29.0 / 29.0 | 28.4 / 36.8 | 28.8 / 28.3 | 34.8 / 12.7 | **69.5** / 24.5 |
| combined moderate | 26.8 / 28.0 | 26.7 / 35.3 | 26.8 / 27.6 | 32.1 / 12.6 | **60.2** / 20.6 |
| combined severe | 20.8 / 25.9 | 21.3 / 31.5 | 20.7 / 25.4 | 24.4 / 11.2 | **42.4** / 15.1 |

(Rows with two numbers per cell for missing, spurious and octave give link F1 at the two severities.) The two seeds of
each combined level agree within 0.8 points.

### Findings

1. **Two classes of error behave completely differently.**
   - *Boundary errors* (onset jitter, duration error, release bleed) cause **abrupt failure at the smallest level
     tested** for every hard-monophony system: a 25 ms release bleed takes all repository modes from 77–88 to 15–17
     link F1. There is no graceful region; the curve is a step at zero. B2 (below) shows the step is already
     complete at 2 ms of onset jitter.
   - *Count errors* (missing, spurious, octave, split, merged notes) degrade **gracefully and roughly linearly**:
     20% missing costs 7–14 points, 12% octave errors cost 15–18 points, 20% split fragments cost under 1 point.
2. **Why boundary errors are catastrophic: forced alternation.** With release bleed, the swap rate per reference link
   rises from 7% to 28–44% and the split rate from 4–7% to 40–56%: each true voice is shredded across two or more chains
   because its legato successor is "busy". Membership falls less than link F1 (it never drops below ~27–37%) because
   chain identities remain partly correlated with register.
3. **Soft compatibility removes the cliff.** The soft path cover holds 85 link F1 under 25–100 ms bleed and 71–75
   under onset jitter, against 15–50 for every strict system. It is the only system above 40 at the severe combined
   level. Its membership remains low (it fragments, as V1 found), so soft compatibility fixes *links*, not *identities*.
4. **Contig is immune to spurious notes; Global is not.** Contig stays at 87.2 link F1 from 0% to 20% ghost notes,
   while Global drops 13 points (86.2 → 73.1) and its membership 25 points. Global's beam spends births and lookahead
   on ghosts; Contig's constant-polyphony segmentation isolates short ghosts into their own fragments.
5. **Tail trim recovers most of the boundary loss for the repository modes** (bleed 25–100 ms: Contig 17 → 83, Global
   16 → 79; onset 10–40 ms: Global 40 → 75) but cannot rescue large duration errors (log-sd 0.5: 38 → 49) or the
   severe combined level (21 → 32), and at 200 ms bleed its 150 ms window is too short (16 → 28).

## Experiment B2 — a beat-relative observation view (grid snapping)

Under the V2 assumption of a reliable tempo map, each separator receives a copy of the observations with onsets and
offsets snapped to a 1/16-note grid (`run_b2.py`). Scoring is unchanged.

| Global/Balanced, all pieces, link F1 / membership | raw | tail trim | 1/16 grid | grid + trim |
| --- | --: | --: | --: | --: |
| clean | 86.2 / 77.8 | 86.1 / 77.7 | 85.3 / 76.2 | 85.3 / 76.3 |
| onset 2 ms | 45.5 / 41.5 | 76.7 / 65.4 | **83.2 / 74.7** | 83.2 / 74.8 |
| onset 5 ms | 41.4 / 40.3 | 76.3 / 64.9 | **83.1 / 74.8** | 83.1 / 74.8 |
| onset 20 ms | 39.5 / 40.1 | 75.6 / 64.6 | **82.4 / 73.9** | 82.8 / 74.5 |
| onset 40 ms | 39.1 / 39.7 | 75.3 / 65.1 | 70.9 / 55.6 | **79.9 / 70.5** |
| onset 80 ms | 38.6 / 39.9 | 70.2 / 57.6 | 55.9 / 45.5 | **72.7 / 61.0** |

| Contig/Balanced, all pieces, link F1 / membership | raw | tail trim | 1/16 grid | grid + trim |
| --- | --: | --: | --: | --: |
| clean | 87.6 / 64.8 | 87.4 / 64.8 | 86.8 / 63.4 | 86.7 / 63.4 |
| onset 20 ms | 43.1 / 31.4 | 70.6 / 41.6 | **82.8 / 60.8** | 82.7 / 61.3 |
| duration log-sd 0.1 | 43.5 / 34.7 | 76.9 / 52.0 | 70.1 / 42.5 | **80.9 / 54.7** |
| duration log-sd 0.5 | 39.7 / 32.9 | 50.7 / 36.2 | 44.0 / 31.0 | **51.6** / 33.5 |
| release bleed 25 ms | 17.0 / 31.7 | 83.5 / 56.0 | **85.7 / 63.0** | 85.6 / 63.0 |
| release bleed 100 ms | 17.0 / 31.5 | 82.9 / 53.7 | 24.1 / 31.0 | **83.1 / 55.1** |
| combined mild | 28.8 / 28.3 | 60.6 / 35.8 | 57.4 / 35.9 | **71.7 / 44.7** |
| combined moderate | 26.8 / 27.6 | 45.7 / 30.6 | 38.1 / 29.8 | **52.3 / 34.1** |
| combined severe | 20.7 / 25.4 | 31.5 / 28.0 | 25.8 / 25.0 | **33.7 / 27.3** |

The soft path cover with the grid view reaches 78.7 link F1 at the mild combined level (69.5 without the grid).
All systems and conditions: `results/expB2/summary_b2.md`; figure `results/expB2/onset_variants.png`.
B2 rows digest `5da9559c…de13710`.

### Findings

6. **The cliff begins below 2 ms.** Even 2 ms of onset jitter takes Global from 86 to 46: exact simultaneity and exact
   legato adjacency are what the separators depend on, and any continuous-time noise destroys both.
7. **Snapping to the user's tempo grid restores almost all of it while jitter is small relative to the grid.** Up to
   20 ms jitter (a third of a 1/16 note at 120 qpm), the grid view keeps Global within 3–4 points of clean, with
   membership 74–75%. Beyond that, notes snap to the wrong cell and grid + trim is best. Snapping costs about one point
   on clean input.
8. **Snapping and trimming are complementary.** Snapping alone fixes small bleed (25 ms rounds back to the beat) but
   not 50–100 ms bleed, which rounds *into* the next cell; trimming fixes bleed but not jitter. Together they lift
   Contig from 28.8 to 71.7 at the mild combined level and Global from 28.4 to 68.2.
9. **Duration error remains unsolved by every variant.** With log-sd 0.5 no system exceeds 52 link F1 (soft path
   cover 63–66). Offsets that are wrong by a factor of ~1.6 need the end-interval treatment proposed in T1, or
   offsets should be ignored in favour of onset-to-onset continuity.

## Experiment C — render → Basic Pitch → separate

22 excerpts rendered by our own additive synthesis in two timbres (decaying "piano", sustained "choir" with vibrato),
transcribed by Basic Pitch 0.4.0 (ONNX, default thresholds), aligned to the source notes, and separated along the
L0–L3 ladder ([07 §2](07-evaluation-methodology-v2.md)). Transcriptions digest `b7754d72…097e35c26`; rows `2b152d24…5d0c`.

**Transcription error profile (per reference note):**

| | matched | octave | merged | missing | split fragments | harmonic ghosts | other spurious | onset error | duration log2 ratio | legato pairs overlapping |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| piano | 98.0% | 1.2% | 0.1% | 0.8% | 7.9% | 25.6% | 21.4% | median \|·\| 3.9 ms, sd 6.0 | −0.04 ± 0.38 | 33% |
| choir | 97.7% | 0.2% | 0.4% | 1.7% | 6.8% | 6.8% | 3.6% | median \|·\| 4.4 ms, sd 6.4 | +0.04 ± 0.35 | 48% |

**Separation along the ladder, link F1 / membership (%):**

| System | variant | L0 clean | L1 detected | L2 + timing | L3 full |
| --- | --- | --: | --: | --: | --: |
| Global/Balanced (piano) | raw | 90.3 / 85.6 | 90.3 / 85.1 | 48.6 / 52.9 | 45.2 / 48.0 |
| Global/Balanced (piano) | trim | 90.3 / 85.6 | 90.3 / 85.1 | 80.1 / 72.6 | 73.0 / 63.6 |
| Contig/Balanced (choir) | raw | 91.7 / 82.8 | 90.9 / 80.7 | 40.5 / 39.0 | 37.7 / 40.1 |
| Contig/Balanced (choir) | trim | 91.7 / 82.4 | 90.8 / 80.4 | 81.4 / 58.7 | 77.2 / 54.9 |
| PathCover/soft (piano) | raw | 90.3 / 69.2 | 90.0 / 69.2 | 82.7 / 60.5 | 76.8 / 46.2 |
| PathCover/soft (choir) | raw | 90.3 / 69.2 | 89.7 / 66.7 | 84.8 / 58.4 | 80.1 / 50.7 |

Full table (all systems, both timbres): `results/expC/summary.md`.

### Findings

10. **The decomposition attributes nearly all of the loss to timing.** L0 → L1 (missed and merged notes) costs at most
   one point; L1 → L2 (transcribed onsets and offsets, *same notes*) costs 40–50 points for every hard-monophony mode;
   L2 → L3 (octave errors, fragments and ghost notes) costs a further 3–8 points.
11. **Accurate onsets are not enough.** Basic Pitch's onsets were within ~4 ms (median), yet a third to a half of legato
   pairs overlapped after transcription because offsets vary (±0.35–0.38 in log2 duration). Release behaviour, not
   onset accuracy, is the property of a transcriber that matters most to this separator design.
12. **The synthetic perturbation model is broadly consistent with this real transcriber.** Measured onset spread
    (sd ≈ 6 ms), duration spread (log-sd ≈ 0.25 in natural-log units), fragment rate (7–8%) and ghost-note rate
    (10–47% per reference note, about half of them harmonic) fall inside or above the tested grid, and the observed separation losses match B's "mild to moderate" rows.

### Limits

- Synthetic additive audio with perfect tempo is an optimistic transcription scenario; real recordings add reverb,
  timbre and tuning variation. Basic Pitch is not Melodyne; FiloBass reports Melodyne ~16 points better on bass onsets.
- Excerpts are 48 quarters; 22 excerpts is a pilot. Chorales and Renaissance pieces only — no piano or pop textures yet.
- Tail trim's window (150 ms, ±5 semitones) and the grid (1/16) were set before the runs, not tuned; both can cut real
  held notes in other repertoires.
