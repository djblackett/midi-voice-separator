# Separation baseline and synthetic pilot

Measured 2026-12-19 against engine commit `101ac04814725560dc58183f066caca04350101f`
(assignment version 1). [Algorithm mechanics](baseline.md) · [Evaluation protocol](evaluation.md)

**The strongest configuration depends on what survives import.** Global/StrictChannel
recovered the most source links with channels available. Contig/StrictChannel did best
after collapse on these short authored controls. This is development evidence only.
No human annotations, held-out works, user preferences or default changes follow from it.

## Reproduce offline

From the repository root, with the locked crates cached and Python 3.12+ available, run

```sh
cargo build --release --locked --offline --example separation_lab
python -B evaluation/freeze.py
python -B evaluation/test_benchmark.py
python -B evaluation/benchmark.py
```

Use `python3` where appropriate. Use the default Cargo target directory and keep Python
assertions enabled. No installed Python packages, host, network, audio or MIDI files outside
this checkout are needed. The Rust example is a local measurement adapter. It adds no host
command. The Python scorer writes details under `target/separation.json`, including each
event in parser order, full predictions and references, missed link indices, pool gaps,
per-reading metrics and whole-passage oracle. Console output includes per-family comparisons.
The release test pins the result digest. The normalized manifest digest (SHA-256 over the
JSON string with LF newlines) is `fbfaa0348cf77c137e0d0e877e33540532421aa1be7a5d9af10c5b95d8b4a49e`.

## M0 regression boundary

[freeze.tsv](../../evaluation/freeze.tsv) stores SHA-256 of canonical JSON (sorted object
keys, compact separators, preserved array order) from three identical runs. Compare the
full records with `target/release/examples/separation_lab freeze` (JSON lines, alternating
input and results). Only elapsed microseconds and the temporary restore filename vary.
Use `--record` on the Python freeze command only for an intentional new baseline.

The three repository imports include the original default and suggested settings.
The other six inputs derive from smoke and cover a restored marked export, second-note
pin, infeasible one-voice overlap, channel-10 routing, appended pinned creation and
out-of-order repaired onset. Each of the nine inputs gets all twelve reruns, preserving
IDs, voice order, confidence, reasons, summaries, warnings and operation provenance.
These are regression checks, including existing exceptional behaviour. They do not
award recovery credit for locks or evaluate the dense variants against one another.

Windows x64, rustc/Cargo 1.90.0, Python 3.13.1, Node 26.13.0, npm 11.20.0.
Median milliseconds over three release reruns, shown as ranges across the four
presets. Clock covers the engine reassign operation including summary and excludes
project cloning, import and serialization. Other tests were running. Use these figures
for scale only. Peak memory and Linux timing remain unmeasured.

| Mode   | Combined, 1,231 notes | Separate tracks, 3,770 notes |
| ------ | --------------------: | ---------------------------: |
| Greedy |             0.22–0.29 |                    1.01–1.29 |
| Global |               351–408 |                  1,086–2,956 |
| Contig |             2.26–2.67 |                  13.14–21.38 |

## M1 development results

Each cell gives **consecutive link F1 / global membership** in percent. Average
passages within a family first, then give each family equal weight within each view.
Counts are pooled true positives. Every configuration proposed 255 links against 252
source links with channels and 249 against 246 collapsed. Divide hits by those
denominators for micro precision and recall respectively. Suggested uses the parser's
preset on Greedy. Balanced/Greedy is the import control.

| Mode   | Preset           |      Channels | Hits |     Collapsed | Hits |
| ------ | ---------------- | ------------: | ---: | ------------: | ---: |
| Greedy | Balanced         | 76.03 / 77.56 |  201 | 70.77 / 75.40 |  179 |
| Greedy | ChannelPriority  | 91.22 / 92.45 |  237 | 70.77 / 75.40 |  179 |
| Greedy | RegisterPriority | 69.46 / 75.34 |  179 | 67.16 / 74.09 |  169 |
| Greedy | StrictChannel    | 91.40 / 92.61 |  238 | 71.41 / 73.57 |  185 |
| Greedy | Suggested        | 89.79 / 90.89 |  233 | 67.16 / 74.09 |  169 |
| Global | Balanced         | 84.22 / 83.67 |  224 | 82.66 / 82.70 |  214 |
| Global | ChannelPriority  | 93.28 / 94.39 |  242 | 82.66 / 82.70 |  214 |
| Global | RegisterPriority | 82.18 / 82.49 |  216 | 73.47 / 78.25 |  195 |
| Global | StrictChannel    | 94.33 / 95.95 |  244 | 77.80 / 81.18 |  204 |
| Contig | Balanced         | 88.58 / 90.20 |  234 | 84.67 / 84.26 |  222 |
| Contig | ChannelPriority  | 89.71 / 92.05 |  238 | 84.67 / 84.26 |  222 |
| Contig | RegisterPriority | 87.80 / 88.95 |  232 | 84.67 / 84.26 |  222 |
| Contig | StrictChannel    | 89.71 / 92.05 |  238 | 85.45 / 85.51 |  224 |

### Which decisions could change?

- **Greedy** was fast and recovered both ostinato phases. On collapsed diminished
  planing, Balanced recovered zero of twelve links, Global six and Contig all twelve.
  Of Greedy/Balanced's 67 collapsed misses, 27 had the reference predecessor still
  available when the successor arrived (20 of 51 with channels). With sorted, unlocked,
  uncapped, monophonic inputs every such tail is compatible. The local choice or tie
  break lost these. In the remainder an earlier commitment had already consumed the tail.
- **Global** benefits from lookahead on the expanding texture (collapsed Balanced
  F1 0.92 versus Greedy 0.50). On the collapsed crossing the first two simultaneous
  attacks fill the budget. Each of three further pairs admits two orderings, so all
  eight paths fit the 16-note window, top three and width 32. The authored exchange
  is reachable but loses under the objective or tie policy. All modes keep four of
  six links and half the membership. The non-crossing alternative scores 1 on both.
- **Contig** preserves pitch order effectively on parallel motion. At the same
  collapsed crossing its equal-count continuation fixes the ordering before weights
  can choose the exchange. On alternating non-overlapping bass and lead, all modes
  return a single chain (source F1 zero, alternative F1 one). Greedy always has a
  reuse, Global has only one birth and Contig continues a single fragment.
  Even intact channels cannot repair that restriction here.
- **Output coverage** across the twelve complete proposals reaches 244/252 links
  with channels and 227/246 collapsed. The best single proposal chosen separately
  per passage achieves macro F1 94.33% and 85.45%, respectively. Neither exceeds
  the best fixed setting in its view. The collapsed pool misses six links in
  alternating, two each in crossing, near-unison, detached and short-rest, and one
  each in canon, release, reentry, expansion and contraction. This union is a
  diagnostic only. The engine exposes no general pre/post-pruning trace. A missing
  output edge alone cannot establish a generation failure. Local confidence is
  insufficient to reconstruct beam history.

## Ground truth and audit

[Manifest v1](../../evaluation/passages.txt) contains 32 original synthetic passages
in 16 paired development families. Each row gives family, texture name, independent
parts separated by slashes and optional complete alternative labels in part-major
attack order. Part plus attack ordinal identifies a source event. Each token spans
120 ticks at PPQ 480, with nominal 4/4, fixed velocity 88, dot for rest, underscore
for sustain and optional zero-based channel suffix overriding the part channel.
No randomness or seed is involved. The channels view deliberately retains source
routing including the stolen-channel example. The collapsed view sets every channel
to zero. Both use a single track. GM drums are outside this corpus.

The source chains and hypothetical alternate readings were specified before scoring.
The adapter accepts only onset, end, pitch, channel and velocity. It canonically orders
changes with releases first, writes an in-memory SMF without text or part identifiers,
reparses it through Rust and clears imported assignments before rerunning. The scorer
checks every transformed event multiset, rejects warnings, missing notes and overlaps,
and repeats with reversed serialization input. Solo/handoff and echo/stolen must give
identical collapsed predictions despite distinct source descriptions. No source IDs,
locks, labels or answer files are provided to the assignment call.

All 32 channel views and 31 collapsed views have unique verified event keys. The
collapsed unison loses two identities among eight notes. Both bijections give F1 2/3
and membership spans 1/2 to 3/4 for every configuration. We exclude its six source
links from collapsed aggregates. Do not read differences across views as paired
effects without dropping the same case on both sides.

Links join adjacent attacks of a part across any rest. The scorer masks endpoints
after linking. Global membership uses exact one-to-one maximum overlap across the
passage, with surplus chains unmatched. The small-case dynamic program limits the
smaller side to 12 chains. It reports mapping ties, splits, merges, singleton and
voice-count diagnostics and same-part pair precision/recall. Undefined ratios are
null. Alternative mean and best F1 include the source reading and use complete
partitions. They never replace the first reference in the table.

### What remains open

All families belong to development. There is no validation or sealed test split.
These controls cover displaced imitation, exchange, planing, chromatic enclosure,
hemiola/pickups, holds, cycles, stolen channels and overlapping tails. They do not
establish performance on real tracker effects, missing releases, pitch bends, noisy
timing or long compositions. The current dense files are one unlabelled work family.

For the independent pilot obtain at least twelve cleared works with verified
monophonic source parts and both views. Group related arrangements before splitting.
Follow the [annotation protocol](evaluation.md#musical-legitimacy). Give two
independent musicians anonymous observations and the same editable-line brief.
Record complete chains by event key, required and forbidden links, unknown regions,
alternative readings and rationale before revealing predictions. Report disagreement
before adjudication and retain both originals. Collect structural labels separately.
No such ratings have been collected here.

Next build M2's host-independent Rust observation index and measure successor
recall versus edge budget. Retain a useful standalone musical timeline even if
assignment accuracy never improves. Keep UI, editor and solver state outside it.
