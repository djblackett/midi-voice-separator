# Source index: 298 sources, 175 of them still to be checked before publication

This index lists every source cited anywhere in the research notes for this package (literature, official software documentation, source code, forum posts and reviews, Dave's app files, and Dave's earlier research archives), deduplicated. The same entries, with full fields, are in `sources.csv`. Ids (for example `NASH2012`) are the ones used in `02-literature-review.md`. Of the 298 entries, **123 were read this session**, 17 only in part (abstract, record page or cut-off body), 102 come from the researchers' prior knowledge and were not re-checked, and 56 were named but not read (often title only). **Nothing in any third-party application was run or tested**; every software behaviour comes from documentation, source code or practitioner reports. Dave's repository was audited read-only at branch `feat/selection-audition` @48f1736; nothing was built or run.

## Legend

**Evidence class** (column Ev.):
- **E** empirical study; **F** theoretical framework, review or guideline set; **S** speculative or design manifesto.
- **DOC** official documentation read; **SRC** source code read; **PR** practitioner report (forum, review, blog, tutorial); **INF** inferred (not used for any listed source; inferred claims live in the notes, not here).
- **code** Dave's source code; **doc** Dave's repo documents or prior research archives. Repo docs were read, but what they claim was not necessarily verified in code.

**Verification** (column Ver.): **V** verified this session (2026-12-21; app audit 2026-12-20); **P** partial, abstract or record only; **K** prior knowledge, unverified; **NR** not retrieved (title only or not read).

**Check before publishing:** **Yes** in bold means the source was not fully read this session, so its details (and especially any N, effect size, page range or DOI) must be confirmed before anything is published. Plain *Yes* means the source was read, but a specific detail is uncertain (an inferred venue, a DOI taken from a listing, a quote returned by a summarising fetch tool, or an old software version).

## Highest-priority checks

These items carry numbers or claims that the package leans on, and are not fully verified:

- **MAUCH2015 (Tony, TENOR 2015)**: only the abstract was readable. **Do not cite any timing or accuracy figure** until the full text is obtained.
- **GARCIA2012**: DOI conflict between 10.1145/2207676.2208316 (bibtex record) and 10.1145/2207676.2208318 (prior knowledge).
- **LIU2014**: abstract-level only; N and effect sizes unconfirmed, though the 500 ms finding is used for the analysis-latency budget.
- **DIETVORST2018, PARASURAMAN2010, LEE2004, KOCIELNIK2019, CAI2019, JOHNSON2013, SADOWSKI2018, ANCKER2017**: all prior knowledge; they underpin the challenge to suggest/accept and the review queue.
- **KAY2016, FERNANDES2018, GUO2017, BIRCH2012, HORNBAEK2002**: prior knowledge; they underpin the uncertainty, colour and overview recommendations.
- **ZHANG2020, LEVY2021, MCCORMACK2019, AMERSHI2019**: abstract or record level only.
- **BRYAN2014 (ISSE)**: DOI from prior knowledge; study N and SDR/SIR metrics unconfirmed.
- **Venue inferences**: NASH2015 (TENOR inferred), ANNETT2014 (GI inferred). **DOIs from listings or memory**: GROSSMAN2007, BEAUDOUIN2000, ADAMCZYK2004, LEVY2021, BRYAN2014.
- **WILLIAMSON1992**: read, but the scanned table is partly garbled (F = 29.4 attributed to Task 4 or 5).
- **Software docs with old or uncertain versions**: APPLE-LOGIC9-SPLITCHORDS (only doc for Select Highest/Lowest, Logic 9.1.6), STEINBERG-SELECT-N8 (Nuendo 8), DORICO2-EXPLODE (Dorico 2); and the non-music docs whose quotes came through a summarising fetch tool (VIMHELP-REPEAT, VSCODE-BASICEDITING, ADOBE-PS-ADDSUBTRACT, CELEMONY-M5-QUANTIZE).
- **Unverified software behaviours not given a source here because no source was read**: REAPER native actions and js_ scripts, current Logic Select submenu, Digital Performer, Finale, Melodyne Compare / scale / tool switching, Blender Adjust Last Operation panel contents. Treat any claim about them in the package as INFERRED.

## Counts by type

| Type | Count |
|---|---|
| Papers, theses, reports and slides | 141 |
| Books | 7 |
| Book chapters | 3 |
| Talks and video | 1 |
| Official documentation and manuals | 51 |
| Source code | 1 |
| Forum posts, reviews, blogs and practitioner articles | 45 |
| Dave's app repository files (read-only audit) | 34 |
| Dave's prior research archives in this project | 15 |

## Papers, theses, reports and slides (141)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `NASH-THESIS` | Nash, C. (n.d.). Supporting virtuosity and flow in computer music (PhD thesis). *University of Cambridge* | E | P | **Yes**: Year and any thesis-only figures | [link](https://www.repository.cam.ac.uk/handle/1810/244047) |
| `NASH2011` | Nash, C. [co-authors not recorded] (2011). Tracking virtuosity and flow in computer music. *Proc. ICMC 2011* | E | NR | **Yes**: All details | missing |
| `NASH2012` | Nash, C. & Blackwell, A. F. (2012). Liveness and Flow in Notation Use. *Proc. NIME 2012, Ann Arbor, pp. 76-81* | E | V |  | [link](https://doi.org/10.5281/zenodo.1180547) |
| `NASH2014-MANHATTAN` | Nash, C. (2014). Manhattan: End-User Programming for Music. *Proc. NIME 2014, London, pp. 221-226* | F | P | **Yes** | [link](https://doi.org/10.5281/zenodo.1178891) |
| `TANIMOTO1990` | Tanimoto, S. L. (1990). VIVA: A visual language for image processing. *Journal of Visual Languages & Computing 1(2):127-139* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1016/S1045-926X(05)80012-6) |
| `TANIMOTO2013` | Tanimoto, S. L. (2013). A perspective on the evolution of live programming. *Proc. LIVE 2013 (1st Int. Workshop on Live Programming), pp. 31-34* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1109/LIVE.2013.6617346) |
| `GREEN1996` | Green, T. R. G. & Petre, M. (1996). Usability analysis of visual programming environments: a 'cognitive dimensions' framework. *Journal of Visual Languages & Computing 7(2):131-174* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1006/jvlc.1996.0009) |
| `NASH2015` | Nash, C. (2015). The Cognitive Dimensions of Music Notations. *Proc. TENOR 2015 (venue inferred from search listing; PDF gives only the year)* | F | V | Yes: Venue (inferred) | [link](https://uwe-repository.worktribe.com/OutputFile/834139) |
| `BLACKWELL2000` | Blackwell, Green & Nunn (2000). Cognitive Dimensions and Musical Notation Systems. *ICMC 2000 Workshop on Notation and Music Information Retrieval, Berlin* | E | V | Yes: Author initials | [link](https://www.cl.cam.ac.uk/~afb21/publications/icmc.pdf) |
| `BELLINGHAM2014` | Bellingham, Holland & Mulholland (2014). A Cognitive Dimensions analysis of interaction design for algorithmic composition software. *Proc. PPIG 2014, University of Sussex* | F | V | Yes: Author initials | [link](https://ppig.org/files/2014-PPIG-25th-Bellingham.pdf) |
| `BLACKWELL2005` | Blackwell, A. & Collins, N. (2005). The programming language as a musical instrument. *Proc. PPIG 2005* | F | K | **Yes**: All details; direct URL missing | [link](https://ppig.org/papers/) |
| `SHNEIDERMAN1983` | Shneiderman, B. (1983). Direct manipulation: a step beyond programming languages. *IEEE Computer 16(8):57-69* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1109/MC.1983.1654471) |
| `HUTCHINS1985` | Hutchins, E. L., Hollan, J. D. & Norman, D. A. (1985). Direct manipulation interfaces. *Human-Computer Interaction 1(4):311-338* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1207/s15327051hci0104_2) |
| `BEAUDOUIN2000` | Beaudouin-Lafon, M. (2000). Instrumental Interaction: An Interaction Model for Designing Post-WIMP User Interfaces. *Proc. CHI 2000, The Hague* | F | V | Yes: DOI (from search listing) | [link](https://doi.org/10.1145/332040.332473) |
| `BEAUDOUIN-MACKAY2000` | Beaudouin-Lafon & Mackay (2000). Reification, polymorphism and reuse: three principles for designing visual interfaces. *Proc. AVI 2000* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/345513.345267) |
| `WILLIAMSON1992` | Williamson, [initial not recorded] & Shneiderman, B. (1992). The Dynamic HomeFinder [full title not recorded in notes]. *Proc. SIGIR '92* | E | V | Yes: Full title, initials, DOI missing; table ambiguity | [link](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf) |
| `AHLBERG1992` | Ahlberg, Williamson & Shneiderman (1992). Dynamic queries for information exploration: an implementation and evaluation. *Proc. CHI '92* | E | P | **Yes**: Times/errors; DOI not fetched | [link](https://doi.org/10.1145/142750.143054) |
| `AHLBERG1994` | Ahlberg & Shneiderman (1994). [Visual information seeking paper (FilmFinder); exact title not recorded in notes]. *Proc. CHI '94* | F | P | **Yes**: Title, DOI | [link](https://www.cs.umd.edu/~ben/papers/Ahlberg1994Visual.pdf) |
| `GROSSMAN2007` | Grossman, Dragicevic & Balakrishnan (2007). Strategies for Accelerating On-line Learning of Hotkeys. *Proc. CHI 2007, pp. 1591-1600* | E | V | Yes: DOI (from listing) | [link](https://doi.org/10.1145/1240624.1240865) |
| `MALACRIA2013` | Malacria, Bailly, Harrison, Cockburn & Gutwin (2013). Promoting Hotkey Use through Rehearsal with ExposeHK. *Proc. CHI 2013* | E | V |  | [link](https://doi.org/10.1145/2470654.2470735) |
| `COCKBURN2014` | Cockburn, Gutwin, Scarr & Malacria (2014). Supporting Novice to Expert Transitions in User Interfaces. *ACM Computing Surveys 47(2)* | F | P | **Yes**: Year (2014 vs 2015) | [link](https://doi.org/10.1145/2659796) |
| `SCARR2011` | Scarr, Cockburn, Gutwin & Quinn (2011). Dips and ceilings: understanding and supporting transitions to expertise in user interfaces. *Proc. CHI 2011* | F | K | **Yes**: Content | [link](https://doi.org/10.1145/1978942.1979348) |
| `SCARR2012` | Scarr, Cockburn, Gutwin & Bunt (2012). Improving command selection with CommandMaps. *Proc. CHI 2012* | E | K | **Yes**: DOI missing; figures | missing |
| `LANE2005` | Lane, Napier, Peres & Sándor (2005). Hidden costs of graphical user interfaces: failure to make the transition from menus and icon toolbars to keyboard shortcuts. *International Journal of Human-Computer Interaction 18(2):133-144* | E | K | **Yes**: Figures; DOI missing | [link](https://dblp.uni-trier.de/rec/journals/ijhci/LaneNPS05.html) |
| `ERICSSON1993` | Ericsson, Krampe & Tesch-Römer (1993). The role of deliberate practice in the acquisition of expert performance. *Psychological Review 100(3):363-406* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1037/0033-295X.100.3.363) |
| `KURTENBACH1993` | Kurtenbach & Buxton (1993). The limits of expert performance using hierarchic marking menus. *Proc. INTERCHI '93* | E | K | **Yes**: Figures | [link](https://doi.org/10.1145/169059.169426) |
| `KURTENBACH1994` | Kurtenbach & Buxton (1994). User learning and performance with marking menus. *Proc. CHI '94* | E | K | **Yes**: Figures | [link](https://doi.org/10.1145/191666.191759) |
| `CARD-CITED` | Card et al. (secondary citation only) (n.d.). [Observation of no automaticity after 1,100 text-editing repetitions, as cited by Malacria et al. 2013]. *Not recorded* | E | NR | **Yes**: Identify primary source | missing |
| `SELLEN1992` | Sellen, Kurtenbach & Buxton (1992). The prevention of mode errors through sensory feedback. *Human-Computer Interaction 7(2):141-164* | E | V | Yes: DOI missing; initials | [link](https://billbuxton.com/ModeErrors.html) |
| `NORMAN1981` | Norman, D. A. (1981). Categorization of action slips. *Psychological Review 88(1):1-15* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1037/0033-295X.88.1.1) |
| `MARK2008` | Mark, Gudith & Klocke (2008). The Cost of Interrupted Work: More Speed and Stress. *Proc. CHI 2008, pp. 107-110* | E | V | Yes: DOI missing | [link](https://interruptions.net/literature/Mark-CHI08.pdf) |
| `ADAMCZYK2004` | Adamczyk, P. D. & Bailey, B. P. (2004). If Not Now, When? The Effects of Interruption at Different Moments Within Task Execution. *Proc. CHI 2004, pp. 271-278* | E | V | Yes: DOI (prior knowledge) | [link](https://doi.org/10.1145/985692.985715) |
| `BAILEY2006` | Bailey, B. P. & Konstan, J. A. (2006). On the need for attention-aware systems: Measuring effects of interruption on task performance, error rate, and affective state. *Computers in Human Behavior 22(4):685-708* | E | K | **Yes**: Figures, DOI | [link](https://doi.org/10.1016/j.chb.2005.12.009) |
| `MCFARLANE2002` | McFarlane, D. C. (2002). Comparison of four primary methods for coordinating the interruption of people in human-computer interaction. *Human-Computer Interaction 17(1):63-139* | E | K | **Yes**: Figures, DOI | [link](https://doi.org/10.1207/S15327051HCI1701_2) |
| `ALTMANN2002` | Altmann, E. M. & Trafton, J. G. (2002). Memory for goals: an activation-based model. *Cognitive Science 26(1):39-83* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1207/s15516709cog2601_2) |
| `MARK2005` | Mark, Gonzalez & Harris (2005). [Field study of work fragmentation; title not recorded in notes]. *Proc. CHI 2005* | E | NR | **Yes**: All details | missing |
| `WESSEL2001` | Wessel, D. & Wright, M. (2001). Problems and Prospects for Intimate Musical Control of Computers. *NIME-01 (CHI 2001 workshop)* | F | V |  | [link](https://arxiv.org/pdf/2010.01570) |
| `WESSEL2002` | Wessel, D. & Wright, M. (2002). Problems and prospects for intimate musical control of computers (revised). *Computer Music Journal 26(3):11-22* | F | K | **Yes**: Pages and DOI | [link](https://doi.org/10.1162/014892602320582945) |
| `RONKEN1970` | Ronken (secondary citation) (1970). [Temporal auditory acuity study cited by Wessel & Wright]. *Not recorded* | E | NR | **Yes**: Identify | missing |
| `HENNING1981` | Henning & Gaskell (secondary citation) (1981). [Temporal auditory acuity study cited by Wessel & Wright]. *Not recorded* | E | NR | **Yes**: Identify | missing |
| `JOTA2013` | Jota, Ng, Dietz & Wigdor (2013). How fast is fast enough? A study of the effects of latency in direct-touch pointing tasks. *Proc. CHI '13, pp. 2291-2300* | E | P | **Yes**: Read primary paper | [link](https://doi.org/10.1145/2470654.2481317) |
| `ANNETT2014` | Annett, Ng, Dietz, Bischof & Gupta (2014). How Low Should We Go? Understanding the Perception of Latency While Inking. *Graphics Interface 2014 (venue inferred from file name)* | E | V | Yes: Venue (inferred); initials | [link](https://sites.ualberta.ca/~wfb/publications/C-2014-GI-Latency.pdf) |
| `NG2012` | Ng et al. (secondary citation) (2012). [Finger-dragging latency perception, 1 vs 6 ms, as summarised by Annett et al.]. *Not recorded* | E | NR | **Yes**: Identify | missing |
| `NG2014` | Ng et al. (secondary citation) (2014). [Stylus-dragging latency perception, 1 vs 2 ms, as summarised by Annett et al.]. *Not recorded* | E | NR | **Yes**: Identify | missing |
| `MILLER1968` | Miller, R. B. (1968). Response time in man-computer conversational transactions. *Proc. AFIPS Fall Joint Computer Conference, pp. 267-277* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1145/1476589.1476628) |
| `CARD1991` | Card, S. K., Robertson, G. G. & Mackinlay, J. D. (1991). The information visualizer, an information workspace. *Proc. CHI '91, pp. 181-186* | F | K | **Yes**: DOI and pages | [link](https://doi.org/10.1145/108844.108874) |
| `LIU2014` | Liu, Z. & Heer, J. (2014). The effects of interactive latency on exploratory visual analysis. *IEEE TVCG 20(12):2122-2131* | E | P | **Yes**: N and effect sizes | [link](https://doi.org/10.1109/TVCG.2014.2346452) |
| `FISHER2012` | Fisher, D., Popov, I., Drucker, S. & schraefel, m. c. (2012). Trust me, I'm partially right: Incremental visualization lets analysts explore large datasets faster. *Proc. CHI 2012, pp. 1673-1682* | E | K | **Yes**: N | [link](https://doi.org/10.1145/2207676.2208294) |
| `STOLPER2014` | Stolper, C. D., Perer, A. & Gotz, D. (2014). Progressive visual analytics: User-driven visual exploration of in-progress analytics. *IEEE TVCG 20(12):1653-1662* | F | K | **Yes**: All details | [link](https://doi.org/10.1109/TVCG.2014.2346574) |
| `ZILBERSTEIN1996` | Zilberstein, S. (1996). Using anytime algorithms in intelligent systems. *AI Magazine 17(3):73-83* | F | K | **Yes**: All details | [link](https://doi.org/10.1609/aimag.v17i3.1232) |
| `TERRY2004` | Terry, Mynatt, Nakakoji & Yamamoto (2004). Variation in element and action: supporting simultaneous development of alternative solutions. *Proc. CHI 2004, pp. 711-718* | F | V | Yes: Author initials | [link](https://doi.org/10.1145/985692.985782) |
| `HARTMANN2008` | Hartmann, Yu, Allison, Yang & Klemmer (2008). Design As Exploration: Creating Interface Alternatives through Parallel Authoring and Runtime Tuning. *Proc. UIST 2008* | E | P | **Yes**: Initials; DOI missing; effect sizes | [link](https://hci.stanford.edu/publications/paper.php?id=16) |
| `KERY2017` | Kery, Horvath & Myers (2017). Variolite: Supporting Exploratory Programming by Data Scientists. *Proc. CHI 2017, pp. 1265-1276* | E | V | Yes: Initials | [link](https://doi.org/10.1145/3025453.3025626) |
| `KERY-MYERS2017` | Kery & Myers (2017). Exploring exploratory programming. *Proc. IEEE VL/HCC 2017* | F | NR | **Yes**: Content | [link](https://doi.org/10.1109/VLHCC.2017.8103446) |
| `NANCEL2014` | Nancel, M. & Cockburn, A. (2014). Causality: a conceptual model of interaction history. *Proc. CHI 2014, pp. 1777-1786* | F | NR | **Yes**: Content | [link](https://doi.org/10.1145/2556288.2556990) |
| `KURLANDER1988` | Kurlander, D. & Feiner, S. (1988). [Editable graphical histories; 1988/1992 work, titles not recorded in notes]. *Not recorded* | F | K | **Yes**: All details | missing |
| `SHNEIDERMAN2007` | Shneiderman, B. (2007). Creativity support tools: Accelerating discovery and innovation. *Communications of the ACM 50(12):20-32* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/1323688.1323689) |
| `RESNICK2005` | Resnick, M., Myers, B., Nakakoji, K., Shneiderman, B., Pausch, R., Selker, T. & Eisenberg, M. (2005). Design principles for tools to support creative thinking. *Report of the NSF Workshop on Creativity Support Tools* | F | K | **Yes**: DOI | [link](https://doi.org/10.1184/R1/6621917.v1) |
| `HEWETT2005` | Hewett, T., Czerwinski, M., Terry, M., Nunamaker, J., Candy, L., Kules, B. & Sylvan, E. (2005). Creativity support tool evaluation methods and metrics. *NSF Workshop Report on Creativity Support Tools* | F | K | **Yes**: URL | [link](https://www.cs.umd.edu/hcil/CST/report.html) |
| `CARROLL2009` | Carroll, E. A., Latulipe, C., Fung, R. & Terry, M. (2009). Creativity factor evaluation: Towards a standardized survey metric for creativity support. *Proc. ACM Creativity & Cognition 2009, pp. 127-136* | E | K | **Yes**: All details | [link](https://doi.org/10.1145/1640233.1640255) |
| `CHERRY2014` | Cherry, E. & Latulipe, C. (2014). Quantifying the creativity support of digital tools through the Creativity Support Index. *ACM TOCHI 21(4), Article 21* | E | K | **Yes**: N | [link](https://doi.org/10.1145/2617588) |
| `FRICH2019` | Frich, J., MacDonald Vermeulen, L., Remy, C., Biskjaer, M. M. & Dalsgaard, P. (2019). Mapping the landscape of creativity support tools in HCI. *Proc. CHI 2019, Paper 389* | F | K | **Yes**: Paper count | [link](https://doi.org/10.1145/3290605.3300619) |
| `REMY2020` | Remy, C., MacDonald Vermeulen, L., Frich, J., Biskjaer, M. M. & Dalsgaard, P. (2020). Evaluating creativity support tools in HCI research. *Proc. ACM DIS 2020, pp. 457-476* | F | K | **Yes**: Paper count | [link](https://doi.org/10.1145/3357236.3395474) |
| `HORVITZ1999` | Horvitz, E. (1999). Principles of mixed-initiative user interfaces. *Proc. CHI '99, pp. 159-166* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/302979.303030) |
| `AMERSHI2019` | Amershi, S., Weld, D., Vorvoreanu, M., Fourney, A., Nushi, B., Collisson, P., Suh, J., Iqbal, S., Bennett, P. N., Inkpen, K., Teevan, J., Kikin-Gil, R. & Horvitz, E. (2019). Guidelines for Human-AI Interaction. *Proc. CHI 2019, Paper 3* | F | P | **Yes**: Guideline wording | [link](https://doi.org/10.1145/3290605.3300233) |
| `AMERSHI2014` | Amershi, S., Cakmak, M., Knox, W. B. & Kulesza, T. (2014). Power to the people: The role of humans in interactive machine learning. *AI Magazine 35(4):105-120* | F | K | **Yes**: All details | [link](https://doi.org/10.1609/aimag.v35i4.2513) |
| `CAKMAK2010` | Cakmak, M., Chao, C. & Thomaz, A. L. (2010). Designing interactions for robot active learners. *IEEE Trans. Autonomous Mental Development 2(2):108-118* | E | K | **Yes**: N | [link](https://doi.org/10.1109/TAMD.2010.2051030) |
| `KULESZA2015` | Kulesza, T., Burnett, M., Wong, W.-K. & Stumpf, S. (2015). Principles of explanatory debugging to personalize interactive machine learning. *Proc. IUI 2015, pp. 126-137* | E | V |  | [link](https://doi.org/10.1145/2678025.2701399) |
| `KULESZA2013` | Kulesza, T., Stumpf, S., Burnett, M., Yang, S., Kwan, I. & Wong, W.-K. (2013). Too much, too little, or just right? Ways explanations impact end users' mental models. *Proc. IEEE VL/HCC 2013, pp. 3-10* | E | K | **Yes**: N | [link](https://doi.org/10.1109/VLHCC.2013.6645235) |
| `PARASURAMAN1997` | Parasuraman, R. & Riley, V. (1997). Humans and automation: Use, misuse, disuse, abuse. *Human Factors 39(2):230-253* | F | K | **Yes**: All details | [link](https://doi.org/10.1518/001872097778543886) |
| `PARASURAMAN2010` | Parasuraman, R. & Manzey, D. H. (2010). Complacency and bias in human use of automation: An attentional integration. *Human Factors 52(3):381-410* | F | K | **Yes**: All details | [link](https://doi.org/10.1177/0018720810376055) |
| `LEE2004` | Lee, J. D. & See, K. A. (2004). Trust in automation: Designing for appropriate reliance. *Human Factors 46(1):50-80* | F | K | **Yes**: All details | [link](https://doi.org/10.1518/hfes.46.1.50_30392) |
| `BANSAL2021` | Bansal, G., Wu, T., Zhou, J., Fok, R., Nushi, B., Kamar, E., Ribeiro, M. T. & Weld, D. (2021). Does the whole exceed its parts? The effect of AI explanations on complementary team performance. *Proc. CHI 2021, Paper 81* | E | V |  | [link](https://doi.org/10.1145/3411764.3445717) |
| `BANSAL2019` | Bansal, G., Nushi, B., Kamar, E., Weld, D., Lasecki, W. & Horvitz, E. (2019). Updates in human-AI teams: Understanding and addressing the performance/compatibility tradeoff. *Proc. AAAI 2019, 33(01):2429-2437* | F | K | **Yes**: All details | [link](https://doi.org/10.1609/aaai.v33i01.33012429) |
| `ZHANG2020` | Zhang, Y., Liao, Q. V. & Bellamy, R. K. E. (2020). Effect of confidence and explanation on accuracy and trust calibration in AI-assisted decision making. *Proc. FAT* 2020, pp. 295-305* | E | P | **Yes**: N, task | [link](https://doi.org/10.1145/3351095.3372852) |
| `BUCINCA2021` | Buçinca, Z., Malaya, M. B. & Gajos, K. Z. (2021). To trust or to think: Cognitive forcing functions can reduce overreliance on AI in AI-assisted decision-making. *PACM HCI 5(CSCW1), Article 188* | E | V | Yes: Forcing-design details | [link](https://doi.org/10.1145/3449287) |
| `LEVY2021` | Levy, A., Agrawal, M., Satyanarayan, A. & Sontag, D. (2021). Assessing the impact of automated suggestions on decision making: Domain experts mediate model errors but take less initiative. *Proc. CHI 2021* | E | P | **Yes**: DOI | [link](https://doi.org/10.1145/3411764.3445522) |
| `POURSABZI2021` | Poursabzi-Sangdeh, F., Goldstein, D. G., Hofman, J. M., Wortman Vaughan, J. & Wallach, H. (2021). Manipulating and measuring model interpretability. *Proc. CHI 2021* | E | K | **Yes**: N | [link](https://doi.org/10.1145/3411764.3445315) |
| `VASCONCELOS2023` | Vasconcelos, H., Jörke, M., Grunde-McLaughlin, M., Gerstenberg, T., Bernstein, M. S. & Krishna, R. (2023). Explanations can reduce overreliance on AI systems during decision-making. *PACM HCI 7(CSCW1), Article 129* | E | K | **Yes**: N, details | [link](https://doi.org/10.1145/3579605) |
| `DIETVORST2018` | Dietvorst, B. J., Simmons, J. P. & Massey, C. (2018). Overcoming algorithm aversion: People will use imperfect algorithms if they can (even slightly) modify them. *Management Science 64(3):1155-1170* | E | K | **Yes**: Ns and effects | [link](https://doi.org/10.1287/mnsc.2016.2643) |
| `KOCIELNIK2019` | Kocielnik, R., Amershi, S. & Bennett, P. N. (2019). Will you accept an imperfect AI? Exploring designs for adjusting end-user expectations of AI systems. *Proc. CHI 2019, Paper 411* | E | K | **Yes**: N | [link](https://doi.org/10.1145/3290605.3300641) |
| `CAI2019` | Cai, C. J., Reif, E., Hegde, N., Hipp, J., Kim, B., Smilkov, D., Wattenberg, M., Viegas, F., Corrado, G. S., Stumpe, M. C. & Terry, M. (2019). Human-centered tools for coping with imperfect algorithms during medical decision-making. *Proc. CHI 2019, Paper 4* | E | K | **Yes**: N | [link](https://doi.org/10.1145/3290605.3300234) |
| `HEER2019` | Heer, J. (2019). Agency plus automation: Designing artificial intelligence into interactive systems. *PNAS 116(6):1844-1850* | F | K | **Yes**: All details | [link](https://doi.org/10.1073/pnas.1807184115) |
| `GAJOS2008` | Gajos, K. Z., Everitt, K., Tan, D. S., Czerwinski, M. & Weld, D. S. (2008). Predictability and accuracy in adaptive user interfaces. *Proc. CHI 2008, pp. 1271-1274* | E | K | **Yes**: N | [link](https://doi.org/10.1145/1357054.1357252) |
| `FIEBRINK2011` | Fiebrink, R., Cook, P. R. & Trueman, D. (2011). Human model evaluation in interactive supervised learning. *Proc. CHI 2011, pp. 147-156* | E | K | **Yes**: All details | [link](https://doi.org/10.1145/1978942.1978965) |
| `FIEBRINK2009` | Fiebrink, R., Cook, P. R. & Trueman, D. (2009). Play-along mapping of musical controllers. *Proc. ICMC 2009* | F | K | **Yes**: Item URL | [link](https://quod.lib.umich.edu/i/icmc/) |
| `LOUIE2020` | Louie, R., Coenen, A., Huang, C. Z., Terry, M. & Cai, C. J. (2020). Novice-AI Music Co-Creation via AI-Steering Tools for Deep Generative Models. *Proc. CHI 2020* | E | V |  | [link](https://doi.org/10.1145/3313831.3376739) |
| `LOUIE2022` | Louie, R., Engel, J. & Huang, C.-Z. A. (2022). Expressive communication: Evaluating developments in generative models and steering interfaces for music creation. *Proc. IUI 2022* | E | K | **Yes**: Findings | [link](https://doi.org/10.1145/3490099.3511159) |
| `HUANG2020` | Huang, C.-Z. A., Koops, H. V., Newton-Rex, E., Dinculescu, M. & Cai, C. J. (2020). AI Song Contest: Human-AI co-creation in songwriting. *Proc. ISMIR 2020* | E | V |  | [link](https://arxiv.org/abs/2010.05388) |
| `SUH2021` | Suh, M., Youngblom, E., Terry, M. & Cai, C. J. (2021). AI as social glue: Uncovering the roles of deep generative AI during social music composition. *Proc. CHI 2021* | E | K | **Yes**: N | [link](https://doi.org/10.1145/3411764.3445219) |
| `FRID2020` | Frid, E., Gomes, C. & Jin, Z. (2020). Music creation by example. *Proc. CHI 2020* | E | K | **Yes**: Details | [link](https://doi.org/10.1145/3313831.3376514) |
| `MCCORMACK2019` | McCormack, J., Gifford, T., Hutchings, P., Llano Rodriguez, M. T., Yee-King, M. & d'Inverno, M. (2019). In a silent way: Communication between AI and improvising musicians beyond sound. *Proc. CHI 2019, Paper 38* | E | P | **Yes**: N; real vs false values | [link](https://doi.org/10.1145/3290605.3300268) |
| `SIMON2008` | Simon, I., Morris, D. & Basu, S. (2008). MySong: Automatic accompaniment generation for vocal melodies. *Proc. CHI 2008, pp. 725-734* | E | K | **Yes**: Details | [link](https://doi.org/10.1145/1357054.1357169) |
| `ZHOU2021` | Zhou, Y., Koyama, Y., Goto, M. & Igarashi, T. (2021). Interactive exploration-exploitation balancing for generative melody composition. *Proc. IUI 2021* | E | K | **Yes**: Whether this is the intended paper | [link](https://doi.org/10.1145/3397481.3450663) |
| `DERUTY2022` | Deruty, E. et al. (2022). On the development and practice of AI technology for contemporary popular music production. *Venue unclear in notes (listed as CHI 2022 and TISMIR 2022)* | E | NR | **Yes**: Venue, all details | missing |
| `JOHNSON2013` | Johnson, B., Song, Y., Murphy-Hill, E. & Bowdidge, R. (2013). Why don't software developers use static analysis tools to find bugs?. *Proc. ICSE 2013, pp. 672-681* | E | K | **Yes**: N | [link](https://doi.org/10.1109/ICSE.2013.6606613) |
| `SADOWSKI2018` | Sadowski, C., Aftandilian, E., Eagle, A., Miller-Cushon, L. & Jaspan, C. (2018). Lessons from building static analysis tools at Google. *Communications of the ACM 61(4):58-66* | E | K | **Yes**: Target figure | [link](https://doi.org/10.1145/3188720) |
| `ANCKER2017` | Ancker, J. S., Edwards, A., Nosal, S., Hauser, D., Mauer, E. & Kaushal, R. (2017). Effects of workload, work complexity, and repeated alerts on alert fatigue in a clinical decision support system. *BMC Medical Informatics and Decision Making 17, 36* | E | K | **Yes**: Details | [link](https://doi.org/10.1186/s12911-017-0430-8) |
| `KANDEL2012` | Kandel, S., Parikh, R., Paepcke, A., Hellerstein, J. M. & Heer, J. (2012). Profiler: Integrated statistical analysis and visualization for data quality assessment. *Proc. AVI 2012, pp. 547-554* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/2254556.2254659) |
| `MAUCH2015` | Mauch, M., Cannam, C., Bittner, R., Fazekas, G., Salamon, J., Dai, J., Bello, J. & Dixon, S. (2015). Computer-aided melody note transcription using the Tony software: Accuracy and efficiency. *Proc. TENOR 2015, Paris, pp. 23-30* | E | P | **Yes**: Obtain full text before citing any figure | [link](https://doi.org/10.5281/zenodo.1289636) |
| `MAUCH2014-SLIDES` | Mauch, M., Cannam, C. & Fazekas, G. (2014). Tony (presentation slides). *SEMPRE 2014* | E | V |  | [link](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf) |
| `CANNAM2010` | Cannam, C., Landone, C. & Sandler, M. (2010). Sonic Visualiser: An open source application for viewing, analysing, and annotating music audio files. *Proc. ACM Multimedia 2010, pp. 1467-1468* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/1873951.1874248) |
| `ARXIV2111.03895` | [Authors not recorded in notes] (n.d.). Digital Audio Processing Tools for Music Corpus Studies. *arXiv 2111.03895* | DOC | V | Yes: Authors, year | [link](https://arxiv.org/pdf/2111.03895) |
| `BRYAN2014` | Bryan, N. J., Mysore, G. J. & Wang, G. (2014). ISSE: An interactive source separation editor. *Proc. CHI 2014, pp. 257-266* | E | P | **Yes**: DOI; study N and metrics | [link](https://doi.org/10.1145/2556288.2557253) |
| `BRYAN2014-SLIDES` | Bryan, N. J. (2014). ISSE (author presentation slides). *Author website* | F | V |  | [link](https://njb.github.io/research/ISSE-I.pdf) |
| `BRYAN2013` | Bryan, N. J. & Mysore, G. J. (2013). An efficient posterior regularized latent variable model for interactive sound source separation. *Proc. ICML 2013, PMLR 28(3):208-216* | F | K | **Yes**: All details | [link](https://proceedings.mlr.press/v28/bryan13.html) |
| `SMARAGDIS2009` | Smaragdis, P. & Mysore, G. J. (2009). Separation by 'humming': User-guided sound extraction from monophonic mixtures. *Proc. IEEE WASPAA 2009* | F | K | **Yes**: DOI | [link](https://doi.org/10.1109/ASPAA.2009.5346542) |
| `BENETOS2013` | Benetos, E., Dixon, S., Giannoulis, D., Kirchhoff, H. & Klapuri, A. (2013). Automatic music transcription: Challenges and future directions. *Journal of Intelligent Information Systems 41(3):407-434* | F | K | **Yes**: All details | [link](https://doi.org/10.1007/s10844-013-0258-3) |
| `BENETOS2019` | Benetos, E., Dixon, S., Duan, Z. & Ewert, S. (2019). Automatic music transcription: An overview. *IEEE Signal Processing Magazine 36(1):20-30* | F | K | **Yes**: Content | [link](https://doi.org/10.1109/MSP.2018.2869928) |
| `KIRCHHOFF2013` | Kirchhoff, H., Dixon, S. & Klapuri, A. (2013). Missing template estimation for user-assisted music transcription. *Proc. ICASSP 2013* | E | K | **Yes**: DOI missing | missing |
| `CAMBOUROPOULOS2008` | Cambouropoulos, E. (2008). Voice and stream: Perceptual and computational modeling of voice separation. *Music Perception 26(1):75-94* | F | K | **Yes**: All details | [link](https://doi.org/10.1525/mp.2008.26.1.75) |
| `HURON2001` | Huron, D. (2001). Tone and voice: A derivation of the rules of voice-leading from perceptual principles. *Music Perception 19(1):1-64* | F | K | **Yes**: All details | [link](https://doi.org/10.1525/mp.2001.19.1.1) |
| `CHEW2005` | Chew, E. & Wu, X. (2005). Separating voices in polyphonic music: A contig mapping approach. *In Computer Music Modeling and Retrieval (CMMR 2004), LNCS 3310, pp. 1-20* | F | K | **Yes**: All details | [link](https://doi.org/10.1007/978-3-540-31807-1_1) |
| `MCLEOD2016` | McLeod, A. & Steedman, M. (2016). HMM-based voice separation of MIDI performance. *Journal of New Music Research 45(1):17-26* | F | K | **Yes**: DOI | [link](https://doi.org/10.1080/09298215.2015.1136650) |
| `KARYSTINAIOS2023` | Karystinaios, E., Foscarin, F. & Widmer, G. (2023). Musical voice separation as link prediction: Modeling a musical perception task as a multi-trajectory tracking problem. *Proc. IJCAI 2023* | F | K | **Yes**: DOI | [link](https://doi.org/10.24963/ijcai.2023/439) |
| `MEREDITH2002` | Meredith, D., Lemström, K. & Wiggins, G. A. (2002). Algorithms for discovering repeated patterns in multidimensional representations of polyphonic music. *Journal of New Music Research 31(4):321-345* | F | K | **Yes**: All details | [link](https://doi.org/10.1076/jnmr.31.4.321.14162) |
| `JANSSEN2014` | Janssen, B., de Haas, W. B., Volk, A. & van Kranenburg, P. (2014). Finding repeated patterns in music: State of knowledge, challenges, perspectives. *In Sound, Music, and Motion (CMMR 2013), LNCS 8905, pp. 277-297* | F | K | **Yes**: All details | [link](https://doi.org/10.1007/978-3-319-12976-1_18) |
| `REN2017` | Ren, I. Y., Koops, H. V., Volk, A. & Swierstra, W. (2017). In search of the consensus among musical pattern discovery algorithms. *Proc. ISMIR 2017* | E | K | **Yes**: URL and findings | [link](https://archives.ismir.net/ismir2017/paper/000080.pdf) |
| `MACKAY2000` | Mackay, W. E. (2000). Responding to cognitive overload: co-adaptation between users and technology. *Intellectica 30(1):177-193* | F | K | **Yes**: All details; URL missing | missing |
| `BEAUDOUIN2021` | Beaudouin-Lafon, Bødker & Mackay (2021). Generative theories of interaction. *ACM TOCHI 28(6)* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/3468505) |
| `GARCIA2012` | Garcia, J., Tsandilas, T., Agon, C. & Mackay, W. (2012). Interactive paper substrates to support musical creation. *Proc. CHI 2012, pp. 1825-1828* | F | P | **Yes**: Resolve DOI conflict | [link](https://doi.org/10.1145/2207676.2208316) |
| `GARCIA2014-PC` | Garcia, J., Tsandilas, T., Agon, C. & Mackay, W. E. (2014). PaperComposer: Creating Interactive Paper Interfaces for Music Composition. *Proc. IHM '14, Lille* | F | V |  | [link](https://doi.org/10.1145/2670444.2670450) |
| `GARCIA2014-POLY` | Garcia, J., Tsandilas, T., Agon, C. & Mackay, W. E. (2014). Structured observation with polyphony: A multifaceted tool for studying music composition. *Proc. ACM DIS 2014, pp. 199-208* | E | K | **Yes**: N and findings | [link](https://doi.org/10.1145/2598510.2598512) |
| `GARCIA-INKSPLORER` | Garcia, J. et al. (n.d.). InkSplorer. *Not recorded (about 2011)* | E | NR | **Yes**: All details | missing |
| `ASSAYAG1999` | Assayag, G., Rueda, C., Laurson, M., Agon, C. & Delerue, O. (1999). Computer-assisted composition at IRCAM: From PatchWork to OpenMusic. *Computer Music Journal 23(3):59-72* | F | K | **Yes**: All details | [link](https://doi.org/10.1162/014892699559896) |
| `BRESSON2011` | Bresson, J., Agon, C. & Assayag, G. (2011). OpenMusic: Visual programming environment for music composition, analysis and research. *Proc. ACM Multimedia 2011, pp. 743-746* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/2072298.2072357) |
| `AGOSTINI2015` | Agostini, A. & Ghisi, D. (2015). A Max library for musical notation and computer-aided composition. *Computer Music Journal 39(2):11-27* | F | K | **Yes**: All details | [link](https://doi.org/10.1162/COMJ_a_00296) |
| `FOBER2012` | Fober, D., Orlarey, Y. & Letz, S. (2012). INScore: An environment for the design of live music scores. *Proc. Linux Audio Conference 2012* | F | K | **Yes**: URL | [link](https://hal.science/hal-02158803) |
| `HULLMAN2019` | Hullman, J., Qiao, X., Correll, M., Kale, A. & Kay, M. (2019). In pursuit of error: A survey of uncertainty visualization evaluation. *IEEE TVCG 25(1):903-913* | F | K | **Yes**: Details | [link](https://doi.org/10.1109/TVCG.2018.2864889) |
| `KAY2016` | Kay, M., Kola, T., Hullman, J. R. & Munson, S. A. (2016). When (ish) is my bus? User-centered visualizations of uncertainty in everyday, mobile predictive systems. *Proc. CHI 2016, pp. 5092-5103* | E | K | **Yes**: N, effects | [link](https://doi.org/10.1145/2858036.2858558) |
| `FERNANDES2018` | Fernandes, M., Walls, L., Munson, S., Hullman, J. & Kay, M. (2018). Uncertainty displays using quantile dotplots or CDFs improve transit decision-making. *Proc. CHI 2018, Paper 144* | E | K | **Yes**: N, effects | [link](https://doi.org/10.1145/3173574.3173718) |
| `JOSLYN2012` | Joslyn, S. L. & LeClerc, J. E. (2012). Uncertainty forecasts improve weather-related decisions and attenuate the effects of forecast error. *Journal of Experimental Psychology: Applied 18(1):126-140* | E | K | **Yes**: N, effects | [link](https://doi.org/10.1037/a0025185) |
| `GUO2017` | Guo, C., Pleiss, G., Sun, Y. & Weinberger, K. Q. (2017). On calibration of modern neural networks. *Proc. ICML 2017, PMLR 70:1321-1330* | E | K | **Yes**: Details | [link](https://proceedings.mlr.press/v70/guo17a.html) |
| `HEALEY2012` | Healey, C. G. & Enns, J. T. (2012). Attention and visual memory in visualization and computer graphics. *IEEE TVCG 18(7):1170-1188* | F | K | **Yes**: All details | [link](https://doi.org/10.1109/TVCG.2011.127) |
| `BIRCH2012` | Birch, J. (2012). Worldwide prevalence of red-green color deficiency. *Journal of the Optical Society of America A 29(3):313-320* | E | K | **Yes**: Prevalence figures | [link](https://doi.org/10.1364/JOSAA.29.000313) |
| `MACHADO2009` | Machado, G. M., Oliveira, M. M. & Fernandes, L. A. F. (2009). A physiologically-based model for simulation of color vision deficiency. *IEEE TVCG 15(6):1291-1298* | F | K | **Yes**: All details | [link](https://doi.org/10.1109/TVCG.2009.113) |
| `COCKBURN2009` | Cockburn, A., Karlson, A. & Bederson, B. B. (2009). A review of overview+detail, zooming, and focus+context interfaces. *ACM Computing Surveys 41(1), Article 2* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/1456650.1456652) |
| `HORNBAEK2002` | Hornbæk, K., Bederson, B. B. & Plaisant, C. (2002). Navigation patterns and usability of zoomable user interfaces with and without an overview. *ACM TOCHI 9(4):362-389* | E | K | **Yes**: N | [link](https://doi.org/10.1145/586081.586086) |
| `FURNAS1986` | Furnas, G. W. (1986). Generalized fisheye views. *Proc. CHI '86, pp. 16-23* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/22627.22342) |
| `PERLIN1993` | Perlin, K. & Fox, D. (1993). Pad: An alternative approach to the computer interface. *Proc. SIGGRAPH '93, pp. 57-64* | F | K | **Yes**: All details | [link](https://doi.org/10.1145/166117.166125) |
| `SHNEIDERMAN1996` | Shneiderman, B. (1996). The eyes have it: A task by data type taxonomy for information visualizations. *Proc. IEEE Symp. Visual Languages, pp. 336-343* | F | K | **Yes**: All details | [link](https://doi.org/10.1109/VL.1996.545307) |

## Books (7)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `CSIKSZENTMIHALYI1990` | Csikszentmihalyi, M. (1990). Flow: The Psychology of Optimal Experience. *Harper & Row* | F | K | **Yes**: Edition/publisher | missing |
| `FITTS1967` | Fitts & Posner (1967). Human Performance. *Brooks/Cole* | F | K | **Yes**: All details | missing |
| `RASKIN2000` | Raskin, J. (2000). The Humane Interface. *Addison-Wesley* | F | K | **Yes**: All details | missing |
| `NIELSEN1993` | Nielsen, J. (1993). Usability Engineering. *Academic Press* | F | K | **Yes**: All details | missing |
| `TOSELLI2011` | Toselli, A. H., Vidal, E. & Casacuberta, F. (2011). Multimodal Interactive Pattern Recognition and Applications. *Springer* | F | K | **Yes**: All details | [link](https://doi.org/10.1007/978-0-85729-479-1) |
| `WARE2020` | Ware, C. (2020). Information Visualization: Perception for Design (4th ed.). *Morgan Kaufmann* | F | K | **Yes**: DOI | [link](https://doi.org/10.1016/C2016-0-02395-1) |
| `HERMANN2011` | Hermann, T., Hunt, A. & Neuhoff, J. G. (Eds.) (2011). The Sonification Handbook. *Logos Verlag, Berlin* | F | K | **Yes**: All details | [link](https://sonification.de/handbook/) |

## Book chapters (3)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `NASH2014-CH` | Nash, C. & Blackwell, A. F. (2014). Flow of Creative Interaction with Digital Music Notations. *In Collins, Kapralos & Tessler (eds), The Oxford Handbook of Interactive Audio, OUP* | F | V |  | [link](https://doi.org/10.1093/oxfordhb/9780199797226.013.023) |
| `FIEBRINK2018` | Fiebrink, R. & Caramiaux, B. (2018). The machine learning algorithm as creative musical tool. *In Dean & McLean (eds), The Oxford Handbook of Algorithmic Music, OUP* | F | K | **Yes**: All details | [link](https://arxiv.org/abs/1611.00379) |
| `PADILLA2022` | Padilla, L., Kay, M. & Hullman, J. (2022). Uncertainty visualization. *In Computational Statistics in Data Science, Wiley* | F | K | **Yes**: All details | [link](https://doi.org/10.1002/9781118445112.stat08296) |

## Talks and video (1)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `VICTOR2012` | Victor, B. (2012). Inventing on Principle (talk). *CUSEC 2012 (venue unverified)* | S | K | **Yes**: Venue; URL missing | missing |

## Official documentation and manuals (51)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `COLLINS-MIREX` | Collins, T. (task organiser) (2013). MIREX Discovery of Repeated Themes & Sections task. *MIREX wiki* | E | K | **Yes**: URL | [link](https://www.music-ir.org/mirex/wiki/2013:Discovery_of_Repeated_Themes_%26_Sections) |
| `ABLETON-LIVE12` | Ableton (n.d.). Live 12 Manual: Editing MIDI (§11.2, 11.4-11.8). *Ableton Live 12* | DOC | V |  | [link](https://www.ableton.com/en/live-manual/12/editing-midi/) |
| `STEINBERG-SELECT-N8` | Steinberg (n.d.). Selecting Note Events Using the Select Submenu. *Nuendo 8 / Cubase shared docs (old version)* | DOC | V | Yes: Current Cubase behaviour | [link](https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html) |
| `APPLE-LOGIC-TRANSFORM` | Apple (n.d.). MIDI Transform selection conditions. *Logic Pro User Guide (Mac)* | DOC | V |  | [link](https://support.apple.com/guide/logicpro/lgcp2158ce70/mac) |
| `APPLE-LOGIC-SELECTNOTES-AR` | Apple (n.d.). Select notes in the Piano Roll Editor (ar-ae locale). *Logic Pro User Guide (Mac)* | DOC | P | **Yes**: Body | [link](https://support.apple.com/ar-ae/guide/logicpro/lgcpa906bc30/mac) |
| `APPLE-LOGIC-SELECTNOTES-1073` | Apple (n.d.). Select notes in the Piano Roll Editor. *Logic Pro 10.7.3* | DOC | V | Yes: Current Select submenu | [link](https://support.apple.com/en-gw/guide/logicpro/lgcpa906bc30/10.7.3/mac) |
| `APPLE-LOGIC9-SPLITCHORDS` | Apple (n.d.). Splitting Chords in the Piano Roll Editor. *Logic Pro 9.1.6 manual (old version)* | DOC | V | Yes: Current Logic version | [link](https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html) |
| `APPLE-LOGIC-DEMIX` | Apple (n.d.). Demix MIDI regions (Separate MIDI Events by channel / by note pitch). *Logic Pro User Guide (Mac; 13.0 first in version list)* | DOC | V |  | [link](https://support.apple.com/guide/logicpro/lgcpf7c0f28c/mac) |
| `APPLE-LOGIC-IPAD-SHORTEN` | Apple (n.d.). Shorten overlaps. *Logic Pro for iPad 1.1* | DOC | NR | **Yes**: Content | [link](https://support.apple.com/ro-md/guide/logicpro-ipad/shorten-overlaps-lpipb2ca9f41/1.1/ipados/17.0) |
| `APPLE-LOGIC101-TRANSFORM-EX` | Apple (n.d.). MIDI Transform window examples. *Logic Pro 10.1 help* | DOC | NR | **Yes**: Content | [link](https://help.apple.com/logicpro/mac/10.1/en.lproj/lgcp2159199c.html) |
| `APPLE-LOGIC122-EVENTLIST` | Apple (n.d.). Select events in the Event List. *Logic Pro 12.2 guide* | DOC | NR | **Yes**: Content | [link](https://support.apple.com/en-za/guide/logicpro/lgcp2158bb90/12.2/mac/15.6) |
| `FENDER-STUDIOPRO-NOTEEDITOR` | Fender (n.d.). Note Editor. *Fender Studio Pro 8.2 (formerly PreSonus Studio One) manual* | DOC | V |  | [link](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm) |
| `AVID-PT123-OTHERCRITERIA` | Avid (n.d.). Select/Split Notes Settings: Other Criteria. *Pro Tools First Help 12.3* | DOC | V |  | [link](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.49.html) |
| `AVID-PT123-PITCHRANGE` | Avid (n.d.). Selecting a Pitch Range of Notes. *Pro Tools First Help 12.3* | DOC | NR | **Yes**: Content | [link](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.52.html) |
| `AVID-PT123-SELECTSPLIT` | Avid (n.d.). Select/Split Notes. *Pro Tools First Help 12.3* | DOC | NR | **Yes**: Content | [link](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.47.html) |
| `AVID-PT120-SETTINGS` | Avid (n.d.). Select/Split Notes Settings. *Pro Tools First Help 12.0* | DOC | NR | **Yes**: Content | [link](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.48.html) |
| `AVID-PT120-SELECTSPLITTING` | Avid (n.d.). Selecting and Splitting Notes. *Pro Tools First Help 12.0* | DOC | NR | **Yes**: Content | [link](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.51.html) |
| `AVID-PT120-NOTESELECTOR` | Avid (n.d.). Selecting Only MIDI Notes Using the Note Selector Tool. *Pro Tools First Help 12.0* | DOC | NR | **Yes**: Content | [link](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/MIDI1.EditMIDI.29.018.html) |
| `AVID-SIBELIUS-REF-2020.3` | Avid (n.d.). Sibelius Reference 2020.3 (PDF). *Sibelius 2020.3* | DOC | NR | **Yes**: Content | [link](https://resources.avid.com/SupportFiles/Sibelius/2020.3/Sibelius_Reference.pdf) |
| `IMAGELINE-FL-PIANOROLL` | Image-Line (n.d.). Piano roll. *FL Studio Online Manual* | DOC | V |  | [link](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm) |
| `DORICO51-FILTERS` | Steinberg (n.d.). Filters. *Dorico Pro 5.1* | DOC | V |  | [link](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_selecting/write_mode_filters_r.html) |
| `DORICO2-EXPLODE` | Steinberg (n.d.). Exploding music onto multiple staves. *Dorico 2 (old version)* | DOC | V | Yes: Current version | [link](https://steinberg.help/dorico/v2/en/dorico/topics/write_mode/write_mode_arranging_exploding_t.html) |
| `DORICO51-REDUCE` | Steinberg (n.d.). Reducing music onto fewer staves. *Dorico Pro 5.1* | DOC | NR | **Yes**: Content | [link](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_arranging_tools/write_mode_arranging_reducing_t.html) |
| `MUSESCORE-HANDBOOK-SELECT` | MuseScore (n.d.). Selecting elements. *MuseScore Handbook (version unstated)* | DOC | V |  | [link](https://handbook.musescore.org/basics/selecting-elements) |
| `BITWIG-NOTEEVENTS` | Bitwig (n.d.). Working with Note Events. *Bitwig User Guide (latest; 2026 footer)* | DOC | V |  | [link](https://www.bitwig.com/userguide/latest/working_with_note_events) |
| `REAPER7-WHATSNEW` | Cockos (n.d.). What's New in REAPER 7 (summary PDF). *REAPER 7* | DOC | NR | **Yes**: Content | [link](https://www.reaper.fm:443/userguide/WhatsNewReaper7Summary_r2.pdf) |
| `REAPER-UG524-MIRROR` | Cockos (unofficial mirror) (n.d.). REAPER User Guide v5.24 (PDF mirror). *REAPER 5.24* | DOC | NR | **Yes**: Content | [link](https://www.washcoll.edu/academic_departments/theatre-and-dance/production_resources_documents/reaper-user-guide-v524pdf.pdf) |
| `ARDOUR-NOTESELECTION` | Ardour (n.d.). Note Selection. *Ardour Manual* | DOC | NR | **Yes**: Content | [link](https://manual.ardour.org/editing-and-arranging/edit-midi/note-selection/) |
| `ROLAND-MV8800-P197` | Roland (via ManualsLib) (n.d.). Extracting specific note events (Split Notes). *Roland MV-8800 manual p.197* | DOC | NR | **Yes**: Content | [link](https://www.manualslib.com/manual/141880/Roland-Mv-8800.html?page=197) |
| `CELEMONY-M5-NAMODE` | Celemony (n.d.). Note Assignment Mode. *Melodyne 5 editor help* | DOC | V |  | [link](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live) |
| `CELEMONY-M5-NATOOLS` | Celemony (n.d.). Tools for note assignment. *Melodyne 5 essential help* | DOC | V |  | [link](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live) |
| `CELEMONY-M5-PLAYBACK` | Celemony (n.d.). Playback, navigation, zooming (incl. Editing Mix Fader). *Melodyne 5 studio help* | DOC | V | Yes: Zoom shortcut | [link](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live) |
| `CELEMONY-M5-QUANTIZE` | Celemony (n.d.). Quantize Time Macro. *Melodyne 5 studio help* | DOC | V | Yes: Quote wording | [link](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic) |
| `CELEMONY-M5-STUDIO-PDF` | Celemony (n.d.). Melodyne Studio 5 manual (PDF). *Melodyne 5* | DOC | NR | **Yes**: Content | [link](https://helpcenter.celemony.com/M5/pdf/melodyneStudio5/en?env=live) |
| `CELEMONY-M5-ALGOINSPECTOR` | Celemony (n.d.). Algorithm Inspector. *Melodyne 5 editor help* | DOC | NR | **Yes**: Content | [link](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_2?env=live) |
| `SV-TONY-PAGE` | Queen Mary University of London (Sonic Visualiser team) (n.d.). Tony. *sonicvisualiser.org* | DOC | V |  | [link](https://sonicvisualiser.org/tony) |
| `IZOTOPE-RX6-FINDSIMILAR` | iZotope (n.d.). Find Similar. *iZotope RX 6 docs* | DOC | V |  | [link](https://downloads.izotope.com/docs/rx6/43-find-similar/index.html) |
| `SPECTRALAYERS8-SELECTSIMILAR` | Steinberg (n.d.). Selecting Similar Patterns. *SpectraLayers 8 Pro help* | DOC | V |  | [link](https://download.steinberg.net/downloads_software/SpectraLayers_8/help/Pro/_selecting_similar_patterns.html) |
| `SPECTRALAYERS13-HARMONICS` | Steinberg (n.d.). Harmonics Selection. *SpectraLayers 13 Pro help* | DOC | V |  | [link](https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html) |
| `KAKOUNE-KEYS` | Kakoune project (n.d.). keys.asciidoc. *Kakoune documentation (GitHub)* | DOC | V |  | [link](https://raw.githubusercontent.com/mawww/kakoune/master/doc/pages/keys.asciidoc) |
| `KAKOUNE-WIKI-SELCOMB` | Kakoune project (n.d.). Selections combinations. *Kakoune wiki* | DOC | V |  | [link](https://www.github.com/mawww/kakoune/wiki/Selections-combinations) |
| `HELIX-KEYMAP` | Helix project (n.d.). Keymap. *Helix documentation* | DOC | V |  | [link](https://docs.helix-editor.com/keymap.html) |
| `VIMHELP-REPEAT` | Vim project (n.d.). repeat.txt. *vimhelp.org* | DOC | V | Yes: Quote wording | [link](https://vimhelp.org/repeat.txt.html) |
| `VSCODE-BASICEDITING` | Microsoft (n.d.). Basic editing: Multiple selections. *Visual Studio Code docs* | DOC | V | Yes: Quote wording | [link](https://code.visualstudio.com/docs/editing/codebasics) |
| `ADOBE-PS-ADDSUBTRACT` | Adobe (n.d.). Add to and subtract from selections. *Adobe Photoshop helpx* | DOC | V | Yes: Quote wording | [link](https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html) |
| `BLENDER-MANUAL-UNDOREDO` | Blender Foundation (n.d.). Undo & Redo. *Blender Manual 4.5* | DOC | NR | **Yes**: Content | [link](https://docs.blender.org/manual/en/4.5/interface/undo_redo.html) |
| `PARAVIEW-SELECTINGDATA` | ParaView project (n.d.). User's Guide: Selecting Data (§7.1-7.7). *ParaView documentation (latest)* | DOC | V |  | [link](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html) |
| `APPLE-FCP-SKIM` | Apple (n.d.). Skim media in Final Cut Pro for Mac. *Final Cut Pro 13.0* | DOC | V |  | [link](https://support.apple.com/guide/final-cut-pro/skim-media-vere9ba3609/mac) |
| `AUDACITY-SPECTRALSEL` | Audacity team (n.d.). Spectral Selection. *Audacity manual* | DOC | V |  | [link](https://manual.audacityteam.org/man/spectral_selection.html) |
| `PRAAT-SOUNDEDITOR` | Praat project (n.d.). SoundEditor. *Praat manual* | DOC | V |  | [link](https://www.fon.hum.uva.nl/praat/manual/SoundEditor.html) |
| `RESOLVE19-SITE` | Third-party site (n.d.). DaVinci Resolve 19 shortcuts page. *Google Sites* | PR | P | **Yes**: Everything | [link](https://sites.google.com/view/davinciresolve19) |

## Source code (1)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `BLENDER-DEFAULT-KEYMAP` | Blender Foundation (n.d.). blender_default.py (default keymap). *Blender source, GitHub mirror, main branch (read 2026-12-21)* | SRC | V | Yes: Line numbers drift on main | [link](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py) |

## Forum posts, reviews, blogs and practitioner articles (45)

| ID | Source | Ev. | Ver. | Check before publishing | Link |
|---|---|---|---|---|---|
| `FORUM-STEINBERG-TOPNOTE-2021` | ollegitarr, Martin.Jirsak, steve (Steinberg forum) (2021). No selection of top note, really?. *Steinberg forum (Cubase)* | PR | V |  | [link](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998) |
| `FORUM-STEINBERG-TOPNOTE-12070` | rgames, steve, ezhyg, esimone00 (Steinberg forum) (2023). Still no way to select top note in chord with more than four notes as of 12.0.70. *Steinberg forum (Cubase)* | PR | V |  | [link](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888) |
| `FORUM-STEINBERG-NOTENUMBER` | Steinberg forum user (n.d.). Logical Editor: Please add a 'Note Number in Chord (highest = 0)'. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/logical-editor-please-add-a-note-number-in-chord-highest-0/685155) |
| `FORUM-STEINBERG-LITTLEWISHES` | Steinberg forum user (n.d.). Little wishes: play key editor selection as Cubase. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/little-wishes-play-key-editor-selection-as-cubase/835519) |
| `FORUM-STEINBERG-LOGIC-HIGHLOW` | Steinberg forum user (n.d.). Logic 'Select Highest / Lowest Note' function - Cubase equivalent?. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/logic-select-highest-lowest-note-function-cubase-equivalent/103544) |
| `FORUM-STEINBERG-KEYEDITOR-JUMPS` | Steinberg forum user (n.d.). Key Editor jumps to Start when Selecting a New Track Event. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/key-editor-jumps-to-start-when-selecting-a-new-track-event/958703.md) |
| `FORUM-STEINBERG-DORICO-VOICEFILTERS` | Steinberg forum user (n.d.). Voice filters in key commands. *Steinberg forum (Dorico)* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/voice-filters-in-key-commands/97646) |
| `FORUM-STEINBERG-DORICO-FILTERKEYS` | Steinberg forum user (n.d.). Keyboard Shortcuts for filter. *Steinberg forum (Dorico)* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/keyboard-shortcuts-for-filter/112654) |
| `FORUM-STEINBERG-EXPLODE-2025` | Nuggethead, Christian_R, Flog426369, Estigy, Derrek, Janus, Rinaldo (Steinberg forum) (2025). How smart is Explode?. *Steinberg forum (Dorico)* | PR | V |  | [link](https://forums.steinberg.net/t/how-smart-is-explode/986668.md) |
| `FORUM-STEINBERG-SPLITCHORDS` | Steinberg forum user (n.d.). Splitting Chords notes into Individual Tracks?. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/splitting-chords-notes-into-individual-tracks/639152) |
| `FORUM-STEINBERG-DORICO-ELEMENTS` | Steinberg forum user (n.d.). Dorico 5 elements missing reduce/explode. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/dorico-5-elements-missing-reduce-explode/858837) |
| `FORUM-STEINBERG-SELECTTOP-70065` | Steinberg forum user (n.d.). Select top note, bottom note, etc. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/select-top-note-bottom-note-etc/70065) |
| `FORUM-STEINBERG-SELECTTOP-75087` | Steinberg forum user (n.d.). Logical Editor, Select Top Notes In Chord. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/logical-editor-select-top-notes-in-chord/75087) |
| `FORUM-STEINBERG-SELECTTOP-932467` | Steinberg forum user (n.d.). Very simple problem: Can't select the top note. *Steinberg forum* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/very-simple-problem-cant-select-the-top-note/932467) |
| `FORUM-STEINBERG-EXPLODE-VOICES` | Steinberg forum user (n.d.). Explode Issue When Voices are Involved. *Steinberg forum (Dorico)* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/explode-issue-when-voices-are-involved/945388) |
| `FORUM-STEINBERG-DORICO-REGISTER` | Steinberg forum user (n.d.). Filter notes by register or rhythm. *Steinberg forum (Dorico)* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/filter-notes-by-register-or-rhythm/1041062) |
| `FORUM-STEINBERG-THREEVOICES` | Steinberg forum user (n.d.). How to 'split' three voices over two instruments. *Steinberg forum (Dorico)* | PR | NR | **Yes**: Body | [link](https://forums.steinberg.net/t/how-to-split-three-voices-over-two-instruments/96490) |
| `FORUM-IMAGELINE-GHOST` | Image-Line forum user (n.d.). Selection of ghost notes in piano roll. *Image-Line forum* | PR | NR | **Yes**: Body | [link](https://forum.image-line.com/viewtopic.php?p=2021150) |
| `REAPER-ACCESS-WIKI` | REAPER Accessibility Wiki contributors (n.d.). Editing MIDI in REAPER using OSARA. *REAPER Accessibility Wiki* | PR | V |  | [link](https://reaperaccessibility.com/wiki/Editing_midi_in_reaper_using_osara) |
| `ADMIRAL-BUMBLEBEE-REAPER` | Admiral Bumblebee (2018). REAPER multitrack MIDI editing. *admiralbumblebee.com (blog)* | PR | V |  | [link](https://www.admiralbumblebee.com/music/2018/07/28/reaper-multitrack-midi-editing) |
| `SOS-CUBASE-CHORDTOOLS` | Sound On Sound (2018). Cubase piano roll chord tools. *Sound On Sound (Dec 2018)* | PR | V |  | [link](https://www.soundonsound.com/techniques/cubase-piano-roll-chord-tools) |
| `MUSESCORE-NODE-309568` | chrismcqueenmusic, mike320, Raymond Wicquart, Marc Sabatella (MuseScore forum) (n.d.). Select Top Note or Bottom Note of chords. *MuseScore forum* | PR | V |  | [link](https://musescore.org/en/node/309568) |
| `MUSESCORE-NODE-270649` | MuseScore forum user (n.d.). Filtering notes, split into voices. *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/270649) |
| `MUSESCORE-NODE-328754` | MuseScore forum user (n.d.). PruneStack - Selecting levels of chords.... *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/328754) |
| `MUSESCORE-NODE-353585` | MuseScore forum user (n.d.). Filter Similar Note Levels. *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/353585) |
| `MUSESCORE-NODE-90901` | Nocturnalist, Marc Sabatella (MuseScore forum) (n.d.). [Piano MIDI import hand/staff split thread]. *MuseScore forum* | PR | V |  | [link](https://musescore.org/en/node/90901) |
| `MUSESCORE-NODE-314329` | MuseScore forum user (n.d.). midi import - weird left hand/right hand splits?. *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/314329) |
| `MUSESCORE-NODE-326428` | MuseScore forum user (n.d.). Midi import for piano - changing left / right hand. *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/326428) |
| `MUSESCORE-NODE-333148` | MuseScore forum user (n.d.). Midi Import Function Enhancement Request. *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/333148) |
| `MUSESCORE-NODE-323943` | MuseScore forum user (n.d.). Automatic fingering generator [PianoPlayer] to split into two seprate channels (hands). *MuseScore forum* | PR | NR | **Yes**: Body | [link](https://musescore.org/en/node/323943) |
| `KVR-8168054` | KVR forum user (n.d.). REAPER - can I select, thin out, or delete midi notes at random. *KVR Audio forum* | PR | NR | **Yes**: Body | [link](https://www.kvraudio.com/forum/viewtopic.php?p=8168054) |
| `KVR-8889017` | rockbandguy, BluGenes (KVR) (n.d.). Audio to MIDI and how to clean up with RC???. *KVR Audio forum* | PR | V |  | [link](https://www.kvraudio.com/forum/viewtopic.php?p=8889017) |
| `KVR-8987277` | Bert Koor, lmv, Lost and Spaced and others (KVR) (2024). The latest and greatest in audio to MIDI?. *KVR Audio forum (topic started about Oct 2024)* | PR | V |  | [link](https://www.kvraudio.com/forum/viewtopic.php?p=8987277) |
| `SCORINGNOTES-SIBELIUS-2025.2` | Scoring Notes (author not stated on page) (2025). Sibelius 2025.2 review. *Scoring Notes* | PR | V |  | [link](https://www.scoringnotes.com/reviews/sibelius-2025-2/) |
| `MOTUNATION-543729` | MOTUnation user (n.d.). Split at selection boundaries?. *MOTUnation forum (Digital Performer)* | PR | NR | **Yes**: Body | [link](https://www.motunation.com/forum/viewtopic.php?p=543729) |
| `MOTUNATION-536914` | MOTUnation user (n.d.). MIDI keyboard splits?. *MOTUnation forum (Digital Performer)* | PR | NR | **Yes**: Body | [link](https://www.motunation.com/forum/viewtopic.php?p=536914) |
| `DESANTIS-SELECTIONFILTER` | Dennis DeSantis (n.d.). Selection Filter. *dennisdesantis.com* | PR | NR | **Yes**: Content | [link](https://dennisdesantis.com/selection-filter) |
| `TDS-GNN-VOICESTAFF` | Towards Data Science author (n.d.). Voice and staff separation in symbolic piano music with GNNs. *Towards Data Science (article)* | PR | NR | **Yes**: Content | [link](https://towardsdatascience.com/voice-and-staff-separation-in-symbolic-piano-music-with-gnns-0cab100629cf/) |
| `IRCAM-FORUM-BACH` | IRCAM forum (n.d.). bach: Computer-aided composition in Max (forum category). *IRCAM forum* | PR | V |  | [link](https://discussion.forum.ircam.fr/c/bach-computer-aided-composition-in-max) |
| `SOS-RIPX` | Sound On Sound (n.d.). Hit'n'Mix RipX DeepAudio review. *Sound On Sound* | PR | V |  | [link](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio) |
| `CREATIVECOW-MAGNETIC` | Alban Egger, Chris Kenny, Andrew Richards, James Witker, Jean-françois Robichaud and others (n.d.). Magnetic timeline opinion poll. *Creative COW forum* | PR | V |  | [link](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/) |
| `LRKT-VIRTUALCOPIES` | Rob Sylvan (2021). Virtual copies and snapshots and history, oh my. *Lightroom Killer Tips (20 Oct 2021)* | PR | V |  | [link](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/) |
| `ADOBE-COMMUNITY-SNAPSHOTS` | Adobe community user (n.d.). Make it easier to compare two snapshots and to compare one snapshot with current edit. *Adobe community feature request* | PR | NR | **Yes**: Body | [link](https://community.adobe.com/feature-requests-676/p-make-it-easier-to-compare-two-snapshots-and-to-compare-one-snapshot-with-current-edit-664994) |
| `VIDEOMAKER-RESOLVE-TRIM` | Sean Berry (2020). How to use the trim tool in DaVinci Resolve. *Videomaker (22 Jun 2020, updated 6 Jun 2022)* | PR | V |  | [link](https://www.videomaker.com/how-to/editing/editing-technique/how-to-use-the-trim-tool-in-blackmagic-davinci-resolve/) |
| `TAPATALK-PRW-MELODYNE` | ryanstreber, rbreen (Rich Breen), duplemeter (Steve DeMott), seth (2021). [Melodyne and polyphonic material thread]. *Pro Recording Workshop forum (Tapatalk)* | PR | V | Yes: Remaining posts | [link](https://www.tapatalk.com/groups/prorecordingworkshop/viewtopic.php?p=361310) |

## Dave's app repository files (read-only audit) (34)

| ID | File | Ev. | Ver. | Notes | Path |
|---|---|---|---|---|---|
| `MVS-REPO` | midi-voice-separator repository (worktree mvs-audition) | code | V | Audited read-only; nothing built or run. No timing or user data in repo; manual acceptance checks pending. | `/home/user/src/midi-voice-separator` |
| `APP-EW` | ExtractionWorkspace.tsx (EW) | code | V | Selection state, verbs, listening, rapid mode, pattern dock; 1,562 lines. | `/home/user/src/mvs-audition/src/features/extraction/ExtractionWorkspace.tsx` |
| `APP-KC` | keyboardCommands.ts (KC) | code | V | Shortcut registry; per-workspace key meanings. | `/home/user/src/mvs-audition/src/app/keyboard/keyboardCommands.ts` |
| `APP-ER` | ExtractionRoll.tsx (ER) | code | V | Selection gestures, marquee, edge-scroll; 328 lines. | `/home/user/src/mvs-audition/src/features/extraction/ExtractionRoll.tsx` |
| `APP-XV` | extractionView.ts (XV) | code | V | Visibility, ListeningMode, mute/solo rules. | `/home/user/src/mvs-audition/src/features/extraction/extractionView.ts` |
| `APP-PLAYBACK` | usePlaybackEngine.ts | code | V | Preview blips suppressed during playback. | `/home/user/src/mvs-audition/src/features/playback/usePlaybackEngine.ts` |
| `APP-AUDITIONMODE` | auditionMode.ts | code | V | Normal / Selected only / Exclude selected filter. | `/home/user/src/mvs-audition/src/features/playback/auditionMode.ts` |
| `APP-REC-CONTROLS` | ReconstructionEditorControls.tsx | code | V | Find similar enabled from 3 notes; key hints on buttons. | `/home/user/src/mvs-audition/src/features/extraction/ReconstructionEditorControls.tsx` |
| `APP-LENGTHSTRIP` | LengthSplitStrip.tsx | code | V | Histogram one bar per exact tick duration. | `/home/user/src/mvs-audition/src/features/extraction/LengthSplitStrip.tsx` |
| `APP-LENGTHSPLIT` | lengthSplit.ts | code | V | Widest-ratio-gap threshold; exact ticks, no binning. | `/home/user/src/mvs-audition/src/features/extraction/lengthSplit.ts` |
| `APP-ARRANGEMENT` | ArrangementPane.tsx | code | V | Track lanes, Move selection here, rename/recolour. | `/home/user/src/mvs-audition/src/features/extraction/ArrangementPane.tsx` |
| `APP-PARTEXTRACTION` | partExtraction.ts | code | V | Track creation, palette, assignNotes. | `/home/user/src/mvs-audition/src/domain/midi/partExtraction.ts` |
| `APP-EXTRACTIONSETTINGS` | extractionSettings.ts | code | V | Session-persisted workspace settings. | `/home/user/src/mvs-audition/src/features/extraction/extractionSettings.ts` |
| `APP-DRAW` | drawExtraction.ts | code | V | Selected notes drawn white with orange halo; ghosts 0.27 alpha. | `/home/user/src/mvs-audition/src/features/extraction/drawExtraction.ts` |
| `APP-PATTERNPANEL` | PatternPanel.tsx | code | V | Percentage scores; one-at-a-time accept. | `/home/user/src/mvs-audition/src/features/extraction/PatternPanel.tsx` |
| `APP-APP` | App.tsx | code | V | Shared undo handler; header; 6,416 lines. | `/home/user/src/mvs-audition/src/app/App.tsx` |
| `APP-COMMANDCATALOG` | commandCatalog.ts | code | V | Cheatsheet and Ctrl+K palette from one registry. | `/home/user/src/mvs-audition/src/features/shortcuts/commandCatalog.ts` |
| `APP-EDITORDOCUMENT` | editorDocument.ts | code | V | Undoable document state. | `/home/user/src/mvs-audition/src/app/editor/editorDocument.ts` |
| `APP-EDITORCOMMAND` | editorCommand.ts | code | V | Extraction commands incl. rename/recolour undoable. | `/home/user/src/mvs-audition/src/app/editor/editorCommand.ts` |
| `APP-EDITORHISTORY` | editorHistory.ts | code | V | Snapshot undo, depth 500, no labels. | `/home/user/src/mvs-audition/src/app/editorHistory.ts` |
| `APP-SESSIONFILE` | sessionFile.ts | code | V | Session format 3. | `/home/user/src/mvs-audition/src/features/session/sessionFile.ts` |
| `APP-PIANOROLL` | PianoRoll.tsx (separation editor roll) | code | V | 2,275 lines; not reused by reconstruction workspace. | `[path not recorded in notes]` |
| `APP-DOC-MANUALTESTS` | MANUAL_TEST_CASES.md | doc | V | Acceptance checks pending; only '5 seconds' is autosave check (line 483). | `/home/user/src/mvs-audition/docs/MANUAL_TEST_CASES.md` |
| `APP-DOC-PLAN-SPLIT` | Plan: split selection by length | doc | V | Split preview deliberately emphasises Keep long. | `/home/user/src/mvs-audition/docs/superpowers/plans/2026-12-20-split-selection-by-length.md` |
| `APP-DOC-SPEC-AUDITION` | Spec: selection audition design | doc | V | Only recorded musician observation; target loop Select→Refine→Audition→Correct→Extract. | `/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-selection-audition-design.md` |
| `APP-DOC-SPEC-SPLIT` | Spec: split selection by length design | doc | V |  | `/home/user/src/mvs-audition/docs/superpowers/specs/2026-12-20-split-selection-by-length-design.md` |
| `APP-DOC-PARTEXTRACTION` | part-extraction.md | doc | V | Undo model, performance figures (headless Chromium, no GPU). | `/home/user/src/mvs-audition/docs/part-extraction.md` |
| `APP-DOC-README` | README.md | doc | V |  | `/home/user/src/mvs-audition/README.md` |
| `APP-DOC-RECONWORKSPACE` | reconstruction-workspace.md | doc | V | W2 explicit edit modes planned. | `/home/user/src/mvs-audition/docs/reconstruction-workspace.md` |
| `APP-DOC-PATTERNDISCOVERY` | pattern-discovery.md | doc | V |  | `/home/user/src/mvs-audition/docs/pattern-discovery.md` |
| `APP-DOC-ROADMAP` | DEVELOPMENT-ROADMAP.md | doc | V | W2-W6, E3-E5. | `/home/user/src/mvs-audition/docs/research/DEVELOPMENT-ROADMAP.md` |
| `APP-DOC-DECISIONS` | DECISIONS.md | doc | V | Audition is a transient listening filter; calibration provisional. | `/home/user/src/mvs-audition/docs/research/DECISIONS.md` |
| `APP-DOC-UXIMPROVEMENTS` | UX_IMPROVEMENTS.md | doc | V | 'Why isn't my click doing what I expect?' | `/home/user/src/mvs-audition/docs/history/UX_IMPROVEMENTS.md` |
| `APP-DOC-PRODUCTVISION` | product-vision.md | doc | V | Principles; originating workflow. | `/home/user/src/mvs-audition/docs/product-vision.md` |

## Dave's prior research archives in this project (15)

| ID | File | Ev. | Ver. | Notes | Path |
|---|---|---|---|---|---|
| `RA-V3-SUMMARY` | V3 executive summary | doc | V | Simulated: ≥5-note queries >97% calibrated precision; chance calibration 46%→94% at 63% recall; scoped re-solve 162→50 disturbed notes. Simulations, not user data. | `/mnt/project-files/midi-voice-research/v3/01-executive-summary.md` |
| `RA-V3-INTERACTION` | V3 interaction design | doc | V | Flows F1; design rules (abstain, batch by confidence, no percentages). | `/mnt/project-files/midi-voice-research/v3/08-interaction-design.md` |
| `RA-V3-PROTOCOL` | V3 musician-benefit protocol | doc | V | S2 simulated cost; H1 5-8 musician study unexecuted. | `/mnt/project-files/midi-voice-research/v3/09-musician-benefit-protocol.md` |
| `RA-V2-SUMMARY` | V2 executive summary | doc | V | Functional parts from tolerant streams [inferred]; not examined further. | `/mnt/project-files/midi-voice-research/v2/01-executive-summary-v2.md` |
| `RA-V4-SUMMARY` | V4 executive summary | doc | V | Review queue top-5 83-100% precise on corrupted material; R1 86.8% precision; no Melodyne material. | `/mnt/project-files/midi-voice-research/v4/01-executive-summary.md` |
| `RA-V4-REPAIR` | V4 repair architecture | doc | V | Repair layer, review interaction spec. | `/mnt/project-files/midi-voice-research/v4/07-repair-architecture.md` |
| `RA-SYMBOLIC-SUMMARY` | Symbolic music engine research: executive summary | doc | V | Musician-confirmed keys the biggest precision lever. | `/mnt/project-files/symbolic-music-engine-research/01-executive-summary.md` |
| `RA-SYMBOLIC-QUERY` | Symbolic engine: query composition | doc | V | Abstain when expected chance hits > ~1 per piece. | `/mnt/project-files/symbolic-music-engine-research/07-query-composition.md` |
| `RA-SYMBOLIC-SEMOPS` | Symbolic engine: semantic operations | doc | V | NeedsInput / Infeasible outcomes. | `/mnt/project-files/symbolic-music-engine-research/08-semantic-operations.md` |
| `RA-TRANSCRIPTION-SUMMARY` | Transcription refinement research: executive summary | doc | V | Inspection view; 'about here, around this pitch'. | `/mnt/project-files/transcription-refinement-research/01-executive-summary.md` |
| `RA-TRANSCRIPTION-V2` | Transcription refinement V2: executive summary | doc | V | Named pitch recovers missing notes (34% at 10% false accepts). | `/mnt/project-files/transcription-refinement-research/v2/01-executive-summary.md` |
| `RA-TRANSCRIPTION-V2-HUMAN` | Transcription refinement V2: human constraints | doc | V |  | `/mnt/project-files/transcription-refinement-research/v2/07-human-constraints.md` |
| `RA-COMMERCIAL-SUMMARY` | MIDI reconstruction commercial research: executive summary | doc | V | All product timings are assumptions. | `/mnt/project-files/midi-reconstruction-commercial/01-executive-summary.md` |
| `RA-COMMERCIAL-WORKFLOWS` | MIDI reconstruction commercial research: workflow maps | doc | V | Claims 'box/lasso/paint' extraction true only of separation editor. | `/mnt/project-files/midi-reconstruction-commercial/04-workflow-maps.md` |
| `RA-MUSICSW-SUMMARY` | Music software opportunities: executive summary | doc | V |  | `/mnt/project-files/music-software-opportunities/01-executive-summary.md` |

## Notes on scope

- Secondary citations (for example RONKEN1970, NG2012, CARD-CITED) are listed so that nothing cited in the notes is lost, but they are known only through the paper that cites them; the primary works were not identified or read.
- Several sources are folded into one entry where they are records of the same work: MAUCH2015 also covers the Zenodo record, the soundsoftware publication page, the unfetched preprint and an IOS mirror; AGOSTINI2015 also covers HAL hal-01264453; BEAUDOUIN2000's PDF and DOI are one entry. WESSEL2001 (NIME-01) and WESSEL2002 (CMJ) are kept separate because they are different versions.
- Repository paths point at the audited worktree `/home/user/src/mvs-audition/` of `EXAMPLE_OWNER/midi-voice-separator`; line references are in `app_current_interaction_audit.md` and in the package files that cite them. The separation editor's `PianoRoll.tsx` path was not recorded in the notes.
- `used_in` in `sources.csv` names the research notes (and `02-literature-review.md`) that cite each source. Other package files may also cite them by id.
