# 03 · Targeted hypothesis generation

**Bottom line.** Direct search does find notes that no detector proposed, but only when the musician names
the pitch. With a named pitch and a 0.3 s window it recovered **34%** of the previously uncovered missing notes
(95% interval 22–47%) at 10% false accepts on null requests. With a 9-semitone range that fell to **7–11%**,
with "an attack here, any pitch" to **4–5%**, and with "a missing note in this bar" to **0%**. On the new
pieces the same models recovered 16% (named pitch) and 5% (range). The screening step was not the bottleneck:
the true cell was among the 30 cells sent to the expensive check in 98% of range requests. What fails is
telling the missing note apart from other unexplained energy, and keeping the acceptance threshold calibrated
from one set of recordings to another. Against the pre-registered criteria
([success-criteria.md](success-criteria.md)) H1 is **falsified for range hints** and supported only for
named-pitch hints; H2 is **falsified**.

Results: [`results/targeted/targeted_results.json`](results/targeted/targeted_results.json),
[`results/targeted/targeted_extra.json`](results/targeted/targeted_extra.json).

## Population

32 passages (8 V1 performances + 8 new, 15 s each). Basic Pitch leaves 1,059 + 1,406 notes missing; V1's
candidate generators proposed 43% and 37% of them. Each passage got up to 12 sampled target notes (bp; 8 for
corruptions; all for Transkun), each with the six request kinds below, three wrong-hint variants, and null
requests of every shape. The **primary population is the 193 sampled targets that V1 never proposed**
("uncovered"). Positives in the training pools: 47,122 cells of 256,742 refitted (bp).

## Results, Basic Pitch input, previously uncovered missing notes

Thresholds are taken from the other fold's null requests (10% target); "pooled" applies one threshold to the
pooled null scores, which removes fold-to-fold calibration shift and is the fairer summary.

| Request | Cells | Chance top-1 | Top-1 | Top-5 | Recovered, other-fold threshold [95% CI] | Recovered at 10% null false accepts (pooled) | Null false accepts (other-fold threshold) |
|---|---|---|---|---|---|---|---|
| point (pitch named) | 16 | 0.33 | **0.58** | 0.98 | **0.34** [0.22–0.47] | **0.34** | 0.10 |
| range9 | 139 | 0.035 | 0.25 | 0.67 | 0.11 [0.05–0.19] | 0.07 | 0.21 |
| between5, 2 s | 490 | 0.010 | 0.09 | 0.36 | 0.03 | – | 0.16 |
| attack, any pitch | 1,393 | 0.003 | 0.09 | 0.36 | 0.04 | 0.05 | 0.21 |
| measure, any pitch, 2 s | 8,795 | 0.001 | 0.00 | 0.12 | 0.00 | 0.00 | 0.08 |
| inner voice, 2 s | 2,980 | 0.002 | 0.01 | 0.11 | 0.00 | – | 0.10 |

For comparison, on targets V1 **had** proposed ("covered"): point 0.57, range9 0.41, attack 0.32, measure 0.10.
Uncovered notes are the acoustically weaker half of the missing notes, which is why detectors missed them.

**Per fold.** Pieces 0–7 scored with models from pieces 8–15: point 0.56 recovered with 17% null false accepts,
range9 0.19 with 38%. Pieces 8–15 scored with models from 0–7: point 0.16 with 3%, range9 0.05 with 5%. The
same threshold means very different things on different recordings; per-performance null false-accept rates
ranged from 0 to 63%.

**Ranking without a decision.** For `measure` requests the best score separated "a note is missing in this bar"
from "nothing is missing" with AUC 0.79, but the top hypothesis was almost never the missing note (0 of 87).
The search can sometimes tell that a bar has unexplained energy without being able to say which note it is.

## Other inputs

| Input | Uncovered targets | point recovered | range9 | attack | measure | Null false accepts (point / range9) |
|---|---|---|---|---|---|---|
| Basic Pitch (weak first pass) | 193 | 0.34 | 0.11 | 0.04 | 0.00 | 0.10 / 0.21 |
| Controlled corruptions, real audio | 89 | 0.37 | 0.09 | 0.06 | 0.02 | 0.10 / 0.13 |
| Transkun (strong first pass) | 72 | **0.04** | 0.01 | 0.00 | 0.00 | 0.23 / 0.29 |

Transkun's remaining misses are not acoustically supported for this verifier: its ranking AUC on Transkun's own
candidate pools was 0.44, below chance, and its named-pitch recovery was 4% at 23% false accepts. For a strong
first pass, targeted search adds nothing.

## What broad requests actually find

A broad request around an uncovered missing note often returns *another* missing note in the same span,
because Basic Pitch's misses cluster. Counting every accepted answer to the requests built around uncovered
targets (Basic Pitch input):

| Request | Accepted | A genuinely missing note | of which no V1 generator had proposed it | False notes | Precision of accepts |
|---|---|---|---|---|---|
| point | 97 | 70 | **68** | 27 | 0.72 |
| range9 | 57 | 42 | 30 | 15 | 0.74 |
| between5 | 61 | 53 | 10 | 8 | 0.87 |
| attack | 84 | 51 | 16 | 33 | 0.61 |
| inner | 112 | 98 | 7 | 14 | 0.88 |
| measure | 43 | 39 | 4 | 4 | 0.91 |

So "there's a missing note somewhere in this bar" is a useful request after all, with about 90% precision, but
it finds the notes the detectors already half-proposed. Only a named pitch reliably reaches the notes nobody
proposed. Broad requests are a re-ranking of existing evidence, not discovery.

## By kind of missing note (uncovered, named pitch / range9)

| Category (multi-label) | n | point | range9 |
|---|---|---|---|
| repeated note merged into a sustained note in the input | 45 | 0.36 | 0.04 |
| chord member (another onset within 30 ms) | 112 | 0.36 | 0.13 |
| inner voice | 102 | 0.28 | 0.08 |
| at a harmonic interval above a sounding note | 54 | 0.28 | 0.07 |
| below a sounding note at a harmonic interval | 49 | 0.27 | 0.10 |
| dense texture (6+ sounding) | 77 | 0.20 | 0.08 |
| quiet (velocity < 40) | 49 | 0.18 | 0.02 |

Quiet notes and dense textures are the least recoverable; repeated notes are recoverable only when the musician
names the pitch.

## V1 vs V2 on the same target notes (Basic Pitch, all 376 sampled targets)

| Method | Hint | Recovered |
|---|---|---|
| V1 candidates + V1 verifier, threshold 0.5 | none | 0.18 |
| V2 targeted search | pitch named, 0.3 s | 0.46 |
| Either | | 0.47 |

The V2 search with a named pitch includes almost everything V1 found and adds about as much again; without a
pitch it adds little.

## How it works

Code: [`experiments/v2lib.py`](experiments/v2lib.py) (library), [`v2_collect.py`](experiments/v2_collect.py)
(requests and evidence), [`v2_refits.py`](experiments/v2_refits.py) (screening model, completion of refits),
[`v2_targeted.py`](experiments/v2_targeted.py) (verifiers, ranking, acceptance). Each module can be run and
tested alone; none reads the reference notes except the labelling step.

1. **Global preprocessing, once per recording** (`Ctx`, 3–5 s per 15 s passage in numpy): pitch spectrogram
   (4096-point STFT), onset spectral flux at three resolutions (512, 1024, 2048 points), recording-adapted
   templates and activations from a KL-NMF fit constrained by the imported MIDI (V1's method), generic-template
   fit, residual harmonic salience, and Basic Pitch's posteriorgrams.
2. **A request** fixes a pitch set and an onset interval. Kinds used in the experiments:

   | Kind | Musician's words it stands for | Pitches | Onset interval |
   |---|---|---|---|
   | `point` | "I think it's this pitch, about here" | 1 | 0.3 s |
   | `range9` | "somewhere around here, roughly this register" | 9 semitones, truth at a random position | 0.3 s |
   | `between5` | "between E4 and A4, in this bar" | 5 semitones, random position | 2 s |
   | `attack` | "I hear an attack that isn't in the MIDI" | all 88 | 0.3 s |
   | `measure` | "there's a missing note somewhere in this bar" | all 88 | 2 s |
   | `inner` | "there seems to be another inner voice here" | between the lowest and highest sounding notes | 2 s |

   Wrong hints: `point_wrong_pitch` (±1, ±2 or ±12 semitones), `range9_wrong` (the adjacent range),
   `attack_wrong_time` (0.35–0.7 s away). Null requests: the same shapes where nothing is missing.
3. **Generation is exhaustive inside the request**, independent of any detector: every semitone in the pitch
   set × every onset on a 20 ms grid, except cells within 50 ms of an existing note of the same pitch. A
   `measure` request has about 8,800 cells; `attack` about 1,300.
4. **Cheap screening** of every cell (vectorised, 0.05–0.4 s per request): onset flux at the candidate's
   partials that no sounding note shares, at three resolutions; number of unshared partials; harmonic
   relation to sounding notes; residual salience rise; Basic Pitch note and onset posteriors; whether the same
   pitch is already sounding (re-strike). A logistic model trained on the other fold ranks the cells; the top
   30 after non-maximum suppression (60 ms per pitch) go on.
5. **Refits against the null hypothesis.** For each surviving cell and three durations (0.15, 0.4, 1.0 s) the
   local activations are refitted with the hypothesis added and without it, in the same frames; features are
   the relative and log loss reduction, the same with the hypothesis constrained to an attack-then-decay
   envelope (zero before the onset, free for 3 frames, then non-increasing), the ratio of the two, and the loss
   reduction with generic instead of recording-adapted templates.
6. **Verification and abstention.** A second logistic model (other fold) scores each hypothesis; the request's
   answer is the top hypothesis, accepted only if its score exceeds a threshold set so that 10% of the other
   fold's null requests of the same kind would be accepted. Otherwise the system answers "no supported note".
