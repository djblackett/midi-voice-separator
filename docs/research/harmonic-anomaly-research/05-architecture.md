# 5 · Recommended architecture

**Bottom line.** Keep facts, evidence and decisions apart. Facts ("outside E Phrygian") are always computed and always shown quietly. Evidence is a short list per note with points and reasons. Decisions belong to the musician and are stored so they outlive any reanalysis.

## 5.1 What exists today (checked in code at `947e3e1`)

| Capability in the brief | Found? | Where | Use here |
|---|---|---|---|
| Harmonic analysis, competing chords | **Yes, diagnostic only** | `crates/voice-engine/src/midi/harmony/` (`tonal`, `chords`, `evidence`, `resolution`) | Names and rival chords for display |
| Seeded motif discovery, transposition, rhythmic scaling | **Yes** | `midi/patterns.rs`, `docs/pattern-discovery.md` | Repetition compare. Exact transposition, scales from ½ to 2, one missing or altered note. No diatonic transposition, no chance estimate. |
| Interactive part extraction | **Yes** | `partExtraction.ts`, `noteOwnership.ts` | "Other parts as context" |
| Pitch-specific selection | **Yes** | *Select every note of one pitch* (W3.1) | Base of milestone 1 |
| Audition: normal, selected, exclude selected | **Yes** | W1.2 | Hearing flagged notes in and out |
| Loop, slow playback | **Yes** | W3 | Auditioning a candidate |
| Note edits with undo | **Yes** | `noteEdits.ts` (sparse edits, compound undo) | Applying an accepted change |
| Review queue, stale proposals | **Yes** | `reviewQueue.ts`, `patternProposals.ts` (`proposalIsCurrent`) | Pattern for findings |
| Per-lane ghost notes, track focus | **Yes** | W2.5 | Display |
| Reference audio | **No** | planned as W4 | Milestone 5 |
| Declared key, modes, custom collections | **No** | | Milestone 1 |
| Pitch spelling | **No** | | C♯ or D♭ follows the declared collection; otherwise show both |
| Working behaviour of all of this in the running app | **Unverified** | app not run | |
| Open pull requests | **Unverified** | GitHub not readable here; branch tips were | |

**Limits of the current harmony engine that matter here.** It scores 24 major and minor keys, so Phrygian and Dorian are read as something else. Its internal key bonus is around 6 to 12 against chord scores around 1,000: in a scratch copy, declaring the right key changed nothing (54.0 → 54.0 % of roots), and a fifteen times larger key weight gave 55.7 %. It named a chord on 80 % of held-out time and was right on 67.5 % of that. It is good enough for labels, not for judging notes.

## 5.2 Layers

```
 musical facts          notes · sounding time · metre · parts and ownership (exists)
      │
 tonal settings         Automatic │ Declared regions │ Guided          ← musician
      │
 readings               collection at t · chord at t without note i · rival chord · predictability
      │                 surroundings (clash, local use, overtone relation, steps)
      │                 repetition votes (same level first, transposed in background)
      │
 evidence per note      [(rule, points, plain fact)]  + points against and for keeping
      │
 findings               ranked · stale-checked · filtered by sensitivity · grouped by note name
      │
 decisions              keep · intentional · edit · ignore here            ← musician, saved
      │
 edits                  the existing undoable sparse note edits
```

Rules: arrows only go down. A decision never feeds back into the evidence of other notes without the musician asking, or one wrong acceptance would spread. The one exception to test later is a statement the musician marks as trusted **[H]**.

## 5.3 Tonal settings

| Mode | Meaning | What it changes |
|---|---|---|
| **Automatic** | 24 major and minor keys, changing over time | everything inferred; marks labelled "read from the notes" |
| **Declared** | regions, each a collection with an optional tonic | "outside" is a fact against *your* collection; chord prior follows the collection |
| **Guided** | declared keys get a bonus, the notes may overrule | shown as a question: "you said E Phrygian; bars 33 to 40 read as B minor" |

Representation: a **12-bit mask plus optional tonic**. All seven modes, harmonic and melodic minor and their modes, pentatonic, blues, whole-tone and anything custom fit without new code. Regions: start time and collection, one lane, no gaps, "no collection" allowed for passages that have none.

**Measured effect of declaring (held-out)**

| Setting | Chord roots, clean | at 10 % errors | Semitone-error AP | Outside notes in clean music |
|---|---|---|---|---|
| Automatic | 70.2 % | 61.9 % | 0.615 | 4.6 % |
| Exact regions | 70.5 % | 62.3 % | 0.615 | 7.8 % |
| One key for the whole piece | 68.9 % | 60.8 % | 0.600 | 10.9 % |
| Guided, one key | 69.2 % | 61.1 % | 0.609 | 5.9 % |
| Wrong: relative key | 64.2 % | | | |
| Wrong: relative key, guided | 65.6 % | | | |
| Wrong: tritone away | 59.5 % | | | |
| Wrong: tritone away, guided | 70.1 % | | | |

(The automatic reading marks fewer notes partly because it moves to wherever the notes are.)

**Where declaring matters: one note name wrong again and again (injected)**

| Wrong notes marked outside | Automatic | Declared regions | One declared key | Guided |
|---|---|---|---|---|
| One part, every occurrence wrong | 52 % | **85 %** | 79 % | 65 % |
| Whole texture, every occurrence wrong | 11 % | **84 %** | 78 % | 29 % |

Precision of the marks stays modest (0.29 to 0.57), so they are a list to look through, not a verdict. The remaining 15 % move *within* the scale (B to C in E Phrygian) and no scale can show them.

**Consequences.** **[R]**
- Offer regions, not only one global key. A single key for a piece that modulates is slightly worse than none.
- Guided is for doubt about the key. It protects against wild mistakes, not against the relative key. When the musician is sure, use Declared.
- Declaring also covers what the automatic reading cannot name. In scores recast into other collections, declared keys raised AP by 0.01 to 0.09 (lydian dominant 0.552 → 0.640, double harmonic 0.354 → 0.424, Phrygian 0.534 → 0.551); for major it fell from 0.631 to 0.612.
- **Effect on the rest:** segmentation and roots move little; bass detection is untouched; *spelling* gains most, because C♯ or D♭ can only follow from a declared collection; functions follow the declared tonic; "non-chord tone" depends on the chord, not the key.

**Bias.** The danger is not a wrong chord but a wrong *feeling*: marked notes look guilty. When more than about a third of a region lies outside its declared collection, the interface should question the declaration, not the notes **[H]**. In correct Bartók 26 % of notes lay outside the annotated local key.

**Contradicting evidence** is kept, not resolved: every finding stores both the declared collection and the automatic reading when they differ.

## 5.4 Judging a note without itself

A chord reading that includes the suspicious note bends towards it. The forward and backward passes of the hidden Markov model allow exact removal: for every frame the note touches, recompute that frame's evidence without it, combine with the past and future already summarised, and ask how well each of the twelve pitch classes would fit. Cost is linear. Evidence alone rose from 0.160 to 0.261. **[R]** A repeated or doubled wrong note still supports itself; that is why the grouped list exists.

## 5.5 Choosing corrections

Always offered: **keep** (first), semitone down, semitone up, then octave down, octave up, remove. Given that a note *is* wrong, the right one of the five changes was first 82 % of the time and in the first three 98.6 %. End to end it looks different: of the top 2 % of flags, 68 % were errors, 62 % had the right change first, and **32 % should be kept**. Down or up was right 84 % of the time; when repetition had a vote it was right 98.5 %, chord context alone 76 %.

A candidate shows the *change in coherence* ("then all six statements agree", "would become the third of F") and never "more correct". Conventional harmony must not become the goal: Hiramatsu et al. made melodies more diatonic and less accurate. A coherence gain therefore never raises a note's rank by itself.

## 5.6 Integration

- New engine module beside `harmony`, for example `midi/review/`, pure functions on the existing timeline; ticks in, findings out. The reference crate shows each part under 150 lines.
- Settings and decisions live with the document state and are undoable. Findings are derived, never saved.
- Follow the proposal pattern: compute against a revision, drop when stale.
- Limits: same caps as M4 (16,384 intervals), cancellation between transpositions.
- Do not extend M4's score to do this. Its key weights would need refitting and its use is display.
