# W3 passage listening and looping: design

**Why.** Reconstruction is mostly listening to the same few bars again and again while changing what
is heard and which notes are selected, owned and edited. Before W3 every pass, note edit or mix
change restarted playback, the reconstruction workspace had no loop, and dense passages could not
be slowed down. The aim is that the passage keeps going while the musician works on it.

**Not in scope.** Separation heuristics, harmonic analysis, audio transcription, DAW features.

## What already existed

- The separation editor had a loop region and an on/off flag, both saved in the session
  (`loopRegion`, `loopEnabled`). Its wrap was a 50 ms UI timer that stopped and restarted playback,
  so every pass was up to 50 ms late and the delay added up.
- `PlaybackEngine` scheduled three seconds ahead and could change audibility in place. Any other
  change (note edit, ownership, mix, loop) stopped everything and restarted from a playhead value up
  to 50 ms old.

## Loop region

- **One loop, not two.** The reconstruction workspace uses the application's existing region and
  flag. Both editors, the focused track and saved sessions therefore share it, and no view change
  can redefine it. A new import clears it, because it belongs to the piece.
- A loop says only _when_ playback happens. It never touches selection, visibility, ownership, mute
  or the audition mode, and none of them touch it.
- Not undoable. It does not mark a session unsaved, as before.
- Playback speed and the loop-fit choice are audition preferences. They last while the file is open
  and are not saved.

## Boundaries

The region is half-open: `[start, end)`.

| Note                                | In every pass                                                         |
| ----------------------------------- | --------------------------------------------------------------------- |
| Starts before, sounds into the loop | Enters at the loop start with a fresh attack and its remaining length |
| Starts inside, ends after           | Starts on time and is released at the loop end                        |
| Spans the whole loop                | Enters at the start, is released at the end                           |
| Starts exactly at the end           | Not played                                                            |
| Ends exactly at the start           | Not played                                                            |

A note that overlaps an edge by less than 30 ms is left out: transcribed notes seldom sit exactly on the
beat, and the sliver would click in every pass.

A loop shorter than 50 ms of real time repeats every 50 ms, with silence after its end, so a tiny
region cannot create unbounded audio nodes.

## Scheduler

The engine keeps the score in seconds of the tempo map and one anchor: the audio-clock time that
corresponds to one score position. The time of any note in pass _k_ is

    anchorTime + (noteStart + k × period − anchorPosition) / speed

It is computed from the anchor every time and never accumulated, so passes cannot drift, and tempo
changes are already inside `noteStart`. The playhead is the inverse of the same formula.

Every live change (audition, mute, solo, source, ownership, note edits, loop bounds, loop on/off,
speed, instrument) goes through one operation, **reconcile**: work out what should sound from now to
the end of the lookahead, keep each audio node that already does it, change the release time of a
sounding node whose end moved, and cut or add the rest. A note that is right before and after gets no
gap and no second attack. Nothing waits for the lookahead horizon.

A sounding note whose owner changes keeps its old timbre until it ends. Striking it again would put a
glitch into every extraction. Notes that have not started take the new timbre.

## Transport

- Play inside the loop continues from the playhead. Play outside it starts at the loop start.
- While playing, turning the loop on, or changing it so the playhead is outside, jumps to its start.
  Turning it off continues past the end.
- A ruler click moves the playhead. While a loop plays, a click outside it goes to its start.
- Stop returns to the loop start when looping, otherwise to the beginning.
- **Shift+Space** restarts: from the loop start, or without a loop from where Play last began.
- While a loop plays the view never turns the page. Starting with the loop off screen reveals it.

## Interface

- Ruler: click seeks, drag makes a loop, the strip at the top of the loop moves it, its two brackets
  resize it. Drags snap to beats, or to bars when beats are too close; Alt is exact. The brackets
  take arrow keys when reached with Tab.
- `C` toggles the loop. `Shift+C` loops the selection, widened to whole beats by default. The loop
  menu offers exact, whole beats, whole bars and one extra bar each side. The last choice is used by
  `Shift+C`. For beats and bars, a note that only leans over a line (rings under a 16th past it, or
  starts under a 64th before it) does not add a beat or bar. The first scenario test showed why: a
  chord ringing 90 ticks over the bar line doubled the loop.
- `<` and `>` step the speed through 50, 75, 100 and 125%.
- An active loop dims what is outside it, across the lanes and the roll. A loop that is off is only
  an outline in the ruler.

## Approaches considered

1. **Analytic passes with reconcile (chosen).** One formula for time, one path for change.
2. Schedule the next pass before this one ends and restart on every other change. Smaller, but edits,
   speed and loop changes would still interrupt the passage, which is what W3 is meant to remove.
3. Render the passage to an audio buffer and loop that. Sample-exact, but every change of what is
   audible means rendering again, and slowing it down would need a second render.

## Review

A separate pass over the finished code, by its author, covered timing, stale events, boundaries,
focus, pointer conflicts and resource growth. What it changed:

- A pattern preview plays once and ignores the loop, but the transport still showed the loop as
  active. It is now shown as waiting.
- Live re-voicing struck sounding notes again on every extraction (see Scheduler).
- "Whole bars" swallowed a bar for a chord that merely rang over the line (see Interface).
- The amber band hid tempo marks, and the transport took a second row at 1280 px.

The scheduler had been tested only with changes someone thought of, so random editing sessions are now
compared with an independent model. Three faults put in on purpose were each detected.
