# 11 · Musician interface

**Principle.** Show facts quietly, raise questions rarely, change nothing alone. Nothing here has been tried with a musician; all of it is **[H]** unless marked.

## 11.1 Two layers that must look different

| Layer | Question it answers | Look | When |
|---|---|---|---|
| **Outside the scale** | "which notes are not in E Phrygian?" | the note keeps its colour, gets a small neutral mark (an accidental sign or a notch) | whenever a scale is declared; one toggle |
| **Worth checking** | "which notes should I listen to?" | outline plus an entry in a list | only on request or when the list is open |

Never use red, warning signs or the word "wrong". The scale mark appears on 8 to 14 % of notes in correct classical music. If it looked like a warning, the screen would be full of false alarms. **[R]** Do not rely on colour alone; parts already use it.

**Lanes.** Scale rows are lightly shaded behind the roll and follow the declared region. With several parts, ghost notes of other parts keep the shading but lose their marks.

## 11.2 Declaring the scale

A thin lane above the roll: click for a region, drag its edges.

- Tonic, collection, or *Custom* (twelve toggles). *From the selection*: takes the notes I trust.
- *Automatic*, *Declared*, *Guided*. Default: Automatic, with the marks labelled "read from the notes".
- *No scale here* for atonal or freely chromatic passages.
- If a third or more of a region is outside: "Much of this lies outside E Phrygian. Different scale, or no scale here?"

## 11.3 The grouped list (milestone 1)

> **Outside E Phrygian · Lead**
> C♯ · 9 notes · bars 2 to 15 — *Select · Hear · Move all to C · Intentional*

One row per note name and part. *Select* selects all of them; combined with loop and *Exclude selected*, the musician hears the part with and without. *Move all* is one undo step and shows the count first. This is the only place where many notes change together, and always by explicit choice.

## 11.4 The review list (milestone 4)

Order by points, or by time while listening. Settings: **Few**, **Normal**, **Many** (strict, normal, wide). No number and no percentage. Expected load in correct held-out music: about 1.2 false entries per 100 notes at normal.

An entry:

> **C♯5, bar 10 beat 2** · Lead
> C in 5 other places like this one. Not part of the A minor chord around it.
> *Hear it · Hear it as C · Keep · Move to C · Intentional*

- **Keep is first and has a key.** Of the strongest flags in the injected test, 32 % should have been kept. **[R]**
- *Hear it as C* plays the candidate in context through the existing loop, then returns. Nothing is written until *Move to C*.
- *Compare statements* shows the other places stacked, the odd one marked.
- Clashing notes share one entry: a wrong note makes its neighbours look suspicious (7.1).
- An empty list says "Nothing stands out", not "No errors".

## 11.5 Selection and audition

Reuse *Select every note of one pitch*. Add *all outside here*, *all listed*, *this note in all statements*. Listen: selected only; all but selected; **the other parts alone**, so that the ear judges the note freshly.

## 11.6 Decisions

| Action | Effect |
|---|---|
| Keep | leaves the list; returns only if the note changes |
| Intentional | same, for this note, **all of this note name in this part**, or this region |
| Change | an ordinary edit with undo |
| Ignore here | silences the list for a range |

Decisions are saved with the project. A dismissed note that returns after reanalysis destroys trust faster than a missed error.

## 11.7 Competing chords

On request, in the entry: "Read as **Am** or **Fmaj7**". Name a rival only when it holds at least a fifth of the support. If the harmony is unclear, say "fits neither F nor Am". A click on a chord fixes it for that place **[S]**.

## 11.8 Wording

Two short facts, the strongest first. Facts can be checked by eye or ear.

| Evidence | Sentence |
|---|---|
| repeats differ | "C in 5 other places like this one." |
| chord | "Not part of the A minor chord around it." |
| unclear chord | "Fits neither F nor A minor, the two likeliest chords." |
| scale | "Outside E Phrygian." |
| clash | "Rubs against the held C." |
| for keeping | "Short, and moves by step on both sides." |
| overtone | "Sits two octaves and a third above a held A. Could be an overtone; check by ear." |
| weak basis | "The surroundings follow no clear key, so this rests on little." |

Avoid: "wrong", "error", "87 %", "should be", "correct to". The brief's phrase "the note may be incorrectly transcribed" is fine as a heading for the list, not on every entry.
