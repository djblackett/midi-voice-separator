# Capability inventory

What the software can do, where that lives, and whether a musician reconstructing parts can reach it.
Checked by following each capability from its code to the control that starts it, on
2026-12-28. A capability counts as exposed only when a control leads to it: documentation, unit
tests and research results do not count.

**Keep it current:** when a milestone adds, moves or removes a tool, change its row here and in the
[matrix](#capability-matrix). Usage is in the [musical tools guide](musical-tools.md); research
prototypes are assessed in [research tools](research/INTEGRATION-ASSESSMENT.md).

## Exposure classes

1. Exposed in the reconstruction workspace.
2. Exposed there, but hard to discover.
3. Partly exposed there.
4. Only in the separation editor.
5. In the engine or a domain module, without a control.
6. Research prototype.
7. Proposed only.

"Works on" says which notes a tool reads: **notes** are the imported, corrected notes; **voices** the
automatic hypothesis; **tracks** the musician's decisions. Integration cost is for what remains.

## Selecting

| Capability                              | Code                                                    | Input → result                                                     | Works on    | Limits                                                                             | Class before → now | Remaining cost, priority  |
| --------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------ | ----------- | ---------------------------------------------------------------------------------- | ------------------ | ------------------------- |
| Click, box                              | `extractionView.ts`, `ExtractionRoll.tsx`               | Gesture → selection                                                | Shown notes | None known                                                                         | 1 → 1              | None                      |
| Lasso, brush                            | `selectionTool.ts` (separation editor: `paint*.ts`)     | Drag → notes covered                                               | Shown notes | No touch or pen tuning                                                             | 4 → 1              | None                      |
| Connected notes (wand), follow line     | `smartSelect.ts`, `followLine.ts`, `musicalObjects.ts`  | Note → notes in reach                                              | Shown notes | Geometry, not hearing: crossing parts mislead both                                 | 4 → 1              | Judge on real files, high |
| Chord, starting or ending together      | `musicalObjects.ts`                                     | Notes, tolerance → notes                                           | Shown notes | One tolerance for all                                                              | 4 → 1              | None                      |
| Arpeggio at a note                      | `arpeggioFigures.ts`                                    | Note → figure of 6+ even notes                                     | Shown notes | Exact pitch cycles of 2 to 4 only; misses a figure with one wrong note, on purpose | 4 → 1              | Medium                    |
| Bar, loop, view                         | `musicalObjects.ts`, `ExtractionWorkspace.tsx`          | Place → notes                                                      | Shown notes | Notes count where they start                                                       | 4 → 1              | None                      |
| Same notes in other bars                | `musicalObjects.ts`                                     | Up to 512 notes → counterparts                                     | Shown notes | Same pitch, same place in the bar, equal metre                                     | 4 → 1              | None                      |
| Expand and contract                     | `partLadder.ts` over `selectionLadder.ts`               | Selection → next larger object                                     | Shown notes | The order of rungs is a guess at what is wanted                                    | 4 → 1              | Judge on real files       |
| Highest, lowest sounding line           | `smartSelect.ts`, `refineSelection.ts`                  | Selection, share of length → subset                                | Selection   | Follows the outermost note, also when the tune moves inside                        | 4 → 1              | None                      |
| Highest, lowest note per onset; lengths | `refineSelection.ts`, `lengthSplit.ts`                  | Selection → subset                                                 | Selection   | None known                                                                         | 1 → 1              | None                      |
| Notes by rule                           | `noteRule.ts` (separation editor: `assignmentRules.ts`) | Pitch, bar, length, velocity, channel, scale, voice, doubt → notes | Shown notes | One rule at a time, nothing is stored                                              | 4 → 1              | Saved rules, low          |

## Experimental workbench

Choose **Evaluate > Workbench** in Panels to capture roll selections, hear membership differences and compare velocity plans. Open it directly from Find similar results to align events and review pitch transfers. Listening, candidate IDs and decisions are temporary. Applying approved pitches uses the ordinary note command. [Controls, safeguards and trial](musical-workbench.md).

## Experimental sculpting

With **Offer tools that are not proven yet** ticked in **Evaluate**, `Shift+T` or **Stretch…** opens pinned time stretching on the selected notes (`src/features/sculpting/`). It is a preview until applied, and applying is one note command. [Guide, limits and measurements](musical-sculpting.md).

## Finding

| Capability                           | Code                                 | Input → result                              | Works on | Limits                                                                                                                                               | Class before → now | Remaining cost, priority |
| ------------------------------------ | ------------------------------------ | ------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------ |
| Find similar (E2)                    | `patterns.rs`, `patternProposals.ts` | 3 to 64 notes → ranked matches              | Notes    | [Pattern discovery](pattern-discovery.md)                                                                                                            | 1 → 1              | None                     |
| Motifs, ostinatos, cycles (M3)       | `figures/`                           | Notes → figures with evidence               | Notes    | Follows one chain of at most 12 notes. In a mixture on one channel, other parts break the chain and motifs are missed; analysing one part finds them | 4 (Lab) → 1        | Longer figures, high     |
| Tonal areas, chords, function (M4)   | `harmony/`                           | Notes → spans, rivals, evidence             | Notes    | 50,000 notes; short spans are unstable                                                                                                               | 4 (Lab) → 1        | Judge on real files      |
| Resolutions, uncertainty, rejections | `harmony/`, `analysisModel.ts`       | Same                                        | Notes    | Same                                                                                                                                                 | 4 (Lab) → 1        | None                     |
| Evidence and rival readings (M4.5)   | `inspectorView.ts`                   | A result → witnesses                        | Notes    | Ordinal support, never a probability                                                                                                                 | 4 (Lab) → 1        | None                     |
| Chord lane, declared keys (H1)       | `reading.rs`, `harmonyState.ts`      | Notes, declared key → chords, notes outside | Notes    | [Chord reading](chord-reading.md)                                                                                                                    | 1 → 1              | None                     |
| Work counters, search statistics     | `analysisTypes.ts`                   | Diagnostics of a run                        | Notes    | For development                                                                                                                                      | 4 (Lab) → 4        | Stays in the Lab         |

## Suggesting and repairing

| Capability                           | Code                                               | Input → result                        | Works on                 | Limits                                                             | Class before → now                      | Remaining cost, priority                |
| ------------------------------------ | -------------------------------------------------- | ------------------------------------- | ------------------------ | ------------------------------------------------------------------ | --------------------------------------- | --------------------------------------- |
| Repeat propagation                   | `repeatGroups.ts`; workspace: `partSuggestions.ts` | A track → the same bars elsewhere     | Unassigned notes         | At least three quarters of a bar's notes must be there             | 4 → 1                                   | Judge on real files                     |
| Re-run with fixed notes              | `voice_assignment.rs`, `useSuggestions.ts`         | Tracks as fixed parts → continuations | Unassigned notes         | The separator's own mistakes; cannot stop halfway, only be ignored | 4 → 1                                   | Judge on real files                     |
| Automatic voices as a starting point | `partSuggestions.ts`                               | Voice → its unassigned notes          | Voices, unassigned notes | As good as the import                                              | 5 → 1                                   | None                                    |
| Arpeggios as parts                   | `partSuggestions.ts`                               | Detected figures by chord             | Unassigned notes         | As the detector                                                    | 4 → 1                                   | None                                    |
| Flagged-note review, confidence      | `reviewQueue.ts`                                   | Uncertain placements                  | Voices                   | Confidence is about a voice, not about a track                     | 4 → 3 (rule strip: "Placed with doubt") | A heatmap on tracks would mislead, none |
| Voice threads                        | `voiceThreads.ts`                                  | Lines between a voice's notes         | Voices or tracks         | None known                                                         | 4 → 1 (Structure: Lines)                | None                                    |
| Second opinion                       | `disagreementMap.ts`                               | Two separator runs → differing notes  | Voices                   | Two hypotheses about voices say little about a decided track       | 4 → 4                                   | Compare a run with the tracks, medium   |
| Assignment evidence                  | `assignmentEvidence.ts`                            | A note → features per voice           | Voices                   | Not the separator's scores                                         | 4 → 4                                   | Same features against tracks, medium    |
| Voice diagnostics, smart fixes       | `voiceDiagnostics.ts`, `smartFixSuggestions.ts`    | Voices → merge, split, swap           | Voices                   | Written for the separator's typical errors                         | 4 → 4                                   | [Plan](#deliberately-not-carried-over)  |
| Assignment rules, pitch range rules  | `assignmentRules.ts`, `rangeRules.ts`              | Ordered rules → voices                | Voices                   | A standing rule would compete with the musician's decisions        | 4 → 4; as selection, 1                  | None                                    |
| Protected painting                   | `paintMask.ts`                                     | Stroke → changeable notes             | Voices                   | Tracks have this already: ghosts and other tracks are out of reach | 4 → 1 by design                         | None                                    |
| Snapshots, A/B, assignment diff      | `editorBranch.ts`, `noteContentDiff.ts`            | Two states → differences              | Voices                   | Do not cover tracks                                                | 4 → 4                                   | Snapshots of tracks, medium             |

## Outside the application

Command-line examples of the engine, the exact path cover, and the research prototypes are listed
with their evidence in [research tools](research/INTEGRATION-ASSESSMENT.md).

## Deliberately not carried over

- **Ordered assignment rules.** Tracks hold what the musician decided. A stored rule that places
  notes later would be a second authority. The rule strip selects; the musician moves.
- **Voice repairs (merge, split, swap at a crossing).** They fix a partition of all notes. A track
  is a chosen subset, for which **Move to…** and **Unassign** do the same work. _Proposal:_ a
  "crossing" suggestion for two focused tracks, from `voiceDiagnostics.ts`, that lists the notes to
  exchange. It needs one new source in `partSuggestions.ts` and a command that moves two sets at once.
- **Confidence colours.** They grade the separator's guess, which no longer matters once a note is
  in a track.

## Capability matrix

"Automated" means unit tests plus tests in a real browser against the real engine. No tool here has
been judged by a musician on real transcriptions yet: that is what the
[evaluation protocol](musical-tools.md#evaluating-the-tools-on-real-music) is for.

| Capability                                  | Previous exposure                 | New exposure                                       | Validation                                         | Manual acceptance | Remaining limitations                                         |
| ------------------------------------------- | --------------------------------- | -------------------------------------------------- | -------------------------------------------------- | ----------------- | ------------------------------------------------------------- |
| Lasso, brush, connected notes, follow line  | Separation editor                 | Implemented and exposed: tool buttons, `Z`         | Automated                                          | Awaiting          | Crossing parts mislead the last two                           |
| New, add, remove, keep common               | Modifier keys (no "keep common")  | Implemented and exposed: buttons, `Z` then `1`–`4` | Automated                                          | Awaiting          | None known                                                    |
| Musical objects (chord to repeats)          | Separation editor                 | Implemented and exposed: right-click, `Z`, palette | Automated, against slow reference versions         | Awaiting          | See the inventory                                             |
| Grow and step back                          | Separation editor                 | Implemented and exposed: `Shift+E`, `Shift+Z`      | Automated                                          | Awaiting          | Order of steps is a guess                                     |
| Highest and lowest sounding line            | Separation editor                 | Implemented and exposed: `Z` then `U` or `D`       | Automated                                          | Awaiting          | Outermost is not always the tune                              |
| Notes by rule                               | Separation editor, assigning only | Implemented and exposed: `Z` then `Q`              | Automated                                          | Awaiting          | One rule at a time                                            |
| Structure analysis                          | Analysis Lab                      | Implemented and exposed: **Structure**, `Shift+K`  | Automated; engine evidence as documented for M2–M4 | Awaiting          | Misses motifs in a dense mixture; figures of 12 notes at most |
| Pinned time stretching                      | Research idea                     | Experimental, selection actions and `Shift+T`      | Unit and real browser                              | Pending           | Straight timing between held moments; notes only, never tempo |
| Workbench comparison and velocity preview   | Research demonstration            | Experimental, Evaluate                             | Unit and real browser                              | Pending           | Two readings, preview only for velocity                       |
| Aligned pitches                             | Find similar                      | Experimental, Find similar results                 | Unit and browser, MIDI export                      | Pending           | E2 retrieval, explicit review                                 |
| Find similar                                | Reconstruction workspace          | Unchanged                                          | Existing tests pass                                | Awaiting (E2)     | As before                                                     |
| Suggestions for unassigned notes            | Separation editor, for voices     | Implemented and exposed: **Suggest**, `Shift+J`    | Automated                                          | Awaiting          | As good as the separator and the repeats                      |
| Voice repairs, second opinion, rule cascade | Separation editor                 | Implemented, not exposed here on purpose           | Existing tests                                     | Not applicable    | See above                                                     |
| Compare repeats                             | Research prototype                | Partial and experimental: **Evaluate**             | Automated; real-music usefulness unknown           | Awaiting          | Same pitch level only; cannot tell error from variation       |
| Move by scale steps                         | Research prototype                | Experimental: **Evaluate**                         | Automated                                          | Awaiting          | Notes outside the scale may not return exactly                |
| Tool record and rating                      | Notes on Lab results              | Implemented and exposed: **Evaluate**              | Automated                                          | Awaiting          | 300 runs; ids only, so the file is needed to look back        |
| Ranking suspicious notes                    | Research prototype                | Research prototype                                 | Its own tests pass; below chance on real errors    | Not applicable    | Needs an error profile first                                  |
| Repair V4, acoustic V2, exact path cover    | Research prototype                | Research prototype                                 | As documented in research                          | Not applicable    | See the assessment                                            |
| Longer figures, compare a run with tracks   | None                              | Planned                                            | None                                               | Not applicable    | See the [roadmap](research/DEVELOPMENT-ROADMAP.md)            |
