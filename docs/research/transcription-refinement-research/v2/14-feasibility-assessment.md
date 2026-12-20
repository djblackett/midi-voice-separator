# 14 · Updated technical feasibility assessment

**Bottom line.** V2 tested the premise V1 left open, that local search could find notes the first-pass engine
never proposed. It survives only in a narrow form: when the musician names a pitch and a time to within about
0.15 s, a 0.1 s local check recovers about a third of such notes (16–56% depending on the recording set), with
roughly 1 false note per 10 requests where nothing is missing. Every broader version failed, and none of the
proposed ways of spending more computation helped. Meanwhile a strong engine (Transkun on piano) already
recovers 94% of the same notes. The feasible product is therefore a **listening and confirmation tool** for
imported MIDI, with acoustic evidence and a strong-engine second opinion, not an acoustic note-finder.

## Capability by capability

| Capability | V1 view | V2 evidence | Feasible now? |
|---|---|---|---|
| Inspection view (spectrogram under the roll, slow-down, A/B) | foundation | unchanged; renderings add no measurable evidence and filtering can mislead ([11](11-residual-and-auditioning.md)) | **yes**, without filtered/residual playback presented as evidence |
| Second-opinion engine (run a strong engine, show disagreements) | not proposed | Transkun covers 94% of Basic Pitch's uncovered misses with 99% precision on disputed notes ([06](06-engine-comparison.md)) | **yes, for piano**; Transkun weights' licence status needs checking (V1 doc 11) |
| Import-reliability estimate | gate for the queue | Spearman 0.73 across engines, weak within an engine ([06](06-engine-comparison.md)) | as a coarse "this import looks weak" warning only |
| Review queue of additions/removals from existing candidates | 0.87–0.96 top-1 precision on weak input | held out on new pieces: V1 refinement 0.668 → 0.700 F1 ([02](02-v1-methodology-audit.md)); bar requests re-rank at ~90% precision ([03](03-targeted-hypothesis-generation.md)) | yes, for weak imports; no value on strong imports |
| Named-pitch check ("is there a C4 about here?") | part of hinted search | 34% of uncovered misses recovered [22–47%]; 0.1 s per request ([03](03-targeted-hypothesis-generation.md), [04](04-computational-budget.md)) | **yes, as evidence for a decision the musician makes**, not as automatic addition |
| Region search ("something is missing in this bar") | hinted search | 0% of uncovered notes; useful only as re-ranking ([07](07-human-constraints.md)) | no, for discovery |
| "This note might be an overtone" | ghost-octave removal | AUC 0.83 on notes at harmonic intervals; large "can't tell" band ([07](07-human-constraints.md)) | yes, with abstention |
| Abstention with a stated false-accept rate | assumed | thresholds do not transfer across recordings (3–38%) ([07](07-human-constraints.md)) | **not yet**; needs per-recording calibration (untested) |
| Stronger NMF evidence (attack envelopes, durations, templates, resolutions) | proposed | no gain ([05](05-stronger-verifier.md)) | not worth building |
| More local computation | doubted | no gain on any axis ([04](04-computational-budget.md)) | not worth building |
| Joint interpretation of chords | doubted | still loses; only "no correction as a hypothesis" helps ([09](09-competing-hypotheses.md)) | no |
| Symbolic requests | proposed (M8) | 41% precision; invents other notes when the expected note is absent ([08](08-symbolic-guided-generation.md)) | only as questions for the musician |
| Repeated/sustained note and offset correction | not tested | re-strike AUC 0.60; offsets 170–370 ms off ([10](10-note-boundaries-and-rhythm.md)) | no |
| Other instruments | open | works better on clean synthetic timbres; thresholds do not transfer ([12](12-benchmark-results.md)) | unknown on real recordings; none were reachable |

## Which results justify integrating acoustic analysis into the MIDI analyzer

1. The inspection view (V1 milestone M1) with harmonic markings: low risk, helps with every engine.
2. A second-opinion engine where one exists: for piano, Transkun. This is the single largest effect measured in
   V1 or V2.
3. A named-pitch acoustic check that returns evidence (score, attack contrast, which partials are shared) and a
   "can't tell" state, used inside the musician's own decision.
4. V1's review queue for weak imports only, gated by the import-reliability warning.

Nothing in V2 justifies automatic note insertion from acoustic evidence on real piano recordings.

## What remains unknown

- Melodyne's error budget on the users' material (the deciding fact since V1; procedure in
  [16](16-reproduce.md)).
- Whether musicians can name the pitch of a missing note reliably; the one hint that works assumes they can.
- Whether per-recording calibration (a few confirmed "nothing missing here" answers) stabilises abstention.
- Whether any of this holds for guitar or ensembles on real recordings.
