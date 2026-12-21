# Selection-based auditioning (W1.2) — design

Status: implemented 2026-12-20; musician listening acceptance pending.

## Intent

Manual testing of Split by length showed that refining a selection is fast, but the musician could
not _hear_ a selection on its own before deciding to extract it, so a muddy bass register or a
suspect harmony could not be traced to a source without making temporary tracks. This adds a
transient listening filter so that **Select → Refine → Audition → Correct → Extract** works
without touching the document. It is an early, narrow delivery of part of W3.

## Goals

- Three mutually exclusive modes in the persistent transport: **Normal** (N), **Selected only**
  (N ∩ S) and **Exclude selected** (N − S). N is what the existing _Listen to_ choice, track mute
  and solo already make eligible; S is the current selection.
- Switch modes, and change the selection, while the transport runs: the playhead never moves and
  notes audible both before and after are not retriggered.
- Non-destructive: no ownership, content, history, session, export or pattern-proposal effect.

## Non-goals / anti-goals

- No passage looping, waveform, note-content correction or other W3–W6 work.
- No generalised selection-filter framework and no second audio engine or transport.
- Selected only must never silently fall back to playing the whole piece.

## Approaches considered

1. Reuse `ListeningMode` "Selected notes" and add "All but selected". Smallest, but that mode
   deliberately ignores mute/solo and the transport restarts (a new attack on every sounding note)
   on every change, so live comparison would retrigger music.
2. Add the filter as another `PlaybackScope` on the source. Reschedules the whole document on each
   selection change.
3. **A separate audition state outside the source, applied by the engine (chosen).** The hook
   schedules all of N once; the engine keeps the run's notes with their node per note id and
   reconciles audibility in place (`PlaybackEngine.setAudible`). `sourceId` does not depend on the
   selection, so selecting never reschedules.

## Decisions

- Audition is local React state of the workspace. It resets to Normal on a new import, a reopened
  session and on leaving and re-entering the workspace (all remount it). It is never saved.
- "Listen to → Selected notes" is left unchanged (it ignores mute/solo and jumps the playhead to the
  selection). It is the older, coarser variant; consolidating it is a follow-up.
- Selected only with an empty selection is silent and says so; Exclude selected with an empty
  selection excludes nothing (it is N). When the transport is already running a mode change never
  stops it: it keeps running silently and the status explains why. Play and seek refuse to start
  when nothing would sound, with the reason.
- Pattern preview plays its own excerpt, so the control is disabled while it is active.
- Shortcuts `I` (isolate, Selected only) and `O` (omit, Exclude selected); each toggles back to
  Normal. They were free in the Part extraction group.
- No visual treatment of excluded notes on the roll this milestone, so nothing competes with
  ownership colours, the white selection highlight or teal pattern previews. The transport chip
  shows audible/eligible note counts.
- Playback never applied controllers (sustain, pitch bend, program), here or before, so there is no
  sustain state to carry across a mode change. Controllers act on a whole channel and cannot be
  split by note selection anyway.

## Seam limits (documented, not hidden)

- A note that becomes audible while it is sounding in the score enters _now_ with its remaining
  length and a **fresh attack**: a synthesized or sampled note cannot join mid-envelope. Piano
  samples restart from the sample's attack.
- Notes that stop being audible fade over about 15 ms. A flip-flop within that fade can briefly
  overlap a fading and a fresh instance of the same note.
- A note with under 30 ms left is not re-entered.
- Switching back to Normal creates nodes for every remaining note (the cost of one seek), not just
  the ones that changed.
- Extracting the selection clears it, so in Exclude selected the extracted notes immediately become
  audible again; in Selected only the transport falls silent.
