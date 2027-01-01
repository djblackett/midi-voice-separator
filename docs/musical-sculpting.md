# Stretch time (experimental)

Take hold of one moment in a passage and move it. The notes around it give way, between moments that
stay where they are, and you can listen while you do it. Nothing in your project changes until you
apply it.

It moves notes. It does not touch the tempo, the bars or any note you did not select.

- [Use it](#use-it)
- [Judge it on your own music](sculpting-evaluation.md)
- [Limits](#limits)
- [How it is built](#how-it-is-built), for developers
- [Measurements](#measurements)

## Use it

**Switch it on once:** open **Evaluate** and tick **Offer tools that are not proven yet**. A
**Stretch…** button appears beside the selection actions.

1. Select the notes of a passage, for example two bars of the melody. Only these can change, so an
   accompaniment you leave out keeps time.
2. Press `Shift+T` or **Stretch…**.
3. Drag any note earlier or later. Its start follows your pointer, in steps of the **Snap** setting; hold
   `Alt` for free movement. The notes on both sides spread out or close up. Faint notes show where
   everything was.
4. Drag another note if you like. A moment you have moved stays where you put it.
5. Press `C` to loop the bars around the change, and hold `Shift+O` to hear the original.
6. Press `Enter` to apply, or `Esc` to leave everything as it was.

Applying is one step for Ctrl+Z. If you left with `Esc` by mistake, `Shift+T` on the same notes brings
your work back, as long as you have not edited in between.

### Keep something in place

A note has a start and an end, and you can hold either one.

| To keep                              | Do this                                          | What it means                                                                       |
| ------------------------------------ | ------------------------------------------------ | ----------------------------------------------------------------------------------- |
| When a note starts                   | Click its left half                              | Everything starting there stays, and nothing moves across it. Its length may change |
| When a note ends                     | Click its right half                             | Only that end stays. Other notes may still move past it, as over a pedal note       |
| The whole note                       | Click both halves, or **Whole** in the strip     | It does not change at all                                                           |
| A time, whether or not it has a note | Click the green rail above the notes             | A wall: nothing moves across it                                                     |
| The start and end of the passage     | Nothing. They stay unless you drag their handles | Drag the last handle to stretch the whole passage                                   |

White brackets on a note, and white squares on the rail, mark what is held. Click again to let go.
Changes of tempo or meter inside the passage are held for you when there are four or fewer.

When something held is in the way, the drag stops there, the obstacle turns red, and the strip says
what it is. Nothing you hold is ever moved to make room.

### Lengths

**Lengths follow** lets each end move with the time around it, so a legato line stays legato. **Keep lengths** gives every
note the length it had, which suits short, even notes, and can leave gaps or overlaps. The strip warns
of new overlaps on one pitch.

### Keys while the tool is open

| Keys                     | What they do                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `←` `→`                  | Move the chosen moment by one snap step; with `Shift`, by one tick           |
| `↑` `↓`                  | Choose the previous or next handle                                           |
| `Delete`                 | Let the chosen moment go back between its neighbours                         |
| `C`                      | Loop the bars around the change. Your own loop is kept, and comes back after |
| `Shift+O`                | The original: hold it, or tap to stay on it until the next tap               |
| `Ctrl+Z`, `Ctrl+Shift+Z` | Step back and forward within the tool                                        |
| `Enter`, `Esc`           | Apply, or leave                                                              |

**Moved** in the strip takes an exact number of ticks. Play, speed, zoom, mute and listening modes work as
usual. Other editing keys wait until you have finished.

## Limits

- It spreads time evenly between two held moments, so the speed changes abruptly at a moment you moved.
  With large moves that can be heard. See [the comparison](#straight-or-eased).
- It does not know a grace note, a roll or a trill. Notes struck almost together (within a 64th) keep
  their spread. A longer roll is stretched along with everything else.
- Two notes never end up at the same start if they had different ones, and a stretch of time can't be
  squeezed below a fifth of its length.
- Listening to **Imported reference** plays the file as imported, without the preview.
- The **Undo** button steps back inside the tool while it is open.
- Work in progress is not saved with the session. Leaving the workspace, or opening another file, drops it.
- It moves notes to where you hear them. If the notes are right and the bars are wrong, this is the wrong
  tool, and nothing here fixes that yet.

## How it is built

Design and reasons: [specification](superpowers/specs/2027-01-01-musical-sculpting-pinned-stretch-design.md).

| Part                                             | Knows                                                                                   |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `sculpting/pinnedStretch.ts`                     | The passage, anchors, limits, and every note's resulting time. Pure                     |
| `sculpting/sculptSession.ts`                     | The notes it began from, its steps, whether it is still valid. Nothing about stretching |
| `sculpting/useStretchTool.ts`                    | The open tool in React: preview, original, loop, keys                                   |
| `sculpting/StretchOverlay.tsx`, `drawStretch.ts` | Handles and proposed notes, on a layer over the roll                                    |
| `sculpting/StretchStrip.tsx`                     | The line of controls                                                                    |
| `setNoteTimes` (domain and editor command)       | Gives many notes their own times, all or none, as one history entry                     |

Rules that keep a preview a preview:

- The proposal is a map from note id to new time. It is never written to the document or to a session.
- It is tied to the identity of `project.notes`. Any other change to the notes closes the tool.
- Playback gets the same notes with other times through `PlaybackEngine.update`. Hearing the original
  swaps the map for an empty one. Neither starts or stops the transport, or touches a recording.
- The tool's loop overrides the musician's (`toolLoop`) and never writes it.
- A drag resolves from its starting state and the pointer's place, never from the last frame, so the same
  gesture gives the same result and letting go gives what was shown.
- `Enter` is the tool's only while it is open (`requiresSculpting`), and never on a button reached with
  the keyboard.

### What another tool could reuse

Ready as they are: `SculptSession<Proposal>`; `setNoteTimes`; `applyTimes` and the way the workspace feeds
it to playback; the `reshaping` input of the roll, which draws originals faint; `stepProposal` and
`sculpting` on the workspace handle; the loop override; the strip and layer layout.

Stretch-only for now: `useStretchTool` mixes the shell with stretch commands. Split it when a second tool
exists and shows where the line is, not before. What each idea in the brief would still need:

| Idea                             | Reuses                              | Missing                                                                                    |
| -------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| Bend the bars to the notes       | The anchors, read the other way     | A tempo-map edit command. The best candidate for the next step                             |
| Proportional pitch, contour      | Session, preview, held notes        | A proposal that carries pitch, and a command that sets many pitches                        |
| Expression brushes               | Session, original, loop             | Velocity in the proposal; a stroke instead of anchors                                      |
| Rhythmic redistribution          | All of it                           | Only a different rule for the times between anchors                                        |
| Carrying a correction to repeats | `setNoteTimes`, Find similar        | Matching anchors between copies, and review of each copy (the Workbench has one for pitch) |
| Voice leading, influence regions | Session, problems that name a cause | Its own solver. The one here handles one dimension                                         |
| Competing readings               | Session                             | One proposal per reading, side by side                                                     |

## Measurements

### Straight or eased

Two bars at 120 bpm in eighth notes, one moment moved, edges held. Straight is what the tool does. Eased
is a monotone cubic that keeps the written speed at the edges. The differences are calculated, not
judged by ear.

| Middle moved by | Most any note differs | Eighth lengths, straight | Eighth lengths, eased |
| --------------- | --------------------- | ------------------------ | --------------------- |
| a 32nd          | 6 ms                  | 0.97–1.03                | 0.95–1.05             |
| a 16th          | 13 ms                 | 0.94–1.06                | 0.91–1.09             |
| an eighth       | 28 ms                 | 0.88–1.13                | 0.82–1.19             |
| a quarter       | 64 ms                 | 0.75–1.25                | 0.64–1.39             |

Off-centre moments differ more, up to 24 ms for a 16th. Easing removes the sudden change of speed: for an
eighth, the largest step between neighbouring notes falls from 28% to 9%. In exchange it distorts single
notes more, reaches its limit after 1,125 ticks instead of 1,540, and lets a pair of moved handles disturb
the time between them. For the small corrections this tool is meant for, the two are close. Straight is
easier to predict, so it stays until someone listening prefers the other.

### Speed

`e2e-browser/stretch-performance.e2e.ts`, run alone on the development machine (Windows, 20 threads,
Chromium without GPU). 20,000 notes in the piece, 120 pointer moves back and forth.

| Dragging                       | Pointer to painted frame, median (95%) | Frames      |
| ------------------------------ | -------------------------------------- | ----------- |
| 273 notes in two bars, stopped | 24 ms (33)                             | 60 a second |
| 273 notes in two bars, looping | 24 ms (34)                             | 60 a second |
| All 20,000 notes at once       | 35 ms (46)                             | 60 a second |

Earlier runs gave 26 ms for two bars and 43 to 47 ms for the whole piece.
Opening the tool on two bars took 40 to 95 ms. Up to one frame of each figure is the wait for the next
screen refresh. Sound follows a drag ten times a second. Applying all 20,000 notes took 0.8 to 1.3
seconds. One pause of 200 to 250 ms appeared shortly after import, in the first drag only.

Input latency here starts at the browser's event. Mouse, screen and audio device add their own.
