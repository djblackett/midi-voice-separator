# 12 · Dataset and evaluation protocol

**Bottom line.** Evaluate refinement on *real recordings with exact note ground truth* and on the
*actual outputs of the transcribers users have*, not only on synthetic corruptions. Measure what the
workbench is for: corrections gained per human action and correct notes never damaged. Average F1 alone
hides both.

## 1. Datasets

Machine-readable: [`data/datasets.csv`](data/datasets.csv). "Used" means downloaded and run in this
repository.

| Dataset | Content | Ground truth | Licence | Suitability | Used |
|---|---|---|---|---|---|
| MAESTRO v3 | ~200 h of competition piano on Yamaha Disklavier, audio + MIDI | key and pedal events from the instrument, ~3 ms alignment | CC BY-NC-SA 4.0 | Best real-piano truth. In-domain for most piano models (they train on it), so it *underestimates* real-world error | **Yes**: 8 test-split performances, 16 × 15 s excerpts, 2,930 notes |
| Salamander Grand Piano v3 | 16-layer samples of one Yamaha C5, minor thirds | – (we render known MIDI) | CC BY 3.0 | Controlled synthesis with real piano partials, inharmonicity and decay; stems available | **Yes**: renders of all 16 excerpts and isolated-note trials |
| MAPS | isolated notes, chords and pieces on several pianos (Disklavier + software) | exact | research licence, registration | Ideal for template learning and harmonic-interval chords | No (registration) |
| SMD (Saarland) | Disklavier recordings | MIDI | research use | Small, real, out-of-MAESTRO pianos | No |
| MusicNet | 330 classical recordings, many instruments | aligned scores (alignment errors known) | not verified here | Chamber/ensemble; labels too noisy for 50 ms note evaluation | No |
| Slakh2100 | synthetic multitrack from MIDI | exact | not verified here (CC BY 4.0 from memory) | Mixtures with stems; synthetic timbres | No |
| GuitarSet | 360 guitar excerpts, hexaphonic pickup | per-string annotations | not verified here (CC BY 4.0 per search snippet) | The right dataset for solo guitar; hexaphonic stems allow true residual tests | No (Zenodo blocked here) |
| URMP, Bach10 | small chamber ensembles, separate stems | aligned | research | Small homogeneous ensembles | No |
| ASAP / (n)ASAP | score–performance alignments on MAESTRO subset | note alignment | CC BY-NC-SA | Separating performed timing from notated rhythm | No |

## 2. Imperfect inputs (what to refine)

1. **Real outputs of real transcribers** on the same audio. Here: Basic Pitch 0.4.0 (ONNX, library
   defaults, run on the whole performance and cropped) and Transkun 2.0.1. *Required.* Melodyne output is
   the most important missing input: none was available in this environment, and V2–V4 of the earlier
   programme also had none. No result here transfers to Melodyne without testing.
2. **Controlled corruptions** of the ground truth, with rates and kinds taken from measured transcriber
   errors ([`experiments/err_stats.py`](experiments/err_stats.py); `corrupt()` in
   [`experiments/refine.py`](experiments/refine.py)).
3. **Domain-shifted audio**: reverb, a phone-like band with noise and distortion, and a 40-cent detune,
   re-transcribed by Transkun ([`experiments/degrade.py`](experiments/degrade.py)).

### Measured error mix of Basic Pitch on real piano (16 excerpts)

| | Count | Share |
|---|---|---|
| Correct | 1,804 | recall 0.616, precision 0.796 |
| Missed | 1,126 | 16% of misses are repeated notes merged into one sustained estimate |
| False | 463 | octave above a sounding note 33%; same pitch, wrong onset (splits/timing) 27%; octave below 17%; none of these 10%; twelfth 6%; ±1–2 semitones 4%; double octave 2% |

Transkun on the same audio: 41 missed (66% with velocity < 50) and 49 false notes (86% unrelated to any
sounding note), F1 0.985. The two transcribers fail in different ways; a corruption model fitted to one
is not representative of the other. That is why the protocol requires real outputs.

**Do the synthetic corruptions resemble real errors?** Partly. The corruption model reproduces Basic
Pitch's *kinds* of false notes and its repeated-note merges, but its misses are random, whereas real
misses cluster in dense, fast passages (the Debussy étude excerpts had BP F1 0.41–0.53). Refinement scored
higher on corruptions (F1 +0.047, from 0.825) than the mixture of difficulties suggests, and candidate
generation covered 69% of corrupted misses but only 43% of Basic Pitch's real misses. Corruption results
are therefore an optimistic bound.

## 3. Units of evaluation

- **Window** = a 2 s span a musician might select. Windows are *flagged* when the imperfect input has at
  least one error in them (oracle flagging, the best case for "musician points at the problem"), and all
  windows are also reported (the case where the tool runs everywhere).
- **Leave-one-piece-out** cross-validation for every learned component (8 folds; both excerpts of a piece
  in the same fold). Nothing is evaluated on a piece it was fitted on.

## 4. Metrics

| Metric | Definition |
|---|---|
| Note P/R/F1 | onset within 50 ms and same pitch, one-to-one (mir_eval-equivalent; checked) |
| Missing-note recovery | GT notes absent from input and present after refinement / absent from input |
| False-note removal | input notes without GT match that are gone after refinement / such notes |
| Preservation | correct input notes still present / correct input notes |
| Damage | correct input notes lost + new false notes introduced (the cost the user pays) |
| Candidate coverage | missing notes with any candidate within 50 ms / missing notes (upper bound for recovery) |
| Top-k candidate recall | rank of the true candidate in a window's ranked list |
| Ranking quality | AUC and average precision of the hypothesis classifier |
| Calibration | expected calibration error (10 bins) and reliability tables |
| Abstention | recall at ≥ 90% precision (how much can be offered while staying trustworthy) |
| Review-queue precision | share of correct proposals in the top 1/3/5 per window |
| Compute | ms per hypothesis, s per passage, fits per window |
| Human cost (simulated) | interactions until the window is right, counting accept/reject as one each, after Valero-Mas & Iñesta (2017) |

## 5. Protocol rules

1. **Report damage beside gains.** A refinement that recovers 10 notes and breaks 8 correct ones is not
   a 10-note improvement to a musician.
2. **Abstention is a first-class outcome.** On clean input the correct output is "nothing to suggest"; a
   review queue must be allowed to be empty (V4 found the same).
3. **Separate acoustic support from musical plausibility** in every table; never report only the
   combined score ([09](09-acoustic-symbolic-integration.md)).
4. **Adversarial musical sets**: chromatic passages (the Debussy excerpts here), planted "expected but
   unplayed" notes ([09](09-acoustic-symbolic-integration.md)), deliberate doublings (V4's Beach song
   finding), voice crossings, displaced rhythms.
5. **Never tune on the test pieces**; freeze thresholds before held-out runs (V4's checksum freeze is a
   good practice to keep).
6. **Report per instrument, per polyphony level and per error type**, not only pooled.
7. **Human studies** (not done here): timed correction of real Melodyne/Basic Pitch output on the
   musician's own repertoire, against their current tool, counting actions and wrong final notes.
