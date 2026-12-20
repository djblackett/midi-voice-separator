# 10 · Open research questions

First pass, 2026-12-19. Each question says what would answer it and where it sits in the roadmap.

1. **Do the existing separators' errors coincide on chip/tracker material as they do on notated polyphony?**
   Experiment A: per-piece best of twelve outputs adds only 0.17 points. If the same holds on known-source chip
   music, M5 reranking needs new generators first (R2). Needs S5 material.
2. **Is the residual error a search problem or an objective problem?** The exact path cover answers this for the
   additive part of the cost (R3). Unknown for crossing and register terms.
3. **How much of the Renaissance gap is unisons and crossings versus entries and rests?** Error attribution (R5).
4. **Can frozen harmonic evidence pick the right predecessor on *real* contested links?** M4's resolution detector has
   only been scored on synthetic material. Test: Palestrina/chorale suspensions where Contig and the path cover disagree.
5. **What is the right birth/death price, and should it depend on texture?** Path cover with one global λ fragments
   Renaissance pieces by ~30 chains while being exact on chorales. Is a texture-dependent λ (estimated from local
   polyphony) defensible, or does a cap via min-cost flow work better?
6. **Where do perceptual streams and notated voices diverge in chip music?** Tempo-dependent fission thresholds from
   the streaming literature (van Noorden; Bregman) have not been checked against chip arpeggio rates. Needs a small
   listening study; no MIDI-only answer exists.
7. **Does link F1 reward the right thing for an editor?** Link F1 forgives fragmentation; editors may not. A paired
   correction-effort study (repository evaluation.md) is the only direct test.
8. **Can link scoring be learned from public notated corpora and still transfer to tracker exports?** CPJKU-style
   learned link scores reach F1 0.87 on Haydn; transfer to chip textures is unknown. A small linear link model on R1 is
   the low-risk first test.
9. **Is there any repertoire where joint (iterative) structure-and-voice inference beats frozen evidence?** No
   published separation result shows it. The repository's M8 tests are the right design; the open question is whether
   any candidate repertoire has enough recurring structure (fugue subjects, ostinati) for the coupling to matter.
10. **How should identical simultaneous notes (unisons) be represented?** Masking loses 4–9% of notes on Renaissance
    music. Allowing a note to belong to two voices (as Gray & Bunescu 2020 do) changes the output model and export.
