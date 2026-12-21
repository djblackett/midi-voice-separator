# Music visualization research package

Focused research on how visual representations can make musical relationships, ambiguity and transcription errors perceptible to a musician reconstructing parts from imperfect polyphonic MIDI. Written for the developer of `EXAMPLE_OWNER/midi-voice-separator` (Rust, Tauri, TypeScript, React). Prepared 21 December 2026.

It builds on, and does not repeat, the music interaction research finished earlier the same night (`../music-interaction-research/`), which settled the editor's state channels, selection and listening models and the muddy-bass workflow. This package covers the representations themselves.

## Where to start

Open **`01-research-report.md`**. It stands on its own: the main finding, each research topic answered in one table row, when representations help and when they are clutter, the case study in brief, what to build first, what is established and what is experimental, and what could not be verified.

Then, depending on what you need:

- **Deciding what to build:** `06-implementation-recommendations.md` (V01–V16, do-not-build X1–X9, engineering notes, order).
- **Designing the screens:** `05-interface-concepts.md` with `concepts/` (six annotated mock-ups), then `03-suitability-assessment.md` §5 (the visual budget).
- **Looking up a technique:** `02-technique-catalogue.md` (39 techniques, with figures in `figures/`).
- **Following the central case:** `04-case-study-muddy-bass.md`.
- **Checking the evidence:** `07-bibliography.md` and `sources.csv`.

## What is in the package

| File or folder | What it holds |
|---|---|
| `01-research-report.md` | The concise research report. Start here. |
| `02-technique-catalogue.md` | Illustrated catalogue: 39 techniques in ten groups (harmony, voice leading, density and register, rhythm, repetition, anomalies, uncertainty, original against corrected, audio alignment, navigation). Each with status (established, established elsewhere, experimental), evidence, fit, and when it helps or clutters. |
| `03-suitability-assessment.md` | Five criteria, a technique-by-problem matrix with verdicts, when representations improve understanding, when they only add clutter, and a visual budget extending the interaction package's channel table. |
| `04-case-study-muddy-bass.md` | The central case worked step by step on an invented example with placed errors: where, which register, what kind of mud, is the note real, was it like this before, which note in the chord, did it get better. |
| `05-interface-concepts.md` | Six annotated interface concepts (A diagnosis overview, B mud lens, C chord-span inspector, D audio check, E correspondence stack, F before and after), and how they fit together. |
| `06-implementation-recommendations.md` | Sixteen prioritised recommendations in four tiers, a do-not-build list, engineering notes and a suggested order. |
| `07-bibliography.md` | 46 external sources and 4 of Dave's archives, with links, evidence class and what was verified this session. |
| `sources.csv` | The same sources as a spreadsheet. |
| `figures/` | F01–F15: each technique rendered on the example (PNG). |
| `concepts/` | Concepts A–F as PNG and SVG. |
| `results/diagnostic_check.md` (and `.json`) | Which computed fact pointed at which note in the example, against what each note really is. An illustration, not an evaluation. |
| `scripts/` | The Python that builds the example, computes the facts, synthesises the recording and renders every figure, plus the scripts that build `sources.csv` and the bibliography. |

## Figure index

| Figure | Shows |
|---|---|
| F01 | The imported transcription in a plain piano roll |
| F02 | Register-band density heatmap above the roll |
| F03 | Critical-band spacing brackets and a low-register roughness model |
| F04 | Simultaneity below C3, held-over and duplicate marks |
| F05 | Pitch-class content per bar and rare clashing pitch-class flags |
| F06 | Overtone-relation links (octave, twelfth) |
| F07 | Voice-leading connectors for assigned parts |
| F08 | Spectrogram with note outlines, own-pitch support strip, unexplained energy |
| F09 | Correspondence: overview arc and aligned juxtaposition |
| F10 | Original and corrected superimposed, with a change list |
| F11 | Onset-deviation stems and a beat-weighted grid |
| F12 | Semantic zoom: far, middle, near |
| F13 | Per-note percentages against a region band with readings |
| F14 | All overlays at once against one scoped lens |
| F15 | Owner hue against pitch-class hue |

## Evidence labels

Same scheme as the interaction package. Literature: [E] empirical, [F] framework or review, [S] speculative or system without evaluation. Software: [DOC] official documentation, [SRC] source code, [PR] practitioner report, [INF] inferred. Dave's archives: [research]; the app: [code] or [doc] via the interaction package's audit. (K) means prior knowledge, not re-checked this session. Technique status: **established**, **established elsewhere**, **experimental**. Recommendation strength: **Strong evidence**, **Moderate**, **Needs user testing**, **Our judgement**.

## What was and was not done

- **Nothing in the app was changed.** The repository was not read again this session; its current views are taken from the interaction package's audit of `feat/selection-audition` @ `48f1736` (20 December 2026).
- **The illustrations are throwaway renderings** made on a cloud computer with Python (numpy, matplotlib). The example piece, its errors and its "recording" (additive synthesis of the true score) are invented. Nothing was measured with musicians.
- **No third-party application was run.** Statements about Melodyne, AnthemScore, Sonic Visualiser, Tony, FL Studio, Ableton Live, Cubase, Hookpad, MuseScore and WaveRoll come from their documentation, papers or one practitioner article.
- **Nobody was contacted, nothing was signed up for, bought or published.**
- **No study of visualization in a MIDI reconstruction or voice-separation editor was found**; every claim about musicians transfers from neighbouring fields and says so.

## Reproducing the figures

```
python3 -m pip install numpy matplotlib
cd scripts
python3 render.py ..      # writes figures/, concepts/ and results/ in the package folder
python3 sources.py        # rewrites ../sources.csv (edit the output path inside if moved)
cd .. && python3 scripts/biblio.py   # rebuilds 07-bibliography.md from sources.csv
```

`render.py` takes about five seconds. The example is deterministic (fixed random seed).
