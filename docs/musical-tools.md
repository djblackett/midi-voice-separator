# Musical tools in the reconstruction workspace

How to choose notes by what they are in the music, find structure, take suggestions, and record
which tools help. For musicians; keys are listed in [keyboard shortcuts](keyboard-shortcuts.md).

Every tool ends in an ordinary selection, or in a suggestion you accept or dismiss. Nothing changes
a track until you press Extract, Move, or a button that names the track. Selecting is never an undo
step; `Ctrl+Shift+D` brings back the selection before the last one.

## Where each tool is

| To do this                                                    | Go here                                                   |
| ------------------------------------------------------------- | --------------------------------------------------------- |
| Lasso, brush, connected notes, follow a line                  | Buttons left of the roll, or `Z` then `L`, `B`, `W`, `F`  |
| Start a new selection, add, remove, keep common notes         | Buttons below them, or `Z` then `1`, `2`, `3`, `4`        |
| Select a chord, line, arpeggio, bar, the same notes elsewhere | Right-click a note, or **Select… Z**                      |
| Grow the selection, and go back                               | **+** and **−** beside "Grow", or `Shift+E` and `Shift+Z` |
| Keep only the highest or lowest line                          | `Z` then `U` or `D`                                       |
| Find notes by pitch, bar, length, velocity, channel or scale  | `Z` then `Q`                                              |
| Find motifs, ostinatos, arpeggios, keys and chords            | **Structure**, or `Shift+K`                               |
| See where unassigned notes could go                           | **Suggest**, or `Shift+J`                                 |
| Rate the tools; try experimental ones                         | **Evaluate**, or `Ctrl+K` and type "evaluate"             |
| Find a passage again, also transposed or varied               | Select 3 to 64 notes, **Find similar**                    |

## A first pass over a part

1. Drag a box over a few bars of the low register.
2. `Z`, then `D`: keep the lowest sounding line. Notes that would go are struck out. Press **Keep**.
3. `.` keeps the long notes, if short stray notes came along.
4. Add a missed note with `Ctrl`-click; take one out with `Shift`-click.
5. `I` plays only the selection. `I` again returns to everything.
6. `Z`, then `E`: add the same notes in other bars.
7. `X` moves the selection to the destination track, `Shift+N` makes a new track of it.
8. **Suggest** then lists the bars that repeat what the track now holds.

## Choosing notes on the roll

**Connected notes** (the wand) takes everything it can reach through close pitches and short gaps, so
it can spread into another part. **Follow line** takes one note after another, always the nearest
pitch. Both show what they would take while you point. `{` and `}` change how far they reach, or the
size of the brush. After a click, changing the reach changes the selection you just made.

**New**, **+**, **−** and **∩** decide what a tool does with the selection you have. Holding `Ctrl`
adds on a drag, `Shift` toggles a box (adds with other tools) and `Alt` removes for one gesture, whatever the button says. If the notes to keep in
common are none, the selection stays as it was.

**Together** sets how far apart two starts or ends may be to count as one moment. Raise it for loosely
timed transcriptions.

**Highest and lowest sounding line** follow the outermost note at every moment. **Highest and lowest
note of each onset** (in **Refine…**) only compare notes that start together. The difference shows
where a long note is held over shorter ones. The setting beside it says how much of its length a note
must be outermost.

Tools reach only the notes you can select: in a focused track, only that track; never ghost notes.
`Escape` ends a drag, then clears the selection, then returns to the box.

## Structure

1. Choose what to analyse, then **Analyse**.
2. Switch off the kinds you don't need. **◧** marks all of one kind on the roll.
3. Click an entry to see its first place. **‹** and **›** go through the others.
4. **Hear** plays only those notes. **Select** and **Select all** make a selection of them.
   **Evidence** shows what speaks for and against, and other readings.

**Analyse** and **List results** are different. **Analyse only…** gives the engine just those notes, and
it can hear them differently. **List results** shortens the list of an analysis already made.

Analyse **one track or a selection** to find motifs. In a full mixture the search is easily led from
one part into another and misses them; for example, it misses the six-note motif of our test piece
in the whole piece and finds it in a selection of the upper register. Keys and chords are read best
from the **whole piece**.

Changing a note withdraws the result, since it may no longer be true. Moving notes between tracks
does not. **Lines** joins the notes of your tracks, or of the automatic voices, to show how each moves.

## Suggestions

They concern unassigned notes only and never take a note from a track.

- **Same as a track elsewhere**: bars that repeat what a track already plays.
- **Continuing a track**: runs the separator again with your tracks held fixed. What it would add to
  a track is offered as more of it. Run it again after changing the tracks.
- **Automatic voices**: what is left of each voice from the import, as a starting point.
- **Arpeggios**: detected figures, by chord.

**Select** opens a suggestion for correction before you move anything. **Move to…** is one undo step.

## Experimental tools

Off until you tick **Offer tools that are not proven yet** in the **Evaluate** panel.

- **Move by scale steps** moves the selection within the key you declared (`Y`). Thirds stay thirds
  of the key. A note outside the scale keeps its alteration.
- **Compare repeats** lists notes that are a semitone off in most other places of the same passage.
  It can't know whether that is an error or a variation. **Hear here** and **Hear** the other place
  before you choose **Keep** or **Change**. Use loose timing for a freely played recording.
- **Stretch time** (`Shift+T`) moves one moment of the selected passage while the notes around it give
  way, with a preview you can hear. See [its guide](musical-sculpting.md) and
  [how to judge it](sculpting-evaluation.md).

## Evaluating the tools on real music

Automatic tests show that the tools do what they say. Only you can show whether that helps. The
**Evaluate** panel keeps a record for this. It is off at first, stays on this computer, and holds note
ids and a fingerprint of the notes, but no file name, track name or audio.

1. Choose a real, imperfect, polyphonic transcription, such as a Melodyne export. Work on one
   section of 8 to 16 bars, so you know what the right answer is.
2. In **Evaluate**, tick **Record tool runs**. A line appears below the roll.
3. Work as usual, and try a tool where you would otherwise select by hand. Then rate it in that line:
   - **Correct?** compares the result with the notes you wanted.
   - **Helpful?** asks whether it saved work. A wrong result can save work, and a right one may not.
   - The comment is for what it took or missed: "ran into the pad", "lost the last bar".
4. Which found notes you moved, and which you added or left out, is noted by itself. An unrated run
   is replaced when you try the same thing again with another setting.
5. Afterwards, **Save as file…** writes all runs with a count for each tool.

Useful questions for one session:

| Try                                             | On                                     | Look for                                          |
| ----------------------------------------------- | -------------------------------------- | ------------------------------------------------- |
| Follow line and Connected notes                 | A melody crossing another part         | Where it leaves the melody, and at which reach    |
| Lowest sounding line                            | A bass with gaps                       | Inner notes that slip in                          |
| Same notes in other bars, against Find similar  | A riff with small transcription errors | Which finds more, and which needs less correction |
| Structure on one track, then on the whole piece | A track you have finished              | Motifs you know are there                         |
| Same as a track elsewhere                       | A track holding one bar of an ostinato | Bars it leaves out                                |
| Continuing a track                              | Two tracks, a quarter of the way done  | Notes it adds that you would have                 |
| Compare repeats                                 | A chorus that returns                  | How many are errors, and how many variations      |

Five rated runs of one tool on one song say something about that song, not about the tool. Try three
different kinds of music before you drop a tool or rely on it.

## Limits and speed

Measured in Chromium on the development computer, on random notes denser than music:

| Notes   | Selecting, marking, opening a panel | Longest frame while playing        | Structure                             | Separator run | Compare repeats  |
| ------- | ----------------------------------- | ---------------------------------- | ------------------------------------- | ------------- | ---------------- |
| 20,000  | 39 to 99 ms                         | 19 ms brushing, 31 ms analysing    | 0.3 s                                 | 0.8 s         | 0.3 s            |
| 100,000 | 77 to 250 ms, suggestions 1.2 s     | 1 s at the start of a brush stroke | 1 s, without harmony (50,000 at most) | 2.9 s         | Refused (30,000) |

The arpeggio condition in the rule strip takes longest: about 0.4 s for 20,000 such notes, once.
Cancelling an analysis takes about 0.1 s. A separator run can't be stopped halfway; its answer is ignored.
