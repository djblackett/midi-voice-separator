# 4 · Editing relationships across existing music

[Study index](README.md) · [Wireframes](05-workbench.md) · [Technical assessment](06-feasibility.md) · [Trials](07-trials.md)

Each proposal below starts from a fixed snapshot. The musician can always select notes directly, abandon the preview or return to the original. “Preserve” names a testable property. A claim such as “keep the feel” must be translated into named properties and auditioned.

## D · Carry a correction

**“I found the same sour attack in the returns. Correct the third where the error recurs. Keep the late entrance, the accent and the different ending.”**

A manual approach visits each passage with Find similar, compares notes, selects the intended pitches and transposes. Copying the corrected bar loses detail. Linking whole clips would couple future edits. Instead let the musician pick up the _difference between two states_ and lay it across a family of already distinct performances.

**What moves under the hand**

1. Freeze a six-note seed before editing. Mark a clean pair of surrounding landmarks. In a matrix, time within the figure runs left to right and occurrences run downwards. Drag across the second column to propose a pitch-only correction. An alternate path captures the before/after of a single pitch preview. Use a pre-edit snapshot for retrieval so the correction itself cannot erase the evidence for a match.
2. Pick the operation explicitly. “Raise one semitone”, “match the corrected interval above the local anchor” and “take the next declared scale step” are different mappings. The interface shows their predictions on a row where they disagree. With only one example, never decide which mapping the musician meant.
3. Inspect each candidate with its local pickup and next chord. Hollow cells mean missing correspondences. A diamond flags a differing old value. A lock marks a protected local decision. Press on a column header to hear a series of short **original-context** examples, release to return to the source location. Use full phrases for final review.
4. Tick occurrences, leave exceptions out, preview the aggregate diff and apply once. A link in this trial lasts for this preview. A future saved link would propose another review on demand, with separate property permissions and a local detach action.

**Worked case.** The seed is 60, 63, 67, 60, 64, 67. The musician hears the second attack as 64. Choose “old interval +3 becomes +4” relative to the first event. Assume anchor matches have been reviewed independently.

| Place  | Anchor | Observed second   | Target | Result before explicit review                               |
| ------ | ------ | ----------------- | ------ | ----------------------------------------------------------- |
| Bar 2  | 60     | 63                | 64     | Source edit                                                 |
| Bar 6  | 62     | 65, 17 ticks late | 66     | Candidate, preserve +17 and duration                        |
| Bar 10 | 65     | 69                | 69     | Already matches, no write                                   |
| Bar 14 | 62     | 65                | 66     | Same numbers as bar 6, intentional minor return. Protect it |
| Bar 18 | 67     | absent            | —      | No insertion                                                |
| Bar 22 | 60     | 65                | 64     | Unexpected old interval. Inspect separately                 |

A majority cannot distinguish bars 6 and 14. If the musician has no evidence, both may remain unresolved. Similarity retrieval can also miss bar 10 or 22. The table is an authored review set, not predicted search output.

**How to keep the link honest.** Store the source before, source after and frozen target before for each mapped property. Compute the expected old and desired values in the target's frame. Recheck against the live target before accepting. A newly changed target invalidates the preview even if it now looks compatible. Exact duplicate writes coalesce. Two family members demanding different changes to one note conflict. Show both parents. Excluding a row reruns overlap and preservation checks. Verify pitch range, intentional marks, destination and visible scope. One stale included row blocks the batch. One undo restores all of it.

**For composition.** Pin the pickup and cadence of two related four-bar answers. Lower the penultimate degree only in answers over a declared minor region. Audition the arrival in each local key. If the degree is ambiguous, ask for local spelling or fall back to a chromatic operation. A contour-only link can specify rising, level and falling intervals while allowing octave placement, with separate range bounds. It cannot pick a unique melody. Offer authored realizations first.

**Costs.** Remote edits are easy to forget and tedious to audit. Start with a paper matrix and manually aligned rows. Extend the existing correspondence and undo machinery only if users predict local exceptions better than with the current repeat tools. Persistent bidirectional synchronization introduces a substantially different session and conflict problem.

## E · Borrow the syncopation

**“Give the brass the guitar's anticipation but keep the brass players' placement.”** Normal metrical paste carries a fragment to a new location. Groove controls can influence timing. Here the musician wants the destination's pitches, dynamic accents and performed deviations around a new written rhythm.

**Gesture and representation.** Choose the donor and recipient spans. Stack two strips of attack positions above the roll. Large marks show musician-confirmed nominal attacks. Fine ticks show performed offsets. Drag a connector between attacks, group simultaneous pitches as one attack, and pin phrase ends. Lock pitch and velocity. Toggle one of written rhythm, expressive deviations, gate ratio or emphasis. Show a miniature before/after on the recipient, with the maximum shift and every collision named.

**A four-event calculation.** One 4/4 bar, 480 ticks per quarter. Boundaries are 0 and 1920. The donor anticipates beats two and four by an eighth. All notes in the first test have duration 120. The four target pitches can be any existing chord sequence. Here each row represents one attack group.

| Attack | Old nominal | Actual target | Target residual | Donor nominal | Preview at full transfer |
| ------ | ----------- | ------------- | --------------- | ------------- | ------------------------ |
| 1      | 0           | 12            | +12             | 0             | 12                       |
| 2      | 480         | 500           | +20             | 240           | 260                      |
| 3      | 960         | 952           | −8              | 960           | 952                      |
| 4      | 1440        | 1464          | +24             | 1200          | 1224                     |

With a confirmed one-to-one mapping, new onset equals donor nominal mapped into destination ticks plus old target residual. The two changed attacks move by −240 ticks and their releases move by the same amount. New residuals are exactly +12, +20, −8, +24. Within a chord preserve each member's own displacement. Moving all pitches to the group's average would erase the spread. A simpler correction to pitch alone should leave every start and end tick identical without estimating any grid.

**What can be continuous?** Make the choice of which written attacks correspond discrete. Once fixed, a drag can interpolate between two timing proposals. Halfway through this example the onsets are 12, 380, 952, 1344. Label this a performed interpolation. It has no automatic claim to a particular notated rhythm. For regularization alone use nominal + (1−amount) × residual. For expression borrowing keep the destination nominal and blend residuals with the donor after converting units. Show rounding to ticks. Choose ticks, beat fraction or milliseconds explicitly when tempi differ. Preserving ticks at a new tempo changes elapsed time.

**Independence has limits.** In a separate articulation pass, transfer a ratio of sounding length to next nominal interval. Provide a final boundary for the last event. For example, 180 of 240 gives 0.75, hence 360 over a 480 interval. This differs from preserving absolute duration. A legato overlap might be intended. Warn and ask, never silently trim. For emphasis, paint a broad velocity curve across the mapped attacks, pin selected accents, and show where MIDI limits prevent exact transfer. Keep pitch, timing and velocities independently testable.

**Listening and repair.** Hold to alternate recipient before/after in the same ensemble, then hear the donor alone against its own time. A fixed reference remains anchored. A newly written syncopation may intentionally depart from it. If a pickup falls outside the span, a note would invert order, a grid changes, or one span has five attacks and the other four, highlight the first unresolved connector. Let the player bind a multi-note group, exclude an ornament or cancel. A different swing reading requires a fresh preview. Undo restores exact ticks.

**Value and cost.** One transfer can replace many distinct nudges. Mapping labor can swamp that gain on short figures. First compare hand-confirmed grids and equal-count groups to expert nudging and paste. Reliable expressive decomposition from unlabelled performances remains a research question.

## F · Edit the empty space

**“Keep this moving strip below the lead empty. Which of my other requests makes that impossible?”** The usual approach is to try dropping or moving a succession of chord tones, listen and undo. Instead draw the desired absence, identify what must remain, and let an impossible request expose a musical choice.

**A deliberately small contradiction.** At one sustained slice, bass 48 and lead 72 are fixed. The two inner notes 64 and 67 must preserve pitch classes E and G respectively. Only octave moves are allowed. Both must remain in 60–71. The player paints 67–71 inclusive as clear of inner notes. G has one possible position in range, 67, and it is prohibited. The density goal has no solution under these rules. A sketch should highlight this G, its allowed register and the obstructing edge together.

| Explicit change to the request       | Concrete outcome         | Cost to listen for                                    |
| ------------------------------------ | ------------------------ | ----------------------------------------------------- |
| Narrow the clear strip to 68–71      | Keep 64 and 67           | Less room than asked for                              |
| Lower the inner-register floor to 55 | Move 67 to 55, retain 64 | Crowding near the bass, swapped inner order           |
| Permit omission of the fifth         | Retain only 64 inside    | Thinner colour. Unavailable if deletion is forbidden  |
| Move the top line                    | Locked                   | No proposal even if a cheap numerical solution exists |

These are hand-enumerated counteroffers, each conditional on the other rules above. No additional voice-order constraint is assumed. If voice order is pinned, the second option needs another concession. A budget-limited search must report “no answer found within budget” separately from this finite proof.

**Sequence.** Choose an existing lead or draw an approximate contour. Drag a band below it and specify whether sounding tails or just onsets count. A second stroke pins the bass and an endpoint. A small list names protected items, adjustable requests and preferences. As the edge moves, tick marks indicate when the available voicings change. Show the current discrete option until the player selects another. Press a constraint to hear the result _if released_, then hear the original mix. Explicitly allow a relaxation, inspect the actual events, and accept separately. Erase a stroke to remove its request. No action changes the declared key automatically.

**Incomplete MIDI.** Suppose the only observed classes are C and G. C major and C minor are both compatible with that dyad. Let the player hear scratch E and E-flat readings with a fixed bass and then the observed dyad. Both added notes are hypothetical. Neither appears as a recovered observation. An explicit harmony reading can govern an arrangement trial without inserting any missing note. Changing voicing while preserving pitch classes can change inversion, doubling, perceived function or resolution. State which facts are protected and ask separately about function in the next chord.

**More radical use.** A painted monophonic bass region can ask to _select_ a plausible strand while leaving apparent overlaps unresolved. “Do not cross this rest” forbids a connection. “Keep these attacks together” constrains timing. “Treat as Dorian here” is a local reading. These act on different objects. Never convert a selection aid into a destructive timing constraint. Contradictions between painted claims become navigable questions.

**Cost and limit.** Editing an absence is valuable if the physical target is easier to describe than the necessary edits. A three-row paper negotiation will reveal whether people understand it. Defer continuous replanning of dense polyphony. A general system would need bounded voicing enumeration, explicit musical roles, conflict explanations, ranking of alternative concessions and tests against perceptual listening judgments.
