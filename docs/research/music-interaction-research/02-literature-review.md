# Fast listening loops, not more automation, define expert editing

The academic evidence most relevant to a MIDI reconstruction and voice-separation editor says that experts work in a tight, modeless cycle of small edits and very frequent listening, over one visible notation, with automation they can steer and correct rather than merely accept. The single strongest music-specific anchor is Nash & Blackwell's NIME 2012 study: in logged tracker and sequencer sessions, **experts edited for a median of 13.2 s between auditions against 67.2 s for novices**, and in a flow survey (n = 245) **visibility, progressive evaluation and consistency were the strongest notation predictors of flow** ([NASH2012](https://doi.org/10.5281/zenodo.1180547)). Around that anchor sit well-controlled but non-musical results: spring-loaded modes cut mode errors compared with latched modes (Sellen et al. 1992), hotkey use stays low unless the interface rehearses it (Grossman et al. 2007; Malacria et al. 2013), dynamic-query sliders beat form and natural-language querying (Williamson & Shneiderman 1992), explanations raise acceptance of AI advice whether it is right or wrong (Bansal et al. 2021), and pre-populated suggestions make experts take less initiative (Levy et al. 2021). None of this was measured on a voice-separation or MIDI-reconstruction editor, because no such user study was found. Every implication below is therefore a transfer from neighbouring domains, and each one is tagged with how far it can be trusted. The practical reading for Dave is that the lever is not "more primitives" and not "more automation", but composable primitives, instant audible feedback, and automation exposed as steerable, region-scoped re-solves with locks. Several current app behaviours (selection discarded after every verb, a latched Rapid mode, percentage scores from 3-note seeds, one unlabelled undo stack shared across two workspaces) run against this evidence.

## How to read this review

**Evidence classes** (from the shared brief):
- **[E]** empirical: a study with design, N and a measure. Where the notes give them, they are reproduced exactly.
- **[F]** theoretical framework, review or guideline set.
- **[S]** speculative: a design recommendation, the source's own untested heuristic, or ours.

**Verification status** is carried forward from the research notes and never upgraded:
- *Verified this session*: the paper's PDF, full text or author page was read on 2026-12-21.
- *Partial / abstract only*: only an abstract, record page or secondary summary was read.
- *Prior knowledge, unverified*: bibliographic details and findings are from the researchers' memory of a well-known paper. **Treat any N or effect size on these entries as needing confirmation before quoting.**
- *Not retrieved*: named but not read.

**Strength tags on implications:** **Strong evidence** (direct, controlled, transferable), **Moderate** (controlled but in another domain, or correlational in this one), **Needs user testing** (plausible, untested here), **Our judgement** (design reasoning).

**App references** use the audit's tags: [code] means read in Dave's source at path:line; [doc] means a repo document says it; [research] means a prior research archive in this project says it. Paths are abbreviated as in the audit (EW = `ExtractionWorkspace.tsx`, KC = `keyboardCommands.ts`, XV = `extractionView.ts`).

**Source ids** (for example NASH2012) match `12-source-index.md` and `sources.csv`.

**Dave's assumptions under test** (labels from the literature notes, mapped to the package's seven challenges):
- **A.** More interaction primitives beat more automation (challenge 3, partly 7).
- **B.** A mouse-driven piano roll plus toolbar is the right primary interface (challenges 4 and 7).
- **C.** Non-destructive preview plus undo is enough to make experimentation cheap (challenges 2, 5 and 6).
- **D.** Separate tracks are the right representation of voices (challenge 1).

---

## 1. Virtuosity, flow and liveness: experts audition every 13 seconds

The music-HCI literature on expert fluency is dominated by one research programme, Chris Nash's work with Alan Blackwell on soundtracking (tracker) software. Its empirical core is a large logging study plus a correlational flow survey; its design heuristics are reasoned from that data but were never tested as interventions. The data say two things that matter here. First, expert behaviour is a rapid edit–audition loop: short editing bursts, few edits per audition, playback of about a beat to a bar. Second, the notation properties that most predict flow are visibility, progressive evaluation (being able to hear partial work) and consistency, not the size of the command vocabulary. Nash's analytic claim that piano-roll part editors are "not always optimised for rapid entry and auditioning" is a direct challenge to a mouse-and-toolbar piano roll, but it is analysis, not a measured comparison. Tanimoto's liveness levels give the vocabulary: Nash rates visual editing in DAW sub-devices at Level 2 (an executable specification you must explicitly run), while tracker edit–audition cycles approach Level 3 (editing triggers feedback). The caution is that the expert/novice comparison reports medians with no inferential test, "expert" was presumably self-reported, and the flow data cannot separate "good notations cause flow" from "experienced users rate their tools more kindly" ([NASH2012](https://doi.org/10.5281/zenodo.1180547)).

**NASH2012** · [E] · Verified this session
Nash, C. & Blackwell, A. F. (2012). "Liveness and Flow in Notation Use." *Proc. NIME 2012*, Ann Arbor, pp. 76–81. ([DOI](https://doi.org/10.5281/zenodo.1180547); [PDF](https://nime.org/proceedings/2012/nime2012_217.pdf))
- *Studied:* Logs of program events, user activity and screen layout; for the tracker (reViSiT), internal state including data changes between auditions. Playback analysis covered **1,195 sessions from 175 tracker and sequencer users** (first 30 minutes of each session). A 5-hour video study followed one professional tracker-based film composer. A flow survey linked cognitive dimensions to flow components.
- *Results:*
  - Editing episode between auditions, medians: **experts 13.2 s (mode 17.1 s, n = 574) vs novices 67.2 s (mode 155.8 s, n = 548)**. Edits between auditions: **2.36 vs 5.44**. Total data changes between auditions: 4.00 vs 5.70. Medians and modes only; no inferential test.
  - Tracker playback episodes had a **median length of 1.84 s**, roughly a beat to a bar at 120 bpm. Sequencer playback clustered at 2, 4 and 8 s (1, 2 and 4 bars), and at 10–90 s in timecode projects; sequencer users often set an audition length and kept it.
  - Flow survey: correlation matrix **n = 245**; regression on 423 observations, **R² = .492** (adjusted .483), p < .001. Visibility, progressive evaluation and consistency were the three highly significant predictors. Reported correlations include progressive evaluation × intrinsic reward **r = .57**, visibility × flow overall r = .53, visibility × sense of control r = .54, virtuosity × challenge–skill balance r = .48. Groups: trackers 50, linear sequencers 112, loop/pattern sequencers 68. Linear sequencers scored lower on provisionality, premature commitment and progressive evaluation.
  - Keyboard use was qualitative only: the composer relied on F7 (Play from Cursor) and F8 (Stop). No shortcut-frequency counts.
- *Implication for the editor:* Treat time from a selection or extraction action to hearing the result as the headline metric, and instrument it. Make "hear the current selection, or the current voice in context" a one-key action with a default span of about a beat to a bar. **Strength: Moderate** (strong descriptive data, but from trackers composing, not experts correcting transcriptions). The app today routes listening through two latched controls ("Listen to" and the I/O audition filter) and has no momentary hold-to-hear or loop in this workspace ([code] XV:65-138; EW:1138-1209). The only musician observation in the repo is that refining was fast but the selection could not be heard on its own ([doc] selection-audition-design.md:7-11). Dave's own "duration filter in about five seconds" observation is his manual test, reported in his brief; there is no timing or user data in the repo.
- *Challenges assumption:* B (strongest flow evidence is keyboard-centric and single-view) and D (visibility, the top flow correlate, suffers when a voice is spread across lanes or views). Partly supports A: low-level primitives fit Nash's heuristics, but the predictors are visibility, audibility and consistency, not vocabulary size.

**NASH2014-CH** · [F], heuristics [S] · Verified this session
Nash, C. & Blackwell, A. F. (2014). "Flow of Creative Interaction with Digital Music Notations." In Collins, Kapralos & Tessler (eds), *The Oxford Handbook of Interactive Audio*, OUP. ([DOI](https://doi.org/10.1093/oxfordhb/9780199797226.013.023); [UWE full text](https://uwe-repository.worktribe.com/OutputFile/817284))
- *Studied:* Theory. The Systems of Musical Flow model treats creative experience as closed feedback loops between user, domain (sound) and notation, in two paradigms: recording (performance → transcription → visualisation) and composition (manipulation → realisation → audition). Applied to a DAW, it finds no user–notation–domain interaction beyond liveness Level 2, and names "flow congestion" and "flow fission" when attention is split across sub-devices. It relabels Levels 2–4 as executable, edit-triggered and stream-driven.
- *Heuristics for virtuosity* [S], untested as interventions: (1) support learning, memorisation and prediction ("recall rather than recognition"); (2) rapid feedback cycles: about 100 ms for basic control feedback, about 1 s for complex operations, focus lost after about 10 s, real-time audio under about 25 ms, visual and audio feedback synchronised; (3) minimise abstractions; favour low-level, layerable primitives ("soft mastery"); (4) consistent output and focused, modeless input, stable layouts with the primary notation always in view, no floating or split interfaces; (5) support informal interaction and secondary notation; (6) "low threshold, high ceiling, wide walls".
- *Implication for the editor:* Two rolls, two keymaps and two "part" layers (separation voices and destination tracks) are a textbook case of flow fission ([doc] part-extraction.md:155-173; [code] KC:499-613). Keep the primary notation in view and make voice lanes views over one note store, not separate editors. **Strength: Our judgement**, grounded in a framework.
- *Challenges assumption:* D and B.

**NASH-THESIS** · [E] · Partial (repository record only)
Nash, C. *Supporting virtuosity and flow in computer music.* PhD thesis, University of Cambridge (year not recorded in notes). ([Repository record](https://www.repository.cam.ac.uk/handle/1810/244047))
- *Studied:* Per the record: interaction data from more than 1,000 sequencer and tracker users over 2 years, a video study of one professional tracker composer, and a psychometric flow survey; argues for shifting the design goal "from usability to virtuosity". Total logged hours and per-user shortcut frequencies were not found and may be in the thesis.
- *Implication for the editor:* The thesis is the place to look for shortcut-frequency data before claiming numbers about keyboard use. **Strength: n/a (lead).**

**NASH2011** · [E] · Not retrieved
Nash, C. [co-authors not recorded] (2011). "Tracking virtuosity and flow in computer music." *Proc. ICMC 2011.* Full text not accessed; bibliographic details and any extra figures unverified.

**NASH2014-MANHATTAN** · [F] system · Partial (proceedings page)
Nash, C. (2014). "Manhattan: End-User Programming for Music." *Proc. NIME 2014*, London, pp. 221–226. ([DOI](https://doi.org/10.5281/zenodo.1178891))
- *Studied:* Adds spreadsheet-style formulas (variables, arrays, loops, goto, if-then-else) to a grid/tracker sequencer to bridge sequencing and generative composition; evaluated with CDN plus "early feedback" from artists. No N or quantitative results on the proceedings page.
- *Implication for the editor:* Precedent for saved, re-evaluated selectors ("rules over notes") inside a notation rather than in a separate macro language. **Strength: Our judgement.**

**TANIMOTO1990 / TANIMOTO2013** · [F] · Prior knowledge, unverified
Tanimoto, S. L. (1990). "VIVA: A visual language for image processing." *JVLC* 1(2):127–139 ([DOI](https://doi.org/10.1016/S1045-926X(05)80012-6)). Tanimoto, S. L. (2013). "A perspective on the evolution of live programming." *LIVE 2013*, pp. 31–34 ([DOI](https://doi.org/10.1109/LIVE.2013.6617346)).
- *Studied:* Liveness levels. As listed in NASH2012: Level 1 informative; Level 2 significant (an executable specification); Level 3 responsive (editing triggers feedback); Level 4 live (continuous coupling). The 2013 paper adds Levels 5–6 (tactically and strategically predictive).
- *Implication for the editor:* Aim for Level 3 on reassignment: an optional auto-audition of the affected bar, with the voice in context. A preview that needs an explicit "play" step after every change sits at Level 2. **Strength: Our judgement.**
- *Challenges assumption:* C.

**CSIKSZENTMIHALYI1990** · [F] · Prior knowledge, unverified
Csikszentmihalyi, M. (1990). *Flow: The Psychology of Optimal Experience.* Harper & Row. Flow components (challenge–skill balance, clear goals, unambiguous feedback, action–awareness merging, sense of control, intrinsic reward) are what Nash's 9-component survey operationalised.

---

## 2. Cognitive Dimensions: voice assignment must be cheap to revise and provisional

Cognitive Dimensions of Notations (CDN) is a vocabulary for discussing trade-offs in a notation, not a predictive theory. Its value here is that it names, precisely, the properties a voice-separation editor stresses: **viscosity** (how many actions a change costs), **premature commitment** (being forced to decide before you can judge), **provisionality** (being able to sketch an uncertain answer), **hidden dependencies** and **juxtaposability** (seeing related things together), and **progressive evaluation** (here, audibility). Nash's 16-dimension musical adaptation comes with a Likert questionnaire tied to his flow survey, which makes it the most directly reusable evaluation instrument in this review. The music-specific CDN studies are small (N = 16) or expert reviews with no users, so they support vocabulary and hypotheses rather than effect sizes. Read against the app, the clearest CDN problem is provisionality: manual work goes straight from selection to commit (X), with no "proposed ownership" state, and the selection itself is the only provisional layer and is cleared or silently pruned by most actions ([code] EW:226-240, 610, 745, 762).

**NASH2015** · [F], with [E] survey · Verified this session (venue inferred)
Nash, C. (2015). "The Cognitive Dimensions of Music Notations." *Proc. TENOR 2015* (venue inferred from a search listing; the PDF gives only the year). ([UWE full text](https://uwe-repository.worktribe.com/OutputFile/834139))
- *Studied:* 16 dimensions adapted for music (visibility; juxtaposability; hidden dependencies; hard mental operations; progressive evaluation; conciseness/diffuseness; provisionality; secondary notation; consistency; viscosity; role expressiveness; premature commitment; error proneness; closeness of mapping; abstraction management; virtuosity/learnability), each as a Likert statement whose means give a "dimensional profile". Reports the sequencer survey (n = 245): visibility, progressive evaluation and consistency supported flow; virtuosity, abstraction management, viscosity, premature commitment and role expressiveness also mattered. Analytic claims: piano-roll and part editors show more detail than arrange views but only a partial view of the work and are "not always optimised for rapid entry and auditioning"; loop/pattern tools reduce premature commitment; DAWs support provisionality through undo and overdub, but offline part editors are "not always optimised for rapid exploration". Nash notes some hard mental operations can support flow as challenge.
- *Implication for the editor:* Adopt the questionnaire as an evaluation instrument and compare profiles with Nash's sequencer and tracker baselines (see `11-usability-testing-protocol.md`). Add a provisional ownership state ("probably alto, tentative"; "unassigned") so the musician can hear a tentative assignment in context before committing. **Strength: Moderate** for the instrument; **Needs user testing** for the provisional state.
- *Challenges assumption:* C (undo alone is Nash's weak form of provisionality) and D (hidden dependencies and juxtaposability argue against voices in separate lanes: crossings, unisons, shared notes and doublings disappear).

**GREEN1996** · [F] · Prior knowledge, unverified
Green, T. R. G. & Petre, M. (1996). "Usability analysis of visual programming environments: a 'cognitive dimensions' framework." *JVLC* 7(2):131–174. ([DOI](https://doi.org/10.1006/jvlc.1996.0009)) The canonical CDN source.

**BLACKWELL2000** · [E], small · Verified this session
Blackwell, Green & Nunn (2000). "Cognitive Dimensions and Musical Notation Systems." ICMC 2000 Workshop on Notation and Music Information Retrieval, Berlin. ([PDF](https://www.cl.cam.ac.uk/~afb21/publications/icmc.pdf))
- *Studied:* A CD questionnaire with **N = 16** (8 programmers, 8 music academics). The music academics were more productive at reflecting on possible changes to their tools; the dimension descriptions were "mostly acceptably clear".
- *Implication for the editor:* Musicians can use CDN vocabulary in a debrief; it is a practical structured-interview tool, not only an analyst's lens. **Strength: Moderate.**

**BELLINGHAM2014** · [F] expert review, no users · Verified this session
Bellingham, Holland & Mulholland (2014). "A Cognitive Dimensions analysis of interaction design for algorithmic composition software." *PPIG 2014*. ([PDF](https://ppig.org/files/2014-PPIG-25th-Bellingham.pdf))
- *Studied:* Max, Pure Data, SuperCollider, ChucK, Tidal, Noatikl and Wolfram Tones. Premature commitment "works against composition" because most tools only link entities that already exist; hidden dependencies (variables, sends and returns, abstractions) raise search costs and error rates; there is "clear room" for structurally aware software with more provisionality. Recommendations [S]: linked repeated blocks so one edit propagates; separate shared vs instance attributes; a sketching layer with placeholders; provisional choices without heavy planning; secondary notation (colour, labels) for dependencies.
- *Implication for the editor:* Linked instances map onto pattern discovery: one confirmed voice assignment on a motif could propagate to its repeats as a proposal. This is structural automation that reduces viscosity more than another primitive would. **Strength: Our judgement.**
- *Challenges assumption:* A (some automation, namely propagation, beats more primitives).

**BLACKWELL2005** · [F] · Prior knowledge, unverified
Blackwell, A. & Collins, N. (2005). "The programming language as a musical instrument." *PPIG 2005* ([PPIG index](https://ppig.org/papers/)). Applies CDN to live-coding languages; argues live coding trades some dimensions, such as abstraction, for liveness.

---

## 3. Direct manipulation, instrumental interaction and dynamic queries: make the selection an object

Direct manipulation is a theory, not an experimental result: continuous representation of the objects of interest, physical actions instead of syntax, and rapid, incremental, reversible operations whose effects are immediately visible. Beaudouin-Lafon's instrumental interaction makes this analysable. Toolbars and palettes are "meta-instruments" that add indirection; a mode is "temporal activation", slower and less direct than acting in place; and **reification**, turning a concept such as a selection or a command into a first-class object, is the principle a reconstruction editor most needs. The one place in this cluster with hard numbers is the dynamic-queries work: in two lab studies of N = 18 each, sliders with live, tightly coupled output beat form fill-in or natural-language querying. The tasks were database lookups, not music, so transfer to "select notes by duration and pitch" is plausible but untested. Against the app: the split-by-length strip is a good dynamic query (live dimming as the divider moves), but it is a one-shot panel scoped to the current selection, its result is not saved, and the histogram uses one bar per exact tick length, which may not scale to performed durations from Melodyne or Basic Pitch ([code] LengthSplitStrip.tsx:17-75; lengthSplit.ts:8-43; inferred, untested).

**WILLIAMSON1992** · [E] · Verified this session (primary PDF)
Williamson & Shneiderman (1992). "The Dynamic HomeFinder" [full title not recorded in notes]. *Proc. SIGIR '92.* ([PDF](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf))
- *Studied:* **18 undergraduates (9 F / 9 M), within-subjects**; dynamic queries (DQ) vs Symantec Q&A natural language (QA) vs paper listings; 944 homes; 5 task types (simple fact, location fact, complex search, find trend, find exception).
- *Results:* DQ significantly faster (p < .005) "for all but one task"; Task 2 not significant (F(2,51) = 0.66). On Task 5, DQ averaged **58.8 s (SD 16.3) vs QA 189.9 s (SD 67.2)**. QUIS satisfaction: **DQ 110, QA 68, paper 84** (p < .005). Over half the subjects could not answer the trend task with QA within 4 minutes; all but one found it with DQ. Caveat: the scanned table is partly garbled, and text and table disagree on whether F = 29.4 belongs to Task 4 or Task 5.
- *Implication for the editor:* Live range sliders (duration, pitch, velocity, onset) that highlight matching notes as they move, and whose result can be turned directly into a selection or assignment. The trend and exception tasks, where DQ helped most, look most like spotting misassigned notes. **Strength: Moderate** (two controlled N = 18 studies, different domain).
- *Challenges assumption:* B (supports live filter controls over one-shot toolbar commands).

**AHLBERG1992** · [E] · Partial (record only)
Ahlberg, Williamson & Shneiderman (1992). "Dynamic queries for information exploration: an implementation and evaluation." *Proc. CHI '92.* ([DOI, not fetched](https://doi.org/10.1145/142750.143054); [record](https://lccd.umiacs.umd.edu/node/17103))
- *Studied:* Periodic-table task with **18 undergraduate chemistry students**; DQ (sliders + graphical output) vs form fill-in with graphical output vs form fill-in with textual output. Participants were "statistically significantly faster" with DQ. Times and errors not available from the record.

**AHLBERG1994** · [F] · Partial (abstract only)
Ahlberg & Shneiderman (1994). [Visual information seeking / FilmFinder paper; exact title not recorded in notes.] *Proc. CHI '94.* ([UMD PDF](https://www.cs.umd.edu/~ben/papers/Ahlberg1994Visual.pdf))
- *Studied:* Defines visual information seeking as "rapid filtering, progressive refinement of search parameters, continuous reformulation of goals, and visual scanning". Three principles: dynamic query filters, starfield displays, and **tight coupling** ("using search output to foster search input"). No empirical figures in the abstract.
- *Implication for the editor:* A duration × pitch scatter or a binned duration histogram with brushing is the natural "starfield" for note selection. **Strength: Our judgement.**

**BEAUDOUIN2000** · [F] · Verified this session
Beaudouin-Lafon, M. (2000). "Instrumental Interaction: An Interaction Model for Designing Post-WIMP User Interfaces." *Proc. CHI 2000.* ([DOI, from a search listing](https://doi.org/10.1145/332040.332473); [PDF](https://www.lri.fr/~mbl/papers/CHI2000/paper.pdf))
- *Studied:* Theory. Instruments mediate between user and domain objects. Degree of indirection (spatial and temporal offset), degree of integration (instrument DOF ÷ device DOF), degree of compatibility (dragging high, typing numbers very low). Reification turns concepts into objects; menus, palettes and toolboxes are meta-instruments. Claims: temporal activation is what is called a mode and is slower; toolbars and palettes "slow down interaction"; contextual menus beat toolbars on spatial offset; property inspectors reduce temporal indirection compared with dialogs; WIMP shortcuts are "hidden and inconsistent", hindering the move to expert use.
- *Implication for the editor:* Reify selections and selection recipes (for example "top notes ∩ duration < 1/16 ∩ bars 12–20") as named, re-editable objects. Prefer actions on or beside the notes (handles, lane drop targets, spring-loaded keys) to latched toolbar tools. **Strength: Our judgement** (framework).
- *Challenges assumption:* B; supports A only in the qualified sense that reified, reusable instruments beat one-shot commands.

**BEAUDOUIN-MACKAY2000** · [F] · Prior knowledge, unverified
Beaudouin-Lafon & Mackay (2000). "Reification, polymorphism and reuse: three principles for designing visual interfaces." *AVI 2000.* ([DOI](https://doi.org/10.1145/345513.345267)) Reification (commands as objects), polymorphism (one instrument, many object types), reuse (input reuse such as repeat; output reuse such as a saved selection).
- *Implication for the editor:* A saved selection and "repeat last verb on a new selection" are exactly input and output reuse. The app's selection is local component state, not undoable, not saved, cleared by verbs, and not restored by undo ([code] EW:205-206, 610; [doc] part-extraction.md:149). **Strength: Our judgement.**
- *Challenges assumption:* C (challenge 2, selection treated as throwaway).

**SHNEIDERMAN1983** · [F] · Prior knowledge, unverified
Shneiderman, B. (1983). "Direct manipulation: a step beyond programming languages." *IEEE Computer* 16(8):57–69. ([DOI](https://doi.org/10.1109/MC.1983.1654471))

**HUTCHINS1985** · [F] · Prior knowledge, unverified
Hutchins, E. L., Hollan, J. D. & Norman, D. A. (1985). "Direct manipulation interfaces." *Human–Computer Interaction* 1(4):311–338. ([DOI](https://doi.org/10.1207/s15327051hci0104_2)) Gulfs of execution and evaluation; semantic and articulatory distance; notes direct manipulation can be weaker for repetitive or abstract operations, which is the case for rule-based note selection and argues for reified selectors alongside dragging.

**VICTOR2012** · [S] · Prior knowledge, unverified (venue)
Victor, B. (2012). "Inventing on Principle" (talk, CUSEC 2012). Creators need an "immediate connection" to what they create. A manifesto, not evidence.

---

## 4. Expert performance and hotkeys: how shortcuts are taught matters more than whether they exist

Users do not migrate from pointing to hotkeys by themselves. In Grossman et al.'s controlled study, half the control group never used hotkeys at all; when the interface made the keyboard path visible or cheaper, adoption rose sharply, and ExposeHK, which shows every key on the toolbar while a modifier is held, reached 94–99% hotkey use. The surrounding theory (Cockburn et al.'s novice-to-expert survey, Scarr et al.'s "performance dip") explains why: the first attempts with a faster method are slower, so people do not switch unless rehearsal is built in. Marking menus make the novice action a rehearsal of the expert one. All of this is about command selection in general software, not music, and no shortcut-adoption study specific to music software was found; Nash's tracker evidence is the closest and it is observational. The app already shows key hints on some buttons and generates a cheatsheet and Ctrl+K palette from one registry ([code] ReconstructionEditorControls.tsx:117-144; commandCatalog.ts:53-146), which is good scaffolding, but pitch navigation and pattern review have no keyboard route at all ([code] EW:1392-1441; KC:304-388).

**GROSSMAN2007** · [E] · Verified this session
Grossman, Dragicevic & Balakrishnan (2007). "Strategies for Accelerating On-line Learning of Hotkeys." *Proc. CHI 2007*, pp. 1591–1600. ([DOI, from OpenAlex listing](https://doi.org/10.1145/1240624.1240865); [PDF](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf))
- *Studied:* **N = 42, between-subjects** (control, audio feedback, disabled menu item); 14 commands with Zipfian frequency; 12 blocks of 60 trials. A pilot (N = 5) found visual feedback worst (50%), and a delay condition reached 59.1% vs 57.1% for control.
- *Results:* Hotkey use **28.9% control vs 66.6% audio feedback vs 72.8% disabled menu item** (F(2,82) = 47.0, p < .0001). Completion time 2.93 s vs 2.62 s vs 2.55 s. **7 of 14 control participants used hotkeys 0% of the time.**
- *Implication for the editor:* A toolbar with key hints in tooltips is the condition in which users plateau. Do not rely on discovery through `?` and Ctrl+K alone. **Strength: Strong evidence** for command selection generally; **Needs user testing** in this editor.
- *Challenges assumption:* B (challenge 7).

**MALACRIA2013** · [E] · Verified this session
Malacria, Bailly, Harrison, Cockburn & Gutwin (2013). "Promoting Hotkey Use through Rehearsal with ExposeHK." *Proc. CHI 2013.* ([DOI](https://doi.org/10.1145/2470654.2470735); [PDF](https://core.ac.uk/download/162998396.pdf))
- *Studied:* Toolbar study (**N = 36, within-subjects**): hotkey use **94% ExposeHK vs 50% audio feedback vs 35% tooltips**; more than 81% of first-block selections already used hotkeys; hotkey selections took **2.74 s vs 4.16 s** for pointing, with no error penalty. Menu study: 99% ExposeHK vs 64% audio. Ribbon study (N = 18): ExposeHK about 30% faster than pointing by the final block. The paper also cites Card et al.'s observation of no automaticity after 1,100 repetitions of a text-editing task (CARD-CITED; primary not identified).
- *Implication for the editor:* Hold a modifier to overlay every visible control with its key; keep the command palette showing bindings next to commands. This is cheap and the best-evidenced lever in this review for moving users to the keyboard. **Strength: Strong evidence** (for adoption in general software).
- *Challenges assumption:* B.

**COCKBURN2014** · [F] survey · Partial (abstract page)
Cockburn, Gutwin, Scarr & Malacria (2014/2015). "Supporting Novice to Expert Transitions in User Interfaces." *ACM Computing Surveys* 47(2). ([DOI](https://doi.org/10.1145/2659796))
- *Studied:* Four domains of improvement: intramodal (practice within one method), intermodal (switching to a higher-ceiling method, e.g. menus to hotkeys), vocabulary extension, task mapping. Expert features often go unused.
- *Implication for the editor:* Every new primitive adds a vocabulary-extension cost. A small, composable, keyboard-addressable set (select by property, set operators, one assign verb, one audition key) may beat a large toolbar of special-purpose refinements. **Strength: Our judgement** from a framework.
- *Challenges assumption:* A (more primitives is not free).

**SCARR2011** · [F] · Prior knowledge, unverified (content)
Scarr, Cockburn, Gutwin & Quinn (2011). "Dips and ceilings: understanding and supporting transitions to expertise in user interfaces." *CHI 2011.* ([DOI](https://doi.org/10.1145/1978942.1979348)) Credited by ExposeHK's authors with the "performance dip": switching to a faster modality first makes users slower.

**SCARR2012** · [E] · Prior knowledge, unverified (DOI missing)
Scarr, Cockburn, Gutwin & Bunt (2012). "Improving command selection with CommandMaps." *CHI 2012.* A spatially stable, flat command layout revealed by a modifier outperformed ribbons for experienced users; figures not verified.

**LANE2005** · [E] · Prior knowledge, unverified (figures)
Lane, Napier, Peres & Sándor (2005). "Hidden costs of graphical user interfaces: failure to make the transition from menus and icon toolbars to keyboard shortcuts." *IJHCI* 18(2):133–144. ([dblp](https://dblp.uni-trier.de/rec/journals/ijhci/LaneNPS05.html)) Experienced Office users largely kept using menus and toolbars; percentages not retrieved.

**KURTENBACH1993 / KURTENBACH1994** · [E] · Prior knowledge, unverified
Kurtenbach & Buxton (1993), "The limits of expert performance using hierarchic marking menus", *INTERCHI '93* ([DOI](https://doi.org/10.1145/169059.169426)); (1994), "User learning and performance with marking menus", *CHI '94* ([DOI](https://doi.org/10.1145/191666.191759)). Novices press and wait for the menu; experts make the same stroke without waiting, so novice practice rehearses the expert action. Accuracy depends on breadth × depth; error rates not re-verified.
- *Implication for the editor:* The rehearsal principle, not pie menus as such (rejected for v1 on cost in `03-interaction-pattern-catalogue.md`). **Strength: Moderate.**

**ERICSSON1993 / FITTS1967** · [F] · Prior knowledge, unverified
Ericsson, Krampe & Tesch-Römer (1993), "The role of deliberate practice in the acquisition of expert performance", *Psychological Review* 100(3):363–406 ([DOI](https://doi.org/10.1037/0033-295X.100.3.363)). Fitts & Posner (1967), *Human Performance*, Brooks/Cole: cognitive, associative and autonomous stages. Background only.

---

## 5. Modes, quasimodes and cognitive load: hold, don't latch

This is one of the few areas with clean experimental evidence that transfers well. Sellen, Kurtenbach and Buxton showed in two experiments that a mode the user actively holds (a sustained foot pedal) produces fewer mode errors and faster work than a latched mode (keyboard toggle or latching pedal), and that visual mode indicators help much less. Their conclusion is that the kinesthetic feedback of holding the mode is what prevents errors. Raskin named this a quasimode. The task was text editing in vi, not music. In the app, Rapid extraction (R) is a latched mode in which a click commits instead of selecting; it is mitigated by a destination-coloured frame and auto-exit, but it is still the latched condition ([code] EW:753-787, 1127-1135). The destination is itself a sticky global argument that changes what X, R, M, S and Accept do. The roadmap plans "explicit edit modes" for the reconstruction rail in W2 ([doc] reconstruction-workspace.md:57-58), and the repo's own UX history already flags "Why isn't my click doing what I expect?" for the separation editor's paint and repair modes ([doc] UX_IMPROVEMENTS.md:161-169). Keys also change meaning between the two workspaces (`1`–`9` assign in one and choose a destination in the other; arrows nudge notes in repair mode in one and select in the other) ([code] KC:499-613, 175-279), which invites cross-workspace slips.

**SELLEN1992** · [E] · Verified this session
Sellen, Kurtenbach & Buxton (1992). "The prevention of mode errors through sensory feedback." *Human–Computer Interaction* 7(2):141–164. ([Buxton's page](https://billbuxton.com/ModeErrors.html); DOI not in notes)
- *Studied:* **Experiment 1: N = 24** (12 expert vi users, 12 novices), 2 × 2 within-subjects: switching by keyboard (i/Esc) or by holding a foot pedal, × visual feedback (pink screen in insert mode) or none; text insertion with a concurrent distractor. **Experiment 2: N = 15** expert vi users: keyboard vs sustained pedal vs latching pedal.
- *Results:* Exp. 1: the pedal reduced mode errors (liberal criterion F(1,11) = 20.74, p < .001, ω² = 15.6%); visual feedback also reduced errors but less (ω² = 4.8%); the pedal was faster (F(1,11) = 25.85, p < .001) and resumption after the distractor was faster. Exp. 2: the sustained pedal had the fewest mode errors (conservative criterion F(2,28) = 17.50, p < .0001); keyboard and latching pedal did not differ significantly; sustained was fastest (p < .013 vs latching); **11 of 15 preferred it**.
- *Implication for the editor:* Replace Rapid mode and any W2 tool modes with held keys where possible: hold a key to paint into the destination or into voice n, release to return to select. Where a latched mode is unavoidable, make it visually loud (as Melodyne's Note Assignment Mode changes the background), but do not expect the indicator alone to prevent errors. Decide this before W2 ships, because gesture vocabulary hardens into habit. **Strength: Strong evidence** for the held-vs-latched effect; **Moderate** for transfer to piano-roll editing.
- *Challenges assumption:* B and the planned W2 explicit edit modes (challenge 4).

**RASKIN2000** · [F] · Prior knowledge, unverified
Raskin, J. (2000). *The Humane Interface.* Addison-Wesley. Coins "quasimode" (a mode that exists only while a control is held); argues habituation defeats mode indicators.

**NORMAN1981** · [F] · Prior knowledge, unverified
Norman, D. A. (1981). "Categorization of action slips." *Psychological Review* 88(1):1–15. ([DOI](https://doi.org/10.1037/0033-295X.88.1.1)) Classifies mode errors as slips arising from misidentified situations.

Related framework: BEAUDOUIN2000 calls a mode "temporal activation" (section 3); NASH2014-CH heuristic 4 asks for focused, modeless input (section 1). No study of mode errors in music editors was found.

---

## 6. Interruption: keep the edit–audition unit whole

Interruption research consistently finds that interruptions raise stress, frustration and effort even when task time does not suffer, and that interruptions at coarse task boundaries cost less than ones in the middle of a unit. Mark et al. found interrupted participants actually finished faster, at a clear subjective cost, which is a warning that task-time metrics alone will hide flow costs. The consequence for this editor is that confirmations, waits and pop-ups should never land inside an edit–audition unit (a median of about 13 s for experts in NASH2012), and that long analyses should run in the background and report at a boundary. A second, subtler point comes from Altmann & Trafton: resumption depends on cues left in the environment, so the last selection and last auditioned region are resumption cues. The app clears the selection after every verb ([code] EW:610, 745, 762), which removes exactly those cues. No study measures interruption effects on musical flow specifically.

**MARK2008** · [E] · Verified this session
Mark, Gudith & Klocke (2008). "The Cost of Interrupted Work: More Speed and Stress." *Proc. CHI 2008*, pp. 107–110. ([PDF](https://interruptions.net/literature/Mark-CHI08.pdf); DOI not in notes)
- *Studied:* **N = 48**; within-subjects interruption context (none, same-context, different-context) × between-subjects medium (phone or IM); simulated email task.
- *Results:* Interrupted participants finished faster: **20.31 and 20.60 min vs 22.77 min** baseline (F(2,77.98) = 3.36, p < .05), with no change in error rate. On 1–20 scales, stress rose from **6.92 to 9.46 / 9.13** (F(2,92) = 12.15, p < .001); frustration 4.73 → 6.63 / 6.48 (p < .007); effort 9.50 → 11.04 / 11.52 (p < .001); mental workload 10.02 → 10.83 / 11.50 (p < .03).
- *Implication for the editor:* Evaluate with NASA-TLX-style stress and frustration and a flow scale, not only completion time. **Strength: Strong evidence** (for the measurement point).

**ADAMCZYK2004** · [E] · Verified this session (DOI from prior knowledge)
Adamczyk & Bailey (2004). "If Not Now, When? The Effects of Interruption at Different Moments Within Task Execution." *Proc. CHI 2004*, pp. 271–278. ([DOI](https://doi.org/10.1145/985692.985715); [PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf))
- *Studied:* **N = 16, within-subjects**; 3 task types × 4 interruption timings (presumed best, presumed worst, random, none).
- *Results:* Interrupting at presumed-best moments (between well-agreed task units) reduced annoyance by **56%** (F(3,12) = 10.53, p = .001), frustration by 49% and time pressure by 55% compared with presumed-worst; perceived respect was 43% higher. Resumption lag showed no significant effect.
- *Implication for the editor:* Background re-analysis (separation re-run, pattern search) should report at a unit boundary: when playback stops, after a commit, or when the user opens a badge. **Strength: Moderate.**

**MCFARLANE2002** · [E]/[F] · Prior knowledge, unverified
McFarlane, D. C. (2002). "Comparison of four primary methods for coordinating the interruption of people in human-computer interaction." *HCI* 17(1):63–139. ([DOI](https://doi.org/10.1207/S15327051HCI1701_2)) Compares immediate, negotiated, mediated and scheduled interruption; negotiated (the user chooses when to attend) was generally best except where promptness was critical.
- *Implication for the editor:* Anomaly findings as a passive count badge or overview markers, opened by the user, never as pop-ups during editing or playback. **Strength: Moderate** (unverified details).
- *Challenges assumption:* the planned suspicious-notes queue as a primary workflow (challenge 3).

**BAILEY2006** · [E] · Prior knowledge, unverified
Bailey, B. P. & Konstan, J. A. (2006). "On the need for attention-aware systems..." *Computers in Human Behavior* 22(4):685–708. ([DOI](https://doi.org/10.1016/j.chb.2005.12.009)) Mid-task interruptions increased task time and errors and raised annoyance and anxiety.

**ALTMANN2002** · [F] · Prior knowledge, unverified
Altmann, E. M. & Trafton, J. G. (2002). "Memory for goals: an activation-based model." *Cognitive Science* 26(1):39–83. ([DOI](https://doi.org/10.1207/s15516709cog2601_2)) Suspended goals decay; resumption depends on rehearsal and on cues present at the moment of interruption.
- *Implication for the editor:* Keep visible resumption cues: last selection (restorable), last auditioned region, a "where was I" marker. **Strength: Our judgement.**
- *Challenges assumption:* C (selection discarded after every verb).

**MARK2005** · [E] · Not retrieved
Mark, Gonzalez & Harris (2005), field work on work fragmentation, *CHI 2005*. Not fetched.

---

## 7. Latency and responsiveness: three separate budgets

The latency literature splits into three regimes that should not be confused. **Gesture-to-sound** in a performative loop: Wessel & Wright put the acceptable upper bound at 10 ms with jitter of 1 ms or less; the jitter bound has psychoacoustic support, the 10 ms bound itself cites no study, and Nash's heuristic for real-time audio is under about 25 ms. **Visual feedback while dragging**: in direct-touch studies people can perceive differences of a few milliseconds when dragging (about 1 vs 6 ms for finger dragging) but not when tapping (1 vs about 63 ms). **Conversational and analysis response**: the 0.1 / 1 / 10 s thresholds of Miller, Card et al. and Nielsen are rules of thumb (Annett et al. note Miller's 100 ms "was a hypothesis, not a measurement"), while Liu & Heer's experiment shows that an added 500 ms delay in exploratory visual analysis reduced interaction rate, coverage and insight, with order effects that persisted after latency was removed. For this editor that means audition start, drag rendering and local re-solve each need their own budget. The repo's own performance figures (headless Chromium, no GPU, one Windows machine) are: box select 17–33 ms; one rapid extraction 18–80 ms; undo 18–80 ms; **start playback 109–134 ms at 1,292 notes and 880–913 ms at 20,000 notes**, with the interface pausing about 0.2 s while it plays at 20,000 notes ([doc] part-extraction.md:216-234). Playback start is therefore the budget furthest from the literature's targets, and it is the one that sits inside the edit–audition loop. No study of perceived latency for click-to-hear auditioning in a non-performative editor was found.

**WESSEL2001 / WESSEL2002** · [F] with partial psychoacoustic support · NIME version verified this session; CMJ version prior knowledge
Wessel, D. & Wright, M. "Problems and Prospects for Intimate Musical Control of Computers." NIME-01 (CHI 2001 workshop) ([arXiv copy](https://arxiv.org/pdf/2010.01570)); revised in *Computer Music Journal* 26(3):11–22, 2002 ([DOI, unverified](https://doi.org/10.1162/014892602320582945)).
- *Studied:* Position paper. "We place the acceptable upper bound on the computer's audible reaction to gesture at 10 milliseconds." Variation "should not exceed 1 ms", backed by percussionists' sub-millisecond control of flams and temporal auditory acuity studies (RONKEN1970; HENNING1981, both known only through this paper).
- *Implication for the editor:* Audition onset after a keypress should target tens of milliseconds (Nash's ≤ 25 ms is a reasonable target), well under 100 ms at worst. Auditioning is more forgiving than performance, but the current 109–134 ms start at small file sizes, and nearly 1 s at 20,000 notes, is outside every target cited here. **Strength: Our judgement** (thresholds are positions, not measurements for editing).
- *Challenges assumption:* C (a slow audition start makes "preview" expensive regardless of undo).

**JOTA2013** · [E] · Partial (via Annett et al. summary and Crossref)
Jota, Ng, Dietz & Wigdor (2013). "How fast is fast enough? A study of the effects of latency in direct-touch pointing tasks." *CHI '13*, pp. 2291–2300. ([DOI](https://doi.org/10.1145/2470654.2481317))
- *Studied (as summarised by ANNETT2014):* Participants tapping could not distinguish 1 ms from about 63 ms; in the land-on phase of dragging, 1 ms from about 64 ms. Pointing performance degraded as latency rose. Primary paper not read.

**ANNETT2014** · [E] · Verified this session (venue inferred)
Annett, Ng, Dietz, Bischof & Gupta (2014). "How Low Should We Go? Understanding the Perception of Latency While Inking." Graphics Interface 2014 (venue inferred from the file name). ([PDF](https://sites.ualberta.ca/~wfb/publications/C-2014-GI-Latency.pdf))
- *Studied:* Inking latency thresholds: median about **53 ms**, rising to **97 ms** with the hand hidden. Summarises prior work: finger dragging distinguished at 1 vs 6 ms (NG2012); stylus dragging at 1 vs 2 ms (NG2014).
- *Implication for the editor:* Note drags and marquee rendering should be one frame (about 16 ms) or better. The repo's box-select figure (17–33 ms) is close; it was measured headless, so real-window behaviour is unknown. **Strength: Moderate** (touch/pen, not mouse).

**LIU2014** · [E] · Partial (abstract level; N not confirmed)
Liu, Z. & Heer, J. (2014). "The effects of interactive latency on exploratory visual analysis." *IEEE TVCG* 20(12):2122–2131. ([DOI](https://doi.org/10.1109/TVCG.2014.2346452); [project page](https://idl.uw.edu/papers/latency))
- *Studied:* An added **500 ms** delay reduced interaction rate and dataset coverage, and lowered the rate of observations, generalisations and hypotheses in think-aloud data. **Order effects:** users first exposed to high latency did worse even later under low latency.
- *Implication for the editor:* The analysis budget (local re-solve after an edit, live filter updates, pattern re-search) should stay well under 500 ms, ideally near 100 ms for a local window, with whole-piece analysis running as a background anytime process that marks stale regions. First impressions matter: a slow first session may depress later exploration. **Strength: Moderate** (abstract-level, different domain).
- *Challenges assumption:* C.

**MILLER1968 / CARD1991 / NIELSEN1993** · [F] · Prior knowledge, unverified
Miller, R. B. (1968), "Response time in man-computer conversational transactions", *AFIPS FJCC*, pp. 267–277 ([DOI](https://doi.org/10.1145/1476589.1476628)). Card, Robertson & Mackinlay (1991), "The information visualizer, an information workspace", *CHI '91*, pp. 181–186 ([DOI](https://doi.org/10.1145/108844.108874)). Nielsen, J. (1993), *Usability Engineering*, Academic Press. The 0.1 s (instantaneous), 1 s (flow of thought), 10 s (attention) thresholds; rules of thumb.

**FISHER2012** · [E] · Prior knowledge, unverified
Fisher, Popov, Drucker & schraefel (2012). "Trust me, I'm partially right: Incremental visualization lets analysts explore large datasets faster." *CHI 2012*, pp. 1673–1682. ([DOI](https://doi.org/10.1145/2207676.2208294)) Analysts were comfortable acting on incrementally refined approximate results shown with confidence bounds; small qualitative study.

**STOLPER2014 / ZILBERSTEIN1996** · [F] · Prior knowledge, unverified
Stolper, Perer & Gotz (2014), "Progressive visual analytics", *IEEE TVCG* 20(12):1653–1662 ([DOI](https://doi.org/10.1109/TVCG.2014.2346574)): show partial results early, let users steer ongoing computation. Zilberstein (1996), "Using anytime algorithms in intelligent systems", *AI Magazine* 17(3):73–83 ([DOI](https://doi.org/10.1609/aimag.v17i3.1232)): interruptible, improving results.
- *Implication for the editor:* Whole-piece separation or pattern search as anytime processes with "stale / up to date" region marking, never blocking editing. **Strength: Our judgement.**

---

## 8. Progressive evaluation, variants and history: preview plus undo is not enough

Every study of exploratory work in this cluster finds that creators want to keep and compare alternatives side by side, and that linear undo plus preview does not support this; when the tool lacks variants, people improvise them with copies. Kery et al.'s survey of data scientists is the clearest quantitative picture (79% comment out code at least "often", 72% duplicate files). The tools built in response (Parallel Pies, Juxtapose, Variolite) have small or qualitative evaluations, and no controlled study shows that variants improve outcome quality, nor was any music-editing study of variants or branching history found. Two practitioner reports point the same way in audio: a Melodyne user duplicates the track, repairs, then commits (see `03-interaction-pattern-catalogue.md`), and an Adobe community feature request (title only) asks for easier comparison of Lightroom snapshots. The app's undo model is a snapshot stack of depth 500 with no entry labels, shared with the separation editor, on which track rename and recolour also consume steps ([code] editorHistory.ts:16-70; editorCommand.ts:23-73; [doc] part-extraction.md:164). It cannot say what Undo will undo, cannot undo regionally, and offers no named checkpoints or variants.

**TERRY2004** · [F] + [E] qualitative (N = 3) · Verified this session
Terry, Mynatt, Nakakoji & Yamamoto (2004). "Variation in element and action: supporting simultaneous development of alternative solutions." *Proc. CHI 2004*, pp. 711–718. ([DOI](https://doi.org/10.1145/985692.985782); [PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf)) **Venue correction:** CHI 2004, not CHI 2008.
- *Studied:* Parallel Pies (multiple variations in one workspace as rotatable wedges; commands affect only the most visible), Side Views (auto-generated previews over command parameters) and Parallel Paths. Think-aloud with **3 expert image-manipulation users**, about 1 hour each, no task, no control; favourable responses. **Unlabelled variations confused users, so letter tags were added.** No quantitative results.
- *Implication for the editor:* Named variants of a voice assignment per region ("SATB reading" vs "melody + accompaniment"), with one A/B key that keeps playback position, and clear labels. Side Views map onto separation parameters: small previews for several values of, say, a crossing penalty before committing. **Strength: Needs user testing.**
- *Challenges assumption:* C (challenge 5).

**KERY2017** · [E] · Verified this session
Kery, Horvath & Myers (2017). "Variolite: Supporting Exploratory Programming by Data Scientists." *Proc. CHI 2017*, pp. 1265–1276. ([DOI](https://doi.org/10.1145/3025453.3025626))
- *Studied:* Interviews (**N = 10**) and survey (**N = 60 analysed**). Commenting out code: **79%** at least "often"; keeping commented code for reuse: 70%; duplicating files: **72%** at least occasionally, averaging 3–4 versions per file; **48%** do not use version control for exploratory analysis because it is too heavyweight; only 3 of 10 interviewees used version control for exploration although 9 of 10 used it elsewhere. Variolite pilot (N = 10): 9 of 10 created and switched between variants successfully.
- *Implication for the editor:* Expect musicians to "save as copy" before risky re-separations if no lightweight checkpoint exists; make checkpoints cheaper than copying. **Strength: Moderate** (strong survey data, different domain).
- *Challenges assumption:* C.

**HARTMANN2008** · [E] · Partial (abstract)
Hartmann, Yu, Allison, Yang & Klemmer (2008). "Design As Exploration: Creating Interface Alternatives through Parallel Authoring and Runtime Tuning" (Juxtapose). *UIST 2008.* ([Stanford page](https://hci.stanford.edu/publications/paper.php?id=16)) Summative study **N = 18**: parallel editing was accessible to interaction designers, who could "survey more options, faster". No effect sizes in the abstract.

**NANCEL2014** · [F] · Not retrieved (record only)
Nancel, M. & Cockburn, A. (2014). "Causality: a conceptual model of interaction history." *CHI 2014*, pp. 1777–1786. ([DOI](https://doi.org/10.1145/2556288.2556990)) A history model built on causal relations between actions; abstract not retrieved.
- *Implication for the editor:* The theory to read before designing regional undo ("undo my voice changes in bars 9–16 without losing bars 30–40"). **Strength: Our judgement.**

**KERY-MYERS2017** · [F]/[E] · Not retrieved
Kery & Myers (2017). "Exploring exploratory programming." *IEEE VL/HCC 2017.* ([DOI](https://doi.org/10.1109/VLHCC.2017.8103446)) Content not read.

**KURLANDER1988** · [F] · Prior knowledge, unverified
Kurlander, D. & Feiner, S. (1988/1992), editable graphical histories: comic-strip histories that can be browsed, edited and replayed as macros; precursor of selective and branching undo.

---

## 9. Creativity support tools and their evaluation: use CSI beside time and workload

The creativity support tool (CST) literature contributes principles and one validated instrument, not effect sizes. The principles (low threshold, high ceiling, wide walls; support exploration; rich history-keeping; choose black boxes carefully) are consistent with everything above. The instrument is Cherry & Latulipe's Creativity Support Index (CSI), with six factors weighted by paired comparisons. Reviews find CST evaluation fragmented, mostly short lab studies with ad hoc measures. All entries here are from prior knowledge and none was re-verified this session. For Dave the use is evaluative: voice separation is partly a correction task (there is a target) and partly an interpretive one (choosing an arrangement), so a pure task-time metric will miss half of what matters, and a pure creativity score will miss the other half.

**CHERRY2014** · [E] psychometric · Prior knowledge, unverified
Cherry, E. & Latulipe, C. (2014). "Quantifying the creativity support of digital tools through the Creativity Support Index." *ACM TOCHI* 21(4), Article 21. ([DOI](https://doi.org/10.1145/2617588))
- *Studied:* Six factors: Exploration, Expressiveness, Immersion, Enjoyment, Results Worth Effort, Collaboration; paired-factor comparisons weight them by task importance. Validated over several studies; N not re-verified.
- *Implication for the editor:* Use CSI's Exploration and Results Worth Effort alongside task time (Tony-style minutes of work per minute of music), NASA-TLX and Nash's flow scale when comparing assisted features against manual editing. **Strength: Moderate** (validated instrument; unverified details).

**CARROLL2009** · [E] · Prior knowledge, unverified
Carroll, Latulipe, Fung & Terry (2009). "Creativity factor evaluation: Towards a standardized survey metric for creativity support." *C&C 2009*, pp. 127–136. ([DOI](https://doi.org/10.1145/1640233.1640255)) Precursor to the CSI.

**SHNEIDERMAN2007** · [F] · Prior knowledge, unverified
Shneiderman, B. (2007). "Creativity support tools: Accelerating discovery and innovation." *CACM* 50(12):20–32. ([DOI](https://doi.org/10.1145/1323688.1323689)) Exploratory search, collaboration, **rich history-keeping**, low thresholds / high ceilings / wide walls.
- *Implication for the editor:* Algorithmic runs as named, revertible history steps ("Voice separation v2, bars 12–40"). **Strength: Our judgement.**

**RESNICK2005** · [F] · Prior knowledge, unverified
Resnick, Myers, Nakakoji, Shneiderman, Pausch, Selker & Eisenberg (2005). "Design principles for tools to support creative thinking." NSF Workshop report. ([DOI, unverified](https://doi.org/10.1184/R1/6621917.v1)) Includes **"choose black boxes carefully"**.
- *Implication for the editor:* Separation and anomaly detection as grey boxes with a few musically meaningful parameters (max voices, crossing penalty, pitch-proximity weight), neither hidden nor raw model internals. **Strength: Our judgement.**

**FRICH2019 / REMY2020 / HEWETT2005** · [F] reviews · Prior knowledge, unverified
Frich et al. (2019), "Mapping the landscape of creativity support tools in HCI", *CHI 2019*, Paper 389 ([DOI](https://doi.org/10.1145/3290605.3300619)): 143 CST papers (count from prior knowledge), no shared definition. Remy et al. (2020), "Evaluating creativity support tools in HCI research", **DIS 2020, not CHI 2020** ([DOI](https://doi.org/10.1145/3357236.3395474)): mostly short lab studies with ad hoc measures. Hewett et al. (2005), NSF workshop report on CST evaluation methods ([URL, unverified](https://www.cs.umd.edu/hcil/CST/report.html)). No CST study of transcription or reconstruction editors was found.

---

## 10. Mixed-initiative, over-reliance, explanations and steering: modify and steer, don't approve

This is the largest and most consequential cluster for Dave's plans. The frameworks (Horvitz 1999; Amershi et al. 2019; Lee & See 2004; Parasuraman's work) agree that automation should be scoped to its uncertainty, cheap to invoke, dismiss and correct, and trusted in a calibrated rather than maximal way. The controlled experiments complicate each naive version of that advice. Showing confidence calibrates trust but does not reliably improve accuracy (Zhang et al. 2020). Explanations raise acceptance of AI advice whether it is right or wrong (Bansal et al. 2021, about 1,626 participants), unless they are actionable (Kulesza et al. 2015) or lower the cost of checking (Vasconcelos et al. 2023). Pre-populated suggestions make domain experts accept improper suggestions and take less initiative to add what is missing (Levy et al. 2021, N = 18 clinicians). People adopt imperfect algorithms far more readily when they can modify the output, even slightly (Dietvorst et al. 2018, unverified details). In music specifically, Cococo's steering tools raised controllability from 3.5 to 5.9 on a 7-point scale with no measurable rise in effort, and participants preferred generating one voice or one measure at a time (Louie et al. 2020, N = 21 novices). Analogues from code analysis and clinical alerts show that false positives and repeated alerts drive disuse. The important limits: almost none of this is music editing, all the decision-aid studies use tasks with a single right answer, and Cococo's participants were novices generating new music, not experts correcting analysis. Against the app: E2 enables Find similar from 3 notes with only a warning, shows percentage scores, has no chance calibration, accepts matches one at a time with no keyboard, and forgets rejections on re-search ([code] ReconstructionEditorControls.tsx:109-116; PatternPanel.tsx:54-170; EW:707-728, 1541-1547). Dave's own V3 research recommended the opposite on each point (section 11).

### Frameworks

**HORVITZ1999** · [F] · Prior knowledge, unverified
Horvitz, E. (1999). "Principles of mixed-initiative user interfaces." *CHI '99*, pp. 159–166. ([DOI](https://doi.org/10.1145/302979.303030)) Twelve factors, including: consider uncertainty about goals; weigh acting vs asking vs doing nothing; efficient direct invocation and termination; minimise the cost of poor guesses; **scope precision of service to match uncertainty**; collaborate to refine results; remember recent interactions. Framework plus demo; no controlled study.
- *Implication for the editor:* Assign confidently where the separator is confident; where it is ambiguous (crossings, unisons, voices entering or leaving) offer 2–3 auditionable alternatives or leave notes unassigned. **Strength: Our judgement.**

**AMERSHI2019** · [F] + [E] validation · Partial (N verified via MSR page; guideline wording from prior knowledge)
Amershi et al. (2019). "Guidelines for Human-AI Interaction." *CHI 2019*, Paper 3. ([DOI](https://doi.org/10.1145/3290605.3300233)) 18 guidelines validated in several rounds, including a heuristic evaluation in which **49 design practitioners assessed 20 AI-infused products**. Relevant: G2 make clear how well it can do it; G8 efficient dismissal; G9 efficient correction; G10 scope when in doubt; G12 remember recent interactions; G15 granular feedback; G17 global controls.
- *Implication for the editor:* Accept/reject covers only G8. G9 (correction in place) and G12 (remember rejections) are missing from E2 today. **Strength: Our judgement** from a validated guideline set.

**AMERSHI2014** · [F] · Prior knowledge, unverified
Amershi, Cakmak, Knox & Kulesza (2014). "Power to the people." *AI Magazine* 35(4):105–120. ([DOI](https://doi.org/10.1609/aimag.v35i4.2513)) People do not want to be passive oracles answering label queries; they want to give richer feedback (features, corrections); repeated questions annoy.

**CAKMAK2010** · [E] · Prior knowledge, unverified
Cakmak, Chao & Thomaz (2010). "Designing interactions for robot active learners." *IEEE TAMD* 2(2):108–118. ([DOI](https://doi.org/10.1109/TAMD.2010.2051030)) Fully active (constant questions) learners were less natural; mixed or conditional querying was preferred. N not re-verified.

**LEE2004 / PARASURAMAN1997 / PARASURAMAN2010** · [F] · Prior knowledge, unverified
Lee & See (2004), "Trust in automation: Designing for appropriate reliance", *Human Factors* 46(1):50–80 ([DOI](https://doi.org/10.1518/hfes.46.1.50_30392)): aim for calibrated trust with high resolution, not maximal trust. Parasuraman & Riley (1997), "Humans and automation: Use, misuse, disuse, abuse", *HF* 39(2):230–253 ([DOI](https://doi.org/10.1518/001872097778543886)): false alarms produce disuse. Parasuraman & Manzey (2010), "Complacency and bias in human use of automation", *HF* 52(3):381–410 ([DOI](https://doi.org/10.1177/0018720810376055)): **omission errors** (missing problems the aid did not flag) and **commission errors** (following wrong advice) occur in experts and teams and are not reliably removed by training.
- *Implication for the editor:* A suspicious-notes list risks teaching users that "unflagged" means "checked". Track and show review coverage (regions listened through) so silence is not read as verification. **Strength: Moderate** (strong framework, unverified here).
- *Challenges assumption:* the planned review queue as first assisted feature (challenge 3).

**HEER2019** · [F] · Prior knowledge, unverified
Heer, J. (2019). "Agency plus automation." *PNAS* 116(6):1844–1850. ([DOI](https://doi.org/10.1073/pnas.1807184115)) Suggestions should be expressed in the same editable representation the user manipulates ("shared representations").
- *Implication for the editor:* Proposals appear as ownership changes on the roll, editable in place, not as a separate list to approve. **Strength: Our judgement.**

### Explanations, confidence and initiative

**BANSAL2021** · [E] · Verified this session
Bansal, Wu, Zhou, Fok, Nushi, Kamar, Ribeiro & Weld (2021). "Does the whole exceed its parts? The effect of AI explanations on complementary team performance." *CHI 2021*, Paper 81. ([DOI](https://doi.org/10.1145/3411764.3445717))
- *Studied:* MTurk, **about 1,626 participants**, about 100 per condition (93–101 after filtering). Beer and Amazon book review sentiment and LSAT reasoning, with AI accuracy comparable to human. Conditions: human alone; AI + confidence only; explain-top-1; explain-top-2; adaptive explanations; expert-written explanations (LSAT).
- *Results:* Confidence-only display already produced complementary performance (Beer: **team 0.89 vs human 0.82 vs AI 0.84**). Explanations did not significantly improve on confidence alone and **increased acceptance regardless of correctness**.
- *Implication for the editor:* A prose "why" next to a proposed voice assignment is more likely to raise blind acceptance than accuracy. Prefer the rejected alternative, auditionable, plus the musical rule involved as an adjustable constraint. **Strength: Moderate** (large, controlled; single-answer tasks, not ambiguous voice assignment).
- *Challenges assumption:* suggest/accept with explanations (challenge 3).

**ZHANG2020** · [E] · Partial (abstract level)
Zhang, Liao & Bellamy (2020). "Effect of confidence and explanation on accuracy and trust calibration in AI-assisted decision making." *FAT* 2020*, pp. 295–305. ([DOI](https://doi.org/10.1145/3351095.3372852)) Per-case confidence helped calibrate trust but did not reliably improve joint accuracy; helps only when humans hold knowledge that lets them catch AI errors. Local explanations did not help calibration. N and task not re-verified.
- *Implication for the editor:* The musician does hold unique knowledge (they can hear it), which is the condition under which confidence can help, but only if it is calibrated (GUO2017, section 13). **Strength: Moderate.**

**BUCINCA2021** · [E] · Verified this session (N); forcing-design details from recollection
Buçinca, Malaya & Gajos (2021). "To trust or to think: Cognitive forcing functions can reduce overreliance on AI in AI-assisted decision-making." *PACM HCI* 5(CSCW1), Art. 188. ([DOI](https://doi.org/10.1145/3449287)) **N = 199**; three cognitive-forcing designs, two simple XAI designs, a no-AI baseline. Forcing significantly reduced over-reliance compared with simple XAI, but **the most effective designs received the least favourable ratings**. Benefits larger for people high in Need for Cognition.
- *Implication for the editor:* Optional "hear it before I show you the proposal" for high-stakes ambiguous regions; not as a default, because it is disliked. **Strength: Moderate.**

**LEVY2021** · [E] · Partial (arXiv abstract; DOI from prior knowledge)
Levy, Agrawal, Satyanarayan & Sontag (2021). "Assessing the impact of automated suggestions on decision making: Domain experts mediate model errors but take less initiative." *CHI 2021.* ([DOI](https://doi.org/10.1145/3411764.3445522); [arXiv](https://arxiv.org/abs/2103.04725)) **N = 18 clinicians** annotating clinical notes against a large ontology. With fully pre-populated suggestions they **accepted improper mentions and took less initiative** in adding annotations.
- *Implication for the editor:* The closest evidence on experts reviewing pre-filled machine output. It argues against a pre-filled whole-piece assignment presented for approval, and for region-scoped proposals the musician invokes. **Strength: Moderate.**
- *Challenges assumption:* challenge 3.

**KULESZA2015** · [E] · Verified this session
Kulesza, Burnett, Wong & Stumpf (2015). "Principles of explanatory debugging to personalize interactive machine learning." *IUI 2015*, pp. 126–137. ([DOI](https://doi.org/10.1145/2678025.2701399))
- *Studied:* Between-subjects **N = 77** (control 37, treatment 40); improve a hockey-vs-baseball text classifier in 30 minutes with EluciDebug, with or without explanations and feature-level feedback.
- *Results:* Mental-model score (max 24) **15.8 vs 10.4** (about 52% higher, p < .001); about **2× F1 gain per user action**; treatment labelled about 47 vs about 182 instances; final F1 on the high-information-gain feature set 0.85 vs 0.77 (p < .001), though with the comprehensive feature set control reached higher F1 (0.94 vs 0.87) by labelling more; no NASA-TLX difference; mental model correlated with F1 (ρ = .282, p = .013). The explanations were **actionable**: users could edit the features shown.
- *Implication for the editor:* The useful explanation is a correctable constraint ("assigned to alto by pitch proximity; crossing tenor is penalised"), with the user able to change the weight or pin the note. "Always honour user feedback" maps to locks and pins. **Strength: Moderate.**

**KULESZA2013** · [E] · Prior knowledge, unverified
Kulesza et al. (2013), "Too much, too little, or just right?", *VL/HCC 2013*, pp. 3–10 ([DOI](https://doi.org/10.1109/VLHCC.2013.6645235)). Soundness and completeness of explanations both affect mental models; completeness mattered more.

**VASCONCELOS2023 / POURSABZI2021** · [E] · Prior knowledge, unverified
Vasconcelos et al. (2023), "Explanations can reduce overreliance on AI systems during decision-making", *PACM HCI* 7(CSCW1), Art. 129 ([DOI](https://doi.org/10.1145/3579605)): explanations reduce over-reliance when they **lower the cost of verifying** the answer and the task is hard. Poursabzi-Sangdeh et al. (2021), "Manipulating and measuring model interpretability", *CHI 2021* ([DOI](https://doi.org/10.1145/3411764.3445315)): a more transparent model helped people simulate it but **hampered detection of its large errors**.
- *Implication for the editor:* In music, the cheapest verification is listening. An "explanation" that is a one-key audition of the alternative is the verification-cost reducer Vasconcelos describes. **Strength: Our judgement.**

**DIETVORST2018** · [E] · Prior knowledge, unverified
Dietvorst, Simmons & Massey (2018). "Overcoming algorithm aversion: People will use imperfect algorithms if they can (even slightly) modify them." *Management Science* 64(3):1155–1170. ([DOI](https://doi.org/10.1287/mnsc.2016.2643)) Forecasting experiments; letting people adjust output, even within tight limits, substantially increased algorithm use and satisfaction and improved accuracy; the amount of permitted modification mattered little.
- *Implication for the editor:* Make every proposal modifiable before commit (toggle individual notes in or out of a match; nudge a region's voice count), not only accept or reject. **Strength: Moderate** (details unverified).
- *Challenges assumption:* A as stated (modifiable automation, not fewer algorithms).

**KOCIELNIK2019** · [E] · Prior knowledge, unverified
Kocielnik, Amershi & Bennett (2019). "Will you accept an imperfect AI?" *CHI 2019*, Paper 411. ([DOI](https://doi.org/10.1145/3290605.3300641)) At equal accuracy, a high-recall assistant was perceived as better than a high-precision one; expectation-setting designs improved acceptance. N about 150 from recollection.
- *Implication for the editor:* The one finding that partly supports a review queue: users may tolerate more false flags if expectations are set. **Strength: Moderate.**

**CAI2019** · [E] · Prior knowledge, unverified
Cai et al. (2019). "Human-centered tools for coping with imperfect algorithms during medical decision-making" (SMILY). *CHI 2019*, Paper 4. ([DOI](https://doi.org/10.1145/3290605.3300234)) Content-based "find similar" image retrieval for pathology with refine-by-region, refine-by-example and refine-by-concept; with 12 pathologists (K), refinement raised perceived utility, trust and control without reducing accuracy.
- *Implication for the editor:* **The closest published analogue to "Find similar"**: let the musician refine the query ("more like this / not like this", trim notes from the seed) instead of approving hits one by one. **Strength: Moderate.**

**BANSAL2019 / GAJOS2008** · Prior knowledge, unverified
Bansal et al. (2019), "Updates in human-AI teams", *AAAI 2019* ([DOI](https://doi.org/10.1609/aaai.v33i01.33012429)): an update that raises accuracy can still hurt team performance by introducing errors where users had learned to trust the old model. Gajos et al. (2008), "Predictability and accuracy in adaptive user interfaces", *CHI 2008* ([DOI](https://doi.org/10.1145/1357054.1357252)): adaptation accuracy strongly affected use and satisfaction.
- *Implication for the editor:* A re-run of separation must never silently reassign notes the user confirmed or edited; treat them as hard constraints and show a diff. **Strength: Our judgement**, consistent with V3's simulation result (section 11).

### Music co-creation and interactive ML

**LOUIE2020** · [E] · Verified this session
Louie, Coenen, Huang, Terry & Cai (2020). "Novice-AI Music Co-Creation via AI-Steering Tools for Deep Generative Models." *CHI 2020.* ([DOI](https://doi.org/10.1145/3313831.3376739); [PDF](https://youralien.github.io/files/cococo_chi2020_copy.pdf))
- *Studied:* **N = 21 music novices, within-subjects**, counterbalanced, 15 min per condition; Cococo (Coconet four-voice infill + steering tools) vs the same model without steering. Tools: voice lanes (choose voices and time ranges), example-based slider, semantic sliders, multiple alternatives auditioned in context. 7-point scales, paired t-tests with Benjamini-Hochberg correction.
- *Results:* Controllability **5.9 vs 3.5** (p < .0001); comprehensibility 5.3 vs 3.2 (p < .0001); self-efficacy 5.9 vs 3.7 (p < .0001); creative expression 5.5 vs 3.8 (p = .0006); ownership 5.2 vs 3.8 (p = .0071); trust in capability 6.1 vs 4.8 (p = .0008). **No significant difference in effort** (NASA-TLX 4.1 vs 4.8, p = .15) or uniqueness (5.1 vs 5.0). Participants **preferred generating part of the music at a time** (one voice or one measure), saying it reduced workload and made problems easier to trace. lit_flow notes that the order of each mean pair is inferred from the text.
- *Implication for the editor:* Automatic separation should be invocable per region and per voice ("re-solve inner voices with soprano and bass pinned"), with alternatives auditioned in context. Whole-piece one-shot separation is the wrong default. **Strength: Moderate** (controlled, music, but novices generating rather than experts correcting).
- *Challenges assumption:* A (steerable automation raised ownership and control) and challenge 3.

**HUANG2020** · [E] qualitative · Verified this session
Huang, Koops, Newton-Rex, Dinculescu & Cai (2020). "AI Song Contest: Human-AI co-creation in songwriting." *ISMIR 2020.* ([arXiv](https://arxiv.org/abs/2010.05388)) **13 teams, 61 users.** Models were not easily steerable; teams used modular approaches, mass generation then curation, directed generation and ranking. Recommends interfaces that are decomposable, steerable, interpretable and adaptive.

**FIEBRINK2011** · [E] qualitative · Prior knowledge, unverified
Fiebrink, Cook & Trueman (2011). "Human model evaluation in interactive supervised learning." *CHI 2011*, pp. 147–156. ([DOI](https://doi.org/10.1145/1978942.1978965)) Three Wekinator studies; users evaluated models by playing them, rarely by accuracy metrics, and edited training data as their main lever.
- *Implication for the editor:* Musicians verify by listening; audition-in-context is the primary verification channel for any proposal. **Strength: Moderate.**

**FIEBRINK2009 / FIEBRINK2018 / LOUIE2022** · Prior knowledge, unverified
Fiebrink et al. (2009), "Play-along mapping of musical controllers", *ICMC 2009* ([archive](https://quod.lib.umich.edu/i/icmc/)). Fiebrink & Caramiaux (2018), "The machine learning algorithm as creative musical tool", Oxford Handbook of Algorithmic Music ([arXiv](https://arxiv.org/abs/1611.00379)). Louie, Engel & Huang (2022), "Expressive communication", *IUI 2022* ([DOI](https://doi.org/10.1145/3490099.3511159)); findings not re-verified.

**MCCORMACK2019** · [E] · Partial (abstract)
McCormack et al. (2019). "In a silent way: Communication between AI and improvising musicians beyond sound." *CHI 2019*, Paper 38. ([DOI](https://doi.org/10.1145/3290605.3300268)) An AI drummer showed its internal state, including "confidence", to improvisers; conditions included real and **false** values; FSS-2 flow scale. Positive correlation between communicating internal state and engagement. N not in abstract; whether real vs false values differed was not checked. Measures flow, not accuracy.

**SUH2021 / FRID2020 / SIMON2008 / ZHOU2021** · [E] · Prior knowledge, unverified
Suh et al. (2021), "AI as social glue", *CHI 2021* ([DOI](https://doi.org/10.1145/3411764.3445219)). Frid, Gomes & Jin (2020), "Music creation by example", *CHI 2020* ([DOI](https://doi.org/10.1145/3313831.3376514)). Simon, Morris & Basu (2008), "MySong", *CHI 2008* ([DOI](https://doi.org/10.1145/1357054.1357169)): two musically meaningful sliders let novices steer accompaniment. Zhou et al. (2021), "Interactive exploration-exploitation balancing for generative melody composition", *IUI 2021* ([DOI](https://doi.org/10.1145/3397481.3450663)), included as the "Zhou et al." the brief likely meant.

**DERUTY2022** · Not retrieved
Deruty et al. (2022), "On the development and practice of AI technology for contemporary popular music production"; venue unclear in notes (listed as CHI 2022 and TISMIR 2022).

### Analogues for a review queue

**JOHNSON2013 / SADOWSKI2018 / ANCKER2017 / KANDEL2012** · Prior knowledge, unverified
Johnson et al. (2013), "Why don't software developers use static analysis tools to find bugs?", *ICSE 2013*, pp. 672–681 ([DOI](https://doi.org/10.1109/ICSE.2013.6606613)): interviews with 20 developers (K); false positives, poorly explained warnings and poor workflow integration drove non-use. Sadowski et al. (2018), "Lessons from building static analysis tools at Google", *CACM* 61(4):58–66 ([DOI](https://doi.org/10.1145/3188720)): findings surfaced **in the existing workflow (code review) rather than a separate queue**; checks kept to a low "effective false-positive" rate (a target around 10%, K), measured by users clicking "not useful". Ancker et al. (2017), *BMC Med Inform Decis Mak* 17:36 ([DOI](https://doi.org/10.1186/s12911-017-0430-8)): repeated alerts associated with lower acceptance (alert fatigue). Kandel et al. (2012), "Profiler", *AVI 2012* ([DOI](https://doi.org/10.1145/2254556.2254659)): anomaly markers integrated with the data view.
- *Implication for the editor:* If a suspicious-notes feature is built, show findings as markers in context (overview strip and roll), group them by cause so they can be batch-dismissed, remember dismissals, measure precision on annotated data first, and set a false-positive budget. **Strength: Moderate** (consistent across domains, all unverified here).
- *Challenges assumption:* challenge 3 (queue as first assisted feature).

---

## 11. Human-in-the-loop MIR, transcription and separation: correct a draft with your ears

The most relevant system precedents treat the algorithm as producing a draft that a person corrects with immediate sensory feedback, not as a source of decisions to approve. Tony (pYIN-based melody transcription) pairs automatic notes with sonification of the pitch track and notes against the recording and a fast correction GUI, and its paper studied annotation time on 96 recordings; **its timing and accuracy figures could not be retrieved and must not be cited**. ISSE lets users paint on a spectrogram to guide NMF separation, re-solves after each annotation, and relies on listen-then-undo; it also shows that a local annotation can change the separation globally. Voice-separation research is algorithmic: no user study of a voice-separation correction interface was found. Its perceptual theory matters for interaction, though: Cambouropoulos distinguishes perceptual streams from notated voices, so the "correct" separation depends on the target representation, and Chew & Wu's contig method concentrates errors where the number of voices changes. Dave's own prior research (V3, V4, symbolic engine, transcription refinement) is included here **only as context**, tagged [research]; its numbers come from simulations on corpora, not from musicians.

**MAUCH2015** · [E] + system · Partial (abstract only). **Do not cite timing or accuracy numbers.**
Mauch, Cannam, Bittner, Fazekas, Salamon, Dai, Bello & Dixon (2015). "Computer-aided melody note transcription using the Tony software: Accuracy and efficiency." *Proc. TENOR 2015*, Paris, pp. 23–30. ([DOI](https://doi.org/10.5281/zenodo.1289636))
- *Studied (abstract):* The authors "report how long it takes to annotate recordings on a set of 96 recordings", as a function of piece, number of edits and "increasing mastery of the software"; automatic note transcription "compares favorably against existing tools". Full text returned binary or was unreachable from every copy tried.
- *Implication for the editor:* Tony's design is the strongest template for later transcription correction against audio: automatic draft; synchronised MIDI-vs-audio audition with per-voice solo; fast low-level edits (split, merge, octave shift, delete, add); and built-in time logging so minutes of work per minute of music can be measured. **Strength: Our judgement** (system precedent; outcome data unavailable).

**MAUCH2014-SLIDES** · [E] anecdotal · Verified this session
Mauch, Cannam & Fazekas (2014). "Tony" (slides), SEMPRE 2014. ([PDF](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf)) About 900 files annotated by two student annotators; a separate NYU project at roughly **10 minutes of work per 1 minute of singing** (16 tracks, 23 minutes done at the time); the slides do not say whether that was with Tony. Pitch-track correction re-derives notes automatically; sonification is "for immediate feedback".

**CANNAM2010 / ARXIV2111.03895** · [F] system / secondary description
Cannam, Landone & Sandler (2010), "Sonic Visualiser", *ACM MM 2010*, pp. 1467–1468 ([DOI](https://doi.org/10.1145/1873951.1874248); prior knowledge). "Digital Audio Processing Tools for Music Corpus Studies" ([arXiv 2111.03895](https://arxiv.org/pdf/2111.03895); verified, authors not recorded) describes layered views and annotation layers in Sonic Visualiser, and Tony's single-pane annotation with sonification alone or alongside the waveform.

**BRYAN2014** · [E] + system · Partial (interaction from author slides; study results prior knowledge)
Bryan, Mysore & Wang (2014). "ISSE: An interactive source separation editor." *CHI 2014*, pp. 257–266. ([DOI, prior knowledge](https://doi.org/10.1145/2556288.2557253); author slides BRYAN2014-SLIDES, [PDF](https://njb.github.io/research/ISSE-I.pdf), verified this session)
- *Studied:* Users paint on the time-frequency display, one colour per source, with time, frequency, box and spray brushes; processing **updates automatically after each annotation**, giving annotate → listen (solo/mute) → refine or undo ("Each iteration is (hopefully) an improvement. If not, undo and continue."). Posterior-regularised NMF, so local annotation can change the result globally. Study results (K): inexperienced users achieved good separation with minimal instruction; experts reached state-of-the-art quality on an evaluation campaign; N and SDR/SIR unconfirmed.
- *Implication for the editor:* Edit → constrained local re-solve → listen or undo is the right loop for voice separation, but after each re-solve show which other notes changed owner (a diff highlight) and keep one-step undo. **Strength: Our judgement** (system precedent).

**BRYAN2013 / SMARAGDIS2009** · [F] algorithm · Prior knowledge, unverified
Bryan & Mysore (2013), *ICML 2013*, PMLR 28(3):208–216 ([link](https://proceedings.mlr.press/v28/bryan13.html)). Smaragdis & Mysore (2009), "Separation by 'humming'", *WASPAA 2009* ([DOI, unverified](https://doi.org/10.1109/ASPAA.2009.5346542)): query-by-example as guidance.

**BENETOS2013 / BENETOS2019 / KIRCHHOFF2013 / TOSELLI2011** · Prior knowledge, unverified
Benetos et al. (2013), "Automatic music transcription: Challenges and future directions", *JIIS* 41(3):407–434 ([DOI](https://doi.org/10.1007/s10844-013-0258-3)): user-assisted transcription as a practical path given performance ceilings. Benetos et al. (2019), "Automatic music transcription: An overview", *IEEE SPM* 36(1):20–30 ([DOI](https://doi.org/10.1109/MSP.2018.2869928)). Kirchhoff, Dixon & Klapuri (2013), "Missing template estimation for user-assisted music transcription", *ICASSP 2013* (DOI missing): user effort simulated, no user study. Toselli, Vidal & Casacuberta (2011), *Multimodal Interactive Pattern Recognition and Applications*, Springer ([DOI](https://doi.org/10.1007/978-0-85729-479-1)): each correction becomes a constraint and the system re-decodes the rest consistently; effort measured as corrections needed vs post-editing.
- *Implication for the editor:* The interactive-pattern-recognition paradigm is the formal version of "corrections are constraints, re-solve the rest". **Strength: Our judgement.**

**CAMBOUROPOULOS2008 / HURON2001** · [F] · Prior knowledge, unverified
Cambouropoulos (2008), "Voice and stream", *Music Perception* 26(1):75–94 ([DOI](https://doi.org/10.1525/mp.2008.26.1.75)): streams vs voices; ground truth is task-relative. Huron (2001), "Tone and voice", *Music Perception* 19(1):1–64 ([DOI](https://doi.org/10.1525/mp.2001.19.1.1)): pitch proximity, avoiding part-crossing, toneness, onset synchrony.
- *Implication for the editor:* Let the musician choose the target representation (two keyboard streams vs SATB), and expose the voice-leading rules as adjustable constraints a musician already understands. **Strength: Our judgement.**
- *Challenges assumption:* D (a fixed "one voice = one track" mapping presumes one right answer).

**CHEW2005 / MCLEOD2016 / KARYSTINAIOS2023** · [F] algorithms · Prior knowledge, unverified
Chew & Wu (2005), contig mapping, *CMMR 2004*, LNCS 3310:1–20 ([DOI](https://doi.org/10.1007/978-3-540-31807-1_1)): errors concentrate at contig boundaries where voice count changes. McLeod & Steedman (2016), HMM voice separation of MIDI performance, *JNMR* 45(1):17–26 ([DOI, not re-verified](https://doi.org/10.1080/09298215.2015.1136650)). Karystinaios, Foscarin & Widmer (2023), voice separation as link prediction, *IJCAI 2023* ([DOI, not re-verified](https://doi.org/10.24963/ijcai.2023/439)): per-link probabilities are a natural source of local uncertainty.
- *Implication for the editor:* Draw attention to regions where the voice count changes, rather than flagging individual notes. **Strength: Our judgement.**

**MEREDITH2002 / JANSSEN2014 / COLLINS-MIREX / REN2017** · Prior knowledge, unverified
Meredith, Lemström & Wiggins (2002), SIA/SIATEC, *JNMR* 31(4):321–345 ([DOI](https://doi.org/10.1076/jnmr.31.4.321.14162)): exhaustive pattern output is mostly uninteresting. Janssen et al. (2014), review, *CMMR 2013*, LNCS 8905:277–297 ([DOI](https://doi.org/10.1007/978-3-319-12976-1_18)): no agreed ground truth. MIREX "Discovery of Repeated Themes & Sections" ([wiki, URL unverified](https://www.music-ir.org/mirex/wiki/2013:Discovery_of_Repeated_Themes_%26_Sections)): purely algorithmic evaluation. Ren et al. (2017), *ISMIR 2017* ([URL unverified](https://archives.ismir.net/ismir2017/paper/000080.pdf)): algorithms disagree substantially. **No user study of a musical motif-search or similarity-search UI with false-positive review was found.**

**Context only: Dave's prior research** · [research] · Read by the audit; simulations, not user data
- **RA-V3-SUMMARY, RA-V3-INTERACTION:** three-note queries return mostly chance matches; **from five notes, calibrated precision is above 97%**; chance calibration took real-motif precision from 46% to 94% at 63% recall. Recommends abstaining below five notes, "Confident" and "Also possible" groups, results "with transformation and correspondences, no percentages", keyboard stepping, "Accept all confident" as one gesture and one undo step. Simulated whole-piece re-solves disturbed a median of 162 already-correct notes per piece; scoping cut this to 50 and gestures from 26 to 18 ("Confirmed and reviewed notes must be hard constraints").
- **RA-V4-SUMMARY, RA-V4-REPAIR:** repeated passages are "good at finding where to look and bad at deciding what is wrong"; a top-5 review queue was 83–100% precise on corrupted material but "must be allowed to be empty"; "Show reasons and ranks, not percentages"; rejections remembered.
- **RA-SYMBOLIC-SUMMARY:** a few musician confirmations (key regions) did more for precision than any algorithmic technique tried.
- **RA-TRANSCRIPTION-V2:** only a named pitch plus approximate time recovered missing notes (34% at 10% false accepts).
- *Implication for the editor:* The current E2 UI departs from V3 on every listed point ([code] ReconstructionEditorControls.tsx:111; PatternPanel.tsx:92-94, 109, 140-142). The external literature in section 10 and Dave's own simulations point the same way. **Strength: Moderate** (convergent, but simulation plus transfer).

---

## 12. Computer-assisted composition and paper substrates: representations are personal

The Mackay group's work with composers argues, from field studies and participatory design, that professional composers build personal, idiosyncratic representations, so a fixed tool tailored to one composer will likely be rejected by others; the proposed answer is typed, linkable, user-adaptable "substrates" rather than one fixed notation. The evidence is qualitative and small-N (one composition student, one composer, a demo with mostly children, and a cited 12-composer observation study). Computer-assisted composition environments (OpenMusic, bach) treat algorithms as user-programmable, inspectable transformations over score objects that remain editable, which is the opposite of a one-shot magic button. Read together with CDN's hidden dependencies (section 2), this is the main academic support for treating "voice" as a user-definable label on stable note ids, with tracks generated at export, rather than as the primary data structure. It is support by argument, not by experiment. The app keeps two separate part layers today, separation voices and destination tracks, each with its own mute/solo semantics and export ([doc] part-extraction.md:155-158, 91-92).

**GARCIA2014-PC** · [F] + small qualitative [E] · Verified this session
Garcia, Tsandilas, Agon & Mackay (2014). "PaperComposer: Creating Interactive Paper Interfaces for Music Composition." *IHM '14*, Lille. ([DOI](https://doi.org/10.1145/2670444.2670450); [PDF](https://eprints-gro.gold.ac.uk/17308/1/p1-garcia.pdf))
- *Studied:* Typed substrates (each declares the data types it accepts) linked statically or dynamically with the pen. Studies: a public demonstration with about 60–70 participants, mostly children; participatory design with 1 Ircam composition student; co-design with 1 further composer; a cited Polyphony study with 12 composers. Claims composers "develop their own unique musical representations on paper", that a solution for one composer "is thus likely to be rejected by other composers", and that composers sketch "personal or ill-formed musical ideas".
- *Implication for the editor:* Voices should be user-definable, typed labels on notes (named voices with ranges, colours and constraints such as monophonic), with tracks as a derived, live-linked export. Support free-form secondary notation (region markers and colours the algorithm ignores). Divisi, voices merging into chords, melodies migrating between instruments and pianistic textures with changing voice counts all strain "one voice = one track". **Strength: Our judgement** (qualitative support).
- *Challenges assumption:* D (challenge 1).

**GARCIA2012** · [F] system · Partial (record; DOI conflict)
Garcia, Tsandilas, Agon & Mackay (2012). "Interactive paper substrates to support musical creation." *CHI 2012*, pp. 1825–1828. ([DOI as given in lit_flow](https://doi.org/10.1145/2207676.2208316)) Paper substrates are "paper-based composition elements that manage musical data according to specific rules". **DOI conflict:** lit_flow gives 10.1145/2207676.2208316 from a bibtex record; lit_mixed gives …2208318 from prior knowledge. Check before citing.

**GARCIA2014-POLY** · [E] qualitative · Prior knowledge, unverified
Garcia, Tsandilas, Agon & Mackay (2014). "Structured observation with polyphony: A multifaceted tool for studying music composition." **DIS 2014, not CHI**, pp. 199–208. ([DOI](https://doi.org/10.1145/2598510.2598512)) Synchronised multi-stream observation of composers on the same short task; N and findings not fetched.

**GARCIA-INKSPLORER** · Not retrieved. InkSplorer (Garcia et al., about 2011), named but not fetched.

**MACKAY2000 / BEAUDOUIN2021** · [F] · Prior knowledge, unverified
Mackay, W. E. (2000), "Responding to cognitive overload: co-adaptation between users and technology", *Intellectica* 30(1):177–193: users adapt to systems and adapt systems to themselves; designers should expect reinterpretation. Beaudouin-Lafon, Bødker & Mackay (2021), "Generative theories of interaction", *ACM TOCHI* 28(6) ([DOI](https://doi.org/10.1145/3468505)).

**ASSAYAG1999 / BRESSON2011 / AGOSTINI2015 / FOBER2012** · [F] systems · Prior knowledge, unverified
Assayag et al. (1999), "Computer-assisted composition at IRCAM: From PatchWork to OpenMusic", *CMJ* 23(3):59–72 ([DOI](https://doi.org/10.1162/014892699559896)). Bresson, Agon & Assayag (2011), "OpenMusic", *ACM MM 2011*, pp. 743–746 ([DOI](https://doi.org/10.1145/2072298.2072357)): patches whose inputs and outputs are editable score objects. Agostini & Ghisi (2015), "A Max library for musical notation and computer-aided composition" (bach), *CMJ* 39(2):11–27 ([DOI](https://doi.org/10.1162/COMJ_a_00296)): live, editable notation objects inside Max (HAL copy behind a bot wall). Fober, Orlarey & Letz (2012), "INScore", *LAC 2012* ([URL, unverified](https://hal.science/hal-02158803)).
- *Implication for the editor:* Re-runnable, user-defined operations on selections ("apply separation with these settings to these bars"), and saved live selectors that re-evaluate as notes change. **Strength: Our judgement.** No empirical comparison of programmable vs suggestion-style assistance was found.

---

## 13. Visual and auditory feedback: uncertainty, colour, overview and sonification

The feedback literature gives four usable constraints. **Uncertainty** displays help only when designed for the decision and when the underlying numbers are calibrated; discrete, frequency-framed formats such as quantile dotplots outperformed bare point estimates in transit-decision studies, and modern neural networks are systematically overconfident until recalibrated. **Colour** is preattentive for a small number of categories (on the order of 5–10), conjunctions such as "uncertain AND alto" do not pop out, and about 8% of men of European ancestry have red-green deficiency, so colour must be redundant with another cue. **Overview+detail** is widely preferred and helps orientation, but results on speed are mixed, and in one study people preferred the overview without being faster. **Sonification** is well theorised but lightly evaluated for editing tasks. No controlled piano-roll vs staff-notation readability study was found, and no study measured per-note confidence display in a music editor. All entries in this section are from prior knowledge and none was re-verified. Against the app: selected notes are drawn white with an orange halo, hiding the owner colour exactly when the user is about to press X or U ([code] drawExtraction.ts:96-146); excluded or muted notes look identical to audible ones ([doc] selection-audition-design.md:53-55); tracks cycle through a 12-colour palette, more than the 5–10 Ware suggests, with no redundant cue ([code] partExtraction.ts:45-58; inferred, untested under CVD simulation).

**KAY2016 / FERNANDES2018 / JOSLYN2012** · [E] · Prior knowledge, unverified
Kay, Kola, Hullman & Munson (2016), "When (ish) is my bus?", *CHI 2016*, pp. 5092–5103 ([DOI](https://doi.org/10.1145/2858036.2858558)): quantile dotplots gave more consistent probability estimates than density displays. Fernandes et al. (2018), *CHI 2018*, Paper 144 ([DOI](https://doi.org/10.1145/3173574.3173718)): dotplot and CDF displays improved incentivised transit decisions over point estimates or text. Joslyn & LeClerc (2012), *JEP: Applied* 18(1):126–140 ([DOI](https://doi.org/10.1037/a0025185)): probabilistic forecasts improved decisions and reduced loss of trust after errors.
- *Implication for the editor:* If ambiguity is shown at all, show it as a few coarse, regional levels ("ambiguous here: 2 alternatives") linked to an action (audition, pick), not as per-note percentages. **Strength: Moderate.**
- *Challenges assumption:* percentage scores in E2 (challenge 3).

**GUO2017** · [E] · Prior knowledge, unverified
Guo, Pleiss, Sun & Weinberger (2017). "On calibration of modern neural networks." *ICML 2017*, PMLR 70:1321–1330. ([link](https://proceedings.mlr.press/v70/guo17a.html)) Deep networks are systematically overconfident; temperature scaling fixes much of this.
- *Implication for the editor:* Calibrate any displayed confidence on held-out annotated data before showing it; an uncalibrated display is worse than none (LEE2004). DECISIONS.md lists calibration as provisional and unintegrated ([doc]). **Strength: Moderate.**

**HULLMAN2019 / PADILLA2022** · [F] · Prior knowledge, unverified
Hullman et al. (2019), "In pursuit of error", *IEEE TVCG* 25(1):903–913 ([DOI](https://doi.org/10.1109/TVCG.2018.2864889)): many uncertainty-vis evaluations measure perception or preference, not decision quality. Padilla, Kay & Hullman (2022), "Uncertainty visualization", Wiley ([DOI](https://doi.org/10.1002/9781118445112.stat08296)).

**HEALEY2012 / WARE2020** · [F] · Prior knowledge, unverified
Healey & Enns (2012), "Attention and visual memory in visualization and computer graphics", *IEEE TVCG* 18(7):1170–1188 ([DOI](https://doi.org/10.1109/TVCG.2011.127)): preattentive features support rapid detection; conjunctions do not pop out. Ware (2020), *Information Visualization: Perception for Design*, 4th ed. ([DOI, unverified](https://doi.org/10.1016/C2016-0-02395-1)): a small set (about 5–10) of distinguishable nominal colours; luminance carries detail, hue carries category.
- *Implication for the editor:* Hue for voice identity, a separate channel (luminance or texture) for ambiguity, and a filter for conjunctions. Selection should be shown by outline or halo that leaves the owner fill visible. **Strength: Moderate** (well-established perception principles, unverified details).

**BIRCH2012 / MACHADO2009** · [E] epidemiology / [F] algorithm · Prior knowledge, unverified
Birch (2012), "Worldwide prevalence of red-green color deficiency", *JOSA A* 29(3):313–320 ([DOI](https://doi.org/10.1364/JOSAA.29.000313)): about **8% of males and about 0.4–0.5% of females of European ancestry** (lower elsewhere). Machado, Oliveira & Fernandes (2009), CVD simulation model, *IEEE TVCG* 15(6):1291–1298 ([DOI](https://doi.org/10.1109/TVCG.2009.113)).
- *Implication for the editor:* Check the track palette under protan/deutan/tritan simulation and add a redundant cue (lane outline, stroke pattern, label on hover, voice-leading lines). **Strength: Strong evidence** for the need for redundancy (prevalence is well established; figures still to be confirmed).

**COCKBURN2009 / HORNBAEK2002 / FURNAS1986 / PERLIN1993 / SHNEIDERMAN1996** · [F]/[E] · Prior knowledge, unverified
Cockburn, Karlson & Bederson (2009), review of overview+detail, zooming and focus+context, *ACM Computing Surveys* 41(1), Art. 2 ([DOI](https://doi.org/10.1145/1456650.1456652)): overview+detail preferred and helps orientation; speed results mixed; fisheye distortion can impair target acquisition. Hornbæk, Bederson & Plaisant (2002), *ACM TOCHI* 9(4):362–389 ([DOI](https://doi.org/10.1145/586081.586086)): participants **preferred** an overview but were **not faster**, and were slower on some map tasks. Furnas (1986), "Generalized fisheye views", *CHI '86* ([DOI](https://doi.org/10.1145/22627.22342)). Perlin & Fox (1993), "Pad", *SIGGRAPH '93* ([DOI](https://doi.org/10.1145/166117.166125)): semantic zooming. Shneiderman (1996), "The eyes have it", *IEEE VL* ([DOI](https://doi.org/10.1109/VL.1996.545307)): overview first, zoom and filter, details on demand.
- *Implication for the editor:* An overview strip marking ambiguous regions, search hits and unreviewed regions is justified for orientation, not as a speed claim. Semantic zoom in the overview (voice-count changes rather than notes) follows Pad. The app already has an overview box for navigation ([code] EW:1089-1115). **Strength: Moderate.**

**HERMANN2011** · [F] · Prior knowledge, unverified
Hermann, Hunt & Neuhoff (eds.) (2011). *The Sonification Handbook.* Logos Verlag ([site](https://sonification.de/handbook/)). Audition is strong for temporal pattern, rhythm and pitch-deviation detection and weak for absolute values; stresses tight action-to-sound coupling.
- *Implication for the editor:* Listening is the right channel for checking voice-leading and rhythm, not for reading exact values; pair it with the visual inspector. A short earcon when playback passes a flagged note would let review happen by ear during listening. **Strength: Our judgement.**

See also MCCORMACK2019 (section 10) on showing an AI's internal state to musicians.

---

## What the evidence actually supports vs what is extrapolation

| # | Claim used in this package | What the evidence actually shows | What is extrapolation to Dave's editor | Strength |
|---|---|---|---|---|
| 1 | Experts work in short edit–audition cycles | Tracker/sequencer logs: medians 13.2 s vs 67.2 s, 2.36 vs 5.44 edits per audition; descriptive, no test (NASH2012) | That shortening this loop in a piano-roll correction editor makes users faster or more fluent | Moderate |
| 2 | Visibility, progressive evaluation and consistency drive flow | Correlational survey, n = 245, R² = .49 (NASH2012) | That improving these causes flow; direction of causation unresolved | Moderate |
| 3 | Live filter sliders beat one-shot commands | Two N = 18 lab studies on database queries; DQ faster in 4 of 5 tasks, e.g. 58.8 s vs 189.9 s (WILLIAMSON1992; AHLBERG1992) | Transfer to selecting notes by duration, pitch and velocity | Moderate |
| 4 | Keyboard paths must be taught, not just offered | Hotkey use 28.9% control vs 66–73% with feedback (N = 42); 94–99% with ExposeHK (N = 36) (GROSSMAN2007; MALACRIA2013) | That musicians in this editor will behave the same; no music-specific study | Strong (adoption) / Needs user testing (here) |
| 5 | Held modes beat latched modes | Fewer mode errors and faster with a sustained pedal, N = 24 and N = 15, vi text editing (SELLEN1992) | That Rapid mode and W2 edit modes will produce mode errors at a similar rate | Strong (effect) / Moderate (transfer) |
| 6 | Interruptions inside a unit are costly | Stress up from 6.92 to 9.46 and 9.13 (N = 48); annoyance down 56% at boundaries (N = 16) (MARK2008; ADAMCZYK2004) | That the musical edit–audition unit is the relevant "unit" | Moderate |
| 7 | Audition start should be tens of ms | 10 ms bound is a position paper with no cited study; 1 ms jitter has psychoacoustic support; Nash's 25 ms is a heuristic (WESSEL2001; NASH2014-CH) | Any specific budget for click-to-hear in an editor; no study exists | Our judgement |
| 8 | Analysis latency over 500 ms hurts exploration | Added 500 ms reduced interaction rate, coverage and insight, with order effects; abstract-level, N unconfirmed (LIU2014) | Same effect for local voice re-solve | Moderate |
| 9 | Variants make experimentation cheap | Creators keep alternatives ad hoc (79% comment out, 72% duplicate; N = 60) (KERY2017); tools evaluated with N = 3, 10, 18, mostly qualitative | That variants improve outcomes; no controlled evidence anywhere | Needs user testing |
| 10 | Steerable automation beats suggest/accept | Steering raised controllability 3.5 → 5.9 with no effort increase, N = 21 novices generating (LOUIE2020) | Experts correcting analysis output; untested | Moderate / Needs user testing |
| 11 | Explanations raise blind acceptance | About 1,626 MTurk participants, single-answer classification and reasoning tasks (BANSAL2021) | Ambiguous voice assignment where several answers are defensible | Moderate |
| 12 | Pre-filled suggestions reduce expert initiative | N = 18 clinicians, abstract-level (LEVY2021) | Musicians reviewing pre-assigned voices or a flag queue | Moderate |
| 13 | Modifiable output increases algorithm use | Forecasting experiments (DIETVORST2018, unverified details) | Toggling notes in or out of a proposal before commit | Moderate |
| 14 | Percentages are the wrong format | Confidence calibrates trust but not accuracy (ZHANG2020, abstract); networks overconfident (GUO2017, K); discrete formats help transit decisions (KAY2016, FERNANDES2018, K) | Coarse regional ambiguity markers in a piano roll | Moderate |
| 15 | A flag queue invites omission errors and alert fatigue | Frameworks (PARASURAMAN2010); code-analysis and clinical analogues (JOHNSON2013, SADOWSKI2018, ANCKER2017), all K | A suspicious-notes queue in this editor; Dave's V4 simulation found high precision if allowed to be empty | Moderate / Needs user testing |
| 16 | Correct-a-draft-with-feedback is the right model | System papers (Tony, ISSE); Tony figures unavailable; ISSE results K (MAUCH2015; BRYAN2014) | That the same loop suits voice ownership correction | Our judgement |
| 17 | Voice should be a label, not a track | Composers' representations are personal (small qualitative N, GARCIA2014-PC); CDN hidden dependencies and flow fission are analytic (NASH2015; NASH2014-CH) | The specific architecture: one note store, ownership as a claim on note ids, tracks at export | Our judgement |
| 18 | Overview helps | Preferred but not faster (HORNBAEK2002, K; COCKBURN2009, K) | That an overview strip speeds review | Moderate (orientation only) |
| 19 | Colour must be redundant | About 8% of males of European ancestry have red-green CVD (BIRCH2012, K) | Which palette and redundant cue work on a dense piano roll | Strong (need) / Needs user testing (design) |
| 20 | Selection should be a first-class object | Frameworks only (BEAUDOUIN2000; BEAUDOUIN-MACKAY2000); software precedent in `03-interaction-pattern-catalogue.md` | Selection history, restore-on-undo, saved live vs frozen selections | Our judgement |

## Gaps in the literature

- **No user study of a voice-separation or MIDI-reconstruction editor** was found. Voice-separation papers evaluate algorithms only. Every interaction implication in this review is transferred from trackers and sequencers, text editing, image editing, programming, visual analytics, clinical annotation or code review.
- **No study of expert correction of algorithmic music analysis.** Cococo, AI Song Contest and Wekinator involve generating or mapping, mostly with novices. The decision-aid experiments (Bansal, Zhang, Buçinca, Levy) use tasks with one right answer, whereas voice assignment is often ambiguous.
- **No direct comparison of a review queue, inline markers and steerable re-solve** for correcting algorithmic music analysis. This is an opening for Dave's own A/B evaluation.
- **No study of mode errors in music editors** and **no shortcut-adoption study in music software**; Nash's tracker evidence is observational.
- **No study of audition latency or interruption effects on musical flow**, and none of perceived latency for click-to-hear in a non-performative editor.
- **No music-editing study of variants or branching history**, and no controlled study anywhere showing variants improve outcome quality.
- **No CDN study of a piano-roll MIDI-cleanup or voice-separation tool**; numeric CDN profiles appear only in figures not read.
- **No rigorous piano-roll vs staff-notation readability or error-detection comparison.**
- **No study of per-note algorithmic confidence display in a music editor**; McCormack et al. concerns live improvisation and engagement.
- **No user study of a musical motif-search or similarity-search UI** with false-positive review.
- **No CST study of transcription or reconstruction editors**, and no empirical comparison of programmable (CAC-style) vs suggestion-style assistance.
- **Unretrieved figures:** Tony 2015 timing and accuracy (do not cite numbers); ISSE study N and metrics; Lane et al. 2005 percentages; marking-menu error rates; CommandMaps results; Liu & Heer N; Zhang 2020, Kocielnik 2019, Poursabzi-Sangdeh 2021, Cai 2019, Hornbæk 2002, Johnson 2013, Sadowski 2018, Gajos 2008 and Frich 2019 details.
- **Not fetched at all:** Nash's ICMC 2011 paper, Mark, Gonzalez & Harris (CHI 2005), the Polyphony study's findings, InkSplorer, Mackay's co-adaptation and generative-theory papers in full, Kery & Myers 2017, Nancel & Cockburn 2014's abstract, Deruty et al.
- **Could not be identified:** the "Hu & Dannenberg" and "Wang et al. interactive score following" works named in the brief, and a specific Pardo paper on user-guided separation. They are not cited.

## Venue and citation corrections found by the researchers

- **Terry et al., Parallel Pies, is CHI 2004** (pp. 711–718), not CHI 2008 as the brief suggested ([TERRY2004](https://doi.org/10.1145/985692.985782)).
- **Remy et al., "Evaluating creativity support tools in HCI research", is DIS 2020**, not CHI 2020 ([REMY2020](https://doi.org/10.1145/3357236.3395474)).
- **Garcia et al., "Structured observation with polyphony", is DIS 2014**, not CHI ([GARCIA2014-POLY](https://doi.org/10.1145/2598510.2598512)).
- **Garcia et al. 2012 DOI conflict:** 10.1145/2207676.2208316 (bibtex record, lit_flow) vs 10.1145/2207676.2208318 (prior knowledge, lit_mixed). Resolve before citing.
- **Nash 2015 "The Cognitive Dimensions of Music Notations"**: TENOR 2015 is inferred from a search listing; the PDF gives only the year.
- **Annett et al. 2014**: Graphics Interface 2014 is inferred from the PDF file name.
- **Wessel & Wright** exists in two versions: NIME-01 (a CHI 2001 workshop; arXiv copy read) and a revised *Computer Music Journal* 26(3) article (2002); the CMJ pages and DOI are unverified.
- **Cockburn et al., "Supporting Novice to Expert Transitions"**, *ACM Computing Surveys* 47(2), is dated 2014 or 2015 in different listings.
- **Dynamic queries:** Williamson & Shneiderman is SIGIR '92 (HomeFinder); Ahlberg, Williamson & Shneiderman is CHI '92 (periodic table); Ahlberg & Shneiderman is CHI '94 (FilmFinder, visual information seeking). They are three different papers.
- **Tony** is TENOR 2015 (Paris), pp. 23–30, DOI 10.5281/zenodo.1289636; only the abstract was readable.
- **DOIs taken from search listings rather than the paper:** Grossman et al. 2007 (OpenAlex), Beaudouin-Lafon 2000; **DOIs from prior knowledge only:** Adamczyk & Bailey 2004, Levy et al. 2021, Bryan et al. 2014 (ISSE). Check all five.
- **Deruty et al.** is listed in the notes under both CHI 2022 and TISMIR 2022; the venue is unresolved.

## Conclusion

The literature does not say "add more tools" and it does not say "add more AI". It says the musician's ear is the verification instrument, and that everything which delays, interrupts or obscures the act of hearing a precise subset of notes (a slow playback start, a latched mode, a selection that vanishes after each verb, a colour that disappears on selection, a percentage that invites approval instead of listening) taxes the loop where expertise lives. The best-controlled evidence in this review is about generic mechanics (held modes, taught shortcuts, live filters, interruption timing), while the music-specific evidence is either descriptive (Nash), qualitative (Garcia, Tony, ISSE) or about novices generating music (Cococo). That gap is Dave's opportunity: with logging already natural to the app, he can produce the first measured study of a voice-separation editor, starting with edit–audition cycle time, hotkey share and mode-error counts, as set out in `11-usability-testing-protocol.md`.
