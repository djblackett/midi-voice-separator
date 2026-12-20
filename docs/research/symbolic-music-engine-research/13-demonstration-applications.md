# 13 · Small demonstration applications

Section 10 of the brief: small applications that exercise the same library, compared on difficulty, usefulness and how well they test the common representation. Ratings: difficulty and usefulness on a 1–5 scale [argued]; "layers exercised" refers to chapter 05.

| # | Application | What the musician does | Layers exercised | Difficulty | Usefulness | Tests generality because… |
|---|---|---|---|---|---|---|
| D1 | **Motif workbench**: select a figure, see every related occurrence grouped by relation (exact, transposed, diatonic, rhythmic variant, contour only), transform some or all | select, filter, transform, accept | observations, key/degree claims, occurrence claims, queries, diatonic transposition, overlap policy | 3 | 5 (composition, arranging, analysis) | it composes melodic, tonal and rhythmic views and edits through proposals |
| D2 | **Revoicing assistant**: pick chords, set range and pinned notes, audition two voicings, accept | pin, constrain, audition | chord claims (accompaniment scope), part roles, constraint search, invariants | 3 | 4 (arranging, education) | an edit driven by harmony, not by melody: different layers from D1 |
| D3 | **Harmony inspector with competing readings**: shows chord and key readings with alternatives and evidence; the musician confirms or corrects keys | confirm, correct | key/chord claims, alternatives, assertions, provenance | 2 | 4 (analysis, teaching) | read-only, but every other app benefits from its assertions (chapter 07) |
| D4 | **Voice-leading exercise generator** for students: generate a progression and a figured bass; check a student's realisation against invariants | write, get feedback | numerals, invariants (parallels, ranges, chord tones), validator | 2 | 3 (education) | the validator is used *without* an operation: invariants as a teaching tool |
| D5 | **Transcription candidate finder**: after audio-to-MIDI transcription, list musically suspicious notes (non-chord tones on strong beats that break a figure's recurrence, off-grid onsets that fit a triplet reading) as proposals | review, accept or reject | timing alternatives, figures, harmony, proposals | 4 | 4 (transcription users) | overlaps with V4's scope; coordinate before building |
| D6 | **Phrase-aware transformations**: augment or embellish a phrase while keeping its length and cadence | transform with constraints | phrase claims, rhythm operations, invariants | 4 | 3 | depends on phrase claims, the least certain layer |

## Recommendation

Build **D1 (motif workbench)** and **D2 (revoicing assistant)** first, with **D3** as their shared side panel.

- **They are sufficiently different.** D1 is melodic and tonal (degrees, diatonic steps, occurrences, overlap); D2 is harmonic and textural (accompaniment chords, part roles, voice-leading constraints). If both run on the same claim store, the same proposal and invariant machinery and the same assertions, the representation is doing general work. If one of them needs its own private model, the engine is not general.
- **They exercise every layer the prototype validated**: observations, claims with alternatives, assertions, queries with chance estimates, proposals with invariants and provenance, exact undo.
- **D3 multiplies the value of both.** One confirmed key region improved composed-query precision more than any query-side technique (chapter 07). A small inspector where musicians confirm keys is therefore not a side feature but part of D1 and D2.
- **D5 is valuable but should wait** for V4's findings, to avoid duplicate work. **D4** is a cheap later add-on that reuses the validator. **D6** should wait for reliable phrase claims.

## A falsification test for "general-purpose"

Before calling the engine general, both D1 and D2 should be implemented against the API in chapter 11 *without adding provider-specific code to the hosts*. Count, per application, the lines of host code that interpret claim bodies directly. If D2 needs to re-derive harmony itself, or D1 needs its own key finder, the shared representation has failed that test.
