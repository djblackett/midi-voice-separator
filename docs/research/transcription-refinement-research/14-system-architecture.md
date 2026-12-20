# 14 · Proposed system architecture

**Bottom line.** Build the acoustic side as a separate **evidence service** that the existing Rust MIDI
engine *asks questions of*, not as a second transcriber. It owns the audio, a per-recording acoustic
model and the local hypothesis search, and it answers with **evidence records** keyed to note ids and
time spans. It never edits notes. Accepted changes go through the repair layer already designed in V4
([V4 07](../external-investigation-v4/v4/07-repair-architecture.md)), which keeps imported notes as immutable
observations and derives effective notes. This keeps the hardest research (joint acoustic–symbolic
inference) out of the critical path: every module below is useful on its own.

## 1. Modules

```
                         ┌────────────────────────── Rust app (existing voice-engine + E1 + repair layer) ─────────────┐
 MIDI file ─────────────►│ observations (notes, ids) ── voices ── ownership ── repairs(proposals, decisions)          │
                         │        ▲                       │                         ▲                                 │
                         │        │ effective notes       │ symbolic anomalies       │ proposals with evidence         │
                         │        │                       ▼ (search requests)        │                                 │
                         └────────┼───────────── SearchRequest ───────────► Evidence ┼─────────────────────────────────┘
                                  │                                                  │
 audio file ──► A. ingest ──► B. align/check ──► C. TF views ──► D. recording model ──► E. candidates ──► F. hypothesis
               (decode,       (does MIDI match   (long STFT,     (tuning, B per      (residual salience,  evaluation
                resample,      this audio? tempo  short STFT,     register, templates, transcriber        (local KL refits,
                hash)          map, offset)       onset flux)     noise floor)        posteriors, hints)   onset/unshared
                                                                                                          partials, joint
                                                                                                          search ≤ K)
                                                                                           │
                                         G. uncertainty (calibrated A, abstain) ◄──────────┘
                                         H. audition renderer (slow-down, harmonic filter, masked residual, candidate synth)
                                         I. benchmark harness (offline; same code paths)
```

| Module | Responsibility | First implementation | Language |
|---|---|---|---|
| A. Ingest | decode (WAV/FLAC/MP3), mono mixdown, resample to 22.05 kHz, content hash | symphonia + rubato | Rust |
| B. Alignment/consistency | verify the MIDI belongs to this audio (onset checks, length, tempo map, global offset); DTW only if the MIDI is a score | onset-cross-correlation; Sync Toolbox port later | Rust (Python prototype) |
| C. Time–frequency views | 4096/256 STFT for pitch evidence, 1024/256 for onsets, cached per recording; optional CQT for display | rustfft/realfft | Rust |
| D. Recording model | tuning offset; inharmonicity per register; per-pitch templates learned from confirmed or high-support notes; noise template; versioned | masked KL-NMF with template updates (this repo's `fit_passage`) | Rust |
| E. Candidate generation | residual harmonic salience; optional transcriber posteriors (ONNX plug-in); user-hinted cells (fit at a given pitch/onset even if nothing fired) | this repo's `residual_salience`, `basic_pitch` | Rust + optional ONNX |
| F. Hypothesis evaluation | local refit ΔKL for add/remove/octave; onset flux at unshared partials; harmonic relation; greedy joint search over ≤ 8 candidates | this repo's `refine.process` | Rust |
| G. Uncertainty | logistic model with shipped coefficients → acoustic support A; three display levels; abstain | coefficients from Python training | Rust |
| H. Audition | pitch-preserving slow-down; original vs effective-MIDI A/B; band/harmonic-comb filtering at a candidate's partials; masked residual labelled as "unexplained" | Signalsmith Stretch; STFT masks | Rust |
| I. Benchmark harness | runs B2–B8 against stored datasets with the shipping code | Python driving Rust via CLI/FFI | Python |

## 2. Shared representations

The two subsystems exchange three record types. They are deliberately small and serialisable (JSON in the
session file, or MessagePack over FFI).

```ts
// Asked by the symbolic side or the user; answered by the acoustic service.
type SearchRequest = {
  id: string;
  span: { startSec: number; endSec: number };
  kinds: ("add" | "remove" | "octave" | "split" | "merge")[];
  pitchRange?: [number, number];          // user hint or symbolic expectation
  onsetHint?: { sec: number; tolSec: number };
  targets?: NoteId[];                      // existing notes to test
  expectedPolyphony?: number;              // cap for joint search
  origin: "user" | "symbolic" | "sweep";   // provenance: who asked
  budgetMs?: number;                       // compute budget for this request
};

// One per hypothesis tested. Never changes notes.
type Evidence = {
  requestId: string;
  hypothesis:
    | { add: { pitch: number; onsetSec: number; offsetSec: number } }
    | { remove: NoteId }
    | { octave: { note: NoteId; to: number } };
  acousticSupport: number;                 // calibrated A in [0,1]
  level: "strong" | "possible" | "cantTell";
  features: Record<string, number>;        // dKL, onsetUnshared, nUnshared, harmonicRelation, posteriors...
  explainedBy?: NoteId[];                  // e.g. "energy explained by the C3 below"
  alternatives?: string[];                 // ids of mutually exclusive hypotheses for the same energy
  model: { recordingModelVersion: number; detector: string; audioHash: string };
};

// Recording-level facts the acoustic side learned, shown to the user and versioned.
type RecordingModel = {
  audioHash: string; version: number;
  tuningCents: number;
  inharmonicity: { register: [number, number]; B: number }[];
  templates: { pitch: number; source: "generic" | "learnedFromMidi" | "confirmedNote"; noteIds?: NoteId[] }[];
};
```

Musical plausibility `M` is attached by the symbolic side to the *proposal* built from an `Evidence`
record, never inside it ([09](09-acoustic-symbolic-integration.md)). The V4 `Proposal` type already has
`evidence.sources` including `"audio"`; `Evidence.acousticSupport` maps to its `errorScore` for audio
kinds, and `explainedBy` feeds its `reasons`.

## 3. Coupling rules with the Rust MIDI engine

1. **One-way data.** The engine sends observations (ids, times, pitches) and requests; the service returns
   evidence. The service has no write access to the document.
2. **Note ids, not indices.** Evidence refers to `NoteId`; if an observation changes, evidence for it is
   `stale` (the V4 rule).
3. **Time base.** Seconds in the audio's frame. The engine's tick/tempo map converts. Alignment (module B)
   publishes the offset and a confidence; below a threshold, audio kinds are disabled and the user is told.
4. **Versioned recording model.** Accepting or rejecting notes may trigger a template update; that creates
   a new model version, and older evidence is marked stale rather than silently re-scored.
5. **Optional neural plug-in.** Transcriber posteriors enter only as features in `Evidence.features` and
   are never required, which keeps model-weight licensing out of the core ([11](11-dependencies-and-licensing.md)).

## 4. Execution model and budgets

- **Global preprocessing** once per recording, in the background: decode, STFTs, tuning, a first template
  fit under the imported MIDI. Measured 3.6–7 s per 15 s of audio in single-threaded numpy, i.e. roughly
  real-time ÷ 2–4; a few minutes for a 5-minute piece before optimisation (estimate).
- **Local requests** on demand: ~45–55 ms per hypothesis in numpy; a 2 s window with ~45 hypotheses takes
  about 2 s in Python and is expected to be well under a second in Rust (estimate). Caching the global
  activations means a local request never refits the whole recording.
- **Browser** execution is possible for A–H (Rust → WebAssembly; wgpu for display) but not a priority; a
  2 s window's matrices are small enough.

## 5. What the architecture deliberately does not contain

- **No end-to-end joint model** of audio and symbols. The loop in [09](09-acoustic-symbolic-integration.md)
  is user-mediated.
- **No automatic re-transcription** of the recording to replace the imported MIDI. If the user wants a
  better first pass, the workbench recommends an engine ([20](20-final-recommendation.md)); it does not
  pretend to be one.
- **No residual playback without a label** saying it is "what the model cannot explain".
- **No custom neural training** in the product.
