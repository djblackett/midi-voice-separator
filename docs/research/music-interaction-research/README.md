# Music interaction research package

Research into how a MIDI reconstruction and voice-separation editor should support expert musical editing, written for the developer of `EXAMPLE_OWNER/midi-voice-separator` (Rust, Tauri, TypeScript, React). Prepared 20–21 December 2026.

## Where to start

Open **`01-executive-report.md`**. It stands on its own: the main finding, direct answers to the six research questions, the seven challenges to current design assumptions (and where those assumptions hold up), the state model and visual rules in brief, the ten workflows at a glance, the roadmap summary, how to test it, what could not be verified, and small code findings. Every other file goes deeper on one part.

## What is in the package

| File or folder | What it holds |
|---|---|
| `01-executive-report.md` | The report. Start here. |
| `02-literature-review.md` | Annotated academic review in 13 themes (virtuosity and flow, Cognitive Dimensions, direct manipulation and dynamic queries, hotkeys, modes, interruption, latency, variants and history, creativity support, mixed-initiative and over-reliance, human-in-the-loop MIR, computer-assisted composition, uncertainty and colour). Ends with a table separating what each study shows from what is extrapolated, the gaps in the literature, and citation corrections. |
| `03-interaction-pattern-catalogue.md` | Comparative catalogue of patterns from DAWs, notation software, spectral and analysis tools and non-music editors (Photoshop, Blender, Vim, Kakoune, Helix, VS Code, ParaView, Final Cut Pro, Lightroom), organised by task, with 65 adopt / modify / reject verdicts and a list of products and behaviours not verified. |
| `04-interaction-vocabulary-and-state-model.md` | Twelve operand types and 24 primitives defined precisely, a compatibility matrix, the case for a selection-first grammar, ten worked refinement chains, the five-layer state model (document, selection, view, listening, proposal), a mapping of 21 current app behaviours into that model, and six decisions that get expensive to reverse. |
| `05-expert-interaction.md` | Keyboard-first design: two-handed layout, focus management, wheel and trackpad rules, one modifier table, spring-loaded tools, recipe repeat, latency budgets, discoverability, customisation, a proposed default keymap, and evaluation measures (including the in-app replication of Nash & Blackwell's edit–audition interval). |
| `06-design-principles.md` | Sixteen musician-facing design principles with evidence strength, where they conflict, and a one-page design-review checklist. |
| `07-human-guided-intelligence.md` | Each analytical capability (filters, chords, rhythm, melodic continuity, harmony, motifs, voice leading, density, anomalies, confidence review, guided re-separation) assessed as automatic, advisory or directly manipulable; when explanations help; how to show uncertainty; the proposal lifecycle; latency tiers; and whether a suspicious-notes queue should be the first assisted feature. |
| `08-reconstruction-workflows.md` | Ten reconstruction workflows, each with intention, information needed, today's steps in the app, a proposed sequence, rough Keystroke-Level Model estimates, alternatives, where assistance helps or should not be used, verification and risks; plus state across sessions and which primitives recur most. |
| `09-visual-organisation-and-wireframes.md` | Layout, colour and state semantics (one visual channel per kind of state; owner colour never overwritten), histogram refinement, proposals in context, spectrogram comparison, semantic zoom, display sizes, high-DPI rendering, accessibility and session progress. Annotated against the wireframes. |
| `10-implementation-roadmap.md` | Thirty-nine items (R01–R39) in five groups (immediate fixes, foundation milestone "W1.5", medium-term editing, advanced assistance, experiments), a do-not-build list (N01–N09), what to change, keep or pause in the current plan, a dependency graph, decisions that are expensive to reverse, phased sequencing, and the riskiest assumptions. |
| `11-usability-testing-protocol.md` | A protocol for the developer alone (diary baseline) and for three to eight musicians: research questions, studies A–E and W6, participants, materials with built-in ground truth, task cards, counterbalancing, measures, a content-free local logging specification, analysis plan, session script, consent outline, pilot checklist and templates. Not run. |
| `12-source-index.md` | All 298 sources, deduplicated, with evidence class, verification status and a "check before publishing" flag; highest-priority checks listed first. |
| `sources.csv` | The same 298 sources as a spreadsheet with full fields (authors, year, title, venue, DOI or URL, evidence class, verification, where used, notes). |
| `diagrams/` | Seven schematic SVG wireframes: (A) main reconstruction workspace; (B) selection and listening state encoding legend, in colour and greyscale; (C) selection refinement chain with a live duration histogram; (D) reviewing pattern matches in context; (E) comparing MIDI with the recording; (F) small-display and large-display layouts; (G) session progress overview. Owner hues in them are placeholders, not a chosen palette. |
| `research_notes/` | The evidence base. `WRITING_BRIEF.md` is the shared brief all writers followed (labels, agreed synthesis, rules). The subfolder `Expert musical editing interaction/` holds seven research notes: literature on flow, virtuosity and notation; literature on mixed initiative, MIR and feedback; two notes on DAW and notation software; two on analysis and non-music software; and the read-only audit of the app's current interaction design with file:line references. Use these to check claims. |

## Evidence labels

Used inline throughout the package.

| Group | Label | Meaning |
|---|---|---|
| Literature | [E] | Empirical study (design, N and measure given where known) |
| Literature | [F] | Theoretical framework, review or guideline set |
| Literature | [S] | Speculative or design recommendation, including the package's own |
| Software behaviour | [DOC] | Verified in official documentation |
| Software behaviour | [SRC] | Verified in source code |
| Software behaviour | [PR] | Practitioner report (forum, review, blog) |
| Software behaviour | [INF] | Inferred, not verified |
| The app | [code] | Read in the app's source at path:line |
| The app | [doc] | Stated in the app's repo documents (not necessarily verified in code) |
| The app | [research] | Stated in the developer's earlier research archives (V3, V4, symbolic engine, transcription refinement, commercial); their figures are simulated or benchmarked, not measured with musicians |
| Any | (K), "unverified this session" | Details from prior knowledge, not re-checked; confirm before quoting |

Recommendation strength: **Strong evidence** (controlled experiments or verified code point the same way; transfer from another domain still noted), **Moderate** (consistent framework, practitioner or benchmark evidence, or one experiment that transfers less directly), **Needs user testing** (plausible, evidence weak or conflicting), **Our judgement** (a design call with little direct evidence).

## What was and was not done

- **Nothing was implemented.** No code was written for the app; the wireframes are schematic SVG.
- **The app's repository was read only**, at branch `feat/selection-audition`, commit `48f1736` (audited 20 December 2026). Nothing was built, run, tested, committed or pushed.
- **No third-party application was run or tested.** Every statement about another product's behaviour comes from its documentation, its source code or practitioner reports, and is labelled as such.
- **Nobody was contacted.** No recruitment, emails or posts. The usability protocol's recruitment ideas are for the developer to act on, if wanted.
- **Nothing was signed up for, bought or paid for.**
- **Sources:** 123 of 298 were read this session, 17 only in part, 102 come from prior knowledge and were not re-checked, and 56 were named but not read. 175 need checking before anything is published (see `12-source-index.md`).
- **No user study of a voice-separation or MIDI-reconstruction editor was found.** Human-factors claims transfer from neighbouring domains, and the files say so where they rely on them.

## Suggested reading orders

**Deciding what to build next.**
1. `01-executive-report.md`, especially the challenges and the roadmap summary.
2. `10-implementation-roadmap.md`: the change/keep/pause table, section A (R01–R13), the expensive-to-reverse table and the sequencing.
3. `07-human-guided-intelligence.md`: the verdict on the first assisted feature and the recommended order.
4. `11-usability-testing-protocol.md` §8 (diary baseline) and §2 (studies at a glance), to set up measurement before changes land.

**Designing the UI.**
1. `04-interaction-vocabulary-and-state-model.md`: operands, primitives, worked chains, the five state layers.
2. `05-expert-interaction.md`: modifier table, focus model, proposed keymap, latency budgets.
3. `09-visual-organisation-and-wireframes.md` with `diagrams/` (start with B, the state encoding legend, then A and C).
4. `08-reconstruction-workflows.md`: check each design against the ten workflows.
5. `06-design-principles.md`: the checklist for design reviews.
6. `03-interaction-pattern-catalogue.md`: prior art for any specific interaction.

**Checking the evidence.**
1. `02-literature-review.md`, especially "What the evidence actually supports vs what is extrapolation" and "Gaps in the literature".
2. `12-source-index.md` (highest-priority checks first) and `sources.csv`.
3. `research_notes/Expert musical editing interaction/`, the notes every file was written from; `app_current_interaction_audit.md` for any claim about the app's current behaviour.
4. The "not verified" sections at the end of `03`, `09` and `10`.

## Known cross-reference quirks

- `08-reconstruction-workflows.md` numbers the ten workflows one way; `11-usability-testing-protocol.md` uses its own task list with different numbers (for example, its WF6 is crossing voices and WF7 is motif propagation), and `10-implementation-roadmap.md` follows file 11's numbering. File 11 says to match by name.
