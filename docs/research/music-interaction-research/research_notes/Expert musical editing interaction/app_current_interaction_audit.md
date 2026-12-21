# Audit of the current interaction model: MIDI Voice Separator reconstruction workspace (plus prior research constraints)

Scope and method. Read-only audit of the worktree `/home/user/src/mvs-audition` (branch `feat/selection-audition` @ `48f1736`, 2026-12-20). Nothing was built, run, modified or committed. History is linear: `origin/feat/w1-reconstruction-workspace` (cecb64c), `origin/feat/split-selection-by-length` (cf39a4d), `origin/feat/session-and-shortcuts` (708522c), `origin/feat/e1-interactive-part-extraction` (ad856d3), `origin/feat/e2-seeded-pattern-discovery` (afb1a2d) and `origin/docs/product-vision` (211f985) each have 0 commits that are missing from 48f1736 (checked with `git rev-list --count 48f1736..origin/<branch>` in `/home/user/src/midi-voice-separator`). The audited tip therefore contains all of them.

Evidence tags: **[code]** means I verified it by reading source at the cited path:line. **[doc]** means a repo document claims it and I did not verify it in code. **[research]** means a prior research archive in `/mnt/project-files` states it. Short paths: `EW` = `/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx`; `KC` = `/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts`; `ER` = `/home/user/src/mvs-audition/src/features/extraction/ExtractionRoll.tsx`; `XV` = `/home/user/src/mvs-audition/src/features/extraction/extractionView.ts`. The app has two workspaces: the older **separation editor** (automatic voices, paint, repair, A/B compare) and the **reconstruction / Part extraction workspace** (E1/E2/W1/W1.2). This audit is about the second. The first is described only where the two interact.

---

## Q1. What are the app's interaction primitives today, how are they composed, and what is the full shortcut map?

### Takeaway
The reconstruction workspace is built on a **select-then-verb** grammar: you select notes (click, marquee, double-click chord, arrow-step, Ctrl+A, Split-by-length narrowing), then apply a verb to the current selection. The verbs are X extract, U unassign, Shift+N new track, Find similar, and I/O audition. There is one quasi-mode, **Rapid extraction (R)**, in which the gesture itself is the verb. Every verb targets one implicit **destination** track. The roll offers no note-content editing, no lasso or brush, no loop, and no keyboard control of pattern results. Shortcuts are single unmodified keys. Several of them mean something different in the separation editor (`[`, `]`, `1`–`9`, arrows, `A`, `S`, Escape).

### Cited Findings

**Selection gestures on the roll**
- Click selects one note, replacing the selection. Shift, Ctrl or Cmd with a click toggles. Alt removes. A marquee drag replaces, adds (with Shift/Ctrl) or removes (with Alt). The marquee only becomes a marquee after a pixel threshold (`MARQUEE_THRESHOLD_PX`). The modifier is read at pointer-down. — [code] [ER:237-259, 281-309](/home/user/src/mvs-audition/src/features/extraction/ExtractionRoll.tsx)
- Double-click adds a chord cluster around the hit note (`selectCluster`, with chord tolerance from `chordToleranceTicks(ppq)`). With Alt it adds notes with the same onset; with Shift, notes with the same release. Double-click is disabled in rapid mode, and the repeat click is swallowed so that "a double-click would [not] also extract a unison underneath". — [code] [ER:296-322](/home/user/src/mvs-audition/src/features/extraction/ExtractionRoll.tsx)
- The marquee keeps its origin in musical tick and pitch. If the pointer dwells within 12 px of a horizontal edge for 180 ms or more, the view pans every 50 ms by at most 60 px. The hit test then runs on an expanded virtual viewport, so one marquee can sweep several pages and commit once. Escape during a drag abandons it, using a capture-phase listener that pre-empts the other Escape bindings. — [code] [ER:129-147, 185-213](/home/user/src/mvs-audition/src/features/extraction/ExtractionRoll.tsx)
- Only notes in `contents.selectable` can be hit. Which notes those are is set by the visibility mode. — [code] [ER:100-111](/home/user/src/mvs-audition/src/features/extraction/ExtractionRoll.tsx); [XV:31-63](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts)
- A single-note gesture (not a removal) immediately plays a short preview blip of that note. Arrow-key stepping also plays the stepped note. Blips are suppressed while the transport plays. In this workspace you cannot turn the blips off; the separation editor has an "Audition: on/off" toggle. — [code] [EW:791-793, 820](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [usePlaybackEngine.ts:244-248](/home/user/src/mvs-audition/src/features/playback/usePlaybackEngine.ts); [doc] [MANUAL_TEST_CASES.md:218-227](/home/user/src/mvs-audition/docs/MANUAL_TEST_CASES.md)
- Arrow keys select the neighbouring note. Left and Right follow onset order. Up and Down move to the nearest higher or lower note that sounds during the anchor. Shift+arrow extends the selection. The view auto-reveals the new note in time and pitch. With no anchor, stepping starts at the left edge of the view. — [code] [EW:796-821](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [XV:190-233](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts)
- Ctrl+A selects every selectable note in the current visibility mode **across the whole piece**, not only the notes on screen. The label says "Select every selectable note shown". — [code] [EW:936-940](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [KC:345-347](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts)

**Selection-refining primitive: Split by length (strip)**
- The **Split by length** button is enabled when the selection holds at least 2 notes of at least 2 distinct written tick durations, and rapid mode is off. It opens an inline strip in the selection bar with three parts:
  - a histogram with one bar per distinct exact tick duration;
  - a range slider with one step per distinct duration, and a "long ≥ X.XX beats" label;
  - **Keep long (n)**, **Keep short (m)** and × buttons.
  — [code] [ReconstructionEditorControls.tsx:100-108](/home/user/src/mvs-audition/src/features/extraction/ReconstructionEditorControls.tsx); [LengthSplitStrip.tsx:17-75](/home/user/src/mvs-audition/src/features/extraction/LengthSplitStrip.tsx)
- The suggested threshold is the upper side of the **widest ratio gap** between adjacent distinct durations; ties go to the earliest gap. Notes at or above the threshold are "long". Durations are compared as exact ticks, with no tolerance and no quantization. — [code] [lengthSplit.ts:8-43](/home/user/src/mvs-audition/src/features/extraction/lengthSplit.ts)
- A moved divider is remembered only for the exact selection-set object it was set on. Any new selection gets a fresh suggestion. — [code] [EW:242-264](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Preview:** while the strip is open, the roll draws the *short* side of the selection at 30% alpha. That is the preview of Keep long, whichever button the user is about to press. — [code] [EW:255-261](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [drawExtraction.ts:124-134](/home/user/src/mvs-audition/src/features/extraction/drawExtraction.ts); [doc] the plan says this is deliberate ("the view emphasises what Keep long keeps") [plans/2026-12-20-split-selection-by-length.md:123](/home/user/src/mvs-audition/docs/superpowers/plans/2026-12-20-split-selection-by-length.md)
- `.` keeps the long side and `,` keeps the short side, using the divider shown. The slider handles both keys itself, because global shortcuts are ignored while an input has focus. Applying replaces the selection and closes the strip. It never touches history. — [code] [EW:874-893, 969-972](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [LengthSplitStrip.tsx:54-61](/home/user/src/mvs-audition/src/features/extraction/LengthSplitStrip.tsx); [KC:321-322](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts)

**Verbs (commit operations)**
- **Extract (X):** moves the selection to the destination and clears the selection. With no destination, the status reads "Choose a destination track first, or press N". Notes already in the destination are filtered out. If nothing changes, the status reads "Already in …" and no command is dispatched. — [code] [EW:594-612, 730-736](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Unassign (U):** the same as Extract with `trackId=null`. **Per-lane "Move selection here"** buttons in the arrangement do the same for any track, or for Unassigned, without changing the destination. — [code] [EW:908-909, 1018](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [ArrangementPane.tsx:306-309, 359-362](/home/user/src/mvs-audition/src/features/extraction/ArrangementPane.tsx)
- **N** creates an empty track that becomes the destination. **Shift+N** creates a track from the selection. In both cases the track is named "Track n" and gets the next palette colour. — [code] [EW:738-751](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [partExtraction.ts:127-139](/home/user/src/mvs-audition/src/domain/midi/partExtraction.ts)
- Track commands:
  - rename by double-click on the lane name or the rename button (inline input);
  - recolour from a palette popover;
  - move up or down;
  - delete, which returns the track's notes to Unassigned and removes the track from the solo set.
  — [code] [ArrangementPane.tsx:147-180, 340-392, 419-429](/home/user/src/mvs-audition/src/features/extraction/ArrangementPane.tsx); [EW:859-872, 1054-1063](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Rapid extraction (R):** requires a destination. Turning it on or off clears the selection, the pattern preview and the excerpt. While it is on, every completed click or marquee sends the *unassigned* notes it touches to the destination and leaves owned notes in place (the status says how many). Selection commands are refused ("Leave rapid extraction to select notes"). Rapid turns itself off when the destination disappears and when a pattern search starts. The CSS class `rapid` tints the toolbar and roll frame with `--destination`. — [code] [EW:207-211, 629, 753-768, 774-787](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [EW:1127-1135](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)

**Destination selection**
- The destination can be chosen in four ways: the colour-swatch `<select>` in the editing strip, a click on a track lane, `[` / `]` (cycling and wrapping), or `1`–`9` (only the first nine tracks). Changing the destination while visibility is "Active track" clears the selection. — [code] [EW:823-839, 980-983](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [ReconstructionEditorControls.tsx:60-77](/home/user/src/mvs-audition/src/features/extraction/ReconstructionEditorControls.tsx)

**View primitives**
- **Visibility mode (V cycles; four segmented buttons):**
  - Unassigned: only unassigned notes, which are selectable.
  - With context (the default): unassigned notes over track notes drawn as ghosts at 27% alpha, which cannot be selected.
  - All tracks: every note is selectable.
  - Active track: only the destination's notes.
  — [code] [extractionSettings.ts:7-57](/home/user/src/mvs-audition/src/features/extraction/extractionSettings.ts); [XV:31-63](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts); [drawExtraction.ts:96-106](/home/user/src/mvs-audition/src/features/extraction/drawExtraction.ts)
- **Time navigation:**
  - zoom buttons, `+`/`=`, `-` (×1.6, anchored on the view centre) and `0` (fit the whole piece);
  - Ctrl+wheel zooms anchored on the pointer;
  - Page Up and Page Down pan by 80%;
  - Home or **Go to playhead** centres on the playhead;
  - clicking the ruler seeks;
  - dragging the overview box navigates;
  - during playback the view page-turns when the playhead crosses the right edge, but not while a gesture is active.
  — [code] [EW:489-585, 957-968, 456-466, 1089-1115, 1356-1391](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [ArrangementPane.tsx:74, 108](/home/user/src/mvs-audition/src/features/extraction/ArrangementPane.tsx)
- **Pitch navigation** has no keyboard shortcut. It uses buttons (−, +, Fit, ↓/↑ by 6 semitones), Shift+wheel on the roll (pan) and Ctrl+Shift+wheel (zoom at the pointer). The pitch axis spans the whole piece's range, so the axis does not move when visibility changes. — [code] [EW:177-188, 554-591, 1392-1441](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **The wheel means different things in different panes.** On the roll, a plain wheel pans time. On the arrangement, a plain wheel scrolls the track list vertically; Shift-wheel or horizontal delta pans time; Ctrl-wheel zooms time. — [code] [EW:542-585](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Layout:**
  - A horizontal splitter divides the arrangement from the roll. You can drag it, or focus it and press Up/Down for ±24 px. Its height is persisted.
  - **Fit tracks** sets that height to fit the current lanes.
  - A vertical splitter sizes the pattern dock (280–560 px, Left/Right on focus). Its width is not persisted.
  — [code] [EW:1285-1315, 1356-1366, 1486-1515](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)

**Listening primitives (two stacked controls plus mute/solo)**
- **"Listen to" select** (`ListeningMode`) offers five choices: Tracks + unassigned (mix), Original, Unassigned only, Active track, Selected notes. Mute and solo apply only in the mix. "Selected notes" seeks to the selection's first onset before playing. — [code] [XV:65-138](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts); [EW:420-454, 1153-1167](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Audition segmented control (W1.2):** Normal, Selected only (`I`) and Exclude selected (`O`). Pressing the key of the active mode returns to Normal. It acts as a filter over whatever "Listen to", mute and solo make eligible (N, N∩S, N−S). A chip shows audible/eligible counts. It reconciles in place while playing: notes that become silent fade over about 15 ms, and notes that become audible enter with a fresh attack. It is disabled during a pattern excerpt. — [code] [auditionMode.ts:15-83](/home/user/src/mvs-audition/src/features/playback/auditionMode.ts); [EW:217, 376-388, 895-902, 932-935, 1168-1196](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [doc] [selection-audition-design.md:40-71](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-selection-audition-design.md)
- **Mute (M) and solo (S)** act on the destination. Each lane has its own M and S buttons. Any solo silences every non-soloed lane, and a soloed lane sounds even when muted. **Toggling mute or solo silently switches "Listen to" back to the mix.** — [code] [EW:841-857](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [XV:80-88](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts)
- **Transport:**
  - Play/Pause (Space);
  - Stop (returns to the start);
  - a sound select (Chiptune or Piano);
  - a bar/time readout.
  
  Playback never applies controllers. There is **no loop region in this workspace**; the separation editor has one. — [code] [EW:1138-1209, 330, 362](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [doc] [part-extraction.md:241-242](/home/user/src/mvs-audition/docs/part-extraction.md); [README.md](/home/user/src/mvs-audition/README.md) "Loop a passage"

**Pattern discovery flow (E2)**
- **Find similar** is enabled with 3–64 selected notes and is disabled in rapid mode or while a search runs. A search opens the side dock and turns rapid off. — [code] [ReconstructionEditorControls.tsx:109-116](/home/user/src/mvs-audition/src/features/extraction/ReconstructionEditorControls.tsx); [EW:620-657](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- The dock contains a Pattern variation select (Exact, Allow transposition, Allow timing and rhythm variation [default], Experimental), Search again, Show seed and Audition seed.
  - Changing the variation re-runs the search at once.
  - The summary line names the count, "showing the strongest 100", a short-seed warning and "Similarity scores are heuristic".
  - A ranked list of buttons shows each result's bar position and **a percentage score**.
  - The detail panel holds Audition match, Reject match and **Extract match to {destination}**; coverage, pitch, timing and articulation percentages; and a correspondence table (seed note, match note, pitch Δ, onset Δ, length Δ, and Missing rows) with other notes in the interval.
  — [code] [PatternPanel.tsx:54-170](/home/user/src/mvs-audition/src/features/extraction/PatternPanel.tsx)
- Selecting a result reframes the view, with a time span of max(4 beats, 1.25× the match) and the pitch range revealed, and draws the target notes in teal even when they are hidden. Audition plays only the excerpt and stops at its end. — [code] [EW:672-705, 300-308](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [drawExtraction.ts:137-146](/home/user/src/mvs-audition/src/features/extraction/drawExtraction.ts)
- **Accept** works on one match at a time. It uses `assignNotes` with `protectExisting=true`. A match with any note on another track is blocked as a whole, and the status gives the reason. — [code] [EW:707-728](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Reject** adds the match index to a local set and hides it from the list. There are **no keyboard commands for results** (next, previous, accept, reject) and **no batch accept**. — [code] [EW:1541-1547](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [KC:304-388](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts) (no pattern commands registered)
- Any roll gesture clears the active match, the preview and the excerpt. — [code] [EW:770-773](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)

**Feedback surfaces**
- The status footer shows the last action's message, or the playback blocked-reason. A hover readout gives the note's pitch, bar, length in quarters, velocity, channel and owner. A progress readout shows "x of y notes extracted (p%) · r remaining". The selection count sits in the selection bar. The roll's tool panel shows a visibility hint, a teal-preview hint and empty-state text. — [code] [EW:987-1001, 1348-1355, 1462-1472, 1552-1559](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [ReconstructionEditorControls.tsx:96-99](/home/user/src/mvs-audition/src/features/extraction/ReconstructionEditorControls.tsx)
- The header has: ← Separation editor, file name, session label (unsaved marker), Undo/Redo buttons (enabled by stack depth, **no description of what will be undone**), Import MIDI, Open session, Save session, Save as…, Shortcuts. Export parts and Include unassigned sit in the transport row, together with warnings about controller events and omitted unassigned notes. — [code] [App.tsx:3577-3640](/home/user/src/mvs-audition/src/app/App.tsx); [EW:1210-1244](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)

**Full shortcut map, reconstruction workspace** ([code] [KC:304-388](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts); shared groups at [KC:390-456, 625-637](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts))

| Key | Command id | Notes |
|---|---|---|
| X | extractSelection | mutating |
| U | returnToUnassigned | mutating |
| R | toggleRapidExtraction | |
| V | cycleVisibility | |
| N / Shift+N | newDestinationTrack / newTrackFromSelection | mutating |
| [ / ] | previous/nextDestination | repeatable |
| , / . | keepShortNotes / keepLongNotes | uses the open strip's divider, otherwise the suggested one |
| 1–9 | pickDestination1–9 | collapsed to one row in the cheatsheet |
| M / S | mute/soloDestination | |
| Space | toggleExtractionPlayback | |
| I / O | auditionSelectedOnly / auditionExcludeSelected | toggle back to Normal |
| Ctrl/Cmd+A | selectAllVisible | whole piece |
| ←→↑↓ / Shift+arrows | step / extend selection | repeatable |
| = or +, -, 0 | zoom time in, out, fit | |
| PageUp / PageDown | page time | repeatable |
| Home | revealPlayhead | |
| Escape | leaveSelectionOrRapid | clears the selection first, then leaves rapid; a drag-cancel pre-empts it |
| ? / Ctrl+K | cheatsheet / command palette | shared |
| Ctrl+Z / Ctrl+Shift+Z | undo / redo | shared, repeatable |
| Ctrl+S | saveSession | shared |

- Resolution rules:
  - The first matching spec wins.
  - Key auto-repeat fires only commands marked repeatable.
  - Nothing fires while an editable field has focus.
  - Part-extraction specs are live only when that workspace is open, and the separation editor's groups only when it is not. Help, Session and Editing are shared.
  — [code] [KC:625-687](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts)
- The cheatsheet and palette are generated from the same registry. Unavailable commands are shown dimmed with a reason, not hidden. — [code] [commandCatalog.ts:53-146](/home/user/src/mvs-audition/src/features/shortcuts/commandCatalog.ts)
- **The same key means different things in the two workspaces** ([code] [KC:499-613, 175-279](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts)):

| Key | Separation editor | Reconstruction workspace |
|---|---|---|
| `[` / `]` | brush smaller/larger | previous/next destination |
| `1`–`9` | assign the selection to voice n (mutating) | make track n the destination |
| arrows | nudge or transpose notes (in repair mode) | select neighbouring notes |
| bare `A` | toggle arpeggio figures | nothing |
| `S` | nothing | solo |
| `E` / Shift+E | expand/contract the selection along the semantic ladder | not bound (no ladder) |
| `P` `B` `L` `W` `F` | paint tools | absent |
| `Tab` | step through flagged notes | absent |
| Escape | clear selection or leave paint mode | clear selection or leave rapid |

- The docs' key table is stale. [part-extraction.md:98-114](/home/user/src/mvs-audition/docs/part-extraction.md) omits I, O, `,` and `.`. The approved split design proposed `]`/`[` for keep long/short ([split-selection-by-length-design.md:44](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-split-selection-by-length-design.md)), but the plan and code use `,`/`.` because `[`/`]` were taken. [part-extraction.md:240](/home/user/src/mvs-audition/docs/part-extraction.md) still says "The roll does not scroll by itself when a drag reaches its edge", which W1's edge-scroll superseded ([code] ER:185-199). — [doc] vs [code]

### Inferences
- The grammar is noun-then-verb with one global implicit argument, the destination. Destination is a sticky mode variable that shapes the meaning of X, R, M, S, Find-similar acceptance and the "Active track" view.
- Rapid extraction is a true mode: the same click means "select" or "commit". It is mitigated by a colour frame and by auto-exit, but it is still a mode.
- Composition is shallow. Split-by-length is the only refine operator, and the Selection → Split → Audition → Extract chain is the "Select → Refine → Audition → Correct → Extract" loop the developer explicitly targets ([selection-audition-design.md:7-11](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-selection-audition-design.md)). There are no set operations beyond add, toggle and remove, no "select similar", no selection by pitch range, channel or velocity, and no saved selections.
- The selection tools that already exist in the separation editor (semantic ladder E, lasso, brush, wand, follow-line) were not ported to the reconstruction roll. The commercial workflow map nevertheless claims the product "today" has "box/lasso/paint" extraction ([04-workflow-maps.md:52](/mnt/project-files/midi-reconstruction-commercial/04-workflow-maps.md)). That is true only of the separation editor's voices, not of E1 tracks.

### Gaps
- Native-window focus behaviour, for example whether a focused `<select>` or slider swallows shortcuts after use, is untested. Docs say native and musician acceptance are pending ([reconstruction-workspace.md:96](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)).
- I did not run the app, so the visual salience of the colours, the rapid tint and the dimming is unobserved.

---

## Q2. What distinct kinds of state exist (document, selection, view, listening, proposal), and where are they conflated or separated in code?

### Takeaway
The architecture separates state cleanly by **lifetime**: undoable document, session-persisted settings, per-visit view cache, and component-local transient state. It does **not** separate it by **user intent**. Two listening controls overlap. Two parallel assignment layers (voices and tracks) share one undo stack across two workspaces. Mute/solo and the selection reach into listening implicitly. The selection is silently pruned by view changes and cleared by verbs. The undo stack is snapshot-based, carries no labels, and spans actions taken in the other workspace.

### Cited Findings
- **Document (undoable).** `EditorDocumentState` holds the project, sparse `noteEdits`, `voiceOverrides`/order/labels, `rangeAssignedNoteIds`, provenance and `extraction` (tracks + ownership + nextTrackNumber) in one atomic value. — [code] [editorDocument.ts:17-27](/home/user/src/mvs-audition/src/app/editor/editorDocument.ts)
- Extraction commands reach it through `{kind:"extraction"}`:
  - createTrack, renameTrack, recolorTrack, moveTrack, deleteTrack and assignNotes are all undoable;
  - track rename, recolour and reorder are therefore on the same stack as musical edits.
  — [code] [editorCommand.ts:23-73](/home/user/src/mvs-audition/src/app/editor/editorCommand.ts); [partExtraction.ts:62-77](/home/user/src/mvs-audition/src/domain/midi/partExtraction.ts); [App.tsx:543-549](/home/user/src/mvs-audition/src/app/App.tsx)
- **The undo model is memento/snapshot, not command-inverse.** `pushHistory` stores the whole prior document, sharing unchanged parts by reference. The depth is 500, raised from 50 "because rapid extraction makes one step per gesture". There is no entry label, so the Undo button and status cannot say what will be undone. — [code] [editorHistory.ts:16-70](/home/user/src/mvs-audition/src/app/editorHistory.ts); [App.tsx:2309-2326, 3591-3606](/home/user/src/mvs-audition/src/app/App.tsx); [doc] [part-extraction.md:164-168](/home/user/src/mvs-audition/docs/part-extraction.md)
- Ownership is a map split into 256 buckets, and a gesture copies only the buckets it touches. A command that changes nothing makes no undo step. — [doc] [part-extraction.md:164-168, 193](/home/user/src/mvs-audition/docs/part-extraction.md)
- "Extraction, voice and note edits undo in the order they were made" on one stack shared with the separation editor. Ctrl+Z in the reconstruction workspace can therefore undo a separation-editor voice edit or note repair that is not visible there. — [doc] [part-extraction.md:164](/home/user/src/mvs-audition/docs/part-extraction.md); [code] the shared handler [App.tsx:2309](/home/user/src/mvs-audition/src/app/App.tsx)
- **Selection is not undoable.**
  - It is local React state in `ExtractionWorkspace` (`useState(NO_IDS)`), plus an `anchorId`.
  - It is one global set of note ids, not per track.
  - It is not persisted in sessions, and it is lost on leaving the workspace, because the component unmounts.
  - It is separate from the separation editor's own `selectedNoteIds` in App.
  — [code] [EW:205-206](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [App.tsx:383, 3577-3672](/home/user/src/mvs-audition/src/app/App.tsx); [doc] [part-extraction.md:149](/home/user/src/mvs-audition/docs/part-extraction.md)
- **The selection is silently pruned** to `contents.selectable`. Changing visibility, extracting, undoing or changing the destination in Active view drops notes from the selection with no message. — [code] [EW:226-240, 826](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [doc] "Hidden selections are pruned" [reconstruction-workspace.md:14](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)
- **Verbs clear the selection.** Extract, Unassign, Move-to-lane, New track and rapid toggling all clear it. Undoing an extraction does **not** restore the selection that produced it. — [code] [EW:610, 745, 762](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- **Session-persisted settings (not undoable).** `ExtractionWorkspaceSettings` holds isOpen, visibility, activeTrackId (the destination), mutedLaneIds, arrangementHeight and exportUnassigned. They live in App state and are saved in the `.cvsproj` (format 3). — [code] [extractionSettings.ts:37-57](/home/user/src/mvs-audition/src/features/extraction/extractionSettings.ts); [App.tsx:440-447](/home/user/src/mvs-audition/src/app/App.tsx); [sessionFile.ts:81, 711-726](/home/user/src/mvs-audition/src/features/session/sessionFile.ts)
- Because the destination is a non-undoable setting, undoing `createTrack` can leave `activeTrackId` pointing at a track that no longer exists. The workspace then treats the destination as null, and rapid auto-exits. — [code] [EW:153-154, 207-211](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx) (inference from the code path)
- **Per-visit view cache.** The time window, pitch window and stopped playhead are kept in `extractionViewportRef`, keyed by `extractionWorkspaceKey`, which increments on import and session open. They are restored on return from the separation editor. — [code] [EW:104-109, 190-203, 396-403](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [App.tsx:448-451, 1810-1820](/home/user/src/mvs-audition/src/app/App.tsx)
- **Component-local transient state, reset on remount** ([code] [EW:205-309](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)):
  - selection and anchor;
  - rapidRequested;
  - status;
  - **listening** (Listen-to mode);
  - **auditionMode**;
  - **soloed** (not saved, while mute is saved);
  - split strip open state and threshold override;
  - all pattern state: open, seed, variation, proposal, searching, error, active index, **rejected set**, preview and excerpt notes;
  - dock width.
- **Two overlapping listening controls.** `ListeningMode="selection"` ("Selected notes") ignores mute and solo and seeks to the selection. `AuditionMode="selected"` (I) intersects with mute, solo and the Listen-to choice and never moves the playhead. The design spec explicitly left the older mode unchanged: "consolidating it is a follow-up". Selecting "Listen to: Selected notes" and also pressing I is legal. — [code] [XV:65-73, 105-138](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts); [EW:343-345, 377-383](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [doc] [selection-audition-design.md:44-45](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-selection-audition-design.md)
- **Implicit cross-state couplings:**
  - toggling mute or solo forces "Listen to" back to the mix [code] [EW:850-851, 856];
  - any roll gesture discards the active pattern match and preview [code] [EW:770-773];
  - toggling rapid clears the selection and preview [code] [EW:758-762];
  - pattern search turns rapid off [code] [EW:629];
  - the pattern excerpt replaces the playback source and disables the audition control [code] [EW:318-332, 376-383, 896-899];
  - in Exclude selected, extracting clears the selection, so the extracted notes become audible again; in Selected only, the transport falls silent [doc] [selection-audition-design.md:70-71].
- **Proposal state (E2)** is transient and outside the document:
  - It holds the immutable project snapshot it was computed against and is invalidated when the notes or PPQ change.
  - An ownership change re-evaluates acceptance preconditions.
  - Rejections are indices into the current result list, so they are lost on re-search, on a change of variation (which re-searches) and on closing the dock.
  - "Closing the search or reopening the workspace discards its temporary results and rejections."
  — [code] [EW:266-309, 620-670](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx); [doc] [pattern-discovery.md:28-30](/home/user/src/mvs-audition/docs/pattern-discovery.md)
- **Two parallel "part" concepts.**
  - *Voices* (the separator's hypothesis; every note always has one; re-run replaces them) live in `voiceOverrides`.
  - *Destination tracks* (only musician-confirmed, may be polyphonic, start empty) live in `extraction`.
  - "With separate layers, neither workflow can disturb the other."
  - Each layer has its own mute/solo semantics: voices have an exclusive solo plus mute plus level, and loop; tracks have a solo set plus mute and no loop. Each layer also has its own export ("Export MIDI" for voices vs "Export parts").
  — [doc] [part-extraction.md:155-158, 91-92](/home/user/src/mvs-audition/docs/part-extraction.md); [doc] [README.md](/home/user/src/mvs-audition/README.md) "Per-voice mute and level"; [code] [XV:80-88](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts)
- **Colour and selection semantics** ([code] [drawExtraction.ts:14, 96-146](/home/user/src/mvs-audition/src/features/extraction/drawExtraction.ts); [XV:10](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts); [partExtraction.ts:45-58](/home/user/src/mvs-audition/src/domain/midi/partExtraction.ts); [doc] [reconstruction-workspace.md:18](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)):
  - Unassigned notes are neutral slate `#93a7c4`.
  - Tracks cycle through a 12-colour palette (sky, amber, emerald, rose, violet, orange, lime, pink, cyan, fuchsia, yellow, indigo).
  - Ghosts are drawn at 0.27 alpha.
  - **Selected notes are drawn last as a white fill with an orange (`#f97316`) 2 px halo, so the owner colour is hidden while a note is selected.**
  - The split preview dims selected notes to 0.3 alpha.
  - Pattern previews are teal `#2dd4bf` with a pale outline.
  - The rapid frame and the destination swatch use the destination colour.
  - Excluded or muted notes get no visual treatment: "No visual treatment of excluded notes on the roll this milestone" ([selection-audition-design.md:53-55](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-selection-audition-design.md)).
- Export result and readiness: `setExportResult(null)` runs on every extraction dispatch and on undo/redo. — [code] [App.tsx:543-549, 2309-2326](/home/user/src/mvs-audition/src/app/App.tsx)

### Inferences
Candidate problem catalogue, framed as design hypotheses for the package to test:

1. **Mode errors.**
   - Rapid extraction makes a click commit (it is mitigated, but it remains a classic mode).
   - Keys mean different things across the two workspaces: `1`–`9` *assign* in one and *choose a destination* in the other, and arrows *nudge notes* in repair mode in one and *select* in the other. Cross-workspace habit transfer could therefore mutate notes.
   - The destination is a sticky global argument of X, R, M, S and Accept, so the same X keystroke does different things depending on a choice made minutes ago.
2. **State conflation.**
   - "Listen to: Selected notes" and "Audition: Selected only" are two routes to nearly the same goal, with different rules on mute/solo and on the playhead.
   - Mute/solo implicitly rewrites Listen-to.
   - Undo history is shared across workspaces, so the undo stack conflates separation-editor edits with extraction.
   - Track cosmetics (rename, colour, order) consume undo steps alongside ownership changes.
3. **Hidden state.**
   - Selection pruning by visibility is silent.
   - Ctrl+A catches off-screen notes.
   - Solo is not persisted while mute is, so a reopened session may sound different from how it was left in a surprising direction.
   - Rejected pattern results vanish on re-search.
   - The undo target is unlabelled.
   - Excluded or silenced notes look identical to audible ones on the roll.
   - The pattern dock's teal shows notes that the current visibility hides.
4. **Missing or misleading feedback.**
   - The split preview always dims the *short* notes, even when the user is about to press Keep short.
   - Selection paints over the owner colour, so in All-tracks view the user cannot see which tracks the selected notes belong to before pressing X or U.
   - No undo description.
   - The `silentAuditionReason` call passes the in-piece count twice, so "nothing ahead of the playhead" is never distinguished from "nothing anywhere" at Play time ([code] [EW:429](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx) passes `auditionCounts.audible` for both `audibleInPiece` and `audibleAhead`).
5. **Viscosity.**
   - Destructive-to-selection verbs mean a mis-extract needs Undo and then a full reselect.
   - The destination limit for `1`–`9` is nine tracks.
   - Patterns are accepted one at a time with no keyboard.
   - Each distinct exact tick duration gets its own histogram bar and slider step, so humanized Melodyne or Basic Pitch durations could produce dozens of near-identical bars and an unusable slider (inference: the code has no duration binning).
   - Pitch has no keyboard zoom or pan.
   - No loop exists for repeated audition while refining.
6. **Premature commitment / provisionality.** No intermediate "proposed ownership" state exists for manual work. Only E2 has preview → accept, while manual selection goes straight to X. The only provisional layer is the selection itself, and it is fragile (cleared or pruned).
7. **Consistency.**
   - Wheel semantics differ between the arrangement (vertical scroll) and the roll (time pan).
   - The tracks' solo is a set, while the separation editor's voice solo is exclusive.

### Gaps
- I did not test whether `currentSessionState` dirty-tracking counts visibility or mute changes as unsaved edits. Settings are in the session file, but the dirty-marker computation (`sessionMarker`) was not traced.
- I did not determine whether the hidden-but-teal pattern targets can be acted on, for example whether selecting them is impossible in the current visibility mode while Accept still writes them.

---

## Q3. Which planned features (plans/docs) would be expensive to reverse architecturally?

### Takeaway
The commitments that are most expensive to reverse:
- **stable note ids plus a two-layer ownership model** (voices vs destination tracks), both on **one snapshot-based, unlabelled, cross-workspace undo stack**;
- **selection as transient, non-undoable local component state**;
- the planned W2 "explicit edit modes" in the reconstruction rail, the first deliberate move toward a moded tool palette;
- the E3 to E5 path of proposals that write through `assignNotes` with guards.

Each of these shapes every later interaction (W2–W5, E3–E5, V4 repair queue, symbolic claims).

### Cited Findings
- W2 will bring note creation, deletion, move, pitch, onset, duration and velocity editing into the reconstruction roll "through existing editor document commands". W2 should also "give the rail/contextual editing strip explicit edit modes, a snap/pitch grid policy and a compact selected-note inspector" and "distinguish selection from move, resize and draw intents". "One gesture should yield one undo history entry spanning content and ownership." — [doc] [reconstruction-workspace.md:57-58](/home/user/src/mvs-audition/docs/reconstruction-workspace.md); [doc] [DEVELOPMENT-ROADMAP.md:25](/home/user/src/mvs-audition/docs/research/DEVELOPMENT-ROADMAP.md)
- W3 will add passage and selection loops and playhead following on the existing playback hook. It "can reuse the engine's per-note run and `setAudible`". W4 adds a waveform pane "in the vertical stack" on the shared timeline. W5 covers "navigable selections, multi-note gestures, contextual commands, track management and keyboard efficiency". W6 is end-to-end musician validation, measuring time, interaction count, correction effort and fatigue. — [doc] [DEVELOPMENT-ROADMAP.md:26-29](/home/user/src/mvs-audition/docs/research/DEVELOPMENT-ROADMAP.md); [reconstruction-workspace.md:49, 58](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)
- E3, reviewed batch extraction, reuses E2 proposals, explicit review, overlapping-candidate conflicts and atomic ownership preconditions as "one undoable batch, no implicit ownership changes". E4 adds destination profiles (register and polyphony first). E5 adds anchor constraints with a scoped re-solve, pinned reviewed regions and preview of moves. — [doc] [DEVELOPMENT-ROADMAP.md:41-43](/home/user/src/mvs-audition/docs/research/DEVELOPMENT-ROADMAP.md)
- Established decisions: observations, inferred structures and confirmed ownership are kept separate; "Selection auditioning is a transient listening filter, never document state". — [doc] [DECISIONS.md](/home/user/src/mvs-audition/docs/research/DECISIONS.md)
- "Destination tracks are a layer beside voices, not a reuse of them". "The layer stores note ids only". "It shares the editor's document, undo stack, snapshots and sessions". Session format 3 is written whenever tracks exist, and older builds refuse it. — [doc] [part-extraction.md:155-168, 197-205](/home/user/src/mvs-audition/docs/part-extraction.md)
- "The workspace has its own roll". The existing `PianoRoll` (2,275 lines) was not reused because it "assumes 4/4… redraws fully… does not skip notes outside the window". Two independent roll implementations therefore exist. — [doc] [part-extraction.md:170-173](/home/user/src/mvs-audition/docs/part-extraction.md); [code] file sizes: PianoRoll.tsx 2,275 lines, ExtractionRoll.tsx 328, ExtractionWorkspace.tsx 1,562, App.tsx 6,416
- The keyboard registry gives one key different meanings per workspace by group, and "a new command cannot leak into the other workspace by omission". Every new reconstruction command must find a free single key within this scheme. — [code] [KC:625-637](/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts)
- The V4 proposal is a separate non-destructive repair layer with "effective notes derived, never stored". It adds `protected` status for track-owned notes and `stale` on dependent edits, and the queue sits on the shared undo stack. — [research] [v4/07-repair-architecture.md:72-115](/mnt/project-files/midi-voice-research/v4/07-repair-architecture.md)

### Inferences
- **Shared undo plus unlabelled snapshots.** Adding labels later is cheap. Splitting history per workspace, or making the selection part of undo, gets harder with each new command family (W2 content edits, E3 batches, V4 repairs), because all of them are being designed to land on one stack.
- **Selection as local component state.** W5's "navigable selections" and E3/E4 review flows, for example "selection history", "saved selections" or "selection as query", would need the selection lifted into a durable, possibly undoable store. That refactor gets costlier as W2 adds edit intents that read the selection.
- **W2 explicit edit modes.** Adding draw, move and resize tool modes to the reconstruction rail commits the app to a moded tool paradigm, like the separation editor's paint/repair modes, which UX_IMPROVEMENTS already flags as a "Why isn't my click doing what I expect?" problem ([doc] [UX_IMPROVEMENTS.md:161-169](/home/user/src/mvs-audition/docs/history/UX_IMPROVEMENTS.md)). The alternative, modeless direct manipulation with handles, hot zones or modifiers, should be decided **before** W2, because gesture vocabulary is hard to change once it becomes habit.
- **Two listening controls.** If W3 builds loops on top of both `ListeningMode` and `AuditionMode`, consolidating them later touches every listening path.
- **Two parts layers (voices vs tracks), two rolls, two keymaps.** The doc says a fresh import still lands in the separation editor, and W2 "can then make it [reconstruction] the default". That decision fixes which mental model, voices or tracks, users meet first ([reconstruction-workspace.md:93](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)).

### Gaps
- None of W2–W5 has a design spec in `docs/superpowers/specs/` yet. Only split-by-length and selection-audition specs exist. The concrete W2 edit-mode design is therefore unknown.

---

## Q4. What design assumptions does the developer state or imply?

### Takeaway
The stated assumptions:
- the musician's authority over ownership is paramount;
- manual extraction is a sufficient product;
- selection refinement is fast;
- listening is the main verification channel;
- the workflow is select → refine → audition → extract into one destination at a time.

The implied assumptions:
- notes can be judged in isolation by exact tick lengths;
- the user remembers the destination and the mode;
- toolbar buttons with single-key equivalents suffice;
- the user will discover keys through `?` and Ctrl+K.

No timing, gesture-count or user-study evidence backs any of these yet.

### Cited Findings
- "A sufficiently mature manual workflow is itself a successful product." The principles: "Assist musical judgment and preserve the musician's authority over note content and part ownership"; "Prioritize responsive navigation, reliable editing, easy auditioning and reversible operations"; "Prefer automation that… offers inspectable proposals… Let the musician decline or revise suggestions". — [doc] [product-vision.md:15-28](/home/user/src/mvs-audition/docs/product-vision.md)
- The originating workflow: Suno arrangement → audio → Melodyne (or another) MIDI → correct missed notes, harmonics and timing → extract parts → DAW. — [doc] [product-vision.md:5-13](/home/user/src/mvs-audition/docs/product-vision.md)
- "Manual testing of Split by length showed that refining a selection is fast, but the musician could not *hear* a selection on its own before deciding to extract it." The stated target loop is **Select → Refine → Audition → Correct → Extract**. — [doc] [selection-audition-design.md:7-11](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-selection-audition-design.md). This is the only recorded musician observation in the docs read. Every acceptance item is still marked "pending".
- Split-by-length assumes "one channel often carries two musical roles: sustained chord tones and short decorative notes" (chiptune), and that "a musician can see the difference at a glance". Its non-goals include "No automatic classification of the whole piece". A fixed musical cut-off was rejected as "tempo/notation dependent". — [doc] [split-selection-by-length-design.md:7-31](/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-split-selection-by-length-design.md). The task brief's "duration filter 5 seconds" does **not** appear in the repo. The only "5 seconds" is the autosave check in [MANUAL_TEST_CASES.md:483](/home/user/src/mvs-audition/docs/MANUAL_TEST_CASES.md). Durations are in ticks and labelled in beats ([code] LengthSplitStrip.tsx:31, 63).
- "Extraction changes who owns a note, never when it plays". Tracks are polyphonic and "not tied to MIDI channels". There is one export track per destination, and controllers are deliberately not divided among parts. — [doc] [part-extraction.md:16-17, 136-147](/home/user/src/mvs-audition/docs/part-extraction.md)
- Mute/solo "apply to the first choice only, so a forgotten mute never changes the answer to 'what is left?'" — [doc] [part-extraction.md:61-64](/home/user/src/mvs-audition/docs/part-extraction.md); [code] [XV:97-104](/home/user/src/mvs-audition/src/features/extraction/extractionView.ts)
- "Rapid extraction… is never on when you open the workspace". Manual acceptance asks that rapid "is never on by surprise". — [doc] [part-extraction.md:36-41](/home/user/src/mvs-audition/docs/part-extraction.md); [MANUAL_TEST_CASES.md:603-610](/home/user/src/mvs-audition/docs/MANUAL_TEST_CASES.md)
- W1 audit of observed friction: the separation editor exposed "many feature-specific controls"; "Destination choice and selection scope are easy to confuse"; and E2 results "took height from the roll". The responses were contextual controls beside the roll, a colour-coded destination picker, a side dock, and retention of the viewport across visits. — [doc] [reconstruction-workspace.md:9-16](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)
- Remaining usability issues the developer names:
  - dense music needs pitch zoom or more roll height at low resolutions;
  - "whether a collapsible track list would further reduce friction";
  - "Overlapping identical unisons and ambiguous pattern matches still require musician judgment";
  - vertical drag autoscroll is a future refinement.
  — [doc] [reconstruction-workspace.md:55, 91-96](/home/user/src/mvs-audition/docs/reconstruction-workspace.md)
- Mouse-first, with toolbar buttons that carry key hints (the `<kbd>X</kbd>` and `<kbd>U</kbd>` labels, and titles naming keys). Pitch has no keyboard route. Pattern review is mouse-only. — [code] [ReconstructionEditorControls.tsx:117-144](/home/user/src/mvs-audition/src/features/extraction/ReconstructionEditorControls.tsx); [EW:1392-1441](/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx)
- Performance assumptions (headless Chromium, no GPU, one Windows machine):
  - box select 17–33 ms;
  - one rapid extraction 18–80 ms;
  - undo 18–80 ms;
  - start playback 109–134 ms at 1,292 notes and 880–913 ms at 20,000 notes;
  - "the interface can pause for about 0.2 seconds while it plays" at 20,000 notes.
  — [doc] [part-extraction.md:216-234](/home/user/src/mvs-audition/docs/part-extraction.md)
- Evaluation assumption: "Synthetic success and simulated gestures do not establish musical validity or user benefit". Musician studies are still required. — [doc] [DECISIONS.md](/home/user/src/mvs-audition/docs/research/DECISIONS.md)

### Inferences
Implied assumptions worth challenging:

1. **One destination at a time is enough.** Interleaved parts (for example a bass and a melody alternating in one channel) need repeated destination switching between gestures.
2. **Exact written tick duration is a meaningful role cue.** True for chiptune and quantized MIDI, doubtful for Melodyne or Basic Pitch performed durations. V4 found durations to be the worst-transcribed attribute.
3. **The user tolerates the selection being thrown away after each verb.**
4. **Hearing is checked through mode toggles rather than gestures**, for example there is no momentary "hold to audition" or scrub.
5. **Discoverability through `?` and Ctrl+K compensates for many single-letter keys.**
6. **Visual inspection of a 2D piano roll is the primary representation.** There is no lane-per-track roll in the reconstruction workspace, though the separation editor has a voice-lane view.
7. **Undo is the safety net for misclicks in rapid mode**, rather than preview before commit.

### Gaps
- No time-on-task, gesture count or error-rate data exist for E1, W1 or W1.2. W6 and the V3 H1 protocol are unexecuted. The commercial research's "cheapest falsifier" (Dave timing four demo tasks, plus a RipX MIDI-import test) has not been run.

---

## Q5. What did prior research find that constrains interaction design?

### Takeaway
The research consistently points to the same set of constraints:
- **abstention over weak suggestions**, with five or more notes for pattern queries;
- **explanations rather than percentages**;
- **confirmed decisions as hard constraints**, and **scoped, previewed re-solves**;
- **one-step undo for every operation, including batches**;
- **small review queues that may be empty**;
- **cheap musician assertions, such as key regions or a named pitch, as the highest-leverage input**.

The current E2 UI departs from several of these: it allows 3–4 note seeds with a warning only, shows percentage scores, has no chance calibration, accepts one match at a time, and has no keyboard review or "Accept all confident".

### Cited Findings
- **V3 (query by example).**
  - "Short selections are not distinctive. Three notes return mostly chance matches; from five notes calibrated precision is above 97%. The application should abstain and suggest extending the selection."
  - Recommendations: R2 "Abstain below five notes; show 'Confident' and 'Also possible' groups; never uncalibrated suggestions by default"; R1 "results with transformation and correspondences, no percentages".
  - Chance calibration on shuffled copies took real-motif precision from 46% to 94% at 63% recall.
  — [research] [v3/01-executive-summary.md:15-31, 49-50](/mnt/project-files/midi-voice-research/v3/01-executive-summary.md)
  - Compare the current UI: Find similar is enabled from 3 notes, the summary only warns ([code] ReconstructionEditorControls.tsx:111; PatternPanel.tsx:92-94; [doc] pattern-discovery.md:43-45), and scores show as percentages ([code] PatternPanel.tsx:109, 140-142). DECISIONS.md lists calibration as "Provisional… remains unintegrated".
- **V3 (musician-correction simulation).**
  - "Labelling the repository's Global output from one confirmed fragment per part and then correcting segment by segment reached 100% in a median of 8 simulated gestures (chorales 2)."
  - "Whole-piece re-solves disturbed a median of 162 already-correct notes per piece; scoping… cut this to 50 and reduced gestures from 26 to 18. Confirmed and reviewed notes must be hard constraints."
  - Register-based profiles from one example bar per hand reached 86%.
  - Re-voiced chord progressions and equal-range counterpoint stay hard (50–68%).
  — [research] [v3/01-executive-summary.md:32-42](/mnt/project-files/midi-voice-research/v3/01-executive-summary.md)
- **V3 interaction-design rules and flows** ([research] [v3/08-interaction-design.md:27-73](/mnt/project-files/midi-voice-research/v3/08-interaction-design.md)):
  - F1 includes "Step through with keys (next/previous, accept, reject, accept and assign to track T)", audition "alone, then in context (A/B)", "*Accept all confident* is one gesture", and toggling individual notes in or out of a partial match.
  - Design rules: "Prefer abstaining to guessing", "Batch by confidence, not by count", "Show what was relaxed… never a percentage", "Corrections are constraints", "Do not disturb", "Assigned notes stay searchable. Mark, do not hide", "Every operation is undoable as one step".
  - Listed usability risks: result floods, overlapping ghost outlines, over-trust in "confident", re-solves moving notes the user "looked at but did not mark", unclear mode vocabulary, and segment gestures being harder on interleaved lines.
  - Current gaps against these rules: no keyboard stepping, no batch, no partial-match toggling, rejections not stored as constraints, and no in-context A/B for matches (audition plays the excerpt only) ([code] EW:672-705; PatternPanel.tsx).
- **V3 evaluation protocol.** S2 simulates interaction cost with gesture weights ("click 1 unit, lasso 3, brush stroke 2, review of one…") before H1, a 5–8 musician within-subject study that records selection, brush and lasso action counts. — [research] [v3/09-musician-benefit-protocol.md:5-71](/mnt/project-files/midi-voice-research/v3/09-musician-benefit-protocol.md)
- **V4 (repair).**
  - "Repeated passages are good at finding where to look and bad at deciding what is wrong". Even at match ≥ 0.9, differences were errors only 25–39% of the time.
  - "One musician-confirmed occurrence doubles pattern-repair precision".
  - "A review queue that shows the top 5 suggestions per piece is 83–100% precise on corrupted material, but it must be allowed to be empty".
  - Recommendation R1 is a "Suspicious notes" review queue for likely ghosts and same-pitch fragments: "at most 5 per section, and empty when nothing qualifies… 86.8% precision".
  - "Show reasons and ranks, not percentages".
  - Do not ship inserts, splits, duration repair or retiming.
  - "DAW-style clean-up hurts" (note F1 0.786 → 0.644).
  — [research] [v4/01-executive-summary.md:7-70](/mnt/project-files/midi-voice-research/v4/01-executive-summary.md)
- **V4 review interaction spec** ([research] [v4/07-repair-architecture.md:80-115](/mnt/project-files/midi-voice-research/v4/07-repair-architecture.md)):
  - a ranked side queue reusing `reviewQueue.ts` stepping (next/previous, wrapping) that says "No suggestions here";
  - an inspect panel with two confidences and reasons;
  - audition as observed, as repaired and as audio, with A/B;
  - Accept, Reject or Modify, each one undo step; "A rejection is remembered so the proposal is not offered again";
  - batch "shows a count and a list first, and is one undo step";
  - track-owned notes are `protected` and visible only in All tracks view with a lock;
  - proposals go `stale` when their dependencies are edited.
- **Symbolic engine study** ([research] [symbolic-music-engine-research/01-executive-summary.md:12, 32-33](/mnt/project-files/symbolic-music-engine-research/01-executive-summary.md); [07-query-composition.md:109-122](/mnt/project-files/symbolic-music-engine-research/07-query-composition.md)):
  - "A few musician confirmations (key regions) did more for precision than any algorithmic technique tried". R4: "Make key confirmation a first-class, cheap musician action (inspector panel)".
  - R3: "abstain when expected chance hits exceed about one per piece". One-bar contour queries gave 278 false hits (10% precision); two-bar positive queries were exact.
  - "Show which interpretation each hit relied on… so that a musician can correct the interpretation once and have every query benefit".
  - Robust negation plus asserted keys took "motif over different harmony" from 37% to 85% precision.
- **Symbolic operations as proposals.** Outcomes include `NeedsInput` ("a fork where the outcomes differ musically… The musician's answer becomes an explicit parameter") and `Infeasible` ("Nothing is relaxed silently"). Proposals are previewed on a copy and accepted only if their before-states are still current. — [research] [symbolic-music-engine-research/08-semantic-operations.md:21-27](/mnt/project-files/symbolic-music-engine-research/08-semantic-operations.md)
- **Transcription refinement (acoustic).**
  - The smallest credible product is "an inspection view inside the Rust MIDI app: spectrogram under the piano roll, the selected note's partials marked shared/unshared with other sounding notes, slow-down at pitch, A/B against the MIDI".
  - Then, gated by a Melodyne reality check, "a review queue limited to two decisions" that may be empty and says "can't tell".
  - "The best human input is 'about here, around this pitch'". The top candidate was right 35–61% of the time with an onset and pitch range, versus 8–16% without.
  — [research] [transcription-refinement-research/01-executive-summary.md:42-53](/mnt/project-files/transcription-refinement-research/01-executive-summary.md)
  - V2 narrows this: only a **named pitch** plus approximate time recovers missing notes (34% at 10% false accepts). Pitch ranges, "an attack here" and bar-level requests fail. Guidance: "Ask for a pitch, not a region. A note-name or keyboard click plus 'about here'". — [research] [transcription-refinement-research/v2/01-executive-summary.md:3-25](/mnt/project-files/transcription-refinement-research/v2/01-executive-summary.md); [v2/07-human-constraints.md:3, 57](/mnt/project-files/transcription-refinement-research/v2/07-human-constraints.md)
- **Melodyne gap.**
  - "No Melodyne evidence exists yet" (V3).
  - "There is no Melodyne material in V4".
  - Acoustic V2 asks Dave to run the Melodyne comparison locally first. If Melodyne leaves 5% or more of notes missing, build the named-pitch check.
  
  Melodyne error rates are therefore unknown, and so is the real share of the musician's time that goes to note-content correction versus ownership. — [research] [v3/01-executive-summary.md:25](/mnt/project-files/midi-voice-research/v3/01-executive-summary.md); [v4/01-executive-summary.md:31](/mnt/project-files/midi-voice-research/v4/01-executive-summary.md); [transcription-refinement-research/v2/01-executive-summary.md:73-77](/mnt/project-files/transcription-refinement-research/v2/01-executive-summary.md)
- **Commercial research.**
  - "The smallest valuable product is mostly built: the current E1 workspace" plus "one small, unbuilt piece, a non-destructive density view that hides notes below a velocity or length threshold without deleting them, because users already filter and redraw".
  - It recommends postponing E2, E3, E4/E5, the R1 queue and harmonic analysis: "None answers a documented complaint".
  - Chiptune/VGM users "delete low-velocity harmonics → redraw by ear → assign one tracker channel per line", with an observed complaint of pausing "every 10 seconds".
  - All product timings are "assumption". The cheapest test is Dave timing himself on demo tasks.
  — [research] [midi-reconstruction-commercial/01-executive-summary.md:15-17](/mnt/project-files/midi-reconstruction-commercial/01-executive-summary.md); [04-workflow-maps.md:39, 45-57, 103](/mnt/project-files/midi-reconstruction-commercial/04-workflow-maps.md)
- **Music software opportunities.** The top pick, Notation-ready MIDI → MusicXML on the voice-separation engine, implies future interaction needs (spelling, voicing, quantization review) beyond ownership. It is not directly about the current workspace. — [research] [music-software-opportunities/01-executive-summary.md:5-13](/mnt/project-files/music-software-opportunities/01-executive-summary.md)

### Inferences
- The split-by-length strip is a partial, selection-scoped form of the commercial study's "density view" (it covers length but not velocity, and it is not a persistent view filter). Velocity-based thinning ("delete low-velocity harmonics") has no primitive today.
- Research says musician assertions (a confirmed occurrence, a key region, a named pitch, a reviewed region) are the highest-leverage input. The current interaction model has only two kinds of assertion: ownership, and an ephemeral E2 rejection. Key confirmation, "reviewed/pinned" regions and named-pitch hints have no place in the state model yet. Adding them means adding a new persistent claim/assertion layer, which is exactly the separation that V4 and the symbolic study propose.
- E3 and the V4 queue both assume keyboard-driven next/previous/accept/reject review on one undo stack. The current E2 dock has neither keyboard review nor batch undo semantics, so the review interaction pattern is not yet established in this workspace. Only the separation editor's flagged review (Tab, Shift+Tab) exists.

### Gaps
- No archive reports real musician use of any reconstruction UI. Every gesture count is simulated (V3 P2), and every user timing is an assumption (commercial).
- I did not read V1/V2 in depth. Their summaries concern separator algorithms, timing architecture and functional parts, and contain little that is directly interaction-specific. V2's "functional parts from tolerant streams [inferred]" ([v2/01-executive-summary-v2.md:31](/mnt/project-files/midi-voice-research/v2/01-executive-summary-v2.md)) may bear on the "tracks = voices" question but was not examined further.
- The transcription-refinement inspection view, with a spectrogram under the piano roll, is only a proposal. W4 plans a waveform pane, not a spectrogram, and there is no design yet for how note selection would link to partial display.
