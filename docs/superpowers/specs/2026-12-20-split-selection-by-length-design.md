# Split selection by note length — design

Status: approved 2026-12-20 (short design).

## Intent

In chiptune transcriptions one channel often carries two musical roles: sustained chord tones and
short decorative notes sprinkled between them. A musician can see the difference at a glance but
currently has to pick notes one by one. This adds a selection shortcut: select a region broadly,
then narrow the selection to only its long notes or only its short notes, and extract as usual.

## Goals

- Narrow the current reconstruction-roll selection to its long or short notes in one action.
- The long/short boundary is relative to the selection (works for fast and slow material).
- An automatic boundary that the musician can adjust and preview before applying.

## Non-goals / anti-goals

- No change to note ownership, voices or content: it only changes the selection. Nothing is
  committed until the musician extracts.
- No automatic classification of the whole piece; it only acts on what the musician selected.
- Not a separator heuristic; no Rust/engine change.

## Approaches considered

1. Automatic only: split at the largest gap in the selection's durations. One click, but can guess
   wrong on ambiguous passages with no recourse.
2. **Adjustable threshold seeded by the automatic split (chosen).** One extra step when the guess
   is wrong; always does what the preview shows.
3. Fixed musical length cut-off (e.g. ≥ quarter note). Simple but tempo/notation dependent; rejected.

## Design

- Pure module (`src/features/extraction/lengthSplit.ts`): given the selected notes, compute the
  suggested threshold in ticks as the largest gap between sorted distinct durations (ratio-based,
  so 1/16 vs 1/8 counts like 1/2 vs 1/1), and partition notes into `long` (≥ threshold) and
  `short` (< threshold). Duration = written tick duration of each note. Undefined when the
  selection has fewer than 2 notes or only one distinct duration.
- Selection bar gains **Split by length** (enabled with ≥ 2 selected notes of differing lengths).
  It opens a compact strip: a duration histogram with a draggable divider at the suggested
  threshold, a musical label for the threshold, and **Keep long** / **Keep short** buttons with
  counts. While open, the roll preview dims the notes that would be dropped.
- Keyboard: `]` keep long, `[` keep short, using the suggested threshold directly (builder: check
  for conflicts with existing shortcuts and pick nearby keys if taken; list them in the shortcuts
  help).
- Applying replaces the selection with the chosen side and closes the strip. Selection changes
  follow the existing selection behaviour (not pushed to edit history).

## Left to the builder

Exact histogram styling, the musical-length label format, and where dimming hooks into
`drawExtraction.ts`. Unit tests for the pure module; a mocked-IPC e2e covering select → keep long →
extract.
