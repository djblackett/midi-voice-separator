# 04 · Central case study: a muddy bass and some wrong-sounding chords

## The situation

A musician imports a polyphonic MIDI transcription. The low register sounds muddy and a few chords sound wrong. They do not know whether the fault is in the bass, the accompaniment or the melody, and they do not want the tool to decide what the composer meant.

The interaction package already worked through the *interaction* for this (workflow 2 in `../music-interaction-research/08-reconstruction-workflows.md`: pitch fence, inspector summary, predicates, hold-to-hear; recommendation "do not build a detector first"). This file adds the *visual* side: what each possible cause looks like, which representation separates it from the others, and where the visuals stop and the ear or the recording has to decide.

## The example

`scripts/example.py` builds an invented 8-bar piece in C (progression C, Am, F, G, C, Am, Dm, G7) with three parts: a bass on roots and fifths (C2 region), an eighth-note broken-chord accompaniment (E3–C4), and a quarter-note melody (C5–F5). Bars 5–6 repeat bars 1–2. Two features are **written into the score** on purpose, to test the visuals against false alarms: a chromatic neighbour C#5 in bar 4, and a G1 + G2 octave doubling in the bass of bar 8.

The "imported transcription" adds seven kinds of error by hand. They are chosen from the common transcription errors in the literature (octave, semitone, missed notes in dense chords, harmonic or overtone notes, fragmentation, offsets; [Benetos et al. 2019](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf)) and from V4's error families [research]:

| Placed error | Where | What a musician hears |
|---|---|---|
| Overtone notes (2nd and 3rd partials of the bass) | bars 1, 3, 5 | A faint extra C3 and G3 over C2: thickening, slight "organ" colour |
| Over-held bass notes (released 1¼ beats late) | bars 2–4 | Each bass note smears into the next: the classic mud |
| Fragmented bass note (two overlapping pieces, same pitch) | bar 3 | A re-attack or flam on C2 |
| Accompaniment transcribed an octave low | bar 6 | Close thirds around E2–C3: the thickest bar in the piece |
| Semitone error (F3 → F#3, twice) | bar 7 | A chord that sounds wrong |
| Missing melody note (E5, beat 2) | bar 6 | A gap in a phrase heard before in bar 2 |
| Onset jitter (±15 ms) and one late melody onset (60 ms) | everywhere; bar 3 | Slight looseness; one note late |

The recording is synthesised from the **true** score with additive harmonic tones (`scripts/audio.py`), so the spectrogram shows what was played, not what was transcribed. It is a clean, idealised recording: no reverb, no inharmonicity, no other instruments. Real material will be harder.

## Step 1. The plain roll shows notes, not the problem (F01)

![F01](figures/F01_plain_roll.png)

Everything is visible and nothing is legible. The roll draws each note at its pitch and time, so the three things that make the low register muddy, which are **how close** simultaneous low notes are, **how long** they overlap, and **whether** a note is really an overtone, are all relationships between notes. A piano roll shows relationships only through the reader's own comparison, one pair at a time. That is the core reason the musician cannot locate the problem by eye.

## Step 2. "Where?": overview lanes before any judgement (concept A, F02)

![Concept A](concepts/A_diagnose_overview.png)

The first visual question is *where*, not *what*. Concept A answers it with diagnosis lanes in the overview strip, one row per computed fact. Each lane is a different cause, so their patterns differ:

- **Low-register density** (F02) peaks at bars 3 and 6.
- **Close low spacing** (critical-band pairs, F03) runs through bars 2–6, densest in bar 6.
- **Held-over / duplicate** runs through bars 2–4 and bar 6.
- **Rare clashing pitch class** marks bar 4 and bar 7.
- **Audio disagreement** (own-pitch support, F08) marks bar 6 and bar 7 only.

Read together, the lanes already separate two families. Bars 2–4 have overlap without audio disagreement: the notes are real, they are held too long. Bar 6 has density, spacing *and* audio disagreement: notes are sitting where the recording has no energy. Nothing here says "error"; it says where to listen first.

![F02](figures/F02_register_density.png)

**Visual cost:** five thin rows (about 90 px). Nothing is drawn on the notes yet.

## Step 3. "Which register?": hear it split, then see the spacing (concept B, F03, F04)

The musician still does not know whether the bass, the accompaniment or the melody is at fault. The fastest test is not visual: **register-split audition** (T39). Drag a split line to C3, hold 1 to hear only what is below, hold 2 to hear only what is above, hold 3 to hear everything with the low band 12 dB down. If the mud disappears with the low band lowered but the chords still sound wrong, there are two problems, not one.

![Concept B](concepts/B_mud_lens.png)

Then the **mud lens** draws the facts that explain what the ear heard, inside the region only:

- **Critical-band brackets** (F03): simultaneous notes below C4 whose fundamentals are less than one ERB apart. The model roughness curve shows the imported low register at several times the corrected one, except in bar 8 where the written G1 + G2 + D3 voicing gives the same value in both.
- **Held-over portions** and **same-pitch duplicates** (F04): the bass of bars 2–4 overlaps itself; bar 6 has E2 sounding twice, because the octave-low accompaniment E2 lands on the real bass E2.
- **Simultaneity below C3** (F04, top): one note at a time in the corrected file, two to three for long stretches in the imported one.

![F03](figures/F03_low_spacing.png)
![F04](figures/F04_overlap_polyphony.png)

**What the lens cannot say.** The same brackets appear for a written close voicing in the bass. Brackets in bar 8 come from the composer. The lens makes spacing visible; whether the spacing is intended is the musician's call, helped by step 5.

## Step 4. "Is that note even real?": relations and the recording (F06, F08, concept D)

Three of the causes are about notes that should not exist or are in the wrong octave. Two representations separate them.

**Partial-relation links** (F06) connect a quiet note to a louder note that starts with it an octave, twelfth or two octaves below. All four placed overtone notes are linked. So is the written G2 over G1 in bar 8: on MIDI alone it looks exactly the same. V4 met the same thing on real music (194 notated unisons in one song) [research].

![F06](figures/F06_partial_relations.png)

**The spectrogram with own-pitch support** (F08) adds the recording. Outlines turn red where the recording has little energy at the note's own pitch:

- Bar 6: five of the eight octave-low accompaniment notes are red, and the energy sits an octave higher. The other three have support because the bass puts energy at those pitches (A1's second partial is A2; one E2 coincides with the real bass E2).
- Bar 7: both F#3s are red; the energy is at F3.
- The overtone notes are *not* red. Their pitch is exactly where the bass's partials are. This is the transcription research's hard case: a quiet octave that starts with its fundamental cannot be decided from the audio (AUC ≤ 0.72) [research]. Concept D therefore says "can't tell from the audio" and offers hearing C2 with and without C3 instead of a verdict.
- The missing E5 in bar 6 shows as lasting energy with no note (yellow, callout 3). Most other yellow marks are upper partials of real notes: residuals point, they do not prove.

![F08](figures/F08_audio_alignment.png)
![Concept D](concepts/D_audio_check.png)

## Step 5. "Was it like this before?": correspondence (F09, concept E)

Bars 5–6 repeat bars 1–2. The correspondence stack aligns the two occurrences and lists the differences: the missing E5, and the bar-6 accompaniment sitting 12 semitones lower than bar 2. This is the strongest *musical* hint that bar 6's low voicing is a transcription error rather than the composer's choice: the same accompaniment figure was an octave higher two bars earlier. It is still a hint. V4 found that, even between strong matches, a difference was an error only 25–39% of the time [research], so the stack says "differs", never "wrong".

![Concept E](concepts/E_correspondence_stack.png)

## Step 6. "Which note makes the chord wrong?": the chord span (F05, concept C)

For the wrong-sounding chord in bar 7, the chord-span inspector shows the pitch classes in the span on a circle-of-fifths clock: D, F#, F. F# and F a semitone apart is the clash. Leave-one-out audition (Alt-click a note to hear the span without it) and step audition (↑/↓ to try a semitone up or down) let the musician test the fix by ear. The asserted chord (Dm, set by the musician) and the recording (energy at F3, not F#3) agree.

![Concept C](concepts/C_chord_span_inspector.png)

The same marker also flagged the written C#5 in bar 4, and a B3 whose only clash was with an over-held bass C2. The first is a reminder that "outside the chord" is not "wrong"; the second shows a harmonic symptom of an overlap fault, and the dotted line to the clashing note points at the real cause.

## Step 7. "Did it get better?": before and after (F10, concept F)

After the fixes, the change overlay shows only what changed, and the simultaneity line under the roll compares the original and current low band. The musician holds C to hear the original and releases to hear the current version.

![Concept F](concepts/F_before_after.png)

## What each representation pointed at

`results/diagnostic_check.md` lists every note that any computed fact pointed at, against what it really is. In summary:

| Cause | Facts that separated it | Facts that confused it with something written |
|---|---|---|
| Over-held bass | held-over, simultaneity, spacing | none in this example |
| Fragmented bass | duplicate, off-grid onset | none |
| Overtone notes | partial relation, spacing | the written octave doubling in bar 8 matches the same rule; the audio cannot decide either |
| Octave-low accompaniment | density, spacing, own-pitch support (5 of 8), correspondence | spacing alone looks like a written close voicing |
| Semitone error | rare clashing pitch class (1 of 2), own-pitch support (2 of 2) | the written chromatic neighbour in bar 4 |
| Missing melody note | correspondence, unexplained energy | most unexplained-energy marks were upper partials |
| Late onset | onset deviation | none |

Out of 22 placed note errors, 2 were pointed at by no fact (two octave-low A2 notes whose pitch the bass's own partials fill). Ten correct notes were pointed at by some fact, mostly the spacing brackets around the faulty notes and the two written features. **This is one invented example with errors placed by hand. It shows that the facts are computable and that their failure cases are the ones the literature predicts; it is not an evaluation.**

## What the case study shows

1. **Mud is a family of causes with different visual signatures.** Over-holding shows as overlap; overtone notes as relations; octave displacement as density plus spacing plus audio disagreement plus a correspondence difference; close written voicing as spacing alone. A single "muddiness" score would merge them and hide which fix applies.
2. **No single view locates the fault.** The overview locates *where*; the lens explains *what kind*; the recording or a repeat decides *whether it was played*. Each view is cheap because it answers one question.
3. **Hearing remains the arbiter.** Every concept ends in a held audition: split by register, with and without the note, seed then occurrence, original then current. The visuals make the relationships perceptible; the ear decides.
4. **The two hard cases stay hard.** A quiet octave starting with its fundamental, and a written doubling, cannot be told from an overtone by the MIDI or by the audio. The honest display is "can't tell", with both readings audible.
