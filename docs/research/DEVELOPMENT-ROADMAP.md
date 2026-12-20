# Consolidated development roadmap

The detailed implementation and evaluation gates remain in the [structure-aware roadmap](../structure-aware-separation/roadmap.md). This is the current prioritization across programmes, with [status](RESEARCH-STATUS.md) and [decisions](DECISIONS.md) as companion records.

## Product priorities

The [product vision](../product-vision.md) establishes a mature manual reconstruction workflow as a successful product in its own right. The following priorities guide feature selection and acceptance across programmes.

| Priority                | Scope                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Essential workflow      | MIDI import, responsive inspection and audition, note-content correction, manual selection and assignment, E1 part extraction, undo/redo, session persistence and reliable DAW export. Close the existing [manual acceptance checks](../MANUAL_TEST_CASES.md) and address observed workflow friction. |
| High-value enhancements | Faster selection and correction, better navigation and listening, synchronized source-audio/MIDI inspection where feasible, E2 musician-seeded discovery and E3 reviewed batch extraction. Assess benefit through representative reconstruction sessions.                                             |
| Optional automation     | E4 destination profiles, E5 constrained separation, symbolic suggestions and narrow acoustic repair proposals. Retain explicit review, abstention, confirmed ownership and reversible acceptance. Their integration depends on demonstrated benefit and the corresponding evidence gates.             |
| Longer-term research    | M-series and T-series automatic separation experiments, broader symbolic inference, acoustic refinement and independent audio-engine research. Keep their existing research questions, dependencies and validation criteria.                                                                          |

E3 remains the next planned extraction enhancement, with E4 and E5 following it. Prioritize unresolved essential-workflow acceptance and concrete editing friction when scheduling development alongside these milestones. Research gates govern the promotion of the corresponding experimental capabilities, while manual workflow releases can proceed on their own usability and engineering evidence. Commercial demand is a separate question from product success for the composer. This clarification preserves milestone order and research findings while making practical workflow value the deciding factor for product priorities.

## Interactive extraction milestones

| Milestone                    | Status and next gate                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1 manual extraction         | Implemented. Confirm real musician workflow and native/audio acceptance.                                                                                                                                                                |
| E2 seeded discovery          | Implemented. Read [current contract](../pattern-discovery.md), especially Limits and E3 starting points. Measure natural-match precision and chance calibration.                                                                        |
| E3 reviewed batch extraction | Next. Reuse E2 proposals, explicit review and overlapping candidate conflicts; atomic current ownership preconditions, one undoable batch, no implicit ownership changes. Compare review cost with E1/E2 and measure false acceptances. |
| E4 destination profiles      | Proposed. Register and polyphony first, learn from confirmed examples; continuation abstains at ambiguity. Compare simpler baselines and evaluate polyphonic and equal-range counterpoint separately.                                   |
| E5 anchor constraints        | Proposed. Existing Global plus scoped locks first, keep reviewed regions pinned, preview moves and report infeasibility. Compare anchor-first and exact alternatives only as experiments.                                               |

E3–E5: [V3 interaction and roadmap](external-investigation-v3/v3/11-roadmap-E2-E5.md), [profiles and constraints](external-investigation-v3/v3/07-part-profiling-and-constraints.md), [benefit protocol](external-investigation-v3/v3/09-musician-benefit-protocol.md). The commercial report recommends postponement pending demand; the technical direction above is explicitly selected for development, and human value remains unproven.

## Automatic separation research

Preserve M0/M1 frozen controls, M1.5 independent material, M2 timeline, M3 figures, M4 harmony, M4.5 inspection, M5A contested-link evidence, T0/T1 timing and M5B/T2 offline comparators. M5C diverse alternatives and long-rest identity is deferred; M5D fixed-pool scoring depends on measured oracle headroom. M6 functional roles, M7 higher-order search, optional M8 feedback, M9 preview and M10 application remain gated by the detailed roadmap. T2 timing consistency alone did not establish better membership. Do not change the production separator default on this evidence.

## Incremental symbolic and repair work

Reuse stable observations and provider provenance, competing claims, explicit invariants, revision checks and existing undo, starting within E3–E5. See [symbolic integration recommendations](symbolic-music-engine-research/12-repository-recommendations.md). Existing manual note repair provides the acceptance mechanism; V4 R1–R5 are separate proposed review/verification milestones, not completed features. Gate narrow suspicious-note review by held-out real recording evidence before broader integration. Preserve expressive timing.

## Independent acoustic track

Read [acoustic V2 roadmap](transcription-refinement-research/v2/15-roadmap.md). Start by evaluating permitted Melodyne exports and synchronized audio/MIDI inspection, then consider a strong-engine second opinion for piano, abstaining named-pitch evidence and overtone checks. V2 refutes unrestricted regional missing-note discovery and costly exhaustive local fitting. No background acoustic engine is authorized by this roadmap. Keep audio graph and commercial work independent.
