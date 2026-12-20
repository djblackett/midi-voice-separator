# 01 · V2 executive summary: targeted hypothesis discovery

**The untested premise of V1 survives only in a narrow form.** Local acoustic search can recover notes that no
detector proposed when the musician names the pitch and the approximate time: about a third of such notes
(34%, 95% interval 22–47%) at 10% false accepts where nothing was missing. Every broader version failed. That
includes a pitch range, "an attack here", "a missing note in this bar", "another inner voice", symbolic
structure, more computation and stronger evidence models. A strong piano engine (Transkun) already recovers 94%
of the same notes with 99% precision, so for piano the effective "refinement" is replacing the first pass.

V2 extends V1 ([../01-executive-summary.md](../01-executive-summary.md)) with 8 more MAESTRO performances
(32 excerpts of 15 s in all), two-fold cross-fitting by piece, and pre-registered success criteria
([success-criteria.md](success-criteria.md)). Seven hypotheses were tested; one was supported (as replacement,
not refinement), one partly, four falsified, one inconclusive ([13](13-error-analysis-and-negative-results.md)).

## Answers to the brief's twelve questions

**1. Can direct local hypothesis search recover notes absent from every initial candidate generator?** Yes,
with a named pitch: 34% of previously uncovered missing notes (Basic Pitch input; 16% on the new pieces alone)
at 10% null false accepts. With a 9-semitone range 7–11%, with any pitch 0–5%. On Transkun's misses, 4%: there
is nothing left that this evidence can see ([03](03-targeted-hypothesis-generation.md)).

**2. Which missing notes are recoverable, and which remain acoustically unsupported?** With a named pitch:
merged repeated notes and chord members (36%), inner voices and notes at harmonic intervals (27–28%). Least
recoverable: dense textures (20%) and quiet notes (18%). Unsupported: almost everything a strong engine misses,
and any uncovered note when the pitch is not named ([03](03-targeted-hypothesis-generation.md)).

**3. Does additional computational breadth produce worthwhile improvements?** No. From screening only to
refitting every cell, top-1 stayed at 7–16% and recovery at ≤ 5% for `attack` requests and 0% for bar requests.
More refits slightly lowered top-1. Breadth only improved telling *that* something is missing (AUC 0.59 →
0.86), not *which* note ([04](04-computational-budget.md)).

**4. Most effective allocation of a 10 s or 60 s budget?** Run the strongest available engine on the selection
(Transkun on piano processes about 12 s of audio in 10 s on one CPU). Then answer the musician's named-pitch
questions (0.1 s each) and show the evidence. Do not spend it on exhaustive local refits
([04](04-computational-budget.md)).

**5. Can human hints improve candidate generation without excessive false positives?** Only a named pitch adds
genuinely new notes. Broad hints re-rank existing evidence at about 90% precision but find almost nothing new.
Wrong hints and false beliefs led to a note 13–21% of the time, and the false-accept rate of a fixed threshold
varied from 3% to 38% between recording sets. That is too often for automatic insertion
([07](07-human-constraints.md)).

**6. Can symbolic structure generate useful acoustic requests beyond what detectors propose?** It found the most
new notes of any unprompted method (238 correct, 71 never proposed) but at 41% precision. When the expected note
was deliberately not played, the verifier rejected that note (3% accepted vs 47% when played) but added some
other note half the time. Useful only as questions put to the musician ([08](08-symbolic-guided-generation.md)).

**7. Does combining independent engines substantially improve coverage?** Yes. Transkun covered 94% of Basic
Pitch's uncovered misses, and its errors barely overlap Basic Pitch's (Jaccard 0.04). Basic Pitch variants are
one engine (overlap 0.55–0.84). A classical NMF transcriber matched Basic Pitch's F1 (0.70 vs 0.68) and covered
37%. Believing Transkun beat the acoustic verifier at adjudicating disputes (0.99 vs 0.88 precision)
([06](06-engine-comparison.md)).

**8. Can improved acoustic models reliably adjudicate harmonic ambiguities?** No. Harmonic-interval candidates
stayed at AUC 0.73–0.74 and re-strike vs sustain at chance (0.52–0.54). None of attack-constrained fits,
durations, three resolutions or alternative templates moved overall AUC by 0.01. The engine's own posteriors
were the strongest evidence ([05](05-stronger-verifier.md)).

**9. Is perceptual auditioning quality distinct from source-reconstruction quality?** On objective proxies,
yes: SDR against the true note did not predict how well a rendering separated played from unplayed pitches.
But no rendering beat the original audio, and band-pass and residual playback made unplayed pitches look
attacked more often (16–20% vs 11%). No listening test was possible; examples are provided
([11](11-residual-and-auditioning.md)).

**10. Which results justify integrating acoustic analysis into the MIDI analyzer?** The inspection view; a
strong-engine second opinion (piano); a named-pitch check that returns evidence and "can't tell"; V1's review
queue for weak imports only; the overtone check with abstention ([14](14-feasibility-assessment.md)).

**11. Which capabilities should be abandoned?** Region-based discovery ("missing note in this bar", "inner
voice", "attack here"), extra local computation, elaborate NMF evidence models, joint/Bayesian chord
interpretation, symbolic note insertion, automatic correction of repeats, splits, durations or rhythm, and
residual or filtered playback presented as evidence ([15](15-roadmap.md)).

**12. Next smallest milestone supported by the evidence?** the project owner runs the Melodyne comparison locally (script
and passages ready: [16](16-reproduce.md)). Then comes the inspection workbench. If Melodyne leaves ≥ 5% of
notes missing and the named-pitch check recovers ≥ 20% of them at ≤ 10% false accepts, build the named-pitch
check next (about 2 weeks after the engine port) ([15](15-roadmap.md)).

## Methodological corrections to V1

V1's numbers hold. Optimal matching changed nothing, and passage-level scoring moved F1 by ≤ 0.005. On 8 new
held-out pieces V1's refinement still helped (0.668 → 0.700, 15 of 16 passages). V1 reported onsets only:
Basic Pitch's onset+offset F1 is 0.22. V1's "flagged windows" and "human counts" used ground truth, and V2
replaces them with jittered and null requests. Offset scores depend on the reference convention: Transkun's
offsets match key releases to 6–23 ms ([02](02-v1-methodology-audit.md), [10](10-note-boundaries-and-rhythm.md)).

## What could not be done

Melodyne, Kong et al.'s piano model, Onsets and Frames and MT3 could not be run here (no licence, or weights on
blocked hosts, or installs outside the package registry). Real guitar, upright-piano and ensemble datasets were
not reachable, so synthetic stand-ins were used ([12](12-benchmark-results.md)). No human took part: every hint
is simulated, and no listening test was run.
