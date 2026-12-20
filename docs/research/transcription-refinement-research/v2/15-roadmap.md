# 15 · Revised, prioritised implementation roadmap

This replaces V1's milestones M5 (hinted search), M8 (symbolic context) and M9 (joint inference), adds a
second-opinion engine, and narrows M4. V1's M0–M3 stand. Estimates are focused weeks for one developer, as in V1
([../15-implementation-roadmap.md](../15-implementation-roadmap.md)).

| # | Milestone | What it does | Evidence it rests on | Weeks | Go / no-go |
|---|---|---|---|---|---|
| **0** | **Reality check, run by the project owner locally** | `melodyne_compare.py` on the 32 passages plus 10 of the target users' own recordings | the deciding unknown since V1 | 1 | **Stop** the acoustic-review work for Melodyne users if Melodyne leaves < 5% of notes missing on the target material, **or** if V2's named-pitch check recovers < 20% of its misses at ≤ 10% null false accepts |
| 1 | Inspection workbench (V1 M1) | spectrogram under the roll, synced and slowed playback, A/B, harmonic lines | V1; V2 [11](11-residual-and-auditioning.md): no filtered or residual playback shown as "the note" | 4–6 | V1's criterion (≥ 3 of 5 musicians prefer it for checking MIDI against audio) |
| 2 | **Second-opinion engine** (new) | run a strong engine on the selection (Transkun for piano) and show its disagreements with the imported MIDI as questions | [06](06-engine-comparison.md): 94% coverage of uncovered misses, 99% precision on disputed notes | 2–3 | Go if Transkun's weights licence is acceptable for the intended distribution; otherwise look for a piano model with clear weights terms |
| 3 | Baseline acoustic engine, port (V1 M2) | masked KL-NMF, onset flux, local refits in Rust | V1; V2 shows 5 iterations and 30 refits are plenty ([04](04-computational-budget.md)) | 3 | parity within 0.01 F1; < 20 ms per hypothesis |
| 4 | **Named-pitch check** (replaces V1 M5) | the musician clicks a pitch and a time; the system answers with evidence (score, attack contrast, shared/unshared partials) and "supported / not supported / can't tell" | [03](03-targeted-hypothesis-generation.md): 34% recovery of uncovered misses; [07](07-human-constraints.md): wrong hints accepted 13–19% | 2 | Go if, on the project owner's Melodyne passages, recovery ≥ 20% at ≤ 10% false accepts **and** ≥ 3 of 5 musicians can name the pitch of a missing note they hear within one semitone |
| 5 | Review queue, weak imports only (V1 M4, narrowed) | additions/removals from existing candidates; bar requests used to re-rank; "no correction" as a hypothesis | V1; held-out F1 0.668 → 0.700 on new pieces ([02](02-v1-methodology-audit.md)); [09](09-competing-hypotheses.md) | 3 | Go if top-1 precision ≥ 0.85 on held-out weak imports **and** hidden for imports the reliability check rates as strong |
| 6 | Per-recording calibration (new, research) | adjust the acceptance threshold from the musician's first few "nothing missing here" answers | [07](07-human-constraints.md): thresholds vary 3–38% across recordings | 1–2 | Go if realised false accepts on held-out requests fall within 5–15% for ≥ 80% of recordings |
| 7 | Overtone query (V1 M3 evidence view, as a check) | "is this note just a harmonic of that one?" with a can't-tell band | AUC 0.83 ([07](07-human-constraints.md)) | 1 | Go if, among answers given (not "can't tell"), precision ≥ 0.85 |

## Abandon

| Capability | Why |
|---|---|
| Region search for unproposed notes ("a missing note in this bar", "another inner voice", "an attack here") | 0–5% recovery of uncovered notes ([03](03-targeted-hypothesis-generation.md)) |
| Spending more local computation (iterations, exhaustive refits, finer grids, more durations, adaptive search) | no gain on any axis ([04](04-computational-budget.md)) |
| More elaborate NMF evidence (attack envelopes, multi-template, multi-resolution) | no gain ([05](05-stronger-verifier.md)) |
| Joint or Bayesian interpretation of chords (V1 M9) | loses to independent decisions with either objective ([09](09-competing-hypotheses.md)) |
| Symbolic generation that adds notes (V1 M8 as designed) | 41% precision; adds other notes when the expected one was not played ([08](08-symbolic-guided-generation.md)) |
| Automatic correction of repeated notes, splits, durations or rhythm | re-strike AUC 0.60, offsets 170–370 ms off ([10](10-note-boundaries-and-rhythm.md)) |
| Residual or filtered playback as evidence | more misleading than the original ([11](11-residual-and-auditioning.md)) |

## Keep as optional research

- Symbolic requests as *questions* in the review queue (never auto-accepted), if milestone 5 succeeds.
- Phase or beating evidence for simultaneous octaves (not implemented in V2).
- A real listening test with the examples in `results/audition/examples/`.
- Real non-piano recordings, if a dataset becomes reachable.

## The next smallest milestone

**Milestone 0, then 1.** the project owner runs the Melodyne comparison locally (one week, no new code: the script and
passages exist), and the inspection workbench gets built, which every later step needs and which helps with any
engine. If milestone 0 says go, milestone 4 (the named-pitch check) is the first piece of acoustic inference
worth building, at about two weeks on top of the port.
