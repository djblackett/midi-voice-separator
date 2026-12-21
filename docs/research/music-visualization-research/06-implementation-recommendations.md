# 06 · Prioritised implementation recommendations

Sixteen items (V01–V16) in four tiers, plus a do-not-build list. Each says what to build, why, how strong the evidence is, rough effort (S = days, M = one to two weeks, L = more), what it depends on in the interaction package's roadmap (R-numbers in `../music-interaction-research/10-implementation-roadmap.md`), and how to tell whether it worked. Nothing here was implemented; the app's repository was not read again this session (the 20 December audit at `feat/selection-audition` @ `48f1736` is the reference).

**Strength labels** as in the interaction package: **Strong evidence**, **Moderate**, **Needs user testing**, **Our judgement**.

## Tier 1. Cheap facts and listening that work on MIDI alone

### V01 · Register-split audition
- **Build:** a draggable split line on the roll (default C3) with held keys: below only, above only, all with the low band 12 dB down. It is a pitch fence (R27) plus hold-to-hear (R23) bound to one line.
- **Why:** in the case study it is the fastest way to answer "is it the bass, the accompaniment or the melody?", and it makes every visual fact checkable by ear. Melodyne's Editing Mix Fader is the closest shipped control [DOC].
- **Strength:** Our judgement (built from Moderate parts). **Effort:** S once R23 exists. **Depends on:** R17, R23.
- **Worked if:** in the usability protocol's muddy-bass task (interaction package 11), musicians name the faulty register before opening any visual.

### V02 · Low-band simultaneity line and held-over marks
- **Build:** a step line of notes sounding below the split (overview lane and lens footer); in the lens, a thin bracket under the held-over portion of each low note, and a box on same-pitch duplicates.
- **Why:** over-holding is the most common mud cause in the example and a known transcription failure (offsets are hard; [Benetos et al. 2019](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf) [F]); V4 found release overlaps matter 4–10 times more to automatic separation than every other error category [research].
- **Strength:** Moderate. **Effort:** S. **Depends on:** nothing new (facts are computable from the current note list).
- **Worked if:** musicians find over-held bass notes in the muddy-bass task without hovering notes.

### V03 · Diagnosis lanes in the overview
- **Build:** up to six thin lanes aligned to bars: low-register density, close low spacing, held-over or duplicate, rare clashing pitch class, audio disagreement (when audio exists), reviewed. Region-level marks only; click focuses a region.
- **Why:** separates causes that a single score would merge; answers "where?" before "what?" (`04`, step 2). Extends R29 (overview strip marks) with specific facts.
- **Strength:** Needs user testing. **Effort:** M. **Depends on:** R29; V02, V04, V07.
- **Risk:** empty lanes read as "checked". Ship the reviewed lane with it.

### V04 · The mud lens with critical-band spacing brackets
- **Build:** a held or toggled lens over the focused region: register shading below C4, brackets between simultaneous notes below C4 whose fundamentals are less than one ERB apart (Glasberg & Moore's ERB = 24.7 × (4.37 f/1000 + 1) Hz), the held-over marks of V02, and a counts panel. A model roughness curve (Sethares' parameterisation of Plomp–Levelt over the first six harmonics) is optional; label it "model roughness".
- **Why:** the most direct picture of why low close voicings sound muddy, grounded in established psychoacoustics ([Plomp & Levelt 1965](https://www.mpi.nl/publications/item66382/tonal-consonance-and-critical-bandwidth) [E]). In the example the imported file had 14 bracketed pairs against 1 in the true score.
- **Strength:** Moderate for the criterion; Needs user testing for the display. **Effort:** S–M. **Depends on:** V01, R16.
- **Caution:** brackets appear for written close voicings too; never phrase them as errors.

### V05 · Partial-relation links and an "overtone candidates" selector
- **Build:** on selection or hover, arrows from a louder note to quieter notes that start with it (within 60 ms) at +12, +19, +24 or +28 semitones, labelled with interval and both velocities; a selector "notes that are octave, twelfth or double-octave of a louder simultaneous note", with the velocity ratio as an adjustable slider (default: at most half).
- **Why:** overtone notes are a classic error (spurious notes that "share harmonics with correctly estimated notes" [F]); Melodyne and AnthemScore show overtone or harmonic lines for the same purpose [DOC]. The selector feeds the existing filter and set-algebra model (R16, R27).
- **Strength:** Moderate. **Effort:** S. **Depends on:** R16.
- **Caution:** written doublings match the same rule (V4: 194 unisons in one song [research]; bar 8 in the example). It selects; it never removes.

### V06 · Chord-span inspector with leave-one-out and step audition
- **Build:** for a span (selection or playhead), list notes low to high with owner and facts; a 12-cell pitch-class clock in circle-of-fifths order; the asserted chord if any; Alt-click a note to hear the span without it; ↑/↓ to hear it a semitone up or down before committing.
- **Why:** answers "which note makes this chord sound wrong" by ear, with the pitch-class view showing the semitone clash. Chord naming of selected notes exists in Cubase [PR]; harmonic glyphs have small studies [E, N = 8].
- **Strength:** Needs user testing. **Effort:** M. **Depends on:** R26 (chord position with onset tolerance), R31 (asserted key regions), R38 (hear the alternative).

## Tier 2. Repetition, voices and before/after

### V07 · Rare clashing pitch-class fact
- **Build:** a fact computed per note: pitch class under 10% of its bar's sounding time **and** a semitone-class interval with a note sounding at its onset. Shown as an overview lane and an inspector line ("rare in bar, semitone from F5"), with a dotted line to the clashing note. No note recolouring.
- **Why:** catches semitone errors and also exposes overlap faults (in the example a correct B3 clashed only with an over-held C2). Ycart et al. found out-of-key counts did not improve agreement with listeners when ranking transcriptions [E], so it is a place to listen, not a ranking.
- **Strength:** Needs user testing. **Effort:** S.

### V08 · Aligned correspondence stack for pattern review
- **Build:** replace the pattern dock's result list (or sit beside it) with occurrences stacked on one aligned grid: seed numbered, dotted slots for missing counterparts, region notes for octave-shifted figures, a numbered difference list with "hear seed then occurrence", "make like seed", "keep as written".
- **Why:** juxtaposition with alignment does the comparison work for the musician (Gleicher [F]); V4: one confirmed occurrence doubled repair precision, yet differences were errors only 25–39% of the time [research].
- **Strength:** Moderate. **Effort:** M. **Depends on:** R09, R10, R32.

### V09 · Voice-leading connectors for assigned parts
- **Build:** thin connectors between successive notes of each owned part, a mark where a part overlaps itself by more than a set threshold (default 100 ms), and a lighter connector for leaps larger than a fifth. Off for unassigned notes.
- **Why:** pitch proximity and temporal continuity are among Huron's perceptual principles of voice leading [F]; connectors make a part's line, and its breaks, visible.
- **Strength:** Our judgement. **Effort:** S–M. **Depends on:** R14, R25.

### V10 · Change overlay and change list with a low-band comparison line
- **Build:** scoped superposition diff (dotted removed, ghost-and-hairline moved, outlined added, unchanged at low contrast), a change list with per-change revert, and the original-versus-current simultaneity line.
- **Why:** comparison by superposition works when items share a space (Gleicher [F]); WaveRoll shows the overlay form for multiple transcriptions [S].
- **Strength:** Moderate. **Effort:** M. **Depends on:** R11, R15, R24.

### V11 · Region bands with readings, never per-note percentages
- **Build:** for any open question (overtone or doubling, two voice assignments, octave), a dashed region band with "2 readings · hear A / B", and the words "can't tell from the audio" where the audio research says so.
- **Why:** MacEachren et al.: location and fuzziness read as uncertainty; hue and saturation do not [E]; the interaction package's evidence against percentages [E].
- **Strength:** Moderate. **Effort:** S once R20 exists. **Depends on:** R20.

## Tier 3. With the recording

### V12 · Spectrogram under the roll with own-pitch support and the partial comb
- **Build:** R36, plus a support strip: for each note, energy in a ±0.4-semitone band at its fundamental over its first beat, drawn as a short line under the spectrogram; outlines turn the recording colour below a threshold; the inspector names the explaining note when the energy is another note's partial ("energy present, but explained by A1").
- **Why:** local verification against the audio is the one approach that improved a weak transcription in the transcription research [research]; in the example the strip singled out five of eight octave-low notes and both semitone errors.
- **Strength:** Moderate. **Effort:** M–L (spectrogram tiles in the background; Liu & Heer: added latency reduces exploration [E]). **Depends on:** R36.

### V13 · Unexplained-energy marks inside a region
- **Build:** marks on lasting spectral energy that no note's first four harmonics explain, only inside the focused region and only on request.
- **Why:** it found the missing melody note in the example; most other marks were upper partials. Residuals are pointers (transcription research: the missing pitch topped the residual 58% of the time) [research].
- **Strength:** Needs user testing. **Effort:** S after V12.

## Tier 4. Later or optional

### V14 · Onset-deviation stems against the musician's tempo map
- Shows fragments and late onsets; noisy under rubato. Rhythm features mattered most to listeners in Ycart et al. [E]. **Effort:** S. **Strength:** Needs user testing.

### V15 · Bar-similarity lane in the overview
- Similarity colouring per bar (Heyen et al., N = 4 [E]) as one lane, linked to the correspondence stack. Never as note fill. **Effort:** S–M.

### V16 · Held pitch-class colour lens
- Bitwig-style pitch-class colours, only while a key is held (interaction package 09 §7). **Effort:** S. **Strength:** Our judgement.

## Do not build

| # | Item | Why |
|---|---|---|
| X1 | Keyscapes, Tonnetz trajectories, tension ribbons inside the editor | Abstract spaces; depend on automatic analysis of the material in doubt; answer the tonal-plan question, not the error question (Sapp, Herremans & Chew, Isaacson [F]) |
| X2 | Self-similarity matrix or scape plot panes | Half a screen for the form, which the musician usually knows; Müller & Jiang report parameter sensitivity and only qualitative evaluation [F] |
| X3 | A latched pitch-class colour mode | Takes hue from ownership; silent change of meaning (Sellen et al. on visual mode indicators [E]) |
| X4 | Per-note confidence as percentages, opacity or saturation | Over-reliance; opacity already means silent; saturation and hue read poorly as uncertainty [E] |
| X5 | Red recolouring of "rule-breaking" notes (parallel fifths, out of key) | Style checks, not transcription checks; written chromaticism and doublings trigger them |
| X6 | A single "muddiness" or "suspiciousness" score per region | Merges causes with different fixes; invites omission errors in unflagged regions (Parasuraman & Manzey [F]) |
| X7 | Always-on relation arrows or spacing brackets over the whole piece | Picket-fence clutter (F14) |
| X8 | Arc diagrams with height as importance | Isaacson's critique; use constant-height arcs in the overview only |
| X9 | 3D or animated "music visualizer" displays | No relation they show that the roll plus lanes cannot; not a reconstruction tool |

## Engineering notes

- **Where facts are computed.** All Tier 1–2 facts are cheap symbolic queries: sort notes by onset, keep an interval index (for example a sorted vector with a sweep line, or an interval tree in the Rust core), and compute per region. Pairs below C4 are few. Recompute only the edited region after each change, like the incremental analysis the symbolic-engine research recommends [research].
- **Rendering.** Draw lanes and lenses on their own canvas layers above the notes so that toggling a lens never redraws the notes. Budget: lens on or off within one frame; lanes for a 20,000-note file within 100 ms after an edit (the app's current playback start is already 880–913 ms at that size [doc, via the audit], so measure first).
- **Thresholds are settings, with visible values.** ERB criterion and register ceiling (C4), velocity ratio for relations (0.5), onset tolerance (60 ms), self-overlap (100 ms), rare pitch-class share (10%), support threshold (−20 dB relative). All were set on one synthetic example and must be re-tuned on real Melodyne and Basic Pitch output.
- **Testing.** `scripts/` shows the pattern: render a known score to audio, inject errors by family, check which facts point at which notes (`results/diagnostic_check.md`). The same harness, run on V4's error families and real transcriptions, gives per-fact precision before any lane ships. Then the usability protocol (interaction package 11) for whether musicians find faults faster.

## Suggested order

1. V01, V02 (Tier 1 listening and overlap; days).
2. V04, V05 (the lens and relations; days to a week).
3. V03 with the reviewed lane (once two or three facts exist).
4. V06 and V07 (harmony), V08 (when E2 is reworked per R09–R10).
5. V12, V13 (when the spectrogram work starts).
6. V09, V10, V11 as the ownership-claims and history foundations land.
