# Reference audio (W4)

Attach the original recording of a piece and it plays from the same clock as the notes. You can line it
up, loop a passage, and switch between recording and MIDI with one key while you go on editing. The
recording is evidence: it is never a part, and it never changes a note, a track or a declared key. It
works from the first import, before any part exists. Design:
[W4 design](superpowers/specs/2026-12-23-w4-reference-audio-design.md).

## Quick start

1. Import the MIDI file and open **Part extraction**.
2. Press **Attach recording** on the transport row, or drop an audio file on the window.
3. Press **▾** beside the listening switch, then **Align…**, and **First sound = first note**. Fine-tune
   until attacks and notes agree, then press `Escape`.
4. Loop a passage and press `Space`. `A` switches between recording and MIDI while it plays.

A check of a doubtful bass line, without stopping: loop the bars, focus the bass (`F`), press `A` for the
recording, `A` again for the part, select the suspicious pitch, hear it against the recording (`I`, then
`Shift+A`), correct it, and press `A` once more.

## What you hear

| Switch        | Heard                                                                          | Key       |
| ------------- | ------------------------------------------------------------------------------ | --------- |
| **MIDI**      | The notes only                                                                 | `A`       |
| **Both**      | Recording and notes together; pressing the key again returns to the one before | `Shift+A` |
| **Recording** | The recording only                                                             | `A`       |

The switch says _which source_ you hear. _Which notes_ are heard stays with **Listen to**, mute, solo and
Normal / Selected only / Exclude selected. Together they give every combination: with **Both**, choose
**Assigned tracks only** to compare your reconstruction, **Unassigned only** for what is left, **Active track** for one
part, or **Selected only** for the notes in question.

- Switching changes two levels over 8 ms. The position, loop, mutes and selection stay as they are.
- The panel under **▾** has a level for each source. Alone, a source plays at its level. Together, each is
  halved, so that the sum of the two is never louder than the louder one can be alone. Nothing is
  normalized or limited, and a recording that is itself clipped stays so.
- With the recording audible, `Space` plays even where no note would sound.
- Clicking a note still plays that note, whatever the switch says.

## Waveform

The waveform lies between the ruler and the notes, on the same time axis, and stays there while one track
is focused. Click it to move the playhead. A drag does nothing, so it cannot be mistaken for a loop or a
shift. `B` shows or hides it. Drag its lower edge for another height, or double-click the edge to change
between compact and large. A very quiet recording is drawn larger, up to eight times; this does not change
its sound. If the roll is too low for it, the waveform is hidden and the panel says so.

## Alignment

**Align…** opens a strip above the waveform. Only while it is open does dragging move the recording.

- **Drag the waveform** to shift it (hold `Shift` for a tenth of the movement), or use −100 … +100 ms.
  With the waveform focused, `←`/`→` move by 1 ms and with `Shift` by 10 ms.
- **Starts at** takes an exact time. Negative values skip silence or an introduction.
- **First sound = first note** matches the two beginnings. It measures loudness only and does not listen
  to the music, so check the result.
- **+ Point at playhead** ties that place in the piece to that place in the recording. With a point
  selected, dragging and the buttons move only that point. Two points correct a recording that runs a
  little fast or slow; more follow one whose tempo wanders. Set the first near the beginning and the
  second near the end, and add others only where the two still part.
- Points stay in order, and between two points the recording must run at between half and double the speed
  of the score. A point that would break this is refused with the reason, or stops at the limit.
- **Step back** undoes alignment changes one by one, **Reset** removes them all. `Ctrl+Z` is for notes and
  leaves the alignment alone.

The notes are never retimed. A point keeps its musical position and its place in the recording; between
points, time follows the tempo map of the piece. The same mapping draws the waveform and plays the sound.

## Speed

At 50, 75 and 125% the recording keeps its pitch. This is also used at 100% wherever sync points
stretch the recording. Without them, 100% plays the decoded samples unaltered.

Stretched sound is computed ahead by a phase vocoder of our own. In tests with synthetic tones it kept
pitch within one cent. Drums and noisy sounds lose some sharpness, close low intervals lose up to 2.7 dB,
and 50% sounds more processed than 75%. Should the computation be impossible, the recording is **silent**
at that speed and the status line says why. It is never played at another pitch.

## Files

| Format                           | Read by the browser and the Windows app |
| -------------------------------- | --------------------------------------- |
| WAV, FLAC                        | yes                                     |
| MP3, M4A (AAC), Ogg Vorbis, Opus | yes                                     |
| AIFF, WMA and others             | no; convert to WAV or FLAC              |

The decoder is the one built into the webview. On Linux or macOS the app would use another webview, where
Ogg and Opus in particular may be missing; this was not tried. At most 512 MB and 30 minutes. A stereo
minute needs about 23 MB of memory while the project is open. Files with more than two channels are drawn
from the first two.

- **The session links to the file and never contains it**, and neither does the autosave. It saves the
  path, a path relative to the session, size, SHA-256, length and alignment. Your file is only ever read. Nothing
  is sent anywhere.
- **Portable projects:** keep the recording in the folder of the session, or below it. Then the two can be
  moved together.
- **Missing file:** everything else works and the alignment is kept. **Locate file…** points to it,
  **Try again** looks once more, for example after connecting a drive.
- **Changed file:** the app says so. A file of another length needs a look at its alignment.
- **Replace…** keeps the alignment if the new file is as long as the old one (within 0.1 s), otherwise it
  starts afresh and says so. If the new file cannot be used, the old one stays.
- **While a file is on its way**, the button says so and **Cancel** ends the wait. If you choose another
  file in the meantime, the one chosen last counts. A replacement does not stop you from aligning the
  recording you have; that work is kept if the new file has the same length.
- **Remove** takes the recording out of the session. **Bring back** undoes that until another project is
  opened. Attaching and removing are not in the undo history, which is for notes.
- In browser mode the file is copied into the local workspace folder, as MIDI files are, because a browser
  gives no paths. The same file is stored once. A session from another machine will ask for the file.

Saved with the session: the link, alignment, listening switch, both levels, and the waveform's height and
visibility. Only link and alignment count as unsaved changes. Sessions with a recording use format 5,
which older versions of the app refuse with a message; sessions without one are written as before, and
older sessions open unchanged.

## How it stays together

There is one clock, the audio clock. A run of the transport has one anchor, and every note and every piece
of the recording gets its start time from it. There is no second player whose position has to be
corrected, so there is nothing that could drift. Loop passes are computed from the same anchor and not from
the end of the pass before. A change to the notes reconciles the notes only; a new alignment replaces the
recording only, with a 3 ms crossfade.

At a loop edge the recording is faded over 3 ms, as notes are cut there. While the waveform is dragged or
an arrow key is held, the sound follows about seven times a second, and what sounded before goes on until
its successor is ready.

### Measurements

`e2e-browser/reference-audio.e2e.ts` captures what the page renders, sample by sample, in Chromium with the
real server. The recording has a burst exactly at each note's place. The figure is the greatest distance
between a burst and its note in the rendered sound.

| Situation                                                        | Greatest distance  |
| ---------------------------------------------------------------- | ------------------ |
| Start, seek, pause and resume, stop and start, with tempo change | 0.44 ms            |
| 16 passes of a loop, first to last                               | 0.44 ms, constant  |
| Aligned by first sound, by value, and after a step back          | 0.46 ms            |
| 3% slow recording corrected by two points                        | 0.38 ms            |
| 125% / 75% / 50% speed                                           | 0.2 / 1.3 / 3.1 ms |
| Every beat of the recording during 40 editing commands           | on its grid        |
| Start on a machine made 35 ms too slow: first beat / all later   | 29 ms late / 0.44  |
| MP3, FLAC, Opus, M4A / Ogg Vorbis, first sound of each burst     | 0.06 / 2.4 ms      |

About 0.4 ms of these is the attack of a note, which does not begin at full level. The Ogg figure is the
codec's smear before an attack and not a shift. These numbers say where sound lies in the rendered output:

- **Scheduling** is exact to the sample at unit speed. Sound is scheduled 25 ms ahead. If the computer is too
  busy for that when playback starts, the first moment is missing and the rest is in its place.
- **Output latency** of the sound card comes afterwards and is the same for recording and notes. It was not
  measured.
- **The playhead on screen** is redrawn 20 times a second, so it may be 50 ms behind the sound. It is not used
  to time anything.

### Performance

20,000 notes and a four-minute stereo recording, Windows 11, Chromium without GPU, nothing else running
(`e2e-browser/reference-performance.e2e.ts`).

| Operation                                                       | Time or load                           |
| --------------------------------------------------------------- | -------------------------------------- |
| Attach a 42 MB WAV: read, decode, measure                       | 1.4 s; Windows app 1.6 s               |
| Start / switch A/B / change speed, to the first change of sound | 8 / 9 / 3 ms                           |
| Move all notes / undo / focus / return, both playing            | 176 / 237 / 149 / 181 ms               |
| Main thread for a zoom step with / without the waveform         | 32 / 39 ms, no difference beyond noise |
| Main thread while playing: MIDI / both / both at 75%            | 6.3 / 6.1 / 6.5%                       |
| Memory: before / with recording / after 5 replacements          | 20 / 113 / 118 MB, constant            |

Without a recording, alternating runs of the H1 build and this one overlap in every operation of the
W2.5 and W3 benchmarks (start 3–4 and 3–5 ms, loop 9–10 and 11–13 ms, clearing a selection 104–109 and
99–107 ms, extracting half 69–81 and 73–78 ms).

## Limits

- One recording. The separation editor and the pattern preview play without it.
- No automatic alignment beyond the first sound, no tempo detection and no transcription.
- If the part of the app that stretches sound crashes, the recording stays silent at other speeds until the
  app is reloaded. The status line says so, and 100% goes on working.
- No editing, effects or export of audio, and no volume curve.
- How stretched sound, crossfades and loop edges _sound_ has not been judged by a listener, and no
  musician has used this yet. See the [manual protocol](MANUAL_TEST_CASES.md).

## Replacement and playback checks

The reconstruction workflow run compared a production frontend built from `cb43c35`
with the revised workspace. The 20,000-note Chromium test uses a four-minute stereo
fixture, forced garbage collection and five replacements. These timings describe the
automated fixture on Windows. Human listening and hardware latency are separate checks.

- On the base, one isolated run passed. Three subsequent runs failed. The original counter
  reached -7 once. The other two runs failed the memory check, finishing at 404 and 304 MB.
  The counter subtracted every ended notification from a count of started sources. The
  instrumented test now records repeated notifications separately, so a second callback
  cannot cancel another source. The final live count must still be zero.
- Three isolated runs of the revised probe found zero live sources and zero repeated ends
  across 50, 50 and 47 starts. Two failed the unchanged 25 MB growth limit (119 to 305 MB).
  One stayed at 119 MB. Timing of file replacement matters. When an old recording is still
  usable, the waveform remains up and the loading message checked by the benchmark can be
  absent throughout. Additional probes that observed replacement completing also saw high
  memory. The retained buffers need further investigation. No evidence pins the problem
  specifically on this milestone or on the previous integration.
- An earlier run failed waiting for the initial attachment to appear within five seconds.
  Under load, two loop comparisons and a recording alignment check failed. Running those
  cases again with the same thresholds passed. One isolated alignment run measured 0.38 ms
  through two points. In the continuous recording check, switching to Mix + Selection,
  editing ownership, pasting and undoing produced no measurable beat shift.
- For the three isolated runs, the median response to starting was 5 to 10 ms, switching
  was 7 to 10 ms and changing speed was 2 to 5 ms. These measure the first Web Audio
  command, not speaker output. A playback check of the loop compares the upcoming notes
  against the first pass clock while the selection filter changes.

Reproduce with `npm run test:browser -- reference-performance --repeat-each=3` on an idle
machine. Use `npm run test:browser -- fragment selection-audition passage-loop reference-audio`
for the editing and scheduling scenarios.
