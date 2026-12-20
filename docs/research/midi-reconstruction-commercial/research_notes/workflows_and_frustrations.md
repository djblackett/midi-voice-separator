# Audio-derived polyphonic MIDI: how musicians get from recordings to clean, editable parts, and documented frustration with cleanup (as of 20 Dec 2026)

These notes extend `deep_midi_to_notation.md` and `midi_daw_interop.md` (music-software-opportunities/research_notes). Those files cover performed/DAW MIDI to notation, MuseScore/Dorico import complaints, and generic "split one MIDI track into SATB voices" threads. This file covers only the **audio-transcribed MIDI** case (Melodyne, Basic Pitch, NeuralNote, DAW audio-to-MIDI, AI transcribers).

**Method and access notes (affect coverage):**
- Pages were read with a fetch tool that returns an extraction of the page. Quoted text is as the tool returned it from the page. Dates are the post/publication dates the pages show; "undated" means none was visible. "Stored copy" means the tool served a stored copy, with its retrieval date where given.
- **Blocked or not fetchable (not worked around; no caches, archives or mirrors used):**
  - Reddit: "Access to this website has been blocked" (tried r/WeAreTheMusicMakers search, 20 Dec 2026).
  - YouTube: search results page refused (robots disallowed). So **no YouTube titles, view counts or tutorial timings could be collected**. This is the largest gap against the brief.
  - Failed to load (client error): KVR "what are currently the best tools for a polyphonic pitch-to-midi transcription?" (https://www.kvraudio.com/forum/viewtopic.php?p=8918100); KVR p=8999940; KVR "noteGrabber Sample to MIDI" (p=8973968); Sweetwater "Melodyne editor tutorial: editing note detection within polyphonic material".
  - Apple Discussions thread 5194172 redirected to the support home page; not followed.
  - REAPER forum, Gearspace and VI-Control were not reached with relevant threads (searches returned no Gearspace/VI-Control thread URLs on this topic). The earlier notes record a bot check on the REAPER forum.
- No CAPTCHA was met. Nothing was signed up for, posted or contacted.
- Vendor content (Songscription, Klangio, Arranger For Hire, Eldoraudio, PureMIDI) is marked as such; it is evidence of how vendors frame the problem, not of user demand.
- Forum anecdotes are not market statistics. Thread and participant counts below are counts of what was visible on the page read.

---

## 1. Workflow maps per segment: tools at each step, where time is lost, how often

### Takeaway
Across segments the observed pipeline is the same: **(optional) stem separation → audio-to-MIDI → manual cleanup in a piano roll or notation app → (sometimes) part separation / arrangement → notation or DAW**, and it is routinely spread over two to five applications. Where time is lost is consistently the cleanup step (extra notes, timing, parts merged on one track). But the segments with the most frequent need (jazz transcribers, VGM/chiptune cover makers, professional arrangers) are also the ones most likely to say they **transcribe by ear instead**, and the segments with the clearest pain on audio-derived MIDI (hobbyist pianists, producers pulling a part from a mix) are increasingly served end-to-end by audio-input AI products (Klangio, Songscription, MuseScore's free Audio-to-Score beta). Frequency evidence is anecdotal everywhere; no source gives usage rates.

### Cited Findings

**Generic pipeline and tool chain (cross-segment)**
- A public GitHub study repo recommends a "ready-to-use pipeline is `demucs + basic pitch + omnizart drum + omnizart chord + all-in-one (+ sheet sage chords)`", merging the parts with `mido` scripts, midisox or Ableton; it notes "Doing it straight away via MT3 gives very bizarre results," a resolution mismatch ("Basic Pitch produces midi with resolution 480, whereas omnizart outputs in 220"), and "It's tough and not solved holistically yet." Screenshots dated 2023-09-05 (stored copy retrieved 30 Oct 2026). — [vpavlenko/study-music transcription.md](https://www.github.com/vpavlenko/study-music/blob/main/parts/transcription.md)
- Vendor-written cleanup checklist (Songscription CEO, 30 Jun 2026, updated 10 Nov 2026): quantize; fix octave errors ("check the bass first"); delete short stray notes; trim overlapping/overlong notes; split parts onto tracks and set tempo; export. Key line: "Converting audio to MIDI gives you a first draft of the notes, not a finished part." No timings given. — [Songscription blog](https://www.songscription.ai/blog/clean-up-midi-after-conversion)
- DAW-native step: Ableton Live 12's Convert Harmony "identifies the pitches in a polyphonic audio recording and places them into a clip on a new MIDI track" (one clip, all pitches together); it "will usually create chords"; notes that "fade in or 'swell' may not be detected." For Convert Drums, if other instruments are present "their notes will be detected as well." (manual, stored copy 19 Dec 2026) — [Ableton Live 12 manual](https://www.ableton.com/en/live-manual/12/converting-audio-to-midi/)
- DAW-native step: Fender/PreSonus Studio Pro note extraction (Sound On Sound, Apr 2026) works on monophonic and polyphonic audio, but on mixed tracks all parts land on one track, so separating piano, guitar and bass requires considerable editing; results can include ghost notes and trills where a note was sustained; the Merge function "will only join the notes of the same pitch"; "extracting long pieces of music will take several minutes." The author recommends stem separation first. — [Sound On Sound](https://www.soundonsound.com/techniques/studio-pro-note-extraction)
- Paid-tier gating at the conversion step: Cubase users note Melodyne Essential (bundled) "does NOT do MIDI conversion (paid upgrade)" (10 Jun 2026) — [Steinberg forum](https://forums.steinberg.net/t/getting-the-cleanest-audio-to-midi-conversion/1034555). Melodyne Essential "will show you the detected poly notes but you cannot do anything with them" (12 Jun 2022) — [yamahamusicians.com](https://yamahamusicians.com/forum/viewtopic.php?p=105897). Melodyne 5 Editor (polyphonic) lists at $399, $174 on sale to 30 Dec 2026 (from earlier notes) — [Plugin Boutique](https://www.pluginboutique.com/products/6461-).
- 2021–2022 Cubase thread: polyphonic audio-to-MIDI is "a very advanced feature which is covered by expensive 3rd party apps" and "the most popular software for this type of task seems to cost nearly as much or more than Cubase Pro itself"; one user later suggested using SpectraLayers as a piano-roll background "to draw notes by hand." (5 Sep 2021–16 Jul 2022, 4 participants) — [Steinberg forum 738568](https://forums.steinberg.net/t/extract-midi-from-polyphonic-audio/738568)

**Segment: composers recovering their own recorded performances / single-instrument recordings to score**
- Steps observed: record → VariAudio (Cubase) or Melodyne/NeuralNote → hand-edit → quantize → score editor. A Cubase 15 user converting single trumpet/violin/clarinet WAVs for score: "But in the end there's always a fair amount of hand-editing to get it clean enough for a score." and "YouTube videos always make it look easy." (10–12 Jun 2026, 5 participants) — [Steinberg forum 1034555](https://forums.steinberg.net/t/getting-the-cleanest-audio-to-midi-conversion/1034555)
- Counterpoint: monophonic conversion is widely described as easy. "I didn't realize how easy it is to convert from monophonic audio to midi using Melodyne." A violin-forum tutorial author reported "the conversion still picked up over 95% of the notes accurately" (user claim, not measured by me); another: "There's always some editing to do." (4 Feb 2020–22 May 2021, 12 participants) — [Cakewalk forum 11114](https://discuss.cakewalk.com/topic/11114-converting-audio-to-midi-in-cakewalk)
- Older review evidence on the same step: Melodyne-converted hexaphonic guitar had "a few notes of crosstalk" and sustained notes "tended to break up into two or three notes"; batch processing left MIDI "garbled" (Craig Anderton, SOS, Feb 2014). — [Sound On Sound](https://www.soundonsound.com/techniques/taking-notes)

**Segment: arrangers working from recordings (incl. professional transcription services)**
- A transcription/arranging service (Arranger For Hire, a vendor with an interest in human transcription) tested Melodyne, Logic Flex Pitch, NeuralNote and Klang.io on a Finale-rendered piano piece (12 Nov 2023): overtones transcribed as pitches in most tools; Melodyne "timings run over"; Flex Pitch "appears to be monophonic only"; Klang.io "looks the best 'out of the box'"; aural transcription "can take less time." — [Arranger For Hire 2023](https://arrangerforhire.com/we-compared-automatic-audio-to-midi-transcription-tools-to-aural-transcription-by-a-music-arranger/)
- Same vendor, 30 Dec 2025: rates human cleanup effort as Melodyne "Very High", RipX "High", Basic Pitch "Medium", LALAL.AI/UVR "Medium", NeuralNote "Low" (solo takes); describes "spectral ghosting," "hallucinations" and MT3 "Instrument Leakage" (a phrase switching instrument mid-line); could not get MT3 or YourMT3+ running and "did another 30 bars" by ear meanwhile; concludes "In many cases, aural transcription remains the faster, more efficient path." — [Arranger For Hire 2025](https://arrangerforhire.com/audio-to-midi-transcription-in-2025-how-good-is-it-really/)
- Educator-reviewer on Klangio Transcription Studio (MusicRadar, 7 Jul 2026): "Klang.io doesn't come close to the accuracy and reliability of a skilled human transcriber"; even accurate output may need "extensive editing and formatting" before giving it to an ensemble. — [MusicRadar](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review)

**Segment: pianists, piano cover arrangers, "learn by ear"**
- Hobbyist route (8 Aug 2024): Logic stem split → piano track to MIDI → notation; "the audio > MIDI conversion track needs a lot of tinkering to remove extraneous notes" ("Long way around"). Asker lacked the ear and found paid transcription not worth the cost. 5 answerers. — [Ask MetaFilter](https://ask.metafilter.com/381424/Is-there-good-software-for-transcribing-music-from-a-recording-yet)
- MuseScore user (9 Apr 2023, 7 participants) tried AnthemScore, AudioScore and one other: tools "really struggle if there is more than one instrument, and mostly lose timing/tempo"; with AnthemScore they "would have had to redo the entire song manually"; on a four-part piano fugue test the notation was "unusable, Completely"; the poster concluded "it is back to listening only." — [MuseScore forum 347954](https://musescore.org/en/node/347954)
- Vendor framing of the piano-cover workflow (Songscription, 24 Jun 2026): learn song → find chords/melody → split hands (LH chords/bass, RH melody) → personalise → simplify ("thin out middle voices, and keep the melody"); the product can "generate an arrangement at a chosen difficulty level." No step timings. — [Songscription blog](https://www.songscription.ai/blog/how-to-make-a-piano-cover)
- Incumbent coverage of this segment: MuseScore Audio-to-Score (beta, 17 Aug 2026) is free, takes MP3 up to 30 MB "or about three minutes of audio," recognises "solo piano … and acoustic guitar," and claims it "recognizes note density and dense chords." — [mu.se](https://www.mu.se/posts/musescore-audio-score-features). Klangio advertises "Create a playable piano, guitar or lead sheet arrangement from a recording and refine it from there," a DAW Transcription Plugin, and "Upload a mix, get editable notation and MIDI" (stored copy 28 Nov 2026). — [klang.io](https://klang.io/?p=31393)

**Segment: instrumental / jazz solo transcribers**
- jazzguitar.be "Transcribing Software in 2023" (20 Jul 2023–9 Dec 2024, 19 participants): the opener asked specifically for tools that "still require the human ear"; most use Transcribe! or Amazing Slowdowner ("I'm old school. I still use transcribe!"); two describe slowing audio in Reaper, drawing MIDI by ear, then exporting MusicXML to MuseScore; on whether separation handles big bands: "no, no, and no." — [jazzguitar.be forum](https://www.jazzguitar.be/forum/ear-training-transcribing-reading/96036-transcribing-software-2023-a.html)
- KVR (19 Oct 2021, 7 participants) on transcribing parts from mixes: mostly ear and voice; one spent about half an hour on a short horn section of 30–40 chords ("I'd not do this again"); another: transcription "takes forever!"; Spleeter "a bit rough and warbly"; Cubase audio-to-MIDI unpredictable. — [KVR forum](https://www.kvraudio.com/forum/viewtopic.php?p=8241846)

**Segment: music educators**
- Evidence is mostly vendor marketing (Songscription and Klangio teacher pages appear in search; not read). The one independent educator voice found is the reviewer above (music-education PhD), who concludes Klangio output works best as "clues" for writing your own sheet music, not finished scores (7 Jul 2026), and that Songscription charts "require a lot of formatting and editing to be usable" (8 Dec 2025). — [MusicRadar Klangio](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review); [MusicRadar Songscription](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review)

**Segment: orchestrators**
- No first-person orchestrator thread about audio-derived MIDI was found (VI-Control search returned no relevant thread). Only a Fiverr gig title "I will recreate your reference track as a full midi file" appeared in search (not read). — [Fiverr](https://fiverr.com/meraj512/recreate-reference-track-as-a-full-midi-file)

**Segment: producers (sampling, flipping, remixing, MIDI from loops)**
- Steps observed: stem split (SpectraLayers, RipX, Demucs) → Melodyne / VariAudio / NeuralNote / DAW convert → piano-roll cleanup → own instrument. Cubase user asking to turn one audio event into separate MIDI tracks per instrument was told "Right now, no, but we're close," using SpectraLayers then VariAudio, and "neither process is perfect" (17–18 Apr 2024, 2 participants). — [Steinberg forum 909323](https://forums.steinberg.net/t/full-audio-mix-to-midi/909323)
- KVR (undated; OP account Oct 2022): "NeuralNote creates MIDI that has to be cleaned up to be playable"; the reply: remove unwanted notes by eye and ear, isolate the part first, "It's a lot of work, unfortunately"; the OP asked how to pull the lead guitar out of several guitar layers. — [KVR forum](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)
- Cubase user (2 Feb–5 Apr 2026, 3 participants) says "cubase is out of the game" on audio-to-MIDI; another round-trips through Fender Studio Pro 8 to use its extraction; a third recommends Prism (Aurally Sound) as "quite good." — [Steinberg forum 1022813](https://forums.steinberg.net/t/audio-to-midi-conversion-tempo-detection-next-generation-needed/1022813)
- Vendor framing (Songscription, 17 Jun 2026): "A busy part may need some cleanup." "Expect to fix a few notes by hand." Multi-Instrument mode returns multitrack MIDI. — [Songscription blog](https://www.songscription.ai/blog/producers-audio-to-midi-recreate-sounds)

**Segment: researchers / archivists**
- Holzapfel, Benetos, Killick & Widdess (2021, *Digital Scholarship in the Humanities* 37(3)): engineering approaches to automatic transcription "are not widely applied in research in ethnomusicology"; they propose judging transcription "based on an analytic purpose" and AMT that learns style conventions. — [White Rose eprints](https://eprints.whiterose.ac.uk/187303/)
- The study-music repo above is a researcher-style hobby pipeline across 5+ tools. — [GitHub](https://www.github.com/vpavlenko/study-music/blob/main/parts/transcription.md)

**Segment: chiptune / tracker / VGM cover musicians**
- Renoise forum (6 Aug 2025–4 Jun 2026, 5 participants), transcribing a chiptune: Melodyne fails; NeuralNote "had to manually edit a lot, that arp"; "if the audio contains even a chiptune arp, all these tools will fail"; "Even the timing is wonky with all the tools"; "Still no algorithm seems to be able to extract polyphonic midi data accurately in 2025." Counter: NeuralNote "did fairly well" on a quick test; a web converter was "the most accurate converter, single voice only." — [Renoise forum](https://forum.renoise.com/t/best-audio-to-midi-extractor-maybe-aiaiaiai/77115)
- OC ReMix (15 Nov 2023–4 Jan 2024, 5 participants): "I transcribe everything by ear"; DAW converters/Melodyne "usually aren't perfect and really only work if you can isolate the parts"; one user deleted lowest-velocity notes to remove harmonics, rewrote by ear and filled gaps ("a pain"); the OP paused "every 10 seconds." — [OC ReMix](https://ocremix.org/community/topic/52653-what-do-you-use-for-your-transcriptionsgeneration-of-midi)
- Destination-format constraint: Furnace FAQ (undated): "will Furnace import MIDI files?" "nope. Furnace is not a MIDI tracker"; trackers allow one note on/off per channel per tick, so MIDI's simultaneous notes don't map cleanly. — [Furnace FAQ](https://tildearrow.org/furnace/doc/latest/1-intro/faq.html)
- Older NES thread (28 Jul 2011, 7 participants): FamiTracker's MIDI import "sucks" because "Each channel only plays one note and not multiple notes in one track"; converter workflows required choosing a tracker channel per MIDI track by hand. — [NESdev archive](https://nesdev.nes.science/f6/t8007.xhtml)
- Symbolic (not audio) VGM-rip cleanup (19 Nov 2021–10 Apr 2022, 3 participants on p.1): spc2midi output doesn't line up with bars; "It has been a very time-consuming process"; "Nothing can be saved as a preset for the next file, so it all has to be manually redone every time." Tools: Anvil Studio, Sekaiju, Domino. — [MIDI.org forum](https://midi.org/community/creating-with-midi/cleaning-up-converted-midi-files-spc-to-midi)
- A June 2026 post wanting to recreate game SFX/voices in MIDI: "the samples just didn't MIDI-ise well enough for my tastes." — [MIDI.org forum](https://midi.org/community/midi-software/audio-to-midi-in-2026-where-are-the-biggest-gaps)

### Inferences
- Segment table (frequency/severity are my judgements from the anecdotes above, not measurements):

| Segment | Typical chain | Where time goes | Frequency (judgement) | Severity of audio-derived-MIDI cleanup pain (judgement) | Main alternative they use |
|---|---|---|---|---|---|
| Composers, own recordings | Record → VariAudio/Melodyne/NeuralNote → hand-edit → quantize → score | Hand-editing for score; Melodyne MIDI paywall | Occasional (per piece) | Low–medium (mostly monophonic, "easy") | Play it in on a keyboard; enter notes |
| Arrangers / pro transcribers | Ear + slow-down; AI as first draft at most | Checking/correcting AI drafts | Weekly for pros | Medium; pros say AI cleanup can exceed ear time | Ear (stated preference, vendor-biased) |
| Pianists / cover makers / learners | AI app (Klangio, Songscription, MuseScore) or Logic stem→MIDI→notation | Removing extraneous notes; hand split; timing | Frequent for active creators | Medium–high where output is dense; served increasingly by end-to-end apps | Buy/download sheets; free MuseScore beta; Fiverr |
| Jazz/solo transcribers | Transcribe!/slowdown → write or draw MIDI by ear | Listening passes | Frequent (practice habit) | Low: many deliberately avoid AI | Ear (pedagogical value) |
| Educators | AI app → notation editor | Formatting/editing before ensemble use | Seasonal/occasional | Medium (thin evidence) | Buy arrangements; write by hand |
| Orchestrators | Not evidenced | — | — | Unknown | — |
| Producers | Stem split → convert → piano roll | Pulling one part out of merged MIDI; extra notes | Frequent but per-clip | Medium (parts are short) | Replay the part; sample the audio |
| Researchers/archivists | Multi-tool Python pipelines | Tool glue, format mismatches | Project-based | Medium; AMT rarely used in ethnomusicology | Manual transcription |
| Chiptune/VGM covers | Ear, or rip-to-MIDI, or audio-to-MIDI → tracker | Arps defeat converters; channel reduction by hand | Frequent within a small community | High per job, small population | Ear; VGM rips |

- Inference: the step the proposed tool targets (after conversion, before arrangement) is real and recurs in every chain, but the users who do it most often either avoid audio-to-MIDI (jazz, pro arrangers, many VGM remixers) or are being absorbed by audio-input services that hide the MIDI (pianists, learners). The most plausible "frequent and painful" pockets are (a) producers and hobby arrangers pulling a line out of a full-mix conversion and (b) chiptune/VGM cover makers who must reduce dense material to a few monophonic channels. Both are small or price-sensitive.

### Gaps
- No YouTube tutorial titles, durations or stated cleanup times (YouTube refused fetching).
- No usage-frequency data for any segment; all frequency judgements are inferred from anecdotes.
- Orchestrators and educators have essentially no independent first-person evidence here.
- Reddit, where much hobbyist discussion lives, was blocked; REAPER, Gearspace and VI-Control threads were not reached.
- FamiStudio's current MIDI import behaviour was not read (the doc page fetched did not cover it); whether FamiTracker still has MIDI import in current versions was not checked.

---

## 2. Documented complaints about cleaning up dense, audio-derived polyphonic MIDI

### Takeaway
I found roughly **16 independent user threads or issues (2017–2026) where non-vendor users report audio-derived MIDI as noisy, cluttered or needing heavy cleanup**, plus 4 independent reviews/articles. The recurring complaint types are: extra/spurious notes and overtones (most common), timing/quantization, parts merged on one track (bass vs melody vs accompaniment), and the need for several apps. Octave/false-fundamental and fragmented-note complaints are present but fewer. Complaints that are specifically about **selecting and moving notes into parts while preserving timing** were **not found** as such; users describe deleting notes or redrawing by hand. Counterevidence is substantial: monophonic conversion is described as easy, pitch detection in current AI tools is praised, many experienced transcribers prefer ear, and Klangio's Trustpilot rating is 4.1/5.

### Cited Findings

**A. Unusable/dense/cluttered output (extra notes, overtones, "busy")**
1. Basic Pitch issue #170 (opened 1 Jul 2025): "The resulting MIDI is often noisy and cluttered with extraneous notes, making it musically unpleasant to listen to." The author praises Klangio's Melody Scanner "Arrangement Mode" ("virtually no noisy discordant notes") but says it "requires a costly subscription." Comments: 16 Aug 2025 skeptical; 6 Jun 2026 a guitar-tab builder reports too many spurious notes; 24 Aug 2026 another tab-pipeline builder shares heuristics (limit to instrument range, drop harmonic and decay-tail artifacts, cap simultaneous notes, minimum note length) and warns that merging repeated same-pitch notes removes real notes. — [GitHub basic-pitch #170](https://www.github.com/spotify/basic-pitch/issues/170)
2. Cakewalk forum (undated, 1 participant): Melodyne Studio conversion gave a melody "very close" but the bass "a mess," and MIDI that "seems to have a lot of extra notes and is quite busy." No replies. — [Cakewalk forum 19039](https://discuss.cakewalk.com/topic/19039-audio-file-to-melodyne-to-midi-help)
3. KVR (undated, ~2022+; 2 participants): "NeuralNote creates MIDI that has to be cleaned up to be playable." / "It's a lot of work, unfortunately." — [KVR p=8889017](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)
4. KVR "The latest and greatest in audio to MIDI?" (Oct 2024 by quote header; 5 participants): NeuralNote "you have to fidget with the parameters or you get what looks like a dot matrix printout from 1990." — [KVR p=8984451](https://www.kvraudio.com/forum/viewtopic.php?p=8984451)
5. Ask MetaFilter (8 Aug 2024): Logic route "needs a lot of tinkering to remove extraneous notes." — [MetaFilter](https://ask.metafilter.com/381424/Is-there-good-software-for-transcribing-music-from-a-recording-yet)
6. MuseScore forum (9 Apr 2023, 7 participants): fugue-test notation "unusable, Completely"; AnthemScore would require redoing "the entire song manually." — [MuseScore 347954](https://musescore.org/en/node/347954)
7. OC ReMix (Nov 2023–Jan 2024): deleting lowest-velocity notes to remove harmonics, then rewriting by ear ("a pain"). — [OC ReMix](https://ocremix.org/community/topic/52653-what-do-you-use-for-your-transcriptionsgeneration-of-midi)
8. Renoise (Aug 2025–Jun 2026): "Still had to correct a lot. Original is way better." — [Renoise forum](https://forum.renoise.com/t/best-audio-to-midi-extractor-maybe-aiaiaiai/77115)
9. Vendor test (Arranger For Hire, 12 Nov 2023): overtones transcribed as pitches in NeuralNote and Klang.io. — [Arranger For Hire 2023](https://arrangerforhire.com/we-compared-automatic-audio-to-midi-transcription-tools-to-aural-transcription-by-a-music-arranger/)

**B. Octave errors / false fundamentals**
10. Basic Pitch issue #205 "False fundamentals" (5 Oct 2026): "Basic Pitch (BP) gets confused by simple fifths"; a C4–G4 dyad is detected as C3 C4 G4. No replies visible. — [GitHub basic-pitch #205](https://www.github.com/spotify/basic-pitch/issues/205)
11. Vendor checklist lists octave errors, especially bass, as a standard fix (30 Jun 2026). — [Songscription](https://www.songscription.ai/blog/clean-up-midi-after-conversion)

**C. Fragmented / held notes, durations, ghost notes**
12. Sound On Sound (Apr 2026): ghost notes and trills where a note was sustained; merge works only on same-pitch notes. — [SOS Studio Pro](https://www.soundonsound.com/techniques/studio-pro-note-extraction)
13. Sound On Sound (Feb 2014): sustained notes "tended to break up into two or three notes." — [SOS Taking Notes](https://www.soundonsound.com/techniques/taking-notes)
14. Vendor tests: Melodyne "timings run over"; NeuralNote "appears to have a problem discerning duration" (12 Nov 2023). — [Arranger For Hire 2023](https://arrangerforhire.com/we-compared-automatic-audio-to-midi-transcription-tools-to-aural-transcription-by-a-music-arranger/)
15. NeuralNote issue #239 (22 Oct 2026): "v2: deep pads / sustained sounds return no notes; please bring back sensitivity controls from v1"; #209 (10 Oct 2026): every note exported at the same velocity. These are about lost control/dynamics, not clutter. — [NeuralNote issues](https://www.github.com/DamRsn/NeuralNote/issues) (stored copy 11 Nov 2026)

**D. Timing / quantization**
16. KVR (Oct 2024): "ever audio to midi I've used just can't get quantization right." — [KVR p=8984451](https://www.kvraudio.com/forum/viewtopic.php?p=8984451)
17. MIDI.org (26 Jun 2026): wants "clean, editable MIDI without constant manual cleanup—especially around timing, overlapping notes, and articulations." Same post: "Guitar still feels the most underserved." (Thread started by a vendor; this reply is from a different participant.) — [MIDI.org](https://midi.org/community/midi-software/audio-to-midi-in-2026-where-are-the-biggest-gaps)
18. Songscription review (8 Dec 2025): "completely lost with the rhythms" on Monk's "Functional." — [MusicRadar](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review)

**E. Separating bass / melody / accompaniment; parts merged**
19. Klangio review (7 Jul 2026): "The more complex the recording, the less able it is to separate the layers"; "It could not distinguish the lead vocal from the backing vocal or instruments"; bassline fairly accurate; drums largely unusable. — [MusicRadar](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review)
20. Songscription review (8 Dec 2025): it "interprets my drum part as a bassline"; on "Jumpin' Jack Flash" it found some chords but not the melody. — [MusicRadar](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review)
21. KVR (~2022+): how to extract the lead guitar when several guitar layers are present. — [KVR p=8889017](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)
22. Cubase (Apr 2024): no way to turn one audio event into separate MIDI tracks per instrument. — [Steinberg 909323](https://forums.steinberg.net/t/full-audio-mix-to-midi/909323)
23. Studio Pro (Apr 2026) and Ableton (manual): converted mixes land on one track/clip. — [SOS](https://www.soundonsound.com/techniques/studio-pro-note-extraction); [Ableton](https://www.ableton.com/en/live-manual/12/converting-audio-to-midi/)
24. Melodyne user (12 Jun 2022): "That MIDI file will need splitting and tidying up." — [yamahamusicians.com](https://yamahamusicians.com/forum/viewtopic.php?p=105897)
25. Vendor (30 Dec 2025): MT3 "Instrument Leakage" producing fragmented MIDI. — [Arranger For Hire 2025](https://arrangerforhire.com/audio-to-midi-transcription-in-2025-how-good-is-it-really/)

**F. Several apps for one task**
26. SpectraLayers → VariAudio (Apr 2024); Fender Studio Pro 8 round-trip to Cubase (Apr 2026); Reaper → MusicXML → MuseScore (2023–2024); Logic stems → MIDI → notation (Aug 2024); demucs + Basic Pitch + omnizart + Ableton (2023); spc2midi + Anvil + Sekaiju + Domino (2021–2022). — [Steinberg 909323](https://forums.steinberg.net/t/full-audio-mix-to-midi/909323); [Steinberg 1022813](https://forums.steinberg.net/t/audio-to-midi-conversion-tempo-detection-next-generation-needed/1022813); [jazzguitar.be](https://www.jazzguitar.be/forum/ear-training-transcribing-reading/96036-transcribing-software-2023-a.html); [MetaFilter](https://ask.metafilter.com/381424/Is-there-good-software-for-transcribing-music-from-a-recording-yet); [GitHub study-music](https://www.github.com/vpavlenko/study-music/blob/main/parts/transcription.md); [MIDI.org SPC](https://midi.org/community/creating-with-midi/cleaning-up-converted-midi-files-spc-to-midi)

**G. Analysis features that don't turn into useful edits**
27. RipX forum (15–16 May 2023): "I did not find a way to export the chords in MIDI format" (wanted them for Band-in-a-Box); staff passed it to development. — [RipX forum](https://hitnmix.com/community/ripx-daw-forum/workflow-to-extract-chords-from-a-rip)
28. Melodyne chord recognition: results can be exported only as a "Lead Sheet" MIDI file; "It is not possible to influence the analysis by selecting or deselecting individual blobs"; chord edits do "not (initially)" change the recording. — [Celemony help](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_ChordTrackAndDetection)
29. Apple Discussions (undated): "Can Logic Pro 11 analyze chords in audio like Cubase?" Answer: "Not really"; Chord.ai suggested. — [Apple Discussions](https://discussions-jp-prz.apple.com/thread/256040758)
30. FL Studio request (30 Jan 2023, 1 participant) for polyphonic conversion "allowing things like chords to be manipulated." — [Image-Line forum](https://forum.image-line.com/viewtopic.php?p=1815202)

**Independent vs repeated**
- Items 1–8, 10, 16, 17, 21, 22, 24, 27 and the Cubase/Renoise/OC ReMix/MuseScore threads are separate threads by different users on different sites. I found no case of one complaint being re-quoted across sites. Several vendor blogs (Songscription, Klangio, Arranger For Hire) restate the same generic error list (extra notes, octaves, timing); I count them as one vendor framing, not independent evidence.
- Two Arranger For Hire articles and two MusicRadar reviews share an author each; I count each pair as one source.
- Title-only counting is unreliable: Basic Pitch #198 "MIDI CAN´T BE USEFUL" (28 Jul 2026) is a file-not-written bug, not a quality complaint. — [GitHub #198](https://www.github.com/spotify/basic-pitch/issues/198)
- Issue trackers are thin on cleanup complaints: on the visible page of NeuralNote's 26 open issues, no title mentions octave errors, polyphony, fragmentation or separating parts; most are crashes, GPUs, installers and missing controls (stored copy 11 Nov 2026). On Basic Pitch's 49 open issues, #170 and #205 are the only clear quality complaints on the page read. — [NeuralNote](https://www.github.com/DamRsn/NeuralNote/issues); [Basic Pitch](https://www.Github.com/spotify/basic-pitch/issues)

**Counterevidence (people who say it's good enough, or who play/hear it in by hand)**
- "Very accurate pitch detection, including grace notes and complex chords" (Songscription review, 8 Dec 2025). — [MusicRadar](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review)
- Studio Pro: "the pitch and rhythm of the extracted notes are uncannily similar to the original performance" (Apr 2026). — [SOS](https://www.soundonsound.com/techniques/studio-pro-note-extraction)
- Melodyne poly to MIDI is "much, much easier than entering it all from scratch" (12 Jun 2022). — [yamahamusicians.com](https://yamahamusicians.com/forum/viewtopic.php?p=105897)
- Monophonic conversion "easy"; ">95%" of notes (user claim, 2020). — [Cakewalk 11114](https://discuss.cakewalk.com/topic/11114-converting-audio-to-midi-in-cakewalk)
- Klangio Trustpilot: TrustScore 4.1/5 from 154 reviews; e.g. 3 Sep 2026 (5★) "The accuracy, clarity, and quality of the resulting notation are truly impressive"; 29 Aug 2026 (5★) "the resultant notes were on point"; against 16 Oct 2026 (2★) "The transcriptions contained numerous errors" and 12 Dec 2025 (5★) "It is still very flawed." (stored copy 23 Oct 2026) — [Trustpilot](https://uk.trustpilot.com/review/klang.io)
- Ear/hand preference: "easier to just pencil in all the notes"; "Always try to do it by ears and eyes tbh" (KVR, Oct 2024); "I transcribe everything by ear" (OC ReMix, 2023); jazz transcribers explicitly avoid AI (jazzguitar.be, 2023–2024); vendors in the human-transcription business say ear is faster (2023, 2025). — [KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8984451); [OC ReMix](https://ocremix.org/community/topic/52653-what-do-you-use-for-your-transcriptionsgeneration-of-midi); [jazzguitar.be](https://www.jazzguitar.be/forum/ear-training-transcribing-reading/96036-transcribing-software-2023-a.html); [Arranger For Hire](https://arrangerforhire.com/audio-to-midi-transcription-in-2025-how-good-is-it-really/)
- Older pessimism may be dated: the 2017 FL Studio thread ("No software does this perfect", 11 participants, 4–11 Oct 2017) predates Basic Pitch (2022) and current AI services. — [Image-Line forum](https://forum.image-line.com/viewtopic.php?p=1248241)

### Inferences
- Inference: "too many notes / it's busy" is the dominant, well-evidenced complaint, and users' own fixes are **filtering** (delete low-velocity notes, range limits, minimum length, cap polyphony; Melodyne's note-filter bar) followed by **redrawing by hand**. That is direct support for "progressively reducing piano-roll density" and "non-destructive transcription repair" as features. The Basic Pitch #170 comment thread shows at least three independent builders writing their own post-processing for this.
- Inference: "separate bass/melody/accompaniment from one merged clip" is the second clearest complaint, but it is mostly voiced as "the AI should have separated it" (reviews of Klangio/Songscription; Cubase full-mix thread). Users seem to expect the transcriber, or stem separation before transcription, to solve it, not a post-hoc MIDI tool. A post-hoc tool would compete with "separate stems first, then convert each" (recommended by SOS, KVR, Songscription, OC ReMix).
- Inference: I found no direct demand for "query-by-example pattern search and batch extraction of repeated patterns" or "musician-confirmed anchors" in this corpus. They may still be useful, but they are unvalidated by user complaints.
- Inference: incumbent AI vendors already sell the "clean arrangement" outcome (Klangio Arrangement Mode, praised in #170; Songscription difficulty-level arrangements; MuseScore free beta). The cleanup pain is therefore partly being solved upstream for pianists and learners.

### Gaps
- No counts of distinct users across sites beyond per-thread visible counts; no upvote/engagement data.
- No complaint found that names "select notes and move to a new track without retiming" as a pain point; possibly normal in DAWs, possibly just not written about.
- Celemony's own user forum content was not reached (only help pages). Hooktheory forum not searched (budget).
- Klangio Arrangement Mode help pages did not load with content, so what it does exactly (reduction vs re-arrangement) is unconfirmed.

---

## 3. Tutorials and guides showing the manual workflow, with stated timings

### Takeaway
The written guides found (vendor blogs, Sound On Sound, DAW manuals) all describe the same manual sequence: separate stems first, convert, then quantize, delete stray notes, fix octaves, trim/merge durations, and split parts onto tracks. **None states how long cleanup takes.** The only time figures are anecdotal: about 30 minutes for 30–40 horn chords by ear (2021), "30 bars" by ear while waiting for an AI setup (2025), "several minutes" of processing for long pieces (2026), and repeated "very time-consuming" with no number. YouTube could not be read, so video tutorials and their durations are missing.

### Cited Findings
- Songscription, "How to clean up MIDI after converting audio" (30 Jun 2026, updated 10 Nov 2026): six steps (quantize; fix octave errors, bass first; delete short stray notes; trim overlaps; split parts and set tempo; export). "Over-quantizing a human performance flattens its feel." No timings. — [Songscription](https://www.songscription.ai/blog/clean-up-midi-after-conversion)
- Sound On Sound, "Studio Pro: Note Extraction" (Robin Vincent, Apr 2026): stem-separate first; merge fragments with Musical Functions / Merge Events (same pitch only); quantise for score; "extracting long pieces of music will take several minutes." — [SOS](https://www.soundonsound.com/techniques/studio-pro-note-extraction)
- Sound On Sound, "Taking Notes" (Craig Anderton, Feb 2014): quantise in Melodyne; for voice, pitch-correct before converting; remove unwanted notes and fix durations after; process hex guitar strings one at a time. — [SOS](https://www.soundonsound.com/techniques/taking-notes)
- Celemony help (Melodyne 5 Assistant, "Audio to MIDI"): "The MIDI notes are an exact representation of the audio notes in Melodyne"; "Save as MIDI…" from Settings; for Percussive/Universal algorithms "all the MIDI notes will share the same pitch." No cleanup guidance. — [Celemony help](https://helpcenter.celemony.com/M5/doc/melodyneAssistant5/en/M5tour_ExportMIDI_otherDAWs)
- Ableton blog "Tips and Tricks for Audio to MIDI" (22 Mar 2013): tips are only in an embedded video (no transcript readable). — [Ableton blog](https://ableton.com/en/blog/tips-and-tricks-audio-midi)
- Users' own recipe (Basic Pitch #170 comment, 24 Aug 2026): limit pitch range, drop likely harmonic/decay-tail artifacts, cap simultaneous notes, minimum note length; don't merge repeated same-pitch notes. — [GitHub #170](https://www.github.com/spotify/basic-pitch/issues/170)
- Timings reported anecdotally: ~30 min for a 30–40-chord horn section, "I'd not do this again" (KVR, 19 Oct 2021) — [KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8241846); "did another 30 bars" by ear while waiting on MT3 (30 Dec 2025) — [Arranger For Hire](https://arrangerforhire.com/audio-to-midi-transcription-in-2025-how-good-is-it-really/); "It has been a very time-consuming process" and nothing can be saved "as a preset for the next file" (MIDI.org, 19 Nov 2021) — [MIDI.org](https://midi.org/community/creating-with-midi/cleaning-up-converted-midi-files-spc-to-midi); pausing "every 10 seconds" (OC ReMix, Nov 2023) — [OC ReMix](https://ocremix.org/community/topic/52653-what-do-you-use-for-your-transcriptionsgeneration-of-midi).
- Perception gap: "YouTube videos always make it look easy" (Cubase user, 10 Jun 2026). — [Steinberg forum](https://forums.steinberg.net/t/getting-the-cleanest-audio-to-midi-conversion/1034555)

### Inferences
- Inference: the absence of time figures in vendor guides is itself informative. Vendors present cleanup as "a few notes by hand," while independent users describe it as "a lot of work." A product claim like "cut cleanup from X to Y minutes" would need its own measurement; nothing published supports a number.
- Inference: the "no presets, redo it for every file" complaint (MIDI.org, 2021) supports batch/repeatable cleanup recipes as a differentiator, at least for the VGM-rip niche.

### Gaps
- YouTube titles, view counts and durations (blocked by robots). Search did not surface any blog guide that states minutes spent on Melodyne polyphonic or Basic Pitch cleanup.
- Sweetwater's Melodyne polyphonic note-detection tutorial failed to load.

---

## 4. Is there an identifiable group for whom this is frequent and frustrating enough to adopt or buy a tool?

### Takeaway
**Not clearly, on this evidence.** The pain is real and recurrent (about 16 independent threads/issues over 2017–2026, plus independent reviews), but it is spread thinly across many segments. Each segment has a strong substitute: ear transcription (jazz, pros, VGM remixers), end-to-end AI services that output arrangements (pianists, learners, teachers), or "separate stems first, then convert each" (producers). The best-supported candidates are: (1) **hobby and semi-pro arrangers/producers who already own Melodyne Editor/Studio or use NeuralNote/Basic Pitch and must thin and split a dense conversion** (repeated "extraneous notes," "busy," "lot of work" reports), and (2) **chiptune/VGM cover makers** who must reduce polyphony to a few monophonic channels (frequent within the hobby, tools "fail" on arps, destination trackers refuse MIDI import). Neither group shows documented purchasing of a cleanup-only tool; willingness to pay is inferred, not observed.

### Cited Findings
- Paid conversion tools exist and are bought at high prices (Melodyne Editor $399 list / $174 sale) — [Plugin Boutique](https://www.pluginboutique.com/products/6461-); polyphonic conversion is seen as costing "nearly as much or more than Cubase Pro itself" (2021) — [Steinberg 738568](https://forums.steinberg.net/t/extract-midi-from-polyphonic-audio/738568).
- A user explicitly wants a "clean and pleasant" output and calls the commercial option (Klangio Arrangement Mode) "costly" (1 Jul 2025), with at least two later builders hitting the same problem (Jun and Aug 2026). — [GitHub #170](https://www.github.com/spotify/basic-pitch/issues/170)
- Audio-input competitors are subscription services already serving the "clean arrangement" outcome: Klangio Pro £6.67/mo (annual) or £16.99/mo, 50 transcriptions — [MusicRadar](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review); Songscription Plus $9.99/mo, Pro $29.99/mo (Dec 2025) — [MusicRadar](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review); MuseScore Audio-to-Score beta free (Aug 2026) — [mu.se](https://www.mu.se/posts/musescore-audio-score-features).
- New audio-to-MIDI vendors are posting on MIDI.org in 2026 (Eldoraudio, 17 Jun 2026; PureMIDI, 31 May 2026), but they drew few or no independent replies (PureMIDI's thread had only the vendor's own posts). — [MIDI.org gaps thread](https://midi.org/community/midi-software/audio-to-midi-in-2026-where-are-the-biggest-gaps); [MIDI.org PureMIDI](https://midi.org/community/midi-software/browser-based-audio-to-midi-conversion-workflow-for-producers)
- Guitar is named as the most underserved instrument for transcription (26 Jun 2026, one user). — [MIDI.org](https://midi.org/community/midi-software/audio-to-midi-in-2026-where-are-the-biggest-gaps)

### Inferences
- Inference (sceptical): the strongest version of the demand is "make audio-to-MIDI output usable," and the market's answer is moving upstream into the transcriber (better models plus built-in arrangement/hand-split), not into a separate post-processor. A standalone cleanup tool's window may be narrow, and it is most defensible for users who **must stay in MIDI** (producers, tracker/chiptune musicians, arrangers exporting to DAWs) rather than those who want sheet music.
- Inference: a credible wedge is to be the post-processor for **free** transcribers (Basic Pitch, NeuralNote, DAW converters), whose users report clutter and write their own filters. Those users are price-sensitive, which limits revenue.
- Speculation: chiptune/VGM covers fit the feature set unusually well (monophonic destination channels, arps, batch-repeated patterns, query-by-example for recurring riffs), but the community is small and has a strong by-ear and open-source culture.
- Validation needed before building: measured cleanup time on real Basic Pitch/Melodyne outputs; direct interviews with producers and chiptune cover makers; whether Melodyne Editor owners would pay for a companion tool.

### Gaps
- No sales, download or user-count data for any audio-to-MIDI cleanup workflow; no survey of how often musicians convert audio to MIDI.
- No first-person "I would pay for X" statements about a cleanup tool were found.
- Reddit (likely the largest hobbyist source) and YouTube comments were inaccessible, so the population size of the two candidate groups is unknown.
