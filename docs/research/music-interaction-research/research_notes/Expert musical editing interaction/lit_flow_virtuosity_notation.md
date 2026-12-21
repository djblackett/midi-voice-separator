# Academic foundations of expert musical interaction, creative flow and notation design (for a piano-roll MIDI reconstruction / voice-separation editor)

Researched 2026-12-21. The tags used throughout are:
- **[EMPIRICAL]**: study design, N, measure and effect are given where the source reported them.
- **[THEORY]**: a theoretical framework or model.
- **[SPEC-REC]**: a speculative design recommendation. It is either the source's own heuristic, not tested as such, or my inference.
- **[UNVERIFIED-THIS-SESSION]**: the bibliographic details come from my prior knowledge and were not fetched in this session. Check them before publishing.

The developer's four design assumptions are labelled A–D throughout:
- **A:** more interaction primitives beat more automation.
- **B:** a mouse-driven piano roll plus a toolbar is the right primary interface.
- **C:** non-destructive preview plus undo is enough to make experimentation cheap.
- **D:** separate tracks are the right representation of voices.

---

## Q1. Nash & Blackwell: virtuosity, flow, liveness and the reViSiT tracker studies. What was measured and found?

### Takeaway
The strongest music-specific evidence comes from one large study: a 2-year logging, survey and video study of more than 1,000 tracker and sequencer users. In it, experts edited in short bursts and auditioned very often:
- **Editing episode between auditions:** a median of 13.2 s for experts against 67.2 s for novices.
- **Edits per audition:** a median of 2.36 for experts against 5.44 for novices.

Three notation properties best predicted self-reported flow: visibility, progressive evaluation (audibility) and consistency. Six to eight cognitive dimensions together explained about 48% of the variance in flow. Nash's design heuristics follow from this work, but they are recommendations and were not tested as interventions. They are: keyboard-driven recall, rapid edit–audition, low-level primitives, modeless input with the primary notation always in view, and secondary notation.

### Cited Findings
**The overall study**
- [EMPIRICAL] Nash's PhD thesis, "Supporting virtuosity and flow in computer music" (University of Cambridge), covers the following:
  - Interaction data from more than 1,000 sequencer and tracker users, recorded over 2 years.
  - A detailed video study of one professional tracker composer.
  - A psychometric survey of flow in the use of digital music notation.
  - The thesis argues for shifting the design goal "from usability to virtuosity". It studies soundtracking, a text-based, keyboard-driven environment with a rapid edit–audition cycle. — [Cambridge repository 1810/244047](https://www.repository.cam.ac.uk/handle/1810/244047?show=full)
- Bibliographic details for the main empirical paper: Nash, C. & Blackwell, A. F. (2012), "Liveness and Flow in Notation Use", *Proc. NIME 2012*, Ann Arbor, pp. 76–81, DOI 10.5281/zenodo.1180547. — [NIME proceedings page](https://nime.org/proc/nime2012_nash/)

**Logging, video and playback analysis**
- [EMPIRICAL] Logging and sample:
  - The logs recorded program events, user activity and screen layout. For the tracker (reViSiT), they also captured internal state, including data changes between auditions.
  - The playback analysis covered 1,195 sessions from 175 tracker and sequencer users, using the first 30 minutes of each session.
  - The video study followed one professional tracker-based film composer over a 5-hour session.
  - Total logged hours are not reported. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)
- [EMPIRICAL] Playback episode lengths:
  - Tracker playback episodes had a median length of 1.84 s, roughly a beat to a bar at 120 bpm.
  - Sequencer playback lengths clustered at 2, 4 and 8 s (1, 2 and 4 bars), and at 10–90 s in projects that used timecode.
  - Sequencer users often set an audition length and then kept it for long periods. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)
- [EMPIRICAL] Experts against novices (see the table below). Experts played back more often, including after small edits. The paper reports only medians and modes, with no inferential test. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)

| Measure (medians) | Experts | Novices |
|---|---|---|
| Editing episode between auditions | 13.2 s (mode 17.1 s, n = 574) | 67.2 s (mode 155.8 s, n = 548) |
| Edits between auditions | 2.36 | 5.44 |
| Total data changes between auditions | 4.00 | 5.70 |

**Keyboard use**
- [EMPIRICAL, qualitative] Trackers are controlled almost entirely from the QWERTY keyboard, and they offer many shortcuts and macros. The composer's observed workflow relied on F7 (Play from Cursor) and F8 (Stop). The paper gives no shortcut-frequency counts. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)

**Flow survey**
- [EMPIRICAL] The flow survey linked cognitive dimensions to flow components:
  - The correlation matrix used n = 245 respondents. The regression used 423 observations: R² = .492, adjusted R² = .483, p < .001.
  - Visibility, progressive evaluation and consistency were the three highly significant predictors in the regression.
  - The table below lists the reported correlations.
  - Group sizes: trackers 50, linear sequencers 112, loop- or pattern-based sequencers 68.
  - Linear sequencers scored lower than loop/pattern sequencers and trackers on provisionality, premature commitment and progressive evaluation. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)

| Dimension | Flow component | r |
|---|---|---|
| Progressive evaluation | Intrinsic reward | .57 |
| Visibility | Flow overall | .53 |
| Visibility | Intrinsic reward | .54 |
| Visibility | Sense of control | .54 |
| Visibility | Action–awareness merging | .47 |
| Virtuosity | Challenge–skill balance | .48 |

**Sequencer architecture**
- [EMPIRICAL / THEORY] Sequencers spread work across several sub-devices (arrange view, piano roll, score), often in separate floating windows. Trackers use a single editing context showing about 4 bars. The paper rates visual editing in sequencer sub-devices as having much lower liveness than recording. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)

**Systems of Musical Flow model and liveness**
- [THEORY] The Systems of Musical Flow model treats creative experience as closed feedback loops between the user, the domain (sound) and the notation.
  - It identifies two paradigms: recording (performance → transcription → visualisation) and composition (manipulation → realisation → audition).
  - Applied to a DAW, the model finds that no interaction involving the user, a notation and the domain goes beyond liveness Level 2.
  - It names "flow congestion" and "flow fission", which arise when attention is divided across several sub-devices.
  - Source: Nash, C. & Blackwell, A. F. (2014), "Flow of Creative Interaction with Digital Music Notations", in Collins, Kapralos & Tessler (eds), *The Oxford Handbook of Interactive Audio*, OUP, DOI 10.1093/oxfordhb/9780199797226.013.023. — [UWE repository full text](https://uwe-repository.worktribe.com/OutputFile/817284)
- [THEORY] Liveness levels, after Tanimoto. The 2012 paper gives the following list. The 2014 chapter relabels Levels 2–4 as executable, edit-triggered and stream-driven. — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf); [Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284)
  - Level 1, informative.
  - Level 2, significant: an executable specification of the product.
  - Level 3, responsive: editing triggers feedback. Tracker edit–audition cycles approach this level.
  - Level 4, live: continuous coupling to the product, as in real-time performance capture.

**Design heuristics for virtuosity** [SPEC-REC: the authors' heuristics, broadly supported by the study's correlations but not tested as interventions]
1. Support learning, memorisation and prediction ("recall rather than recognition").
2. Support rapid feedback cycles:
   - about 100 ms for basic control feedback;
   - about 1 s for complex operations;
   - focus is lost after about 10 s;
   - real-time audio should stay under about 25 ms;
   - visual and audio feedback should be synchronised.
3. Minimise musical abstractions and metaphors. Favour low-level primitives that users can layer ("soft mastery").
4. Keep output consistent and input focused and modeless. Use stable layouts with the primary notation always in view, and avoid floating windows and split interfaces.
5. Support informal interaction and secondary notation.
6. Aim for "low threshold, high ceiling, wide walls". — [Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284)

**Manhattan**
- [THEORY / SYSTEM] Nash, C. (2014), "Manhattan: End-User Programming for Music", *Proc. NIME 2014*, London, pp. 221–226, DOI 10.5281/zenodo.1178891. Manhattan adds spreadsheet-style formulas to a grid or tracker sequencer: variables, arrays, loops, goto and if-then-else. The aim is to bridge MIDI sequencing and generative composition. It was evaluated with the cognitive dimensions framework plus "early feedback" from artists; no N or quantitative results appear on the proceedings page. — [NIME 2014 page](https://nime.org/proc/nime2014_cnash/)

### Inferences
- Edit–audition cadence is the headline metric for a reconstruction editor. Experts audition every few edits, roughly every 13 s, and each audition covers about a bar.
  - The editor should instrument and optimise this loop: time from a selection or extraction action to hearing the result.
  - One-key "audition the current selection, or the current voice in context" should be a first-class action.
  - [SPEC-REC]
- Challenges assumption B: the strongest flow evidence comes from keyboard-centric, single-view trackers. Nash explicitly says piano-roll part editors are "not always optimised for rapid entry and auditioning". A mouse-plus-toolbar piano roll is the archetype his data rate as lower-liveness.
- Challenges assumption D: separate track windows or lanes risk the "flow fission" Nash describes. Visibility, the strongest flow correlate, suffers when a voice's notes are spread across track lanes.
- Partly supports assumption A: heuristic 3 (low-level, layerable primitives) supports primitives over opaque automation. But the regression's predictors are visibility, audibility and consistency, not the size of the primitive vocabulary.

### Gaps
- I could not access the full text of the ICMC 2011 paper "Tracking virtuosity and flow in computer music". Its exact bibliographic details and any additional numbers are unverified.
- The total logged hours and per-user shortcut frequencies were not found in the sources I read. The thesis may contain them.
- The expert/novice comparison is descriptive, using medians with no reported significance test. "Expert" was presumably self-reported; I did not confirm how it was classified.
- The flow survey is correlational and cross-sectional. The direction of causation (do good notations cause flow, or do experienced users rate tools more favourably?) is unresolved.

---

## Q2. Cognitive Dimensions of Notations (CDN) and its applications to music software

### Takeaway
CDN is a discussion vocabulary for analysing notations, not a predictive theory. Nash's 16-dimension musical adaptation, with a Likert questionnaire tied to flow, is the most directly reusable instrument. For the editor, the dimensions that matter most are:
- viscosity and premature commitment, because voice assignment must be cheap to revise;
- hidden dependencies and juxtaposability, because voices relate to each other;
- provisionality, because users need to sketch uncertain assignments;
- progressive evaluation, which here means audibility.

### Cited Findings
- [THEORY] Nash's 16 dimensions adapted for music, each with a survey question:
  - visibility; juxtaposability; hidden dependencies; hard mental operations; progressive evaluation (audibility/liveness); conciseness/diffuseness; provisionality; secondary notation; consistency; viscosity; role expressiveness; premature commitment; error proneness; closeness of mapping; abstraction management; virtuosity/learnability.
  - Each is turned into a Likert statement, and mean responses give a "dimensional profile".
  - Nash notes that some hard mental operations can support flow, as challenge.
  - Source: Nash, C. (2015), "The Cognitive Dimensions of Music Notations", *Proc. TENOR 2015*. The venue is inferred from the search listing; the PDF text gives only the year. — [UWE full text](https://uwe-repository.worktribe.com/OutputFile/834139); [record](https://uwe-repository.worktribe.com/output/834132)
- [EMPIRICAL] The same paper reports a sequencer survey (n = 245) profiling dimensions and flow. Visibility, progressive evaluation and consistency supported flow. Virtuosity, abstraction management, viscosity, premature commitment and role expressiveness were also important. — [UWE full text](https://uwe-repository.worktribe.com/OutputFile/834139)
- [THEORY / analytic] Nash's analytic claims about specific tools:
  - Piano roll and part editors show more detail than arrange views but only a partial view of the work. They are not always optimised for rapid entry and auditioning, which limits provisionality.
  - Loop- and pattern-based tools reduce premature commitment and give higher liveness than linear timelines.
  - The arrange window disperses musical data across views.
  - DAWs support provisionality through undo and overdub, but offline part editors are "not always optimised for rapid exploration". — [UWE full text](https://uwe-repository.worktribe.com/OutputFile/834139)
- [EMPIRICAL, small] Blackwell, Green & Nunn (2000), "Cognitive Dimensions and Musical Notation Systems", ICMC 2000 Workshop on Notation and Music Information Retrieval, Berlin. They report a CD questionnaire with N = 16: 8 programmers and 8 music academics. The music academics were more productive at reflecting on possible changes to their tools, and the dimension descriptions were "mostly acceptably clear". — [Blackwell PDF](https://www.cl.cam.ac.uk/~afb21/publications/icmc.pdf)
- [THEORY / expert review, no users] Bellingham, Holland & Mulholland (2014), "A Cognitive Dimensions analysis of interaction design for algorithmic composition software", *PPIG 2014*, University of Sussex. The tools reviewed included Max, Pure Data, SuperCollider, ChucK, Tidal, Noatikl and Wolfram Tones. The findings:
  - Premature commitment "works against composition", because most tools only allow links between entities that already exist.
  - Hidden dependencies (variables, sends and returns, abstractions) raise search costs and error rates.
  - There is "clear room" for structurally aware software with more provisionality. — [PPIG 2014 PDF](https://ppig.org/files/2014-PPIG-25th-Bellingham.pdf)
- [SPEC-REC] Bellingham et al.'s recommendations:
  - Show repeated sections as linked blocks, so one edit propagates to every instance.
  - Separate the attributes shared by repeated sections from those specific to each instance.
  - Provide a sketching layer with placeholders for undecided elements.
  - Support provisional choices (ranges, random selection) without heavy planning.
  - Make dependencies visible with secondary notation (colour, labels).
  - Treat linear, cyclic and tacit time as design issues. — [PPIG 2014 PDF](https://ppig.org/files/2014-PPIG-25th-Bellingham.pdf)
- [THEORY] [UNVERIFIED-THIS-SESSION] The canonical framework is Green, T. R. G. & Petre, M. (1996), "Usability analysis of visual programming environments: a 'cognitive dimensions' framework", *Journal of Visual Languages & Computing* 7(2):131–174, DOI 10.1006/jvlc.1996.0009. — [DOI](https://doi.org/10.1006/jvlc.1996.0009)
- [THEORY] [UNVERIFIED-THIS-SESSION] Blackwell, A. & Collins, N. (2005), "The programming language as a musical instrument", *PPIG 2005*. It applies CDN to live-coding languages (for example ChucK and SuperCollider) and argues that live coding trades some dimensions, such as abstraction, for liveness. — [PPIG paper index](https://ppig.org/papers/)

### Inferences
- [SPEC-REC] A provisional voice assignment is a CDN provisionality feature. It means "this note is probably soprano, but tentative" or "unassigned".
  - It directly addresses premature commitment: the user is otherwise forced to decide a voice before hearing it in context.
  - It also addresses viscosity, because reassigning a whole phrase should cost one action, not per-note drags.
- [SPEC-REC] Bellingham's linked-block recommendation maps onto pattern discovery. Recurring motifs could be reified as linked instances, so that one voice assignment or correction propagates across repeats.
  - This is structural automation, and it partly challenges assumption A: some automation (propagation) reduces viscosity more than more primitives would.
- [SPEC-REC] Nash's CDN questionnaire could be used directly as an evaluation instrument for the editor. Dimension profiles could be compared against his reported sequencer and tracker baselines.
- Challenges assumption D: hidden dependencies and juxtaposability argue against putting voices in separate tracks. Relationships such as voice crossing, unisons, shared notes and doublings become invisible when each voice lives in its own lane.

### Gaps
- No per-tool numeric CDN profile values were available in the text I read (they appear only in figures).
- I found no CDN study of a piano-roll MIDI-cleanup or voice-separation tool specifically.

---

## Q3. Flow theory and interruption research relevant to edit–audition cycles

### Takeaway
Flow is operationalised in music HCI mainly through psychometric scales (Nash's 9-component survey). Interruption research consistently shows that interruptions raise stress, frustration and effort even when task time does not suffer. Interruptions at coarse task boundaries are less costly than mid-unit interruptions. The design consequence: modal dialogs, rendering waits and context switches should land, if at all, between edit–audition units, never inside one.

### Cited Findings
- [THEORY] [UNVERIFIED-THIS-SESSION] Csikszentmihalyi, M. (1990), *Flow: The Psychology of Optimal Experience*, Harper & Row. Flow components include challenge–skill balance, clear goals, unambiguous feedback, action–awareness merging, sense of control and intrinsic reward. Nash's survey operationalised nine such components. — [Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf) (for the operationalisation)
- [EMPIRICAL] Nash & Blackwell found that progressive evaluation correlated r = .57 with intrinsic reward, and that virtuosity correlated r = .48 with challenge–skill balance (n = 245). — [Nash & Blackwell 2012 PDF](https://nime.org/proceedings/2012/nime2012_217.pdf)
- [EMPIRICAL] Mark, Gudith & Klocke (2008), "The Cost of Interrupted Work: More Speed and Stress", *CHI 2008*, pp. 107–110.
  - Design: N = 48; within-subjects interruption context (none, same-context, different-context) × between-subjects medium (phone or IM); a simulated email task.
  - Interrupted participants finished faster: 20.31 and 20.60 min against 22.77 min at baseline, F(2,77.98) = 3.36, p < .05. Error rates did not change.
  - The other results are in the table below. Speed was bought at a subjective cost. — [Mark et al. 2008 PDF](https://interruptions.net/literature/Mark-CHI08.pdf)

| Measure (1–20 scale) | Baseline | Same context | Different context | Test |
|---|---|---|---|---|
| Stress | 6.92 | 9.46 | 9.13 | F(2,92) = 12.15, p < .001 |
| Frustration | 4.73 | 6.63 | 6.48 | p < .007 |
| Effort | 9.50 | 11.04 | 11.52 | p < .001 |
| Mental workload | 10.02 | 10.83 | 11.50 | p < .03 |

- [EMPIRICAL] Adamczyk & Bailey (2004), "If Not Now, When? The Effects of Interruption at Different Moments Within Task Execution", *CHI 2004*, pp. 271–278.
  - Design: N = 16; within-subjects; 3 task types × 4 interruption timings (presumed best, presumed worst, random, none).
  - Interrupting at the presumed-best moments, between well-agreed task units, reduced the following compared with presumed-worst moments:
    - annoyance, by 56% (F(3,12) = 10.53, p = .001);
    - frustration, by 49%;
    - time pressure, by 55%.
  - Perceived respect was 43% higher at the best moments.
  - Resumption lag showed no significant effect. — [Adamczyk & Bailey 2004 PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf)
- [THEORY] [UNVERIFIED-THIS-SESSION] Altmann, E. M. & Trafton, J. G. (2002), "Memory for goals: an activation-based model", *Cognitive Science* 26(1):39–83, DOI 10.1207/s15516709cog2601_2. Suspended goals decay. Resumption depends on rehearsal and on environmental cues present at the moment of interruption, which predicts the "resumption lag". — [DOI](https://doi.org/10.1207/s15516709cog2601_2)

### Inferences
- [SPEC-REC] Treat the edit–audition unit (a median of about 13 s for experts) as atomic.
  - No modal confirmation dialogs or progress modals inside it.
  - Long analyses, such as re-running voice separation, should run asynchronously and report at a unit boundary.
  - Following Altmann & Trafton, leave visible resumption cues: the last selection, the last auditioned region and a "where was I" marker.
- [SPEC-REC] Mark et al.'s finding (faster but more stressed) warns that task-time metrics alone will not reveal flow costs. Evaluate the editor with NASA-TLX-style stress and frustration measures and with a flow scale, not only completion time.
- Challenges assumption C: undo does not repair interruption costs. If previewing an alternative requires a modal step or a wait, experimentation stays costly even when it is fully reversible.

### Gaps
- I found no study that directly measures the effect of audition latency, or interruptions, on musical flow.
- Mark, Gonzalez & Harris's field work on work fragmentation (CHI 2005) was not fetched in this session.

---

## Q4. Expert performance, skill acquisition, and novice-to-expert transitions (hotkeys, marking menus, CommandMaps, ExposeHK)

### Takeaway
Users do not migrate to faster modalities on their own. With conventional menus or toolbars and tooltips, many never use hotkeys. Grossman et al. found that 7 of 14 control participants used hotkeys 0% of the time. Interventions that make the expert path the visible, low-cost path raise adoption dramatically:
- audio feedback, or disabling the menu command: about 67–73% hotkey use against 29%;
- ExposeHK (hold a modifier to reveal the shortcuts on the toolbar): 94–99% hotkey use.

A toolbar-first design therefore needs deliberate, empirically grounded scaffolding toward keyboard use, or it will cap users at novice speed.

### Cited Findings
- [EMPIRICAL] Grossman, Dragicevic & Balakrishnan (2007), "Strategies for Accelerating On-line Learning of Hotkeys", *CHI 2007*, pp. 1591–1600, DOI 10.1145/1240624.1240865 (DOI from the OpenAlex search listing).
  - Main experiment: N = 42, between-subjects (control, audio feedback, disabled menu item); 14 commands with Zipfian frequency; 12 blocks of 60 trials.
  - Results are in the table below. Hotkey use differed by technique (F(2,82) = 47.0, p < .0001).
  - 7 of 14 control participants never used hotkeys.
  - A pilot (N = 5) found visual feedback worst, at 50%. — [Grossman et al. 2007 PDF](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf)

| Measure | Control | Audio feedback | Disabled menu item |
|---|---|---|---|
| Hotkey use | 28.9% | 66.6% | 72.8% |
| Completion time | 2.93 s | 2.62 s | 2.55 s |

- [EMPIRICAL] Malacria, Bailly, Harrison, Cockburn & Gutwin (2013), "Promoting Hotkey Use through Rehearsal with ExposeHK", *CHI 2013*, DOI 10.1145/2470654.2470735.
  - Toolbar study (N = 36, within-subjects): hotkey use was 94% with ExposeHK, 50% with audio feedback and 35% with tooltips. More than 81% of first-block selections already used hotkeys. Hotkey selections took 2.74 s against 4.16 s for pointing, with no error-rate penalty.
  - Menu study: hotkey use was 99% with ExposeHK against 64% with audio.
  - Ribbon study (N = 18): ExposeHK became about 30% faster than pointing by the final block. — [ExposeHK PDF](https://core.ac.uk/download/162998396.pdf)
- [THEORY / survey] Cockburn, Gutwin, Scarr & Malacria (2014/2015), "Supporting Novice to Expert Transitions in User Interfaces", *ACM Computing Surveys* 47(2), DOI 10.1145/2659796. It organises performance improvement into four domains:
  - intramodal (practice within one method);
  - intermodal (switching to a method with a higher ceiling, for example menus to hotkeys);
  - vocabulary extension (learning more commands);
  - task mapping (better strategies).
  - It notes that expert features often go unused. — [Springer Professional abstract page](https://www.springerprofessional.de/doi/10.1145/2659796)
- [THEORY] Scarr, Cockburn, Gutwin & Quinn (2011), "Dips and ceilings: understanding and supporting transitions to expertise in user interfaces", *CHI 2011*, DOI 10.1145/1978942.1979348. ExposeHK's authors credit it with the "performance dip": switching to a new, faster modality first makes users slower, which deters the switch. [UNVERIFIED-THIS-SESSION for the details of its content] — [researchr record](https://researchr.org/publication/ScarrCGQ11); [ExposeHK paper citing it](https://core.ac.uk/download/162998396.pdf)
- [EMPIRICAL, cited] Malacria et al. cite Card et al.'s observation that one user showed no automaticity after 1,100 repetitions of a text-editing task, so repetition alone is not always enough. — [ExposeHK PDF](https://core.ac.uk/download/162998396.pdf)
- [EMPIRICAL] [UNVERIFIED-THIS-SESSION for details] Lane, Napier, Peres & Sándor (2005), "Hidden costs of graphical user interfaces: failure to make the transition from menus and icon toolbars to keyboard shortcuts", *International Journal of Human-Computer Interaction* 18(2):133–144. Experienced users of Microsoft Office largely kept using menus and icon toolbars rather than adopting faster keyboard shortcuts. I did not retrieve its exact percentages in this session. — [dblp record](https://dblp.uni-trier.de/rec/journals/ijhci/LaneNPS05.html)
- [THEORY] [UNVERIFIED-THIS-SESSION] Ericsson, Krampe & Tesch-Römer (1993), "The role of deliberate practice in the acquisition of expert performance", *Psychological Review* 100(3):363–406, DOI 10.1037/0033-295X.100.3.363. Expertise comes from extended, effortful practice with feedback. Fitts & Posner (1967), *Human Performance* (Brooks/Cole), describe three stages: cognitive, associative and autonomous. — [DOI](https://doi.org/10.1037/0033-295X.100.3.363)
- [EMPIRICAL] [UNVERIFIED-THIS-SESSION] Kurtenbach & Buxton:
  - (1993) "The limits of expert performance using hierarchic marking menus", *INTERCHI '93*, DOI 10.1145/169059.169426.
  - (1994) "User learning and performance with marking menus", *CHI '94*, DOI 10.1145/191666.191759.
  - Marking menus let novices press and wait to see the menu, while experts make the same stroke ("mark") without waiting, so novice practice rehearses the expert action. Accuracy limits depend on breadth × depth. I did not re-verify the exact error rates in this session. — [DOI 1993](https://doi.org/10.1145/169059.169426); [DOI 1994](https://doi.org/10.1145/191666.191759)
- [EMPIRICAL] [UNVERIFIED-THIS-SESSION] Scarr, Cockburn, Gutwin & Bunt (2012), "Improving command selection with CommandMaps", *CHI 2012*. A spatially stable, flat command layout that is revealed by modifier key outperformed ribbons for experienced users. Exact figures and DOI were not verified in this session. — [search pointer: ExposeHK paper's related work](https://core.ac.uk/download/162998396.pdf)

### Inferences
- Challenges assumption B. A mouse-plus-toolbar primary interface is exactly the condition in which users plateau. Lane et al. and Grossman's control group show this. The rehearsal principle (Kurtenbach & Buxton; Malacria et al.) suggests:
  - [SPEC-REC] Hold a modifier, for example Alt, to overlay each toolbar button with its key (ExposeHK-style).
  - Make every toolbar action a labelled rehearsal of its keystroke.
  - Use a spatially stable command map for the selection and filter vocabulary.
  - Consider "cost" nudges, such as a short delay on mouse-invoked frequent commands. Grossman's pilot tested a delay condition; it reached 59.1% hotkey use against 57.1% for the control, so this is a weak lever.
- Partly challenges assumption A. Adding more primitives expands the vocabulary-extension burden (Cockburn et al.). Every new filter or refinement must be discoverable and rehearsable, or experts will never reach it. A smaller, composable, keyboard-addressable primitive set may outperform a large toolbar of special-purpose refinements.
- [SPEC-REC] Nash's tracker data (experts' edits clustered in about 13 s bursts) plus the hotkey literature imply that audition, the voice assignment keys (for example 1–4 for S, A, T, B) and the selection-growth keys should be single-keystroke from day one.

### Gaps
- Exact Lane et al. (2005) numbers, the marking-menu error rates and the CommandMaps results were not verified in this session.
- I found no study of shortcut adoption specific to music software. Nash's tracker evidence is the closest, and it is observational.

---

## Q5. Direct manipulation, instrumental interaction, and "immediate connection"

### Takeaway
The original direct-manipulation account is a theory, not an experimental result. Its key properties: continuous representation of the objects of interest; physical actions instead of syntax; and rapid, incremental, reversible operations whose effects are immediately visible (Shneiderman). Hutchins, Hollan and Norman added the gulfs of execution and evaluation. Beaudouin-Lafon's instrumental interaction makes these properties analysable, through degree of indirection, degree of integration and degree of compatibility, and it shows that toolbars, palettes and modes add indirection. Reification turns commands and selections into first-class objects; it is the principle a reconstruction editor most needs.

### Cited Findings
- [THEORY] Beaudouin-Lafon, M. (2000), "Instrumental Interaction: An Interaction Model for Designing Post-WIMP User Interfaces", *CHI 2000*, The Hague, DOI 10.1145/332040.332473 (DOI from a search listing).
  - **Instruments** mediate between the user and domain objects, with reaction, transduction and feedback.
  - **Degree of indirection** combines spatial offset and temporal offset.
  - **Degree of integration** is the ratio of the instrument's degrees of freedom to the input device's.
  - **Degree of compatibility** is how closely the user's action resembles the object's response. Dragging scores high; typing numbers scores very low.
  - **Reification** turns concepts into objects.
  - **Meta-instruments** are menus, palettes and toolboxes.
  - Claims:
    - Temporal activation is what is traditionally called a mode; it needs an explicit action, which makes it slower and less direct.
    - Toolbars and palettes are meta-instruments that "slow down interaction" and shift attention back and forth.
    - Contextual menus beat toolbars on spatial offset.
    - Property inspectors reduce temporal indirection compared with dialogs.
    - WIMP shortcuts are "hidden and inconsistent", which hinders the move to expert use. — [Beaudouin-Lafon 2000 PDF](https://www.lri.fr/~mbl/papers/CHI2000/paper.pdf)
- [THEORY] [UNVERIFIED-THIS-SESSION] Beaudouin-Lafon & Mackay (2000), "Reification, polymorphism and reuse: three principles for designing visual interfaces", *AVI 2000*, DOI 10.1145/345513.345267.
  - **Reification** turns commands into objects.
  - **Polymorphism** means one instrument works on many object types.
  - **Reuse** covers input reuse (repeating commands) and output reuse (reusing results, for example a saved selection). — [DOI](https://doi.org/10.1145/345513.345267)
- [THEORY] [UNVERIFIED-THIS-SESSION] Shneiderman, B. (1983), "Direct manipulation: a step beyond programming languages", *IEEE Computer* 16(8):57–69, DOI 10.1109/MC.1983.1654471. — [DOI](https://doi.org/10.1109/MC.1983.1654471)
- [THEORY] [UNVERIFIED-THIS-SESSION] Hutchins, E. L., Hollan, J. D. & Norman, D. A. (1985), "Direct manipulation interfaces", *Human–Computer Interaction* 1(4):311–338, DOI 10.1207/s15327051hci0104_2. The paper sets out the gulfs of execution and evaluation and the concepts of semantic and articulatory distance. It notes that direct manipulation can be weaker for repetitive or abstract operations. — [DOI](https://doi.org/10.1207/s15327051hci0104_2)
- [SPEC-REC] Victor, B. (2012), "Inventing on Principle" (talk, CUSEC 2012): creators need an "immediate connection" to what they create. This is a design manifesto, not evidence. [UNVERIFIED-THIS-SESSION for the venue]

### Inferences
- [SPEC-REC] Reify selections and voice assignments.
  - A selection made by a filter, for example "notes above C5 in bars 9–16 with velocity above 80", should become a named, re-editable object.
  - The developer's "selection refinements" are then instruments on that object.
  - This addresses Hutchins et al.'s point that direct manipulation is weak for abstract, repetitive operations without abandoning it.
- Supports assumption A in a qualified way. Instruments (primitives) beat opaque automation when they are reified, polymorphic and reusable. A bare toolbar of one-shot commands is the weakest form of that idea.
- Challenges assumption B. Beaudouin-Lafon classifies toolbars as meta-instruments with attention-switching costs, and temporal tool modes (a pencil or select tool chosen from a palette) as the slower form of activation. Spatial activation (contextual handles near the notes) or spring-loaded keys are preferable.
- [SPEC-REC] Degree of compatibility: dragging a note across voices should move it with high compatibility, for example dragging it vertically onto a voice "lane" or colour swatch beside the notes, rather than through a dropdown.

### Gaps
- I found no controlled study comparing instrumental-interaction designs to toolbars for music editing.

---

## Q6. Mode errors, quasimodes and cognitive load

### Takeaway
There is solid experimental evidence that user-maintained (spring-loaded or sustained) modes greatly reduce mode errors and speed up work compared with latching modes, whether the latching mode is entered by key toggle or by a latching pedal. The kinesthetic feedback of holding the mode matters more than visual mode indicators. Every latching tool mode in a piano-roll toolbar (pencil, erase, select, split) is a candidate source of mode errors.

### Cited Findings
- [EMPIRICAL] Sellen, Kurtenbach & Buxton (1992), "The prevention of mode errors through sensory feedback", *Human–Computer Interaction* 7(2):141–164.
  - **Experiment 1** (N = 24: 12 expert vi users, 12 novices; 2 × 2 within-subjects):
    - Conditions: switching mode by keyboard (i/Esc) or by holding a foot pedal, crossed with visual feedback (a pink screen in insert mode) or none.
    - Task: text insertion with a concurrent distractor task.
    - The pedal reduced mode errors: liberal criterion F(1,11) = 20.74, p < .001, ω² = 15.6%.
    - Visual feedback also reduced errors, but less (ω² = 4.8%).
    - The pedal was faster (F(1,11) = 25.85, p < .001), and resumption after the distractor was faster.
  - **Experiment 2** (N = 15 expert vi users): keyboard against sustained pedal against latching pedal.
    - The sustained pedal had the fewest mode errors (conservative criterion F(2,28) = 17.50, p < .0001).
    - Keyboard and latching pedal did not differ significantly on the conservative criterion.
    - The sustained pedal was the fastest (p < .013 against latching).
    - 11 of 15 participants preferred it.
  - The paper's conclusion: kinesthetic feedback from actively holding the mode, not the pedal hardware itself, prevents mode errors. — [Buxton's page for Sellen et al. 1992](https://billbuxton.com/ModeErrors.html)
- [THEORY] [UNVERIFIED-THIS-SESSION] Raskin, J. (2000), *The Humane Interface*, Addison-Wesley. Raskin coined "quasimode" for a mode that exists only while the user holds a control, and argues that interfaces should be modeless or use quasimodes, because habituation defeats mode indicators. Norman, D. A. (1981), "Categorization of action slips", *Psychological Review* 88(1):1–15, DOI 10.1037/0033-295X.88.1.1, classifies mode errors as slips arising from misidentified situations. — [DOI](https://doi.org/10.1037/0033-295X.88.1.1)
- [SPEC-REC] Nash's heuristic 4 asks for focused, modeless input with the primary notation in view. — [Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284)

### Inferences
- Challenges assumption B. A toolbar of latching tools is the "latching pedal or keyboard" condition. [SPEC-REC] Make tool modes spring-loaded:
  - hold a key to draw;
  - hold a key to erase;
  - hold a key to "paint voice N";
  - return to select on release.
- [SPEC-REC] Do not rely on mode indicators alone (status bar text, cursor icons). Sellen et al. found visual feedback the weaker effect, and it helped experts only with the keyboard.
- [SPEC-REC] "Active voice" is itself a mode. "New notes and paint go into Alto" is a latching mode that invites assignment slips. Pair it with a quasimode, such as holding a digit to paint into that voice, and with strong, peripheral, persistent colour coding.

### Gaps
- No study of mode errors in music editors was found.

---

## Q7. Liveness, latency thresholds and audio feedback

### Takeaway
There are three relevant latency regimes:
1. **Gesture to sound in a performative loop:** about 10 ms, with jitter of 1 ms or less (Wessel & Wright, partly psychoacoustic). Nash uses under about 25 ms for real-time audio.
2. **Direct-touch visual feedback:** users can perceive latencies of a few milliseconds when dragging (about 1 against 6 ms in Ng et al. 2012). For tapping, they cannot distinguish 1 ms from about 63 ms.
3. **Conversational command response:** the classic 0.1 / 1 / 10 s thresholds, which are hypotheses and rules of thumb rather than measurements.

For audition-on-selection, the relevant target is the gap from an action to sound onset. Nash's heuristics put basic feedback at about 100 ms and real-time audio at about 25 ms.

### Cited Findings
- [THEORY + partial psychoacoustic support] Wessel, D. & Wright, M., "Problems and Prospects for Intimate Musical Control of Computers", *NIME-01* (CHI 2001 workshop). A revised version also appeared in *Computer Music Journal* 26(3), 2002; I did not verify the CMJ pages.
  - "We place the acceptable upper bound on the computer's audible reaction to gesture at 10 milliseconds."
  - Variation (jitter) "should not exceed 1 ms". The jitter bound is backed by percussionists' sub-millisecond control of flams and by temporal auditory acuity studies (Ronken 1970; Henning & Gaskell 1981). The 10 ms bound itself has no cited study. — [arXiv copy](https://arxiv.org/pdf/2010.01570); [CMJ listing](https://muse.jhu.edu/article/7939/pdf)
- [EMPIRICAL] Jota, Ng, Dietz & Wigdor (2013), "How fast is fast enough? A study of the effects of latency in direct-touch pointing tasks", *CHI '13*, pp. 2291–2300, DOI 10.1145/2470654.2481317. — [Crossref](https://api.crossref.org/works/10.1145%2F2470654.2481317)
  - As summarised by Annett et al.: participants tapping could not distinguish 1 ms from about 63 ms. In the land-on phase of dragging, they could not distinguish 1 ms from about 64 ms. Pointing performance degraded as latency increased. — [Annett et al. PDF](https://sites.ualberta.ca/~wfb/publications/C-2014-GI-Latency.pdf)
- [EMPIRICAL] Annett, Ng, Dietz, Bischof & Gupta (2014), "How Low Should We Go? Understanding the Perception of Latency While Inking", Graphics Interface 2014 (venue inferred from the file name), with the following findings:
  - inking thresholds had a median of about 53 ms;
  - with the hand hidden, the threshold rose to 97 ms;
  - in the prior work they summarise, finger dragging was distinguished at 1 against 6 ms (Ng et al. 2012);
  - stylus dragging was distinguished at 1 against 2 ms (Ng et al. 2014). — [Annett et al. PDF](https://sites.ualberta.ca/~wfb/publications/C-2014-GI-Latency.pdf)
- [SPEC-REC / rule of thumb] Nash's heuristic thresholds:
  - about 100 ms for basic control feedback;
  - about 1 s for complex operations;
  - attention lapses at about 10 s;
  - real-time audio under about 25 ms;
  - visual and audio feedback in sync. — [Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284)
- [THEORY] [UNVERIFIED-THIS-SESSION] The classic response-time sources:
  - Miller, R. B. (1968), "Response time in man-computer conversational transactions", *AFIPS Fall Joint Computer Conference*, DOI 10.1145/1476589.1476628.
  - Card, Robertson & Mackinlay (1991), "The information visualizer, an information workspace", *CHI '91*, DOI 10.1145/108844.108874.
  - Nielsen, J. (1993), *Usability Engineering*, Academic Press.
  - These are the 0.1 s (feels instantaneous), 1 s (flow of thought) and 10 s (attention) thresholds. Annett et al. note that Miller's 100 ms "was a hypothesis, not a measurement". — [Annett et al. PDF](https://sites.ualberta.ca/~wfb/publications/C-2014-GI-Latency.pdf)
- [THEORY] [UNVERIFIED-THIS-SESSION] Tanimoto's liveness levels:
  - Tanimoto, S. L. (1990), "VIVA: A visual language for image processing", *Journal of Visual Languages & Computing* 1(2):127–139, DOI 10.1016/S1045-926X(05)80012-6.
  - Extended in Tanimoto (2013), "A perspective on the evolution of live programming", *LIVE 2013*, DOI 10.1109/LIVE.2013.6617346, adding levels 5–6 (tactically and strategically predictive). — [DOI 1990](https://doi.org/10.1016/S1045-926X(05)80012-6)

### Inferences
- [SPEC-REC] Latency budget for the editor:
  - Audition onset after a keypress (selection or voice solo): 25 ms or less as a target, and well under 100 ms at worst. Nash, Wessel and Wright all put audio far tighter than visuals.
  - Note drag rendering: one frame (about 16 ms) or better.
  - Re-running voice separation on a region: about 1 s or less, to stay within "flow of thought".
  - Anything over 10 s should never block the edit–audition loop.
- [SPEC-REC] Aim for liveness Level 3 (edit-triggered audition): every reassignment of a note's voice optionally auto-auditions the affected bar, with that voice in context. The tracker's 1.84 s median playback episode suggests auto-auditioning about a beat to a bar, not the whole piece.
- Challenges assumption C. A non-destructive preview that requires an explicit "render preview" step sits at Level 2. Nash's data link higher liveness and progressive evaluation with flow (r = .57 with intrinsic reward).

### Gaps
- The exact quantitative thresholds and DOIs in Jota et al. come via Annett et al.'s summary; I did not read the primary paper here.
- I found no study of perceived latency for auditioning a note or selection in a non-performative editing context, such as click-to-hear in a piano roll.

---

## Q8. Progressive evaluation and reversible experimentation: alternatives, variants and branching history

### Takeaway
The exploration literature consistently finds that creators explore by keeping alternatives side by side, and that linear undo and preview do not support this. Kery et al. found that:
- 79% of data scientists comment out code at least "often";
- 72% duplicate files at least occasionally;
- 48% do not use version control for exploratory work.

Tools for parallel alternatives have small-N but positive evaluations: Juxtapose (N = 18) let designers "survey more options, faster", and Parallel Pies was evaluated qualitatively with 3 experts. History models that capture causality (Nancel & Cockburn) generalise beyond linear undo.

### Cited Findings
- [THEORY + EMPIRICAL (qualitative, N = 3)] Terry, Mynatt, Nakakoji & Yamamoto (2004), "Variation in element and action: supporting simultaneous development of alternative solutions", *CHI 2004*, pp. 711–718, DOI 10.1145/985692.985782. **Note:** this is CHI 2004, not CHI 2008 as the brief suggested.
  - The paper introduces Parallel Pies, which embeds multiple variations in one workspace as rotatable wedges, with commands affecting only the most visible variation.
  - It also introduces Side Views, which auto-generate previews over command parameters, and Parallel Paths.
  - Evaluation: think-aloud sessions with 3 expert image-manipulation users, about 1 hour each, with no task and no control. Responses were favourable. Unlabelled variations confused users, so letter tags were added.
  - No quantitative results. — [Terry et al. 2004 PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf); [Scilit record](https://scilit.com/publications/7e3d381611f7e6b2311a828e2f56fd9f)
- [EMPIRICAL] Hartmann, Yu, Allison, Yang & Klemmer (2008), "Design As Exploration: Creating Interface Alternatives through Parallel Authoring and Runtime Tuning" (Juxtapose), *UIST 2008*.
  - The system offers selectively parallel source editing and execution, plus auto-generated runtime tuning controls.
  - A summative study (N = 18) found that parallel editing was accessible to interaction designers and that they could "survey more options, faster". No effect sizes appear in the abstract. — [Stanford HCI publication page](https://hci.stanford.edu/publications/paper.php?id=16)
- [EMPIRICAL] Kery, Horvath & Myers (2017), "Variolite: Supporting Exploratory Programming by Data Scientists", *CHI 2017*, pp. 1265–1276, DOI 10.1145/3025453.3025626.
  - Methods: interviews (N = 10) and a survey (N = 60 analysed).
  - Commenting out code: 79% at least "often".
  - Keeping commented-out code for later reuse: 70%.
  - Duplicating files: 72% at least occasionally, averaging 3–4 versions per file.
  - Not using version control for exploratory analysis: 48%, because it was too heavyweight.
  - Only 3 of 10 interviewees used version control for exploration, although 9 of 10 used it elsewhere.
  - Variolite pilot (N = 10): 9 of 10 created and switched between variants successfully. — [Variolite PDF](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf)
- [THEORY / EMPIRICAL] Kery & Myers (2017), "Exploring exploratory programming", *IEEE VL/HCC 2017*, DOI 10.1109/VLHCC.2017.8103446. It characterises exploratory programming as iterating over alternatives with loosely defined goals. I did not read the content in this session. — [Crossref listing](https://api.crossref.org/works/10.1109%2FVLHCC.2017.8103446)
- [THEORY] Nancel, M. & Cockburn, A. (2014), "Causality: a conceptual model of interaction history", *CHI 2014*, pp. 1777–1786, DOI 10.1145/2556288.2556990. It is a conceptual model of interaction history built on causal relations between actions. I did not retrieve the abstract text in this session. — [bibtex record](https://bibtex.github.io/CHI-2014-NancelC.html)
- [THEORY] [UNVERIFIED-THIS-SESSION] Kurlander, D. & Feiner, S. (1988/1992) on editable graphical histories: comic-strip-style histories that users can browse, edit and replay as macros. These are the precursor of selective and branching undo.

### Inferences
- Challenges assumption C directly. Non-destructive preview plus linear undo lets users try one alternative at a time and lose it when they move on. The evidence shows creators want to keep and compare alternatives, for example "this passage as SATB" against "as melody plus accompaniment". They improvise this with copies when the tool doesn't support it, as Kery et al. found.
- [SPEC-REC] Support named variants of a voice assignment per region, Parallel-Pies or Variolite style:
  - A/B audition toggles between assignment variants of the same bar range, mapped to one key.
  - Juxtaposition: variants shown side by side or overlaid as ghost notes.
  - Labels: unique tags on each variant, which Terry et al. found necessary.
- [SPEC-REC] Use selective or regional undo. An undo of "the voice changes I made in bars 9–16" without losing later work in bars 30–40 matters because reconstruction work is spatially distributed. Nancel & Cockburn's causal-history model is the theory to build on.
- [SPEC-REC] Side Views maps onto separation parameters. When the user adjusts an algorithm parameter (for example a voice-crossing penalty), show small previews for several parameter values before committing.

### Gaps
- All of the parallel-alternatives tools have small or qualitative evaluations: N = 3 (Terry), N = 18 (Hartmann), N = 10 (Variolite pilot). I found no controlled study showing that variants improve outcome quality.
- I found no music-editing study of variants or branching history.

---

## Q9. Wendy Mackay et al.: paper substrates, co-adaptation and generative theories

### Takeaway
The Mackay group's composer work argues, from field studies and participatory design, that professional composers build personal, idiosyncratic representations. A fixed tool tailored to one composer will likely be rejected by others. Users therefore need typed, linkable, user-adaptable "substrates" rather than one fixed notation. Evidence is mostly qualitative and small-N.

### Cited Findings
- [THEORY / SYSTEM] Garcia, Tsandilas, Agon & Mackay (2012), "Interactive paper substrates to support musical creation", *CHI 2012*, pp. 1825–1828, DOI 10.1145/2207676.2208316. Paper substrates are "paper-based composition elements that manage musical data according to specific rules". — [bibtex record](https://bibtex.github.io/CHI-2012-GarciaTAM.html); [definition quoted in PaperComposer](https://eprints-gro.gold.ac.uk/17308/1/p1-garcia.pdf)
- [THEORY + small qualitative EMPIRICAL] Garcia, Tsandilas, Agon & Mackay (2014), "PaperComposer: Creating Interactive Paper Interfaces for Music Composition", *IHM '14*, Lille, DOI 10.1145/2670444.2670450.
  - Substrates are typed: each component declares the data types it accepts.
  - Substrates are linked: static links are set in the interface, and dynamic links are drawn with the pen between compatible components.
  - Studies:
    - a public demonstration with about 60–70 participants, mostly children;
    - participatory design with 1 Ircam composition student;
    - a co-design with 1 further composer;
    - a cited Polyphony study with 12 composers.
  - Claims: composers "develop their own unique musical representations on paper"; a solution for one composer "is thus likely to be rejected by other composers"; composers sketch "personal or ill-formed musical ideas" that traditional notation struggles with. — [PaperComposer PDF](https://eprints-gro.gold.ac.uk/17308/1/p1-garcia.pdf)
- [THEORY] [UNVERIFIED-THIS-SESSION] Mackay, W. E. (2000), "Responding to cognitive overload: co-adaptation between users and technology", *Intellectica* 30(1):177–193. Co-adaptation means users adapt to systems and adapt (reinterpret, customise) systems to themselves. Designers should expect and support reinterpretation.
- [THEORY] [UNVERIFIED-THIS-SESSION] Beaudouin-Lafon, Bødker & Mackay (2021), "Generative theories of interaction", *ACM TOCHI* 28(6), DOI 10.1145/3468505. It proposes using interaction theories, such as instrumental interaction, generatively to produce designs. — [DOI](https://doi.org/10.1145/3468505)

### Inferences
- Challenges assumption D. If expert musicians' representations of "voice" are personal, a fixed "one voice equals one track" mapping may not fit, for example:
  - divisi;
  - voices that merge into chords;
  - a melody that migrates between instruments;
  - pianistic textures where the number of voices changes bar to bar.
- [SPEC-REC] Make voice a user-definable, typed layer on notes: a voice is a label set that notes carry. Tracks become a derived export view, linked live in substrate fashion, rather than the primary data structure.
- [SPEC-REC] Support secondary notation and annotation, which both Nash and Garcia et al. stress. Free-form markers and colours on regions ("check this, possibly a hidden inner voice") that the algorithm ignores.

### Gaps
- The Polyphony study (12 composers) and InkSplorer (Garcia et al., about 2011) were not fetched, so their findings are not reported here.
- Mackay's work on co-adaptation and generative theory was not fetched and read in this session.

---

## Q10. Synthesis: actionable implications and direct challenges to the developer's assumptions A–D

### Takeaway
The literature supports the editor's core ethos of user control through composable primitives. It challenges how those primitives are delivered:
- through the mouse and a toolbar, rather than keyboard, quasimodes and rehearsal (assumption B);
- through linear preview and undo, rather than fast audition with parallel variants (assumption C);
- as separate tracks, rather than voice-as-layer on one visible notation (assumption D).

It also suggests that well-designed steering automation can increase rather than reduce users' sense of control (assumption A).

### Cited Findings
- [EMPIRICAL] On steering automation: Louie, Coenen, Huang, Terry & Cai (2020), "Novice-AI Music Co-Creation via AI-Steering Tools for Deep Generative Models", *CHI '20*, DOI 10.1145/3313831.3376739.
  - Design: N = 21 music novices, within-subjects; Cococo (with AI-steering tools) against a conventional interface (without them); 7-point Likert items; Benjamini-Hochberg-corrected paired t-tests.
  - Results are in the table below. Effort (NASA-TLX) and uniqueness did not differ significantly.
  - Caveat: the order of each mean pair (Cococo first) is inferred from the paper's text, and the participants were novices, not experts. — [Cococo CHI 2020 PDF](https://youralien.github.io/files/cococo_chi2020_copy.pdf)

| Measure (7-point scale) | Cococo | Conventional | p |
|---|---|---|---|
| Ownership | 5.2 | 3.8 | .0071 |
| Controllability | 5.9 | 3.5 | < .0001 |
| Creative expression | 5.5 | 3.8 | .0006 |
| Self-efficacy | 5.9 | 3.7 | < .0001 |

- [EMPIRICAL] Visibility, progressive evaluation and consistency are the strongest notation predictors of flow (n = 245; regression R² = .49). — [Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)
- [EMPIRICAL] Hotkey adoption is low without scaffolding (28.9%) and high with it (66–99%). — [Grossman et al. 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf); [Malacria et al. 2013](https://core.ac.uk/download/162998396.pdf)
- [EMPIRICAL] Sustained (spring-loaded) modes cut mode errors and time compared with latching modes. — [Sellen et al. 1992](https://billbuxton.com/ModeErrors.html)
- [EMPIRICAL] Exploratory creators keep alternatives by ad hoc copying when the tool lacks variants. — [Kery et al. 2017](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf)

### Inferences

**A: "More interaction primitives beat more automation."** Partly supported, partly challenged.
- Support:
  - Nash's "minimise abstractions; low-level layerable primitives" heuristic.
  - Instrumental interaction (reified, polymorphic instruments).
  - Bellingham's concern about premature commitment in opaque generative tools.
- Challenge:
  - Louie et al. show that semantically meaningful steering controls over automation raised ownership and control compared with a conventional interface (novices).
  - Cockburn et al.'s vocabulary-extension problem means each added primitive has a discoverability and learning cost.
  - Bellingham's linked-blocks propagation is automation that reduces viscosity.
- Reframing [SPEC-REC]: don't choose primitives over automation. Use automation exposed as steerable, reified instruments:
  - for example "re-separate this selection with 3 voices, keep my locked notes";
  - with note-level locks, so manual decisions are never overwritten;
  - plus a small, composable, keyboard-addressable set of primitives.

**B: "Mouse-driven piano roll plus toolbar is the right primary interface."** Challenged.
- The evidence:
  - Expert flow evidence comes from keyboard-centric trackers.
  - Nash says piano-roll part editors are not optimised for rapid entry or audition.
  - Toolbars are meta-instruments with attention-switch costs (Beaudouin-Lafon).
  - Latching tool modes produce mode errors (Sellen et al.).
  - Toolbar users plateau (Lane et al.; Grossman's controls).
- [SPEC-REC] Keep the piano roll as the primary notation, because it is visible and juxtaposable, but make the keyboard the primary command channel:
  - single-key audition and voice assignment;
  - spring-loaded tools;
  - ExposeHK-style modifier overlays on the toolbar;
  - a stable command map.
- The mouse remains for spatial selection, which is its high-compatibility strength.

**C: "Non-destructive preview plus undo are sufficient to make experimentation cheap."** Challenged.
- Cheapness depends on:
  1. audition latency and cadence: experts audition about every 13 s, after about 2 edits, for about a beat to a bar;
  2. the absence of interruptions inside the edit–audition unit (Mark et al.; Adamczyk & Bailey);
  3. the ability to keep and compare alternatives (Terry et al.; Hartmann et al.; Kery et al.);
  4. regional or selective history (Nancel & Cockburn).
- Linear undo plus a modal preview addresses reversibility only. [SPEC-REC] Add:
  - Level 3 edit-triggered audition;
  - A/B variants per region;
  - regional undo;
  - parameter Side Views for the separation algorithm.

**D: "Separate tracks are the right representation of voices."** Challenged.
- The evidence:
  - CDN hidden dependencies and juxtaposability: relationships between voices vanish across lanes.
  - Nash's flow fission across sub-devices, and his modeless "primary notation in view" heuristic.
  - Visibility is the top flow correlate.
  - Bellingham's shared-versus-instance attributes.
  - Garcia et al.'s finding that composers' representations are personal.
- [SPEC-REC]
  - Make voice a colour- and shape-coded label on notes in a single shared piano roll.
  - Allow per-voice solo, mute and dim "lenses" within that view.
  - Support provisional or unassigned states and allow a note to belong to two voices (unison or doubling).
  - Treat tracks or parts as a derived, live-linked export.

**Evaluation instruments the package could adopt** [SPEC-REC]
- Nash's 16-item CDN questionnaire and flow survey, to compare against his sequencer and tracker baselines.
- Logged edit–audition cycle metrics: editing episode length, edits per audition and audition length.
- Hotkey-use proportion.
- NASA-TLX stress and frustration.
- Mode-error counts, for example notes accidentally assigned to the wrong voice and then corrected.

### Gaps
- I found no empirical study of piano-roll voice-separation or MIDI-cleanup editors specifically. Every inference above is transferred from adjacent domains: trackers and sequencers, text editing, image editing and programming.
- The automation evidence (Louie et al.) is from novices composing new material, not experts correcting algorithmic output. Expert correction workflows may favour control more strongly. This is untested.
- Several classic sources (Shneiderman; Hutchins et al.; Raskin; Ericsson; Kurtenbach & Buxton; Lane et al.; CommandMaps; Tanimoto; Miller; Card et al.; Mackay 2000) are cited with bibliographic details from prior knowledge, marked [UNVERIFIED-THIS-SESSION]. Their DOIs and pages should be checked before publication.
