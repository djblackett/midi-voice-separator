# V4 · 05 Results

Every number here comes from an executed run whose output is in [results/](results/).

- "Dev" means grouped cross-validation on development material.
- "Held-out" means the single run on sealed material after the freeze ([04-methodology.md](04-methodology.md) §4).
- Precision and recall are per hypothesis kind, after de-duplication.
- "At the dev threshold" means the operating point chosen on dev for 90% precision and then applied unchanged to held-out data. This is the number a shipped feature would actually get.

Full tables:

| Results | Files |
| --- | --- |
| Development | [results/E-dev-cv.md](results/E-dev-cv.md) |
| Held-out | [results/E-heldout.md](results/E-heldout.md) |
| Experiment 2 | [results/X2-dev.md](results/X2-dev.md), [results/X2-heldout.md](results/X2-heldout.md) |
| Experiment 3 | [results/X3-downstream-heldout.md](results/X3-downstream-heldout.md) |
| Costs and abstention | [results/X5-cost-abstention-heldout.md](results/X5-cost-abstention-heldout.md) |

## 0. Material size

| Partition | Cases | Hypotheses (all sets) | Errors present |
| --- | --: | --: | --: |
| Dev | 114 | ≈ 177,000 | per-case counts in [manifests/cases-dev.json](manifests/cases-dev.json) |
| Held-out | 134 | ≈ 247,000 rows | [manifests/cases-eval.json](manifests/cases-eval.json) |

Held-out cases break down as follows:

- 90 synth4: 30 clean, 30 design and 30 held-out families.
- 22 Basic Pitch transcriptions of held-out pieces.
- 22 corrupted renders of held-out pieces: 11 design and 11 held-out families.

## 1. Baselines and the combined detectors (held-out, at the dev threshold)

TP / FP at the dev threshold. R@P90 is the best recall at 90% precision on that subset, which is optimistic
because it picks the threshold after seeing the data. "–" means no errors of that kind exist in the subset.

| Subset | Kind | Symbolic (heuristics + context) | + pattern | Audio-assisted | Audio R@P90 |
| --- | --- | --- | --- | --- | --: |
| Synth, design errors | delete | 131 / 36 | 135 / 42 | **248 / 48** | 43.9% |
| | octave | 0 / 0 | 0 / 0 | **60 / 1** | 63.6% |
| | merge | 30 / 2 | 29 / 2 | 0 / 0 | 39.9% |
| | insert, split, duration | 0 accepted | ≤ 1 accepted | ≤ 3 accepted | ≤ 0.7% |
| Synth, held-out families | delete | 958 / 25 | 992 / 56 | **1830 / 241** | 70.8% |
| | merge (vibrato fragments) | 22 / 87 | 17 / 69 | 0 / 0 | 0% |
| Synth, clean (only variations) | delete | 0 / 19 | 0 / 19 | 0 / 10 | – |
| Basic Pitch, held-out pieces | delete | 163 / 25 | 176 / 35 | 673 / 224 | 15.9% |
| | octave, merge, split, insert, duration | 0 accepted | 0 accepted | 0 accepted | ≤ 0.3% |
| Held-out pieces, design errors | delete | 68 / 18 | 75 / 24 | 127 / **227** | 26.6% |
| Held-out pieces, held-out families | delete | 258 / 21 | 303 / 63 | 916 / 355 | 47.2% |

What this shows:

- **Audio verification is what makes deletions and octave fixes work.** On synthetic material, audio-assisted
  deletion finds about twice as many spurious notes as symbolic rules at similar precision. Octave correction is
  impossible symbolically (0 accepted) but reaches 60 correct to 1 wrong with audio.
- **The dev operating point does not transfer to new real pieces.**
  - Basic Pitch deletions ran at 90.9% precision on dev (2218 / 222) but only 75% on held-out pieces (673 / 224).
  - On corrupted held-out pieces, audio-assisted deletion was *mostly wrong*, at 36% precision.
  - §6 explains why: notated unison and octave doublings.
- **Inserting missing notes, splitting merged notes, fixing durations and fixing Basic Pitch octaves never
  reached a usable precision**, with any evidence, on dev or held-out data.
- **Merging fragments works only for the fragments the design anticipated.** Same-pitch splits merge at 94%
  precision. Vibrato fragments (held-out family) differ in pitch, and the merge detectors either miss them or
  merge the wrong things.
- **Onset errors over 50 ms did not occur in any corruption setting.** Design jitter was 10 ms, and in Basic Pitch
  output a displaced attack becomes a spurious plus a missing note through alignment. So retiming was never tested
  against real errors, and every retime proposal was a false correction (see §3).

## 2. Experiment 1: correspondence-guided repair

### 2a. One musician-confirmed occurrence versus consensus, same figures

The three most-repeated figures per case. *Confirmed* repairs the other occurrences toward a corrected copy;
*consensus* repairs by majority agreement among the uncorrected occurrences. Pattern evidence only, with every
hypothesis accepted.

| Subset | Set | Hypotheses | Correct | Precision | False corrections | On deliberate variations |
| --- | --- | --: | --: | --: | --: | --: |
| Synth design (dev) | confirmed | 6544 | 4013 | 61.3% | 2106 | 259 |
| | consensus | 2229 | 599 | 26.9% | 1398 | 57 |
| Synth design (held-out) | confirmed | 5913 | 3788 | 64.1% | 1737 | 257 |
| | consensus | 2250 | 640 | 28.4% | 1383 | 42 |
| Synth held-out families | confirmed | 8353 | 4454 | 53.3% | 2195 | 393 |
| | consensus | 3650 | 851 | 23.3% | 2230 | 94 |
| **Synth clean (held-out)** | confirmed | 1938 | **0** | 0% | 1938 | 377 |
| | consensus | 768 | 0 | 0% | 768 | 84 |
| Basic Pitch held-out pieces | confirmed | 707 | 372 | 52.6% | 249 | – |
| | consensus | 1045 | 95 | 9.1% | 745 | – |
| Held-out pieces, design | confirmed | 428 | 178 | 41.6% | 215 | – |
| | consensus | 420 | 74 | 17.6% | 313 | – |
| Held-out pieces, held-out families | confirmed | 588 | 160 | 27.2% | 295 | – |
| | consensus | 386 | 59 | 15.3% | 273 | – |

- **A confirmed occurrence roughly doubles the precision of pattern repair** compared with consensus, on every
  subset. This holds on the held-out material too.
- **It also produces *more* wrong changes on clean music.** When nothing is wrong, the confirmed figure still
  "corrects" every deliberate difference in the other occurrences: 1,938 proposals, all wrong, 377 of them
  undoing written variations. A clean reference is exactly the situation in which repair toward it is most
  persuasive and most wrong.
- **Per kind, confirmed repair is best for deletions and merges and worst for octaves and inserts on real music**
  ([results/X2-heldout.md](results/X2-heldout.md) §3).
  - On held-out pieces with design errors: delete 33%, merge 49%, octave 27%, insert 27%.
  - Retime proposals were 0% correct in every subset.

### 2b. Relatedness and error are different questions

Precision of guarded consensus hypotheses by match strength. All groups had passed the per-piece chance check.

| Material | Match < 0.6 | 0.6–0.8 | 0.8–0.9 | ≥ 0.9 |
| --- | --: | --: | --: | --: |
| Synth (dev) | 7.2% | 9.3% | 16.8% | 25.3% |
| Basic Pitch (dev) | 1.7% | 5.3% | 10.0% | 15.7% |
| Synth (held-out) | 6.2% | 10.9% | 27.6% | 39.0% |
| Basic Pitch (held-out) | 4.1% | 8.5% | 17.1% | 29.3% |
| Held-out pieces, corrupted | 8.7% | 15.5% | 21.9% | 33.6% |

Even among the strongest, chance-checked matches, a difference between two occurrences is an error only
**25–39%** of the time. The brief's warning holds with numbers: a confident pattern match is not sufficient
evidence for a correction. The confidence that two passages are related and the confidence that a given
difference is an error need separate models and separate displays.

## 3. Experiment 2: independent evidence and double counting

**Double counting does not add evidence.**

- Multiplying support by relatedness and match score (S × match) gives no gain over support alone. Delete AP on
  synth design was 39.3 vs 40.4 (dev) and 37.7 vs 36.2 (held-out). Octave AP was 34.1 vs 35.5 (dev).
- The matcher's confidence is already inside the support, so multiplying it in again only re-orders the same
  evidence.
- Adding S to the symbolic model changes AP by under 1 point for deletions and merges.

**Evidence that is independent of the matcher is what moves precision.** For octave errors on held-out synth
(AP / R@P90):

| Evidence | AP | R@P90 |
| --- | --: | --: |
| Pattern support only | 38.4 | 1.5% |
| Context (H) only | 8.6 | 0% |
| Local audio only | 68.4 | 49.0% |
| All combined | 76.6 | 63.6% |

**The guards matter.** These are pattern repair hypotheses with every one accepted (held-out):

| Material | Run | Deletes | Correct | Precision | Clean-piece false deletes |
| --- | --- | --: | --: | --: | --: |
| Basic Pitch | unguarded | 3838 | 505 | 13.2% | – |
| | guarded | 352 | 128 | 36.4% | – |
| Synth clean | unguarded | 4089 | 0 | – | 4089 (91 on variations) |
| | guarded | 165 | 0 | – | 165 (6 on variations) |

The insert guard barely helps. Inserts from pattern consensus are 0.8–4% correct with or without it.

**Constructed "incorrect match → plausible wrong repair" cases.** The clean synth condition is this construction
at scale. Every reference piece repeats figures with labelled variations, and every repair proposed there comes
from a match that looked right. Every confirmed group had passed the per-piece chance check:

- Across all synth dev cases, repair toward a confirmed occurrence proposed 1,997 wrong inserts (108 on variations), 451 wrong octave moves (140 on variations)
  and 291 retimes, all wrong (59 undoing expressive timing). These counts are over all synth dev cases; see
  [results/X2-dev.md](results/X2-dev.md) §4.
- Concrete examples are in [11-error-examples.md](11-error-examples.md).

**Musician-confirmed evidence is the strongest single symbolic signal, but it is not independent of the
variation question.** It removes the matcher's uncertainty about *what the figure is*. It adds nothing about
*whether this occurrence was meant to differ*. Only the audio (did this note sound?) or the musician (did you
mean this?) can answer that.

## 4. Experiment 3: downstream effects (held-out)

Means over cases. Debt = residual errors + 2 × false corrections. QBE recall is pooled. Full table and oracle
deltas are in [results/X3-downstream-heldout.md](results/X3-downstream-heldout.md).

| Subset | Policy | False corr. | Note F1 | On+off F1 | Link F1 | QBE recall | Debt |
| --- | --- | --: | --: | --: | --: | --: | --: |
| Synth design | none | – | 0.887 | 0.480 | 0.334 | 0.99 | 2144 |
| | preprocess | – | 0.887 | 0.483 | 0.331 | 0.99 | 2097 |
| | symbolic | 22 | 0.894 | 0.487 | 0.338 | 0.99 | 2032 |
| | audio-assisted | 15 | 0.909 | 0.492 | 0.344 | 0.99 | 1889 |
| | recommended | 12 | 0.909 | 0.492 | 0.345 | 0.99 | 1892 |
| Synth clean | none | – | 1.000 | 1.000 | 0.970 | 1.00 | 0 |
| | preprocess | – | 0.955 | 0.874 | 0.971 | 1.00 | **1266** |
| | audio-assisted | 10 | 0.999 | 0.999 | 0.971 | 1.00 | 30 |
| Basic Pitch held-out | none | – | 0.786 | 0.431 | 0.242 | 0.94 | 6360 |
| | preprocess | – | **0.644** | 0.274 | 0.259 | **0.65** | 7847 |
| | symbolic | 6 | 0.793 | 0.435 | 0.243 | 0.94 | 6214 |
| | audio-assisted | 72 | 0.813 | 0.446 | 0.248 | 0.91 | 5868 |
| Held-out pieces, design | none | – | 0.887 | 0.517 | 0.175 | 0.98 | 1402 |
| | symbolic | 10 | 0.892 | 0.520 | 0.175 | 1.00 | 1344 |
| | audio-assisted | **179** | 0.878 | 0.514 | 0.185 | 1.00 | **1777** |
| | recommended | 45 | 0.894 | 0.522 | 0.175 | 1.00 | 1394 |
| Held-out pieces, held-out families | none | – | 0.775 | 0.678 | 0.128 | 0.79 | 3111 |
| | preprocess | – | 0.824 | 0.716 | 0.121 | 0.90 | 2378 |
| | audio-assisted | 192 | 0.822 | 0.729 | 0.126 | 0.79 | 2613 |
| | recommended | 43 | 0.823 | 0.720 | 0.130 | 0.85 | 2432 |

### Prioritising repair categories by measured impact

These are the gains from *perfect* repair of one category.

**Basic Pitch on held-out pieces:**

| Category | Δ note F1 | Δ on+off F1 | Δ link F1 | Residual errors removed |
| --- | --: | --: | --: | --: |
| Wrong durations | 0.000 | **+0.165** | +0.017 | 2006 |
| Spurious notes | **+0.074** | +0.042 | +0.010 | 1882 |
| Split notes | +0.033 | +0.048 | −0.002 | 1302 |
| Missing notes | +0.049 | +0.047 | −0.039 | 943 |
| Octave errors | +0.034 | +0.013 | +0.004 | 206 |
| Merged repeated notes | +0.013 | +0.031 | +0.007 | 184 |
| Displaced attacks (> 50 ms) | 0 | 0 | 0 | 0 (none labelled; see §1) |

![Oracle gain, export](figures/fig2-oracle-gain-export.png)

### Measure by measure

- **Exported fidelity:**
  - Durations matter most for onset+offset fidelity and spurious notes for onset fidelity.
  - Of the two, only spurious notes can be repaired reliably today.
  - Durations are the largest unrealised gain.
- **QBE retrieval and note correspondence:**
  - Almost insensitive to repair. Predicted repairs moved pooled recall by at most 0.06 and correspondence accuracy by at most 0.03.
  - M5c already tolerates these errors, consistent with V3. The query is observed notes, so it carries the same errors as its targets.
  - Even oracle-all repair leaves Basic Pitch recall at 0.94.
- **Automatic separation:**
  - Barely affected by any note-level repair, oracle-all included.
  - The diagnostic shows why: separation is limited by small overlaps that are not errors by the 50 ms metric.

  | Subset | No repair | Perfect repair of every error | V2 overlap trim only | Both |
  | --- | --: | --: | --: | --: |
  | Synth design | 0.334 | 0.372 | **0.630** | 0.691 |
  | Synth held-out families | 0.325 | 0.274 | **0.704** | 0.625 |
  | Basic Pitch held-out | 0.242 | 0.232 | **0.422** | 0.424 |
  | Held-out pieces, design | 0.175 | 0.187 | **0.343** | 0.387 |
  | Held-out pieces, held-out families | 0.128 | 0.099 | **0.402** | 0.410 |

  ![Separation and overlaps](figures/fig3-separation-overlap.png)

  For separation, handling release overlap in the separator is worth 4–10 times more than perfect note repair.
  Perfect repair *lowered* link F1 on some subsets: inserting missing notes and re-joining fragments creates new
  overlaps for a strict path cover.
- **Manual extraction (repair-debt model):**
  - The recommended policy reduces debt on all five corrupted subsets: −12% (synth design), −31% (synth held-out families), −8% (Basic Pitch), −0.6% (held-out pieces, design) and −22% (held-out pieces, held-out families).
  - It adds 30 units on clean pieces.
  - Unrestricted audio-assisted repair *increases* debt on held-out pieces with design errors, by +27%.
- **Conventional preprocessing is not a safe default:**
  - On Basic Pitch output it lowered note F1 from 0.786 to 0.644 and QBE recall from 0.94 to 0.65, mostly by joining legitimate repeated notes and dropping short real notes.
  - On clean input it created 1,266 errors.
  - It helped only where the held-out families injected many tiny fragments.

## 5. Experiment 4: targeted audio verification of individual hypotheses

**What a local audio check answers well:**

- *Is this extra note an overtone, a duplicate or a transient?* Delete R@P90 on held-out families was 65.7% with
  audio alone.
- *Is this octave correction justified?* Octave R@P90 was 49% with audio alone and 63.6% combined, on synth
  design (held-out).

**What it does not answer:**

- *Is there evidence for a missing note?* Insert AP stays at or below 42.5 on synth and 12.6 on real pieces, and no
  insert reaches 90% precision at any useful recall. The salience of a pitch that is *also* present as a harmonic
  of a lower note is ambiguous, and dense chords hide it.
- *Is this one sustained note or several attacks?* Split R@P90 is ≤ 0.7% with audio. The onset-gain feature is
  too weak on synthetic piano and choir tones, which decay smoothly.

**Matched-precision comparison** (held-out, recall at 90% precision):

| Subset · kind | Symbolic | Symbolic + pattern | Audio-assisted |
| --- | --: | --: | --: |
| Synth design · delete | 30.4% | 31.8% | 43.9% |
| Synth design · octave | 0% | 0% | 63.6% |
| Synth held-out families · delete | 69.5% | 60.8% | 70.8% |
| Basic Pitch held-out · delete | 0.1% | 0.1% | 15.9% |
| Held-out pieces, held-out families · delete | 20.4% | 11.4% | 47.2% |

Where the held-out errors were duplicates and transients, symbolic rules alone did nearly as well as audio. Audio's
contribution is concentrated in overtone ghosts and octave errors.

![Delete precision-recall](figures/fig1-delete-pr-heldout.png)

**Cost** (Python, single core, direct DFT; [results/X3-downstream-heldout.md](results/X3-downstream-heldout.md),
"Cost"):

| Material | Excerpt length | Hypotheses per excerpt | Hypothesis generation | Features incl. local audio | Samples read / audio length |
| --- | --: | --: | --: | --: | --: |
| Synth | 33 s | 906 | 2.3 s | 1.15 s | 44.6 |
| Basic Pitch | 44 s | 896 | 3.4 s | 1.09 s | 30.9 |
| Held-out corrupted | 44 s | 911 | 2.5 s | 1.14 s | 32.2 |

- That is about 1.2 ms of feature time per hypothesis, including audio. Analysing only suspicious regions is cheap
  in compute.
- The probes overlap heavily: each audio sample is read 30–45 times. A cached constant-Q slice per suspicious
  region would cut that by about an order of magnitude. This has not been measured.
- Full retranscription was not timed in V4, so no ratio to it is claimed.

## 6. Why precision dropped on held-out real pieces: doublings

The false deletions on held-out pieces with design corruption were dominated by:

- **B6 duplicate deletions of correct notes**: 134 of 227 false positives.
- **B7 ghost deletions of correct notes**: 36.

113 of the false deletions came from Amy Beach's *Prayer of a Tired Child*, where the score doubles the voice in the
piano at the unison. Counting reference notes that share onset and pitch with another note:

| Piece | Notes | Notated unison doublings |
| --- | --: | --: |
| Beach, Prayer of a Tired Child | 750 | 194 |
| Schubert, Lindenbaum | 603 | 48 |
| Handel, Lascia ch'io pianga | 311 | 44 |
| Schumann, Dichterliebe no. 2 | 231 | 40 |
| Schumann op. 41/1 mvt 5 | 382 | 39 |
| C. P. E. Bach, Verdi, Weber | — | 0 |

After 10 ms of onset jitter, a notated unison doubling looks exactly like a duplicated transcription event. Its audio
is identical too, because two identical tones at the same pitch sum. Notated octave doublings in piano writing
likewise look like overtone ghosts. The development material (synth4, chorales, JKU motifs) contained almost no
doublings, so the models learned that a duplicate is always an error.

This is an identifiability limit, not a tuning problem. Whether a duplicate is an error depends on the output
objective (see [02-error-taxonomy-and-identifiability.md](02-error-taxonomy-and-identifiability.md)). E1's own
invariant says "Identical unisons stay separate notes."

The "recommended" policy drops B6 deletions. On those pieces this cut false corrections from 179 to 45 and turned a
+27% debt increase into −0.6%. That is a post-hoc restriction motivated by the held-out failure. It is reported as
such and has not been validated on fresh data.

## 7. Asymmetric costs and abstention (held-out)

Net value = TP − c × FP at the dev thresholds. Abstaining scores 0.

| Subset · delete | Variant | c = 1 | c = 2 | c = 5 |
| --- | --- | --: | --: | --: |
| Synth design | audio-assisted | 200 | 152 | 8 |
| Synth held-out families | audio-assisted | 1589 | 1348 | 625 |
| Basic Pitch held-out | symbolic | 138 | 113 | 38 |
| | audio-assisted | 449 | 225 | **−447** |
| Held-out pieces, design | symbolic | 50 | 32 | −22 |
| | audio-assisted | −100 | −327 | −1008 |
| Held-out pieces, held-out families | audio-assisted | 561 | 206 | −859 |

If a wrong change costs five times a missed one, automatic acceptance of audio-assisted deletions loses on every
real-music subset. Octave fixes stayed positive wherever any were accepted: synth design 55 at c = 5.

**An abstaining review queue behaves much better than automatic acceptance.** Showing only the top k suggestions per
piece (delete, octave, merge; audio-assisted):

| Subset | k = 5 | k = 10 | k = 20 |
| --- | --: | --: | --: |
| Synth design | 93% | 92% | 88% |
| Synth held-out families | 100% | 100% | 100% |
| Basic Pitch held-out | 83% | 77% | 71% |
| Held-out pieces, design | 95% | 80% | 66% |
| Held-out pieces, held-out families | 100% | 100% | 99% |
| **Synth clean** | **0%** | 0% | 0% |

The last row is the catch. A top-k list always shows k items, so on clean input every item is wrong. The queue needs
both a rank cut-off and an absolute threshold, and must be able to show nothing.
