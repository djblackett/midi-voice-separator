# V2 · Functional part recovery: architecture assessment

Version 2 · 2026-12-19. Labels: **[measured]** this programme's experiments; **[published]** literature;
**[inferred]** architectural reasoning; **[hypothesis]** untested proposal.

## 1. Four kinds of "part" and what Melodyne-style MIDI can support

| Concept | Definition | Polyphonic? | Recoverable from transcribed MIDI? |
| --- | --- | --- | --- |
| Monophonic voice | one note at a time, continuity of pitch and time | no | partly: needs tolerant boundaries (Exp. B/C) |
| Perceptual stream | what a listener groups (Bregman; Cambouropoulos 2008) | may fuse synchronous notes | partly: timbre is lost in MIDI, so streams that differ only by timbre are not |
| Instrumental part | what one instrument or player plays | yes (piano LH, guitar, divisi) | only by register/rhythm proxies; instrument identity is lost when audio is mixed |
| Functional part | role in the texture: melody, bass, countermelody, accompaniment pad/figure | often (chord pads, Alberti bass) | **yes, as a layer of grouped streams** — texture syntax (Couturier et al. 2022) shows the units |

For a transcription user the deliverable is usually *functional parts* ("give me the bass, the melody and the
accompaniment as separate tracks"), not monophonic voices. Monophonic voices remain the right intermediate
representation for counterpoint and for editing.

## 2. Two architectures

**A. Streams then grouping (recommended).**

```text
transcribed notes ──► tolerant monophonic streams (existing separators + soft compatibility)
                  ──► stream features (register band, rhythmic profile, onset synchrony with other streams,
                      figure membership M3, harmonic role M4: bass support, chord-tone share)
                  ──► group streams into layers (melody M, harmonic H, static S; bass as a special M/S)
                  ──► functional parts (each may be polyphonic), with alternatives where grouping is ambiguous
```

**B. Direct note → (possibly polyphonic) part assignment** (Foscarin et al. 2024 style: cluster chord notes, then
assign clusters to parts by linear assignment).

| Criterion | A: streams then grouping | B: direct assignment |
| --- | --- | --- |
| Reuses the repo's engines | yes: separators, M2 timeline, M3 figures, M4 harmony all apply unchanged **[inferred]** | partly: M2–M4 as features; separators replaced |
| Training data needed | none for streams; small labelled set to tune grouping **[inferred]** | large labelled set; published only for piano engraving (J-Pop, DCML) **[published]** |
| Handles chord pads and Alberti figures | as grouped streams; an Alberti bass is one stream (M3 cycle) grouped as accompaniment | natively |
| Error propagation | stream errors (swaps) propagate into grouping; grouping can *repair* a swap between streams of the same layer **[inferred]** | none between stages, but no interpretable intermediate |
| Interpretability / editing | high: user sees streams and the grouping, can lock either | low |
| Behaviour on transcription noise | depends on stream tolerance — Experiment B shows hard monophony breaks first **[measured]** | unknown; GNNs trained on clean scores have not been tested on transcribed input **[inferred]** |
| Multiple legitimate readings | natural: keep alternative groupings over the same streams | needs k-best decoding |

**Why A:** it lets the project keep its interpretable, CPU-only, assignment-independent analysis, it needs no
training corpus that does not exist, and the measured weak point (boundary tolerance) is local to the first stage.
**What would falsify it:** if on POP909-style material (render → transcribe → recover MELODY/BRIDGE/PIANO) grouping
over streams loses to a skyline/bass-line baseline on role F1, the stream stage is adding errors rather than structure.

## 3. Evidence that supports grouping streams into functional parts

| Cue | Supports | Repo module | Status |
| --- | --- | --- | --- |
| Register band and pitch rank over a phrase | bass, melody (top), inner | timeline | implemented (diagnostic) |
| Onset synchrony between streams (homorhythm) | merge streams into one chordal layer | timeline onset groups | implemented; grouping use **[hypothesis]** |
| Pitch-class cycles, ostinato | accompaniment figure, Alberti bass, arpeggio as *one* stream | M3 | implemented (diagnostic) |
| Lowest-sounding share, pedal, chord-root support | bass function | M4 | implemented (diagnostic) |
| Melodic recurrence, phrase-length continuity | melody/countermelody identity across rests | M3 | implemented (diagnostic) |
| Duration share and rhythmic independence | melody vs pad | — | not implemented |
| Velocity | foreground melody (weak) | — | MIDI only; Melodyne amplitude may help **[hypothesis]** |

## 4. Fundamentally ambiguous cases (MIDI alone cannot settle them)

- Two instruments of different timbre in the same register with the same rhythm (timbre lost).
- A melody doubled in octaves: one functional part, two monophonic voices — both readings are correct for
  different users.
- Compound melody / broken chords: one stream for a performer, several voices for a theorist.
- Pads with changing inner voices: the pad is one functional part; its inner voice-leading is underdetermined
  when voices cross at a unison.
- Bass vs left-hand accompaniment in piano writing: a single LH stream can be both.

## 5. Evaluating with multiple legitimate interpretations

See [07-evaluation-methodology-v2.md §4](07-evaluation-methodology-v2.md): a reference is a *set* of acceptable
partitions plus per-link constraints (required / forbidden / free), scored by best-matching coherent reading,
with the number of readings reported.
