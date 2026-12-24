# Fixtures

## Synthetic separation controls

[`evaluation/passages.txt`](../evaluation/passages.txt) is original synthetic test
material authored for this repository and distributed with its source. It contains
only numeric musical instructions, diagnostic tags and hypothetical partitions.
No third-party score, recording, MIDI metadata or human annotation was imported.
The [offline harness](../docs/structure-aware-separation/results.md) creates
single-track note events and end-of-track in memory. No binary fixtures are stored.

[`evaluation/figure_cases.py`](../evaluation/figure_cases.py) contains original
synthetic M3 events and figure annotations distributed with this source. The
[figure benchmark](../docs/structure-aware-separation/figures.md) uses the same
in-memory encoding. No outside music, recordings or personal metadata were used.

[`evaluation/harmony_cases.py`](../evaluation/harmony_cases.py) contains 50 original
synthetic M4 scores and annotations created for this repository and distributed
with its source. The [harmony benchmark](../docs/structure-aware-separation/harmony.md)
uses the same in-memory encoding without external scores, recordings or metadata.

`two-note-smoke.mid` is a tiny, hand-authored Standard MIDI File for manual smoke testing.
It is format 0, PPQ 480, with one track, a 120 BPM tempo event, a 4/4 time signature, and
two quarter-note events:

- C4, velocity 100, tick 0 to 480.
- E4, velocity 90, tick 480 to 960. This note ends via note-on velocity zero.

The fixture was generated from explicit SMF bytes in PowerShell, not copied from a song or
third-party source:

```powershell
$bytes = [byte[]](0x4D,0x54,0x68,0x64,0x00,0x00,0x00,0x06,0x00,0x00,0x00,0x01,0x01,0xE0,0x4D,0x54,0x72,0x6B,0x00,0x00,0x00,0x25,0x00,0xFF,0x51,0x03,0x07,0xA1,0x20,0x00,0xFF,0x58,0x04,0x04,0x02,0x18,0x08,0x00,0x90,0x3C,0x64,0x83,0x60,0x80,0x3C,0x00,0x00,0x90,0x40,0x5A,0x83,0x60,0x90,0x40,0x00,0x00,0xFF,0x2F,0x00)
Set-Content -LiteralPath fixtures\two-note-smoke.mid -Value $bytes -AsByteStream
```

Rust parser tests still construct their own small MIDI files programmatically with `midly`
so unit-test cases stay readable.

## `boss-battle-6-combined.mid`

A real, dense, non-synthetic MIDI file used to validate the voice-separation heuristic and
`AssignmentMode` against actual music rather than only hand-constructed or synthetic test
cases. Source: ["Boss Battle #6 (8 bit)"](https://opengameart.org/content/boss-battle-6-8-bit)
by cynicmusic on OpenGameArt, dedicated to the **public domain (CC0)**.

The pack this came from (`15_melodic_rpg_chiptunes_ogg`) ships two MIDI variants of the same
track; this is the "combined" one, chosen specifically because it collapses everything onto a
single track and a single MIDI channel — 1,231 notes, pitch range 24-79, up to 8 notes
overlapping at once, 0 parser warnings. With no channel signal left to lean on at all, it's a
harder and more realistic case than any synthetic fixture built so far: it isolates how well
pitch/timing-only separation (`RegisterPriority`/`Balanced`, `Greedy` vs. `Global`) does, since
`ChannelPriority`/`StrictChannel` have nothing to key off here and degenerate to a coin flip
between equally-"compatible" voices for every note.

Measured while validating `AssignmentMode::Global` against this fixture (see
`voice_assignment.rs`'s `windowed_tests`): `Global` found a lower total assignment cost than
`Greedy` on every strategy where channel information actually matters (11% lower on
`Balanced`, 9% lower on `RegisterPriority`), confirming the lookahead search's benefit holds on
real content and not just the constructed adversarial cases used to justify building it.

## `boss-battle-6-separate-tracks.mid`

The companion file to `boss-battle-6-combined.mid` above: the same source pack's other MIDI
variant of the same track, kept intact with its original 8 tracks and 13 distinct MIDI
channels rather than collapsed onto one. Same source and license (CC0,
["Boss Battle #6 (8 bit)"](https://opengameart.org/content/boss-battle-6-8-bit) by
cynicmusic on OpenGameArt). 3,770 notes, pitch range 24-93, up to 12 notes overlapping at
once, 0 parser warnings.

This is the complementary case to the combined file: reliable per-instrument channel signal
instead of none, which is the scenario `ChannelPriority`/`StrictChannel` are actually designed
for. Measured while validating against this fixture: those two strategies got dramatically
more decisive here (mean confidence 0.91-0.975, ~90-300 low-confidence notes) than
`Balanced`/`RegisterPriority` (~0.66-0.75 mean confidence, 770-1275 low-confidence notes),
confirming channel-based separation earns its keep when the channel signal it depends on is
actually present. `Global` again beat `Greedy` on total cost across all four strategies (up
to 31% lower on `Balanced`), the largest margin measured on any fixture so far.

## `extraction-transcription.mid`

Original synthetic music generated for this repository and distributed with its source, used
by the part extraction tests. It imitates a dense transcription: 1,292 notes on one channel,
with bass, chords, an arpeggio, melody and an inner line that cross in pitch, a pad that encloses
some notes of the same pitch, uneven timing, and tempo and meter changes. It contains no outside music, recordings or personal
metadata. [`extractionTestMaterial.ts`](../src/features/extraction/extractionTestMaterial.ts)
generates it, and `e2e-browser/part-extraction.e2e.ts` checks that the file matches the
generator byte for byte.

The E2 [pattern benchmark](../docs/pattern-discovery.md) creates original numeric
controls and transformed excerpts in memory from the existing CC0 development
fixtures. The real-browser E2 test creates its own synthetic MIDI in the test
output directory. These procedures require no additional binary fixtures.

## `audio/bursts.*`

Original synthetic sound generated for this repository and distributed with its source, used
to check that every supported format is decoded without a shift: two seconds of silence, mono,
44.1 kHz, with a 1500 Hz tone burst decaying from full level at 0.25, 0.75, 1.25 and 1.75 s.
The files hold the same samples as FLAC, MP3, Ogg Vorbis, Opus and AAC (`.m4a`), encoded with
ffmpeg without metadata apart from the encoder's own name. They contain no music, recordings or
personal data. WAV recordings for the tests are generated by `e2e-browser/referenceTools.ts`.
