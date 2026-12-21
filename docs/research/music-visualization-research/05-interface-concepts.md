# 05 · Annotated interface concepts

Six concepts, each built around one question a musician asks while reconstructing. They are schematic mock-ups rendered from the example in `04` (`concepts/*.png`, with SVG copies), not designs of the app's current screens. They assume the interaction package's foundations: one note store with ownership claims (R14), selection as an object (R16), one listening model (R17), hold-to-hear (R23), and the state channels of its 09 §3. Owner hues in the mock-ups are Okabe–Ito placeholders; the amber analysis hue must be removed from the owner palette (see `02`, introduction).

**Shared rules for all six**
- **One question per view.** Each concept answers one question; facts for other questions stay in their lanes until asked.
- **Facts, not verdicts.** Every mark names a computed fact ("two notes less than one critical band apart"), never "suspicious" or "muddy". Where nothing can be decided, the display says "can't tell".
- **Acoustic evidence and musical expectation stay visibly separate.** Recording-based facts are drawn in their own colour and lane (red for disagreement with the recording, in a strip under the spectrogram); musical-context facts (spacing, rare pitch class, correspondence) use the analysis hue or white. The transcription research found that mixing the two quadrupled false acceptances [research].
- **Every view ends in a held audition.** The visual makes the relationship visible; the ear confirms it.

---

## Concept A. "Where is it?" Diagnosis overview

![Concept A](concepts/A_diagnose_overview.png)

1. **Diagnosis lanes** (T35). One row per fact: low-register density, close low spacing, held-over or duplicate, rare clashing pitch class, audio disagreement, reviewed. Region-level marks only, aligned to bars. Each lane can be hidden.
2. **Focused region.** Clicking a lane mark or dragging in the strip focuses a region (yellow outline) and scrolls the roll to it. The focus is a selection of time, not a filter: no notes are hidden.
3. **The roll** stays as it is until a lens is opened. Owner hue, selection outline and dimming keep their meanings.
4. **Inspector stating facts.** Counts with a comparison ("9 notes start below C3; piece median per bar is 3"), what the recording says, and an explicit "Not shown as fact" list: which part is at fault, whether the voicing was written.
5. **Listening bar.** The region loops; a mix control balances the imported MIDI against the recording; speed can drop without changing pitch.

**Established vs experimental.** Overview plus detail, linked brushing and loop audition are established (interaction package R22, R29, R34). The set of lanes and the "Not shown as fact" panel are **experimental**.

**Clutter control.** Lanes are about 14 px each; nothing draws on notes. Six lanes are the maximum; beyond that, merge into a drop-down.

**What could go wrong.** Musicians may read empty lanes as "checked". The reviewed lane exists to counter that: a bar is reviewed only when the musician marks it.

---

## Concept B. "What kind of mud?" The mud lens

![Concept B](concepts/B_mud_lens.png)

- **Register bands** shade the roll below C4 in three steps, darker lower, so the eye reads register without counting rows.
- **Critical-band brackets** (T11) join simultaneous low notes less than one ERB apart.
- **Held-over portions** (T12) mark where a low note keeps sounding after a later low note starts (drawn hatched here for legibility; in the product a thin bracket under the note, to keep hatching for previews).
- **Split line** at C3, draggable. **Register-split audition** (T39): hold 1 for below the split only, 2 for above only, 3 for all with the low band 12 dB down.
- **Counts panel**: median and maximum simultaneity below the split, critical-band pairs per bar, total held-over time. It ends with "The lens draws spacing and counts. It does not say which note to fix."
- **Simultaneity line** under the roll: imported against corrected (or against the last checkpoint).

**Established vs experimental.** The pitch fence and hold-to-hear are established (interaction package R23, R27); the critical-band criterion is established psychoacoustics (Plomp & Levelt 1965 [E]); the lens as a whole, the brackets and the split audition are **experimental.**

**When it is clutter.** Opened over a whole piece, the brackets become a picket fence. The lens is scoped to the focused region by design (F14).

---

## Concept C. "Which note makes this chord sound wrong?" Chord-span inspector

![Concept C](concepts/C_chord_span_inspector.png)

- **Span band** on the roll: the notes sounding at a chosen time, with the onset tolerance stated.
- **Pitch-class clock** in circle-of-fifths order (T2): bars for the pitch classes present; a semitone pair stands out because the two bars sit five steps apart on the circle (here F and F#), far from the compact cluster a consonant chord makes.
- **Notes in span, low to high**, with owner and the fact that applies ("rare in bar, semitone from F5").
- **Asserted chord** from the musician (T3), and what the recording says at each candidate pitch.
- **Auditions**: hold A for the span; Alt-click a note to hear the span without it (leave-one-out); ↑/↓ to hear the note a semitone up or down before committing.

**Established vs experimental.** Chord naming of a selection exists in Cubase's Key Editor [PR]; pitch-class glyphs have small studies (Miller et al. 2019, N = 8 [E]); leave-one-out and step audition are **experimental** here (the interaction package's R38 "hear the alternative" is the closest).

**Caution.** For a written chromatic note (the C#5 in bar 4), every fact in this panel looks the same as for an error. The panel must never colour a note red or pre-select a fix.

---

## Concept D. "Is this note in the recording?" Audio check

![Concept D](concepts/D_audio_check.png)

- **Spectrogram under the roll**, notes as outlines (T29).
- **Partial comb** of the related lower note (T31): here C2's partials 1–8, with the selected C3 on partial 2.
- **Relations panel**: the selected note starts with C2 an octave below (velocity 32 against 90) and with G3 (C2's third partial).
- **Recording panel**: energy at C3 is present, but C2 puts energy there too; there is no separate attack at C3. **Reading: can't tell from the audio.** It cites why (quiet simultaneous octave, AUC ≤ 0.72 in the transcription research).
- **Actions**: hear C2 with and without C3; play the recording at this spot slowed; remove; or keep and lock.

**Established vs experimental.** Spectrogram plus notes (AnthemScore, Sonic Visualiser [DOC]); overtone display (Melodyne [DOC]); the own-pitch support fact and the "can't tell" reading are **experimental** displays of findings from Dave's transcription research.

---

## Concept E. "Is this passage the same as the earlier one?" Correspondence stack

![Concept E](concepts/E_correspondence_stack.png)

- **Occurrences stacked** on one aligned grid (T19): the confirmed seed above, the occurrence under review below. Melody in its owner hue, the rest unassigned grey.
- **Dotted slot** where a seed note has no counterpart.
- **Region note** where a whole figure sits at another octave ("accompaniment an octave lower than in bars 1-2").
- **Differences panel**, numbered, each with what the recording says, and three actions: hear seed then occurrence; make this like the seed; keep as written (remembered as a constraint, not offered again, as V3 and the interaction package specify).
- The panel ends: "A difference is not an error. Repeats are good at saying where to look, poor at saying what is wrong."

**Established vs experimental.** Juxtaposition for comparison is established (Gleicher [F]); the alignment comes from V3's matcher [research]; the per-difference audio line is **experimental**.

---

## Concept F. "What did I change, and does it sound better?" Before and after

![Concept F](concepts/F_before_after.png)

- **Change overlay** (T27): unchanged notes at low contrast; removed notes dotted; moved and added notes outlined with a dotted ghost at the old position.
- **Change list**, newest first, with who made the change (the musician, or an accepted proposal); Enter jumps, C holds the original, Backspace reverts one change only.
- **Proposals stay separate.** Anything not yet applied appears hollow in its own section of the list, never mixed with applied changes.
- **Simultaneity line** under the roll compares original and current in the low band, so a batch of bass fixes can be judged at a glance.

**Established vs experimental.** Superposed comparison and A/B are established (WaveRoll [S, no evaluation]; Lightroom-style compare and checkpoints in the interaction package R24). The low-band comparison line is **experimental**.

---

## How the concepts fit together

```
Concept A (where?)  ──focus region──▶  Concept B (what kind of mud?)
      │                                      │
      │                    note-level doubt  ▼
      ├────────▶ Concept C (which note in this chord?)
      ├────────▶ Concept D (is it in the recording?)
      └────────▶ Concept E (was it like this before?)
                                             │
                               after fixing  ▼
                                   Concept F (what changed, better?)
```

All six share one roll, one selection and one listening model. B, C and D are lenses or inspector states over the same roll, not separate screens. E replaces the pattern dock's result list. F is the history panel.
