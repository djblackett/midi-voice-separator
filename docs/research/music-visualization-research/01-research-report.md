# Seeing relationships, not more notes: visualizing structure, ambiguity and transcription errors for MIDI reconstruction

## Bottom line

A piano roll already shows every note. What it hides are **relationships between notes**: how close two low notes are *relative to their register*, how long one note keeps sounding under the next, whether a quiet note sits exactly on a louder note's overtone, whether the recording has energy where a note claims to be, and how one passage differs from another that should match it. Every cause of the "muddy bass, some chords sound wrong" problem lives in one of those relationships, so the representations that help are the ones that **compute a relationship as a plain fact and draw it on the roll's own axes, or in thin lanes aligned to them, only where and while the musician asks.**

Three further findings shape the recommendations:

1. **Mud is a family of causes with different visual signatures,** not one quantity. Over-held notes show as overlap; overtone notes as octave or twelfth relations to a louder simultaneous note; an accompaniment transcribed an octave low as density, close spacing, disagreement with the recording, and a difference from its earlier repeat; a written close voicing as close spacing alone. A single "muddiness" score would merge them and hide which fix applies.
2. **Keep the recording's evidence and the music's expectations visibly apart.** The recording can confirm or contradict a note (Dave's transcription research found this was the one approach that helped [research]); harmonic rules, rarity and repetition can only say where to listen. Displays that merge them invite the false acceptances that research measured.
3. **Two cases stay undecidable, and the display should say so.** A written octave doubling and an overtone note look identical in MIDI, and a quiet octave that starts with its fundamental cannot be decided from the audio (AUC ≤ 0.72 [research]). The honest display is "can't tell" with both readings audible.

Global abstract views (keyscapes, Tonnetz, self-similarity matrices) and recolouring notes by pitch class or confidence are well studied but poor fits here: they live in a different space from the notes, depend on automatic analysis of the material that is in doubt, or take the hue channel from ownership.

**Strength:** Moderate overall. The perceptual and comparison frameworks are well supported; the psychoacoustic basis for spacing is established; **no study of visualization in a MIDI reconstruction or voice-separation editor exists**, so every claim about musicians' use is a transfer from neighbouring fields or Our judgement. Khulusi et al.'s survey of 129 music visualizations found little evaluated use in practice ([CGF 2020](https://imada.sdu.dk/~stjaenicke/data/papers/A_Survey_on_Visualizations_for_Musical_Data.pdf)) [F].

**How to read the labels:** [E] empirical, [F] framework or review, [S] speculative or system without evaluation, [DOC] documentation, [PR] practitioner report, [INF] inferred, [research] Dave's own archives, (K) prior knowledge not re-checked. Techniques are marked **established** (shipped or studied), **established elsewhere** (standard outside music editing) or **experimental** (this package's proposal).

---

## The research topics, answered

| Topic | What makes it perceptible | Status | Fit |
|---|---|---|---|
| Harmonic structure and chord membership | Chord-span brackets with a stated onset tolerance; a 12-cell pitch-class clock for the span in an inspector; the musician's asserted chord or key as a band, with a notch on notes outside it (T1–T3) | Established (Cubase chord naming [PR]; scale shading in FL and Live [DOC]; small glyph study, N = 8 [E]) | High, in an inspector; Low as a permanent track |
| Melodic continuity and voice leading | Connectors between successive notes of each *assigned* part; marks for self-overlap over 100 ms and leaps over a fifth (T7) | Experimental marks on an established idea | High after ownership exists; never on unassigned notes |
| Overlapping notes and register density | Register-band density lane; simultaneity line below a split; held-over and duplicate marks; **critical-band spacing brackets** for simultaneous low notes less than one ERB apart (T9–T12) | Brackets experimental; the psychoacoustics established (Plomp & Levelt 1965 [E]) | **High: the most direct picture of mud** |
| Rhythmic patterns and metric relationships | Beat-weighted grid; onset-deviation stems against the musician's tempo map (T13–T14) | Grid established; stems experimental here | Medium |
| Repeated motifs and phrase structure | Constant-height arcs in the overview; an **aligned correspondence stack** with differences listed (T16, T19) | Established elsewhere (Gleicher's juxtaposition [F]) | High for pattern review |
| Suspicious or anomalous notes | Named facts as markers and lanes: rare pitch class that clashes by a semitone; overtone relation; held-over; off-grid (T4, T21, T23) | Experimental | Medium–High, as facts, never as "suspicious" |
| Potential transcription errors | The same facts, plus the recording: own-pitch support strip, partial comb, hollow candidate notes (T22, T29–T31) | Established in audio tools (Melodyne, AnthemScore [DOC]); support strip experimental | High |
| Octave errors and duplicates | Overtone-relation links (octave, twelfth, double octave, with velocity ratio) on selection; same-pitch duplicate boxes; region band "2 readings" where undecidable (T12, T21, T24) | Experimental on MIDI; established in audio tools | High on selection |
| Uncertain voice assignments | Region bands with readings to hear A or B; hollow proposals in the proposed owner's outline (T24; interaction package 09 §3) | Established elsewhere (MacEachren et al. [E]) | High |
| Original against corrected | Scoped superposition: unchanged at low contrast, removed dotted, moved with a ghost and hairline, added outlined; change list; low-band comparison line (T27–T28) | Established elsewhere (WaveRoll [S], Gleicher [F]) | High, scoped |
| Alignment with the original audio | Log-frequency spectrogram under the roll with notes as outlines, own-pitch support, partial comb, region-only unexplained-energy marks (T29–T32) | Established (AnthemScore, Sonic Visualiser [DOC]); support and residual marks experimental | High |

The full catalogue of 39 techniques, with figures, is `02-technique-catalogue.md`; the technique-by-problem matrix and verdicts are `03-suitability-assessment.md`.

---

## When a representation helps, and when it is clutter

**It helps when** it shows a relation the musician cannot compare by eye (four rows apart is consonant at C4 and rough at C2; the roll draws both alike), when the fact is cheap to state and can be checked by ear at once, when it puts an independent source beside the MIDI rather than merging them, when it is scoped to a question just asked, and when doubt is shown as readings that can be heard.

**It is clutter when** it takes a channel that already means something (hue is ownership; dimming is silence), when it is always on (F14), when its rule is too loose (a first partial-relation rule linked every chord tone that started with the bass; a 25 ms self-overlap threshold marked almost every note), when it lives in an abstract space that must be translated back to notes, or when it looks like a verdict (red notes).

The two strongest pieces of evidence for these rules come from outside music editing: only about seven isoluminant hues are rapidly distinguishable and conjunctions are not preattentive (Healey & Enns [F]), and location, fuzziness and value read as uncertainty while hue and saturation do not (MacEachren et al., N = 72 [E]). In music, a 213-participant study found position the most discriminable variable for pitch and duration and perceived complexity strongly tied to errors (r = −0.73), on short monophonic excerpts (Cheng et al. 2024 [E]). And a 186-participant listening study found that rhythm features, not out-of-key or specific-pitch-error counts, best explained how listeners rank transcriptions (Ycart et al. 2020 [E]): marks for "outside the key" point where to listen; they do not measure how bad a transcription sounds.

`03-suitability-assessment.md` §5 sets a visual budget: one hue for ownership, one reserved **analysis hue** outside the owner palette (the app's palette and Okabe–Ito both include amber today), one **recording colour** for disagreement with the audio, at most one lens on the roll, at most six overview lanes.

---

## The central case study in brief

`04-case-study-muddy-bass.md` works through an invented 8-bar piece with seven placed error families (overtone notes, over-held bass, a fragmented bass note, an accompaniment bar an octave low, two semitone errors, a missing melody note, timing jitter) and two written features that resemble errors (a chromatic neighbour and a bass octave doubling). The recording is synthesised from the true score.

1. **Where?** Diagnosis lanes in the overview separate the families before any judgement: bars 2–4 show overlap without disagreement with the recording (real notes held too long); bar 6 shows density, close spacing, disagreement with the recording and a difference from its repeat (notes in the wrong octave).
2. **Which register?** Register-split audition (hold to hear below, above, or all with the low band lowered) tells bass from accompaniment from melody faster than any picture.
3. **What kind of mud?** The mud lens draws critical-band brackets (14 pairs in the imported file, 1 in the true score), held-over portions and the low-band simultaneity line, scoped to the region.
4. **Is that note real?** Overtone links mark all four placed overtone notes, and the written doubling identically. The own-pitch support strip singles out five of eight octave-low notes and both semitone errors; the other three are masked by the bass's own partials. Overtone notes always have support, so the display says "can't tell".
5. **Was it like this before?** The correspondence stack shows bar 6's accompaniment an octave lower than in bar 2 and the missing melody note, as differences, not errors.
6. **Which note is wrong in this chord?** The chord-span inspector shows F and F# together and lets the musician hear the chord without either, or with the note moved a semitone.

Of 22 placed note errors, 2 were pointed at by no computed fact; 10 correct notes were pointed at by some fact, mostly neighbours of faulty notes and the two written features. That is an illustration on one invented example, not an evaluation.

---

## What to build first

From `06-implementation-recommendations.md` (V01–V16 and a do-not-build list X1–X9):

1. **V01 Register-split audition** (days, once hold-to-hear exists).
2. **V02 Low-band simultaneity line, held-over and duplicate marks** (days; MIDI only).
3. **V04 Mud lens with critical-band spacing brackets** and **V05 overtone-relation links and selector** (days to a week).
4. **V03 Diagnosis lanes** with a reviewed lane, once two or three facts exist.
5. **V06 Chord-span inspector** and **V07 rare clashing pitch-class fact**; **V08 aligned correspondence stack** when pattern review is reworked.
6. **V12 Own-pitch support and partial comb** with the planned spectrogram.

Do not build keyscapes, Tonnetz views, similarity matrices, a latched pitch-class colour mode, per-note confidence percentages, red "rule-breaking" notes, or a single muddiness score.

Six annotated interface concepts (`05-interface-concepts.md`, `concepts/`) show these together: A, a diagnosis overview; B, the mud lens; C, the chord-span inspector; D, the audio check for overtone candidates; E, the correspondence stack; F, before and after.

---

## Established against experimental

| Established (shipped or studied) | Established elsewhere | Experimental (this package) |
|---|---|---|
| Spectrogram with notes (AnthemScore, Sonic Visualiser); overtone display and hollow candidate notes (Melodyne); harmonic lines (AnthemScore); scale shading (FL, Live); pitch-class colouring (Bitwig, Hookpad); chord naming of a selection (Cubase); chord-position selection (Dorico, Logic); arc diagrams; keyscapes; tension ribbons; similarity matrices; harmonic glyphs; layered transcription comparison (WaveRoll, unevaluated) | Overview plus detail; linked brushing; small multiples; lenses and quasimodes; juxtaposition and superposition for comparison; region-level uncertainty symbols; density heatmaps; semantic zoom | Critical-band spacing brackets and the mud lens; register-split audition; held-over marks in place; overtone-relation links on MIDI alone; rare clashing pitch-class fact; own-pitch support strip; region-only unexplained-energy marks; diagnosis lanes; correspondence stack with per-difference audio; low-band comparison line for before and after; the reserved analysis and recording colours |

---

## What could not be verified

- **No study of visualization in a MIDI reconstruction or voice-separation editor was found.** All claims about musicians transfer from music visualization studies (mostly small and qualitative: N = 4, N = 8), information visualization, or Dave's own simulations.
- **Nothing was tested with musicians.** The concepts are mock-ups; the example is invented, its errors placed by hand, its recording an idealised additive synthesis without reverb or inharmonicity. Every threshold (ERB criterion, velocity ratio 0.5, 60 ms onset tolerance, 100 ms self-overlap, 10% rare pitch class, −20 dB support) was set on that one example.
- **No Melodyne output** was available, as in every earlier archive; which facts fire on real Melodyne transcriptions is unknown.
- **Sources:** of 46 external sources, 27 were read in full or in the parts cited, 6 only in part (abstract, captions, slides, a preview, an index page, or title and venue), and 13 were confirmed to exist or taken from prior knowledge (among them Glasberg & Moore's ERB formula, Sethares' roughness parameters, Foote's and Ellis & Dix's content, Rosenholtz's clutter model, Huron's spacing argument, Foscarin et al.'s diff display and Daniel et al.'s perceptual weights). De Prisco et al.'s harmony-visualization results and Tony's published accuracy and efficiency figures were not obtained. See `07-bibliography.md`.
- **Software behaviour** comes from documentation and one practitioner article; no third-party application was run. Logic's piano-roll chord display could not be confirmed either way from the page read.
- **The app's current views** were taken from the interaction package's audit of `feat/selection-audition` @ `48f1736` (20 December 2026); the repository was not re-read this session.

## How this relates to the interaction package

The interaction package (`../music-interaction-research/`) settled the editor's state channels, selection model, listening model, the duration histogram, the spectrogram pane in outline and the muddy-bass *workflow*. This package does not repeat those. It adds the **representations**: which relationships to compute, how to draw each one, where each fails, and how they combine for the central case. It proposes one change to the interaction package's channel table (reserve an analysis hue outside the owner palette) and one refinement (held-over portions as a thin bracket rather than hatching, so hatching keeps meaning "transient preview").
