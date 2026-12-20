# 02 · What it means, computationally, to represent music

This chapter answers section 1 of the brief. It separates what a file actually records from what a musician infers, says which musical structures are genuine hierarchies, and explains why one tree cannot hold them all. Citations such as [B25] refer to `lit/bibliography.md`. Labels: **[measured]** in this study, **[published]**, **[argued]** (a design argument, not a measurement).

## 2.1 Three kinds of fact

Every statement a musical engine holds falls into one of three kinds. The engine should never let one masquerade as another.

| Kind | Examples | Where it comes from | Can it be wrong? |
|---|---|---|---|
| **Observation** | onset tick, duration, MIDI pitch, velocity, channel, track, tempo and meter events; written spelling and voice *when the source is notation* | the file | only through a faulty file |
| **Assertion** | "this is the melody", "bars 9–16 are in E minor", "this phrase ends here", "these four notes are one motif" | the musician | it can change, but it is the musician's decision |
| **Inference** | key regions, chord segments, Roman numerals, functions, spellings from MIDI, scale degrees, ornaments, phrase boundaries, motif occurrences | an analysis provider with a version | yes, and usually with alternatives |

Two consequences follow, and the prototype implements both (`model::Origin`, `engine::Claim`):

1. **MIDI has no spelling, scale degree, key, chord or voice.** Every one of these is an inference [B42, B45–B48]. When the source is MusicXML or MEI, written spelling and voice are *observations of that source* [B85, B86] and should be stored as such, not recomputed. In the equivalence experiment, giving the analysers written spellings removed every diatonic-step error (97% → 100% recall at phrase level, 95% → 100% at half-phrase level) [measured, `results/equivalence`].
2. **An assertion outranks an inference but does not delete it.** When the musician asserts a key, the inferred key claim stays in the store as an alternative. That is how the engine can later explain "you said A minor; my own reading was C major" and how it detects that an earlier proposal is stale (chapter 09).

## 2.2 Representations of the brief's musical concepts

| Concept | Observable part | Inferred part | Natural structure |
|---|---|---|---|
| Notes, attacks, releases, durations | onset, offset, pitch, velocity | articulation intent; whether an offset is meaningful (pedal, release bleed: V2) | set of events |
| Beats, meter, rhythmic hierarchy | meter and tempo events if present | metrical position of performed onsets; grid (duplet vs triplet) | **hierarchy** (bar ⊃ beat ⊃ subdivision) but with alternatives |
| Pitch class, spelling, scale degree | pitch number | spelling, degree (needs key) | per-note attributes **conditional on** a key claim |
| Intervals, contour | derivable exactly from pitches *once the line is fixed* | which notes form the line | sequence over a line |
| Harmonic sonority, chord function | simultaneities | segmentation, root, quality, inversion, function | segments with alternatives; function conditional on key |
| Local tonal centres, modulation | — | regions with competing keys | interval partition with alternatives; **global** dependence (chapter 10) |
| Motifs, thematic relationships | — | occurrence sets and the transformation linking them | **graph** (occurrences overlap and share notes) |
| Phrases, form | — | boundaries, cadence type | hierarchy *in tonal music*, but boundaries are uncertain |
| Voice leading | — | which note follows which | graph (the repository's sparse successor graph is one) |
| Accompaniment textures, roles, functional parts | track assignment (if any) | role, pattern class, the chord it realises | many-to-many between notes and roles |
| Performance expression | onset deviations, velocity | the score time the performer meant | a separate layer: score time + deviation (chapter 09) |
| Alternative interpretations | — | ranked readings | first-class: every inference keeps its alternatives |

## 2.3 Which structures really are hierarchies

Some structures nest properly and are well served by a tree:

- **Metrical structure** inside one meter: bars contain beats contain subdivisions [B25, B42]. Even here, a performed onset may belong to two grids (sixteenth vs triplet), which the prototype reports as two proposals rather than resolving silently (`ops::clarify_rhythm`).
- **Time-span reduction** as GTTM defines it is a tree by construction [B25, B26–B28].
- **Formal sections** in much tonal music (phrase ⊂ period ⊂ section) nest, as long as one accepts a single reading.

Others do not nest, and forcing them into one tree loses information:

- A note in a chord, a melodic voice, a motif occurrence and a phrase belongs to four groupings whose boundaries cross. In the prototype's scale-run example (chapter 09 §D) one melody note carries seven claims at once: a key, a chord, a numeral, a degree, a skeleton or ornament relation and two overlapping motif occurrences [measured].
- **Motif occurrences overlap.** In a rising scale, the figure "two rising steps" occurs six times in two bars and every interior note belongs to two or three occurrences [measured]. A tree would have to pick one parsing and discard the others.
- **Harmony and melody segment the time line differently.** A suspension belongs melodically to the next chord and harmonically to the previous one.
- **Prolongational reduction** is argued to be a graph rather than a tree when notes are elaborated in more than one way [B14, B15, B18, B20].

Text encoding met the same problem as the "overlapping hierarchies" debate [B21]. Its answers map directly onto music software:

1. **Multiple containment** (music21 lets one element sit in several streams; spanners hold references) [B80, B81].
2. **Stand-off pointers** (MEI's `@plist`, `@startid`/`@endid` and control events that point at content by id) [B22, B23].
3. **Parallel aligned views** (Humdrum spines) [B07].
4. **Constituents over shared events** (CHARM's named, attributed sets that may share members) [B02, B03].

The prototype takes option 4 with option 2's discipline: a **claim** names the set of note ids it is about, and any number of claims may name the same note. Hierarchy, where it exists, is a relation between claims (a phrase claim depends on numeral claims, which depend on chord and key claims), not a containment tree imposed on notes.

## 2.4 Why a single tree is insufficient: three concrete failures

1. **Editing a shared note.** Transposing one occurrence of a figure moves notes that also belong to an overlapping occurrence and to chord segments. With a tree, only the owner node knows the edit happened; with claims, every claim on the touched notes is listed as possibly invalid (`Proposal::affects`), and the musician can choose how overlaps are handled (chapter 09 §D).
2. **Competing interpretations.** The same four bars of P6 read as Bb major (its construction) or F major (what key-profile analysis prefers because the phrase ends on the dominant). Diatonic transposition of the same notes gives different pitches under the two readings (E natural vs E flat; chapter 09 §A). A tree has one parent per node; claims can carry ranked alternatives.
3. **Negated queries.** "This motif over a *different* harmony" can only be answered robustly if the engine knows which other harmonic readings were plausible; otherwise every analysis error becomes a false hit (chapter 07). Alternatives must be stored, not discarded at the tree's construction.

## 2.5 What the prototype represents, and how

- **Observations**: `model::Score` — notes with stable `NoteId`s, onset/duration in score ticks, an expressive `micro` deviation, optional written spelling, part, meter and tempo maps, and a revision counter. Changes are `ChangeSet`s that carry complete before-states, so every edit has an exact inverse.
- **Claims**: `engine::Claim` — body (key, chord, numeral, degree, structural note, ornament relation, phrase), the note ids it is about, its time span, provider and version, the claims it depends on, its origin and the revision it was computed for.
- **Views**: `views::Rep` — 19 analytical representations computed from claims over the same canonical notes (chapter 06).

See chapter 05 for the full conceptual model and schemas.
