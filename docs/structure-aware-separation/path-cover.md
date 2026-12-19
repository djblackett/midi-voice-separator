# M5B · Exact path cover on supplied graphs

2026-12-19 · [Reproduce](../../evaluation/cover/README.md) · [Pooled counts](cover.csv) · [Roadmap](roadmap.md)

**Retrieval dominates under modest timing errors. Ranking and identity dominate
once the right edges are available.** On the same 803,512 mild-error candidate
slots, bounded retrieval doubles conditional F1 from 36.13% to 72.42%.
It still loses to snapping followed by trimming at the common degree cap.
On clean development scores, strict degree 12 retrieves 98.94% of eligible links
but rejects 15,930 of them and recovers only 42.41% of global membership.
Keep this as a research control. All application algorithms and defaults remain unchanged.

## What the optimum means

The [Rust API](../../crates/voice-engine/src/path_cover/mod.rs) takes an immutable
timeline, tempo map, timing policy, explicit weighted edges and settings. It
orders vertices by M2 index and requires strictly increasing observed attacks.
Equal-pitch events remain distinct by ID. A drum can only be a singleton.
Duplicate graph edges, nonforward endpoints, missing pins and malformed
bounds fail explicitly. Duplicate declarations of the same pin are idempotent.
Forbidden edges outside the pool are harmless if their endpoints are valid.

For each supplied edge assign a binary variable x. Require at most one incoming
and one outgoing selected edge per vertex. Fix required variables to one and
forbidden ones to zero. Forward order excludes cycles, so these inequalities
partition every vertex into paths, including isolated vertices. For N vertices
and m selected links there are exactly K = N − m starts and as many ends.
Constrain L ≤ K ≤ U if requested. With link prices c and birth price B minimize

```text
sum(c[e] x[e]) + B K = N B + sum((c[e] − B) x[e]).
```

The right-hand expression explains Experiment A's link discount. The Rust
[flow](../../crates/voice-engine/src/path_cover/flow.rs) charges B at the
equivalent unmatched outgoing slot. No end surcharge, count estimate,
reference, channel bonus or stateful transition term enters the objective.
Never compare numerical costs to Global.

1. Fix required edges, reserving only their specific outgoing and incoming
   slots. Reject competing pins. For p pins, send one unit from each of N − p
   remaining left vertices, either directly to an end for B or through a
   candidate of cost c to a unit-capacity right vertex. Cap ends at U and
   additional links at N − L − p. Bypass redundant capacity nodes. Every
   integral routing gives a legal cover and conversely, with the same cost
   after adding the constant pinned prices.
2. Introduce free left supplies in canonical order. Set the new potential to
   max over outgoing arcs of destination potential minus arc cost. The new
   row has no incoming residual arc. All active residual costs
   c + potential[u] − potential[v] are now nonnegative, including for negative
   original costs. Find a shortest residual path to the sink by Dijkstra.
   A missing route proves infeasibility by the augmenting path criterion.
3. With sink distance D, add min(distance, D) − D to each potential.
   Truncated triangle inequalities preserve nonnegativity. Reversing the
   shortest path creates only zero reduced costs. At completion the solver
   checks every positive-capacity residual arc again. Any alternative equal-supply
   flow differs by circulations. Potentials cancel on cycles, so none can
   improve the solution. This proves exactness for this graph and objective,
   including bounds. Search never deletes links to obtain a timing pass.
4. Sort input edges by source and target. Use a min-heap ordered by distance
   then vertex index, sink first, then end and link hubs, left slots and
   right slots. Keep the first parent on equal distance. Emit paths by root
   index. This deterministic rule need not minimize chain count among ties.
   The independent Python solver can return another optimum.

Prices are signed i64, distances, potentials and sums use checked i128
arithmetic. The API caps notes at 8,192, edges and each constraint list at
131,072, and shortest-path adjacency scans at 12 million per solve (lowerable).
The historical adapter also caps probes before filtering. With M edges and
C declarations, storage is O(N + M + C) beyond the timeline and tempo view.
Preparation and reconciliation take O((N + M + C) log(N + M + C + 2)).
With W scans, heap work is O((W + N) log(N + M + 2)). Count hubs can cost
many scans. The lab caps each line at 1 MiB and 25 prices. Limits refuse
the request or run without returning a partial solution. There is no
wall-clock guarantee or interactive integration.

## Timing and proof boundary

Each supplied link remains eligible for the additive solve, even if the
caller supplies an overlap inconsistent with the chosen policy. The
[audit](../../crates/voice-engine/src/path_cover/timing.rs) checks pair
compatibility, then propagates the earliest possible release through each
entire path using [T1's continuous windows](timing.md). Start at the later of
the onset lower bound and preceding release. End at the later of the release
lower bound and start plus minimum duration. Later choices can only delay
the suffix. A missed upper bound proves infeasibility. Record the first
incompatible pair or failing prefix per path.

Optionally synchronize equal observed attacks across paths. The study enables
this extra hypothesis. Process attack groups in order, taking the maximum
earliest start of the whole group before propagating releases. No link lies
within a group, so the same induction proves feasibility or identifies a
binding shared attack and the note that fails downstream. Skip this extra
check if a path already fails. The cover then necessarily fails too.
Any failure labels the untouched result a **relaxed optimum**. Passing proves
a continuous interpretation under the stated policy only. There is no
discrete grid choice, inter-voice identity model or general shared clock fit.

For at most eight notes, `tiny_joint` separately enumerates every legal chain
extension or new root in target order, applies count and timing constraints,
then minimizes the same cost over survivors. Its work counter counts visited
prefixes. On the three 200 ms notes spaced by 105 ms, with links priced 1
and 2 and births 10, the relaxed cost is 13 and the joint optimum 21.
Requiring both edges makes the joint problem infeasible. Splitting the
middle observation into two simultaneous notes on different paths lets each
path pass independently, but synchronization raises the optimum from 23 to 31.

## Comparators and support

- The [adapters](../../crates/voice-engine/src/path_cover/graphs.rs) retain
  horizon or M2 route or T1 addition policy, compatibility class, full physical
  evidence and raw retrieval penalty. Historical A takes four groups from
  release through eight quarters. Historical B soft starts strictly past half
  duration and requires a later end. T1 half-duration is inclusive and uses
  M2 plus T1 search. These are different pools.
- Score in 1/480 semitone units at 480 PPQ. Link cost is 480 × absolute
  pitch step + 16 × nonnegative gap ticks. Birth costs 32 × 480. The
  `+flat` variants add 240 for an overlap on exactly the same edges. Never
  add the dimensionless T1 retrieval penalty to these prices. Strict degree
  12 also tests births 8 and 64 and, separately, a minimum chain count of
  ceil(N/20) at birth 32 as a fragmentation stress. No fitting.
- `bounded16` preserves strict degree 12 plus up to four additions.
  `bounded12` and `half12` take additions first and fill to 12 from strict.
  `matched` uses bounded additions first and exactly the original strict row
  length at each source. Snap (quant), trim and their composition operate on
  isolated T0 copies, then use strict degree 12 and unchanged prices on those
  copies. Degree caps match, realized counts differ. Timing passes on copies
  describe only the transformed observations.
- All 498 development scores bypass MIDI readback as in T1, including nine
  quarantined by M5A's different pipeline. Also run 36 M1/M2 controls, two
  T1 probes, four conditions on the same 160 B scores and 22 full C excerpts
  per timbre. C uses archived Basic Pitch outputs on synthetic audio.
  Groups overlap. These are descriptive pooled rates, distinct from historical
  piece or family means. No reserved data, human labels or fresh inference.
- Apply T1's one-to-one reference mapping and intersect unique observation
  keys across raw, trim, snap and both. Build source adjacency before masking.
  Never bridge missing notes, ghosts or fragments. Use this same support
  for every system **within** a group. Conditional F1 uses links between
  known endpoints. Full F1 counts all original and all predicted links with
  the same hits, so ambiguous observations receive no credit. Membership
  matches whole chains one-to-one to reference parts per piece on common
  notes. See [definitions](../../evaluation/cover/README.md). Different
  perturbations can change the common support. Avoid paired claims across rows.

## Results

Each cell gives conditional F1 / membership in percent. These include all
relaxed solutions. The second column of systems spends exactly the strict
candidate count. The other systems share a maximum degree of 12.

| Group          |        Strict | Matched bounded |       Bounded |          Half |          Trim | Snap then trim |
| -------------- | ------------: | --------------: | ------------: | ------------: | ------------: | -------------: |
| Development    | 89.41 / 42.41 |   89.40 / 42.46 | 89.40 / 42.46 | 89.18 / 42.67 | 89.31 / 42.47 |  89.04 / 42.39 |
| B clean        | 85.78 / 27.81 |   85.76 / 27.92 | 85.76 / 27.92 | 85.44 / 28.23 | 85.70 / 27.93 |  85.09 / 27.81 |
| B jitter 10 ms | 54.57 / 10.43 |   84.40 / 26.59 | 84.60 / 26.68 | 84.22 / 26.74 | 83.74 / 24.14 |  85.02 / 26.72 |
| B bleed 25 ms  |  22.97 / 8.97 |   85.24 / 28.28 | 85.59 / 28.47 | 85.34 / 28.60 | 84.47 / 24.00 |  85.09 / 27.81 |
| B mild         |  36.13 / 9.72 |   72.42 / 18.91 | 72.60 / 18.97 | 77.10 / 23.94 | 74.00 / 18.57 |  76.24 / 20.38 |
| C piano        | 49.34 / 28.06 |   77.82 / 40.36 | 78.18 / 40.40 | 78.97 / 43.19 | 79.43 / 44.06 |  80.82 / 46.64 |
| C choir        | 42.34 / 26.91 |   79.04 / 46.99 | 79.89 / 47.05 | 82.82 / 49.42 | 83.32 / 49.88 |  83.77 / 46.81 |

**Retrieval and ranking.** Mild strict misses 31,825 of 58,535 common links
before scoring and rejects another 7,135. Matched bounded misses 6,513 and
rejects 9,987. Bounded12 retrieves 52,214 and rejects 10,021. Increasing to
16 adds 49,105 candidates, including three more correct options, without
changing hits. On unchanged bounded12 edges the flat charge moves F1 from
72.60 to 72.38 and membership from 18.97 to 19.19. Half12's 77.10 exceeds
the historical 75% ambition conditionally, but its full F1 is 60.26.
The [T1 gates](timing-gates.md) remain exploratory.

**Timing.** Mild bounded12 has 39 failed paths across 33 covers and one
additional shared failure. It selects 42,193 correct links against 57,696
conditional predictions. For instance, in mild Credo_30_d the shared attack
of M2 indices 162 and 163 delays 163 and fails at 167, even though both
paths pass independently. Against all 79,706 originals and 69,830 predictions,
F1 falls to 56.43%. Piano and choir full F1 are 52.41 and 63.94, with
one and three relaxed covers respectively. Snap then trim reaches 54.49 and
67.33 full F1. Half12 has no timing failures under its own looser hypothesis.
On the held-chord probe it admits three forbidden edges but selects none.
Mixed subdivisions yield 0/4 correct strict links, 3/4 matched, 4/4 bounded12.
These probes cannot validate a global overlap policy.

**Identity.** Strict12 clean has 16,321 breaks and 2,567 reciprocal exchanges.
It retrieves only 584 of 1,973 long returns and selects zero. At four quarters
the time cost alone exceeds a new birth. On the synthetic crossing, all
correct links are present, yet one exchange leaves 66.67 F1 and 50 membership.
Across all 36 synthetic trials strict12 gets 95.56 / 93.49.
On clean scores changing birth from 8 to 32 to 64 gives 14,569, 6,552 and
4,390 chains, F1 of 88.14, 89.41 and 88.92, and membership of 27.42,
42.41 and 45.19. More expensive births cannot ensure correct identity.

Examples of higher F1 with lower membership, using within-piece rates and
the same known endpoints in both variants, selected retrospectively:

| Development ID | Change                        |            F1 |    Membership | Chains |
| -------------- | ----------------------------- | ------------: | ------------: | -----: |
| Sanctus_15_b   | Birth 64 → 32                 | 89.04 → 89.53 | 47.26 → 26.58 | 7 → 15 |
| BWV 11.6       | Strict 12 → 7                 | 91.91 → 92.77 | 64.94 → 51.00 |  4 → 4 |
| BWV 139.6 mild | Bounded12 flat → free overlap | 83.89 → 85.00 | 46.00 → 39.50 |  8 → 8 |

105 of 498 birth comparisons and 38 of 498 strict degree comparisons have
this trade-off. Aggregate count accuracy cannot detect persistent swaps.

## Verification and limits

An [independent oracle](../../crates/voice-engine/tests/path_cover.rs) generates
restricted growth strings for all partitions, then tests adjacency and constraints.
All 900 signed cases from zero to eight vertices agreed on feasibility and cost,
also after reversing edge order. M2 ordered parity holds at degrees 0–12.
The Python runner independently checks horizon membership, selected edges,
partition, count and integer objective. It compares every A and historical
soft+flat objective with SciPy, allowing tied partitions, and tests the full
25-setting A grid on a synthetic polyphonic probe. A separate development
check on the first usable score in manifest order from each repertoire
also matched all 100 objectives. It used the same collapsed observations
and A adapter with gap prices {0, 2, 4, 8, 16}, births {8, 16, 32, 64, 128}
and no bounds or surcharge.

On Windows, Rust 1.90 release, one lab process, 1,220 trials × 18 settings
completed without budget refusals. The heaviest solve scanned 6,326,368
residual entries. Oversized 10k and 50k probes, excess edges
and an artificially low work cap returned explicit refusals. The profile uses
the two dense fixture arrays at benchmark timing under concurrent load.
Cold and 30 warm runs include pricing, flow, certificate and timing checks.
Round trip includes graph construction and JSON pipes, excluding process launch.
Peak is process working set, excluding the Python runner.

| Notes | Graph     | Cold solve ms | Warm p95 solve ms | Warm p95 round trip ms | Peak KiB | Relaxed |
| ----: | --------- | ------------: | ----------------: | ---------------------: | -------: | ------- |
| 1,231 | Strict12  |          3.55 |              4.30 |                  11.38 |   11,444 | No      |
| 1,231 | Bounded12 |          3.34 |              6.00 |                  15.34 |   11,356 | No      |
| 3,770 | Strict12  |         14.88 |             21.93 |                  43.56 |   21,556 | No      |
| 3,770 | Bounded12 |         15.59 |             21.98 |                  49.15 |   21,572 | Yes     |

**Next.** T2 needs timing-consistent optimization at scale, grid ablations,
held-note protection and independent rights-cleared observations. M5C can
branch on required and forbidden edges, expand the re-entry pool and test
bounded alternatives and identity anchors. Require paired feasible link
and membership gains before M5D. No production promotion.
