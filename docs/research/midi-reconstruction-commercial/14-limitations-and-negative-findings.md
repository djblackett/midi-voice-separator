# What the evidence does not show

*Part of the `midi-reconstruction-commercial` research archive (first half). Research date 2026-12-20. Built only from `research_notes/` and earlier local research. This file collects the negative findings, the blocked sources, the untested claims and the limits of what this research can tell.*

The most important negative finding is simple. **No one in this corpus was found buying, or saying they would buy, a tool that only cleans up or reorganises transcribed MIDI.** Three more follow from it. **No user asked for the product's most distinctive features**: query-by-example pattern search, musician-confirmed anchors, batch extraction of repeats. **The segments that do this work most often prefer the ear or an end-to-end service.** And **every simulated effort result in the technical research is simulation**, on notated rather than transcribed music, with no human participant. The research could not read Reddit, YouTube or REAPER's documentation and forum. Those are probably the largest hobbyist sources and the most scriptable DAW, so the population size of the two most promising segments is unknown, and a REAPER script ecosystem that already covers part of the workflow cannot be ruled out. Treat every conclusion in this archive as provisional until people working on their own files test the tool and someone pays for it.

## Negative findings

| Finding | Detail | Source |
|---|---|---|
| No cleanup-only purchases found | Users pay for detection tools (Melodyne, RipX, audio2score, AI subscriptions) and for human transcription, never observed for the middle step. The earlier research found only nine direct purchasing signals in 249 rows, all for adjacent products | `07-willingness-to-pay.md`; 01-executive-summary.md (external archive `music-software-opportunities/01-executive-summary.md`, unavailable in this checkout) |
| No stated WTP | No first-person "I would pay X for Y" statement about a cleanup or reconstruction tool | workflow notes §4 |
| No complaints asking for pattern search, anchors or batch extraction | Zero requests in about 30 problem items; the only adjacent item is a symbolic VGM-rip user wanting reusable presets ([MIDI.org](https://midi.org/community/creating-with-midi/cleaning-up-converted-midi-files-spc-to-midi)) | `06-documented-user-problems.md` |
| No complaint about losing timing when moving notes into parts | Users describe deleting and redrawing, not retiming; DAW cut-and-paste already preserves timing | workflow notes §2 |
| Ear-transcription preference among the most frequent users | Jazz transcribers ask for tools that "still require the human ear" ([jazzguitar.be](https://www.jazzguitar.be/forum/ear-training-transcribing-reading/96036-transcribing-software-2023-a.html)); "I transcribe everything by ear" ([OC ReMix](https://ocremix.org/community/topic/52653-what-do-you-use-for-your-transcriptionsgeneration-of-midi)); a human-transcription vendor says aural is often faster ([Arranger For Hire](https://arrangerforhire.com/audio-to-midi-transcription-in-2025-how-good-is-it-really/), vendor-interested) | — |
| Segments served by substitutes | Pianists/learners by Klangio, Songscription and the free MuseScore beta; producers by "separate stems first"; professionals by ear | `03-customer-segmentation.md` |
| Octave/false-fundamental errors thinly reported by users | One independent report ([GitHub #205](https://www.github.com/spotify/basic-pitch/issues/205)); otherwise only vendor checklists and documentation | — |
| Issue trackers thin on quality | NeuralNote's visible open issues mention no octave, polyphony, fragmentation or part-separation complaints; Basic Pitch has two clear ones among 49 | [Basic Pitch issues](https://www.Github.com/spotify/basic-pitch/issues); [NeuralNote issues](https://www.github.com/DamRsn/NeuralNote/issues) |
| New audio-to-MIDI entrants draw little engagement | A vendor thread on MIDI.org had only the vendor's own posts | [MIDI.org](https://midi.org/community/midi-software/browser-based-audio-to-midi-conversion-workflow-for-producers) |
| MIDI-only export vs MusicXML demand | Today's product exports MIDI only, with no MusicXML on any branch. The segments wanting notation (pianists, educators, arrangers) need MusicXML, and the earlier research ranked MusicXML output first (OPP-02). Producers and tracker users need MIDI, trackers need per-channel monophony, and Furnace does not import MIDI ([Furnace](https://tildearrow.org/furnace/doc/latest/1-intro/faq.html)) | local notes §3, §7 |
| Research limits on chord matching | Re-voiced chord progressions defeat point-set matching (0–36%); exact chord-sequence equivalence recovered 51%; inferred harmony is "the weakest layer" (**simulation**) | [V3 05](../external-investigation-v3/v3/05-experiments.md); [symbolic 01](../symbolic-music-engine-research/01-executive-summary.md) |
| Research limits on repair | Repair toward one confirmed occurrence produced 1,938 wrong proposals on clean held-out synth; a threshold tuned to 90% precision gave 75% on new Basic Pitch pieces; inserts, splits, durations, retiming "never trustworthy"; no Melodyne material (**simulation**) | [V4 09](../external-investigation-v4/v4/09-negative-results-and-open-questions.md); [V4 01](../external-investigation-v4/v4/01-executive-summary.md) |
| Query-by-example degrades on real transcriptions | Prototype motif recall 63.0% on clean development material, 55–59% on Basic Pitch renders; 3% octave errors cut it to 50.0%; 40 ms onset jitter to 29.6% (**simulation**) | [V3 05](../external-investigation-v3/v3/05-experiments.md) |
| Cleanup may be absorbed upstream | Transcribers now output MIDI grouped by instrument (NeuralNote v2, Klangio, RipX), and Klangio's Arrangement Mode was praised for "virtually no noisy discordant notes" | [NeuralNote](https://github.com/DamRsn/NeuralNote); [GitHub #170](https://www.github.com/spotify/basic-pitch/issues/170) |

## Simulated results are not market evidence

V3 and V4 report effort, accuracy and precision figures, for example "a median of 8 simulated gestures to reach 100%" on 60 notated pieces. These come from a **scripted user** with a gesture model on **notated** chorales and Renaissance polyphony ([V3 05](../external-investigation-v3/v3/05-experiments.md)), or from a **cost model** that "is not a user study" ([V4 09](../external-investigation-v4/v4/09-negative-results-and-open-questions.md)). They rank strategies against each other. **They are not evidence of productivity, of demand or of willingness to pay**, and P2 was not run on any transcription MIDI. The human study (H1) was never executed. Its own design says five to eight participants are "not enough for population claims" ([V3 09](../external-investigation-v3/v3/09-musician-benefit-protocol.md)). The V3 protocol also asks nothing about frequency, current tools, purchases or price. Those questions would have to be added before it could inform a commercial decision.

## Blocked and unread sources

| Source | Status | Consequence |
|---|---|---|
| Reddit (e.g. r/WeAreTheMusicMakers) | "Access to this website has been blocked" | Largest hobbyist venue missing; segment sizes unknown |
| YouTube | Search page refused (robots disallowed) | No tutorial titles, view counts or stated cleanup times |
| REAPER documentation (cockos.com wiki) and REAPER forum | Wiki served a generic page; reaper.fm download blocked; earlier notes record a bot check | REAPER MIDI-editor actions and ReaScripts unverified |
| Gearspace, VI-Control | No relevant thread URLs surfaced | Orchestrator and professional-composer evidence absent |
| KVR threads p=8918100, p=8999940, p=8973968; Sweetwater Melodyne polyphonic tutorial | Client errors | Some producer evidence and tutorial timings missing |
| Apple Discussions 5194172 | Redirected; not followed | — |
| Celemony user forum; Hooktheory forum | Not reached / not searched | User views of Melodyne's correction workflow missing |
| Upwork music-transcription page | Client error | No freelance rate data from Upwork |
| Justice Laws (Copyright Act s. 29.22 etc.); OPC cross-border guidance | robots.txt | Canadian statute and privacy guidance not read directly |
| Samplab site | Redirected to apple.com | Current status and pricing unknown |
| Klangio Arrangement Mode help; current plan prices | No content / pricing not captured | What Arrangement Mode does is unconfirmed |

No CAPTCHA was met, and no cache, archive or mirror was used to get around a block.

## Untested competitor claims

Nothing was installed or tested, so every capability in `data/competitor_matrix.csv` is "not tested". The claims that matter most and most need hands-on checks are these. **RipX's** MIDI import, plus moving notes between Layers, could already reproduce Tasks A and C on dense MIDI; RipScript's reach is unknown. **Melodyne's** "Select Special" and Pitch Ruler selection were seen as headings only, and whether polyphonic MIDI export lands on one track is unstated. **Cubase's** four-note "Highest in Chord" limit may have been fixed in versions 15 or 16. **Logic's** Piano Roll Select submenu (Similar/Equal) was not read. **Ableton's** MIDI Tools and Stem Separation chapters were not read. Whether **Klangio** exports each instrument as its own MIDI track is unstated. Vendor claims are untested throughout: MuseScore's beta "recognizes note density and dense chords", Klangio's "Upload a mix, get editable notation and MIDI", RipX's improved extraction in v9, and Songscription's difficulty-level arrangements. Prism (Aurally Sound), SpectraLayers, Chordify, UVR, Sononym and Sibelius's Explode were not researched.

## Licensing items still open

The repository has no LICENSE file. The full dependency tree (about 452 crates plus the npm lockfile) is unaudited. Celemony's terms for showing Melodyne output publicly are unread. Item-level provenance for music21, OpenScore, PDMX and KernScores encodings is unchecked. GiantMIDI's disclaimer, POP909's licence text, and URMP's and Bach10's terms are unread. No authoritative source was read on whether internal evaluation or model training counts as non-commercial use under CC NC licences. ARA and CLAP trademark rules were not found. No lawyer has been consulted. See `13-ip-and-licensing.md`.

## What this research cannot tell

It cannot tell **how many** musicians convert audio to polyphonic MIDI, how often they do it, or how long their cleanup takes: no usage, download or sales data, and no timed workflow. It cannot tell **whether users would recognise guided part reconstruction as different from ordinary MIDI editing**, or whether they would change workflow for it. It cannot tell **what they would pay**, or whether a free tier would convert. It cannot tell **how the product performs on real Melodyne exports**, which its own manual test plan names as the intended input and which neither V3 nor V4 used. And it cannot tell **what incumbents plan**. RipX adding symbolic tools, Melodyne adding MIDI import, Klangio accepting MIDI, and MuseScore 5.0's import controls are all speculation. Forum counts are counts of what was visible on the pages read, not market statistics.

## Conclusion

The gaps cluster at the step that decides the question: real users with real files and a real price. Desk research cannot close them, and more of it would mostly add more complaint threads, which are already the strongest part of the record. The useful next evidence is behavioural. That means a timed session on someone's own transcription, a "how is this different?" interview, and a deposit or a refusal.
