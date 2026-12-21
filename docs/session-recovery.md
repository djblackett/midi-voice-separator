# Autosave and session recovery

Unsaved work is copied to an app-managed recovery folder while you edit, so a crash, a killed
browser tab or a power cut costs at most a few seconds of work. A copy is kept whether or not the
session was ever saved to a file. This document covers what is guaranteed, how it works, and what
can still go wrong.

## Using it

- **Indicator.** The header shows `Autosaved 14:02` (or `Autosaving…`) beside the session name.
  If a write fails it turns into an alert with a **Retry** button. Editing is never blocked:
  failed writes are retried with backoff (2 s, 4 s, … up to 30 s) and the unsaved changes stay
  queued.
- **After a crash.** On the next start, a **Recoverable work** panel lists every session that has
  unsaved changes. Each item gives the MIDI title, when it was autosaved, and how it relates to a
  file: "never saved to a file", "newer than `boss.cvsproj`", or "its file `boss.cvsproj` was moved
  or deleted". **Restore** opens it. The restored session is still unsaved (`Unsaved session •`
  or `boss.cvsproj •`), so press **Save session** to keep it in a file of your own.
- **Not now.** This button closes the panel without deleting anything. A **Recover unsaved work
  (n)** button in the header reopens it.
- **Discard.** This hides an item. Discarded work can still be restored for a week, through
  **Show discarded work from the last week**.
- **Several sessions.** Each import or opened session gets its own recovery slot. Importing
  another file or opening another session does not delete the earlier unsaved work. It becomes a
  discarded item that can be restored for a week, as the unsaved-changes confirmation says.

## Guarantees

1. **Explicit saves and recovery state are kept apart.** Autosave never writes to your `.cvsproj`
   file. Recovery copies live only in the app's state folder:
   - native: `<app data>/recovery/`
   - browser mode: `<workspace>/state/recovery/`

   A successful **Save session** removes that session's recovery slot, because the file is now
   the newer copy. Later edits start a new copy. Replacing the session (Import, Open, or
   restoring other work) first writes the outgoing session's latest state into its slot, then
   marks the slot discarded, so edits made inside the 2 s quiet period are not lost.

2. **Bounded loss.** A copy is written about 2 s after the last edit, and at least every 10 s
   during continuous editing. A write is also started when the tab is hidden or closed (the
   browser may not let it finish), and the desktop window waits for one before it closes.
3. **Atomic writes, with the previous copy kept.** Each write goes to a temporary file in the same
   folder, which is flushed to disk (`fsync`) and then renamed into place. Before that rename, the
   previous copy is moved aside as `<slot>.prev.json`. An interrupted write therefore leaves the
   last good copy untouched.
4. **Damage is detected, not trusted.** Every copy records its length and an FNV-1a 64-bit hash of
   its contents. Reading picks the newest copy that verifies, from the current file, the previous
   file and any finished temporary file. If the newest copy is damaged, the panel says so and the
   older one is used.
5. **No stale overwrites.** Writes are serialized through one queue. Each write captures the
   session as it was when the write was requested. Edits made during a write open a new pending
   window, so they are written next and never dropped. A result that belongs to a session that is
   no longer current is ignored.
6. **Nothing is deleted while it might be the only copy.**
   - Retention removes discarded slots after 7 days.
   - Above 20 active slots it removes only slots older than 30 days.
   - Unreadable slots are listed with a **Remove** button, dated by their newest file, and
     never dropped silently: the cap does not count them.
   - The discard mark is written to a temporary file and renamed into place. A mark that cannot
     be read is dated by its file, so a torn mark never expires a slot early.
   - Orphaned temporary files that do not verify are removed after an hour.
7. **Compatible.** Recovery copies hold an ordinary session file, so the existing session
   migration path applies. A recovery file from an earlier version (`recovery.cvsproj.json`) is
   moved into a slot the first time the list is read.

## What the tests prove

- `crates/voice-engine/src/operations/recovery.rs` (unit tests) covers:
  - round trip;
  - separate slots;
  - a truncated or altered newest copy;
  - an interrupted temporary file;
  - a failed write keeping the last good copy;
  - discard, revive and expiry;
  - migration of the earlier recovery file;
  - the retention cap, with an unreadable slot that survives it and keeps a real date;
  - an unreadable discard mark, which does not expire the slot;
  - slot-id path escapes;
  - an 8 MB session.
- `src/features/session/recoveryWriter.test.ts` covers write ordering, edits made during a write,
  and continuing after a failure.
- `e2e-browser/session-recovery.e2e.ts` runs against the real browser server and kills the
  browser **process** (`SIGKILL`), so no unload handler or last-moment save runs. It covers:
  - extracted parts restored and exported, checked with an independent MIDI parser;
  - a damaged newest copy falling back to the previous one;
  - importing another file keeping the earlier work restorable;
  - edits made just before an import (inside the quiet period) kept with the replaced session;
  - an explicit save combined with newer autosaved edits;
  - rapid extraction gestures during autosave;
  - W2 note edits surviving a crash and reaching the exported parts.
- `e2e/session-persistence.e2e.ts` covers the panel wiring against the mocked host.

## Remaining failure modes

- **Up to one write interval of loss.** Edits from the last ~2 s (at most 10 s during continuous
  editing) before a hard kill are not on disk.
- **Two windows on one session.** Each window has its own slot, so neither overwrites the other.
  Each restores as a separate item. An item written less than 30 s ago is flagged "may still be
  open in another window".
- **Durability depends on the disk.** `fsync` is honoured on the file. The folder itself is synced
  on Unix but not on Windows, where the rename is journalled by NTFS. A disk that lies about
  flushing can still lose the newest copy. The previous copy protects against a torn newest copy
  only.
- **The source MIDI file is not needed.** The session stores the imported project itself, so a
  moved or deleted `.mid` does not block recovery. A moved `.cvsproj` is reported, and the restored
  session is unsaved until you save it again.
- **The native desktop path is unverified by automation here.** The Tauri commands compile and
  pass clippy, but recovery in the real window needs the manual case in
  `docs/MANUAL_TEST_CASES.md`.
