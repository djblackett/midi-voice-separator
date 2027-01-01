# 7 · Which questions deserve a prototype?

[Study index](README.md) · [Worked designs A–C](03-readings.md) · [Worked designs D–F](04-transformations.md) · [Feasibility](06-feasibility.md)

## Priorities

Scores are design judgments from 1 (weak) to 5 (strong), with higher confidence meaning **less** research uncertainty. A cheap paper trial can score highly for ease despite costly production engineering. Priority = 2 × transformative potential + 3 × reconstruction + composition + reuse + ease + confidence + measurability. Maximum 50. Prefer lower deployment risk when tied. A high score earns a trial only.

| Rank | Concept                    | Transform | Reconstruct | Compose | Reuse | Ease | Confidence | Measure | Total |
| ---- | -------------------------- | --------- | ----------- | ------- | ----- | ---- | ---------- | ------- | ----- |
| 1    | A · Hear the disagreement  | 4         | 5           | 4       | 5     | 5    | 4          | 5       | 46    |
| 2    | D · Carry a correction     | 5         | 5           | 5       | 4     | 4    | 3          | 5       | 46    |
| 3    | B · Teach a selection      | 4         | 5           | 4       | 4     | 4    | 3          | 4       | 42    |
| 4    | C · Edit before deciding   | 5         | 4           | 4       | 3     | 4    | 2          | 5       | 40    |
| 5    | E · Borrow the syncopation | 4         | 3           | 5       | 4     | 4    | 3          | 5       | 38    |
| 6    | F · Edit the empty space   | 5         | 2           | 5       | 2     | 3    | 1          | 3       | 30    |

A is reversible listening and can supply a comparison for the other studies. D has unusually broad value and unusually costly mistakes. B is useful only if the pool contains good strands. C offers a major conceptual gain if people can predict the result. E may win outright for arranging, especially with known grids. F is cheap to disprove on paper and expensive to pursue past that point. Moving two units of weight from reconstruction to composition makes D score 46, A 44, E 42, B and C 40 and F 36. The middle order depends on the intended use.

## Common experimental design

**Stage zero.** With the originating musician, observe an ordinary permitted reconstruction from import to independently checked export. Mark where an intended change stalls, what the musician tries next, and whether the issue is sound, selection, navigation, interpretation or confidence. Ask afterward, away from timed performance. If no relevant stall occurs across several pieces, lower that idea's priority. Keep [W5/W6](../DEVELOPMENT-ROADMAP.md) in charge of product work.

**Formative comparison.** Pilot one concept at a time with the originating musician over repeated sessions. If promising, recruit six experienced MIDI editors with a mix of arranging and transcription habits for that study. This is a usability sample, insufficient for population estimates. Record prior editor, keyboard fluency and hearing arrangements by consent. Allow equivalent keyboard or pointer routes. Record audio-unavailable sessions separately. Never use a silent session to evaluate listening quality.

1. Prepare two matched sets of four short tasks per method, plus practice and one unfamiliar transfer pair on a later day. Match density, length, error family and number of decisions. Alternate methods AB/BA across participants and rotate which passages receive each method. Avoid showing a corrected answer in the other condition. Keep input devices, loudness, tempo, starting view and reference alignment comparable.
2. Train to one correct independent use of each method and record training time. Permit all normal shortcuts, filters and repeat commands. For claims about composition invite a practiced alternative DAW workflow as a separate control. Log method switching. A participant who abandons the prototype has supplied an outcome.
3. Use hand-authored matches and known answers first. A facilitator may reveal a prewritten response to a gesture, never choose a better answer on the fly. Disclose simulated inference, script timing and log facilitator interventions. Repeat later with actual retrieval, omissions, false positives, a plausible bad default and a no-change case. Separate cost of candidate failure from interaction failure. The demonstrator contains visible answers and must be replaced by blinded variants for measurement.
4. Start timing when the task and prepared material are available. Stop on the musician's declared completion, then independently inspect the result and record time to correct discrepancies. Include listening, mapping, revisits, failed searches, undo and verification. Preserve incomplete trials and set the same time limit from pilot experience on both sides. Observe actions without requiring concurrent narration.
5. For synthetic repair, use original clean events plus a documented corruption map and an independent allowed-answer list. Include legitimate variants and genuinely indeterminate cases. For real material use only permitted local excerpts, ask the musician to specify protected intentions first, and allow unresolved judgments. For creative work compare retained properties, later blind preference and willingness to reuse. Never score closeness to an arbitrary reference as creativity.
6. Report per-player paired differences, median and range, first use versus delayed reuse, reversals, outliers and errors. Count precision and recall on known event sets, plus missed occurrences that never entered the pool. Report absolute error counts beside percentages. For zero target sets report false accepts. Compare edit-to-audition intervals alongside actual task completion and self-rated control, effort and interruption on separate seven-point scales. Short intervals can mean repeated failed checks.

**Decision convention.** The following numbers are proposed pilot gates, chosen to reject marginal benefits that could be swamped by setup and evaluation noise. Fix them before the comparison. A speed benefit means at least 20% lower median paired total time on delayed tasks with at least four of six players faster and no increase in consequential errors. Count an unintended ownership transfer, lost intentional variation, unrequested timing change or invalid export as consequential. Any silent write outside scope stops integration immediately. Borderline or mixed evidence means revise and retest, with all earlier failures retained. In a single-musician study report repeated individual traces instead of substituting one player for six.

## Six small experiments

### A · Does the editor find the right thing to listen to?

- **Build.** Two fixed ID sets, a computed differing span, a user-expandable loop and balanced role-specific playback. Compare existing selected/excluded audition and manual loop positioning with automatic bracing. Add a control with the same A/B switch but a manually chosen window to isolate the value of locating differences.
- **Tasks.** A crossing like the [demonstration](crossing.html), a suspected extra octave, a release that changes a chord, and a null pair. Include one case whose distinguishing clue precedes the automatic window. Counterbalance candidate order and conceal the intended answer. Use a separately prepared target lead when testing recognition.
- **Measure.** Time to a defensible choice, wrong “no difference” judgments by listening scope, switch count, context expansions, reversals after mandatory full-phrase replay, and onset/level artifacts. Ask which claims the mix alone could support.
- **Proceed** on the speed gate or at least two fewer wrong decisions across the six transfer pairs at equal or lower median time, with no rise in context reversals. **Drop automatic cropping** if manual windows perform as well or short windows repeatedly induce wrong judgments. Retain a plain comparison control if that accounts for the benefit.

### D · Can a family edit preserve the exception?

- **Build.** Give both methods the same six reviewed occurrences, including a transposition, an already-correct instance, a variation, a missing mate and a conflicting slot. Use a matrix of before/after cards and a simulated one-step undo. In a second run use E2 retrieval and separate the misses.
- **Tasks.** Correct the local third from [D](04-transformations.md#d--carry-a-correction). Then alter the approach to two cadences while retaining an independently accented final return. Baseline includes Find similar, direct multi-selection, pitch tools and exact-repeat aids when applicable.
- **Measure.** Ask players to predict touched rows before applying. Count untouched intended targets, false changes to clean passages, retained timing and velocity, reviews per accepted change, surprise on reopening and time to undo one bad decision. Include a shared note requested at two different pitches.
- **Proceed** on the speed gate with every protected exception intact and correct predictions of the write set by at least five players on transfer. **Stop batch writes** if users routinely assume all matches are errors, miss a remote exception or must replay every row for longer than a manual pass. Consider a navigation-only matrix.

### B · Can examples cost less than filters?

- **Build.** Start with P–S cards and a simple predicate table. Compare direct rules plus manual combinations, a static candidate list, and the same list with one directed question at a time. Log the set of surviving rules and every hidden or missing occurrence.
- **Tasks.** Extract a varied broken chord without the singer, find a noisy ostinato, then change the request from same contour to same rhythmic placement. Include an unsatisfiable label pair and a true hit absent from retrieval.
- **Measure.** Questions answered or skipped, examples retracted, manual additions and removals, useful notes missed, false inclusions, time rebuilding after a change, prediction on a never-seen candidate and perceived effort. Measure occurrence retrieval separately from classification given retrieval.
- **Proceed** if at least four players solve the held-out distinction in three questions or fewer and the method saves time or halves manual corrections at equal quality and no time penalty. **Drop the teaching layer** if named filters win, local exceptions are taken as general rules, or an empty pool elicits repeated teaching. Better retrieval would require its own trial.

### C · Can a musician safely postpone identity?

- **Build.** Two authored readings, a new third reading on demand, exact lists of predicted writes and three operations from [C](03-readings.md#c--edit-before-deciding). Use the interactive figure for training. On test cards hide the verdict until after prediction. A facilitator can substitute plans from a fixed answer sheet.
- **Tasks.** Change an ending, emphasize a complete disputed lead, then normalize its minimum. Include a case where a third plausible reading changes the previously shared result. Compare hand-selecting the required events, and temporary assignment followed by revision. Permit the faster baseline on each task.
- **Measure.** Exact target and value predictions, cases of silently treating agreement as truth, premature assignments, successful returns to deferred forks, time to revise after the third reading, and whether the listener can state what remains undecided.
- **Proceed** if five of six players correctly distinguish all three transfer cases, no one thinks an unresolved path was exported as confirmed, and total effort falls on repeated ambiguous cases. **Abandon the generalized edit** if the extra reasoning exceeds direct selection or users repeatedly expect partial application. Keep a read-only plan comparison if useful.

### E · Does borrowing preserve what the musician meant?

- **Build.** Two short strips with hand-confirmed grids, per-attack pairing and a timing preview. Prepare equal-count, swung, chord-spread and unequal-count variants. Compare expert nudging, metrical paste plus correction, and an available familiar groove workflow where it fits.
- **Tasks.** Transfer the [two anticipations](04-transformations.md#e--borrow-the-syncopation), transfer only gate ratios on a second pair, then correct a pitch without disturbing placement. Include a pickup across a meter change and a deliberately ambiguous grid. Permit refusal.
- **Measure.** Mapping and audition time, tick error against declared residuals, preserved chord spread and pitch, unwanted overlaps and the number of users who can distinguish structure from deviation. Rehear anonymized before/after variants the next day. Record preference separately from invariant satisfaction.
- **Proceed** on the speed gate or a clear preference for reuse by five of six at equal time on the intended task, with exact locked fields and declared rounding respected. **Drop general transfer** if mapping consumes the savings or users reject outputs despite correct arithmetic. Narrow to equal-count material if only that case works.

### F · Is a conflict itself a useful control?

- **Build.** A printed register grid, movable strips, fixed candidate cards and a scripted facilitator. List all feasible answers for the tiny domain in advance. Offer three conditions across rotated passages, direct roll editing, a list of voicings, and the same list organized by the requirement each would relax.
- **Tasks.** Resolve the [blocked G](04-transformations.md#f--edit-the-empty-space), voice a second chord with the order pinned, leave an incomplete harmony undecided, then open room under a countermelody without changing bass or lead. Include a musically attractive result that breaks an explicit lock.
- **Measure.** Correct explanation of infeasibility, time to first acceptable realization, distinct viable arrangements considered, chosen concessions, accidental rule releases, fatigue and later blind preference. Ask whether the pitch gap actually sounded clearer.
- **Proceed to a tiny enumerator** only if at least four players correctly articulate the trade and deliberately choose a concession on unfamiliar material, and the organized display improves time or produces a preferred option for a majority without breaking locks. **Abandon the solver direction** if a list is enough, users fight the premise, or opening space consistently fails by ear.

## Order of work and stopping points

1. **Observe, then compare.** Record baseline friction. Try A with fixed material and the paper version of C in one sitting. Stop if comparison does not preserve attention or musicians cannot predict the action.
2. **Review without writing.** Print D's matrix. Use the same labelled occurrences to test B's directed questions. Compare static browsing first. This isolates the cost of review before implementing either automation.
3. **Change one property.** If justified, prototype D for a single pitch change and E for equal counts only. Exercise undo and independent round-trip checks in an isolated harness. Stop on any unadvertised change.
4. **Test the difficult inversion.** Give F paper time before spending engineering time. Only promising concepts proceed to imperfect providers, larger material and a full reconstruction with the user's existing workflow. None of these experiments authorizes production integration.

## A minimal local record

Use an opt-in worksheet. One row per trial can hold participant code, visit, fixture code, order, method, available candidates, known omissions, initial and final actions, elapsed and correction time, listening passes, undo count, unintended changes, unresolved questions, control, effort and a short reason for abandoning. Save neither recording nor identifying text by default. Keep answer sheets separate from participant views. For runnable prototypes add an independent expected-versus-actual field diff and export check. The current [tool ratings](../../musical-tools.md) can contextualize a trial but cannot replace observation.
