# V2 · Dataset assessment for audio-derived MIDI

Version 2 · 2026-12-19. Extends [V1 §6](../../external-investigation-v1/06-datasets-and-evaluation.md). Licence statements are as read on the
cited page that day; confirm before redistributing anything. "Voices?" asks whether the data identifies which
monophonic line or part each note belongs to — the ground truth a voice separator needs.

## 1. Candidate sources

| Dataset | Audio | MIDI / notes | Voices? | Size | Licence (as read) | Compute | Fit for V2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Bach10** | real ensemble, each part recorded separately (violin, clarinet, sax, bassoon) | MIDI score + per-part note ground truth, human beat alignment | **yes, per instrument** | 10 chorales | free after a registration form; no licence named | tiny | **Best real-audio pilot.** Mix → transcribe → separate, with part truth. Can't redistribute; manifest + download script only. |
| **MusicNet** | 330 real recordings | DTW-aligned score notes with **instrument** labels, ~4% label error | instrument = part for chamber works; not voices inside piano | 330 recordings | CC BY 4.0 | moderate (≈ 34 h audio, to be confirmed) | Chamber works give instrument-part truth on real audio. Label noise must be modelled. |
| **ASAP + (n)ASAP** | 519 performances have audio via MAESTRO | performance MIDI + MusicXML scores; (n)ASAP note-level alignments | score XML voice tags (untested for separation, per authors) | 236 scores, 1,067 performances | CC BY-NC-SA 4.0 | small to moderate | **Real expressive timing with note correspondence.** Route: score voices → aligned performance notes → transcription of MAESTRO audio. |
| **MAESTRO v3** | 198.7 h piano | Disklavier MIDI, ~3 ms aligned, pedals | no | 1,276 performances | CC BY-NC-SA 4.0 | large | Transcriber benchmark and timing statistics; voices only through ASAP. |
| **MAPS** | synthesized + real piano | aligned MIDI | no | ~65 h (to be confirmed) | research licence (to be confirmed) | moderate | Classic piano transcription benchmark; no voices. |
| **POP909** | none (MIDI only) | MELODY / BRIDGE / PIANO tracks, beat, chord, key | **roles**, not voices | 909 songs | MIT (repository) | small | Render → transcribe → recover roles: a direct test of functional-part recovery on pop textures. |
| **Lakh MIDI / Slakh2100** | Slakh: rendered multitrack audio | multitrack MIDI | instrument tracks | Slakh 2,100 songs (to verify) | to verify | large | Rendered multi-instrument audio with track truth; tracks are often polyphonic. |
| **music21 public-domain set (V1)** | none | notated parts | **yes** | 498 pieces | compositions public domain | small | Already used. Source of known-source MIDI for render-and-retranscribe. |
| **MCMA, KernScores, CPJKU sets (V1)** | none | notated voices | yes | 474–1,136 pieces | varies | small | Same use as above, larger. |
| **FiloBass** | jazz bass stems | Melodyne-assisted, manually corrected bass notes | single bass line | 48 tracks | to verify | small | The only dataset found that documents Melodyne's raw error rate (onset F 78.95). Useful for calibrating a Melodyne-like error model on bass only. |

## 2. Three reproducible ways to build audio-derived evaluation data

1. **Render-and-retranscribe (done in Experiment C).** Known-source notes → our own additive synthesis (no SoundFont
   licence) → Basic Pitch → align to source → separate. Fully reproducible from public-domain scores. Weakness:
   synthetic timbres and perfect timing make it an *optimistic* transcription scenario, and Basic Pitch's error
   profile is not Melodyne's.
2. **Real multitrack performances with part truth.** Bach10 (10 chorales, separate instruments) and MusicNet chamber
   works (instrument labels). Transcribe the mix; part truth comes from the stems or labels.
3. **Real expressive timing with score voices.** ASAP performance MIDI aligned to MusicXML scores via (n)ASAP; take
   voices from the score XML. This tests timing tolerance *without* audio, and with MAESTRO audio adds transcription.

Recommended order: (1) for development (now), (2) Bach10 as the first real-audio check, (3) ASAP for timing, then a
**small Melodyne-produced set** made by the project itself (the project owner owns Melodyne output on material he may use) as the
only way to measure the actual target system. Nothing from Melodyne should be redistributed without checking terms.

## 3. Manifests in this package

- `manifests/expA_pieces.tsv` — the 669 V1 scores with corpus, inclusion/exclusion reason and split.
- `manifests/expB_pieces.tsv` — the 160 test pieces used for the degradation curves.
- `manifests/expC_excerpts.tsv` — the 22 round-trip excerpts (first 48 quarters of each).
- `manifests/external_datasets.tsv` — the table above in machine-readable form, with access URLs.
