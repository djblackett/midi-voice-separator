# Literature: mixed-initiative and human-in-the-loop musical intelligence, creativity support, and visual/auditory feedback, for a desktop MIDI reconstruction / voice-separation editor

Scope: a piano-roll editor that extracts notes into parts, auditions selections, offers "find similar patterns", automatic voice separation, a planned suspicious-note review queue, and transcription correction against audio.

Tag legend, applied to every claim:
- **[EMPIRICAL]**: a study result. Design, N, measures and effect are given where I could confirm them.
- **[FRAMEWORK]**: a theoretical framework, guideline set, review synthesis or design principle.
- **[SPECULATIVE]**: my design recommendation for this editor, not something a source tested.

Verification legend:
- **(V)**: details were checked against the paper's PDF, abstract or author page in this session (2026-12-21).
- **(K)**: from my prior knowledge of a well-known paper. The bibliographic details and DOI are believed correct, but the numeric details were not re-checked this session. The report writer should treat N and exact effects marked (K) as needing confirmation before quoting.

---

## Q1. What do mixed-initiative and human-AI interaction theory and evidence say about exposing algorithms as assistance? (Horvitz, Amershi, interactive ML, explanatory debugging, automation bias, trust, explanations and over-reliance)

### Takeaway
The framework literature (Horvitz 1999, Amershi et al. 2019, Lee & See 2004) agrees that automation should be scoped to its uncertainty, cheap to invoke, dismiss and correct, and calibrated rather than maximally trusted. Controlled experiments complicate the naive version of each idea:
- Explanations often raise blind acceptance rather than accuracy.
- Confidence scores calibrate trust but do not reliably improve outcomes.
- Pre-populated suggestions reduce expert initiative.
- People adopt imperfect algorithms far more readily when they can modify the output, not merely accept or reject it.

### Cited Findings

**Mixed-initiative principles (Horvitz 1999)**
- [FRAMEWORK] (K) Horvitz, E. (1999). "Principles of mixed-initiative user interfaces." *Proc. CHI '99*, 159–166. https://doi.org/10.1145/302979.303030
  - Gives 12 critical factors for coupling automated services with direct manipulation, illustrated with the LookOut calendaring agent. The ones that matter most here are:
    - Consider uncertainty about the user's goals.
    - Weigh the expected utility of acting, asking (dialog) or doing nothing, given the costs and benefits.
    - Allow efficient direct invocation and termination.
    - Minimize the cost of poor guesses about action and timing.
    - Scope the precision of the service to match uncertainty.
    - Provide mechanisms for efficient agent–user collaboration to refine results.
    - Maintain working memory of recent interactions.
    - Continue to learn by observing.
  - The paper is a framework plus a demonstration system. It contains no controlled user study.

**Guidelines for Human-AI Interaction (Amershi et al. 2019)**
- [FRAMEWORK + EMPIRICAL validation] (V for N, K for guideline wording) Amershi, S., Weld, D., Vorvoreanu, M., Fourney, A., Nushi, B., Collisson, P., Suh, J., Iqbal, S., Bennett, P. N., Inkpen, K., Teevan, J., Kikin-Gil, R., & Horvitz, E. (2019). "Guidelines for Human-AI Interaction." *Proc. CHI 2019*, Paper 3. https://doi.org/10.1145/3290605.3300233
  - 18 guidelines, validated over several evaluation rounds. These included a modified heuristic evaluation in which **49 design practitioners** assessed **20 popular AI-infused products** ([MSR publication page](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/)).
  - The guidelines (K): G1 make clear what the system can do; G2 make clear how well it can do it; G3 time services based on context; G4 show contextually relevant information; G5 match social norms; G6 mitigate social biases; G7 support efficient invocation; G8 support efficient dismissal; G9 support efficient correction; G10 scope services when in doubt; G11 make clear why the system did what it did; G12 remember recent interactions; G13 learn from user behaviour; G14 update and adapt cautiously; G15 encourage granular feedback; G16 convey the consequences of user actions; G17 provide global controls; G18 notify users about changes.
  - The evaluation reported that guidelines were frequently violated in products and that participants found some hard to interpret. I did not re-check which guidelines were violated most often.

**Interactive machine learning (Amershi, Cakmak, Knox & Kulesza 2014)**
- [FRAMEWORK, synthesising EMPIRICAL case studies] (K) Amershi, S., Cakmak, M., Knox, W. B., & Kulesza, T. (2014). "Power to the people: The role of humans in interactive machine learning." *AI Magazine* 35(4), 105–120. https://doi.org/10.1609/aimag.v35i4.2513
  - Reviews case studies showing that people do not want to be passive "oracles" that only answer label queries.
  - People want to give richer feedback, such as features, explanations and corrections, than accept/reject or labels.
  - Transparency about what the learner is doing improves the quality of user input.
  - Repeated system questions annoy users. In the robot active-learning studies they review, people preferred robots that asked selectively.
- [EMPIRICAL] (K) Cakmak, M., Chao, C., & Thomaz, A. L. (2010). "Designing interactions for robot active learners." *IEEE Trans. Autonomous Mental Development* 2(2), 108–118. https://doi.org/10.1109/TAMD.2010.2051030
  - A lab study comparing passive, fully active and mixed-initiative querying robots.
  - The fully active learner (constant questions) was learned from efficiently, but participants found it less natural and its questioning imbalanced the interaction.
  - Mixed or conditional querying was preferred. Exact N not re-verified.

**Explanatory debugging (Kulesza et al. 2015)**
- [EMPIRICAL] (V) Kulesza, T., Burnett, M., Wong, W.-K., & Stumpf, S. (2015). "Principles of explanatory debugging to personalize interactive machine learning." *Proc. IUI 2015*, 126–137. https://doi.org/10.1145/2678025.2701399 ([open access PDF](https://openaccess.city.ac.uk/id/eprint/13819/1/paper326.pdf))
  - Principles:
    - Explainability: be sound, be complete, but don't overwhelm.
    - Correctability: be actionable, be reversible, always honour user feedback, incremental changes matter.
  - Study: between-subjects, **N=77** (control 37, treatment 40). Task: improve a hockey-vs-baseball text classifier in 30 minutes, using EluciDebug with or without explanations and feature-level feedback.
  - Results:
    - Mental-model score (max 24) was **15.8 vs 10.4 (~52% higher, p<.001)**.
    - About **2× F1 gain per user action**.
    - Treatment participants labelled far fewer instances (~47 vs ~182).
    - Final F1 on the high-information-gain feature set was 0.85 vs 0.77 (p<.001).
    - With the comprehensive feature set, control actually reached higher F1 (0.94 vs 0.87), because it labelled many more instances.
    - No NASA-TLX workload difference was found.
    - Mental-model score correlated with classifier F1 (ρ=.282, p=.013).
  - The key qualifier: the explanations were **actionable**, meaning the user could edit the very features shown. This is not the same as a read-only "why".
- [EMPIRICAL] (K) Kulesza, T., Stumpf, S., Burnett, M., Yang, S., Kwan, I., & Wong, W.-K. (2013). "Too much, too little, or just right? Ways explanations impact end users' mental models." *IEEE VL/HCC 2013*, 3–10. https://doi.org/10.1109/VLHCC.2013.6645235
  - Explanation soundness and completeness both affect mental models. Completeness mattered more, and oversimplified explanations hurt.
  - N not re-verified.

**Automation bias, complacency and trust**
- [FRAMEWORK] (K) Parasuraman, R., & Riley, V. (1997). "Humans and automation: Use, misuse, disuse, abuse." *Human Factors* 39(2), 230–253. https://doi.org/10.1518/001872097778543886
  - Misuse is over-reliance. Disuse is neglect after false alarms. High false-alarm rates produce disuse ("cry wolf").
- [FRAMEWORK, integrative review of EMPIRICAL work] (K) Parasuraman, R., & Manzey, D. H. (2010). "Complacency and bias in human use of automation: An attentional integration." *Human Factors* 52(3), 381–410. https://doi.org/10.1177/0018720810376055
  - Automation bias produces two error types:
    - **Omission errors**: failing to notice a problem the aid did not flag.
    - **Commission errors**: following incorrect advice.
  - Both occur in experts and in teams, and are not reliably removed by training or instructions.
  - Complacency is strongest under multitask load and with highly reliable automation.
- [FRAMEWORK] (K) Lee, J. D., & See, K. A. (2004). "Trust in automation: Designing for appropriate reliance." *Human Factors* 46(1), 50–80. https://doi.org/10.1518/hfes.46.1.50_30392
  - The goal is **calibrated** trust, which matches the automation's actual capability, and high **resolution**, meaning trust distinguishes the situations where the aid is good from those where it is bad. Maximal trust is not the goal.
  - Recommends making the automation's purpose, process and performance visible.

**Explanations, confidence and over-reliance**
- [EMPIRICAL] (V) Bansal, G., Wu, T., Zhou, J., Fok, R., Nushi, B., Kamar, E., Ribeiro, M. T., & Weld, D. (2021). "Does the whole exceed its parts? The effect of AI explanations on complementary team performance." *Proc. CHI 2021*, Paper 81. https://doi.org/10.1145/3411764.3445717 ([PDF](https://aiweb.cs.washington.edu/ai/pubs/bansal-chi21.pdf); [arXiv](https://arxiv.org/abs/2006.14779))
  - Design: MTurk experiments, **~1,626 participants**, ~100 per condition (93–101 after filtering).
  - Tasks: Beer and Amazon book review sentiment classification, plus LSAT logical reasoning, with AI accuracy set comparable to human accuracy.
  - Conditions: human alone; AI recommendation plus **confidence only**; explain-top-1; explain-top-2; adaptive explanations (shown only when confidence was low); expert-written explanations for LSAT.
  - **Confidence-only display already produced complementary performance.** On Beer, the team scored 0.89 vs human 0.82 and AI 0.84.
  - Explanations did **not** significantly improve on confidence alone. They increased acceptance of the AI's recommendation **regardless of its correctness**, which raised accuracy when the AI was right and lowered it when it was wrong.
- [EMPIRICAL] (V, abstract-level) Zhang, Y., Liao, Q. V., & Bellamy, R. K. E. (2020). "Effect of confidence and explanation on accuracy and trust calibration in AI-assisted decision making." *Proc. FAT* 2020*, 295–305. https://doi.org/10.1145/3351095.3372852 ([arXiv](https://arxiv.org/abs/2001.02114))
  - Two experiments in which humans and AI performed comparably.
  - Per-case confidence scores **helped calibrate trust**, but better calibration **did not reliably improve joint accuracy**. The authors suggest it helps only when humans hold unique knowledge that lets them catch the AI's errors.
  - Local (feature-attribution) explanations did not help calibration.
  - N and task details not re-verified. My recollection, unconfirmed, is an income-prediction task on MTurk.
- [EMPIRICAL] (V) Buçinca, Z., Malaya, M. B., & Gajos, K. Z. (2021). "To trust or to think: Cognitive forcing functions can reduce overreliance on AI in AI-assisted decision-making." *PACM HCI* 5(CSCW1), Article 188. https://doi.org/10.1145/3449287 ([author page](https://www.eecs.harvard.edu/~kgajos/papers/2021/bucinca2021trust.shtml))
  - **N=199**. Conditions: three cognitive-forcing designs, two simple XAI designs, and a no-AI baseline.
  - My recollection, not re-verified: the forcing designs were deciding before seeing the AI, a wait/delay, and on-demand AI.
  - Forcing significantly reduced over-reliance compared with simple XAI. **The most effective designs received the least favourable subjective ratings.**
  - Benefits were larger for people high in Need for Cognition. The task (per K) was nutrition and food judgements.
- [EMPIRICAL] (V, abstract-level) Levy, A., Agrawal, M., Satyanarayan, A., & Sontag, D. (2021). "Assessing the impact of automated suggestions on decision making: Domain experts mediate model errors but take less initiative." *Proc. CHI 2021*. https://doi.org/10.1145/3411764.3445522 ([arXiv](https://arxiv.org/abs/2103.04725)). DOI from prior knowledge; the arXiv link was verified.
  - **N=18 clinicians** annotating clinical notes, mapping concepts to a large ontology.
  - Clinicians generally learned when to rely on automation. With **fully pre-populated suggestions** they **accepted improper mentions and took less initiative in creating additional annotations**, which is an omission-type effect.
- [EMPIRICAL] (K) Poursabzi-Sangdeh, F., Goldstein, D. G., Hofman, J. M., Wortman Vaughan, J., & Wallach, H. (2021). "Manipulating and measuring model interpretability." *Proc. CHI 2021*. https://doi.org/10.1145/3411764.3445315
  - Pre-registered, large online experiments on apartment-price prediction.
  - A more transparent model (fewer, visible features) helped people simulate the model. It did **not** help them follow it when beneficial, and it **hampered detection of the model's large errors**, attributed to information overload.
  - N not re-verified (several thousand participants, K).
- [EMPIRICAL] (K) Vasconcelos, H., Jörke, M., Grunde-McLaughlin, M., Gerstenberg, T., Bernstein, M. S., & Krishna, R. (2023). "Explanations can reduce overreliance on AI systems during decision-making." *PACM HCI* 7(CSCW1), Article 129. https://doi.org/10.1145/3579605
  - Maze-solving tasks; a cost-benefit account.
  - Explanations reduce over-reliance when they **lower the cost of verifying** the AI's answer and when the task is hard. When verification is as costly as solving the task, explanations do not help.
- [EMPIRICAL] (K) Dietvorst, B. J., Simmons, J. P., & Massey, C. (2018). "Overcoming algorithm aversion: People will use imperfect algorithms if they can (even slightly) modify them." *Management Science* 64(3), 1155–1170. https://doi.org/10.1287/mnsc.2016.2643
  - Several forecasting experiments.
  - Letting people adjust the algorithm's output, even within tight limits, substantially increased use of the algorithm and satisfaction, and improved forecast accuracy compared with people who could not use it.
  - The amount of permitted modification mattered little.
- [EMPIRICAL] (K) Kocielnik, R., Amershi, S., & Bennett, P. N. (2019). "Will you accept an imperfect AI? Exploring designs for adjusting end-user expectations of AI systems." *Proc. CHI 2019*, Paper 411. https://doi.org/10.1145/3290605.3300641
  - Online experiment with a meeting-request detection assistant, comparing versions with **equal accuracy** but tuned for high recall or high precision.
  - The high-recall version (more false positives, fewer misses) was perceived as better and more acceptable.
  - Expectation-setting designs (an accuracy indicator, example-based explanation, a control slider) improved acceptance.
  - My recollection is N≈150, not re-verified.
- [EMPIRICAL] (K) Cai, C. J., Reif, E., Hegde, N., Hipp, J., Kim, B., Smilkov, D., Wattenberg, M., Viegas, F., Corrado, G. S., Stumpe, M. C., & Terry, M. (2019). "Human-centered tools for coping with imperfect algorithms during medical decision-making." *Proc. CHI 2019*, Paper 4. https://doi.org/10.1145/3290605.3300234
  - SMILY, a content-based "find similar" image retrieval tool for pathology, with **refinement tools**: refine-by-region, refine-by-example, refine-by-concept sliders.
  - With 12 pathologists (K), the refinement tools increased perceived diagnostic utility, trust and sense of control, without reducing accuracy. Users repurposed the tools to probe the algorithm's weaknesses.
  - **This is the closest published analogue to "find similar patterns".**
- [FRAMEWORK] (K) Heer, J. (2019). "Agency plus automation: Designing artificial intelligence into interactive systems." *PNAS* 116(6), 1844–1850. https://doi.org/10.1073/pnas.1807184115
  - Argues for "shared representations": the model's suggestions are expressed in the same editable representation the user manipulates, such as data transformations in Wrangler or translations. The user stays in control of the artefact and the automation proposes edits in that space.
- [FRAMEWORK/EMPIRICAL] (K) Bansal, G., Nushi, B., Kamar, E., Weld, D., Lasecki, W., & Horvitz, E. (2019). "Updates in human-AI teams: Understanding and addressing the performance/compatibility tradeoff." *Proc. AAAI 2019*, 33(01), 2429–2437. https://doi.org/10.1609/aaai.v33i01.33012429
  - A model update that raises overall accuracy can still harm team performance if it introduces new errors on cases where users had learned to trust the old model. Proposes "compatible" updates.
- [EMPIRICAL] (K) Gajos, K. Z., Everitt, K., Tan, D. S., Czerwinski, M., & Weld, D. S. (2008). "Predictability and accuracy in adaptive user interfaces." *Proc. CHI 2008*, 1271–1274. https://doi.org/10.1145/1357054.1357252
  - Lab study of adaptive menus/toolbars. Adaptation accuracy strongly affected utilisation and satisfaction. Predictability mattered but less than expected.
  - N not re-verified.

### Inferences
- [SPECULATIVE] Horvitz's "scope precision of service to match uncertainty" maps to voice separation as follows. Assign confidently where the algorithm is confident. Where it is ambiguous, for example at voice crossings, unisons and when voices enter or leave, present a small set of alternatives or leave the region "unassigned" rather than force a guess.
- [SPECULATIVE] Amershi G8/G9 (efficient dismissal and correction) and Dietvorst 2018 together suggest every algorithmic output should be **editable in place in the same piano-roll representation**: reassign a note's voice by drag or keyboard, split or merge voices, pin a note. This beats a modal accept/reject dialog (Heer 2019's "shared representation").
- [SPECULATIVE] Kulesza 2015 supports explanations only when they are *actionable*. For voice separation, the useful "why" is a correctable constraint the user can override, such as "assigned to Alto because of pitch proximity to the previous note, and crossing Tenor is penalised". It is not a prose rationale.
- [SPECULATIVE] Bansal 2021 and Levy 2021 together suggest the danger in this editor is less that users distrust the algorithm and more that they **stop checking** regions the algorithm got wrong without flagging them.
- [SPECULATIVE] Bansal et al. 2019 on update compatibility implies that re-running voice separation after user edits should **never silently reassign notes the user has already confirmed or edited**. Treat user edits as hard constraints and diff the changes the re-run would make.

### Gaps
- No study I found tests these human-AI decision-aid results (Bansal, Buçinca, Zhang) on **musical editing**. All are on classification or judgement tasks with a single right answer per item, whereas voice assignment is often ambiguous.
- N for Zhang et al. 2020, Kocielnik et al. 2019 and Poursabzi-Sangdeh et al. 2021 was not re-verified this session.

---

## Q2. What does interactive ML and human-AI co-creation research in music show? (Fiebrink, Cococo, AI Song Contest and others)

### Takeaway
Music-specific studies consistently find that musicians want to **steer, constrain and decompose** algorithmic output, and to evaluate it by **listening and direct interaction**, not by metrics. Cococo's controlled study shows steering tools greatly raise control, ownership and trust without raising effort. Users preferred generating one voice or one measure at a time.

### Cited Findings

**Fiebrink and the Wekinator**
- [EMPIRICAL, qualitative case studies] (K) Fiebrink, R., Cook, P. R., & Trueman, D. (2011). "Human model evaluation in interactive supervised learning." *Proc. CHI 2011*, 147–156. https://doi.org/10.1145/1978942.1978965
  - Three studies of the Wekinator: a composers' seminar, student instrument designers, and a professional cellist building a gesture recogniser.
  - Users evaluated models mainly by **direct, real-time interaction** ("playing" the model), rarely by cross-validation accuracy.
  - They valued criteria beyond accuracy, such as smoothness and "playability".
  - They **edited the training data** as their main lever, iterating rapidly.
- [FRAMEWORK/system] (K) Fiebrink, R., Cook, P. R., & Trueman, D. (2009). "Play-along mapping of musical controllers." *Proc. ICMC 2009*. [Proceedings via Michigan Publishing ICMC archive](https://quod.lib.umich.edu/i/icmc/). Exact item URL not verified.
  - Users perform gestures along with a pre-composed score, so training examples are captured in musical time.
- [FRAMEWORK] (K) Fiebrink, R., & Caramiaux, B. (2018). "The machine learning algorithm as creative musical tool." In R. T. Dean & A. McLean (Eds.), *The Oxford Handbook of Algorithmic Music*, Oxford University Press. https://arxiv.org/abs/1611.00379
  - Argues that ML in music should be treated as an interactive design tool: fast iteration, user-supplied examples, and evaluation by embodied use. It should not be treated as an oracle.

**Cococo (Louie et al. 2020)**
- [EMPIRICAL] (V) Louie, R., Coenen, A., Huang, C. Z., Terry, M., & Cai, C. J. (2020). "Novice-AI music co-creation via AI-steering tools for deep generative models." *Proc. CHI 2020*. https://doi.org/10.1145/3313831.3376739 ([PDF](https://youralien.github.io/files/cococo_chi2020_copy.pdf))
  - Study: **N=21 music novices**, within-subjects, counterbalanced, 15 minutes per condition. Cococo (a Coconet four-voice infill model plus steering tools) was compared with the same infill model without steering.
  - Steering tools:
    - **Voice lanes**: choose which voices and time ranges to generate.
    - **Example-based slider**: more similar to, or different from, a reference.
    - **Semantic sliders**: conventional vs surprising; major/happy vs minor/sad.
    - **Multiple alternatives**: audition several options in context and keep one or revert.
  - Results on 7-point scales, paired t-tests with Benjamini-Hochberg correction:

    | Measure | Cococo | Baseline | p |
    |---|---|---|---|
    | Controllability | 5.9 | 3.5 | <.0001 |
    | Comprehensibility | 5.3 | 3.2 | <.0001 |
    | Self-efficacy | 5.9 | 3.7 | <.0001 |
    | Creative expression | 5.5 | 3.8 | .0006 |
    | Ownership | 5.2 | 3.8 | .0071 |
    | Trust in capability | 6.1 | 4.8 | .0008 |

  - **No significant difference** in effort (NASA-TLX; 4.1 vs 4.8, p=.15) or in perceived uniqueness (5.1 vs 5.0).
  - Participants **preferred generating part of the music at a time** (one voice, such as bass then tenor, or one measure). They said this reduced mental workload and made problems easier to trace.
  - A formative-study participant asked: "Instead of giving me four parts of harmony, can it just harmonize one?"
- [EMPIRICAL/FRAMEWORK] (K) Louie, R., Engel, J., & Huang, C.-Z. A. (2022). "Expressive communication: Evaluating developments in generative models and steering interfaces for music creation." *Proc. IUI 2022*. https://doi.org/10.1145/3490099.3511159 ([arXiv](https://arxiv.org/abs/2111.14951))
  - Proposes evaluating music AI by how well people can communicate an intended expression through it.
  - Findings not re-verified this session.

**AI Song Contest (Huang et al. 2020)**
- [EMPIRICAL, qualitative] (V) Huang, C.-Z. A., Koops, H. V., Newton-Rex, E., Dinculescu, M., & Cai, C. J. (2020). "AI Song Contest: Human-AI co-creation in songwriting." *Proc. ISMIR 2020*. https://arxiv.org/abs/2010.05388
  - **13 teams, 61 users.**
  - Challenges: models were **not easily steerable**; teams had to manage "flare and focus"; they had to juggle exploring and curating outputs across many models.
  - Strategies: a **modular approach** (smaller models per musical building block, then recombining), **mass generation then curation**, directed generation, and algorithmic ranking.
  - Recommendations: interfaces should be **decomposable, steerable, interpretable and adaptive**.

**Other music co-creation studies**
- [EMPIRICAL, qualitative] (K) Suh, M., Youngblom, E., Terry, M., & Cai, C. J. (2021). "AI as social glue: Uncovering the roles of deep generative AI during social music composition." *Proc. CHI 2021*. https://doi.org/10.1145/3411764.3445219
  - Pairs composing with a Cococo-style tool. The AI served as an icebreaker and a neutral proposer that eased group negotiation, but could also short-circuit discussion.
  - N not re-verified.
- [EMPIRICAL] (K) Frid, E., Gomes, C., & Jin, Z. (2020). "Music creation by example." *Proc. CHI 2020*. https://doi.org/10.1145/3313831.3376514
  - Example-based steering of generative music for video creators. User study details not re-verified.
- [EMPIRICAL] (K) McCormack, J., Gifford, T., Hutchings, P., Llano Rodriguez, M. T., Yee-King, M., & d'Inverno, M. (2019). "In a silent way: Communication between AI and improvising musicians beyond sound." *Proc. CHI 2019*, Paper 38. https://doi.org/10.1145/3290605.3300268 ([arXiv](https://arxiv.org/abs/1902.06442v1); abstract V)
  - An AI drummer displayed its internal state, including "confidence", via an emoticon-style display to improvising musicians.
  - Conditions: uni- and bi-directional extra-musical communication, each with real and **false** values. Measure: the FSS-2 flow scale.
  - Found a **positive correlation between communicating the machine's internal state and musician engagement**.
  - N not given in the abstract. It is notable that "false values" was a condition; the report writer should check the full paper on whether real vs false values differed.
- [EMPIRICAL] (K) Simon, I., Morris, D., & Basu, S. (2008). "MySong: Automatic accompaniment generation for vocal melodies." *Proc. CHI 2008*, 725–734. https://doi.org/10.1145/1357054.1357169
  - Two simple, musically meaningful sliders ("happy factor", "jazz factor") let novices steer an HMM accompaniment generator. Users found them understandable.
- [EMPIRICAL] (K) Zhou, Y., Koyama, Y., Goto, M., & Igarashi, T. (2021). "Interactive exploration-exploitation balancing for generative melody composition." *Proc. IUI 2021*. https://doi.org/10.1145/3397481.3450663
  - Bayesian-optimisation-guided melody generation with user control of exploration vs exploitation.
  - Details not re-verified; included as the "Zhou et al." the brief likely refers to.

### Inferences
- [SPECULATIVE] Cococo's "voice lanes" and partial-generation findings translate directly: **automatic voice separation should be invocable per region and per voice**. Examples: "separate this bar range", "extract only the bass", "re-solve only the inner voices with soprano and bass pinned". Whole-piece one-shot separation is the wrong default.
- [SPECULATIVE] The Fiebrink and Louie findings support **audition-in-context** as the primary verification channel. Every proposed assignment or pattern match should be hearable immediately (solo a voice, or play the proposal against the rest) before committing.
- [SPECULATIVE] "Multiple alternatives" in Cococo is a soft form of accept/reject that worked well because alternatives were **auditioned in context and reverting was always possible**. For ambiguous voice-crossing regions, offer 2–3 alternative assignments to audition. Do not offer a single proposal with Yes/No.

### Gaps
- None of these studies involve **expert** users correcting **analysis** output, as opposed to generating new material. Expert transcription correction is closer to Tony and ISSE (Q3).
- I did not find a "human-AI co-creation in DAWs" empirical paper with quantitative results beyond these. Practitioner-interview work such as Deruty et al. (CHI 2022, "On the development and practice of AI technology for contemporary popular music production", TISMIR 2022, K) exists but was not verified this session.

---

## Q3. What do human-in-the-loop MIR, transcription correction, source-separation and voice-separation tools show?

### Takeaway
The most relevant precedents are:
- **Tony**: automatic notes, plus visual and audio feedback for spotting errors, plus fast correction, with annotation time studied on 96 recordings.
- **ISSE**: users paint on a spectrogram to guide NMF separation in an iterative listen-refine-undo loop.

Both treat the algorithm as producing a **draft to be corrected with immediate sensory feedback**, not as a source of decisions to approve. Voice-separation research shows the ground truth itself is ambiguous (stream vs voice), which argues for exposing alternatives rather than a single "right" answer.

### Cited Findings

**Tony (Mauch et al. 2015)**
- [EMPIRICAL + system] (V for bibliographic and abstract content) Mauch, M., Cannam, C., Bittner, R., Fazekas, G., Salamon, J., Dai, J., Bello, J., & Dixon, S. (2015). "Computer-aided melody note transcription using the Tony software: Accuracy and efficiency." *Proc. 1st Int. Conf. on Technologies for Music Notation and Representation (TENOR 2015)*, Paris, 23–30. https://doi.org/10.5281/zenodo.1289636
  - Tony combines pYIN pitch and note estimation, **visual and auditory feedback for spotting errors** (sonified pitch track and notes played against the recording), a GUI for rapid corrections, and export.
  - The automatic note transcription "compares favourably" with existing tools.
  - The paper studies **annotation time across 96 recordings**, as a function of piece, number of edits, and annotator familiarity (a learning effect).
  - **I could not retrieve the PDF text**, so the timing numbers, which edit operations dominated, and the accuracy metrics remain unconfirmed.
- [EMPIRICAL, anecdotal] (V) Slides by Mauch, Cannam & Fazekas, "Tony" (SEMPRE 2014). https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf
  - Report ~900 files annotated by two student annotators.
  - An NYU project annotating pitch tracks at **roughly 10 minutes of work per 1 minute of singing** (16 tracks, 23 minutes done at the time).
  - Includes a feature comparison against Melodyne, Praat and Sonic Visualiser covering pitch estimation, note correction, sonification and import/export.

**Sonic Visualiser**
- [FRAMEWORK/system] (K) Cannam, C., Landone, C., & Sandler, M. (2010). "Sonic Visualiser: An open source application for viewing, analysing, and annotating music audio files." *Proc. ACM Multimedia 2010*, 1467–1468. https://doi.org/10.1145/1873951.1874248
  - Layered views: waveform, spectrogram and annotation layers aligned in time.
  - Vamp plugin analyses run as layers.
  - Annotation layers are editable, and annotations can be sonified to check them against audio.

**ISSE (Bryan, Mysore & Wang 2014)**
- [EMPIRICAL + system] (V for interaction design from the author slides; K for study results) Bryan, N. J., Mysore, G. J., & Wang, G. (2014). "ISSE: An interactive source separation editor." *Proc. CHI 2014*, 257–266. https://doi.org/10.1145/2556288.2557253 (DOI from prior knowledge; [CCRMA record](https://ccrma.stanford.edu/papers/isse-interactive-source-separation-editor), [author slides](https://njb.github.io/research/ISSE-I.pdf))
  - Interaction: users **paint on the time-frequency display**, with each source in a colour and time, frequency, box and spray brushes.
  - Processing **updates automatically after each annotation**, giving a loop of annotate, listen (solo/mute), refine, or **undo**. The slides say: "Each iteration is (hopefully) an improvement. If not, undo and continue."
  - The model is posterior-regularised NMF, so **a local annotation can change the separation globally**.
  - Study results (K, not verified): the abstract reports that inexperienced users achieved good separation with minimal instruction and that experts achieved state-of-the-art quality on a separation evaluation campaign. N and metrics such as SDR/SIR are unconfirmed.
- [FRAMEWORK/algorithm] (K) Bryan, N. J., & Mysore, G. J. (2013). "An efficient posterior regularized latent variable model for interactive sound source separation." *Proc. ICML 2013*, PMLR 28(3), 208–216. https://proceedings.mlr.press/v28/bryan13.html
- [FRAMEWORK/algorithm] (K) Smaragdis, P., & Mysore, G. J. (2009). "Separation by 'humming': User-guided sound extraction from monophonic mixtures." *Proc. IEEE WASPAA 2009*. https://doi.org/10.1109/ASPAA.2009.5346542 (DOI not verified)
  - The user hums or plays the target to guide separation, which is query-by-example as guidance.

**Transcription with the user in the loop**
- [FRAMEWORK/review] (K) Benetos, E., Dixon, S., Giannoulis, D., Kirchhoff, H., & Klapuri, A. (2013). "Automatic music transcription: Challenges and future directions." *J. Intelligent Information Systems* 41(3), 407–434. https://doi.org/10.1007/s10844-013-0258-3
  - Discusses semi-automatic and user-assisted transcription, for example the user supplying instrument templates or correcting output, as a practical path given the performance ceilings of automatic transcription.
- [FRAMEWORK/review] (K) Benetos, E., Dixon, S., Duan, Z., & Ewert, S. (2019). "Automatic music transcription: An overview." *IEEE Signal Processing Magazine* 36(1), 20–30. https://doi.org/10.1109/MSP.2018.2869928
  - Overview of AMT. I could not confirm a dedicated user-in-the-loop section this session.
- [EMPIRICAL/algorithm] (K) Kirchhoff, H., Dixon, S., & Klapuri, A. (2013). "Missing template estimation for user-assisted music transcription." *Proc. ICASSP 2013*. (DOI not verified; search [IEEE Xplore](https://ieeexplore.ieee.org/) by title.)
  - The user labels a few notes per instrument and the system estimates the missing templates. User effort was simulated, with no user study.
- [FRAMEWORK] (K) Toselli, A. H., Vidal, E., & Casacuberta, F. (2011). *Multimodal Interactive Pattern Recognition and Applications*. Springer. https://doi.org/10.1007/978-0-85729-479-1
  - The "interactive pattern recognition" paradigm: each user correction is fed back as a constraint so the system re-decodes the rest of the hypothesis consistently with the correction, such as the prefix in interactive transcription.
  - Effort is measured as the number of user corrections needed compared with post-editing. This paradigm has been applied to interactive music transcription and optical music recognition by the Alicante group (Iñesta, Calvo-Zaragoza and others; not verified this session).

**Voice separation, as far as interaction is concerned**
- [FRAMEWORK + EMPIRICAL perception review] (K) Cambouropoulos, E. (2008). "Voice and stream: Perceptual and computational modeling of voice separation." *Music Perception* 26(1), 75–94. https://doi.org/10.1525/mp.2008.26.1.75
  - Distinguishes perceptual **streams** (which may merge several notated voices, as in homophonic chords) from notated **voices**.
  - The "correct" separation depends on the intended representation, so ground truth is task-relative.
- [FRAMEWORK] (K) Huron, D. (2001). "Tone and voice: A derivation of the rules of voice-leading from perceptual principles." *Music Perception* 19(1), 1–64. https://doi.org/10.1525/mp.2001.19.1.1
  - Perceptual principles musicians already understand: pitch proximity, avoiding part-crossing, toneness, onset synchrony.
- [algorithm] (K) Chew, E., & Wu, X. (2005). "Separating voices in polyphonic music: A contig mapping approach." In *Computer Music Modeling and Retrieval (CMMR 2004)*, LNCS 3310, 1–20. https://doi.org/10.1007/978-3-540-31807-1_1
  - Segments music into "contigs" with a constant number of voices and connects fragments by pitch proximity. Errors concentrate at contig boundaries, where the voice count changes.
- [algorithm] (K) McLeod, A., & Steedman, M. (2016). "HMM-based voice separation of MIDI performance." *J. New Music Research* 45(1), 17–26. https://doi.org/10.1080/09298215.2015.1136650 (DOI not re-verified)
- [algorithm] (K) Karystinaios, E., Foscarin, F., & Widmer, G. (2023). "Musical voice separation as link prediction: Modeling a musical perception task as a multi-trajectory tracking problem." *Proc. IJCAI 2023*. https://doi.org/10.24963/ijcai.2023/439 (DOI not re-verified)
  - Graph-neural link prediction between notes. Per-link probabilities are a natural source of local uncertainty.

### Inferences
- [SPECULATIVE] Tony's design is the strongest template for "transcription correction against audio":
  - Automatic draft first.
  - **Synchronised auditory comparison**: play the MIDI notes and the original audio together, or alternate them, with per-voice solo.
  - **Fast low-level edit operations**: split, merge, shift pitch by semitone or octave, delete, add.
  - Build in time logging from day one, so you can measure minutes of work per minute of music, the metric Tony's authors used.
- [SPECULATIVE] ISSE's "edit, which triggers re-solve, then listen or undo" loop suits voice separation if the separation is a constrained optimisation (e.g., HMM or graph with pinned notes as constraints). ISSE also warns that **local edits can have global effects**. Show which other notes changed assignment after a re-solve (a diff highlight) and keep one-step undo.
- [SPECULATIVE] Cambouropoulos's stream/voice distinction suggests the editor should let the user choose the **target representation** (e.g., "keyboard texture as two streams" vs "SATB four voices"), because a single algorithm setting cannot be right for both.
- [SPECULATIVE] Chew & Wu's contig structure implies uncertainty is concentrated where the **number of simultaneous voices changes**. Those are the natural places to draw attention to, rather than flagging individual notes.

### Gaps
- Tony's quantitative timing results (per-recording minutes, the effect of edit count, the learning curve) could not be extracted; the PDF returned binary. The report writer should obtain https://doi.org/10.5281/zenodo.1289636 directly.
- ISSE's user-study N and metrics are unconfirmed.
- I found no published **user study of a voice-separation correction interface**. Voice-separation papers evaluate algorithms only, not interaction.
- I could not identify the "Hu & Dannenberg" or "Wang et al. interactive score following" works the brief names with enough confidence to cite them. Dannenberg's work on score following and human-computer music performance exists, but I did not verify a specific interactive-correction paper.
- I did not verify a specific Pardo paper on user-guided separation for this note.

---

## Q4. How have query-by-example and pattern-discovery interfaces in MIR handled results and false positives?

### Takeaway
MIR pattern discovery (MIREX "Discovery of Repeated Themes & Sections") is evaluated almost entirely algorithmically, and algorithms and human annotators disagree substantially about what counts as a pattern. I found no rigorous user study of a musical "find similar" interface. The best-evidenced analogue is medical image retrieval (SMILY): **refine-by-example and refine-by-region controls**, not accept/reject per hit, raised trust and utility.

### Cited Findings
- [algorithm/FRAMEWORK] (K) Meredith, D., Lemström, K., & Wiggins, G. A. (2002). "Algorithms for discovering repeated patterns in multidimensional representations of polyphonic music." *J. New Music Research* 31(4), 321–345. https://doi.org/10.1076/jnmr.31.4.321.14162
  - SIA/SIATEC: translation-equivalence classes of point sets in (onset, pitch) space. Exhaustive output produces very many patterns, most uninteresting, which is a false-positive and curation problem.
- [FRAMEWORK/review] (K) Janssen, B., de Haas, W. B., Volk, A., & van Kranenburg, P. (2014). "Finding repeated patterns in music: State of knowledge, challenges, perspectives." In *Sound, Music, and Motion (CMMR 2013)*, LNCS 8905, 277–297. https://doi.org/10.1007/978-3-319-12976-1_18
  - Reviews pattern-discovery methods and the lack of agreed ground truth and evaluation.
- [EMPIRICAL benchmark] (K) Collins, T. MIREX "Discovery of Repeated Themes & Sections" task (from 2013), with JKU Patterns Development Database and establishment/occurrence precision and recall. https://www.music-ir.org/mirex/wiki/2013:Discovery_of_Repeated_Themes_%26_Sections
  - Purely algorithmic evaluation against expert annotations. The URL is from prior knowledge, not fetched.
- [EMPIRICAL] (K) Ren, I. Y., Koops, H. V., Volk, A., & Swierstra, W. (2017). "In search of the consensus among musical pattern discovery algorithms." *Proc. ISMIR 2017*. https://archives.ismir.net/ismir2017/paper/000080.pdf (URL not verified)
  - Algorithms disagree substantially with one another, which motivates aggregate or consensus displays.
  - Treat this as needing confirmation.
- [EMPIRICAL] (K) Cai et al. (2019) SMILY. See Q1. https://doi.org/10.1145/3290605.3300234
  - Refine-by-region, refine-by-example and refine-by-concept sliders on similar-image search results increased perceived utility and trust among pathologists, without accuracy loss.
- [FRAMEWORK] (K) Shneiderman, B. (1996). "The eyes have it: A task by data type taxonomy for information visualizations." *Proc. IEEE Symp. Visual Languages*, 336–343. https://doi.org/10.1109/VL.1996.545307
  - "Overview first, zoom and filter, then details-on-demand." This suits search-result sets: show all matches on a timeline overview, filter by similarity threshold or transformation type, and inspect each on demand.

### Inferences
- [SPECULATIVE] "Find similar patterns" should return results as a **ranked, filterable set shown in an overview strip** across the whole piece, with a live **similarity-threshold slider** and filters by transformation (exact, transposed, inverted, rhythmically varied). Do not use a modal list requiring accept/reject per hit.
- [SPECULATIVE] Following SMILY: let the user **refine the query** by marking a hit "more like this / not like this", or by trimming notes from the query region. This is refinement, not item-by-item approval.
- [SPECULATIVE] False positives in pattern search are cheap if each hit can be auditioned in a keystroke (play query, then hit). Bulk operations ("extract all selected hits to part X") should require only that the user see all hits in the overview first.

### Gaps
- No empirical user study of a musical motif-search or similarity-search UI with false-positive review was found in this session.
- "Interactive similarity search UIs" in symbolic MIR seem largely unstudied, or the studies were not found.

---

## Q5. What do creativity support tool frameworks and evaluation methods offer?

### Takeaway
The CST literature offers design principles (low threshold, high ceiling, wide walls; support exploration; rich history; choose black boxes carefully) and a validated instrument, the Creativity Support Index. Reviews show CST evaluation is fragmented and often ad hoc.

### Cited Findings
- [FRAMEWORK] (K) Shneiderman, B. (2007). "Creativity support tools: Accelerating discovery and innovation." *Communications of the ACM* 50(12), 20–32. https://doi.org/10.1145/1323688.1323689
  - Design principles include supporting exploratory search, enabling collaboration, providing **rich history-keeping**, and designing with **low thresholds, high ceilings and wide walls**.
- [FRAMEWORK] (K) Resnick, M., Myers, B., Nakakoji, K., Shneiderman, B., Pausch, R., Selker, T., & Eisenberg, M. (2005). "Design principles for tools to support creative thinking." Report of the NSF Workshop on Creativity Support Tools. https://doi.org/10.1184/R1/6621917.v1 (KiltHub DOI not verified)
  - Principles: support exploration; low threshold, high ceiling, wide walls; support many paths and many styles; support collaboration; support open interchange; make it as simple as possible; **choose black boxes carefully**; invent things you would want to use; balance user suggestions with observation and participatory processes; iterate; design for designers; evaluate tools.
- [EMPIRICAL psychometric] (K) Cherry, E., & Latulipe, C. (2014). "Quantifying the creativity support of digital tools through the Creativity Support Index." *ACM TOCHI* 21(4), Article 21. https://doi.org/10.1145/2617588
  - Six factors: Exploration, Expressiveness, Immersion, Enjoyment, Results Worth Effort, Collaboration.
  - Paired-factor comparisons weight the factors by importance to the task.
  - Developed and validated over several studies; N not re-verified.
- [EMPIRICAL] (K) Carroll, E. A., Latulipe, C., Fung, R., & Terry, M. (2009). "Creativity factor evaluation: Towards a standardized survey metric for creativity support." *Proc. ACM Creativity & Cognition 2009*, 127–136. https://doi.org/10.1145/1640233.1640255
  - The precursor to the CSI.
- [FRAMEWORK/review] (K) Frich, J., MacDonald Vermeulen, L., Remy, C., Biskjaer, M. M., & Dalsgaard, P. (2019). "Mapping the landscape of creativity support tools in HCI." *Proc. CHI 2019*, Paper 389. https://doi.org/10.1145/3290605.3300619
  - Reviewed **143 CST papers** (count from prior knowledge). Found no shared definition of a CST and heterogeneous evaluation.
- [FRAMEWORK/review] (K) Remy, C., MacDonald Vermeulen, L., Frich, J., Biskjaer, M. M., & Dalsgaard, P. (2020). "Evaluating creativity support tools in HCI research." *Proc. ACM DIS 2020*, 457–476. https://doi.org/10.1145/3357236.3395474
  - Note: this is **DIS 2020, not CHI 2020** as the brief says.
  - A systematic review of how CSTs are evaluated: mostly short-term lab studies with ad hoc measures, and few longitudinal or in-the-wild studies. The paper count was not re-verified.
- [FRAMEWORK] (K) Hewett, T., Czerwinski, M., Terry, M., Nunamaker, J., Candy, L., Kules, B., & Sylvan, E. (2005). "Creativity support tool evaluation methods and metrics." NSF Workshop Report on Creativity Support Tools. https://www.cs.umd.edu/hcil/CST/report.html (URL not verified)

### Inferences
- [SPECULATIVE] Reconstruction and voice separation are partly a correction task (there is a target) and partly a creative or interpretive task (arranging into parts). The CSI's "Results Worth Effort" and "Exploration" factors are the most relevant for evaluating assisted features against manual editing. A task-time metric as in Tony should sit beside it.
- [SPECULATIVE] "Choose black boxes carefully": voice separation and anomaly detection should be **gray boxes**. They should expose a few musically meaningful parameters (max voices, crossing penalty, pitch-proximity weight) rather than hide everything or expose raw model internals.
- [SPECULATIVE] "Rich history-keeping" argues for a non-destructive edit history in which algorithmic runs are named, revertible steps ("Voice separation v2, bars 12–40").

### Gaps
- No CST study specifically on music transcription or reconstruction editors was found.

---

## Q6. What does computer-assisted composition research (OpenMusic, bach, paper substrates) imply?

### Takeaway
Computer-assisted composition environments treat algorithms as **user-programmable, inspectable transformations over musical data**, not as black-box decisions. Garcia, Tsandilas, Agon and Mackay's work with composers shows that experts build **personal representations and structures** and move fluidly between free-form sketching and formal computation.

### Cited Findings
- [FRAMEWORK/system] (K) Assayag, G., Rueda, C., Laurson, M., Agon, C., & Delerue, O. (1999). "Computer-assisted composition at IRCAM: From PatchWork to OpenMusic." *Computer Music Journal* 23(3), 59–72. https://doi.org/10.1162/014892699559896
- [FRAMEWORK/system] (K) Bresson, J., Agon, C., & Assayag, G. (2011). "OpenMusic: Visual programming environment for music composition, analysis and research." *Proc. ACM Multimedia 2011*, 743–746. https://doi.org/10.1145/2072298.2072357
  - Visual Lisp patches whose inputs and outputs are editable score objects, so algorithmic results can be inspected and edited.
- [FRAMEWORK/system] (K) Agostini, A., & Ghisi, D. (2015). "A Max library for musical notation and computer-aided composition." *Computer Music Journal* 39(2), 11–27. https://doi.org/10.1162/COMJ_a_00296
  - bach: notation objects that are live and editable inside Max, a "reactive" CAC where edits propagate immediately.
- [EMPIRICAL, qualitative/participatory] (K) Garcia, J., Tsandilas, T., Agon, C., & Mackay, W. (2012). "Interactive paper substrates to support musical creation." *Proc. CHI 2012*, 1825–1828. https://doi.org/10.1145/2207676.2208318 (DOI not re-verified)
  - Composers define their own paper "substrates" (structured areas with data types) that link handwritten input to OpenMusic processing.
- [EMPIRICAL, qualitative] (K) Garcia, J., Tsandilas, T., Agon, C., & Mackay, W. E. (2014). "Structured observation with polyphony: A multifaceted tool for studying music composition." *Proc. ACM DIS 2014*, 199–208. https://doi.org/10.1145/2598510.2598512
  - Note: this is **DIS 2014, not CHI**.
  - A method for structured observation of composers with synchronised multi-stream video and logs. Composers carried out the same short composition task. N not re-verified.
- [FRAMEWORK/system] (K) Garcia, J., Tsandilas, T., Agon, C., & Mackay, W. E. (2014). "PaperComposer: Creating interactive paper interfaces for music composition." *Proc. IHM 2014*. https://doi.org/10.1145/2670444.2670450 (not re-verified)
- [FRAMEWORK/system] (K) Fober, D., Orlarey, Y., & Letz, S. (2012). "INScore: An environment for the design of live music scores." *Proc. Linux Audio Conference 2012*. https://hal.science/hal-02158803 (URL not verified)
- [FRAMEWORK] (K) McCormack, J., et al. (2019). See Q2.

### Inferences
- [SPECULATIVE] Expert users of a MIDI reconstruction editor are likely to want CAC-style **user-defined, re-runnable operations** on selections ("apply voice separation with these settings to these bars"). That is closer to OpenMusic or bach than to a one-shot "magic" button.
- [SPECULATIVE] Garcia et al.'s finding that composers create personal structures argues for **user-defined parts and voice templates** (named voices, ranges, colours) that the algorithm must respect.

### Gaps
- No empirical comparison of CAC-style programmable assistance with suggestion-style assistance was found.

---

## Q7. What do visual and auditory feedback studies say? (uncertainty visualisation, confidence display, preattentive colour, colour-vision deficiency, sonification, piano roll vs notation, overview+detail)

### Takeaway
- Uncertainty displays help only when they are designed for the decision and the data are calibrated; frequency-framed displays such as quantile dotplots outperform bare numbers in several studies.
- Colour is preattentive but limited. A small number of distinguishable hues works; about 8% of men of Northern European ancestry have red-green deficiency, so colour must be redundant with another cue.
- Sonification is well theorised but lightly evaluated for editing tasks.
- Overview+detail is generally preferred, though not always faster.
- I found no solid piano-roll vs staff-notation readability study.

### Cited Findings

**Uncertainty visualisation**
- [FRAMEWORK/review of EMPIRICAL] (K) Hullman, J., Qiao, X., Correll, M., Kale, A., & Kay, M. (2019). "In pursuit of error: A survey of uncertainty visualization evaluation." *IEEE TVCG* 25(1), 903–913. https://doi.org/10.1109/TVCG.2018.2864889
  - Reviews uncertainty-visualisation evaluations. Many measure perceptual accuracy or preference rather than decision quality, and conclusions depend on the task.
  - Paper count not re-verified.
- [FRAMEWORK] (K) Padilla, L., Kay, M., & Hullman, J. (2022). "Uncertainty visualization." In *Computational Statistics in Data Science*, Wiley. https://doi.org/10.1002/9781118445112.stat08296
- [EMPIRICAL] (K) Kay, M., Kola, T., Hullman, J. R., & Munson, S. A. (2016). "When (ish) is my bus? User-centered visualizations of uncertainty in everyday, mobile predictive systems." *Proc. CHI 2016*, 5092–5103. https://doi.org/10.1145/2858036.2858558
  - Quantile dotplots, a discrete frequency framing, led to more consistent probability estimates than continuous density displays.
- [EMPIRICAL] (K) Fernandes, M., Walls, L., Munson, S., Hullman, J., & Kay, M. (2018). "Uncertainty displays using quantile dotplots or CDFs improve transit decision-making." *Proc. CHI 2018*, Paper 144. https://doi.org/10.1145/3173574.3173718
  - In an incentivised decision task, dotplot and CDF displays improved decisions compared with point estimates or text.
- [EMPIRICAL] (K) Joslyn, S. L., & LeClerc, J. E. (2012). "Uncertainty forecasts improve weather-related decisions and attenuate the effects of forecast error." *J. Experimental Psychology: Applied* 18(1), 126–140. https://doi.org/10.1037/a0025185
  - Adding probabilistic uncertainty to forecasts improved decisions and reduced the loss of trust after forecast errors.
- [EMPIRICAL] (K) Guo, C., Pleiss, G., Sun, Y., & Weinberger, K. Q. (2017). "On calibration of modern neural networks." *Proc. ICML 2017*, PMLR 70, 1321–1330. https://proceedings.mlr.press/v70/guo17a.html
  - Modern deep networks are systematically **overconfident**. Temperature scaling fixes much of this.
  - This is a prerequisite for any confidence display to be honest.

**Perception and colour**
- [FRAMEWORK] (K) Healey, C. G., & Enns, J. T. (2012). "Attention and visual memory in visualization and computer graphics." *IEEE TVCG* 18(7), 1170–1188. https://doi.org/10.1109/TVCG.2011.127
  - Preattentive features (hue, luminance, size, orientation, motion) support rapid detection of a target. Conjunctions of features do not pop out. Visual search costs rise with heterogeneity.
- [FRAMEWORK] (K) Ware, C. (2020). *Information Visualization: Perception for Design* (4th ed.). Morgan Kaufmann. https://doi.org/10.1016/C2016-0-02395-1 (DOI not verified)
  - Recommends a small set (on the order of 5–10) of highly distinguishable nominal colours for categorical coding. Luminance contrast carries detail; hue carries category.
- [EMPIRICAL epidemiology] (K) Birch, J. (2012). "Worldwide prevalence of red-green color deficiency." *J. Optical Society of America A* 29(3), 313–320. https://doi.org/10.1364/JOSAA.29.000313
  - About **8% of males and ~0.4–0.5% of females of European ancestry** have congenital red-green deficiency. Prevalence is lower in other populations.
- [FRAMEWORK/algorithm] (K) Machado, G. M., Oliveira, M. M., & Fernandes, L. A. F. (2009). "A physiologically-based model for simulation of color vision deficiency." *IEEE TVCG* 15(6), 1291–1298. https://doi.org/10.1109/TVCG.2009.113
  - Used to check palettes under protan, deutan and tritan simulation.

**Sonification**
- [FRAMEWORK] (K) Hermann, T., Hunt, A., & Neuhoff, J. G. (Eds.) (2011). *The Sonification Handbook*. Logos Verlag, Berlin. https://sonification.de/handbook/
  - Covers parameter-mapping sonification, earcons, auditory icons, model-based sonification and interactive sonification.
  - Audition is strong for temporal pattern, rhythm and pitch-deviation detection and for monitoring, and weak for absolute values. The handbook stresses interactivity (tight action-to-sound coupling).

**Overview+detail, zoom and focus+context**
- [FRAMEWORK/review of EMPIRICAL] (K) Cockburn, A., Karlson, A., & Bederson, B. B. (2009). "A review of overview+detail, zooming, and focus+context interfaces." *ACM Computing Surveys* 41(1), Article 2. https://doi.org/10.1145/1456650.1456652
  - Reviews the evidence. Overview+detail is widely preferred and helps orientation. Results on speed are mixed and task-dependent. Fisheye distortion can impair target acquisition and spatial memory.
- [EMPIRICAL] (K) Hornbæk, K., Bederson, B. B., & Plaisant, C. (2002). "Navigation patterns and usability of zoomable user interfaces with and without an overview." *ACM TOCHI* 9(4), 362–389. https://doi.org/10.1145/586081.586086
  - Participants **preferred** the interface with an overview, but were **not faster** with it, and slower for some map tasks. Preference and performance can diverge.
  - N and details not re-verified.
- [FRAMEWORK/system] (K) Furnas, G. W. (1986). "Generalized fisheye views." *Proc. CHI '86*, 16–23. https://doi.org/10.1145/22627.22342
  - Degree-of-interest = a priori importance − distance from the focus.
- [FRAMEWORK/system] (K) Perlin, K., & Fox, D. (1993). "Pad: An alternative approach to the computer interface." *Proc. SIGGRAPH '93*, 57–64. https://doi.org/10.1145/166117.166125
  - Semantic zooming: an object's representation changes with scale, not just its size.
- [FRAMEWORK] (K) Shneiderman (1996), the visual information-seeking mantra. See Q4. https://doi.org/10.1109/VL.1996.545307

**Piano roll vs staff notation**
- No peer-reviewed controlled study comparing piano-roll and staff-notation readability for editing or error detection was found in this session. See Gaps.

### Inferences
- [SPECULATIVE] **Voice colour plus a redundant cue.** Use colour for voice identity (≤8 voices, a CVD-safe categorical palette checked with the Machado simulation). Make it redundant with a second channel: per-voice lane outline or stroke pattern, voice label on hover, connecting voice-leading lines, or vertical offset in a "split lanes" view. ~8% of male users cannot rely on red-green distinctions.
- [SPECULATIVE] **Uncertainty as a few discrete levels.** Following Kay and Fernandes (discrete framings) and Guo (calibration), show uncertainty, if at all, as **coarse discrete levels**, such as a subtle hatching or desaturation on "ambiguous" notes. Do not show numeric percentages. Show uncertainty only after calibrating it on held-out annotated data. An uncalibrated confidence display is worse than none, because it miscalibrates trust (Lee & See).
- [SPECULATIVE] **Uncertainty on a separate channel.** Keep uncertainty encoding preattentively distinct from voice colour; for example, luminance or texture for uncertainty and hue for voice. Conjunction targets such as "uncertain AND alto" do not pop out (Healey & Enns), so provide a filter instead.
- [SPECULATIVE] **Overview strip.** An overview strip (whole-piece mini-map) marking ambiguous regions, search hits and unreviewed regions follows the mantra and Cockburn et al. Semantic zoom in the overview, such as showing voice-count changes rather than notes, follows Pad.
- [SPECULATIVE] **Sonification for checking.** For checking transcription against audio, offer Tony-style auditory comparison: MIDI resynthesis panned or alternated against the audio, and per-voice solo. Consider a short earcon or "click" when playback passes a flagged note, so review can happen by ear during listening.

### Gaps
- Piano roll vs staff notation: I found no rigorous readability or error-detection comparison. Learner-oriented studies of "Synthesia-style" falling-note displays exist in music education, but none was verified here.
- No study specifically measured the effect of displaying per-note algorithmic confidence in a music editor. McCormack et al. 2019 is the nearest, and it concerns live improvisation and engagement, not editing accuracy.

---

## Q8. What does research say about interruption, latency of algorithmic feedback, anytime and progressive computation, and "liveness"?

### Takeaway
Response-time thresholds (~0.1 s for direct manipulation, ~1 s to keep flow, ~10 s before attention is lost) and experimental evidence (500 ms added latency reduces exploration and insight) argue that local re-analysis after edits must be near-instant. Long analyses should be progressive or anytime. Interruptions are least costly at task boundaries and when they are negotiated rather than forced.

### Cited Findings

**Response-time thresholds**
- [FRAMEWORK] (K) Miller, R. B. (1968). "Response time in man-computer conversational transactions." *Proc. AFIPS Fall Joint Computer Conference*, 267–277. https://doi.org/10.1145/1476589.1476628
- [FRAMEWORK] (K) Card, S. K., Robertson, G. G., & Mackinlay, J. D. (1991). "The information visualizer, an information workspace." *Proc. CHI '91*, 181–186. https://doi.org/10.1145/108844.108874
  - Time constants: ~0.1 s perceptual processing (animation, direct manipulation), ~1 s immediate response, ~10 s unit task.

**Latency in exploratory analysis**
- [EMPIRICAL] (V, abstract-level) Liu, Z., & Heer, J. (2014). "The effects of interactive latency on exploratory visual analysis." *IEEE TVCG* 20(12), 2122–2131. https://doi.org/10.1109/TVCG.2014.2346452 ([project page](https://idl.uw.edu/papers/latency))
  - An added **500 ms** delay reduced interaction rate and dataset coverage.
  - It lowered the rate of observations, generalisations and hypotheses in think-aloud data.
  - **Order effects**: users first exposed to high latency did worse even later under low latency.
  - N not confirmed this session.

**Progressive and anytime computation**
- [EMPIRICAL] (K) Fisher, D., Popov, I., Drucker, S., & schraefel, m. c. (2012). "Trust me, I'm partially right: Incremental visualization lets analysts explore large datasets faster." *Proc. CHI 2012*, 1673–1682. https://doi.org/10.1145/2207676.2208294
  - Analysts were comfortable acting on incrementally refined approximate results shown with confidence bounds.
  - A small qualitative study; N not re-verified.
- [FRAMEWORK] (K) Stolper, C. D., Perer, A., & Gotz, D. (2014). "Progressive visual analytics: User-driven visual exploration of in-progress analytics." *IEEE TVCG* 20(12), 1653–1662. https://doi.org/10.1109/TVCG.2014.2346574
  - Show partial results early and let users steer or prioritise ongoing computation.
- [FRAMEWORK] (K) Zilberstein, S. (1996). "Using anytime algorithms in intelligent systems." *AI Magazine* 17(3), 73–83. https://doi.org/10.1609/aimag.v17i3.1232
  - Anytime algorithms return improving results over time and can be interrupted.

**Liveness and musical latency**
- [FRAMEWORK] (K) Tanimoto, S. L. (2013). "A perspective on the evolution of live programming." *Proc. 1st Int. Workshop on Live Programming (LIVE)*, 31–34. https://doi.org/10.1109/LIVE.2013.6617346
  - Levels of liveness, from informative through informative-and-significant, edit-triggered updates and stream-driven updates, up to predictive.
- [FRAMEWORK/EMPIRICAL] (K) Wessel, D., & Wright, M. (2002). "Problems and prospects for intimate musical control of computers." *Computer Music Journal* 26(3), 11–22. https://doi.org/10.1162/014892602320582945
  - Recommends ≤10 ms latency (with low jitter) for musical control. This is relevant to audition start latency, not to analysis.

**Interruption**
- [EMPIRICAL] (K) Adamczyk, P. D., & Bailey, B. P. (2004). "If not now, when? The effects of interruption at different moments within task execution." *Proc. CHI 2004*, 271–278. https://doi.org/10.1145/985692.985715
  - Interruptions at coarse task boundaries caused less annoyance, frustration and time pressure than mid-task interruptions.
- [EMPIRICAL] (K) Bailey, B. P., & Konstan, J. A. (2006). "On the need for attention-aware systems: Measuring effects of interruption on task performance, error rate, and affective state." *Computers in Human Behavior* 22(4), 685–708. https://doi.org/10.1016/j.chb.2005.12.009
  - Mid-task interruptions increased task time and errors, and raised annoyance and anxiety.
- [FRAMEWORK/EMPIRICAL] (K) McFarlane, D. C. (2002). "Comparison of four primary methods for coordinating the interruption of people in human-computer interaction." *Human-Computer Interaction* 17(1), 63–139. https://doi.org/10.1207/S15327051HCI1701_2
  - Compares immediate, negotiated, mediated and scheduled interruption. Negotiated interruption, where the user chooses when to attend, was generally best, except where promptness was critical.
- [FRAMEWORK] (K) Amershi et al. (2019), G3 "Time services based on context". See Q1.

### Inferences
- [SPECULATIVE] **Constrained local re-solve within ~100 ms.** After a user edit, re-run voice separation only on a local window, with user edits as hard constraints, so the change appears within ~100 ms. Run whole-piece re-analysis in the background as an anytime process, showing which regions are "stale" vs "up to date". Never block editing.
- [SPECULATIVE] **Negotiated, not interrupting.** Anomaly findings should be **negotiated rather than interrupting** (McFarlane): a passive count badge or overview markers that the user opens at a task boundary. No pop-ups during editing or playback.
- [SPECULATIVE] **Audition latency is a separate budget.** Keep audition start latency to tens of milliseconds (Wessel & Wright's ≤10 ms is for performance control; auditioning is more forgiving but still musical). This is a different budget from analysis latency.

### Gaps
- No study measured latency effects specifically in music-editing or analysis-correction tools.

---

## Q9. Which findings challenge the developer's four assumptions?

### Takeaway
All four assumptions are at best conditionally supported:
- (a) Confidence display helps **only if calibrated, and mainly calibrates trust rather than improving accuracy**.
- (b) Plain suggest-plus-accept/reject **reduces expert initiative and produces omission errors**. People prefer outputs they can modify, steer and refine.
- (c) "Why" explanations **increase blind acceptance** unless they are actionable or reduce verification cost.
- (d) A suspicious-note queue risks **automation-bias omission errors, alert fatigue and false-positive distrust**. Steerable separation and audio-aligned correction (Tony/ISSE-style) have more direct precedent as the first assisted features.

### Cited Findings

**(a) "Showing algorithm confidence helps users"**
- Supports, conditionally: [EMPIRICAL] (V) Bansal et al. 2021. Confidence-only display produced complementary team performance (Beer: team 0.89 vs human 0.82, AI 0.84), and explanations added nothing beyond it. https://doi.org/10.1145/3411764.3445717
- **Challenges**: [EMPIRICAL] (V, abstract) Zhang et al. 2020. Confidence improved trust calibration but **did not reliably improve joint accuracy**; it helps only when humans hold complementary knowledge. https://doi.org/10.1145/3351095.3372852
- **Challenges, as a precondition**: [EMPIRICAL] (K) Guo et al. 2017. Neural network confidences are typically **overconfident**, so displaying raw softmax or probabilities would miscalibrate trust. https://proceedings.mlr.press/v70/guo17a.html
- **Challenges**: [FRAMEWORK] (K) Parasuraman & Manzey 2010. When high-confidence regions are not flagged, users stop checking them, producing **omission errors** in exactly those regions. https://doi.org/10.1177/0018720810376055
- Supports, in a creative context: [EMPIRICAL] (V, abstract) McCormack et al. 2019. Communicating the AI's internal state correlated with musician engagement. This measured flow, not accuracy. https://doi.org/10.1145/3290605.3300268
- Nuance: [FRAMEWORK/EMPIRICAL] (K) Hullman et al. 2019 and Kay et al. 2016 / Fernandes et al. 2018. The *format* matters; discrete or frequency formats outperform bare numbers. https://doi.org/10.1109/TVCG.2018.2864889

**(b) "Suggest + accept/reject is the right pattern"**
- **Challenges**: [EMPIRICAL] (V, abstract) Levy et al. 2021. With pre-populated suggestions, **N=18 clinicians accepted improper suggestions and took less initiative** to add what was missing. https://arxiv.org/abs/2103.04725
- **Challenges**: [EMPIRICAL] (K) Dietvorst et al. 2018. People use imperfect algorithms far more when they can **modify** outputs, even slightly. https://doi.org/10.1287/mnsc.2016.2643
- **Challenges, offering an alternative**: [EMPIRICAL] (V) Louie et al. 2020. Steering tools (voice lanes, sliders, multiple alternatives) beat a non-steerable baseline by large margins on controllability (5.9 vs 3.5), ownership and trust with N=21. Users wanted **partial, per-voice generation**. https://doi.org/10.1145/3313831.3376739
- **Challenges**: [EMPIRICAL] (K) Cai et al. 2019. **Refinement** tools (refine by region, example or concept) on similarity search increased trust and utility. https://doi.org/10.1145/3290605.3300234
- **Challenges**: [FRAMEWORK] (K) Amershi et al. 2014. Users want to give richer feedback than accept/reject. https://doi.org/10.1609/aimag.v35i4.2513
- **Challenges**: [FRAMEWORK] (K) Heer 2019. Suggestions should live in a shared, directly editable representation. https://doi.org/10.1073/pnas.1807184115
- Partly supports: [EMPIRICAL] (V) Huang et al. 2020. Teams used mass generation plus curation, a form of accept/reject at scale. They still asked for steerability and decomposability. https://arxiv.org/abs/2010.05388
- Partly supports: [FRAMEWORK] (K) Amershi et al. 2019, G8 and G9. Efficient dismissal *and* efficient correction are both needed; accept/reject covers only dismissal. https://doi.org/10.1145/3290605.3300233

**(c) "Explanations of why the algorithm decided are useful"**
- **Challenges**: [EMPIRICAL] (V) Bansal et al. 2021. Explanations **increased acceptance regardless of correctness**, with no net gain over confidence alone (~1,626 participants). https://doi.org/10.1145/3411764.3445717
- **Challenges**: [EMPIRICAL] (K) Poursabzi-Sangdeh et al. 2021. More transparency **hampered detection of large model errors**. https://doi.org/10.1145/3411764.3445315
- **Challenges, with a fix that users dislike**: [EMPIRICAL] (V) Buçinca et al. 2021. Simple explanations left over-reliance in place. Cognitive forcing reduced it, but **the most effective designs were the least liked** (N=199). https://doi.org/10.1145/3449287
- Supports, conditionally: [EMPIRICAL] (V) Kulesza et al. 2015. **Actionable, correctable** explanations gave ~52% better mental models and ~2× efficiency per action (N=77). https://doi.org/10.1145/2678025.2701399
- Supports, conditionally: [EMPIRICAL] (K) Vasconcelos et al. 2023. Explanations help when they **reduce verification cost**. https://doi.org/10.1145/3579605

**(d) "A review queue of suspicious notes is the best first assisted feature"**
- **Challenges**: [FRAMEWORK] (K) Parasuraman & Manzey 2010. Flag lists induce **omission errors**, so unflagged errors go unchecked. https://doi.org/10.1177/0018720810376055
- **Challenges**: [EMPIRICAL] (V, abstract) Levy et al. 2021. Experts took less initiative beyond the provided suggestions. https://arxiv.org/abs/2103.04725
- **Challenges**: [FRAMEWORK] (K) Parasuraman & Riley 1997. False alarms lead to **disuse** of the aid. https://doi.org/10.1518/001872097778543886
- **Challenges, from analogous domains**:
  - [EMPIRICAL] (K) Johnson, B., Song, Y., Murphy-Hill, E., & Bowdidge, R. (2013). "Why don't software developers use static analysis tools to find bugs?" *Proc. ICSE 2013*, 672–681. https://doi.org/10.1109/ICSE.2013.6606613
    - Interviews with 20 developers. **False positives**, poorly explained warnings, and poor workflow integration were the main reasons for non-use.
  - [EMPIRICAL/FRAMEWORK] (K) Sadowski, C., Aftandilian, E., Eagle, A., Miller-Cushon, L., & Jaspan, C. (2018). "Lessons from building static analysis tools at Google." *Communications of the ACM* 61(4), 58–66. https://doi.org/10.1145/3188720
    - Findings are surfaced **in the existing workflow (code review) rather than as a separate queue**.
    - Checks are required to keep the "effective false-positive" rate low (a target around 10%), measured by users clicking "not useful".
  - [EMPIRICAL] (K) Ancker, J. S., Edwards, A., Nosal, S., Hauser, D., Mauer, E., & Kaushal, R. (2017). "Effects of workload, work complexity, and repeated alerts on alert fatigue in a clinical decision support system." *BMC Medical Informatics and Decision Making* 17, 36. https://doi.org/10.1186/s12911-017-0430-8
    - Retrospective analysis. Repeated alerts were associated with lower acceptance (**alert fatigue**).
- Partly supports, if tuned: [EMPIRICAL] (K) Kocielnik et al. 2019. Users tolerated a **high-recall** (more false positives) assistant better than a high-precision one at equal accuracy, so a queue tuned to catch most errors could be acceptable, if expectations are set. https://doi.org/10.1145/3290605.3300641
- **Offers alternatives with direct precedent**:
  - (V) Tony: correction of automatic output with **visual and auditory feedback for spotting errors** inline. https://doi.org/10.5281/zenodo.1289636
  - (V/K) ISSE: paint to steer, then listen and undo. https://doi.org/10.1145/2556288.2557253
  - (V) Cococo: per-voice, per-region steerable generation. https://doi.org/10.1145/3313831.3376739
- Supports, as a design detail: [FRAMEWORK] (K) McFarlane 2002 and Adamczyk & Bailey 2004. If a queue exists, it should be **negotiated and attended at task boundaries**, not interrupting. https://doi.org/10.1207/S15327051HCI1701_2

### Inferences
- [SPECULATIVE] **Revised assisted-feature order** that the evidence supports better than "review queue first":
  1. **Steerable, region-scoped voice separation with pinning.** User edits become hard constraints; local re-solve is near-instant; a diff of changed assignments is shown; there is one-step undo (Cococo, ISSE, Kulesza's "honour user feedback", Bansal et al. 2019 on compatibility).
  2. **Audio-aligned auditioning and correction.** Solo or mute voices, A/B MIDI vs audio, fast edit operations (Tony).
  3. **"Find similar" with refine-by-example and an overview of hits** (SMILY, Shneiderman).
  4. Only then, **anomaly markers as a passive overview layer**, not a primary queue workflow, with a measured false-positive budget.
- [SPECULATIVE] **If a suspicious-note queue is built, mitigate omission bias:**
  - Show the queue as **markers in context** (overview strip and piano roll), not a detached list (Profiler-style; Kandel, S., Parikh, R., Paepcke, A., Hellerstein, J. M., & Heer, J. (2012). "Profiler: Integrated statistical analysis and visualization for data quality assessment." *Proc. AVI 2012*, 547–554. https://doi.org/10.1145/2254556.2254659 (K)).
  - Track and display **review coverage** of regions the user has listened through or inspected, so "no flag" is not read as "verified".
  - Allow "not a problem" dismissal that **trains or suppresses** similar flags (Amershi G13/G15; Sadowski's "not useful").
  - Group flags by **cause** (e.g., "voice crossing", "out of range", "unlikely duration", "onset misaligned with audio") so they can be batch-dismissed. Grouping also gives the explanation in actionable form.
  - Measure precision of flags on annotated data before shipping, and set a false-positive budget.
- [SPECULATIVE] **Confidence display recommendation**: if shown at all, show it as a calibrated, coarse, *regional* ambiguity marker (e.g., "voice assignment ambiguous here: 2 alternatives") linked to an action (audition alternatives, pick one). Do not show per-note percentages. Region-level display mirrors Bansal's adaptive conditions and Horvitz's "scope precision of service to match uncertainty".
- [SPECULATIVE] **Explanation recommendation**: replace prose "why" with (1) the **alternative** the algorithm rejected, auditionable, and (2) the **musical rule** involved (pitch proximity, crossing, range; Huron 2001), exposed as an adjustable constraint or weight. This is Kulesza's "actionable" criterion and Vasconcelos's "reduce verification cost".
- [SPECULATIVE] **Cognitive forcing, used sparingly**: Buçinca et al.'s findings suggest occasional forcing, such as asking the user to hear the region before revealing the algorithm's proposal for high-stakes ambiguous regions. Make it optional, because forcing is disliked.

### Gaps
- None of the challenging evidence was gathered on music-editing tasks. Transfer from classification, clinical annotation and code review to voice separation is plausible but untested, which makes it an opportunity for the developer's own A/B evaluation.
- No study directly compares "review queue" vs "inline markers" vs "steerable re-solve" for correcting algorithmic music analysis.
- For several (K) items, N and exact effect sizes were not re-verified this session: Kocielnik 2019, Poursabzi-Sangdeh 2021, Cai 2019, Hornbæk 2002, Johnson 2013 (20 interviews per K), Sadowski 2018 (~10% target per K), Gajos 2008 and Frich 2019 (143 papers per K).
