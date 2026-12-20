# Split Selection by Note Length Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Narrow the reconstruction-roll selection to only its long notes or only its short notes, with an automatic, adjustable boundary.

**Architecture:** A pure module computes a suggested duration threshold and the long/short partition. The workspace owns a transient "split" UI state (open/closed, threshold). The selection bar shows a strip with a histogram, divider and Keep buttons. The roll dims the side being dropped. Two keyboard commands apply the suggested split directly.

**Tech Stack:** React, TypeScript, Vitest, Playwright (mocked IPC), Canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-20-split-selection-by-length-design.md`

## Global Constraints

- Selection-only: never dispatch an ownership/content edit and never push undo history.
- The threshold is relative to the current selection. A note is "long" iff `durationTicks >= thresholdTicks`.
- No new dependencies and no Rust changes.
- Shortcuts belong to the `"Part extraction"` group: `,` = Keep short, `.` = Keep long (`[`/`]` are already destination switching).

## Review Focus

- Selection where every note has the same length → no split is possible. The control is disabled, and the shortcuts set a status message instead of changing anything.
- Selection of 1 note → same as above.
- Selection changes while the strip is open (extract, undo, Alt-marquee) → the threshold is re-suggested from the new selection and the strip closes if splitting becomes impossible.
- Rapid mode on → the shortcuts must not change the selection (same rule as `selectAllVisible`).
- Duplicate durations (many notes, few lengths) → the suggestion must use distinct durations, and a divider dragged exactly onto a length puts those notes in "long".

---

### Task 1: Pure length-split module

**Files:**

- Create: `src/features/extraction/lengthSplit.ts`
- Test: `src/features/extraction/lengthSplit.test.ts`

**Interfaces:**

- Produces:
  - `suggestLengthThreshold(notes: readonly MidiNote[]): number | null` returns `null` when fewer than 2 distinct `durationTicks`. Otherwise, sort the distinct durations ascending and find the adjacent pair `(a, b)` with the largest ratio `b / a` (use `max(a, 1)`). On a tie, pick the earliest pair. Return `b`.
  - `splitByLength(notes: readonly MidiNote[], thresholdTicks: number): { long: MidiNote[]; short: MidiNote[] }`, order preserved.
  - `distinctDurations(notes: readonly MidiNote[]): number[]`, sorted ascending (used by the histogram/divider snapping).

- [ ] **Step 1: Write the failing tests** (build notes with a local helper that sets `id`, `durationTicks`)

```ts
test("suggests the boundary at the largest length ratio", () => {
  // 16ths/8ths (120, 240) vs beat-long chord tones (480, 960) at ppq 480
  const notes = [120, 120, 240, 480, 960, 960].map((d, i) => n(`n${i}`, d));
  expect(suggestLengthThreshold(notes)).toBe(480);
});
test("ratio, not difference: 30 vs 60 splits before 900 vs 1000", () => {
  expect(suggestLengthThreshold([n("a", 30), n("b", 60), n("c", 900), n("d", 1000)])).toBe(60);
});
test("returns null for one note or one distinct length", () => {
  expect(suggestLengthThreshold([n("a", 240)])).toBeNull();
  expect(suggestLengthThreshold([n("a", 240), n("b", 240)])).toBeNull();
});
test("splitByLength puts a note exactly on the threshold in long", () => {
  const { long, short } = splitByLength([n("a", 120), n("b", 480), n("c", 960)], 480);
  expect(long.map((x) => x.id)).toEqual(["b", "c"]);
  expect(short.map((x) => x.id)).toEqual(["a"]);
});
test("distinctDurations dedupes and sorts", () => {
  expect(distinctDurations([n("a", 480), n("b", 120), n("c", 480)])).toEqual([120, 480]);
});
```

- [ ] **Step 2: Run** `npx vitest run src/features/extraction/lengthSplit.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the three functions in `lengthSplit.ts`. Add a short header comment saying it is a selection aid, not a separator heuristic.
- [ ] **Step 4: Run** the same command. Expected: 5 passed.
- [ ] **Step 5: Commit** `feat(extraction): pure note-length split for selections`

### Task 2: Keyboard commands Keep short / Keep long

**Files:**

- Modify: `src/app/keyboard/keyboardCommands.ts` (add ids to `ExtractionCommandId`; add specs after `nextDestination`)
- Modify: `src/features/extraction/ExtractionWorkspace.tsx` (`runCommand` cases)
- Test: `src/app/keyboard/keyboardCommands.test.ts`

**Interfaces:**

- Consumes: `suggestLengthThreshold`, `splitByLength` (Task 1).
- Produces: command ids `"keepShortNotes"` (key `","`, label `"Keep only the short notes of the selection"`) and `"keepLongNotes"` (key `"."`, label `"Keep only the long notes of the selection"`), neither mutating. Workspace helper `keepByLength(side: "long" | "short", thresholdTicks?: number): void`, defaulting to the suggested threshold.

- [ ] **Step 1: Write the failing test.** With the extraction workspace open, `resolveKeyboardCommand(key({ key: "," }), context({ extractionOpen: true }))` returns `"keepShortNotes"` and `"."` returns `"keepLongNotes"`. With extraction closed, neither resolves to these ids. Use the file's existing `key`/`context` helpers.
- [ ] **Step 2: Run** `npx vitest run src/app/keyboard/keyboardCommands.test.ts`. Expected: FAIL.
- [ ] **Step 3: Add the specs.** In `ExtractionWorkspace.tsx`, add `keepByLength`:
  - In rapid mode, set the status to `"Leave rapid extraction to select notes"`.
  - If the threshold is `null`, set the status to `"Every selected note has the same length"`.
  - Otherwise, call `setSelection(new Set(idsOf(side === "long" ? long : short)))` on `selectedNotes`, then set the status to `` `Kept ${plural(count, "long note")}` `` (or `"short note"`).
  - Wire both `runCommand` cases to it.
- [ ] **Step 4: Run** the unit test, then `npx tsc --noEmit -p .`. Expected: pass, no type errors. Confirm the shortcut sheet lists both under "Part extraction" (the existing cheatsheet test derives from specs).
- [ ] **Step 5: Commit** `feat(extraction): keep short/long note shortcuts`

### Task 3: Split strip in the selection bar with roll preview

**Files:**

- Create: `src/features/extraction/LengthSplitStrip.tsx`
- Modify: `src/features/extraction/ReconstructionEditorControls.tsx` (button + strip slot)
- Modify: `src/features/extraction/ExtractionWorkspace.tsx` (state, props, threshold re-suggest effect)
- Modify: `src/features/extraction/ExtractionRoll.tsx`, `drawExtraction.ts` (dimmed ids)
- Modify: the CSS file holding `.reconstruction-selection-bar` (styling)

**Interfaces:**

- Consumes: Task 1 functions; `keepByLength` (Task 2).
- Produces:
  - `LengthSplitStrip` props: `{ notes: readonly MidiNote[]; ppq: number; thresholdTicks: number; onThreshold(t: number): void; onKeep(side: "long" | "short"): void; onClose(): void }`.
  - `ReconstructionEditorControls` new props: `canSplitByLength: boolean; splitOpen: boolean; toggleSplit(): void; splitStrip: ReactNode`.
  - Drawing input `dimmedNoteIds: ReadonlySet<string>`, drawn with `globalAlpha = 0.35` in place of the selected-note style.

Behaviour:

- **Split by length** button (`aria-pressed`) sits after the selection count. It is disabled unless `suggestLengthThreshold(selectedNotes) !== null` and not rapid.
- The strip is a `role="group" aria-label="Split selection by length"` containing:
  - a histogram: one bar per distinct duration, height ∝ count, bars ≥ threshold highlighted;
  - a range input `aria-label="Length threshold"` stepping through `distinctDurations` indices (index _i_ ⇒ threshold = durations[i], for i ≥ 1);
  - a label `≥ {(threshold / ppq).toFixed(2)} beats` (`toFixed(2)` matches the existing note readout);
  - buttons `Keep long (N)` and `Keep short (M)`.
- While open, `dimmedNoteIds` = the short side's ids (the view emphasises what Keep long keeps). When the strip is closed, the set is empty.
- When `selectedNoteIds` changes, re-suggest the threshold. If it becomes `null`, close the strip. Applying Keep closes the strip.

- [ ] **Step 1: Write the failing e2e** in `e2e/part-extraction.e2e.ts`, in its own `test.describe` with its own `beforeEach` project. Notes on one voice: four short (`durationTicks: 120`) at pitches 72–75 and three long (`durationTicks: 960`) at 60/64/67. Steps:
  - Open Part extraction, then `Control+a`.
  - Click `Split by length` and expect `Keep long (3)` and `Keep short (4)`.
  - Click `Keep long`, then expect `data-testid=selection` to contain `3 notes`.
  - Press `Shift+N` and expect the `Track 1, 3 notes` lane.
  - Press `Control+a` again (the remaining 4 notes all share one length), then expect `Split by length` to be disabled.
  - Press `.`, then expect the status text `Every selected note has the same length`.
- [ ] **Step 2: Run** `npx playwright test e2e/part-extraction.e2e.ts`. Expected: new test FAILS (no button).
- [ ] **Step 3: Implement** the strip, the props wiring and the dimmed drawing per the interfaces above.
- [ ] **Step 4: Run** the e2e file again. Expected: all pass.
- [ ] **Step 5: Commit** `feat(extraction): split-by-length strip with preview`

### Task 4: Docs and full verification

**Files:**

- Modify: `docs/MANUAL_TEST_CASES.md` (manual case: the screenshot scenario, select chord+fill region → Keep long → New from selection; listen)
- Modify: `docs/history/PROGRESS_LOG.md` (dated 2026-12-20 entry)
- Modify: `AGENTS.md` Code Map (one line for `lengthSplit.ts`)

- [ ] **Step 1:** Write the three doc edits.
- [ ] **Step 2: Run** `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`. Expected: all pass (run `npx prettier --write` on changed files if format fails).
- [ ] **Step 3: Commit** `docs: split-by-length manual case and log` and push the feature branch.
