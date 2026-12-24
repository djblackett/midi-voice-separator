# W4 synchronized reference audio: design

Status: implemented on `feat/w4-reference-audio`, from H1 (`5150baf`). Usage, measurements and limits:
[Reference audio](../../reference-audio.md).

## Purpose

A musician reconstructs parts from an imperfect transcription and needs to hear, all the time, what the
original recording does. W4 puts the recording under the same transport as the notes: attach it to a
fresh import, line it up, loop a passage, and switch between recording and MIDI with one key while
editing. The recording is evidence. It is never a part, and it never changes a note.

## Decisions

1. **One clock, one anchor.** The existing `PlaybackEngine` ties score seconds to the audio clock with one
   anchor per run. The recording is scheduled from the same anchor, by the same functions, in the same
   `AudioContext`. No timer compares two players, so nothing can drift.
2. **One mapping.** `ReferenceMap` is a monotonic, piecewise linear function from score seconds to recording
   seconds. The waveform, the scheduler, the sync points and the status texts all use it.
3. **Alignment is an offset or sync points.** Without points the recording is shifted by an offset. A sync
   point ties a tick to a place in the recording. One point is an offset, two are an offset and a time
   scale, more follow a drifting tempo. Points must stay in order, and each stretch between them must run
   at between half and double speed. A change that breaks this is refused with the reason.
4. **Points hold ticks.** Between points the mapping is linear in _score seconds_, so tempo changes inside a
   stretch count. Under another tempo map a point keeps its musical position and its place in the
   recording, and only what lies between points is interpolated afresh. Notes are never retimed.
5. **The recording plays unaltered at unit speed.** A decoded buffer is played by one source node per pass.
   Only when speed or time scale differ from 1 does it go through the stretcher.
6. **Slower means slower, not lower.** Our own phase vocoder (`timeStretch.ts`, about 300 lines, no
   dependency) runs in a worker, ahead of the playhead. If it cannot run, the recording is silent at that
   speed and says so. It is never played at another pitch.
7. **A/B is a gain change.** `MIDI`, `Both` and `Recording` ramp two buses. Both sources stay scheduled
   while silent, so switching keeps the loop, position, selection and mix, and nothing restarts.
8. **Combining cannot clip by itself.** Alone, a source plays at its own level. With both audible each is
   halved. There is no limiter or normalization.
9. **Which MIDI is heard stays where it was.** Listen to, mute, solo and Normal / Selected only / Exclude
   selected are untouched. The new switch only decides which of the two sources is audible.
10. **The session links to the file.** It stores the path, a path relative to the session, size, SHA-256 and
    the alignment. It never stores audio, decoded samples or peaks; nor does the autosave. A missing file
    leaves everything else working and the alignment kept.
11. **Listening setup, not document.** Attaching, removing and aligning are not in the undo history, which
    is for notes. Alignment has its own step back, and a removed recording can be brought back.
12. **The recording belongs to the application, not to the workspace component**, so visiting the separation
    editor does not decode it again. Every load carries a number, and a result that arrives late is dropped.

## Structure

- `src/domain/audio/referenceAlignment.ts`: alignment, sync points, the mapping. Pure.
- `src/features/reference-audio/`: `timeStretch.ts`, `stretchWorker.ts`, `stretchRenderer.ts`;
  `referenceVoice.ts` (the recording's scheduler, driven by the playback engine); `recordingAnalysis.ts`
  (peaks, attacks, first sound), `WaveformLane.tsx`; `referenceLoader.ts` (loading states, outside React); `RecordingControls.tsx`,
  `AlignStrip.tsx`; `referenceLink.ts` (what is saved).
- `crates/voice-engine/src/operations/reference_audio.rs`: finding and reading the file, for both hosts.

## Alternatives not taken

- _An `<audio>` element with `preservesPitch`_: simplest, but it has its own clock and cannot be started
  or looped at an exact time. It would need the periodic correction that decision 1 excludes.
- _A stretching library_: SoundTouch (LGPL) and Rubber Band (GPL) have unsuitable licences for a bundled
  application. Signalsmith Stretch (MIT) is good, but is a WebAssembly audio worklet with its own latency
  and transport to reconcile with ours. Rendering ahead with a pure function is easier to test.
- _Changing `playbackRate`_: shifts the pitch, which defeats the purpose.
- _Copying the recording into the project or embedding it_: silently duplicates large files.
- _Decoding in Rust_: WebView2 and Chromium share a decoder that reads every requested format, so a second
  one adds dependencies without adding formats.
- _A lane in the arrangement_: it would vanish in a focused track, where the comparison matters most.

## Out of scope

Automatic alignment beyond matching the first sound to the first note, several recordings, and the
recording in the separation editor. `ReferenceSource` is a plain value, so further stems could be added
as further voices on the same run.
