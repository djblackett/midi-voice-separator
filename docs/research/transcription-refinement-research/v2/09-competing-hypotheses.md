# 09 · Competing explanations

**Bottom line.** The objective was part of V1's problem, but fixing it did not make joint evaluation win.
With exhaustive search over the six best hypotheses of each bar, V1's reconstruction objective (KL + per-note
penalty) scored held-out F1 0.71, an evidence objective built from the verifier's log-odds plus a penalty for
energy claimed twice scored 0.71, and plain independent decisions scored 0.73. Pre-registered H7 is
**falsified**. One thing did improve: treating "no correction" as a competing hypothesis made the evidence
objective leave 21 of 26 null bars untouched, against 16 for independent decisions and 13 for V1's objective.

Code: [`experiments/v2_joint.py`](experiments/v2_joint.py). Results:
[`results/joint/joint_results.json`](results/joint/joint_results.json).

## Setup

186 bar requests (160 around missing notes, 26 null bars), Basic Pitch input, 32 passages. For each, the
verifier's six best hypotheses (426 of them genuinely missing notes) and all 64 subsets including the empty
set were scored exhaustively: about 70 local refits, median 0.37 s per bar in numpy. Parameters were tuned on
one fold of pieces and tested on the other.

| Objective | What it rewards | Tuned parameters | Held-out P | R | F1 | Exact subset | Null bars left alone |
|---|---|---|---|---|---|---|---|
| A. V1: joint KL + λ·L0·\|S\| | explaining energy | λ = 0.01 (both folds) | 0.74 | 0.69 | 0.71 | 0.29 | 13/26 |
| B. evidence: Σ log-odds − β\|S\| − κ·redundancy | verifier evidence; penalises two notes claiming the same energy | β = 1; κ = 0 or 50 | 0.73 | 0.69 | 0.71 | 0.30 | **21/26** |
| I. independent, p ≥ threshold | each hypothesis on its own | threshold 0.7 | 0.68 | 0.80 | **0.73** | 0.29 | 16/26 |

The redundancy weight κ was chosen as 0 on one fold and 50 on the other, so the data do not say whether
penalising double-claimed energy helps.

## Why joint evaluation still does not win

Most bars with a Basic Pitch miss contain several misses (2.3 genuinely missing notes among the six best
hypotheses on average). The hypotheses rarely compete for the same energy: they are different notes of a dense
texture, so an interaction term has little to work with, and the independent decision already captures nearly
all the information. The exhaustive optimum was never better than the independent rule. The search space is
not what limits the result; the evidence per hypothesis is.

## Distinct interpretations

For each bar the three best subsets under objective B were on average 0.52 apart in Jaccard distance, so they
are not trivial variations. But the true subset (restricted to the six hypotheses) was among them in only 59 of
160 bars (37%). Offering "three readings of this chord" would usually show three readings none of which is
right.

## "No correction" as a hypothesis

Including the empty set as a first-class option, and comparing every subset against it with evidence rather
than reconstruction, is the one change worth keeping: it makes abstention part of the decision rather than a
threshold applied afterwards.
