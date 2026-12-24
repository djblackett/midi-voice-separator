# Interactive part extraction (E1–E2)

Open a dense MIDI file, pull musical parts out of it by ear and eye, and export each part on
its own track. This guide is in two halves: how to use the workspace, then how it is built.

- [Using the workspace](#using-the-workspace)
- [Keys and mouse](#keys-and-mouse)
- [What is kept, and what is not](#what-is-kept-and-what-is-not)
- [How it is built](#how-it-is-built)
- [Measured performance](#measured-performance)
- [Known limits](#known-limits)
- [Pattern discovery and E3](#pattern-discovery-and-e3)

## Using the workspace

Extraction changes who owns a note, never when it plays. A note you extract leaves the
unassigned material and appears on your track at the same tick, pitch, length and velocity.

Correcting the notes themselves (move, resize, draw, delete, transpose, velocity, join, split,
trim overlaps) and narrowing a selection (pitch or velocity range, top or bottom note of each
onset, overlaps, invert) happen in the same workspace; see
[Editing notes (W2)](reconstruction-workspace.md#editing-notes-w2) and
[Refining a selection](reconstruction-workspace.md#refining-a-selection). Those edits keep
each surviving note's ID, so its track ownership follows it.

1. Import a MIDI file, then press **Part extraction** in the toolbar. Every note starts out
   unassigned. The reconstruction workspace has persistent project actions and transport above
   the arrangement, with a common time ruler and a large piano roll. Drag the horizontal divider
   between them to give either more room, or use **Fit tracks** to reclaim unused arrangement space. See the [workspace design and W1 guide](reconstruction-workspace.md).
2. Create a track with **N** or **+ Track** and name it. The highlighted track and **Destination**
   picker identify where extracted notes go. Choose another destination by clicking its lane,
   selecting it in the picker or using the destination shortcuts.
3. Select notes in the roll by clicking, dragging a box, or adding to a
   selection with Ctrl. Shift-drag takes notes out of it.
   Press **X** to extract them.
4. Repeat for the next part. **Ctrl+Z** undoes one whole gesture at a time.
5. Listen to the result, then **Save session** to continue later or **Export parts** to write
   a MIDI file.

To start a track from notes you have already selected, press **Shift+N**.

### Rapid extraction

Press **R** to turn on rapid extraction. Each click or box then sends the notes it touches
straight to the destination, with no separate extract step. While it is on, the toolbar and the
frame around the roll take the destination's colour. It needs a destination, takes only
unassigned notes, and is never on when you open the workspace. Each click or box is one undo
step. Press **R** or **Escape** to leave.

Pressing Escape during a drag cancels it, in either mode, without changing anything.

### Choosing what the roll shows

Press **V** to step through the views. The scroll position and zoom stay where they are.

| View         | Shows                                    | Can be selected |
| ------------ | ---------------------------------------- | --------------- |
| Unassigned   | What is left to extract                  | Unassigned      |
| With context | What is left, over faint extracted notes | Unassigned      |
| All tracks   | Every note, coloured by track            | Everything      |
| Active track | The destination track alone              | That track      |

To correct a mistake, use **All tracks** or **Active track**, select the notes, and press **T** to
pick their new track, or **U** to return them to unassigned. Changing the destination and pressing
**X** also moves them. To work closely on one part, press **F**; see
[Refining a part](reconstruction-workspace.md#refining-a-part-w25).
Deleting a track also returns its notes to unassigned, and can be undone.

### Listening

Choose what to hear: the tracks and unassigned notes together, the original, only what is
unassigned, the active track, or the selected notes. Mute and solo apply to the first choice
only, so a forgotten mute never changes the answer to "what is left?". When anything is soloed,
only soloed tracks sound.

You can extract while listening. The note keeps sounding, once, and takes on its track's tone
the next time playback starts.

### Finding related musical patterns

Select 3–64 pitched notes and choose **Find similar** beside the selection actions. Results open in a resizable side dock. Close it to recover the entire timeline width. To use an already extracted
phrase, select it in **Active track** or **All tracks**. The search covers the whole
musical timeline. Choose a result to navigate to it, see its corresponding notes
in teal and inspect its pitch, timing and length differences.

Use **Audition seed** and **Audition match** to hear the two phrases, and adjust
**Pattern variation** to include transpositions or rhythmic and timing changes.
Reject irrelevant results or use **Extract match to …** to confirm a single
occurrence on your destination track. Existing ownership on another track blocks
the proposed extraction. Undo and redo work as for any other extraction.

See the [pattern discovery guide](pattern-discovery.md) for search modes,
limitations, benchmark evidence and proposal architecture.

### Exporting

**Export parts** writes one MIDI track per destination track, in the order shown and with your
names. **Include unassigned** is on by default and adds the rest as a track named
"Unassigned". If you turn it off, the workspace says how many notes will be left out.

**Export MIDI** in the separation editor is a different export. It writes the
automatic voices as before and ignores your tracks.

## Keys and mouse

Press **?** in the workspace for the key list, or **Ctrl+K** to search it. The complete
list, generated from the same registry, is in [keyboard-shortcuts.md](keyboard-shortcuts.md).
Two keys are not registry commands:

| Key                         | Action                                                           |
| --------------------------- | ---------------------------------------------------------------- |
| Arrows on a focused divider | Resize arrangement or pattern dock in 24px steps                 |
| Escape during a drag        | Cancel the drag (otherwise clears, then leaves the current mode) |

| Mouse on the roll             | Action                                              |
| ----------------------------- | --------------------------------------------------- |
| Click, or drag a box          | Select                                              |
| Shift with either             | Click toggles a note, box **removes**               |
| Ctrl (Cmd) with either        | Click toggles a note, box adds                      |
| Alt with either               | Remove from the selection                           |
| Double-click                  | Select the chord (Alt: same start, Shift: same end) |
| Wheel / Shift+wheel           | Scroll time / pitch                                 |
| Ctrl+wheel / Ctrl+Shift+wheel | Zoom time / pitch                                   |

Click either ruler to move the playhead. Drag the box in the whole-piece overview to navigate while retaining zoom, or use the page buttons and **Go to playhead**. Over the track list, the plain wheel scrolls the tracks. Hold a marquee near either horizontal edge of the piano roll to extend it while scrolling. Release once to select or rapidly extract the entire swept passage. Escape cancels the gesture without changing ownership. Time and pitch zoom plus the stopped playhead are retained when visiting the separation editor during the same import. Opening or resizing the pattern dock preserves the musical window. Selecting a match intentionally reveals its passage.

## What is kept, and what is not

| Data                                              | In a parts export                                            |
| ------------------------------------------------- | ------------------------------------------------------------ |
| Note ticks, lengths, pitch, velocity, channel     | Unchanged                                                    |
| Ticks per quarter, tempo changes, time signatures | Unchanged                                                    |
| Controllers, pitch bend, program, pressure        | Unchanged, on their own "Controllers" track per source track |
| Key signatures, lyrics, markers, text, SysEx      | Not exported                                                 |

**Controllers are not divided among your parts.** Sustain or pitch bend acts on a whole
channel, and the file does not say which of your parts it was meant for. Copying it to every
part or guessing would both change the music, so the events stay together on their original
channel. Notes also keep their original channel, so the events still act on them when
the file is played as a whole. To use a part alone in a DAW, copy the controllers it needs.
Playback inside the app does not apply controllers.

**Tracks are not tied to MIDI channels**, so you can have more than 16.

**A note nested inside another of the same pitch and channel** cannot be written exactly on one
MIDI track, because a note-off does not say which note it ends. Such a note goes to an extra
track named "(overlap 1)" next to its part, so neither length changes.

**Sessions** save your tracks, note ownership, visibility mode, arrangement height, mutes and destination. Solos, selection, rapid mode, track focus, ghost notes, the time/pitch viewport and undo history are transient. Reopening a session starts at the opening musical passage.

## How it is built

### Decisions

**Destination tracks are a layer beside voices, not a reuse of them.** A voice is the
separator's hypothesis: every note always has one, and a re-run replaces them all. A destination
track starts empty, may be polyphonic, and holds only what the musician confirmed. With
separate layers, neither workflow can disturb the other.

**The layer stores note ids only** ([partExtraction.ts](../src/domain/midi/partExtraction.ts)).
It holds no ticks, pitches or copies, so no extraction command is able to retime or duplicate
a note. A note has an owner or is absent from the map, so two owners cannot be represented.

**It shares the editor's document, undo stack, snapshots and sessions.** Extraction, voice and
note edits undo in the order they were made. Ownership is a map split into 256 buckets
([noteOwnership.ts](../src/domain/midi/noteOwnership.ts)), and a gesture copies only the buckets
it touches. The undo limit rose from 50 to 500 steps because rapid extraction makes one step per
gesture. This also applies to the separation editor, and long sessions there keep more memory.

**The workspace has its own roll** ([features/extraction](../src/features/extraction/)). The
existing `PianoRoll` assumes 4/4 when drawing its grid, redraws fully on each playhead tick and
does not skip notes outside the window. Changing that would have put the separation editor at
risk. The new roll reuses the existing pure modules, such as chord selection.

**Export reuses the Rust exporter and round-trip verifier.** `buildPartsExport` turns tracks
into a project with one voice per track, which the existing `export_midi` command writes.
No host command was added. The engine now also keeps non-note channel messages
([control_events.rs](../crates/voice-engine/src/midi/control_events.rs)). The corrected-voices
export drops them before calling the engine, so its output is unchanged.

**Comparison and extraction are not open together.** The button is unavailable while a
comparison is open. Side B starts with the extraction that side A has. Restoring a named
snapshot restores the extraction it was taken with, as one undoable step.

### Invariants

These hold after any sequence of commands, undo and redo. Seeded random sessions in
[partExtraction.test.ts](../src/domain/midi/partExtraction.test.ts) check them.

- Every note is unassigned or on exactly one track, and the groups add up to the whole file.
- Note content is the same object before and after any extraction command.
- Identical unisons stay separate notes.
- A command that changes nothing creates no undo step.
- A deleted track's id is never given to a new track.
- Deleted notes leave their track. A newly drawn note goes to the active track, or to
  Unassigned when there is none.

### Session format

A session with destination tracks is written as format 3, otherwise as format 2. An older build
can therefore still open any session that does not use extraction, and it refuses a format 3
file with an explanation rather than losing the tracks. Older sessions open here with every
note unassigned.

A session with a declared tonality, tonal regions, intentional notes or kept chord names is written
as format 4, with a `harmony` record beside `extraction`:

| Field         | Content                                                                               |
| ------------- | ------------------------------------------------------------------------------------- |
| `global`      | The declaration for the whole project, or `null`                                      |
| `regions`     | `{ id, startTick, endTick, tonality }`, half-open, in order; `tonality` may be `null` |
| `intentional` | `[note id, pitch class it was marked at]`                                             |
| `chords`      | `{ id, startTick, endTick, label }`                                                   |
| `nextNumber`  | The next free number for region and chord ids                                         |

A tonality is `{ tonic, mask, scale }`: a pitch class or `null`, a 12-bit set with bit 0 for C, and
the name of the scale. A session without the record opens with nothing declared. The file's key
signature and the chords read from the notes are never saved as declarations. A damaged region,
mark or chord is left out and costs nothing else.

In a damaged file, unknown note ids are ignored, a note claimed twice goes to the first track,
and an invalid colour is replaced.

### Tests

| Suite                                | Host                         | Covers                                                                          |
| ------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------- |
| Vitest                               | None                         | Ownership, random sessions, timeline, playback choice, export, sessions         |
| Cargo                                | Rust engine                  | Controllers, exporter                                                           |
| `e2e-browser/part-extraction.e2e.ts` | Real browser and Rust server | The whole workflow, export compared with the original by a separate MIDI reader |
| `e2e/part-extraction.e2e.ts`         | Mocked desktop host          | Coexistence with the separation editor                                          |

## Measured performance

Headless Chromium without a GPU, 1440×900, on one Windows development machine. Times run from
input to the next painted frame, so about 17 ms is the fastest a result can be. Each range
covers the medians of three runs.

| Action                   | 1,292 notes | 20,000 notes |
| ------------------------ | ----------- | ------------ |
| Open the workspace       | 30–41 ms    | 56–85 ms     |
| Scroll or zoom           | 17 ms       | 17 ms        |
| Box select               | 17–18 ms    | 30–33 ms     |
| One rapid extraction     | 18 ms       | 78–80 ms     |
| Extract everything       | 18–20 ms    | 98–102 ms    |
| Undo or redo one gesture | 18–19 ms    | 75–80 ms     |
| Start playback           | 109–134 ms  | 880–913 ms   |

In the 20,000-note file, starting playback takes almost a second, and the interface can pause for
about 0.2 seconds while it plays. An earlier run on the same machine was about twice as fast on
that file, so treat these as a guide rather than a limit.

## Known limits

- No listening test or native-window check has been done. Both are listed in
  [MANUAL_TEST_CASES.md](MANUAL_TEST_CASES.md).
- The roll does not scroll by itself when a drag reaches its edge. Use the wheel while dragging.
- Controllers are kept together rather than divided, and the events in the last row of the
  [table above](#what-is-kept-and-what-is-not) are lost.
- A session saved before this version holds no controllers. Import the MIDI file again to
  get them.

## Pattern discovery and E3

E2 uses the assignment-independent Rust timeline and stable note identities to
find related musical patterns across the complete piece. It creates a transient
proposal set outside `ExtractionState`, and acceptance invokes the existing
ownership command with a guard for confirmed ownership.

The [E2 guide](pattern-discovery.md) records algorithm choices, evaluation and
remaining limitations, and describes starting points for E3 reviewed batch
extraction.
