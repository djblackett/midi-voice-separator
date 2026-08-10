# UX improvements

A ranked list of the changes that would most improve this app's usability, produced by reading
the codebase rather than from a wishlist. Counts and file references were re-verified on
2026-07-27; the app itself has not been run as part of producing this list, which matters for
item 4 below.

The premise: this app is unusually feature-complete for what it does. Almost none of the biggest
remaining wins are new capabilities.

## Status

| #   | Item                                   | Status                   |
| --- | -------------------------------------- | ------------------------ |
| 1   | Session persistence                    | **Done** (2026-07-26/27) |
| 2   | Shortcut cheatsheet + command palette  | **Done** (2026-07-27)    |
| 3   | Loop region + per-voice mute and level | **Done** (2026-07-27)    |
| 4   | Information architecture               | **In progress**          |
| 5   | Persistent mode indicator + `Esc`      | Not started              |
| 6   | A real empty state                     | Partly done — see notes  |

**If only one gets done next: #4** — and its caveat is now resolved rather than outstanding. The
census has been checked against the running app and understated the problem: 13 panels, 107
buttons, and a piano roll that starts ~1578px down the page. It also turned out to cause real
defects, not just heaviness. The editor now sits at the top of the page (~109px) and the layout
hazard is structurally gone; what remains is folding the analysis panels away. See item 4.

---

## 1. Session persistence — save/load a project file ✅ Done

**The problem.** Everything built in a session was memory-only: the correction override map,
voice labels/order/colours, lock set, snapshots, and both A/B branches. Closing the window lost
an hour of hand-correction. Export didn't help — note ids are not stable across an
export/reimport round trip, so the correction layer could not survive one.

**Why it was first.** Every other item on this list improves a session. This one stopped
sessions from being disposable.

**Delivered.** `.cvsproj` save/load (`Ctrl+S`, Save as…, Open session, drag-and-drop), embedded
self-contained project, crash-recovery autosave with a restore prompt, recent-sessions list,
unsaved-work guards on import/open/close, atomic writes with a `.bak` of the previous version,
and `formatVersion: 2` delta encoding for re-run snapshots. See the README's session sections
and `src/features/session/`.

---

## 2. A shortcut cheatsheet (`?`) and command palette (`Ctrl+K`) ✅ Done

**The problem.** The app is deeply keyboard-driven — `Tab` review stepping, `1`–`9` assignment,
`[`/`]` brush size, `H` heatmap, arrow-key repair, `Alt` snap bypass, `Alt+A`/`Alt+B` side
switching, `Ctrl+S` — and there is **no in-app discovery of any of it**. Nothing in the codebase
renders a shortcut list; you have to read the README.

**Why it's the best next investment.**
`src/app/keyboard/keyboardCommands.ts` is already a declarative registry: 31 command ids, each
with a binding chord and permission gates (project present, active side editable, comparison
open, repair mode, repair selection), resolved through one choke point. Add a label and a group
to each entry and you get both the `?` overlay and the palette essentially for free — and the
palette's enabled/disabled state comes from the guards that already exist, so it cannot drift
from what the keyboard actually does.

**Delivered.** `CommandSpec` now carries `label` and `group`, and the registry exports a merged
descriptor list (`KEYBOARD_COMMANDS`) plus `describeCommandAvailability`, which runs the
resolver's own permission gates and returns the reason a command is blocked. Two new registry
entries — `toggleShortcutHelp` (`?`) and `openCommandPalette` (`Ctrl+K`) — open the surfaces,
so they appear in the cheatsheet they open.

`src/features/shortcuts/` holds the rest: `commandCatalog.ts` (grouping, ranked filtering),
`ShortcutCheatsheet.tsx`, and `CommandPalette.tsx`. Both surfaces list blocked commands rather
than hiding them, with the reason attached — hiding "Edit side B" until a comparison exists
would defeat the discovery this item exists to fix. A "Shortcuts" button in the header gives a
mouse-only route in. The palette runs commands through the same `runKeyboardCommand` switch the
keyboard uses, reached via a ref the keydown effect refreshes, so a palette invocation closes
over exactly the state a keypress would.

The two chords added here are the only new bindings; nothing existing moved. Coverage:
`keyboardCommands.test.ts` (catalogue completeness, chord formatting, and a cross-check that
availability agrees with the resolver for every command), `commandCatalog.test.ts` (grouping
and ranking), and `e2e/shortcuts.e2e.ts` (10 specs).

---

## 3. Loop a region, and per-voice mute and level ✅ Done

**The problem.** Both are named non-capabilities in the README, and they're the ones that hurt
most in the actual working loop: _hear a passage → spot the wrong voice → fix → hear it again._

- No looping, so every re-listen means manually re-seeking.
- `soloVoiceId` (`App.tsx:333`) is a **single exclusive voice**. There is no mute set and no
  per-voice gain. Judging whether a 4-voice split is right means hearing voice 2 against voice
  3 — which solo cannot express.

Confirmed still absent: no `loopRegion`, `voiceVolume`, or `mutedVoice` anywhere in
`src/features/playback/`.

**Delivered.** Both, as sketched, though the gain landed differently: `scheduledNotes` scales
each note's existing `gain` by its voice level, so no per-voice gain node was needed in
`playbackEngine` at all — the engine stayed a dumb node factory.

`soloVoiceId` was replaced throughout by a `VoiceMix` (solo + mute set + level map), and
`buildScheduledNotes` moved from six positional parameters to a `ScheduleRequest` object, which
is also where the loop's `endTick` cut lives. `PlaybackSource` carries the mix and the loop, and
a mid-playback change to either reschedules from the current tick rather than waiting for the
next Play. Cross-side monitoring maps mute and level through the same voice correspondence solo
already used.

Loop is Shift-drag on the ruler (a bare drag still selects notes) or "Loop selection", drawn as
an amber band. The mix and loop persist in `.cvsproj` preferences; solo does not.

**Known limitation.** The loop re-arms on the 50ms playhead poll instead of pre-scheduling the
next pass, so a tight loop has an audible seam. Fixing it means scheduling the following pass
into the audio graph before the current one ends.

---

## 4. Tame the information architecture

**The problem.** Ten `<h2>` panels stack in one vertical scroll around the piano roll —
Recent sessions, Export verification, Export readiness, Smart fixes, Voices, Pitch ranges,
Snapshots, What changed?, Selected notes, Flagged note review — with **53** `secondary-button`s
in the tree. Every feature competes for the same surface, so the roll gets squeezed and finding
a control means scrolling past nine unrelated ones. Fullscreen mode is a workaround for this
problem, not a solution.

**Sketch.** A right-side inspector with tabs, or collapsible/pinnable sections that remember
their state. This would make the existing feature set feel half as heavy without adding
anything.

> ✅ **Caveat resolved, and the severity was understated.** The census was never checked against
> the running app. It has been now, and the count is worse: **13 panels and 107**
> `secondary-button`s, with the piano roll starting ~1578px down the page.
>
> More importantly this is not only an ergonomics item. Content above the roll that changes
> height moves the canvas mid-gesture, which silently broke double-click chord selection in the
> voice-lane view for months — the failure recorded below as a "flaky test". Three separate
> incidents traced to the same cause.

**Steps 1 and 2 done (2026-08-10).** The `.app-shell` children are now ordered by use:

```text
header > editor-workspace > selection-details > voice-legend > summary-bar > ...analysis... > footer
```

The piano roll starts at ~109px instead of ~1578px, so the editor and its two working panels are
above the fold and the analysis panels are reference material below. The rule this encodes —
**nothing renders above the roll except the header** — makes the layout-shift hazard structurally
impossible rather than defended against, and let the `min-height` splint be deleted. Two e2e guards
assert the roll cannot move when the selection changes.

**Still to do:** collapsing the eleven analysis panels into a tabbed or accordion inspector. That
is the remaining half of this item. It was deferred because it changes what is on screen for every
panel and the e2e suite queries panel contents directly, so it needs revisiting panel by panel —
whereas moving the editor above them captured most of the benefit at a fraction of the risk.

**Needs a human:** whether this actually feels better to work in. It is verified structurally
(248 e2e green, roll position measured) but not ergonomically.

---

## 5. A persistent mode indicator, and a universal `Esc`

**The problem.** There are now many mutually exclusive modes: paint (4 tools), repair (2
sub-tools), pitch-range, review, heatmap, voice-lane view, split compare, fullscreen. The README
notes repair mode must be exited explicitly before switching views. "Why isn't my click doing
what I expect?" is the classic failure here, and there is no single place that answers it.

**Sketch.** One always-visible chip showing the current mode, the active voice, and what a click
will do right now — plus `Esc` reliably stepping back toward the neutral select mode from
anywhere.

---

## 6. A real empty state — _partly done_

**The problem.** First run showed only `Select a Standard MIDI File to inspect its notes.` — no
explanation of what voice separation is, and no way in without already having a file.

**What's done.** The empty state now lists recent sessions (source file, note and voice counts,
timestamp) once any exist, and drag-and-drop accepts both `.mid` and `.cvsproj`.

**Still missing.** Nothing for a genuine first run, when there are no recent sessions: no
bundled demo file and no explanation of the workflow. There are already CC0 fixtures in the repo
(`fixtures/`, `midi-files/`). A "Try a sample file" button that lands someone in a dense chiptune
with flagged notes visible would teach the entire workflow in one click.

---

## Repository gotchas worth knowing before starting any of these

- `pnpm build` runs `tsc`, and **Vitest does not typecheck** — a test file can pass `pnpm test`
  and still break the build.
- `pnpm format:check` is already red on a clean tree for two files:
  `native-e2e/native-shell.e2e.mjs` (deliberate) and `src/domain/midi/voiceManagement.ts`
  (pre-existing). Format the files you touched, not the tree, or you'll sweep them into your diff.
- ~~`e2e/smart-select.e2e.ts:223` ("voice lanes double-click a chord…") fails on this machine~~
  **Fixed 2026-08-10.** It was never flaky: double-click genuinely did nothing in the voice-lane
  view, because `.selection-details` grew when a note was selected and pushed the roll out from
  under the second click. See `agents.md` → "The voice-lane double-click bug". The original text
  is kept below for context.
- `e2e/smart-select.e2e.ts:223` ("voice lanes double-click a chord…") fails on this machine
  independently of any change. Known voice-lane interaction flakiness; the rest of the serial
  Chromium suite is green.
