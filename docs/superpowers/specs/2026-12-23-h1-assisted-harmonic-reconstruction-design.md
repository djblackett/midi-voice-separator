# H1 assisted harmonic reconstruction: design

Status: implemented on `feat/h1-assisted-harmonic-reconstruction`. Musical acceptance is outstanding.

## Purpose

A musician reconstructing a transcription meets notes that may be wrong: a part that has C sharp
throughout where E Phrygian has C, for example. H1 makes such notes quick to find, hear and correct,
and shows the harmony around them. It never says that a note is wrong and never changes one by itself.

## Decisions

1. **Declared, inferred and written are three different things.** A _declared_ tonality is the
   musician's and lives in the document. An _inferred_ key comes from the notes and is transient. A
   _key signature_ comes from the file and is shown as written. The last two are offered as
   suggestions, and only a click turns one into a declaration.
2. **A tonality is a 12-bit pitch-class set plus an optional tonic**, with the name of its scale. Any
   collection a musician can tick fits, and membership is one mask test.
3. **One new document layer, `harmony`**, beside `extraction`: the global declaration, regions,
   intentional notes, and chord annotations. One command kind changes it, so undo, autosave, recovery
   and saved sessions apply without further work. It never holds note content.
4. **Regions are half-open and never overlap.** Placing or resizing one trims, splits or removes what
   is under it; the last edit wins. A region may say "no declared tonality".
5. **A note is judged where it starts.** A note held over a change keeps the collection of its onset.
6. **An intentional mark belongs to a note id and a pitch class.** It survives a change of owner,
   octave, time, region or declaration. Changing the pitch class makes it dormant, and changing it
   back (or undoing) restores it. Deleting drops it, splitting copies it, joining keeps it if any part
   had it.
7. **Marks are neutral.** A small pale diamond, never red, with "outside E Phrygian" as the wording.
   Ghost notes get no marks. If a third or more of the notes of a region lie outside, the review
   says to question the declaration first.
8. **The selection rules of W3.1 still hold.** Everything selects among the notes the view can
   select. Only the review's explicit scopes reach further, and choosing such a group changes the view
   openly and says so.
9. **Chord reading is a second reader in the existing harmony module.** It reuses the timeline, chord
   vocabulary and hosts. M4 is unchanged and still serves the Analysis Lab. Evidence:
   [chord reading](../../chord-reading.md).
10. **A declaration guides the chord reader as evidence** and never excludes a chord.
11. **Readings are transient.** They carry the notes and declarations they were made from and are
    shown as current only for those. Annotations are document state and always take the place of a
    reading in the lane.
12. **What is analysed is separate from what is heard.** Mute, solo and auditioning never change a
    reading. The musician chooses the whole arrangement (default) or the active track.
13. **Uncluttered by default.** Nothing is drawn until a tonality is declared or the lane is opened.

## Alternatives not taken

- _Extending the M4 score_: a declared key had no measurable effect on it, and its root accuracy on
  annotated scores is 13 points lower.
- _Storing the declaration as a preference_: it would escape undo and be lost between branches.
- _Colouring outside notes_: colour already means ownership.
- _Judging a held note by every collection it touches_: a note would then change status when a region
  far from its onset is edited.

## Out of scope

Suspicion ranking (H3), comparison of repeated phrases (H2), correction suggestions, and correction
diagnostics, which are [specified but not built](../../research/H1-CORRECTION-DIAGNOSTICS-SPEC.md).
