# 8 · If musical ideas were editable

[Study index](README.md) · [Trials](07-trials.md)

## Five possible centres of gravity

| Direction                                  | First thing a musician does                                       | Most important durable object                                      | Architectural demand and risk                                                                                                      |
| ------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Semantic MIDI editor                       | Select “answers to this phrase” and alter an interval             | A reusable operation with concrete targets                         | Typed queries, field-level previews, history. The vocabulary can become harder to learn than manual editing                        |
| Interactive analysis environment           | Ask where a reading fails and compare evidence                    | A claim, rivals and its provenance                                 | Versioned analysis, linked views and cheap invalidation. The user can spend a session studying without finishing a part            |
| Guided reconstruction                      | Hear a passage, separate what is known and mark what remains open | Confirmed notes, owners and unresolved exceptions                  | Reliable audition, correction, session continuity and export. A fixed notion of correctness fits composition poorly                |
| Constraint-based editor                    | Pin an endpoint or forbid a connection and inspect alternatives   | A scoped condition with authority, lifetime and conflict behaviour | Bounded search, explanation, dependency tracking and explicit relaxation. Hidden constraints can make ordinary edits unpredictable |
| Exploration and transformation workstation | Borrow a property, audition variations, keep one                  | A family of realizations and mappings                              | Parallel previews, branching, selective adoption and comparison. Branch management can consume attention intended for music        |

The same passage can warrant all five readings in ten minutes. Reconstruct the bass, ask why one note looks anomalous, locate similar attacks, test a range constraint, then arrange a counterline. A plausible hybrid keeps one time axis, one materialized performance and one way to approve changes. Which objects deserve persistence depends on what players actually return to after closing the session.

## What would count as a first-class idea?

Consider “the answer enters early, follows the question's rising outline, then lands on the fifth”. It can have three realizations in different keys, two candidate boundaries and no single correct sequence of MIDI pitches. The player should be able to point to **the entry relationship**, move it, inspect every affected realization and leave the contour alone.

| Layer        | Worked entry                                                                     | What changes it                              |
| ------------ | -------------------------------------------------------------------------------- | -------------------------------------------- |
| Observation  | Attack q ends at tick 1440. Candidate answer a starts at 1320                    | A content edit, recorded as such             |
| Reading      | a begins the response. Another listener hears a as the pickup to the next phrase | Select, contest or defer a boundary          |
| Relationship | Start of a minus release of q equals −120 ticks                                  | Drag either endpoint in a relationship view  |
| Intention    | Keep the answer a sixteenth early at 480 PPQ when moving q                       | Explicitly choose unit, scope and direction  |
| Realization  | Extend q to 1560 and move a to 1440 with its own duration intact                 | Approve the exact two-event preview          |
| Exception    | In the final cadence a must stay at 1320                                         | Detach this occurrence or change the request |

An observation is descriptive. A relationship can be descriptive too. It becomes a rule for future edits only with an explicit direction and lifetime. If a musician directly drags a instead, ask whether this is a local exception, a new offset or a reason to forget the rule. A relation with no chosen direction cannot tell which object should move. A loop of contradictory timing relations may have no realization. Detect a cycle and show the implicated anchors before proposing changes.

A useful test of the idea is whether a musician can **change the relationship without having to name all of its consequences** and then **predict those consequences well enough to approve them**. This reconciles exploratory action with an ordinary MIDI handoff. Export the approved realization. A future session might preserve the musician's optional annotations. Standard note events alone cannot recover all the abandoned readings and intentions.

## Three additional bets beyond the shortlist

### Deliberately break a relationship to find out whether it matters

A composer wonders whether the answer feels connected because of rhythm or contour. Keep instrument, level and harmonic support fixed. Make two scratch versions using authored alternatives. Break only the anticipation in one, only the rising shape in the other. Randomize playback order. Ask which loses the call-and-response feeling, then repeat in another register. A choice specifies what to protect in a subsequent arrangement. If the versions also change register or accent, show the confound and withhold a conclusion. This is a way of eliciting a preference through controlled damage. It cannot establish perceptual causation from one response.

### Ask for the smallest excerpt worth practising

Instead of reviewing an error queue by severity, ask “where would one more decision unblock the most of my planned work?” Build a table of unresolved choices against pending operations. An uncertain key might affect five degree moves while a contested passing note affects none. Jump to the shortest passage that distinguishes the useful alternatives and audition the relevant role. Keep an explicit option to continue unrelated work. A mistaken dependency can send the musician repeatedly to the wrong place. Try index cards before building a scheduler.

### Let two incompatible intentions coexist until their first collision

In rehearsal, ask both “keep each answer one beat behind the lead” and “leave the drummer's accents at their original ticks”. Moving the lead produces a line of predicted disagreements over time. Scrub to the first collision and decide which relationship ends **there**. The result may be two local rules separated by a musically meaningful boundary. This offers a way to discover form through the limits of a transformation. It also risks hidden automation. Test with two visible rules, one explicit boundary and no background propagation.

These remain outside the ranked six because they require reliable isolation of properties, an inventory of pending intentions, or persistent rules that may never justify their overhead.

## Architectural choices that can wait

Start with disposable readings and derived previews. A reusable selection recipe and its last set of IDs are different values. A frozen answer has stable membership within its lineage. A recipe can produce a different answer on a changed project. A relationship needs endpoint selectors, correspondence, orientation, units, allowed exceptions, evidence source and a policy for invalidation. An intention additionally needs protected fields, a scope, a stopping condition and an explicit grant to act.

Keep calculation and audition transient. If musicians repeatedly recreate the same link after reopening, test an opt-in session annotation storing the rule, relevant stable IDs and the user's exceptions. Revalidate against materialized content, version rules, show orphaned anchors after split/join/delete, and refuse automatic rebinding across imports. Undo must restore the link state and rendered edit coherently. Recovery and old-session compatibility then become real costs. Durable alternate histories, global incremental inference and a general constraint language are much later decisions.

A useful boundary for automation is one sentence a musician could read before acting: “At bars 6 and 10, move only the second attack of the answer by one scale step under these declared keys. Preserve every start, duration, accent and owner. Skip bar 14.” If the system cannot enumerate affected events, explain omissions and show how to undo, keep the idea in the listening or navigation layer.

## Negative findings and rejection criteria

The first two rows are deductions from the examples. The next two summarize archived evidence. The remaining rows are design judgments that could change with evidence.

| Temptation                                       | Reason to decline or narrow it                                                                                                       | What to keep                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Listen to the difference between all assignments | An assignment permutation can have exactly the same audible sum. Audio subtraction can also reflect timing or phase differences      | Compare the specific role and its complement. State which rendering was used                              |
| Edit every shared note                           | The minimum-pitch counterexample in [C](03-readings.md#c--edit-before-deciding) gives opposite writes on a shared event              | Compare full operation outcomes                                                                           |
| Make repeated differences a repair queue         | [V4](../external-investigation-v4/v4/09-negative-results-and-open-questions.md) includes clean music with persuasive wrong proposals | Carry an explicitly chosen correction and keep exceptions                                                 |
| Treat chromaticism as an error score             | [Anomaly results](../harmonic-anomaly-research/01-executive-summary.md) vary sharply by error process                                | Inspect declared-scale departures and legitimate variation separately                                     |
| A continuous “more correct” dial                 | Voice identity, spelling and attack count can switch abruptly. A smooth handle disguises the discontinuities                         | Continuous onset or emphasis with numeric values. Discrete labelled candidates for membership and harmony |
| Global automatic propagation                     | It hides distant damage and creates cyclic dependencies between inferred relationships                                               | A reviewable one-way change with a visible affected count                                                 |
| Permanent harmony, graph and confidence overlays | Competing visual codes crowd out ownership and hide precise timing                                                                   | One question-specific view plus exact roll and text equivalent                                            |
| Freehand contour as exact transcription          | A drawing has no unambiguous meter, octave, ornament or voice count                                                                  | A search corridor, pinned waypoints and permission to leave gaps                                          |
| A new language users must learn before editing   | Configuration and debugging can exceed the cost of the original gesture                                                              | Start from an example and reveal a small editable rule only on request                                    |
| Optimizing number of accepted suggestions        | A prolific wrong system can increase that count while increasing total cleanup                                                       | Count effort to reject, detect misses, recover and verify export                                          |

## Open questions that would change direction

- How often does a real reconstruction contain several plausible readings with equal consequences for the next operation? If rarely, C is a useful diagnostic and an unnecessary workspace.
- Can players distinguish “ignore here”, “exclude this result” and “teach a negative” after a week's absence? If these collapse in practice, simplify B to local exceptions.
- When do users want to preserve tick displacement, beat fraction, a time in milliseconds, or relationships within an ensemble? E needs a visible choice if no default survives across styles.
- Which passages require a longer lead-in for auditory comparison, and when is a silent visual diff faster? Test with tempo changes, sustained harmony and reference drift.
- Does a musician trust a remote edit because the preview made it predictable or because the interface looked confident? Present equally polished wrong alternatives and ask for predictions before revealing outcomes.
- How should overlapping descriptive roles survive a single-owner export, especially for unison doublings? Do players want a deliberate duplication, an annotation, a separate arrangement or only an unresolved marker?
- Can a musician resume an unresolved question days later from its evidence and audible example? Test that need before storing a permanent network of dependencies.

The most consequential experiment is small. Give a musician two readings, one edit that depends on the choice and another that does not. Observe whether the ability to continue without pretending certainty changes the course of the session.
