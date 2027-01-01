# 3 · Working with more than one reading

[Study index](README.md) · [Interactive crossing](crossing.html) · [Wireframes](05-workbench.md) · [Engineering boundaries](06-feasibility.md) · [Trials](07-trials.md)

All gestures below are proposed. A reading is a claim about existing note IDs. It can be incomplete. A listening choice neither selects nor assigns. A frozen result is explicitly passed to an ordinary selection or guarded edit. Changes to the input invalidate pending writes.

## A · Hear the disagreement

**“Does the lead fall through the inner voice, or turn back?”** A full-mix A/B may be useless. Here are two synthetic monophonic streams sampled together at eight successive eighth notes. Each attack lasts three quarters of its slot. For the diagnostic example both streams use identical sound, level and articulation.

| Attack               | 1   | 2   | 3   | 4   | 5   | 6   | 7   | 8   |
| -------------------- | --- | --- | --- | --- | --- | --- | --- | --- |
| Stream x, MIDI pitch | 76  | 74  | 72  | 71  | 69  | 71  | 74  | 76  |
| Stream y             | 64  | 65  | 69  | 72  | 74  | 68  | 65  | 64  |
| Lead in A            | x   | x   | x   | x   | x   | x   | x   | x   |
| Lead in B            | x   | x   | x   | y   | y   | x   | x   | x   |

The inner part takes the complement. At attack 4 the lead can reach 71 or repeat 72. At 5 it can reach 69 or 74. The audible event multiset of the full arrangement is identical under exchange. No amount of full-mix toggling can recover the owner from this rendering. A solo exposes the _consequence_ of the choice. It cannot prove which player produced the recording.

**Sequence**

1. Pin the line reached by Follow as A. Correct two events in an independent scratch selection, or take a competing proposal as B. Press Compare. The roll stays centred on the same ticks, with a brace over 4–5. Show “Same events in mix · different lead at 4–5”. State whether instruments or routing would change this conclusion.
2. Tap the brace. Play 3–6 twice at identical rate with the same pickup, once per lead. Hold the other reading for the next pass, release to return. A visible A/B switch provides the same choice. Keep a fixed instrument and gain. A reference pass plays the same score window under the existing alignment. Never splice the recording into a purported isolated source.
3. Drag the brace out to 1–8 for approach and resolution. A context control switches between lead, remainder and normal arrangement. If only pitch or duration changed, offer the actual before and after, with sustained notes carried in. If only ownership changed, label a role-specific rendering explicitly.
4. Keep A as a selection, keep B, or mark undecided and return. Retaining a candidate never acquires a track. Cancel returns to the starting playhead if stopped, or to the prior running listening scope at the current transport position.

**How to choose the excerpt.** Compare rendered event fields as well as IDs. A moved note contributes both old and new intervals. For an ownership swap compare role projections, including the complements. Group adjacent differences, include one unchanged attack on each side where possible, preserve tails, then offer the whole phrase. A pair with different tempi needs an explicit common score anchor or separate labelled replays. Rank by whether the requested action changes, then by proximity to the playhead. Do not claim the shortest mathematical difference is perceptually sufficient.

**Failure and recovery.** A cropped window can suggest the wrong pickup. Count decisions that reverse after expansion. Show cut ties and provide a one-action return to full context. A phase jump or level cue can give away the candidate. Queue changes at the next boundary with a visible pending label, cancel pending switches on stop, and use matched null pairs in trials. No output device leaves the diff, event table and manual selection available.

**What is different.** Existing solo/exclude, loops and seed/match audition already answer many questions. The new work is detecting an uninformative comparison and routing the musician to one that can reveal the distinction. First prototype with two hand-authored lists. General preview of changed pitches needs a transient alternative schedule. [Audit A](06-feasibility.md) distinguishes the two.

## B · Teach a selection

**“Find the recurring broken accompaniment even when the singer interrupts it. A rising scale in the lead is irrelevant.”** Today the musician can lasso a clean group, use Connected or Follow, find repeats, restrict the register and remove intruders. Raising tolerance to catch the last return can also admit the lead. The new object is an editable rule with examples, counterexamples and an explicit scope.

**A controlled demonstration.** Start from six attacks with relative pitches 0, 4, 7, 0, 4, 7 at consecutive eighths. Pin four test windows, each already reduced to a proposed strand. The tiny rule set is deliberately visible.

| Window | Description                 | Same intervals | Same direction of motion | Same attack spacing |
| ------ | --------------------------- | -------------- | ------------------------ | ------------------- |
| P      | 60 64 67 60 64 67, eighths  | yes            | yes                      | yes                 |
| Q      | 62 65 69 62 65 69, eighths  | no             | yes                      | yes                 |
| R      | 60 62 64 65 67 69, eighths  | no             | no                       | yes                 |
| S      | 65 69 72 65 69 72, quarters | yes            | yes                      | no                  |

1. Brush P once and choose **More like this**. Show a short strip of candidate rules, example count and scope. P alone cannot distinguish any of the three. Before asking anything, let the musician inspect proposed misses as well as hits.
2. Present Q, with its changed third highlighted. **Include variations like this** rules out exact intervals. On R, mark **Exclude examples like this**. Spacing alone now fails. Direction survives and includes S. A musician who needs eighths too can reject S. Offer the explicit conjunction of direction and spacing, showing that the original three single tests have all failed. If the vocabulary cannot explain the examples, say so.
3. Now place an extra 79 halfway between attacks 2 and 3 of P. Tapping **Ignore this event here** removes it from testing this strand. It neither teaches that high notes are bad nor deletes a note. A broken line marks the skip. **Keep together** instead binds positive members in one candidate. **Exclude this occurrence only** is a local veto after matching. These actions must have distinct previews.
4. Hear hits over the assigned mix, flip to the residual, freeze reviewed IDs and intersect with Unassigned before extracting Accompaniment. Save the recipe separately from the frozen answer in the trial. On reuse show gains, losses and any unavailable predicates before replacing the answer.

**Inference contract.** On a bounded candidate pool compare only declared properties. List the simple predicates and allowable pairs that fit all labels. Prefer a nearby example that splits remaining answers and would change the intended selection. Collapse indistinguishable alternatives on this pool, with a disclosure that they can diverge elsewhere. If the musician skips, do not count a negative. If labels conflict, point to the conflicting examples and let the musician retract one or split scope. Give a direct route to the current hand-edited set after every question.

**Where it fails.** A missing attack in an ostinato can eliminate the correct candidate before feedback starts. Show “no candidate in bar 7”, invite a hand-marked occurrence, and exclude it from the measured automatic recall. Do not quietly turn a missing event into a generated note. In a second pass allow onset tolerance as an ordered threshold with marked breakpoints where membership changes. A stricter threshold need not yield a nested result if correspondences are recomputed. Freeze pairs while sweeping, or show additions and removals together.

**Trade.** A meaningful category judgment may replace many small motor corrections. It also takes thought to distinguish a rejection from a general lesson. Compare against editing one named filter directly. The first test needs only P–S cards and the existing selection operations. Continuous learning, an unrestricted symbolic language and robust strand discovery are separate research problems.

## C · Edit before deciding

**“Give the lead a stronger ending. I don't know yet which way it crosses.”** A conventional solution is to assign a provisional track, edit its velocity and later repair membership. An experienced musician may simply select the ending. That is the control to beat. This design matters most when the same question recurs at many crossings or takes work to reconstruct.

**Physical interaction.** Trace a loose corridor between two pinned lead events. For the first study offer the two authored paths from A. Show the common events with a solid underline and the fork with labelled dashed arcs. A gap mark permits silence. Dragging a corridor edge widens the search area. A perpendicular cut says that a path cannot bridge this rest. Neither gesture quantizes or moves a note. Allow direct editing of either path and a third hand-defined answer.

Choose **Emphasize last two attacks** and set velocity 92 from 72. Both readings would set x7 and x8 to 92. The display says “Same two changes in both readings · ownership stays open”. Audition the before/after or inspect the event list. Approve one content edit if desired. Now try **Emphasize whole lead** on the original. The preview stops at the fork and names the differing destinations for the change. Hear them with A. Choose a path for _this operation_, narrow the request back to the ending, or defer. Extracting any track is a separate explicit decision.

### The key distinction is equality of edits

For document D, request q and each retained reading r, compute a complete candidate plan. Require successful preconditions, equal target IDs, equal old and new field values, equal side effects and compatible preserved relationships. Include insertion identities, deletions, ownership and dependent changes or exclude those operations from the trial. Canonicalize order only for independent writes. If a reading is incomplete on the requested span, has a conflict or exceeds budget, withhold the equivalence claim. A singleton deserves “one reading available”. Agreement is relative to the displayed set, never evidence that the set is complete.

| Request on the eight attacks                      | Result               | Why                                                                                                 |
| ------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------- |
| Emphasize the last two                            | Identical writes     | Both end on x7 and x8                                                                               |
| Emphasize the whole line                          | Different writes     | Two contested attacks per path. Taking only the six shared events would silently weaken the command |
| Transpose the line so its lowest pitch becomes 70 | Different even on x1 | A has minimum 69, B has minimum 71. The same x1 would rise to 77 or fall to 75                      |
| Give every lead note to Lead                      | Different owners     | Same sounding mix says nothing about track identity                                                 |

The third row is a counterexample to intersecting note sets and then applying a transformation. Even a common event can have incompatible writes. An independent operation on a smaller range needs its own new preview.

**Mistakes and combination.** A pin can be removed without undoing work on a different track. A changed reading invalidates the plan immediately. Undo restores the approved content and selection. Regenerate candidates after a content edit and offer the prior question as a description, never as an active write. D can compare plans for an uncertain family. F can explain why one reading has no legal result.

**Risk and minimum test.** “Both” may sound like “certain”. Show how many readings were considered and let the musician add the one the system missed. Test first with manually selected paths and a single deterministic operation. Reliable inference through unisons, gaps, pedal overlap and long rests is expensive and unnecessary to test whether people understand postponement.
