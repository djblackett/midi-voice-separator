# 1 · What is expensive about an intention?

[Study index](README.md) · [Prior art](02-precedents.md)

## The roll is exceptionally good at pointing

A note rectangle gives an address, two boundaries and an absolute height. To shorten one release against a recording, inspect a collision, move a pickup 12 ticks, or fix a selected drone by one semitone, the address is much of the answer. The roll also exposes the arbitrary noise, flams and shared attacks that a cleaned-up representation might wish away. Keep its time axis, original ticks, exact hit testing, unrestricted chromatic editing, undo and immediate path back from every abstraction.

The mismatch begins when the address is the _unknown_. Consider four requests.

| Intention                                                            | What the musician knows                   | Work pushed onto the musician                                                                                                             |
| -------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Keep the answer to the lead when it passes below the pad             | Who responds to whom                      | Trace a moving boundary through dense rectangles, remember the previous phrase and reconstruct a line after every mistaken turn           |
| Fix what is wrong in every return except the last                    | Which position within an idea matters     | Find each return, compute its transposition, distinguish local choices from mistakes and keep a mental checklist                          |
| Give the horns the guitar's anticipations but leave the players late | Which timing relationships belong to whom | Decompose performed ticks into an intended subdivision, ensemble displacement and residual expression, then put the numbers back together |
| Thin the chord until the lead can breathe                            | Which space should remain empty           | Translate an absence into specific notes to move or drop, then discover which other duties those notes performed                          |

Three costs recur. **Finding** means specifying membership. **Translation** means converting an intention into per-event changes. **Verification** means finding out what else changed. A gesture can save the first two while multiplying the third. A search returning 40 plausible hits may be worse than eight reliable jumps.

## The comparison deserves a competent editor

MIDI work already includes [event filters, grooves, aliases and programmable structures](02-precedents.md). In this repository an expert can box the low range, keep the lowest sounding line, remove short debris, play it alone and with the arrangement, then extract. They can follow one path, switch to subtract for a stroke, step back a rung, find similar passages or select one pitch throughout a part. [Current musical tools](../../musical-tools.md) and [workspace controls](../../reconstruction-workspace.md) give the baseline.

Two specific observations matter more than an imagined average user. In [manual Split by length testing](../../superpowers/specs/2026-12-20-selection-audition-design.md), fast visual refinement left the musician unable to check the result by ear before making a track. [W3.1 decisions](../DECISIONS.md) record requests around arrow editing and returning to the playback start. The latest branch also auditions the first onset after transposing. These are local reasons to shorten the distance between action and listening. They do not establish demand for a new view, a learned classifier or any of the following designs.

The [previous interaction report](../music-interaction-research/01-executive-report.md) proposed a grammar built around selection, listening and proposal state. The [visual study](../music-visualization-research/04-case-study-muddy-bass.md) already explores correspondence stacks and auditioning a suspect chord. This study asks what happens **before committing to one selection** and **after discovering that two selections are related**.

## Catalogue of six operations

| Design                                                                        | What the musician directly manipulates                             | Cost it could remove                       | Hardest objection                           |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------- |
| [A · Hear the disagreement](03-readings.md#a--hear-the-disagreement)          | What must be heard to distinguish two readings                     | Remembering and relocating a comparison    | A short excerpt can erase the clue          |
| [B · Teach a selection](03-readings.md#b--teach-a-selection)                  | Boundaries of an acceptable example, including irrelevant material | Repeated parameter guesses                 | A perfectly consistent rule can be wrong    |
| [C · Edit before deciding](03-readings.md#c--edit-before-deciding)            | Consequences shared across plausible parts                         | Premature voice labelling                  | Equal results may hide different intentions |
| [D · Carry a correction](04-transformations.md#d--carry-a-correction)         | One property at one position across a family of instances          | Manual translation and tracking exceptions | Widespread correlated damage                |
| [E · Borrow the syncopation](04-transformations.md#e--borrow-the-syncopation) | The boundary between written rhythm and performed timing           | Re-entering articulation and feel          | The split itself is an interpretation       |
| [F · Edit the empty space](04-transformations.md#f--edit-the-empty-space)     | An absence and the promises worth relaxing to achieve it           | Trial edits to discover conflicting duties | False authority over harmony                |

A and B adapt established comparison and demonstration techniques. D and E extend familiar linked editing and timing transfer. C and the negotiation in F are the more speculative combinations here. Their value depends on understanding, including the ability to predict a refusal. None carries a claim of priority.

## Count the work that remains

These are example traces from an already open passage. One invocation, click, completed stroke, held comparison or jump counts as one action. An action can hide many seconds of attention. Music, transport preparation and quality checks must be equivalent in a trial. Compare the shortest sensible baseline, including batching. These are arithmetic illustrations, with no timings inferred.

| Task                                     | Current trace                                                                                    | Proposed trace                                                 | Decision and error cost                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| A, two existing candidate sets           | Recall, solo and restart each, 6 actions if independent. A prepared loop may take just 2 toggles | Pair, compare, widen, 3                                        | One listening judgment remains. A prepared loop can win                                                |
| B, six affected bars                     | Six boxes plus six trims, 12. A good repeat search could do it in 2                              | Seed, mark one distractor, answer two probes, freeze, 5        | Replace six precise boundaries with two category judgments and a scan for misses                       |
| C, last attack only                      | Click and set velocity, 2                                                                        | Choose both paths, choose ending, set, accept, 4               | Slower on an obvious endpoint. Advantage needs a longer disputed selection or costly loss of place     |
| D, eight distant targets, two exceptions | Eight visits plus six picks and one grouped edit, 15                                             | Capture, mark slot, inspect eight rows, exclude two, apply, 13 | Only two actions saved if each row needs one visit. Benefit depends on seeing unchanged fields at once |
| E, four attacks, two displaced           | Select and nudge each displaced attack once, 4 with the perfect snap                             | Choose two spans, select property, inspect mapping, apply, 5   | Gains require larger groups or several distinct offsets. Incorrect registration shifts many events     |
| F, blocked voicing                       | Select, move, hear, undo twice, then select, move and hear, 11                                   | Sweep, pin, ask, compare two, relax, approve, 7                | More explicit reasoning. A player who sees the voicing immediately can finish in 3                     |

For a repeat family with N targets and E exceptions, compare N times the cost of locating and checking plus the cost of editing N−E targets against setup plus N reviews plus E exceptions plus rollback risk. If review takes as long as finding and editing, better retrieval alone cannot pay for setup. Record missed occurrences separately so stopping early never counts as efficiency.

## Expertise as a way to keep a question alive

Imagine a right hand tracing the line while the other hand holds the alternate reading. Releasing restores the same transport, scope and viewport. A short tap on a labelled control can latch it for one-handed use. An indicator names both the audible layer and the future action, such as **Hearing B · editing neither**. Optional shortcuts invoke the same commands as visible controls. Reserve no new global chords in a sketch. Respect text focus, existing Shift toggle, Alt subtraction and the Edit hold gesture. Blur, lost capture and Escape release temporary listening and never apply.

Teach one sequence in stages. Begin with a visible Compare button on an ordinary selection. Reveal the second set and the reason for the jump on demand. Later let the player repeat the same comparison at the next occurrence, or pin a question and swap just its source. The expert skill is knowing which cheap test will distinguish two musically consequential readings. Measure whether users spontaneously reuse that test on unfamiliar material after a break.

Composition example: ask for every return of a rising answer over a changed bass. Freeze two accepted examples, compare cadence positions, borrow the second answer's delay, then audition the link back to the next phrase. The repeated command should carry the operation, scope rule and preserved fields. It must show fresh targets before writing. Replaying yesterday's coordinates would sacrifice the very control the gesture was meant to give.
