# V4 · 04 Methodology

How the V4 experiments were built, partitioned, scored and frozen. Results are in
[05-results.md](05-results.md).

## 1. What a "repair hypothesis" is

A hypothesis proposes one change to the observed (transcribed) MIDI. It never edits the input:
`Hyp(kind, targets, s, e, p, source, feats, score)` in [`experiments/v4lib.py`](experiments/v4lib.py).

| Kind | Change | Repairs truth kind |
| --- | --- | --- |
| `delete` | remove one observed note | spurious (overtone ghost, duplicate, transient, any inserted note) |
| `octave` | move one note by ±12 | octave |
| `merge` | join two same-pitch fragments into one note | split |
| `split` | cut one long note into two attacks | merged (repeated notes joined) |
| `retime` | move an attack | onset (more than 50 ms off) |
| `duration` | change a release | duration (ratio above 1.6 and more than 80 ms off) |
| `insert` | add a note that is not in the observation | missing |

### Sources of hypotheses

- **Baselines** ([`detectors.py`](experiments/detectors.py)):
  - B1-grid: retime to the nearest 1/16 or 1/12 cell when more than 10 ms off.
  - B1-trim: shorten a note that overlaps the next note within 2 semitones by more than 20 ms.
  - B2-merge: same-pitch gap between −10 and 40 ms.
  - B3-register: a note more than 12 semitones from its nearest neighbours that an octave shift brings at least 5 semitones closer.
  - B5-harmony: delete a note whose pitch class has under 5% of the local pitch-class weight and that lasts under 400 ms.
  - B6-duplicate: a second attack of the same pitch 1–30 ms after the first, while the first still sounds.
  - B7-ghost: a note at +12, +19 or +24 above another note, starting within 30 ms of it and under 80% of its length.
  - B8-gap: insert a pitch that sounds in the onset groups before and after but is absent from a thinner group between them.
- **Pattern-guided repair** ([`pattern.py`](experiments/pattern.py)) on top of V3's M5/M5c matchers, used unchanged.
  - Windows are 4 quarters, in all, low and high bands, with at least 5 notes.
  - Groups are formed only from matches that beat the per-piece chance check.
  - The occurrences are aligned slot by slot, and each disagreement becomes a hypothesis:
    - a missing slot becomes an octave, split or insert;
    - a deviant matched note becomes a retime or duration;
    - an extra note becomes a merge or delete.
- **Two guards on pattern repair, which can be switched off for Experiment 2:**
  - Variant guard: no insert where a note 1–2 semitones away already fills the slot.
  - Delete guard: no delete unless the extra note also looks like an overtone, a same-pitch duplicate or a short fragment.
- **Two modes of pattern repair:**
  - *Consensus*: the expected content of a slot is what most occurrences agree on.
  - *Confirmed*: one occurrence is replaced by the reference notes, as if a musician had corrected it, and the others are repaired toward it.

### Evidence (features, [`evidence.py`](experiments/evidence.py))

| Group | Features | Independent of the matcher? |
| --- | --- | --- |
| **S** pattern | occurrence support, log occurrence count, relatedness (chance check), match score | No: S is the matcher's own confidence |
| **H** context | pitch-class weight, overtone relation, duplicate, short, register gap, log duration | Partly: symbolic but not pattern-based |
| **A** local audio | constant-Q salience at the proposed pitch, onset gain, odd-harmonic "own" evidence vs neighbours, fundamental contrast, kind-specific alternative (salience of the other octave, of a second attack, etc.) | Yes: read from the audio around the hypothesis only |

The local audio analysis is a direct-DFT constant-Q probe (Q = 17, window 40–250 ms). It looks only at
the 2–6 frequencies relevant to one hypothesis, at one moment. It is not a retranscription.

### Evidence variants compared

| Variant | Inputs |
| --- | --- |
| S-only | pattern support (baselines use half their own heuristic score) |
| S × match | support × relatedness × match score: the "double-counted" score |
| H-only | context features |
| A-only | local audio features |
| symbolic | baseline source + H |
| symbolic + pattern | baseline source + S + H |
| audio-assisted | baseline source + S + H + A |

Each learned variant is a logistic regression per hypothesis kind (numpy and scipy L-BFGS, L2 = 1, standardised
features).

## 2. Material and partitions

| Partition | Material | Used for |
| --- | --- | --- |
| **DEV** | synth4 seeds 1–30, clean and design-corrupted; Basic Pitch transcriptions from V2 (22 excerpts × 2 timbres) and V3 (5 JKU-PDD pieces × 2 timbres) | All design, feature engineering, model fitting, thresholds |
| **EVAL** (sealed) | synth4 seeds 1000–1029 (clean, design, held-out families); Basic Pitch transcriptions of 11 held-out music21 pieces × 2 timbres; the same 11 pieces with design and with held-out-family corruption | One run after the design was frozen |

- **synth4** ([`synth4.py`](experiments/synth4.py)) generates original 16-bar pieces: melody, Alberti accompaniment and bass.
  - Each piece has labelled *deliberate variations* at a 35% rate: passing tones, omitted notes, octave displacement, ties, repeated notes, pushed attacks and staccato.
  - Negative controls: chromatic neighbours, suspensions, and expressive timing (a 15–30 ms melody lead plus a ±3% tempo warp).
  - Variations are part of the reference, so a repair that undoes one is a false correction.
- **Held-out pieces** ([`prepare_heldout.py`](experiments/prepare_heldout.py); list in [manifests/heldout-pieces.txt](manifests/heldout-pieces.txt)):
  - The pieces are Handel's Lascia ch'io pianga, Schubert's Lindenbaum, Schumann's Dichterliebe no. 2 and op. 41 no. 1 movements 2–5, C. P. E. Bach H. 186, Verdi's La donna è mobile, Weber's Clarinet Concertino and Amy Beach's Prayer of a Tired Child. Each contributes its first 96 quarters, with ties stripped.
  - None were used in V1–V3. None is in the repository's reserved families (Corelli, Ciconia, Lusitano, Clara Schumann, Joplin), and trecento was avoided.
  - `schumann_robert/opus48no2` was dropped because its notes are identical to `dichterliebe_no2`.
- **Corruption** ([`v4lib.corrupt`](experiments/v4lib.py)) comes in two settings:
  - *Design* families, which reuse V2's perturbations: missing .05, spurious .05, octave .03, split .05, merge .5, onset jitter 10 ms, duration .25 and overlap 25 ms.
  - *Held-out* families, written for V4 and never used while designing detectors: vibrato split into pitch-wobbling fragments .3, dense-chord omission .3, attack transients .05 and duplicates .05, plus onset 10 ms and overlap 25 ms.
- **Audio**: V2's additive "piano" and "choir" renderer at 120 qpm (one quarter is 0.5 s). Basic Pitch transcribed these renders (Basic Pitch evidence, *not* Melodyne).

**Requirement "at least one test exposes the system to errors not used when designing the detector"**: this is
met by the held-out families on both synth4 and the held-out pieces, and by Basic Pitch output on pieces it had
never been run on.

**Boundaries respected**:

- JKU-PDD and V2/V3 synthetic material appear only in DEV.
- No JKU notes or reference events are shipped in this archive; the manifests carry only ids and counts.
- No Melodyne material exists anywhere in V4.

## 3. Ground truth and scoring

`v4lib.truth(ref, obs, gone)` gives every observed note a truth kind, returns the unobserved reference notes,
and maps each merge-absorbed reference note to its absorber.

- **Spurious**: no reference note. In Basic Pitch output, V2's aligner first matches by exact pitch within 50 ms, then by octave, then as a fragment. A note with no match is spurious, so an attack displaced by more than 50 ms shows up as a spurious note plus a missing note.
- **Octave**: matched to a reference note at another pitch.
- **Split**: the second or later fragment of one reference note.
- **Merged**: the note that absorbed a later same-pitch reference note.
- **Onset** and **duration**: thresholds as in the hypothesis table above.
- **Missing**: a reference note with no observation that was not absorbed by a merge.

### How each repair is judged ([`v4lib.judge`](experiments/v4lib.py))

| Hypothesis | Correct when |
| --- | --- |
| delete | the target's truth kind is spurious |
| octave | target is an octave error and the proposed pitch equals the reference pitch |
| merge | both targets belong to the same reference note (a split fragment joined back) |
| split | target is a merged note and the cut lies within 60 ms of the absorbed note's attack |
| insert | an unclaimed missing reference note has the proposed pitch and an attack within 60 ms; each missing note can be claimed once |
| retime / duration | the target's *only* error is onset / duration and the new value lies within tolerance of the reference |

- **False correction**: a wrong hypothesis that would change a correctly transcribed note, or insert a note
  where nothing is missing.
- **Variation false correction**: a false correction on a labelled deliberate variation.
- **Expressive-timing false correction**: a retime of a note whose timing came from the expressive model.
- **Duplicates**: identical hypotheses from several sources are de-duplicated per piece before counting. The
  same error cannot count as two true positives.
- **Recall denominators** are the error counts of the case, not the number of hypotheses. Every precision–recall
  curve stops at the share of errors that any hypothesis addresses.

## 4. Thresholds, cross-validation and the freeze

- **Development**: grouped 5-fold cross-validation, with folds made by hashing piece ids so a piece never
  straddles folds. Each variant's operating threshold per kind is the lowest score whose cumulative precision
  on non-clean dev cases is at least 90%.
- **Freeze**: before the held-out run, the SHA-256 of `detectors.py`, `pattern.py`, `evidence.py`, `v4lib.py`,
  `gen_hyps.py` and `synth4.py` was recorded in [manifests/frozen-design.sha256](manifests/frozen-design.sha256)
  and checked again after generation (all OK).
- **Held-out**: models were trained on all dev rows, thresholds came from the dev cross-validation, and the
  held-out hypotheses were scored once.
- **Deviation, disclosed**: after the freeze but *before* reading any held-out result, a defect was found in
  `analyze.py`'s pooling. The unguarded-consensus rows from Experiment 2 were being mixed into the main pool.
  It was fixed (`pool()` now selects `sub in {baseline, consensus}`), development was rerun, and then the
  held-out analysis was run once. The detector code itself was not changed.

## 5. Downstream measures (Experiment 3, [`downstream.py`](experiments/downstream.py))

Every held-out case was repaired under these policies:

- **none**;
- **preprocess**: a DAW-style clean-up that drops notes under 40 ms, joins same-pitch gaps under 30 ms and drops exact duplicates;
- **oracle-⟨category⟩**: perfect repair of one category;
- **oracle-all**;
- **predicted**: symbolic, symbolic + pattern, and audio-assisted repairs accepted above the dev thresholds, best first, each note changed at most once;
- **recommended**: audio-assisted, restricted to delete, octave and merge, with B6 duplicate deletion excluded.

Each repaired result is scored as follows:

| Measure | Definition |
| --- | --- |
| Export fidelity | Note F1 and onset+offset F1 with mir_eval's default tolerances (onset 50 ms; offset max(50 ms, 20% of the reference duration); exact pitch), using greedy one-to-one matching, not mir_eval itself |
| Note correspondence | Inside QBE matches that hit a true occurrence, the share of matched note pairs that pair the right reference notes |
| QBE retrieval | V3's M5c with the per-piece chance check. Queries are the observed notes of reference figures (4 quarters) that repeat exactly elsewhere, transposition allowed, onsets within 40 ms. An occurrence counts as found when a match covers at least half its reference notes |
| Automatic separation | Consecutive-note link F1 of V2's exact minimum-cost path cover (PathCover/strict, the V2 Python re-implementation; not the repository's Rust engine) |
| Manual effort | Repair debt = residual errors + 2 × accepted false corrections. This is an explicit cost model, not a user study and not a simulated E1 session |

A diagnostic ([`sep_overlap.py`](experiments/sep_overlap.py)) adds V2's overlap tail trim, with and without
oracle-all repair.

## 6. What was not done

- No human participants.
- No Melodyne exports.
- No Rust code.
- No change to the repository.
- No GPU.
- No data downloaded beyond what V1–V3 already used.
- Basic Pitch was run on CPU on renders made here.
