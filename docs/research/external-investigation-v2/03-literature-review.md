# 3 · Academic literature review

Status: **first pass, 2026-12-19.** Organized by research area. Verification marks:
**[read]** full text or a substantial part was fetched and read for this review; **[abstract]** only an abstract,
publisher page or a secondary description was read; **[listed]** only the bibliographic record was confirmed.
No claim below goes beyond what its mark allows. Full references are in [09-annotated-bibliography.md](09-annotated-bibliography.md).

## 3.1 Symbolic voice separation

### What the field has converged on

Almost every published separator, from rule systems to graph neural networks, scores **links between consecutive
notes of one voice** and then enforces that each note has at most one predecessor and one successor. The differences
lie in (a) which features score a link, (b) how much of the future a decision may look at, and (c) whether the
one-in/one-out constraint is enforced exactly, approximately, or not at all.

| Approach | Representative work | Link scoring | Decision procedure | Notable result or limitation |
| --- | --- | --- | --- | --- |
| Local optimization of a weighted penalty | Kilian & Hoos 2002 **[read]** | pitch distance, gap, chord spread, overlap | stochastic local search per slice of overlapping notes | Allows chords inside a voice; Bach chorales and inventions "almost entirely correct" with tuned weights; voice resuming after a rest fails. |
| Contig mapping | Chew & Wu 2005 (CMMR 2004, LNCS) **[abstract]**; Ishigaki et al. 2011 **[listed]**; Guiomard-Kagan et al. 2016 **[read]** | pitch proximity at contig boundaries (later: whole-fragment averages, learned weights) | segment into regions of constant polyphony, join fragments from maximal contigs outward | GA-learned connection weights beat Chew–Wu and Ishigaki orderings on WTC and quartets; learned weights give crossings almost no weight. **The repository's Contig mode is this family.** |
| Perceptual streaming with vertical integration | Karydis et al. 2007 (VISA) **[read]**; Rafailidis et al. 2009 **[listed]**; Cambouropoulos 2008 **[abstract]** | pitch proximity + temporal continuity; synchronous notes may fuse into one stream | sweep line; order-preserving DP matching between clusters and voices | Explicitly separates *streams* (which may contain chords) from *voices*; crossing disallowed. |
| Look-ahead search with configurable costs | Madsen & Widmer 2006 **[read]** | open/close voice, rest per second, leap `d + 0.05d²` | 3-group look-ahead, branch and bound | High soundness (97.6%), low completeness (71.6%) on Bach; tends to over-split (2–24 voices found where 2–5 exist). |
| Constraint satisfaction + sequence alignment | Duane & Pardo 2009 **[listed]** | — | — | Used as a baseline by McLeod & Steedman (F 0.91 on WTC). |
| HMM over voice configurations | McLeod & Steedman 2016 **[read]** | Gaussian pitch score on a weighted pitch history, log gap score, out-of-order penalty, new-voice constant | modified Viterbi with beam 25 | F 0.97 WTC, 0.79 Haydn quartets; authors name long rests, repeated patterns, rhythm and harmony as missing. **The repository already uses its link metric.** |
| Feature-based classifiers | Jordanous 2008 **[listed]**; Kirlin & Utgoff 2005 **[listed]**; de Valk, Weyde & Benetos 2013 **[listed]**; de Valk & Weyde 2018 **[read]** | hand-crafted features (33-dim in 2018) | classify note → voice index (≤5); 2018 adds voice-entry heuristics | Error propagation dominates (q ≈ 0.82–0.86); heuristics for voice entries give ~3 points of accuracy. |
| Neural greedy / chord-level ranking | Gray & Bunescu 2016 **[listed]**; Gray & Bunescu 2020 (arXiv) **[read]** | learned note- or chord-level scores | greedy left to right; chord-level ranks joint assignments of a whole onset group | Chorales F 97.3; popular piano 88.3 vs 72.6 for a skyline-style envelope baseline. Allows a note in two voices (convergence/divergence). |
| Affinity learning | Hsiao & Su 2021 **[listed]** | learned note-to-note affinity | — | Reported (by Karystinaios et al.) as not exceeding the prior state of the art on quantized music. |
| GNN link prediction | Karystinaios, Foscarin & Widmer 2023 **[read]** | heterogeneous GNN embeddings; link classifier | threshold at 0.5, optional Hungarian assignment (LA) on the predicted adjacency | F1 0.976 WTC I, 0.872 Haydn with LA vs 0.964 / 0.781 for McLeod & Steedman. LA consistently adds precision. 1,136 pieces (MCMA + KernScores). Candidate links limited to two bars; 2,264 true links excluded by that window. |
| GNN cluster-and-separate (polyphonic voices) | Foscarin et al. 2024 **[read]** | GNN with chord clustering and voice edges | pool chord notes into virtual nodes, **linear assignment**, unpool | Piano scores where a voice may hold chords; Voice F1 96.6 J-Pop, 89.9 DCML Romantic. Code: CPJKU/piano_svsep. |

### Findings that matter for this project

1. **Exact assignment as a decoding step is standard and cheap.** Both CPJKU systems (2023, 2024) obtain their best
   numbers only after a Hungarian/linear-assignment pass over link scores. That pass is exactly a minimum-cost path cover
   when links go forward in time. The repository lists this comparator (README "Method choice", roadmap M7) but has not
   implemented it. Experiment A implements it.
2. **Haydn quartets, not fugues, are the hard published benchmark.** WTC fugues saturate near F1 0.97; quartets sit
   at 0.78–0.87. The stated causes — crossings with identical rhythm, rest discontinuities, melodies passed between
   instruments — overlap heavily with the repository's challenge table and with tracker idioms (channel stealing, echo).
3. **Every evaluated system was tested on notated (score-derived) voices.** McLeod & Steedman's live set (19
   performances) is the only performed-MIDI evaluation found so far. No published system was evaluated on chiptune or
   tracker music. The repository's target repertoire is therefore genuinely unbenchmarked in the literature.
4. **Long rests and voice re-entry are a recurring, named failure** (Kilian & Hoos; Madsen & Widmer; McLeod &
   Steedman; Karystinaios et al.'s two-bar window). The repository's M2 report independently found the same.
5. **Using structure (repetition, harmony) for separation is repeatedly proposed and rarely tested.** McLeod &
   Steedman list it as future work; Madsen & Widmer's interval pattern matching "gave only a small improvement and can
   introduce new errors". Temperley's joint model (below) is the main worked example. This supports the repository's
   insistence on proving a decision-level gain before integrating structure.

### Metrics in the literature

The consecutive-link F1 the repository uses descends from Chew & Wu's soundness/completeness and McLeod & Steedman's
F-measure. De Valk & Weyde call the two link directions *soundness* and *completeness*. Average voice consistency (AVC)
is common but rewards many tiny voices less harshly than link F1 does. Foscarin et al. 2024 introduce a
homophonic voice F1 that down-weights chord-internal edges — relevant if the project ever allows chords in a voice.
Guiomard-Kagan et al. 2015 **[listed]** show voice and stream segmentation can be scored with shared metrics, and use
entropy-based over/under-segmentation scores (So, Su).

## 3.2 Auditory scene analysis and perceptual streaming

- **Bregman 1990** **[listed]** is the reference framework: sequential grouping by pitch/time proximity, simultaneous
  grouping by onset synchrony and harmonicity, and competition between them.
- **Huron 2001**, *Tone and voice* (Music Perception 19(1):1–64) **[listed]** derives common-practice voice-leading rules
  from perceptual principles (toneness, temporal continuity, minimum masking, tonal fusion, pitch proximity, pitch
  co-modulation, onset synchrony, limited density, timbral differentiation, source location). VISA implements five of
  them explicitly **[read via Karydis et al.]**. For this project the useful reading is the converse: composers *avoid*
  parallel perfect consonances and synchronous onsets precisely because they fuse streams — so a chiptune arrangement
  that ignores those rules is expected to produce passages where perceived streams and source parts diverge.
- **Cambouropoulos 2008** **[abstract]** argues that "voice" in separation research conflates a perceptual stream with
  a compositional voice and proposes stream separation that may merge synchronous notes. This is the same distinction
  the repository's README draws (source part, perceived line, role).
- **Wright & Bregman 1987** **[listed]** connect stream segregation to the treatment of dissonance: dissonance is less
  salient between notes in different streams. Relevant to the repository's resolution evidence: a suspension is a
  *within-stream* phenomenon.
- Classic streaming parameters (van Noorden 1975; Bregman & Campbell 1971) **[listed — not yet read]** give
  tempo-dependent pitch-distance thresholds for fission. These matter for chip arpeggios and fast alternation, where
  the perceptual answer flips with tempo. Not yet verified in detail; see open questions.
- **Davis 2006** **[listed]** studies implied polyphony (compound melody) in Bach's solo string works.

## 3.3 Computational music theory relevant to separation

- **Joint inference.** Temperley 2009, *A unified probabilistic model for polyphonic music analysis*, JNMR 38 **[abstract]**,
  integrates meter, harmony and stream segregation in one generative model and estimates the probability of the note
  pattern. Temperley & Sleator 1999 (CMJ 23(1):10–27) **[listed]** is the preference-rule predecessor (Melisma).
  These are the closest precedent for the repository's M8 "joint inference" — and they were evaluated on metre and
  harmony, not on separation gain.
- **Chord segmentation.** Pardo & Birmingham 2002 (CMJ) **[listed]** — template-matching with segmentation; Raphael &
  Stoddard 2004 (CMJ 28(3):45–52) **[listed]** — HMM functional analysis. The repository's segmental DP with template fit
  is in this lineage.
- **Key finding.** Krumhansl & Kessler 1982 profiles **[listed]**; Temperley 1999 **[listed]** reconsidered the
  Krumhansl–Schmuckler algorithm. The repository's 24-profile decoder with a neutral state follows this tradition.
- **Repetition discovery.** Meredith, Lemström & Wiggins 2002 (SIA/SIATEC, JNMR 31(4)) **[listed]** find translatable
  patterns in point-set representations *without* first separating voices — directly relevant to the circularity
  problem, because it gives voice-independent repetition evidence. Conklin & Witten 1995 multiple viewpoints **[listed]**
  are the basis for IDyOM-style melodic expectation models (Pearce 2005) **[listed]**.
- **Joint voice and rhythm.** Nakamura, Yoshii & Sagayama 2017 (IEEE/ACM TASLP) **[listed]** model polyphonic rhythm
  with a merged-output HMM in which each voice is its own chain — evidence that per-voice models can be decoded jointly
  with another structural variable.

## 3.4 Adjacent fields

- **Multi-object tracking as network flow.** Zhang, Li & Nevatia 2008 (CVPR) **[listed]** solve global data
  association as min-cost flow with entry/exit costs per track. Voice separation with births and deaths is the same
  problem with notes as detections. Karystinaios et al. explicitly frame voice separation as multi-trajectory tracking.
  The flow view supplies: exact optima for additive link costs, a principled birth/death price (the repository's
  "birth policy" question), and k-best or capacity-constrained variants.
- **Lute tablature and engraving** (de Valk; Foscarin et al.) show the same machinery transfers to instrument-specific
  notations; the transfer to tracker channels is unexplored.

## 3.5 Gaps this review has not yet closed

- Full texts not yet read: Chew & Wu, Cambouropoulos 2008, Temperley 2009, Duane & Pardo, Hsiao & Su, Gray & Bunescu 2016.
- No source yet found that evaluates separation on video-game/chiptune MIDI or on tracker exports.
- Literature on *probabilistic calibration* of separation confidence was not found in the voice-separation papers read so far.
