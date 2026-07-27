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
| 2   | Shortcut cheatsheet + command palette  | Not started              |
| 3   | Loop region + per-voice mute and level | Not started              |
| 4   | Information architecture               | Not started              |
| 5   | Persistent mode indicator + `Esc`      | Not started              |
| 6   | A real empty state                     | Partly done — see notes  |

**If only one gets done next: #2.** It has the best effort-to-payoff ratio, because the
keyboard registry is already shaped for it.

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

## 2. A shortcut cheatsheet (`?`) and command palette (`Ctrl+K`)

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

**Sketch.** Extend `CommandSpec` with `label` and `group`. Render the cheatsheet by grouping the
registry. The palette filters the same list through `resolveKeyboardCommand`'s context to decide
what's runnable right now.

---

## 3. Loop a region, and per-voice mute and level

**The problem.** Both are named non-capabilities in the README, and they're the ones that hurt
most in the actual working loop: _hear a passage → spot the wrong voice → fix → hear it again._

- No looping, so every re-listen means manually re-seeking.
- `soloVoiceId` (`App.tsx:333`) is a **single exclusive voice**. There is no mute set and no
  per-voice gain. Judging whether a 4-voice split is right means hearing voice 2 against voice
  3 — which solo cannot express.

Confirmed still absent: no `loopRegion`, `voiceVolume`, or `mutedVoice` anywhere in
`src/features/playback/`.

**Sketch.** Loop is a natural extension of the time-ruler drag that already selects a tick
range. Per-voice gain is a small change to `scheduledNotes` (`note.gain` is already per-note)
plus a gain node per voice in `playbackEngine`.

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

> ⚠️ **Caveat.** This item is inferred from a class-name census, the heading list, and the CSS —
> not from running the app. If most panels are already collapsed by default in practice, this
> drops well down the list. Verify before investing.
>
> Note also that `.app-shell` assigns its `1fr` row by index, so adding an always-present
> top-level section shifts which row expands. The session bar was folded into the existing
> `<header>` for exactly this reason.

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
- `e2e/smart-select.e2e.ts:223` ("voice lanes double-click a chord…") fails on this machine
  independently of any change. Known voice-lane interaction flakiness; the rest of the serial
  Chromium suite is green.
