# V2 · Executive summary

**Version 2 · 2026-12-19.** Objective changed: recover coherent voices and functional parts from general polyphonic
MIDI, especially MIDI transcribed from audio (Melodyne); chiptune is secondary; a reliable tempo map is assumed.
Repository basis unchanged since V1: `EXAMPLE_USER/midi-voice-separator`, `feat/m4-5-analysis-lab` @ `5848df6` (no new
commits at 18:20 UTC). V1 documents and experiments are preserved unchanged in the parent folder.

Labels: **[measured]** in this programme · **[published]** · **[inferred]** · **[untested]**.

## Principal findings

1. **Every existing separator fails abruptly on imperfect note boundaries [measured].** A 25 ms release bleed takes
   Greedy, Global and Contig from 77–88 to 15–17 link F1 on 160 real pieces; 2 ms of onset jitter takes Global from 86
   to 46. There is no graceful region: the hard rule "a voice's next note starts at or after its last note ends"
   turns every legato overlap into a forced voice change. (Experiments B, B2)
2. **A real transcriber produces exactly that error, even with accurate onsets [measured].** Rendering 22 known-source
   excerpts to audio and transcribing them with Basic Pitch gave 98% of notes detected and median onset error ~4 ms,
   yet 33–48% of legato pairs overlapped. Missed notes cost ≤ 1 point; timing cost 40–50 points; octave, split and
   ghost notes a further 3–8. (Experiment C)
3. **Note-count errors are not the problem [measured].** Missing, spurious, octave, split and merged notes degrade
   separation gracefully and roughly linearly. Contig is entirely unaffected by up to 20% ghost notes; Global loses 13
   points.
4. **Tolerance fixes most of it [measured].** A soft overlap rule (overlap up to half the earlier note) keeps an exact
   path cover at 85 link F1 under release bleed; snapping onsets and offsets to the user's tempo grid keeps Global within
   3–4 points of clean up to 20 ms jitter; a simple tail-trim preprocessing restores the repository modes to 71–84 under
   moderate single errors. Grid + trim together take Contig from 29 to 72 at the mild combined level, but nothing
   fixes large duration error (≤ 52). None of these is yet inside the Rust solvers [untested].
5. **Melodyne is likely better than Basic Pitch on onsets, but its release behaviour is unknown [published / untested].**
   The only quantitative Melodyne evaluation found (FiloBass, ISMIR 2023) is on monophonic bass: onset F 78.95 vs 62.73
   for Basic Pitch. No polyphonic Melodyne evaluation was found.
6. **Functional parts should be built from tolerant streams [inferred].** Grouping monophonic streams into layers
   (melody, harmonic, static, bass) reuses the repository's M2–M4 engines and needs no training corpus; direct
   note→part assignment (as in CPJKU's 2024 piano engraving work) needs labelled data that exists only for piano.

## Highest-value recommendations

| # | Recommendation | Type |
| --- | --- | --- |
| T1 | Add a tolerant *observation view* (grid-snapped onsets, end intervals, soft compatibility) consumed by separators and M2–M4, before further structure work | new milestone, precedes M5 |
| T2 | Replace the boolean non-overlap test inside Global, Contig and the M2 successor graph with a soft cost | extends M7 |
| T3 | Add the perturbation suite and render-and-retranscribe ladder to the evaluation harness; add Bach10 | extends M1 |
| T4 | Transcribe 5–10 of the round-trip files with Melodyne to measure its error profile | needs the project owner's Melodyne output |
| T5 | Functional parts as grouped streams, tested on rendered-and-retranscribed POP909 | new, after T1 |

Details, falsification criteria and Rust integration points: [09](09-recommendations-and-roadmap-amendments.md).
Raw results and degradation curves: `results/`. Reproduction: [REPRODUCE.md](REPRODUCE.md).

## What is not established

Real recorded audio, Melodyne output, piano and pop textures, and human judgements of functional parts are all
untested. Experiment C used synthetic audio with perfect tempo, an optimistic case for the transcriber.
