# MIDI reconstruction from transcriptions: commercial research archive

**Question.** Is there an identifiable, underserved group of musicians for whom recovering, correcting, organising and editing musical structure from audio-derived (transcribed) polyphonic MIDI is frustrating and frequent enough that they would adopt or purchase a specialised tool?

**Short answer.** Not on current evidence. The opportunity is weak. The pain is documented and recurrent, but no purchase of a cleanup-only tool was found, every segment has a substitute, and no user asked for the product's most distinctive features. The recommendation is to narrow, not build out: position on clean-up and part splitting for producers who stay in MIDI, test that framing against the notation framing inside the earlier Notation-ready MIDI plan, and let refundable pre-orders decide. Start with `01-executive-summary.md`.

**Product in scope.** the project owner's desktop app (repository `EXAMPLE_USER/midi-voice-separator`, Tauri + Rust + React, still named "Chiptune Voice Separator"), read at commit `ad856d3` (2026-12-19). It offers progressive manual extraction of notes into independent tracks without retiming, with musician-guided pattern matching, suggestions from confirmed examples, optional harmonic and rhythmic analysis, potential non-destructive transcription repair, and export to DAWs and notation. It is not a general DAW.

**Research dates.** 2026-12-19/20. The first half (files 03–07, 13, 14, `data/`, `research_notes/`) was researched and written on 2026-12-20. The second half (files 01, 02, 08–12, 15, this README and `research-log.md`) was written on 2026-12-20 from those files and earlier local research only, with no new web research. The earlier commercial research it builds on is dated 2026-12-19.

**What was not done.** Earlier deliverables were left unchanged: the first-half files in this folder, `/mnt/project-files/music-software-opportunities/`, `/mnt/project-files/midi-voice-research/` and `/mnt/project-files/symbolic-music-engine-research/`. Nothing was contacted, published, posted, signed up for, purchased, downloaded or installed. The repository was only read, from a read-only clone, and nothing in it was modified. Every interview guide, landing-page variant and experiment is a draft that requires the project owner's approval.

## Files

| File | Half | What it holds |
|---|---|---|
| [01-executive-summary.md](01-executive-summary.md) | Second | The answer, recommended segment, smallest valuable product, differentiators, postponed features, validation, monetization, failure reasons, and what would change the recommendation |
| [02-evidence-overview.md](02-evidence-overview.md) | Second | Guide to the evidence register and competitor matrix: categories, counts, strength distribution, independence notes |
| [03-customer-segmentation.md](03-customer-segmentation.md) | First | Ten segments (S1–S10) by frequency, severity, substitutes, purchasing evidence and reachability; ranking |
| [04-workflow-maps.md](04-workflow-maps.md) | First | Audio → stems → transcription → cleanup → parts → export chains per segment; four representative tasks against existing tools; every timing labelled observed or assumption |
| [05-competitor-comparison.md](05-competitor-comparison.md) | First | RipX, Melodyne, DAWs, AI transcribers, free converters and research toolkits; incumbent-risk ranking |
| [06-documented-user-problems.md](06-documented-user-problems.md) | First | Eleven problem types (P-01–P-11) counted by independent reports; counterevidence; differentiator-to-problem mapping |
| [07-willingness-to-pay.md](07-willingness-to-pay.md) | First | Adjacent prices, upgrade ladders, described purchases, human-service rates; what is actual vs hypothetical vs unknown |
| [08-product-positioning.md](08-product-positioning.md) | Second | Nine framings scored coarsely on eleven criteria with confidence; recommended position and claims it must not make |
| [09-pricing-hypotheses.md](09-pricing-hypotheses.md) | Second | Seven pricing hypotheses anchored to adjacent prices; five models compared; labelled scenario revenue models with fees and assumptions |
| [10-interview-guide.md](10-interview-guide.md) | Second | Draft, non-leading interview guide: screener, consent and privacy notes, core session, five segment modules, note-taking template |
| [11-prototype-evaluation-protocol.md](11-prototype-evaluation-protocol.md) | Second | V3's usability protocol adapted for commercial questions: four demo tasks, legally clear inputs, baselines, runnable vs not-yet-runnable tasks, commercial measures |
| [12-commercial-validation-roadmap.md](12-commercial-validation-roadmap.md) | Second | Experiments R0–R8 with success, failure and inconclusive criteria, timeline and fit with the earlier plan's four gates |
| [13-ip-and-licensing.md](13-ip-and-licensing.md) | First | Issue-spotting (not legal advice): transcription copyright, model weights, datasets, demo material, repository licence, app-store terms, privacy |
| [14-limitations-and-negative-findings.md](14-limitations-and-negative-findings.md) | First | Negative findings, blocked sources, untested competitor claims, open licensing items, what the research cannot tell |
| [15-go-no-go-framework.md](15-go-no-go-framework.md) | Second | Continue, narrow, reposition or abandon: ordered decision rules with suggested thresholds the project owner sets, and the evidence that would change the recommendation |
| [research-log.md](research-log.md) | Both | What was done, sources blocked or unreadable, and confirmation that no caches, mirrors or CAPTCHAs were used |
| [data/evidence_register.csv](data/evidence_register.csv) | First | 173 evidence rows (E-001–E-173) with category, segments, URL, dates, summary, quote, independence note, strength and problem IDs |
| [data/competitor_matrix.csv](data/competitor_matrix.csv) | First | 37 products × capabilities, each with its evidence type; nothing tested; the project owner's product as a reference row |
| [research_notes/competitors_verified.md](research_notes/competitors_verified.md) | First | Source notes on competitor capabilities, labelled docs, vendor, press, users or not found |
| [research_notes/workflows_and_frustrations.md](research_notes/workflows_and_frustrations.md) | First | Source notes on workflows, complaints, tutorials and segment identifiability |
| [research_notes/wtp_pricing_ip.md](research_notes/wtp_pricing_ip.md) | First | Source notes on prices, business models, copyright, dataset and dependency licences, interoperability and privacy |
| [research_notes/local_context_and_demo_tasks.md](research_notes/local_context_and_demo_tasks.md) | First | Local context: V3 protocol gaps, simulated results, product capability inventory verified in code, demo task designs, demo licensing |

Files are numbered in reading order. Numbers 08–12 and 15 were written after 13 and 14, which is why the second half fills gaps in the sequence.

## Conventions

Evidence IDs (E-nnn), problem IDs (P-nn) and segment IDs (S1–S10) are defined in the first-half files. Labels used throughout are **fact** (a cited source says so), **estimate** (arithmetic on sourced figures), **inference**, **assumption** and **speculation**. Every V3/V4 effort, recall or precision figure is **simulation**, and none of it is evidence of productivity, demand or willingness to pay. Every baseline workflow timing is an **assumption until observed**. Scenario revenue figures are not market-size estimates. Thresholds in files 11, 12 and 15 are suggested starting values for the project owner to set before results arrive.
