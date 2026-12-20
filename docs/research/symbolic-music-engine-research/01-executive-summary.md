# 01 · Executive summary — a general-purpose symbolic musical intelligence engine

**Date** 2026-12-20. **Status** independent research programme, separate from the voice-separation investigations V1–V4. Labels: **[measured]** in this study · **[published]** · **[argued]** design argument. Nothing in the MIDI Voice Separator repository was modified; no person took part in any experiment.

## The central question

*Can a general-purpose symbolic musical representation support meaningful, explainable and verifiable operations on musical structure across multiple applications?*

**Yes, with two qualifications.** A representation built from immutable notes with stable ids, plus analytical **claims** that name the notes they are about, their inputs, their alternatives and their origin, supported every operation and query built here: diatonic transposition, revoicing, rhythmic clarification, augmentation and transforming overlapping motif occurrences, each previewable, reversible and validated against declared invariants. The qualifications:

1. **The architecture does not make analysis better.** With the same algorithms, separately written tools found exactly the same matches. The unified design's advantages are consistency of interpretation, shared alternatives and musician assertions, lower cost, note identity for editing, and precise invalidation after edits.
2. **The weakest layer is inferred harmony and key**, and every harmonic, functional, structural and phrase-level operation inherits its errors. A few musician confirmations (key regions) did more for precision than any algorithmic technique tried.

## Principal findings

1. **Musical equivalence is plural and each kind is separately testable** [measured]. Over 8 original passages and 15 controlled transformations, 17 properties (pitch-class harmony, Roman numerals, functions, chromatic intervals, scale degrees, diatonic steps, contour, exact and proportional rhythm, structural melody and rhythm, accompaniment function, phrase function and others) each behave differently. No single similarity score could represent them.
2. **The V3 geometric matcher cannot see the equivalences that matter most here** [measured]. It found 0% of revoiced, re-textured and diatonically shifted variants, and its tolerance accepted ornamented and rhythmically varied passages as repeats (16% precision against literal identity). This confirms and explains V3's failure on re-voiced harmony.
3. **Views over a known line are exact; views over inferred harmony are not** [measured]. Chromatic intervals, contour and rhythm made 0 errors in 960 pairs. Exact chord-sequence equivalence recovered 51% of true cases (64% as triads), failing on texture, ornament and inversion changes. A cross-layer refinement (figure-aware harmony) made it worse, a negative result worth keeping.
4. **Composed queries need a positive anchor, a chance estimate and robust negation** [measured]. Two-bar positive queries were exact (60/60 motif occurrences, no false hits). One-bar contour queries produced 278 false hits, which a null model predicted (31 chance hits per piece), so the engine can abstain in advance. **Negated filters ("over a different harmony") turned analysis errors into false hits** that chance calibration cannot see: 37% precision. Robust negation over alternatives plus musician-asserted keys raised it to **85%**; "same degrees, different function" rose from 29% to **100%**.
5. **Unified vs independent tools** [measured]. Same parameters → identical results. Each tool with its own defaults → the degree and harmony tools disagreed about the key for 31 candidates, and recall fell. Independent tools parsed MIDI 26× and ran key analysis 14× more often, and took about 3× longer. Robust negation and shared assertions could not be expressed at all.
6. **Operations as proposals work** [measured]. 979 proposals over the corpus: **0 invariant failures**, undo exact in every case, diatonic transposition invertible when alterations are kept (372/372) and not when they are snapped (318/372), performed MIDI byte-identical after rhythmic clarification (96/96). Six kinds of decisive fork (chromatic notes, ambiguous key, broken-chord revoicing, collisions, overlapping occurrences, duplet vs triplet grid) became explicit questions instead of hidden heuristics; contradictory requirements were reported as infeasible, never relaxed.
7. **One note can belong to many structures; a tree cannot hold them** [measured]. In a scale run, six occurrences of one figure shared six notes, and each shared note carried 6–7 claims (key, chord, numeral, degree, ornament, two or three occurrences).
8. **Incremental analysis can be exact and fast, but tonal effects are not local** [measured]. Recomputing local evidence and re-running the global key decision equalled full recomputation on 540/540 edits, 30–700× faster (0.1–0.9 ms per edit up to 39,000 notes). A single pitch edit changed key decisions up to 17 bars away. The naive claim store, by contrast, is quadratic (9.6 s at 39,000 notes) and needs indices.
9. **The same library runs natively and in WebAssembly** [measured]: 243 KB module, identical results, 1.4–2.3× slower than native.

## Recommendations

| # | Recommendation | Evidence |
|---|---|---|
| R1 | Adopt the hybrid model: immutable notes with stable ids; claims on note ids with alternatives, inputs, version and origin; musician assertions as claims that outrank inference | ch. 04, 07, 09 |
| R2 | Do not build one similarity score; expose views and compose explicit predicates | ch. 06 |
| R3 | Every query needs a positive anchor and a chance estimate; abstain when expected chance hits exceed about one per piece; make negation robust over alternatives | ch. 07 |
| R4 | Make key confirmation a first-class, cheap musician action (inspector panel) | ch. 07, 13 |
| R5 | Return edits as proposals with declared invariants, provenance, questions and infeasibility; apply them through the existing TypeScript command history | ch. 08, 09, 12 |
| R6 | Separate score time from expressive timing on every note | ch. 09 |
| R7 | Recompute local evidence synchronously and global decisions cheaply; tag background results with revisions and discard stale ones | ch. 10 |
| R8 | Reuse M2–M4 as providers behind an adapter; add note ids, provider versions and a spelling/degree provider; keep voice separation specialised | ch. 12 |
| R9 | Prove generality with two different applications (motif workbench, revoicing assistant) sharing one claim store, with the key inspector as their common panel | ch. 13 |

## What this study does not show

The corpus is small, original and written alongside the analysers (bias in their favour). Analysers are deliberately simple. No musician has used the prototype. Phrase boundaries are not inferred. Non-tonal music is out of scope. Chapter 15 lists the limits and the open questions.

## Where to go next

Chapter 14's roadmap: note ids and a read-only claim layer under the existing M2–M4 analysis; one semantic operation end to end with five musicians; a key inspector; then the two demonstration applications. Each stage is gated by a measurement, and none changes the voice separator's current behaviour.
