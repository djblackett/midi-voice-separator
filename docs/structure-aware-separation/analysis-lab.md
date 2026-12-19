# M4.5 · Musical Analysis Laboratory

The laboratory is an experimental workspace for listening to and inspecting the M2 timeline,
M3 recurring figures and M4 harmony diagnostics. Open **Analysis Laboratory** in the editor
toolbar after importing a MIDI file. Enable the desired layers and choose **Run analysis**.
The layers use the entire materialized note snapshot, regardless of selected notes, playback
scope, solo/mute, viewport or voice assignments.

## Reading the result

- Chords shows variable-length spans, the selected chord, the strongest returned alternative
  and available harmonic functions. Keys shows local centres and possible modulation markers.
- Motifs labels repeated melodic and rhythmic occurrences by their shared figure number.
  Transposition offsets are shown in semitones. Ostinatos includes cycling and arpeggiated
  figures. Resolutions shows supported stepwise relationships with links between notes.
- Uncertain marks ambiguous chord/key readings, unexplained sounding texture, contested
  resolutions and representative rejected figure proposals.

The timeline follows the piano roll in pitch and voice-lane views. At overview zoom, each layer
can hide overlapping marks within 12-pixel buckets. Zoom in to inspect finer detail. Select
a mark, a structure related to selected notes, or the interpretation at the playhead to open
the inspector. Supporting and contrary note groups can be selected on the roll. Pale green
and coral outlines identify the current inspector's available supporting and contrary samples.
The inspector distinguishes musical observations, inferred interpretations, competing readings
and ordinal diagnostic scores. Scores are uncalibrated and incomparable across detector kinds.
Silence, neutral key, ambiguity and missing coverage are meaningful outcomes.

The inspector can collect up to 20 examples with user observations and export a local JSON
analysis report. The report identifies its snapshot and detector versions. It contains
unreviewed engine hypotheses and user observations for later evaluation. Independent annotation
and adjudication are still needed before using such examples as reference labels.

## Architecture and bounds

Both hosts call the same host-independent Rust analysis module. The columnar request contains
only PPQ, meter, note starts/ends, pitches, velocities, channels and source track indices.
Note references are positions in that immutable input. Voice IDs and assignment confidence
are excluded. The frontend validates request and snapshot identity and discards stale responses
after content changes. Opening another document, switching the editing branch or closing the laboratory clears the result.
Voice-only changes preserve the musical snapshot. A/B comparisons display the overlay only
on the active editing side.

The M2 snapshot limit is 100,000 notes, and M4 refuses snapshots above 50,000 notes or its
existing interval/graph work limits. The host permits at most two admitted workers, including
abandoned work. A caller can cancel or receive a timeout (default 30 seconds, configurable
50 ms–120 seconds through the command); the worker stops at its next phase boundary.
The M2–M4 inner loops retain their existing deterministic work bounds. The result is complete
or discarded. A requested detector can independently report unavailable or skipped.

The response limit is 4 MiB of compact JSON. Lower-priority resolution and rival records are
removed in a deterministic order when necessary, with explicit trimming messages. Witness
queries fetch supporting/contrary pitch-class notes only when selected (up to 512 witnesses
per mask, 8 queries per request). Report files are bounded to 8 MiB. No analysis state is
stored in editor sessions, history, autosave or corrected MIDI export. The browser host
resolves report paths through its local workspace.

The experimental lab inherits the existing musical limitations documented in
[timeline](timeline.md), [figures](figures.md) and [harmony](harmony.md).
In particular, mode-specific harmony, remote tonal changes and ambiguous source streams can
remain unresolved. The roadmap's latency, memory and held-out evaluation targets are still
research gates, including the 30-repeat cold/warm comparative measurements. M4.5 makes no
claim of validated musical accuracy and does not replace M5.

## Verification

Run the Rust and frontend gates in the root README and the real browser suite with
`npm run test:browser`. The [manual checklist](../MANUAL_TEST_CASES.md) includes dense
visual inspection, native window behaviour and musical listening.

### Local release-host measurements (2026-12-19)

Measured JSON request/response round trips against the release browser server on Windows
x64 (Rust 1.90.0, Node 26.13.0, 20 available logical processors, 64 GiB RAM).
For each fixture, both layers ran once and then 30 more times. The server was already
running, and other browser tests were active on the machine. All requested layers completed.

| Fixture         | Notes | First request (ms) | Warm p95 (ms) | Largest response (bytes) |
| --------------- | ----: | -----------------: | ------------: | -----------------------: |
| Combined tracks | 1,231 |                127 |           164 |                  326,396 |
| Separate tracks | 3,770 |                413 |           264 |                  443,652 |

The process-wide peak working set after these runs was about 19.6 MiB, including server
and earlier browser-test work. This is neither an isolated incremental-memory measurement
nor a constrained 4-core/16 GiB Linux experiment. The measured response sizes and warm
latency fit the roadmap targets in this environment. Cold-process starts, constrained Linux
timings and disabled-feature comparative latency remain unmeasured.

Automated verification on Windows passed the root verification suite (1,033 Vitest tests,
236 Rust unit/integration tests, lint, formatting, production build and Clippy), all 248
mocked-IPC browser tests, all 13 real-browser tests, 22 Python evaluation tests, and the
native format/check/Clippy gates. The real browser tests cover both dense fixtures, viewport
zoom/fullscreen, witness lookup, report export, a saved session's unchanged status/undo,
late results after repair and a structured engine refusal followed by successful retry.
Windows Playwright test-server child processes needed manual termination after the tests
finished; both runners returned exit code zero. Native-window and audio acceptance remain
manual.
