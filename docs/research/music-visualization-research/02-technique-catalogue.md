# 02 · Illustrated catalogue of visualization techniques

Thirty-nine techniques in ten groups. Each entry says what question it answers, whether it is **established** or **experimental**, what the evidence is, how well it fits interactive MIDI reconstruction, and when it helps or only adds clutter. Figures (`figures/F01`–`F15`) are rendered from one invented 8-bar example with hand-placed transcription errors (see `04-case-study-muddy-bass.md` and `scripts/`). They illustrate the encodings; they are not evidence that the encodings work.

## How to read an entry

**Status.**
- **Established**: shipped in music software, or studied in music visualization research. Where it is shipped, the product is named and the label says how it was verified.
- **Established elsewhere**: standard in information visualization or HCI, not yet seen in a MIDI editor.
- **Experimental**: this package's proposal. Untested with musicians.

**Evidence labels** (same scheme as the interaction package): [E] empirical study, [F] framework or review, [S] speculative or design proposal; [DOC] official documentation, [SRC] source code, [PR] practitioner report, [INF] inferred; [research] Dave's earlier research archives; (K) prior knowledge, not re-checked this session.

**Fit** for interactive MIDI reconstruction: **High** (helps locate, inspect, audition or correct a reconstruction problem directly), **Medium** (useful for orientation or a narrow task), **Low** (costs more attention or screen than it returns here).

**What is not repeated here.** The interaction package (`../music-interaction-research/`) already settled the state channels (hue = owner, outline = selection, dimming = silent, hatching = transient preview, hollow = proposal; 09 §3), the duration histogram (09 §4), the spectrogram pane in outline (09 §6), the pitch-class lens and phrase marks in outline (09 §7), the original-versus-corrected overlay in outline (09 §8) and semantic zoom levels (09 §9). Entries below cite those sections and add only what is new: the visual form, the computed fact behind it, its failure cases and its fit.

One adjustment to that channel table follows from this work: **diagnostic marks need a reserved "analysis" hue that is not in the owner palette.** The figures use amber for spacing and density marks; amber is also an owner colour in the app's current palette (`#fbbf24`) and in Okabe–Ito. Remove the analysis hue from the owner set (Our judgement).

---

## A. Harmony and chord membership

### T1. Chord-span brackets
*Which notes count as "one chord" here?*

- **Shows:** a thin bracket above the roll grouping notes whose onsets fall within a tolerance τ of an anchor, plus notes still sounding (the span). Audio-derived onsets are never simultaneous, so the bracket makes the rule visible.
- **Status:** Established. Cubase's Key Editor names the chord of the selected notes in its Chord Editing inspector ([Sound On Sound, 2018](https://www.soundonsound.com/techniques/cubase-piano-roll-chord-tools)) [PR]; Dorico 5.1 and Logic select chord positions [DOC, in the interaction package]. The app already clusters chords for double-click [code `smartSelect.ts:20-27`, via the 20 December audit].
- **Fit:** **High.** Every chord-level question (membership, wrong note, top or bottom voice) needs a definition of the span first.
- **Helps when** onsets are spread by a performance or a transcription; **clutters when** drawn for every chord in a dense texture. Draw brackets only inside the selection, the focused region, or at the playhead.
- **Figure:** concept C (`concepts/C_chord_span_inspector.png`).

### T2. Pitch-class content of a span (strip or clock)
*What pitch classes are actually sounding, regardless of octave?*

- **Shows:** 12 cells (a strip, or a "clock" in circle-of-fifths order) whose brightness is the duration-weighted share of each pitch class in a span or bar. Octave errors leave it unchanged; semitone errors add a lone neighbour cell.
- **Status:** Established elsewhere and in small music studies. Miller, Bonnici & El-Assady's "harmonic fingerprints" put a circle-of-fifths glyph above each bar of a score; in a within-subject study with 8 participants, non-experts preferred them for finding recurring harmony, while experts tended to rely on the notation and some found the colour coding unclear ([DocEng 2019](https://arxiv.org/pdf/1908.00003)) [E, N = 8, qualitative]. Ciuha, Klemenc & Solina mix concurrent tones into one colour on a circle-of-fifths wheel, with no formal study ([ACM MM 2010](https://core.ac.uk/download/19730312.pdf)) [S].
- **Fit:** **High in an inspector, Low as a full-time track.** For "which note makes this chord sound wrong", a 12-cell readout beside the span answers directly. As a permanent band above the roll (figure F05, top) it costs a lot of height for orientation that the asserted chord band already gives.
- **Clutters when** shown per bar for a long piece; experts in Miller et al. went back to the notes.
- **Figures:** F05 (strip per bar), concept C (clock for one span).

### T3. Asserted key and chord band, with out-of-assertion notches
*Where does a note fall outside what the musician said the harmony is?*

- **Shows:** a band on the ruler with musician-asserted key regions or chord symbols; unasserted regions stay blank. A notch on a note's top edge marks a pitch class outside the asserted set, without touching the fill.
- **Status:** Established. Scale shading exists in FL Studio ("Piano roll shading – Controls how scale information is visually displayed", [manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)) [DOC] and Ableton Live 12 (Fold to Scale, scale-aware tools, [Live 12 FAQ](https://help.ableton.com/hc/articles/11425083250972)) [DOC]. The notch form is the interaction package's (09 §7) [S].
- **Fit:** **High,** because it rests on the musician's assertion, which the symbolic-engine study found was the largest precision lever [research].
- **Caution:** outside the asserted chord is not wrong. The example's C#5 is a written chromatic neighbour (F05, callout 2). Ycart et al. found that, for ranking whole transcriptions, out-of-key false-positive counts did not improve agreement with listeners (see T4) [E].

### T4. Rare, clashing pitch-class marker
*Which note is both unusual in this bar and a semitone away from something sounding with it?*

- **Shows:** a small white corner flag on a note whose pitch class is rare in its bar (under 10% of the bar's sounding time) **and** forms a semitone-class interval (minor second, major seventh, minor ninth…) with a note sounding at its onset; a dotted line to the clashing note.
- **Status:** **Experimental.** MuseScore's "Check Harmony Rules" plugin recolours notes red and writes text above parallel fifths and octaves ([plugin page](https://musescore.org/en/project/check-harmony-rules)) [DOC]; that is a style check, not a transcription check, and red fill would overwrite ownership here.
- **Evidence for the idea:** semitone errors are among the common transcription mistakes ([Benetos et al. 2019](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf)) [F]. **Evidence against over-reliance:** in a 186-participant listening test (4,501 judgements), removing out-of-key and specific-pitch-error features slightly *raised* agreement with listeners, while rhythm features mattered most ([Ycart et al., TISMIR 2020](https://core.ac.uk/download/326029946.pdf)) [E]. Treat the marker as a place to listen, not a ranking.
- **In the example** it marked one of the two semitone errors (the other F#3 has no note a semitone away sounding at its onset) and also two correct notes: the chromatic neighbour, and a B3 that only clashes because a bass note above it was over-held (F05, callout 3). That second case is useful: the clash line points at the over-held note, which is the real fault.
- **Fit:** **Medium.** Good in an inspector and as a lane in the overview; noisy in chromatic music.

### T5. Pitch-class colouring of the notes themselves
*Which notes share a pitch class, across octaves?*

- **Shows:** note fill coloured by pitch class, often on the circle of fifths so consonant intervals look alike.
- **Status:** Established. Bitwig colours notes by pitch class on the circle of fifths [DOC, interaction package]; Hookpad colours notes and chords by scale degree ([user guide](https://hooktheory.com/support/hookpad)) [DOC]; Malinowski's Music Animation Machine coloured "by chromatic tones (blue = tonic)" ([CCARH handout](https://esf.ccarh.org/253-old/Handouts/1B.%20The%20Music%20Animation%20Machine.pdf)) [DOC, captions only].
- **Evidence:** Isaacson warns that colour maps of tonal distance mislead because "we do not generally conceive of colors as being a certain distance from each other" ([ISMIR 2005](https://archives.ismir.net/ismir2005/paper/000129.pdf)) [F]. Healey & Enns: viewers can rapidly tell apart only up to about seven isoluminant colours, and conjunction targets ("red and in the bass") are not found preattentively ([TVCG 2012](https://www.csc2.ncsu.edu/faculty/healey/download/tvcg.12a.pdf)) [F].
- **Fit:** **Low as a mode, Medium as a held lens.** It takes the hue channel away from ownership (F15). The interaction package's verdict stands: hold-to-view only (09 §7).

### T6. Global harmony maps: keyscapes, Tonnetz, spiral array, tension ribbons
*How is tonality organised across the whole piece?*

- **Shows:** keyscape: a triangle whose base is short windows and apex is the whole piece, coloured by key ([Sapp 2005](https://esf.ccarh.org/254-old/254_LiteraturePack1/Harmony/Sapp_VisualHierKeyAnal05.pdf)); Tonnetz trajectories (Bigo & Andreatta, HexaChord) (K); tension ribbons over the score from spiral-array distances ([Herremans & Chew, TENOR 2016](https://www.dorienherremans.com/sites/default/files/paper_tenor_dh_preprint_small.pdf)).
- **Status:** Established in research.
- **Evidence:** Sapp states the window-size trade-off (too small analyses chords, not keys) and dependence on the key-finding profile [F]. Herremans & Chew compared ribbon shapes with an existing questionnaire and matched about 58–60% of responses on two stimuli and 30–36% on two others, with no new listening study [E, indirect]. Isaacson doubts listeners perceive tonality at as many levels as a keyscape shows [F].
- **Fit:** **Low.** They answer "what is the tonal plan", not "which note is wrong". Every one depends on an automatic key or chord analysis of exactly the material that is in doubt, so an error moves the picture without saying why. Do not build them into the editor.

---

## B. Melodic continuity and voice leading

### T7. Voice-leading connectors for assigned parts
*Does this part move like a line?*

- **Shows:** thin lines joining successive notes of each assigned part; a red bar where a part overlaps itself by more than 100 ms; a white connector for a leap larger than a fifth (F07).
- **Status:** Established in spirit (notation makes voices visible through stems and beams; Tony draws a continuous pitch track under its notes, [Sonic Visualiser/Tony](https://sonicvisualiser.org/tony) [DOC]); the connector, overlap and leap marks are **experimental**.
- **Evidence:** pitch proximity and temporal continuity are two of Huron's six perceptual principles behind voice-leading rules ([Music Perception 2001](https://www.scilit.net/publications/94cabd5623d929e69eb16f5bd5ad72a0); principle list confirmed in a [Sage encyclopedia entry](https://sk.sagepub.com/ency/edvol/embed/music-in-the-social-and-behavioral-sciences/chpt/voice-leading-rules)) [F]. No study of connector displays in a MIDI editor was found.
- **Fit:** **High once parts exist; nothing before.** Connectors need ownership. On unassigned notes they would be guesses drawn as lines, which is worse than nothing.
- **Threshold matters:** the first rendering used 25 ms and marked almost every note, because performed and transcribed timing overlaps slightly everywhere. At 100 ms only real over-holds remained. Make the threshold a visible setting.
- **Related:** part profiles with violation marks (interaction package 07 §7) [research V3: 86% from one example bar].

### T8. Crossing and register-overlap marks between parts
*Where do two parts cross or share a register?*

- **Shows:** a small X where connectors of two parts cross; a shaded band where two parts' ranges overlap over time.
- **Status:** Experimental.
- **Fit:** **Medium.** Useful for workflow 8 (overlapping voices in one register, interaction package 08). Crossing is often written; the mark states the fact only.

---

## C. Density, register and overlap

### T9. Register-band density heatmap
*Where is the low register crowded?*

- **Shows:** rows for octave bands (below C2, C2–B2, C3–B3, C4–B4, C5 up), columns for time, brightness for the number of notes sounding (F02).
- **Status:** Established elsewhere (heatmaps); the interaction package proposed a density lane in the overview and density bands at far zoom (07 §8, 09 §9).
- **Fit:** **High as an overview lane.** It answers "where" at a glance and needs no calibration.
- **Limit:** it counts notes, not mud. A two-note close third at C2 is muddier than a four-note open chord at C4. Pair it with T11.

### T10. Simultaneity count line for a band
*How many low notes sound at once, and where does that change?*

- **Shows:** a step line of notes sounding below a split point (F04, top), with the corrected version dashed for comparison.
- **Status:** Established elsewhere (polyphony curves are a standard MIR descriptor (K)); simple.
- **Fit:** **High.** In the example, the imported texture holds two to three notes below C3 for long stretches where the corrected one holds one.

### T11. Critical-band spacing brackets and a low-register roughness curve
*Which simultaneous low notes are too close to be heard as separate pitches?*

- **Shows:** amber vertical brackets joining simultaneous notes below C4 whose fundamentals lie less than one equivalent rectangular bandwidth (ERB) apart; above the roll, a curve of a sensory-roughness model of the notes below C4 (F03).
- **Status:** **Experimental** as a display. The psychoacoustics is established: intervals are heard as consonant when their frequency difference exceeds the critical bandwidth, and Plomp & Levelt found that in a Bach trio sonata and a Dvořák quartet the density of simultaneous partials varied with frequency the way critical bandwidth does ([JASA 1965, abstract](https://www.mpi.nl/publications/item66382/tonal-consonance-and-critical-bandwidth)) [E]. The ERB formula is Glasberg & Moore (1990) (K); the roughness curve uses Sethares' (1993) parameterisation of the Plomp–Levelt curve (K). The "wider spacing in the bass" rule of part-writing follows from this (Huron 2001, spacing discussion (K)).
- **Why it is the most direct picture of mud:** with one ERB as the criterion, C2–E2 (17 Hz apart, ERB about 32 Hz) is flagged, C3–E3 is flagged, and C4–E4 is not. That matches the orchestration rule of thumb without hard-coding a table.
- **In the example,** 14 bracketed pairs in the imported file against 1 in the true score; bar 6, where the accompaniment was transcribed an octave too low, has the densest cluster (F03, callout 1).
- **Fit:** **High,** with two cautions. It cannot tell a transcription error from a written close voicing (both make the same brackets). And roughness depends on timbre and loudness, which MIDI does not carry; the curve is a model, so label it "model roughness", never "mud".

### T12. Held-over and duplicate marks
*Which low notes keep sounding after the next one starts, and which pitch sounds twice?*

- **Shows:** the portion of a low note that overlaps a later low note (hatched in F04; see the channel note below), and a red box where one pitch sounds twice at once.
- **Status:** overlap detection is established (DAWs offer legato and overlap fixes; Live, Studio Pro [INF, interaction package]); the in-place marks are **experimental.** V4 found release overlaps matter 4–10 times more to automatic separation than every other error category combined [research].
- **Fit:** **High.** Over-held bass notes were the most common placed error in the example and the commonest cause of extra low-band simultaneity.
- **Channel note:** the interaction package reserves hatching for transient previews (09 §3). In the product, draw the held-over portion as a thin bracket under the note, and keep hatching for previews. The figures use hatching only for legibility at print size.

---

## D. Rhythm and metre

### T13. Onset-deviation stems
*Which notes start off the grid, and by how much?*

- **Shows:** a stem per onset, length equal to the distance from the nearest sixteenth, red above 50 ms (F11).
- **Status:** Established in performance analysis (timing-deviation plots, e.g. the "performance worm" of Langner & Goebl (K)); **experimental** in a reconstruction editor.
- **Evidence:** rhythm descriptors were the most important group in Ycart et al.'s model of listener judgements of transcriptions [E].
- **Fit:** **Medium.** Useful for fragments and late onsets; noisy on rubato or swing. Measure against the musician's tempo map, never an assumed grid.

### T14. Beat-weighted grid and metric weights
*Where are the strong beats, and which notes contradict the metre?*

- **Shows:** grid lines whose weight follows the metric hierarchy (bar, half-bar, beat, sixteenth) (F11, bottom). A data-derived variant draws Inner Metric Analysis weights ([Volk 2008](https://ics-archive.science.uu.nl/research/techreps/repo/CS-2008/2008-006.pdf)) (K for details).
- **Status:** the hierarchy is established in every DAW grid; IMA weights are research.
- **Fit:** **Medium for the hierarchy (cheap, already common), Low for IMA** in this editor.

### T15. Rhythmic grouping brackets
*Which onsets form a figure?*

- **Shows:** brackets over runs of onsets with a regular inter-onset interval.
- **Status:** Experimental here.
- **Fit:** **Low–Medium.** Mostly helpful for workflow 5 (arpeggiated accompaniment), where a property filter (interaction package R27) already does the work.

---

## E. Repetition, motifs and phrase structure

### T16. Arc diagrams
*Where does this passage recur?*

- **Shows:** arcs joining repeated passages; arc height grows with distance ([Wattenberg, InfoVis 2002](https://cs.lnu.se/isovis/courses/spring07/dac751/papers/TR2002-11.pdf)). Wattenberg matched exact pitch sequences, used only the top note of chords, and called the diagrams static, noting that "an interactive version could be more powerful" [S/F].
- **Evidence:** Isaacson criticises the implication that height means importance [F].
- **Fit:** **Medium** as a navigation overlay in the overview strip (F09, top), linked to the match list. Use V3's calibrated matches, not exact repetition, and keep arcs at constant height.

### T17. Self-similarity matrices and scape plots
*What is the large-scale form?*

- **Shows:** a time × time similarity matrix ([Foote 1999](https://www.cs.princeton.edu/courses/archive/spr99/cs598b/foote.pdf)) or a scape plot of segment fitness ([Müller & Jiang, ISMIR 2012](https://www.audiolabs-erlangen.com/content/05_fau/professor/00_mueller/03_publications/2012_MuellerJiang_StructureVisualization_ISMIR.pdf)). Müller & Jiang report parameter sensitivity, hue ambiguity and "only a qualitative evaluation" [F].
- **Fit:** **Low.** They need half a screen and answer a question the musician usually knows (the form). Keep out of the editor.

### T18. Similarity colouring of bars
*Which bars look alike?*

- **Shows:** bars coloured by similarity to a selected bar, or by clustering ([Heyen, Ngo & Sedlmair, ISMIR 2023](https://arxiv.org/pdf/2308.06140)). Four guitarists in a think-aloud study found colouring helpful ("if it's only black-on-white, you're blind at some point"), but the metric sometimes made different segments look too alike [E, N = 4, qualitative].
- **Fit:** **Medium** as a lane in the overview, never as note fill (hue belongs to ownership).

### T19. Aligned correspondence stack
*How does this occurrence differ from the seed?*

- **Shows:** occurrences drawn one above another on a shared, aligned grid, seed notes numbered, missing counterparts drawn as dotted slots, differences listed beside them in words (F09, concept E).
- **Status:** Established elsewhere: Gleicher's comparison framework names juxtaposition, superposition and explicit encoding, and says juxtaposition "places much of the work of relating items on the viewer" while superposition "becomes cluttered with many objects" ([Gleicher 2018](https://par.nsf.gov/servlets/purl/10062070); Gleicher et al. 2011 (K)) [F]. Aligned juxtaposition, with alignment done by the matcher, removes most of that work.
- **Evidence specific to this app:** in V4, a difference between two strong matches was an error only 25–39% of the time, and one musician-confirmed occurrence doubled repair precision [research].
- **Fit:** **High** for E2 review and workflow 6. The stack lists differences; it does not call them errors.

### T20. Phrase-boundary marks
Covered in the interaction package (09 §7): musician-placed triangles on the ruler; suggestions drawn fainter until confirmed. Fit **Medium.**

---

## F. Suspicious notes and transcription errors

### T21. Partial-relation links
*Is this note possibly an overtone of a louder note below it?*

- **Shows:** a curved arrow from a louder note to a quieter note that starts with it at an octave, twelfth or two octaves above, labelled with the interval and both velocities (F06).
- **Status:** Established in audio tools: Melodyne shows the overtone series on hover in Note Assignment Mode [DOC, interaction package]; AnthemScore shows "harmonic lines above the cursor" to help check whether a note exists ([documentation](https://lunaverus.com/documentation)) [DOC]. **Experimental** on MIDI alone.
- **Evidence:** spurious notes that "share harmonics with correctly estimated notes" are a known failure of note tracking ([Benetos et al. 2019](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf)) [F]. V4: written unisons and octave doublings look like artefacts to both symbolic and audio checks (194 unisons in one song) [research].
- **In the example** the rule (same onset within 60 ms, upper velocity at most half the lower) linked all four placed overtone notes and one written octave doubling in bar 8 (F06, callout 2), which it cannot tell apart.
- **Fit:** **High on selection or hover, Medium as an always-on layer.** Always-on, a looser velocity rule linked every accompaniment chord tone that happened to start with the bass. Offer it as a selector too ("select overtone candidates of the selection"), as the interaction package proposed (07).

### T22. Hollow candidate notes
*What else could this have been?*

- **Shows:** alternative pitches as hollow outlines beside the active note; double-click swaps.
- **Status:** Established: Melodyne's Note Assignment Mode draws possible notes as "outlines (or 'hollow silhouettes')" that can be made active ([Celemony help](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)) [DOC].
- **Fit:** **High** once a proposal layer exists (interaction package R20); hollowness is already the proposal channel.

### T23. Passive anomaly markers in context
Covered by the interaction package (07, R33): small markers on the notes, with review coverage, before any queue. This catalogue adds the specific facts that can feed them: T4, T11, T12, T13, T21 and T28. Each marker names its fact ("rare pitch class, semitone from F5"), never "suspicious".

---

## G. Uncertainty and ambiguity

### T24. Region bands with readings
*Where is the interpretation open, and what are the options?*

- **Shows:** a dashed band over a region with "2 readings" and a control to hear A or B; for audio-undecidable cases, the words "can't tell from the audio" (F13, right).
- **Status:** Established elsewhere. In a 72-participant study, fuzziness, location and value were the most intuitive uncertainty symbols; hue and saturation were judged not intuitive ([MacEachren et al., TVCG 2012](https://geography.wisc.edu/cartography/projects/publications/MacEachrenEtAl_2012_TVCG.pdf)) [E]. Khulusi et al.'s survey of 129 music visualizations found that none communicated the influence of noise on a similarity analysis visually ([CGF 2020](https://imada.sdu.dk/~stjaenicke/data/papers/A_Survey_on_Visualizations_for_Musical_Data.pdf)) [F].
- **Fit:** **High.** The transcription research found the honest output for a quiet simultaneous octave is "can't tell" (AUC ≤ 0.72) [research].

### T25. Per-note confidence (percentages, opacity, saturation)
- **Fit:** **Low; avoid as the primary display** (F13, left). Reasons are in the interaction package (09 §5): over-reliance, poor calibration, and opacity already meaning "silent". MacEachren's result adds that saturation and hue are poor uncertainty symbols [E].

### T26. Review coverage lane
Covered in the interaction package (09 §5, 08 workflow 10). Shown here as the bottom lane of concept A: the absence of a mark must not read as "checked".

---

## H. Original against corrected

### T27. Superposition diff with change glyphs
*What did I change?*

- **Shows:** unchanged notes at low contrast; removed notes as dotted outlines with a strike line; moved notes as the new note plus a dotted ghost at the old position joined by a hairline; added notes outlined with "+" (F10, concept F).
- **Status:** Established elsewhere. WaveRoll overlays several MIDI transcriptions on one grid with match highlighting and synchronized audio, with no user evaluation reported ([arXiv 2025](https://arxiv.org/pdf/2511.09562)) [S]; Foscarin et al. compute a diff between score files ([DLfM 2019](https://www.doi.org/10.1145/3358664.3358671)) (K for how it is drawn). Gleicher's framework supports superposition when items are similar enough to share a space [F].
- **Fit:** **High,** scoped to a region or the change list. Over a whole piece it doubles the density of a dense roll (interaction package 09 §8).

### T28. Change list with hold-to-compare
Covered by the interaction package (R24, R38). Each change row is auditionable A/B; this catalogue adds the low-band simultaneity line original-versus-current under the roll (concept F, bottom), which shows the effect of a batch of bass fixes at a glance.

---

## I. Alignment with the original audio

### T29. Spectrogram under the roll with note outlines
*Do the notes match what was played?*

- **Shows:** a log-frequency spectrogram on the roll's time and pitch axes, notes drawn as outlines only (F08).
- **Status:** Established. AnthemScore draws notes as labelled rectangles over its spectrogram, and its note slider re-thresholds "using their AI calculated scores" inside a selection ([documentation](https://lunaverus.com/documentation)) [DOC]. Sonic Visualiser stacks layers "aligned in the time axis" ([Cannam et al. 2010](https://www.SonicVisualiser.org/sv2010.pdf)) [DOC]. Bitwig shows audio behind notes [DOC, interaction package].
- **Fit:** **High,** as the interaction package concluded (R36). This package's addition is T30.

### T30. Own-pitch support strip
*Is there energy at this note's own pitch in the recording?*

- **Shows:** for each note, the recording's energy in a narrow band at its fundamental over its first beat, as a short line in a strip under the spectrogram; outlines turn red below a threshold (F08, bottom).
- **Status:** **Experimental** as a display; the measurement is a simple form of the local verification that the transcription research found was the only approach that improved a weak transcription [research].
- **In the example** it singled out five of the eight octave-displaced accompaniment notes and both semitone errors. The other three had support: two A2s that sound while the bass A1 puts its second partial there, and one E2 that coincides with a real bass E2. Overtone notes always have support for the same reason. The strip is therefore a pointer, and the inspector must say "energy present, but explained by A1" where that is so.
- **Fit:** **High,** on demand.

### T31. Partial comb for the selected note
- **Shows:** the selected (or a related lower) note's partials 1–8 marked on the spectrogram (concept D).
- **Status:** Established (Melodyne overtone display [DOC]; AnthemScore harmonic lines [DOC]); proposed in the interaction package (09 §6). **Fit: High.**

### T32. Unexplained-energy marks
*Is something sounding that no note accounts for?*

- **Shows:** yellow marks on lasting spectral energy that no imported note's first four harmonics explain (F08).
- **Status:** Experimental; residual analysis is research [research, transcription refinement 06].
- **In the example** one mark sits on the missing melody note (callout 3); most of the others sit on higher partials (5th and up) of real notes. That matches the transcription research: residuals are pointers, not evidence (the missing pitch topped the residual 58% of the time).
- **Fit:** **Medium–Low.** Show only inside a region the musician is inspecting, never as a piece-wide layer.

### T33. Waveform pane
- **Fit:** **Low** for pitch questions (interaction package 09 §6). Useful for onsets and sections only.

### T34. Aligned recordings (reference performances)
- **Shows:** several recordings aligned to one reference; switching between panes lands at the matching point. Sonic Visualiser does this with the MATCH plugin ([alignment tutorial](https://www.SonicVisualiser.org/doc/tutorial/en/sv-alignment.pdf)) [DOC]; SyncPlayer links score and audio (Kurth, Müller et al., [ISMIR 2005](https://archives.ismir.net/ismir2005/paper/000025.pdf)) (K).
- **Fit:** **Low–Medium.** Only when a second recording of the same piece exists. Out of scope for the first version.

---

## J. Navigation and composition of views

### T35. Diagnosis lanes in the overview
*Where in the piece should I look, and for which kind of problem?*

- **Shows:** one row per computed fact (low density, close low spacing, held-over or duplicate, rare clashing pitch class, audio disagreement, reviewed), aligned to bars, region-level marks only (concept A).
- **Status:** **Experimental** combination of established parts: small multiples, overview plus detail ([Shneiderman's mantra] (K)), linked brushing [DOC, ParaView, interaction package].
- **Why lanes rather than one score:** the causes of mud are different and need different fixes (04). One "suspiciousness" score would merge them and invite the omission error in unflagged regions (interaction package 07).
- **Fit:** **High.** Clutter is contained because each lane is one thin row and nothing is drawn on the notes until the musician opens a region.

### T36. Lenses (held or toggled, scoped to a region)
- **Shows:** a temporary overlay inside a region (concept B, "mud lens").
- **Status:** Established elsewhere (magic lenses, Bier et al. 1993 (K); quasimodes, Sellen et al. 1992 [E, interaction package]).
- **Fit:** **High.** The lens is the answer to clutter (F14): the facts are drawn only where and while asked.

### T37. Semantic zoom
Covered in the interaction package (09 §9). F12 shows the three levels on the example: density bands far, owner-coloured notes in the middle, names and spacing brackets near.

### T38. Linked highlighting across views
Established (ParaView, Tableau [DOC, interaction package]). A note selected in the roll is highlighted in the spectrogram, the correspondence stack and the diff list. **Fit: High.**

### T39. Register-split audition (a listening "view")
*Is it the bass, the accompaniment or the melody?*

- **Shows:** a draggable split line on the roll (concept B); held keys play below only, above only, or all with the low band lowered by 12 dB.
- **Status:** Builds on established pieces (pitch fence, hold-to-hear, Melodyne's Editing Mix Fader [DOC]; interaction package R23, R27, R34). The split-line form is **experimental.**
- **Why it is here:** it is not a picture, but in the central case study it is the fastest discriminator, and it makes the visual facts checkable by ear. Fit **High.**
