# Chiptune Voice Separator

## Purpose

Chiptune Voice Separator helps musicians reconstruct independently editable musical parts from
imperfect MIDI transcriptions of audio arrangements. It imports Standard MIDI Files, supports note
correction and manual part extraction, offers heuristic voice assignments and pattern search to
reduce repetitive work, and exports separated tracks for further composition in a DAW.
See the [product vision](docs/product-vision.md) for the originating workflow and development priorities.

## Current capabilities

- Native Tauri 2 desktop window.
- MIDI-file selection through the Tauri dialog plugin.
- Rust MIDI parsing with `midly`; owned, serializable MIDI DTOs returned to the frontend.
- Heuristic voice assignment with a per-note confidence score and reason code (channel
  continuity, closest pitch, forced new voice, imported, or user-locked).
- Canvas piano-roll rendering: voice-colored notes (12 distinct colors before repeating), a
  dashed outline on low-confidence notes, and a confidence summary banner ("N% mean assignment
  confidence — M notes flagged for review"). A collapsible color-to-voice legend sits in the
  piano roll's bottom-right corner so
  you don't have to scroll up to the "Voices" panel to remember which color is which.
- Multi-note selection: click, shift-click to add/remove, or drag a marquee over many.
- Bulk voice reassignment with `1`-`9` keyboard shortcuts.
- Shortcut discovery: `?` opens a cheatsheet of every keyboard command, grouped, with the
  ones that can't run right now dimmed and captioned with the reason ("Only in note repair
  mode", "Only while comparing A/B"). `Ctrl+K` opens a command palette that searches the same
  list by name, group, or chord and runs the match. Both are generated from the keyboard
  command registry (`src/app/keyboard/keyboardCommands.ts`) and share the resolver's
  permission gates, so neither can offer a shortcut the keyboard would refuse.
- Voice management: create, inline-rename, merge, solo (dim other voices), and reorder voices.
- Flagged-note review mode: `Tab`/`Shift+Tab` step through low-confidence notes, or use the
  "Review flagged notes" button.
- Paint mode: toggle, pick an active voice, then click-drag across notes to repaint them.
- Pitch-range mode: drag horizontal marker handles in the piano-roll label gutter, then
  apply them to bulk-assign notes to voices by pitch band (above/between/below markers).
  Reapplying after nudging a marker only touches notes still under range control — any note
  since reassigned, painted, merged, or otherwise hand-corrected is left alone.
- "Re-run separation": re-runs the heuristic while treating every manual correction as a
  locked constraint (so corrections survive a re-run), with an optional max-voice-count cap,
  a choice of separation strategy (Balanced, Channel priority, Register priority, Strict
  channel), and a choice of search mode (Greedy or Global) — different files separate better
  under different weightings, so try a few rather than relying on one fixed heuristic. The
  voice legend reflects exactly the voices the new result actually uses — a voice the re-run
  no longer needs (e.g. after lowering the cap) drops out instead of lingering as an empty
  row.
- Search mode "Global": an alternative to the default greedy assignment that keeps a sliding
  window of unlocked notes and exhaustively re-searches it on every note, only ever finalizing
  the oldest pending one, rather than committing each note irrevocably as soon as it's seen.
  Slower than Greedy but corrects a demonstrated class of greedy mistake — see Architecture
  below.
- Undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z`) for selection-reassignment, voice-management, paint,
  pitch-range, and re-run-separation actions.
- Piano-roll pan/zoom, both axes: `Ctrl`/`Cmd`+wheel zooms horizontally and `Ctrl`/`Cmd`+`Shift`+
  wheel zooms vertically (both anchored at the cursor), plain wheel pans horizontally and
  `Shift`+wheel pans vertically — useful on a file with a wide pitch range, where rows can get
  too thin to read or click precisely at the default zoomed-out view. A minimap shows the
  current horizontal window against the full timeline, and review-mode `Tab`-stepping auto-pans
  on both axes (without changing zoom) to bring an off-screen flagged note into view.
- Loop a passage: Shift-drag the time ruler to set a loop region (an amber band in the ruler),
  or "Loop selection" to derive it from the selected notes. Playback then repeats that range
  instead of running to the end, notes are cut at the loop end rather than ringing past it, and
  Play from anywhere outside the region snaps to its start. The region survives toggling Loop
  off, so a passage can be re-armed without redefining it.
- Per-voice mute and level, alongside the existing exclusive Solo: mute any set of voices and
  set each one's playback level from 0-100%, so a 4-voice split can be judged by hearing voice 2
  against voice 3 — something Solo alone cannot express. Solo outranks mute (soloing a muted
  voice hears it), a voice at level 0 is silent but still "playing", and "Reset mix" returns
  everything to unsoloed, unmuted, full level. Changes take effect mid-playback. Both the mute
  set and the levels are saved in the session file; Solo is deliberately not, being a momentary
  gesture rather than setup. When you monitor the _other_ side of an A/B comparison, the mix is
  carried across the frozen fork correspondence: it follows a split to every voice the line
  became, and applies to a merged voice only once every contributor is muted (or set to the same
  level), so muting one voice can never silence material you left audible. Anything that cannot
  be carried — typically a voice the other side simply does not have — is named in the transport
  rather than dropped in silence, because an unapplied mute is exactly what makes the two sides
  sound inexplicably different.
- MIDI playback: Play/Pause/Stop and a time readout, with a choice of two sounds — chiptune
  (square/triangle/sawtooth oscillators cycling by voice, so a voice sounds consistent with
  how it looks) or a sampled grand piano (the CC-BY Salamander Grand Piano set, bundled in
  `public/samples/salamander/`, easier on the ears when the music gets dense) — plus a
  playhead that page-follows during playback, and a minimap that doubles as a seek control.
  Respects the existing voice Solo toggle (only the soloed voice is audible).
- Export of corrected voice assignments to a new Standard MIDI File (one track per voice).
- Fullscreen editor workspace: a toolbar toggle expands the piano roll to fill the viewport
  while keeping playback, view, paint, and heatmap controls visible above it.
- Named editor snapshots: save the current voice assignments/labels/order under a name, plus
  automatic snapshots on import and before/after each "Re-run separation." Restore is itself
  an undoable action and explicitly states it also restores which notes are locked for
  future re-runs; a snapshot's recorded re-run settings (strategy, search mode, max voices)
  can be applied on request without restoring state.
- Assignment diff: compare the current voice assignments against any snapshot. The engine
  matches voices by note overlap (not by id, since a full re-run allocates fresh voice ids)
  before counting reassignments, added/removed voices, and label changes, so a re-run that
  merely renames voice ids doesn't read as noise. Confidence-improved/worsened counts show
  only when both sides used the same separation strategy and search mode, since confidence
  isn't comparable across them. Changed notes get a colored edge cue directly in the piano
  roll, with a toggle to show only changed notes.
- Editable A/B comparison workspace: fork a snapshot into side B, edit either branch with its own
  history, inspect both in a split view with linked musical time, and explicitly choose the active
  editing side. The inactive pane and Diff projection remain read-only by authorization. One
  transport can monitor A or B while keeping the sounding side and Stop control visible.
- Scoped playback: play all notes, just the selection, just the active voice, just the
  notes changed relative to the comparison target, or a window around the current flagged
  note — composed with the existing Solo toggle by intersection.
- Guided flagged-note review panel: steps through low-confidence notes one at a time with
  assign-to-voice, "Accept & lock" (pins the note to its current voice as a locked
  correction), and skip, auto-panning the roll to each note and showing review progress.
- Export readiness summary: an advisory (never blocking) checklist shown before export —
  unresolved flagged reviews, generic voice labels, empty/tiny voices, same-voice
  overlapping notes (impossible for a monophonic chiptune voice to play), changed notes not
  yet locked against the comparison baseline, and a percussion-voice note plus a reminder to
  manually verify a reimport.
- Voice lane view: an alternate editor layout with one horizontal band per voice instead of one
  shared pitch axis. It shares click/Shift/marquee selection, number-key and context assignment,
  chord/phrase/line smart actions, Pencil/Brush/Lasso/Wand painting, audition, and undo/redo with
  the piano view. Dense projects have a pointer- and keyboard-accessible vertical lane viewport;
  split panes can navigate independently or link matched voices. Pitch-range markers remain an
  explicit piano-only capability.
- Note repair mode (piano view only): correct a note's content, not just its voice. The
  toolbar exposes a snap grid (off, or quarter through thirty-second) and two sub-tools.
  **Edit** transposes, nudges, resizes, and deletes the selected notes from buttons or the
  keyboard (`↑`/`↓` semitone, `←`/`→` one grid step, `Shift`+`←`/`→` the right edge,
  `Delete`/`Backspace`), and drags a selected note's body to move it or its right edge to
  resize it. **Draw** creates a missing note in the active voice by dragging empty piano
  space, or clicking for one grid unit; the new note inherits channel and velocity from the
  selected note (else the nearest note in that voice) and is immediately locked to the voice.
  The selected-note inspector edits velocity as an exact number. `Alt` bypasses snapping for
  one drag, `Esc` abandons a drag with nothing committed, and every gesture or key press is
  one undoable step. Corrections are a sparse layer over the immutable import: they travel
  through snapshots, A/B branches, playback, export, and re-run rebasing as one value.
- Reference audio in the part extraction workspace: attach the original recording (WAV, FLAC, MP3,
  M4A, Ogg, Opus), align it with the notes, see its waveform above the roll, and switch between
  recording and MIDI with one key while looping, slowing down (without a change of pitch) and
  editing. The session links to the file and never contains it. See
  [Reference audio](docs/reference-audio.md).
- Smart fix suggestions: conservative, advisory correction suggestions — nearby
  low-confidence clusters, suspicious tiny voices worth merging, and melodic phrases split
  across two voices — each with a plain-language reason and a one-click action that goes
  through the normal undoable correction path. Never touches percussion or locked notes.
- Paint mode with four tools, each with a drawn cursor overlay (the OS cursor is hidden over
  the roll): **Pencil** repaints exactly the note under the cursor; **Brush** repaints every
  note inside a resizable round brush swept along the drag (`[`/`]` or Alt+scroll to resize,
  Alt+drag to erase from the stroke); **Lasso** repaints every note enclosed by a freehand
  loop; **Wand** floods the whole melodically connected phrase from one click (a "Reach"
  slider sets the max pitch jump it will cross). Every stroke live-previews before commit and
  undoes as one step.
- Smart selection: double-click a note to select its whole vertically stacked chord; a
  right-click context menu offers "Select chord," "Select phrase" (the wand's flood-fill as
  a selection instead of a paint), "Keep top/bottom line only" (collapses a multi-chord
  selection to its melodic skyline or bass line), and "Assign to" voice swatches that act on
  the whole selection or just the clicked note depending on what's selected.
- Expand and contract selection (`E` / `Shift+E`): one key grows the selection to the next larger
  musical object — chord, notes starting or ending together, arpeggio figure, phrase, bar, every
  repeat of that bar, the whole voice, everything — and another steps back down the same path.
  Two keys and one mental model replace a menu of separate "select the chord", "select the
  phrase", "select the voice" commands. It never shrinks what you have: a rung that would drop a
  selected note is skipped, so a selection spanning two voices jumps straight to everything rather
  than silently discarding half of it. The selected-notes panel names the level you have reached,
  and building a selection any other way starts a fresh ladder so stepping back always retraces
  the path you actually took.
- Assignment rules: an ordered list of "notes matching this go to that voice" — channel, pitch
  bounds, bar range, combined — that describes a separation in a few lines instead of a few
  hundred facts about notes. Earlier rules win, so ordering is meaningful and rules can be moved
  up and down; a rule whose every note was already claimed above it is marked **shadowed**, since
  a rule that silently does nothing is the characteristic failure of this kind of list. Each rule
  shows how many notes it currently wins, live, before you apply anything. Applying goes through
  the same path as the pitch-range markers, which means your hand corrections always win: a note
  you fixed yourself is never reclaimed by a rule. Rules take effect when applied rather than
  while you edit them, and are not yet saved in the session file.
- Paint protection: two checkboxes in the paint toolbar decide what a stroke is allowed to alter,
  independently of what it covers. "Protect corrected" (on by default) leaves notes you have
  already fixed by hand untouched however wide the stroke, and "Flagged only" restricts painting
  to notes the separator was unsure about. This is what makes a big brush usable: without it a
  fast stroke sweeps up your own earlier work, so the only safe brush is a small slow one. Both
  rails apply to every paint tool, and the wand and follow brush still reach across a protected
  note rather than stopping at it. While you paint, a badge follows the cursor reading
  `+14 → Lead · 3 protected`, so you can see what the stroke is taking while there is still time
  to shorten it rather than discovering it afterwards.
- Follow-line brush (`F`): a fifth paint tool that follows the melody instead of a radius. The
  ordinary brush takes every note inside a circle, which over a dense texture means a brush wide
  enough to be quick catches every part at once — so the only safe brush is a small, slow one.
  Follow instead starts on the note you press and walks the connected line under the pointer, so
  you can sweep quickly across a four-voice passage and still repaint just the one part. It uses
  the same continuity rule as the wand (and the same "Reach" slider for the widest pitch jump it
  will cross), but where the wand floods every connected note, Follow picks a single path. Drag
  back to shorten the stroke; the whole sweep is one undo step.
- Scoped re-solve: select a messy region, hand-correct two or three notes inside it, and press
  "Re-solve selection" — the separator re-decides only the selected notes, treating your
  corrections as fixed points and everything outside the selection as settled. It is seeded
  segmentation: you supply a few examples and the solver fills in the rest, instead of you
  labelling every note. Because only the selection is freed, the rest of the file cannot move,
  and because nothing is extracted into a sub-project, the solver still sees the whole piece as
  context. Percussion is never freed. One undo step, and the result is reported ("Re-solved 3
  notes; 3 moved") so a solve that confirms what you had is distinguishable from one that
  changed nothing.
- "Why this voice?": with one note selected, the inspector explains its assignment in plain
  language ("it was the closest continuation by pitch, 90% confident") and lists the musical
  evidence for its current voice and every alternative — same or different channel, semitones
  from that voice's last note, the gap, how far outside the voice's established register it
  falls, and whether the move would cross a voice that is still sounding. Each alternative has a
  "Move here" button; a voice already sounding at that moment is disabled, since a monophonic
  chiptune voice cannot play both. These are the same features the separator weighs internally,
  reported unweighted: they are evidence you can check by ear and eye, **not** the separator's
  own scores, which never leave the backend.
- Repeat propagation: chiptune is loop-based, so a correction you make in one bar usually belongs
  in every other place that figure appears. Bars with identical note content are grouped
  automatically, and with corrected notes selected, "Propagate to repeats" copies their
  assignment to the same notes in every other copy — reported as "Apply to 8 notes across 2 other
  bars" before you commit. Notes you had already corrected elsewhere are left alone rather than
  overwritten, and counted so you know it happened. Grouping is by exact content and bar-aligned:
  a figure that repeats off the barline, or that returns transposed, is not matched.
- Second opinion: run the separator a second way (any strategy and search mode) and review only
  the notes the two runs place differently — usually a small fraction of the file, and a better
  work queue than the flagged list, because confidence is the algorithm's own report under one
  scoring setup while disagreement between two setups is an independent signal. Voice identity is
  matched by note overlap rather than by id, so a re-run that merely renumbers its voices reports
  no disagreement at all. Step through them, and for each either take the alternative's proposal
  (translated back into your voices) or keep what you have; both are one undoable step, and both
  lock the note, so it leaves the queue and stops being re-decided by future re-runs. The count
  falls as you work. Notes you had already locked are excluded, since both runs are given them as
  constraints and would agree about them by construction.
- Voice threads: `T` (or the "Voice threads" toolbar toggle) joins each voice's notes into a
  continuous line across the roll. A good separation reads as smooth, mostly-parallel curves; a
  bad one has a thread that leaps an octave and comes straight back, which is far easier to spot
  than telling one of twelve note colours from its neighbours. A detected arpeggio figure
  collapses to one dashed straight segment instead of its internal sawtooth, so the idiom does
  not read as an error. A thread also breaks across a rest longer than two beats rather than
  drawing a line through the silence, since a rest is not a leap. Soloing a voice narrows the threads to that voice alone, since
  judging whether one line is coherent is hard with eight curves on screen at once.
  Threads are drawn under the
  notes so they support them rather than compete with them. Threads follow Solo and a live paint stroke, and are piano-view only —
  voice lanes give each voice its own band, so there is nothing to judge parallelism against.
- Arpeggio figures: the chiptune fake chord — one channel alternating between 2-4 pitches faster
  than the ear separates them — is a single musical object, but a separator that doesn't know the
  idiom shreds it into three voices and then reports it as a pile of large leaps. `A` (or the
  "Arpeggios" toolbar toggle) outlines every detected figure with a translucent slab labelled
  with the harmony it implies ("C major", "Cm7"), and right-clicking a member note offers
  "Select arpeggio," which takes the whole figure across however many voices it is currently
  split between so it can be assigned into one in a single undoable step. Detection is
  deliberately conservative — it prefers missing a figure to inventing one, since a wrong
  suggestion here invites merging unrelated notes — so it needs an even pulse, short notes, and
  a channel it can read as monophonic. A file that puts every part on one channel yields nothing.
- Boundary-alignment selection: notes that share a start but not an end, or an end but not a
  start, are musically different things from a block chord, and each implies a different
  correction. "Select same start" (`Alt`+double-click) catches a chord voiced with mixed note
  lengths — a stab over a held pedal, where the long note usually belongs to another voice.
  "Select same end" (`Shift`+double-click) catches a rolled or arpeggiated chord, which enters
  one note at a time and releases together, and which usually wants to _stay_ in one voice.
  Each menu item shows how many notes it would take, so you can see which of the three
  readings you actually want before committing to one. All three work in the voice-lane view
  too, being purely time-based.
- Audition: clicking or painting a note plays a short, quiet blip at its pitch (throttled
  during a fast brush stroke, silent while transport playback is running), toggleable
  independently of Play/Pause/Stop.
- Confidence heatmap: an alternate note-coloring mode (`H` or a toolbar toggle) that recolors
  every note red-to-green by `assignmentConfidence` instead of by voice, so weak regions of
  an assignment are visible at a glance instead of only one flagged note at a time.
- Overlap conflict review: same-voice overlapping notes (which a monophonic chiptune voice
  can't actually represent) get a red underline cue on the canvas and a "Next overlap"
  stepper that mirrors flagged-note review, wrapping around the file.
- Time ruler: drag across the ruler above the piano roll to select every note sounding in
  that time range regardless of pitch; click it to seek/pan.
- Session persistence: save the whole editing session to a `.cvsproj` file and reopen it
  later. The file carries both branches' correction layers (voice overrides, note repairs,
  locks, labels, order), every named snapshot, and the setup-shaped preferences (separation
  strategy, search mode, voice cap, pitch markers, diff target, instrument). It is
  self-contained — the imported `MidiProject` is embedded rather than referenced by path, so
  moving or losing the original `.mid` never orphans a session, and reopening never re-parses
  or re-runs the heuristic (which could mint different note ids than the corrections point
  at). Projects are interned, so a dozen snapshots sharing one import embed one note list, and
  the projects that genuinely differ — each "Re-run separation" replaces the project wholesale —
  are delta-encoded against the first. A re-run only ever changes a note's voice, confidence,
  and reason code, so those three columns are all a delta carries, dictionary-coded; the delta
  is used only when the two projects are verified equal on every field it does not carry, and
  anything else falls back to a full copy. That takes an 8k-note session at the ten-snapshot
  pruning cap from 19.6 MB to 3.34 MB, and each further re-run from ~1.8 MB to ~150 KB.
  The header shows the session name with a `•` when there are unsaved changes; `Ctrl+S` saves,
  "Save as..." writes a copy, and dropping a `.cvsproj` on the window opens it. Saves are
  written through a temp file and renamed into place, so an interrupted write cannot truncate
  a session you already had on disk, and the previous contents are kept as a `.cvsproj.bak`
  sibling — saving is the one action that can destroy good work and is not undoable.
- Unsaved-work guards: importing another MIDI file, opening another session, or closing the
  window all ask first when the current session has unsaved changes. Each of those actions
  otherwise replaces the whole editor _and_ clears the crash-recovery file, so without the
  prompt a single misclick would be unrecoverable.
- Crash-recovery autosave: unsaved work is written to an application-data recovery file once
  editing settles (and at least every 25 seconds during continuous editing), and offered for
  restore on the next launch. Restored work is deliberately still marked unsaved, since it was
  never written to its own `.cvsproj`. Closing the window with unsaved changes asks first.
- Recent sessions: the empty state lists recently saved/opened sessions with their source
  file, note and voice counts, and timestamp. Entries whose file no longer exists are dropped
  rather than offered as dead links.
- Interactive part extraction: a separate workspace for pulling parts out of a dense file by
  hand. Create destination tracks, select notes in the roll and move them across, or use rapid
  extraction to do both in one gesture. Notes keep their exact position, pitch, length and
  velocity, each belongs to at most one track, and everything can be undone, saved and exported
  with one MIDI track per part. See the [part extraction guide](docs/part-extraction.md) and [W1 reconstruction workspace](docs/reconstruction-workspace.md).
- Musician-seeded pattern discovery helps find exact, transposed and rhythmically related
  phrases throughout the imported MIDI. Inspect and audition ranked note correspondences,
  then confirm individual occurrences on a destination track. See the
  [pattern discovery guide and benchmark](docs/pattern-discovery.md).
- Frontend (Vitest) and Rust (`cargo test`) test suites, plus a permanent Playwright
  end-to-end suite (`npm run test:e2e`) driving the real dev-server bundle against a faked Tauri
  IPC boundary, and an unmocked browser-mode suite (`npm run test:browser`) that runs the real
  Rust engine offline with no GPU.

## Non-capabilities

This version does not yet perform DAW routing, audio separation, or machine learning, and has
no general soundfont support (the piano sound is a single bundled sample set, not a
user-selectable soundfont). The current voice assignment is a heuristic, not a
finished musical separation algorithm.

The loop wraps on the playhead poll rather than by pre-scheduling the next pass into the audio
graph, so a tight loop has an audible seam of up to ~50ms at the wrap point. It is built for
re-listening to a passage while correcting it, not for rhythmic practice.

Note repair is a small correction workflow, not a DAW. It edits pitch, timing, duration,
velocity, and note existence only: there is no velocity lane, no controller/pitch-bend editing,
no per-note articulation, and no editing at all in the voice-lane view. Repair mode must be
exited explicitly before switching views; nothing silently changes tool or view for you.

Session persistence does not save undo/redo history. Named snapshots are the durable restore
mechanism; a reopened session starts with an empty undo stack, as in every comparable editor.
The `.cvsproj` format is versioned (currently 5 with a reference recording, 4 with harmony
declarations, 3 with destination tracks and otherwise 2, so that older builds can open whatever they
understand): a file written by a newer build is refused with
an explanation rather than partially read, earlier versions remain readable, and unknown enum
values and stale note-edit entries in an older or hand-edited file degrade to defaults instead of
failing the whole load. A malformed _delta_ is the one exception that never degrades — it yields
no project at all rather than plausible-looking but wrong note data. There is
no session merge, no multi-window or concurrent-edit handling, and no cloud sync.

A/B comparison currently covers two editable branches from the same imported lineage. The
inactive split pane and Diff projection are intentionally read-only, but either A or B can be made
the active editing branch. Snapshots and the local-id assignment diff are in-session or
`.cvsproj`-scoped, never portable across an export/reimport round trip, because note ids are not
stable across one. Cross-import comparison and
export verification instead go through the versioned Rust note-correspondence service, which
matches by semantic content: an unrelated external MIDI file is refused as `incomparable` rather
than diffed, and only unambiguous pairs become evidence. The diff panel's
confidence-delta metric also remains unavailable
across different separation strategies or search modes because confidence measures local
decisiveness under one scoring setup; the separate assignment-model cost evaluator is the honest
cross-strategy measure. Pitch-range markers remain piano-only because voice lanes have no global
pitch axis.

## Running it

The app runs in two hosts that share all frontend and engine code:

- **Browser mode**: the app in Chrome or Chromium, backed by a small Rust server on `localhost`
  that runs the MIDI engine. Needs only Node.js and Rust; no GUI toolkit, GPU, audio device or
  internet connection.
- **Native desktop**: the Tauri 2 shell (`src-tauri/`), with native file dialogs.

### Requirements

- Node.js 22 or newer with npm.
- Rust stable with Cargo.
- Chrome or Chromium for browser mode and the Playwright suites.
- Native desktop only: the Tauri 2 platform prerequisites (on Windows the MSVC toolchain, C++
  build tools and the WebView2 runtime; on Linux the WebKitGTK/GTK development packages).

### Browser mode

```sh
npm ci                # install exactly what package-lock.json records
npm run browser       # build the frontend, then serve the app at http://localhost:1430/
npm run browser:dev   # hot-reloading frontend at http://localhost:1420/ plus the API server
```

Importing opens the browser's file picker (or drop a `.mid` file on the window); the file is
uploaded to the local server, which keeps it in a workspace folder (`./browser-data/` by
default). Export and "Save session" write into that workspace and hand you the file as a
download. Recent sessions and crash recovery live in the same folder. The server listens only on
loopback addresses and accepts only local requests. Run
`cargo run -p chiptune-browser-server -- --help` for its options (`--port`, `--data-dir`,
`--static-dir`).

Audio playback uses Web Audio. On a machine with no audio output, Play reports that audio is
unavailable and everything else keeps working.

### Native desktop

```sh
npm ci
npm run tauri dev
```

## Development commands

```sh
npm run lint            # ESLint
npm run format:check    # Prettier
npm test                # Vitest unit tests
npm run build           # type-check and production build
npm run test:e2e        # Playwright: frontend wiring against a mocked Tauri IPC
npm run test:browser    # Playwright: real browser mode, real engine, offline, no GPU
npm run rust:fmt        # rustfmt check (engine + browser server)
npm run rust:clippy     # clippy -D warnings
npm run rust:test       # engine and browser-server tests (no Tauri needed)
npm run verify          # lint, format, unit tests, build and the Rust gates
```

Native shell checks (need the desktop toolkit): `npm run native:check`, `npm run native:clippy`,
`npm run native:fmt`. The Windows-only WebdriverIO suite that drives the real native binary is
an opt-in package: `npm --prefix native-e2e ci`, then `npm run test:native:e2e`.

To use a system Chrome/Chromium with Playwright instead of Playwright's cached browser, set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its path.

### Repository layout

- `src/`: React frontend. `src/platform/` is the only code that knows which host it runs in.
- `crates/voice-engine/`: the MIDI engine (parsing, separation, matching, export, verification,
  session file access). Depends only on `midly`, `serde` and `serde_json`.
- `crates/browser-server/`: the localhost host for browser mode (standard library HTTP).
- `src-tauri/`: the native host; thin command wrappers over the engine.
- `e2e/`, `e2e-browser/`, `native-e2e/`: mocked-IPC, real browser-mode and native test suites.
- `fixtures/`: MIDI test fixtures with provenance; `public/samples/`: bundled piano samples.
- `docs/part-extraction.md`: the part extraction workspace, for users and developers.
- `docs/reconstruction-workspace.md`: W1 workspace design, navigation, validation and W2 integration seams.
- `docs/pattern-discovery.md`: E2 search controls, correspondence evidence, benchmarks and limits.
- `docs/MANUAL_TEST_CASES.md`: manual acceptance checklist. `docs/history/`: completed plans
  and the implementation log.
- `agents.md`: instructions for AI coding agents working in this repository.

## Architecture

React renders the editor UI. Rust owns file access and MIDI processing, in the host-agnostic
`crates/voice-engine` crate. Each command (`import_midi`, `reassign_voices`, `export_midi`, ...)
is an engine operation taking and returning serializable DTOs, and two hosts expose the same
operations: the Tauri shell as `#[tauri::command]`s reached through `invoke`, and the browser
server as `POST /api/invoke/<command>` with the same camelCase arguments. `src/platform/`
chooses the transport at runtime and replaces native file dialogs with browser uploads and
downloads, so the rest of the frontend works with paths in both hosts (real filesystem paths
natively, sandboxed workspace paths such as `uploads/<id>/song.mid` in the browser).

Ticks are the canonical timing coordinate; a `TempoMap` (a piecewise-linear tick/seconds
mapping built from the project's tempo changes, defaulting to 120 BPM if none is present)
converts to/from seconds for the playback time readout and audio scheduling, without making
seconds the canonical unit anywhere else. The piano roll is a single HTML Canvas with
coordinate math isolated from React, so pan/zoom is a separate `ViewportWindow` (zoom level +
pan position) resolved against the project's duration into a concrete tick range each render,
rather than the canvas always spanning the whole project — `drawPianoRoll`/hit-testing don't
know the difference, since both already work in terms of an arbitrary
`{ startTick, endTick }` window. The pitch axis mirrors this exactly via a parallel
`PitchViewportWindow` resolved against the project's pitch span into a `{ lowestPitch,
highestPitch }` window, so the same render/hit-test code that doesn't know it's looking at a
zoomed-in tick range also doesn't know it's looking at a zoomed-in pitch range.

Playback runs entirely in the frontend via the Web Audio API — no Rust/Tauri involvement.
A pure function decides what should play (which notes, truncated correctly for a mid-note
resume, filtered to a soloed voice, with a waveform assigned per voice); a thin engine class
just iterates that decision and issues real `AudioContext` calls, scheduling every note for a
play-from-tick call up front rather than with a rolling lookahead scheduler — simple and
sufficient at chiptune-file scale.

`midly` parses SMF data into structures that borrow from the input byte buffer. The Rust
parser converts those borrowed structures into owned application DTOs before returning them
to either host.

Session persistence inverts the usual ownership at that boundary. The MIDI commands pass typed
DTOs both ways, but `save_session`/`load_session` carry the `.cvsproj` payload as an opaque
string: the schema lives entirely in `features/session/sessionFile.ts`, and Rust performs only
the native file access, reading nothing but the envelope's `summary` block to populate the
recent-sessions list. That keeps the editor state shape free to evolve without a parallel set
of Rust DTOs to maintain in lockstep, while native file access stays on the Rust side as
everywhere else. Dirtiness is tracked by comparing the saved document's _object identity_
against the live one rather than its revision counter — documents are immutable and every
command mints a new one, so identity is exact, and it correctly reports "clean" when an edit is
undone back to the saved state (which a revision comparison gets wrong, since revisions are not
monotonic across undo).

Voice assignment is a deterministic cost-based heuristic: notes are processed in time order,
and each note is scored against every non-overlapping ("compatible") existing voice on pitch
distance from that voice's last note, how far it falls outside the voice's established pitch
range so far, a silence-gap penalty, and a channel-continuity bonus. The lowest-cost voice
wins; the gap between the winner and the runner-up becomes that note's confidence score. The
three weights behind those terms are bundled into a `SeparationStrategy` (Balanced, Channel
priority, Register priority, Strict channel) selectable from "Re-run separation" — the same
scoring function throughout, just weighted differently, since different files (e.g. clean
per-channel MIDI vs. a dense single-channel chiptune export) separate better under different
weightings. A note locked by a manual correction skips scoring entirely and is pinned
directly to its voice, which still updates that voice's pitch/channel/timing state so
unlocked neighbors keep being pulled toward a correction rather than ignoring it — unaffected
by which strategy is active. This makes the heuristic explainable and its corrections durable
across a re-run, without claiming final musical correctness.

That greedy, note-at-a-time commitment has a known failure mode: an early note can have a
locally cheapest voice that, once more notes arrive, turns out to have foreclosed a much
better overall split (e.g. a clean low/high pitch-register grouping) that greedy can never
revisit once committed. `AssignmentMode` makes the search algorithm itself a user-facing
choice, orthogonal to `SeparationStrategy` (which only picks the cost weighting either
algorithm scores with): `Greedy` is the algorithm above; `Global` keeps a _sliding_ window of
up to 6 pending unlocked notes and, once it's full, re-solves the whole window on every new
note but commits only the oldest pending one — so every unlocked note is finalized only after
the search has already seen the next 5 notes, regardless of where it falls in the piece, and
a locked note simply flushes (solves and commits everything currently pending) before it's
pinned exactly as in `Greedy`. The search itself is capped at the true structural minimum
number of new voices the window can possibly need, computed with the same "minimum meeting
rooms" scheduling algorithm used for interval graphs, since scoring a brand-new voice at a
flat 0 would otherwise always beat any positive-cost reuse and degenerate into opening a new
voice for almost every note. This is not whole-piece-optimal, only exhaustive within each
6-note window, so a divergence spanning more than that can still slip through; it is a
wider-sighted heuristic, not a proof of global optimality. An earlier version committed fixed,
non-overlapping 6-note chunks instead of sliding one note at a time, which meant a note's
foresight depended on where it happened to land relative to a chunk boundary — a note last in
its chunk got none. A constructed regression test (placing the same adversarial pattern so its
pivot note lands exactly on an old chunk boundary) confirmed the fixed-chunk version got it
wrong there while the sliding version gets it right, at roughly 5-6x the search cost (still
under 155 ms on a synthetic 8,000-note/16-voice worst case, since it now solves once per note
instead of once per 6 notes). Confirmed empirically (a brute-force oracle built to test this
before implementing `Global` at all) that greedy diverges from the true minimum-cost partition
in a meaningful fraction of realistic cases, occasionally by a wide margin.

Manual corrections are represented as a frontend-only note-to-voice override map layered on
top of the immutable imported project; voice identity, order, and labels are separate
frontend state, not solely derived from whatever the heuristic produced. A parallel set of
note IDs tracks which entries in that override map were written by the last pitch-range
application (as opposed to a click reassignment, paint stroke, or merge); reapplying pitch
ranges after nudging a marker only overwrites notes still in that set, so a hand correction
made after the last apply survives a later one. "Re-run separation"
sends the original imported notes plus the current override map (as a lock set) back to
Rust, which re-runs the heuristic respecting those locks and an optional voice-count cap
(forcing reuse of the lowest-cost existing voice, marked at zero confidence for review,
rather than exceeding the cap) and returns an updated project. That call is itself a single
undo/redo step, like every other correction. Export sends the current corrected project to
Rust, which writes a format-1 Standard MIDI File with a conductor track and one note track
per voice.

## Status

Everything listed under "Current capabilities" is implemented and covered by automated tests:
the correction workflow, snapshots and diff, A/B editing and split comparison, voice-lane
editing parity, content-based note matching, cross-import comparison, export round-trip
verification, session persistence, the manual-assignment tools, note repair and interactive part
extraction. What remains is
manual acceptance that automation cannot provide (listening to playback, native-window
ergonomics), tracked in `docs/MANUAL_TEST_CASES.md`. Design records for each feature are in
`docs/history/`.

## Third-party content

- Piano samples in `public/samples/salamander/`: Salamander Grand Piano by Alexander Holm,
  CC-BY 3.0. Attribution and sources are in `public/samples/salamander/ATTRIBUTION.md`, which is
  shipped with the built app and must be kept with the samples.
- `fixtures/boss-battle-6-*.mid`: "Boss Battle #6 (8 bit)" by cynicmusic, dedicated to the public
  domain (CC0). `fixtures/two-note-smoke.mid` is synthetic. See `fixtures/README.md`.
