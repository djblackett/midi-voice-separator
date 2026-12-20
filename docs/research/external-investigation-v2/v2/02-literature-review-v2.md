# V2 · Literature review: transcription errors, evaluation and functional parts

Version 2 · 2026-12-19. Extends the [V1 review](../../external-investigation-v1/03-literature-review.md), which covers symbolic voice separation,
perception and computational theory; that material is not repeated. Marks as in V1: **[read]**, **[abstract]**,
**[listed]**. Full entries are in [03-annotated-bibliography-v2.md](03-annotated-bibliography-v2.md).

Each subsection ends with what is **published evidence**, what is **inferred for this project**, and what is **untested**.

## 1. What audio-to-MIDI transcription gets wrong

- **Basic Pitch** (Bittner et al., ICASSP 2022) **[read: repository page]** is a lightweight, instrument-agnostic
  note transcriber (Apache-2.0). Its README states that it "works best on one instrument at a time", resamples to
  22,050 Hz, down-mixes to mono, and that the current version's output differs from the paper.
- **Onsets and Frames** (Hawthorne et al., ISMIR 2018), **high-resolution piano transcription with pedals**
  (Kong et al., IEEE/ACM TASLP 2021) and **MT3** (Gardner et al., ICLR 2022) **[listed]** are the main open
  piano and multi-instrument transcribers. MT3 is trained on Slakh, URMP, MusicNet and others.
- **Melodyne.** The only quantitative evaluation found is in FiloBass (Riley & Dixon, ISMIR 2023) **[read]**: on
  separated jazz bass stems, *uncorrected* Melodyne ("Melodic" mode) reached onset-only F 78.95 ± 15.02 at 50 ms,
  against 62.73 for Basic Pitch and 72.89 for CREPE Notes; the authors still found "a significant amount of work is
  required to correct the remaining errors". No published evaluation of Melodyne's **polyphonic** mode was found.
- **Error categories.** Note-level transcription evaluation distinguishes missed and extra notes and reports
  onset-only and onset+offset scores separately (mir_eval, Raffel et al., ISMIR 2014 **[listed]**). That offsets are
  much less reliable than onsets is widely stated but **not verified against a source in this review**; Experiment C
  measures it for one system (duration log2-ratio sd ≈ 0.35–0.38 against onset sd ≈ 6 ms). A perceptual study of which errors listeners notice exists (Daniel, Emiya & David
  2008, "Perceptually-based evaluation of the errors usually made when automatically transcribing music" **[listed]**).

**Published:** Melodyne beats Basic Pitch on monophonic bass stems by ~16 points of onset F. **Inferred:** for
polyphonic material, offsets and overlaps — not missing notes — are likely the decisive errors for voice
separation, because separators depend on note *boundaries*. Experiment C supports this for Basic Pitch on synthetic
audio. **Untested:** whether Melodyne's polyphonic output has the same error profile.

## 2. Evaluating transcription and separation together

- **MV2H** (McLeod & Steedman, ISMIR 2018) **[read]** scores five aspects — multi-pitch, voice separation, metre,
  note value, harmony — and averages them. Its voice-separation score is a consecutive-link F-measure computed only on
  notes that were matched in the multi-pitch step (same pitch, onset within 50 ms); unmatched notes are removed from
  both sides "to avoid penalizing errors twice". Offsets are not evaluated. Code: `apmcleod/MV2H`; a 2019 extension
  handles non-aligned score transcriptions (arXiv:1906.00566 **[listed]**).
- **This is exactly the decomposition the V2 brief asks for.** It is also what Experiment C's ladder does, with two
  refinements: split fragments are mapped back to their source note instead of being discarded, and merged notes are
  identified explicitly (see [07-evaluation-methodology-v2.md](07-evaluation-methodology-v2.md)).

**Published:** MV2H's matching-then-link-F1 design. **Inferred:** MV2H's voice score alone hides boundary errors
because it ignores offsets; the project should report offset-driven overlap statistics beside it.

## 3. Voices in piano and polyphonic instrumental music

- **Cluster and Separate** (Foscarin et al., ISMIR 2024) **[read, V1]** assigns notes to voices *that may contain
  chords*, via chord clustering then linear assignment, with a homophonic voice F1. This is the "assign notes directly
  to potentially polyphonic parts" architecture.
- **Gray & Bunescu 2020** **[read, V1]** let one note belong to two voices (convergence/divergence) and make
  chord-level joint decisions; their popular-piano dataset (20 songs) is the closest to transcribed pop textures.
- **Nakamura, Yoshii & Sagayama 2017** **[listed, V1]** treat polyphonic *performance* MIDI as a merged output of
  per-voice HMMs: the only reviewed model that infers voices and rhythm jointly from performed timing.
- **McLeod & Steedman 2016** **[read, V1]** is the only reviewed voice separator evaluated on live performance MIDI
  (19 pieces): F dropped from 0.97 to 0.91 on WTC when going from score MIDI to live MIDI, and the model explicitly
  tolerates overlap up to half the first note's duration. Experiment B's `PathCover/soft` uses that rule.

## 4. Melody, bass and functional roles

- **Melody track selection** in multitrack MIDI: Rizo et al. 2006 (ISMIR) **[listed]** classify whole tracks as melody
  from statistical track descriptors.
- **Melody line identification inside polyphony**: Madsen & Widmer 2007 (IJCAI) **[listed]**; Friberg & Ahlbäck 2009
  (JNMR) **[listed]** use perceptual cues; Simonetta et al. 2019 (ISMIR) **[listed]** use a CNN on piano-roll input. The
  classic baseline is the "skyline" (highest sounding note; Uitdenbogerd & Zobel 1998 **[listed]**).
- **Symbolic texture**: Couturier, Bigo & Levé 2022 (ISMIR) **[read]** annotate 1,164 bars of Mozart sonatas with a
  syntax of *layers* (melodic M, harmonic H, static S), each with a *density* (number of voices) and internal
  organization (homorhythm, parallel motion, octaves, sustained, repeated, oscillation, scales). One expert annotated;
  22% of labels changed after review; no agreement statistic. This is the clearest existing formalization of
  "functional parts that may be polyphonic".
- **Arrangement roles**: POP909 **[read, V1]** labels MELODY, BRIDGE (secondary melody) and PIANO (accompaniment) tracks
  for 909 songs — the only large role-labelled MIDI set found, and its tracks are an arranger's roles, not voices.
- **Hierarchical grouping**: GTTM (Lerdahl & Jackendoff 1983) and the streaming literature (V1 §3.2) remain the
  theoretical basis; no reviewed computational system recovers a full grouping hierarchy from transcribed MIDI.

**Published:** melody identification and texture labelling work at the track or bar level; voice separation works
at the note level; they have not been combined in a published system for transcribed input. **Inferred:** a
two-stage architecture (monophonic streams → grouped functional parts) can reuse both literatures directly; a direct
note→part assigner needs training data that does not exist at scale outside piano engraving (J-Pop, DCML).

## 5. Timing: performance time, musical time and intent

- MAESTRO's Disklavier MIDI and ASAP's score–performance pairs **[read: dataset pages]** show that performance MIDI
  differs from score MIDI by expressive timing, pedalled sustain and chord asynchrony. (n)ASAP (Peter et al., TISMIR
  2023 **[listed]**) adds automatic note-level score-to-performance alignments, which give note-level correspondence for
  real performances.
- The repository's M2 timeline already separates raw ticks (source of truth) from rational quarter positions. Nothing
  reviewed contradicts keeping that separation; the open question is where *tolerance* lives (Experiment B2).

## 6. What is still missing from the literature

- A published error model for **Melodyne polyphonic** output.
- Any voice-separation evaluation on **transcribed** (audio-derived) MIDI with ground-truth voices. Experiment C is a
  small first instance.
- An evaluation protocol for **multiple legitimate partitions** at scale. MV2H and link F1 assume one reference.
