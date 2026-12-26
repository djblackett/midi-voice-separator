# 7 · Musical examples

All passages were written for this package. Listen to the `.mid` files beside this text. Points come from `reference/`; full output in [`results/fixtures.md`](results/fixtures.md).

## 7.1 The motivating case: C♯ in E Phrygian

Sixteen bars, bass, chords and a lead. The motif **E5 C5 B4 A4** appears six times over A minor.

| Fixture | Notes | Truth | What the method says |
|---|---|---|---|
| `p01` | all six statements have C | correct | nothing (with E Phrygian declared) |
| `p02` | the fifth statement holds **C♯5** for a beat and a half | error | ranked first of 120, 8.5 points, first change offered: down to C |
| `p03` | **exactly the same notes as `p02`** | a deliberate variation | exactly the same answer |
| `p04` | every C in the lead is C♯, nine times | error | only 3 of 9 reach the normal setting, because the repeats support each other. All 9 appear in the grouped list. |
| `p05` | **exactly the same notes as `p04`** | the composer raised the sixth in the lead | exactly the same answer |
| `p06` | C♯ as a half-beat passing note between C and D | correct | 4.0 points with "for keeping it: short, moves by step on both sides". Flagged at normal, not at strict. |
| `p07` | one bar of A major, C♯ in every part | correct | one of the two C♯ reaches 3.7: repetition says C, harmony supports C♯ |
| `p08` | a short C♯6 above a held A | overtone, not a note | 4.8 points with "check by ear: two octaves and a major third above a sounding note" |

What the program says about `p02`:

> C♯5 is outside the declared E Phrygian, does not belong to the Am around it, is C5 in 5 other occurrences of this passage and rubs a semitone against a held note. Worth checking by ear: it sits two octaves and a major third above a sounding note, where an overtone can be mistaken for a note.

The same C♯ in different surroundings:

| Surroundings | Reading |
|---|---|
| over A minor, held, five other statements with C | three separate kinds of evidence against it |
| over A major in every part | the harmony supports it. Modal mixture, not an error. |
| C, C♯, D in half beats | a passing note. Evidence for keeping. |
| all C's are C♯, nothing to compare with | no evidence either way. Only "outside the collection", as a group. |
| high, short and quiet over a low A | possibly the fifth partial. Only the recording can tell. |

**A side effect to know about.** In `p02` a *correct* C4 in the chord at quarter 36 also reaches 4.7 points, because the wrong C♯5 clashes with it and makes A major look likely. A wrong note casts suspicion on its neighbours. Show the two as one question (chapter 11).

## 7.2 Other modes and styles

| Fixture | Point | Result |
|---|---|---|
| `p09` E Phrygian dominant, one G for G♯ | needs a collection the current engine does not know | error first, 4.9 points |
| `m01` E Phrygian to B minor | one declared key marks 17 correct notes; two regions mark none | nothing flagged |
| `t01` applied dominants, `t02` Neapolitan and augmented sixth | chromatic chord tones are explained by the chord, not the key | nothing flagged, though 4 and 5 notes lie outside |
| `j01` D Dorian fourth chords with one bar a semitone up | side-slipping looks like many errors at once | 18 notes outside, 1 flagged (declared), 4 (automatic) |
| `j02` blues in C, declared as blues | E♭ against E is the style | 1 false flag declared, 5 automatic |
| `f01` C minor, A♭ minor, E minor | film-style third relations with no common key | nothing flagged, automatic only |
| `o01` whole-tone with one wrong note | outside major and minor altogether | error first, 7.5 points, alone in the list |
| `o02` free atonal, 144 notes | nothing can be called unusual | **13 false flags**, all of which carry "this rests on little". The interface should hide those. |

The jazz, film and atonal passages are illustrations by the author, *not* evidence about those styles.

## 7.3 Repetition

- `r01` an ostinato with one B for C: harmony is silent, repetition alone ranks it first (4.0 points, 6 other statements).
- `r02` a sequence inside C major: exact transposition would call the changed thirds wrong. One correct F reaches 3.1, just over normal.
- `r03` an ornamented repeat: three ornaments are flagged. A known weakness.

## 7.4 What it must not claim

`x01` an octave error, `x02` a missing note, `x03` a split note, `x04` a late note: none is found with E Phrygian declared, and the tests require it to stay quiet. `x05` doublings: quiet when declared.
