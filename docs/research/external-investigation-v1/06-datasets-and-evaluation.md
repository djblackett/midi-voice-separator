# 6 · Datasets and evaluation strategy

First pass, 2026-12-19. Licence statements are what the cited page said when read; check again before redistributing.
"Fetched" means the dataset's own page was read for this survey; "listed" means only a secondary mention was seen.

## 6.1 What ground truth each source can supply

| Ground-truth type | Meaning | Sources that supply it | Fit to this app |
| --- | --- | --- | --- |
| Notated voice | the part/voice an editor wrote | score corpora (kern, MusicXML, MEI) | Good proxy for "editable monophonic lines"; not tracker channels |
| Known-source part | the authored channel/track of a multitrack original | chip/tracker originals, multitrack MIDI with verified parts | The app's primary target; no public benchmark found |
| Perceptual stream | what listeners hear as one line | listening studies only | Needed for compound melody, fast alternation; must be collected |
| Arrangement role | melody / bridge / accompaniment | POP909-style annotations | Useful for role (M6) evaluation, not chain recovery |

## 6.2 Candidate corpora

| Corpus | Repertoire | Voices / annotation | Format | Licence (as read) | Suitability and preprocessing | Known limits / bias | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **music21 bundled corpus** | Bach chorales (~370), Palestrina (1,318 files), Monteverdi madrigals, a few quartets | notated parts | MusicXML, kern | Compositions public domain; corpus distributed with music21 | **Used in Experiment A.** Strip ties, drop grace notes, exclude or split intra-part chords | Chorale tunes recur across files (group by tune); editorial unisons | used |
| **KernScores / humdrum-data** | Bach chorales and WTC, Haydn/Mozart/Beethoven quartets and sonatas, Josquin (JRP), early music, Essen folk songs | spines = voices | `**kern` | Per source repository; files may carry `YEC`/`YEM` licence records — **no single licence** | The standard source of the WTC and quartet benchmarks used by McLeod & Steedman, Guiomard-Kagan et al., Karystinaios et al. | Mixed licences; quartet spines contain double stops | fetched (humdrum-data README) |
| **MCMA** (Aljanaki et al., Empirical Musicology Review 2021) | contrapuntal works split into independent parts (e.g. WTC II, Inventions) | one part per voice | symbolic, zip; CSV metadata | Not stated on the documentation page read | 474 pieces used by Karystinaios et al. 2023 | Licence must be confirmed before redistribution | fetched (docs page) |
| **de Valk & Weyde 2018 benchmark** | 48 WTC fugues + 30 Inventions, 72,891 notes | per voice | published with the paper | — | A cleaned, published voice-separation benchmark; directly comparable to the literature | Bach keyboard only | listed |
| **CPJKU vocsep data** (Karystinaios et al. 2023) | MCMA + KernScores: chorales, Haydn and Mozart quartets, 1,136 pieces | per voice | repository `manoskary/vocsep_ijcai2023` (code, data, pretrained) | Not yet checked | Largest public voice-separation set found; has published splits | Monophonic-voice preprocessing removed 0.72% of notes | listed |
| **J-Pop + DCML Romantic** (Foscarin et al. 2024) | 811 pop piano scores, 393 Romantic piano pieces | voices with chords allowed, staff | `CPJKU/piano_svsep` | Not yet checked | Only large set with **polyphonic voices** (chords in a voice) | Engraving-oriented voice notion | read (paper) |
| **ASAP** | 222–236 piano scores, 1,067 aligned performances | MusicXML scores (voice tags present in XML, untested for separation by the authors) | MusicXML, MIDI | **CC BY-NC-SA 4.0** | Score ↔ performed-MIDI alignment: the way to test *performed* timing robustness | Authors say voice-separation suitability is untested | fetched |
| **PDMX** (Long et al., ICASSP 2025) | >250,000 MuseScore scores, public domain | parts/voices as encoded by uploaders | MusicXML | Described as public domain | Huge, varied, includes arrangements and game music; needs quality filtering (ratings metadata) | Uncurated; voice encodings inconsistent; duplicates | fetched (arXiv page) |
| **POP909** | 909 pop songs, piano arrangements | MELODY, BRIDGE, PIANO tracks; beat, chord, key annotations | MIDI | MIT (repository) | Role evaluation (melody vs accompaniment); PIANO track is polyphonic | Arranger's track roles, not voices | fetched |
| **OpenScore String Quartets / Lieder** | quartets, songs | parts | MuseScore/MusicXML | OpenScore releases are CC0 (to be confirmed per collection) | Quartets with clean part metadata | Double stops | listed |
| **Lakh MIDI** (Raffel 2016) | ~176k MIDI files, pop/rock | tracks (not voices) | MIDI | CC BY 4.0 (to confirm) | Realistic messy MIDI; track = instrument, often polyphonic | No voice ground truth | listed |
| **Chiptune / tracker originals** | NES/Game Boy/SID/tracker modules | channel = authored part | module formats → MIDI | Varies; most game music is copyrighted | The app's real target. Only self-authored or explicitly licensed modules are usable | No public curated benchmark found | gap |

### Recommended corpus plan

1. **Development (now):** keep M1 synthetic controls; add the music21 public-domain set from Experiment A
   (chorales, Palestrina, Monteverdi) as a *real development* set. It is redistributable as derived event lists because
   the compositions are public domain (editions should still be credited to the music21 corpus).
2. **Validation:** WTC fugues + Inventions + Haydn quartets in the splits of de Valk & Weyde 2018 or Karystinaios et al.
   2023, so results are directly comparable with published numbers (F1 0.97 WTC, 0.78–0.87 Haydn). Use the published
   split and do not tune on it more than once per configuration decision.
3. **Independent sealed test for the app's own claim:** chiptune-style material that is either authored for the
   project or explicitly licensed (CC0/CC BY modules), with known source channels; plus a separately recruited
   annotation pilot (the repository's evaluation.md protocol). Nobody who tunes the system sees it.
4. **Robustness:** ASAP performances (timing), PDMX filtered by rating and genre "video game" (messy real-world
   MIDI; label only through careful manual checks).

## 6.3 Evaluation additions beyond the repository's protocol

The repository's `evaluation.md` already covers link F1, membership, error strata, search-failure decomposition,
calibration, annotator agreement and paired family bootstrap. The additions below are new.

| Addition | Why | How |
| --- | --- | --- |
| **Published-split comparability** | Lets the project state where it stands relative to McLeod & Steedman and CPJKU without re-implementing them | Report link F1 on the WTC/Haydn splits used in the literature, using their exact link definition |
| **Fragmentation-sensitive companion** | Experiment A's path cover gained link F1 while producing ~30 extra chains | Always report chain-count error and mean chain length beside link F1; consider AVC as in the literature |
| **Selection-headroom and link-union recall** | Tells in advance whether a reranking milestone (M5) can pass | For a candidate pool, report best-per-piece F1 and the fraction of reference links present in *any* candidate |
| **Repertoire-stratified reporting** | Chorales (≈98) and Renaissance (≈83) differ by 15 points; pooling hides the hard case | Never pool across repertoires without also giving per-repertoire numbers |
| **Same-pitch collision policy** | One MIDI channel cannot carry two sounding notes of one pitch; collapsing a score must edit them | Fix and document the rendering rule; count edits; mask affected links |
| **Tune/work-family grouping for public corpora** | Chorale tunes recur in many harmonizations | Group by melody (e.g. by soprano interval fingerprint) before splitting, as evaluation.md requires for arrangements |

## 6.4 Where the synthetic framework gives evidence, and where it may favour its own assumptions

- **Meaningful evidence:** it isolates mechanisms (a crossing, a pickup, a held note) with known answers and exposes
  search failures exactly. Experiment A shows its mode ranking transfers to real music, which is real evidence that
  the passages were not tailored to one algorithm.
- **Risk 1 — authorship circularity for structure detectors.** The M3 and M4 passages were written by the same process
  that designed the detectors; ten M3 stress cases were added after the first run. Detector precision/recall on these
  is development evidence about the grammar the author had in mind. Real-music figure and harmony annotations are needed before trusting them. Candidates still to be
  verified in a later pass: the DCML harmony corpora (e.g. the Annotated Beethoven Corpus), "When in Rome" Roman-numeral
  collections, and the JKU patterns development database used for repeated-theme discovery.
- **Risk 2 — texture length.** Passages are a few bars. Long-range phenomena (a voice silent for 20 bars, a
  recapitulation, a fugue subject returning) are absent, yet those are where structure evidence should help most.
- **Risk 3 — single velocity, quantized grid, no ornaments.** Real exports have velocity accents, swing, overlapping
  legato tails and grace notes, all of which change contig boundaries and onset groups.
- **Risk 4 — the ground truth and the alternatives are authored together.** Acceptable alternative readings were
  written by the author, not by independent musicians; best-of-alternatives scores are optimistic (evaluation.md says
  so too).

## 6.5 A proposed independent evaluation corpus (kept separate from development)

| Stratum | Content | Ground truth | Size target (pilot) |
| --- | --- | --- | --- |
| S1 counterpoint | WTC fugues, Inventions (published split) | notated voices | 78 works |
| S2 quartets | Haydn Op. 1/Op. 20 quartet movements, double stops split into divisi voices | notated voices + "divisi" flag | 30 movements |
| S3 Renaissance | Palestrina/Josquin held-out by work (not by movement) | notated voices | 30 works |
| S4 keyboard accompaniment | Romantic piano (DCML) with chords in voices | polyphonic voices | 40 pieces |
| S5 chip/tracker | project-authored or CC-licensed modules exported to MIDI, plus collapsed views | source channel | 20 works |
| S6 ambiguity | 24 excerpts sampled from S1–S5, two independent annotators | required/forbidden links, alternatives | 24 excerpts |

Seal S5 and S6 entirely; use S1–S4 for validation with published splits.
