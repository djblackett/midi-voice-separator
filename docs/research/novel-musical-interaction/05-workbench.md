# 5 · One passage, several questions

[Study index](README.md) · [Listening and interpretation](03-readings.md) · [Transformation semantics](04-transformations.md)

These frames show successive states of one dock above the existing roll. They should never appear all at once. Owner colour stays with the notes. Braces, labels, outlines and symbols carry the additional meaning. A keyboard reader gets an ordered list of events, proposed changes and reasons in each frame. The [interactive crossing](crossing.html) implements just the A/C illustration, including optional sound and exact proposed writes.

## A reconstruction rehearsal

Imagine an eight-bar Melodyne export of an original ensemble recording. This is a constructed stress case. The MIDI has one collapsed pitched channel, intermittent paired octaves in the bass, two lead crossings, an uneven six-attack accompaniment over a pad and a singer entering early. No source separation is assumed.

1. **Verify the clock first.** Attach the permitted recording. Align a clear early attack and check a late one. If attacks drift, correct the alignment before diagnosing a late entrance. Lock a loop around bars 2–4. Switch recording and MIDI. A sustained sound can belong to the recording even when an isolated MIDI note seems spurious.
2. **Recover Bass.** Box low notes, compare lowest sounding against lowest per onset. A note held under a rest wins the former. A pad onset can win the latter. Use A to hear the difference, widen the loop, subtract a false octave only from the selection, and extract confirmed events to Bass. Leave the ambiguous octave unassigned. Silence in a filtered audition is never evidence for deletion.
3. **Recover Accompaniment.** Take two cycles from bar 2, inspect a transposed return in bar 4 and a changed third in bar 6. Use B to mark one acceptable change and one counterexample. For the ostinato hidden by a stray onset in bar 7, mark that event irrelevant to this search. If no strand is offered, mark the observed attacks by hand and leave a visible hole. Use D to review the third without copying bar 2's timing onto bar 6.
4. **Recover Lead.** Pin a melodic entrance and a destination on opposite sides of the crossing. Use the [A/C figure](crossing.html). A scratch accent on the final two events needs no voice decision. To export a lead, return to the unresolved fork. Choose a path, manually draw a third, or leave events unassigned and explicitly inspect that remainder. Identical playback of the complete arrangement does not imply identical exported parts.
5. **Check the whole.** Return to the unfiltered mix, then hear each confirmed part and what is left. Compare recording alignment again. Save and reopen a session for the persistence trial. Export parts and reimport, checking event content, track membership, counts, timing and chosen handling of unassigned material independently. A listening preview, a scratch chord or an ignored attack must never leak into the export.

## Frame 1 · A question that can be played

```text
 ARRANGEMENT     1      2      3      4      5      6      7      8
 Bass            ━━━━━━━✓━━━━━━━━━━━━━━━      ?                       ①
 Accompaniment          a ─────────── a′ ───────── a″ ─── ·
 Lead                          ╳                          ╳
                        └── fixed loop ──┘              [Return ↶]   ②

 Why did Follow leave the lead?                [Compare] [Continue]
                     2    3    4    5    6    7
 A · cross           74──72  ╲71──69╱   71──74
 B · turn            74──72── 72──74 ╲  71──74
                           └─ differs ┘                              ③
 Hear [Mix =] [Lead ≠] [Other ≠] [Recording]  Scope [3──6] [Phrase]
 Editing neither        [Take A] [Take B] [Leave open]               ④
```

① A mark denotes unresolved review, independent of assignment. ② Jumping to the second crossing saves a return position. A hearing window inside the loop can be temporary. ③ The brace explains why this location was chosen. ④ Taking a reading produces a selection. Applying an edit is a later, named command. The two-line diagram is a comparison of paths, not two simultaneous new tracks.

## Frame 2 · A selection with a visible reason

```text
 Find the broken accompaniment       Search bars 2–8 · unassigned
 + P  six attacks      + Q  minor third       − R  rising scale
                         │
 Candidate rule          └─ same direction ───→ P Q S       [test S]
 Proposed refinement        and eighths   ───→ P Q          [undo]
 Local exceptions           skip high event h7 in bar 7           ①
 Outside retrieval          bar 7 · no complete strand             ②
 [Hear proposed]   [Hear remainder]   [Freeze reviewed]   [Reset]
```

① The skipped event still exists in MIDI. ② No candidate is distinct from a rejected candidate. The rule example uses [P–S](03-readings.md#b--teach-a-selection). For an expert, entering a new positive by brushing a phrase and a negative by pointing to a counterexample should keep the loop running. Show the resulting additions _and losses_ before accepting the refinement.

## Frames 3–5 · Three coordinate systems

![Three annotated designs showing a family of six related occurrences, displaced rhythmic attacks, and a forbidden strip below the lead](relationships.svg)

[Open the full-size vector diagrams](relationships.svg). Read from top to bottom.

- **D, occurrence × position.** Selecting the column focuses corresponding attacks, even across transposition. The row label jumps to source time. Bar 14 remains an exception even though it fits the correction perfectly. The row with no mate is inert. Switching the header from pitch to timing discards the old write preview.
- **E, nominal × performed time.** Pin the endpoints. Drag between attacks to repair the mapping. Paired marks distinguish where the beat is and how far the performance leans away from it. Moving an entire strip would confound those dimensions.
- **F, pitch × protected interval.** Paint the absence directly under the lead. The conflicting G can move only if a request is relaxed. Tapping a remedy previews a revised condition before touching notes.

## Navigation as a change of question

| Level  | Unit shown                                           | Useful motion                                     | Information restored on demand                |
| ------ | ---------------------------------------------------- | ------------------------------------------------- | --------------------------------------------- |
| Piece  | Return positions, unresolved forks and tonal regions | Jump to next unreviewed return or uncertain chord | Original time and loop                        |
| Phrase | Shape of one chosen path against another             | Scrub to first consequential divergence           | Alternative IDs, rests and register           |
| Figure | Aligned slots, missing mates and local exceptions    | Sweep one property across occurrences             | Source ticks, context and owner               |
| Attack | Ordinary roll and inspector                          | Move a pitch or release exactly                   | Timing, channel, original and proposed values |

Use an explicit “show as” command or a held overview. Plain zoom should keep its existing meaning. On entry, anchor to the current note or nearest matching attack. On return restore pitch window, time, loop and prior still-visible selection. A result outside focus offers “reveal context”. Until revealed it cannot silently join an ordinary selection.

For harmonic reconstruction show scale degrees beside absolute pitch only when a region is declared. Split at a region boundary. A compact voice-leading diagram can reveal an unintended exchange between two chord attacks. A pitch-class circle discards octaves, so it cannot decide that exchange. A rhythm fingerprint is useful to line up offbeats, but unsuitable for release editing. A graph of competing relationships is useful one fork at a time. A structural tree alone cannot represent an attack shared by the end of one phrase and the start of another.

## A second rehearsal for arrangement

Write a four-bar question and a four-bar answer. Give the answer to a different instrument an octave down. Keep only the rising/falling contour of its opening and the last pitch as constraints. Compare two authored inner intervals. Borrow the question's syncopation with E and preserve the recipient's microtiming. In the final return use D to alter the approach to the cadence across the two answers only. Try F to leave space for a new countermelody. Listen across the join as well as to the edited bars. Here there is no ground truth. The relevant outcome is whether the player deliberately retained a variation, can explain the surviving relationships and can reverse the experiment without rebuilding the phrase.
