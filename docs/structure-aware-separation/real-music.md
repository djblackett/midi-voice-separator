# M1.5 and M5A · What changes at a contested continuation?

2026-12-19 · engine 5848df6 · [Reproduce](../../evaluation/real/README.md) ·
[Roadmap](roadmap.md) · [Transcription evaluation](transcription.md)

**Keep the production modes intact. Implement the Rust exact comparator next.**
The twelve existing outputs leave too little room for whole-piece reranking.
Combining links can raise local accuracy, but even a reference-assisted combination
can damage whole voices. Melodic recurrence and a small subset of resolutions
deserve further study at individual decisions. Long rests remain an open problem.

## Replay of the supplied investigation

The local historical snapshot is `docs/research/external-investigation-v1/`.
The [adapted scripts](../../evaluation/real/) use the original full music21 10.5.2
corpus selection, tie stripping, dropped grace events, rounding at 480 PPQ, velocity
88, unison policy, split, all twelve uncapped/unlocked configurations and independent
comparators. Pitch rank is given the true count, so it is a privileged diagnostic.
The SciPy path cover optimizes absolute pitch step + α × gap in quarters − λ per
link among the next four onset groups from release within eight quarters. The
25-setting grid selected α 16 and λ 32 on the original development split.
The top α is on the grid boundary. The comparison is exact only for that graph
and additive objective.

Two extractions gave SHA-256
`8af63ce638b42a2e53e9f188a800eb1f53c8e4f4450dddf3f964cca2c0399760`.
The report published a prefix and suffix, both consistent. Both compressed inputs
were decoded and checked. A compared all 996 view records excluding only clock
measurements. A2 compared 346 complete records including all memberships,
counts and union recalls. Every non-clock value matched. A2 also matched at the
byte level. See [digest checks](../../evaluation/real/replay.py). The two A lab
passes alone took 220 and 241 seconds on Windows under concurrent load. This
replay exceeds the proposed five-minute target. It is an offline benchmark.

| Historical collapsed split | Pieces | Greedy/Balanced F1 | Global/Balanced F1 / membership | Contig/StrictChannel F1 / membership | Cover F1 / membership | Best F1 of 12 / 13 | Union recall 13 |
| -------------------------- | -----: | -----------------: | ------------------------------: | -----------------------------------: | --------------------: | -----------------: | --------------: |
| Bach                       |    254 |              84.93 |                   97.55 / 97.14 |                        97.79 / 90.87 |         95.04 / 64.59 |      97.95 / 97.96 |           98.61 |
| Monteverdi                 |     32 |              76.26 |                   81.94 / 57.61 |                        85.23 / 42.05 |         85.34 / 20.86 |      85.32 / 86.02 |           90.38 |
| Palestrina                 |     58 |              74.59 |                   80.84 / 69.13 |                        82.76 / 46.19 |         83.69 / 25.96 |      83.07 / 84.13 |           88.11 |
| Quartet movements          |      2 |              80.82 |                   88.56 / 65.69 |                        90.47 / 47.50 |         83.25 / 19.43 |      90.53 / 90.53 |           94.09 |
| Piece macro                |    346 |              82.37 |                   93.26 / 88.61 |                        94.07 / 78.61 |         92.17 / 53.81 |      94.24 / 94.50 |           96.06 |

The old collapsed split was 143 development and 346 “test” works with 117,437
notes on the latter. Oracle gains over the selected control were **0.17** and
**0.43** points respectively. The original piece bootstrap for cover minus
Contig gave −1.90 [−2.17, −1.62] points overall and +0.93 [0.46, 1.36]
on Palestrina, where the cover averaged 28.4 extra chains. With separate channels
(144/354) Global/StrictChannel reached 99.99 and Greedy/Balanced 91.80.
These channels directly encode the answer. All these numbers are exploratory.

### Corrections and limitations

- The original sampler hashed absolute installation paths. Freeze the archived
  relative IDs in order, including the 80 Palestrina movements. Of 669 inputs,
  118 had chords, **42** (the prose says 45) failed the four-part criterion,
  three had intra-part overlap and eight failed parsing. This leaves 498.
  A directory or an accepted movement need not be a complete composition.
- The collapsed rendering shortens earlier same-pitch overlaps and equalizes
  coincident releases using the original adjacent-pair procedure. It does not
  resolve every multi-event collision. Nine views changed on Rust readback and
  remain quarantined for every collapsed system. No repair was applied.
- A rounded count error of zero hides a missing chain on Palestrina
  `Credo_30_g`. Equal counts alone cannot diagnose exchanges. Global/ChannelPriority
  had slightly higher pooled membership (88.76) than Global/Balanced. Greedy/Balanced
  was not literally last among every preset on every metric.
- The underlying compositions are independent of detector design. Their part labels
  are engraving references. They establish neither perceptual identity nor performance,
  audio transcription, functional roles or editorial utility. Synthetic M1–M4 controls
  isolate mechanisms. No independent human detector labels were collected.

## Frozen development population

All old splits are retired to development. [Grouping](../../evaluation/real/manifest.py)
joins Bach work numbers, normalized catalogue titles, matching 12-interval incipits
or ≥0.80 sequence similarity on first-part intervals without repeated pitches.
It joins mass titles or numbers, whole madrigal books and quartet directories.
Components are transitive. These proxies may overgroup or miss relatives.
**43 of 218 groups** cross the historical split (27 Bach, 13 Palestrina and all
three books). Five hash folds are available for future exploratory comparisons.
No new fitting used these folds. [Separate reserved families](transcription.md)
remain unopened.

The new study pools the 489 verified collapsed pieces (216 groups, 164,819 notes,
8,547 duplicate endpoints masked, 7,489 rendering edits). Every edge set is
constructed before masking. No bridging. A2 matching maximizes one-to-one note
overlap globally. A fragment break separates consecutive reference events into
different predicted chains. A switch joins two different reference parts.
An exchange is a reciprocal switch pair at one attack. Staggered handoffs can
escape this narrower count. Chain error counts all chains, including masked events.
The new cover sees canonical order only. The historical comparator's input order
was grouped by part and could break ties. Do not compare populations as paired.

[All systems and family means](real/music-systems.csv) ·
[Diversity and coverage](real/music-pool.csv)

| System, all 489      | Precision | Recall |    F1 | Membership | Breaks | Switches | Exchanges | Absolute count error |
| -------------------- | --------: | -----: | ----: | ---------: | -----: | -------: | --------: | -------------------: |
| Global/Balanced      |     93.63 |  93.64 | 93.63 |      89.16 |  26.70 |    25.67 |      3.31 |                0.002 |
| Contig/StrictChannel |     94.35 |  94.36 | 94.36 |      79.00 |  23.47 |    24.27 |      2.91 |                0.002 |
| Python cover         |     92.63 |  91.79 | 92.20 |      56.53 |  31.71 |    27.04 |      5.04 |                7.763 |

Rates are percentages, counts per piece, each column averaged separately.
In 158 pieces Contig beat Global on F1 while losing membership. Global actually
made more same-attack reciprocal exchanges on average. Duration and propagation
of errors warrant measurement before attributing the difference to exchange counts.

### What search alone can do

The twelve outputs average 7.27 distinct full partitions. Global and Contig have
12.79% mean Jaccard distance between link sets. Their union covers 95.25% of
reference links. All twelve cover 96.09%, thirteen 96.25%. Union recall ignores
slot collisions, precision and how voices fit together.

| Repertoire      | Global F1 / membership | Contig F1 / membership | Best whole F1 12 / 13 | Best whole membership 12 | Compatible links 13 F1 / membership | Two-quarter switches F1 / membership |
| --------------- | ---------------------: | ---------------------: | --------------------: | -----------------------: | ----------------------------------: | -----------------------------------: |
| Bach (368)      |          97.66 / 97.18 |          97.88 / 90.52 |         98.06 / 98.07 |                    98.13 |                       98.51 / 83.02 |                        98.14 / 95.69 |
| Monteverdi (40) |          81.91 / 57.58 |          85.28 / 41.54 |         85.38 / 85.81 |                    60.98 |                       89.05 / 41.82 |                        86.41 / 43.65 |
| Palestrina (77) |          80.91 / 68.34 |          82.56 / 45.12 |         82.92 / 83.54 |                    71.54 |                       86.36 / 47.71 |                        84.39 / 52.67 |
| Quartets (4)    |          85.19 / 67.26 |          88.07 / 46.27 |         88.22 / 88.22 |                    70.02 |                       90.70 / 51.43 |                        88.94 / 53.97 |
| Piece macro     |          93.63 / 89.16 |          94.36 / 79.00 |         94.56 / 94.70 |                    90.67 |                       95.76 / 73.83 |                        94.94 / 84.31 |

Whole-output maxima are separate choices. Adding the cover did not raise the
membership maximum. [Recombination](../../evaluation/real/pool.py) uses full,
forward, non-overlapping links, one incoming and outgoing slot per event. First
maximize cardinality by sparse matching, then maximize reference hits. At fixed
cardinality, masking can still change scored edge counts. This is an exact hit
oracle under that constraint, **not** the optimum F1 or membership. Membership
depends on tie resolution. The 12-link pool gives 95.66 / 75.07.

For segments, switch entire alternating components of Global and Contig sharing
slots. Bundle equal-cardinality components by earliest target in a fixed window.
A component can span multiple windows. Keep unequal components and ties with
Global. This preserves count and feasibility. Maximizing hits at 8 and 16 quarters
gives 94.91 / 84.55 and 94.86 / 84.70. These are limited constructions.

Replacing hindsight with pitch distance plus twice the quarter gap gives just
91.89 / 65.45 on thirteen-output links and 93.87 / 87.43 for two-quarter switches.
These search-only controls use no M3/M4 terms. Finally choose the highest F1 among
all materialized witnesses preserving at least Global/ChannelPriority membership
**on each piece**. This strict hindsight choice gives 94.10 / 90.23, or
95.01 / 92.48 family macro. Contig alone gives 95.00 family F1. There is no
demonstrated joint headroom for M5D. Other feasible covers remain unexamined.
No oracle participates in inference.

## M5A · Decisions with two plausible predecessors

[Probes](real/music-probes.csv) · [Matched controls](real/music-matched.csv) ·
[Outcomes](real/music-outcomes.csv) · [Reference misses](real/music-challenges.csv)

Compare Global/Balanced with Contig/StrictChannel. Separate Rust invocations see
only the same sorted observations. M2–M4 run once per piece with the blind adapter's
default meter (score meter is absent). The [probes](../../evaluation/real/contested.py)
receive only observations, candidates and frozen evidence. Labels enter afterward.
Of 15,744 differing predecessors, 8,431 have duplicate ambiguity on a relevant
endpoint, 191 involve a birth and 1,662 have neither proposed predecessor correct.
Of **5,460** two-way decisions with an answer in the pair, Global wins 1,904 and
Contig 3,556. Conditional accuracy can look good by avoiding difficult decisions.

A vote favours the cheaper continuation or the only candidate supported by an M3
occurrence edge or accepted M4 resolution. A triple also needs the preceding edge.
The intact probe requires every edge in an occurrence. Transposed is a subset of
melodic recurrence with a nonzero transposition among copies. Shared evidence
cancels. No chord identity by itself casts a vote. Combine one vote per M3 family
plus accepted resolutions, abstaining on ties. Keep rejected motions separate.
The shuffle permutes these signed votes including zeros within each piece before
scoring (seed 1505). Its conditional coverage can differ.

| Probe              | Decided / 5,460 | Correct / decided | Coverage | Accuracy | Gap control on same decisions |
| ------------------ | --------------: | ----------------: | -------: | -------: | ----------------------------: |
| Melody             |             354 |               301 |    6.48% |   85.03% |                        78.25% |
| Transposed         |             220 |               194 |    4.03% |   88.18% |                        82.73% |
| Rhythm             |             675 |               519 |   12.36% |   76.89% |                        76.89% |
| Ostinato           |               5 |                 5 |    0.09% |     100% |                          100% |
| Arpeggio           |             112 |                90 |    2.05% |   80.36% |                        85.71% |
| Intact occurrence  |             389 |               328 |    7.12% |   84.32% |                        77.89% |
| Resolution         |              30 |                29 |    0.55% |   96.67% |                        33.33% |
| Combined structure |           1,167 |               936 |   21.37% |   80.21% |                        77.29% |
| Shuffled           |             857 |               453 |   15.70% |   52.86% |                             — |

The matched gap control takes the shorter gap, then Contig on ties. On the
combined support, always taking Contig gives 67.95%, pitch plus twice the gap
60.58%, and a history vote 60.24%. Giving each supported family equal weight
instead of each link raises the structure-minus-gap contrast to +18.83 points
[8.28, 29.75] over 91 groups. The interval resamples groups 10,000 times with
seed 1505, pooling decisions within group. Suppress intervals under ten groups.
This large weighting effect reflects uneven support (only three madrigal books).
These exploratory intervals omit model selection and multiple comparison corrections.
Single-shuffle results give a negative control only. Grouped validation is still needed.

Including 67 additional structural votes where neither is right gives 936/1,234
(75.85%). Another 1,082 hit masked cases. Among the 5,460, 4,293 have no net
structural preference. Five ostinato decisions come from **one** work. Even the
29/30 resolution result cannot measure the detector's independent precision
or recall. Withheld motions would choose correctly only 17/24 times.

Across all individually decisive heuristic votes, nearer pitch scored 40.58%,
shorter gap 88.19% (53.19% coverage), similar duration 58.76%, similar onset
spacing 71.33%, smaller extension of the previous eight-note range 42.76%,
distance to their median 47.20%, and linear pitch extrapolation 49.28%.
The history vote combines pitch-plus-gap, median, extrapolation and spacing.
Breaking its ties by structure added 193 correct and 18 wrong decisions,
versus 94 and 69 for shuffled ties. A simple sum of history and structure
reached 65.30% at 80.07% coverage. Conditioning on disagreement selects hard
examples and systematic errors. These are no general estimates for ordinary links.

| Repertoire | Eligible | Structure decided | Accuracy | Matched gap |
| ---------- | -------: | ----------------: | -------: | ----------: |
| Bach       |      578 |                88 |   69.32% |      63.64% |
| Monteverdi |    1,934 |               437 |   81.69% |      83.75% |
| Palestrina |    2,693 |               591 |   80.20% |      74.28% |
| Quartets   |      255 |                51 |   86.27% |      80.39% |

For a scale check sum signed votes within non-overlapping 2, 8 and 16 quarter
windows with at least two rival pairs. Include uncertain votes. Judge against
the side winning more unmasked reference continuations, excluding equal outcomes.
Coverage rises to 34.13%, 37.56% and 42.81%, while accuracy falls to 71.35%,
69.31% and 67.41% versus matched gap 62.95%, 68.39% and 71.43%.
Short contexts warrant testing. A fixed 16-quarter window is only a phrase proxy,
and the populations differ. These votes need not form a feasible cover.

### Where the answer is lost

Tags overlap. A crossing reverses the pitch order of two reference predecessors
at a shared attack. A boundary changes sounding count. A rest exceeds one quarter.
The unison tag marks an attack with a masked continuation. Figure tags concern
contested occurrence edges, with “broken” meaning neither candidate keeps a whole
supporting occurrence. These are diagnostic strata, never inference features.

| Context        | Reference links | Global recovered | Contig recovered | Eligible contests | Structure correct / decided |
| -------------- | --------------: | ---------------: | ---------------: | ----------------: | --------------------------: |
| Crossing       |           3,847 |              442 |              272 |               297 |                       54/65 |
| Boundary       |          25,647 |           17,243 |           16,583 |             2,490 |                     374/472 |
| Re-entry       |           4,364 |            1,150 |              970 |               481 |                         0/8 |
| Unison context |           6,362 |            5,664 |            5,714 |               253 |                       51/62 |
| Broken figure  |             905 |              275 |              565 |               757 |                     586/756 |

Selected examples use 480 PPQ, zero-based canonical indices and MIDI pitch numbers.

- **Success.** Palestrina `Gloria.krn`, tick 75840, target 208. An intact
  transposed melody supports 62→61 over a delayed 57→61 at a crossing. The shorter
  gap agrees. This example alone cannot establish incremental value.
- **Misleading harmony.** Monteverdi `madrigal.4.18`, tick 30720, target 108.
  An accepted suspension supports 62→60. The engraved part repeats 60.
  M3 rhythm supports that repetition, so the combined vote abstains.
- **Lost identity.** Palestrina `Credo_86_d`, tick 202560, target 612.
  Rhythm favours a contiguous repeated 67. The notated chain returns from 55
  after 22 quarters. Neither proximity nor a short figure establishes identity.
- **Unresolved.** Bach `bwv10.7`, tick 9600, target 49. Rhythm favours
  Contig but a duplicate makes the endpoint mapping unsafe. In `bwv277.krn`,
  tick 10320, target 115, a melodic cue votes Global while both proposals miss.
- **Local versus global.** Palestrina `Kyrie_76` has four predicted chains in
  both modes. Contig improves 84.36 to 86.10 F1 yet drops membership from
  86.00 to 37.75. Correct local decisions cannot certify whole-work coherence.

These are observable conflicts with notated references, not judgements of musical
intent. Re-entry retrieval, identity-preserving alternatives and transcription
stress tests have higher priority than increasing harmonic complexity.
