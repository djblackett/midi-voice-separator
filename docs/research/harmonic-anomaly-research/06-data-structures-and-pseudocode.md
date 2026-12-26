# 6 · Data structures and pseudocode

The running version is in [`reference/src`](reference/src). It matches the Python prototype on 18,981 notes to within 0.00005 points.

## 6.1 Types

```rust
/// Any collection. bit 0 = C
struct Collection { mask: u16, tonic: Option<u8>, name: String }
struct Region     { start: Tick, collection: Option<Collection> }      // None: "no collection here"
enum   TonalMode  { Automatic, Declared(Vec<Region>), Guided(Vec<Region>) }

struct Evidence   { rule: RuleId, points: f32, value: f32 }            // value = the raw fact behind it
struct Votes      { agree: u32, below: u32, above: u32 }               // other statements

struct Finding {
    note: NoteId, revision: u64,                                       // stale when the document moves on
    points: f32,                                                       // NOT a probability
    evidence: Vec<Evidence>,
    outside: bool,                                                     // a fact, shown even with 0 points
    chord: ChordName, rival: Option<ChordName>,                        // read without this note
    same: Votes, transposed: Votes,
    overtone_of: Option<(NoteId, u8)>,
    basis: f32,                                                        // mean surprise nearby; > 2.4 = weak
    alternatives: Vec<Change>,                                         // [0] is always Keep
}
enum Change   { Keep, Pitch(i8), Remove }
enum Decision { Intentional, IgnoreHere, Accepted(EditId) }            // saved, keyed by note identity
```

Identity: use the same key the sparse edits use, so a decision survives reanalysis and undo. A decision lapses only if that note's pitch or start changes.

## 6.2 Scoring functions

All logarithms are natural. `gain(d) = ln P(pitch + d | without this note) − ln P(pitch | without this note)`.

| Rule | Value | Points | Cap |
|---|---|---|---|
| harmony | max(gain(−1), gain(+1)) | 0.5 × value | – |
| repeats-differ | more same-level statements have a semitone neighbour than agree | +3.5 | – |
| repeats-agree | ln(1 + agreeing statements) | −5.0 × value | 8 statements |
| rare-here | −ln(share of this pitch class within 16 quarters) | 0.5 × value | – |
| clash | share of its length spent a semitone from another sounding note, minus the same after moving it | 0.5 × value | 2 |
| transposed-repeats-differ | as above, other levels | +2.5 | – |
| transposed-repeats-agree | as above | −4.0 × value | 8 |
| passing-or-neighbour | at most one quarter long, stepwise in and out, at least one semitone step | −1.5 | – |

Settings: strict 4.5, normal 3.0, wide 2.0. They were set where 80, 50 and 30 % of flags were right in development data with 2 % injected errors. On held-out music: 75, 45 and 24 %. *These figures describe injected semitone errors and nothing else.*

Harmony model constants: frames of half a quarter; 12 roots × 9 qualities; a chord note has probability 0.80 shared among chord tones, 0.165 among other collection notes, 0.035 among the rest; stay probability 0.75; evidence per pitch class and frame capped at 1.5; bass weight 0.4; key-change penalty 14.

## 6.3 Pipeline

```
review(notes, tonal, params) -> findings
    notes   <- sounding notes sorted by (start, pitch), ownership ignored for harmony, kept for grouping
    regions <- match tonal: Declared -> as given
                            Automatic -> viterbi(24 keys, duration-weighted pitch classes)
                            Guided -> viterbi with a bonus per frame for the declared key
    H <- chord_reading(notes, regions)
    L <- surroundings(notes);  S <- steps(notes);  V <- votes(notes)
    basis <- mean over 80 neighbours of  -ln P(own pitch class | rest)
    for each note i:
        e <- rules(H[i], L[i], S[i], V[i])
        emit Finding(points = sum e, outside = not in regions(i), alternatives = [Keep] + ranked(changes))
```

### Leave-one-note-out chord reading

```
weight[f][pc]  <- min(cap, sounding time of pc in frame f)             // plus bass term
emit[f][c]     <- Σ_pc weight[f][pc] · ln P(pc | chord c, collection at f)
fwd, bwd       <- forward–backward over chords, per frame, normalised
for note i, for each frame f it touches:
    w'      <- weight[f] with note i's share removed                   // before the cap
    past    <- Σ_c' fwd[f−1][c'] · T(c', c)                            // one line because T = stay + jump·prior
    cavity  <- normalise(past · exp(emit(w'))[c] · bwd[f][c])
    P_f(pc) <- Σ_c cavity[c] · P(pc | c, collection)
predict[i][pc] <- ln of the overlap-weighted mean of P_f(pc)
```

For a note spanning several frames, the neighbouring frames still contain it. The effect is small, and the reference does the same as the measured prototype.

### Repetition votes

```
col[t] : u128 = pitches starting in time cell t        (12 cells per quarter for scores, 4 for performances)
for every shift dt in whole quarters, for every transposition dp in −12..12:
    agree[t] <- popcount(col[t] & (col[t+dt] shifted by −dp))
    prefix sums of agree
    for each note i at t:
        around <- notes within 2 quarters, except i;  need at least 5
        if matched(around) ≥ 0.75 · |around|:                          // the passage recurs
            at t+dt: same pitch present -> agree += 1
                     else semitone below / above present -> below / above += 1
dp ∈ {0, ±12} -> same level; other dp -> transposed (background only)
```

### Grouped list of outside notes (milestone 1)

```
groups(part, regions) -> for each pitch class outside the region at the note:
    { name, count, total sounding time, share of that part, note ids }   sorted by count
"every C# in Lead: 9 notes"  -> select all · hear without · move all a semitone down (one undo) · mark all intentional
```

## 6.4 Incremental updates (design, not implemented)

```
on edit(note):
    dirty <- [note.start − 16 q, note.end + 16 q]
    recompute key layer from dirty.start until the path rejoins the old one
    recompute chord passes until messages differ by < 1e-4 from the stored ones
    recompute surroundings in dirty; for repetition, revisit statements linked to any dirty note
    bump revision; findings outside the affected set keep their points
```

Exit test: identical points to a full recomputation on 1,000 random edits.

## 6.5 Tests that must hold

`reference/tests/fixtures.rs`: the clean passage gives nothing when declared; one wrong statement ranks first and proposes the right change; *twins get identical answers*; the passing note scores well below the held one; the systematic error comes back as one group of nine; a second region clears the modulation; an octave error is not claimed; input order and repeated runs do not matter; every flag can be explained in words without a percentage.
