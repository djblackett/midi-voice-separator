# What the reference program does on each fixture

Flagged = 3 points or more ("normal"). "Rank" is the place of the real error among all notes. Traps are correct notes that a naive tool would mark.

| Fixture | Notes | Real errors | Decidable from notes? | Setting | Outside the collection | Flagged | Errors flagged | Best rank of an error | Correct notes flagged |
|---|--:|--:|---|---|--:|--:|--:|--:|--:|
| p01-phrygian-clean | 120 | 0 | yes | automatic | 0 | 1 | 0 | – | 1 |
| p01-phrygian-clean | 120 | 0 | yes | declared | 0 | 0 | 0 | – | 0 |
| p02-phrygian-one-wrong | 120 | 1 | likely | automatic | 1 | 3 | 1 | 1 | 2 |
| p02-phrygian-one-wrong | 120 | 1 | likely | declared | 1 | 2 | 1 | 1 | 1 |
| p03-phrygian-one-varied | 120 | 0 | no | automatic | 1 | 3 | 0 | – | 3 |
| p03-phrygian-one-varied | 120 | 0 | no | declared | 1 | 2 | 0 | – | 2 |
| p04-phrygian-every-c-wrong | 120 | 9 | with a declared collection | automatic | 9 | 3 | 3 | 1 | 0 |
| p04-phrygian-every-c-wrong | 120 | 9 | with a declared collection | declared | 9 | 3 | 3 | 1 | 0 |
| p05-phrygian-raised-sixth-lead | 120 | 0 | no | automatic | 9 | 3 | 0 | – | 3 |
| p05-phrygian-raised-sixth-lead | 120 | 0 | no | declared | 9 | 3 | 0 | – | 3 |
| p06-phrygian-passing | 121 | 0 | yes | automatic | 1 | 2 | 0 | – | 2 |
| p06-phrygian-passing | 121 | 0 | yes | declared | 1 | 1 | 0 | – | 1 |
| p07-phrygian-a-major | 120 | 0 | yes | automatic | 2 | 2 | 0 | – | 2 |
| p07-phrygian-a-major | 120 | 0 | yes | declared | 2 | 1 | 0 | – | 1 |
| p08-overtone-ghost | 121 | 1 | likely | automatic | 1 | 2 | 1 | 1 | 1 |
| p08-overtone-ghost | 121 | 1 | likely | declared | 1 | 1 | 1 | 1 | 0 |
| m01-modulation | 99 | 0 | yes | automatic | 0 | 0 | 0 | – | 0 |
| m01-modulation | 99 | 0 | yes | declared | 0 | 0 | 0 | – | 0 |
| t01-applied-dominants | 50 | 0 | yes | automatic | 4 | 0 | 0 | – | 0 |
| t01-applied-dominants | 50 | 0 | yes | declared | 4 | 0 | 0 | – | 0 |
| t02-neapolitan-augmented-sixth | 52 | 0 | yes | automatic | 0 | 0 | 0 | – | 0 |
| t02-neapolitan-augmented-sixth | 52 | 0 | yes | declared | 5 | 0 | 0 | – | 0 |
| j01-modal-jazz-side-slip | 136 | 0 | yes | automatic | 1 | 4 | 0 | – | 4 |
| j01-modal-jazz-side-slip | 136 | 0 | yes | declared | 18 | 1 | 0 | – | 1 |
| j02-blues | 34 | 0 | yes | automatic | 6 | 5 | 0 | – | 5 |
| j02-blues | 34 | 0 | yes | declared | 8 | 1 | 0 | – | 1 |
| f01-chromatic-mediants | 44 | 0 | yes | automatic | 0 | 0 | 0 | – | 0 |
| o01-whole-tone-one-wrong | 56 | 1 | with a declared collection | automatic | 5 | 1 | 1 | 1 | 0 |
| o01-whole-tone-one-wrong | 56 | 1 | with a declared collection | declared | 1 | 1 | 1 | 1 | 0 |
| o02-free-atonal | 144 | 0 | no | automatic | 26 | 13 | 0 | – | 13 |
| r01-ostinato-one-wrong | 72 | 1 | yes | automatic | 0 | 1 | 1 | 1 | 0 |
| r01-ostinato-one-wrong | 72 | 1 | yes | declared | 0 | 1 | 1 | 1 | 0 |
| r02-diatonic-sequence | 59 | 0 | yes | automatic | 0 | 1 | 0 | – | 1 |
| r02-diatonic-sequence | 59 | 0 | yes | declared | 0 | 1 | 0 | – | 1 |
| r03-ornamented-repeat | 55 | 0 | yes | automatic | 3 | 3 | 0 | – | 3 |
| r03-ornamented-repeat | 55 | 0 | yes | declared | 3 | 3 | 0 | – | 3 |
| x01-octave-error | 120 | 1 | weakly | automatic | 0 | 1 | 0 | 52 | 1 |
| x01-octave-error | 120 | 1 | weakly | declared | 0 | 0 | 0 | 56 | 0 |
| x02-missing-note | 119 | 0 | no | automatic | 0 | 1 | 0 | – | 1 |
| x02-missing-note | 119 | 0 | no | declared | 0 | 0 | 0 | – | 0 |
| x03-split-note | 121 | 1 | weakly | automatic | 0 | 1 | 0 | 48 | 1 |
| x03-split-note | 121 | 1 | weakly | declared | 0 | 0 | 0 | 35 | 0 |
| x04-late-onset | 120 | 1 | no | automatic | 0 | 1 | 0 | 75 | 1 |
| x04-late-onset | 120 | 1 | no | declared | 0 | 0 | 0 | 60 | 0 |
| x05-doublings | 143 | 0 | yes | automatic | 0 | 1 | 0 | – | 1 |
| x05-doublings | 143 | 0 | yes | declared | 0 | 0 | 0 | – | 0 |
| p09-phrygian-dominant-one-wrong | 53 | 1 | likely | automatic | 0 | 1 | 1 | 1 | 0 |
| p09-phrygian-dominant-one-wrong | 53 | 1 | likely | declared | 1 | 1 | 1 | 1 | 0 |

## The sentences it produces

- **p02-phrygian-one-wrong** · n72, quarter 37 · 8.5 points · real error: C#5 is outside the declared E phrygian, does not belong to the Am around it, is C5 in 5 other occurrences of this passage and rubs a semitone against a held note. Worth checking by ear: it sits two octaves and a major third above a sounding note, where an overtone can be mistaken for a note.
- **p02-phrygian-one-wrong** · n69, quarter 36 · 4.7 points · correct note: C4 does not belong to the A around it and differs by a semitone from 1 transposed statement.
- **p03-phrygian-one-varied** · n72, quarter 37 · 8.5 points · correct note: C#5 is outside the declared E phrygian, does not belong to the Am around it, is C5 in 5 other occurrences of this passage and rubs a semitone against a held note. Worth checking by ear: it sits two octaves and a major third above a sounding note, where an overtone can be mistaken for a note.
- **p03-phrygian-one-varied** · n69, quarter 36 · 4.7 points · correct note: C4 does not belong to the A around it and differs by a semitone from 1 transposed statement.
- **p04-phrygian-every-c-wrong** · n21, quarter 10 · 7.3 points · real error: C#5 is outside the declared E phrygian, does not belong to the F around it, is D5 in 1 other occurrence of this passage and rubs a semitone against a held note.
- **p04-phrygian-every-c-wrong** · n82, quarter 43 · 3.7 points · real error: C#5 is outside the declared E phrygian, does not belong to the F around it and rubs a semitone against a held note.
- **p05-phrygian-raised-sixth-lead** · n21, quarter 10 · 7.3 points · correct note: C#5 is outside the declared E phrygian, does not belong to the F around it, is D5 in 1 other occurrence of this passage and rubs a semitone against a held note.
- **p05-phrygian-raised-sixth-lead** · n82, quarter 43 · 3.7 points · correct note: C#5 is outside the declared E phrygian, does not belong to the F around it and rubs a semitone against a held note.
- **p06-phrygian-passing** · n37, quarter 17.5 · 4.0 points · correct note: C#5 is outside the declared E phrygian, does not belong to the Dm around it and rubs a semitone against a held note. For keeping it: it is short and moves by step on both sides, like a passing or neighbour note.
- **p07-phrygian-a-major** · n104, quarter 53 · 3.7 points · correct note: C#5 is outside the declared E phrygian and is C5 in 5 other occurrences of this passage. Worth checking by ear: it sits two octaves and a major third above a sounding note, where an overtone can be mistaken for a note.
- **p08-overtone-ghost** · n12, quarter 4 · 4.8 points · real error: C#6 is outside the declared E phrygian, does not belong to the Am around it and rubs a semitone against a held note. Worth checking by ear: it sits two octaves and a major third above a sounding note, where an overtone can be mistaken for a note.
- **j01-modal-jazz-side-slip** · n84, quarter 18.5 · 3.2 points · correct note: Eb3 is outside the declared D dorian, fits neither Abm7b5 nor Dmaj7, the two likeliest chords and rubs a semitone against a held note.
- **j02-blues** · n24, quarter 9 · 4.5 points · correct note: Ab4 is outside the declared C blues, does not belong to the F7 around it and rubs a semitone against a held note.
- **o01-whole-tone-one-wrong** · n33, quarter 18 · 7.5 points · real error: C#5 is outside the declared C whole-tone, does not belong to the Caug around it, differs by a semitone from 2 transposed statements and rubs a semitone against a held note.
- **o02-free-atonal** · n76, quarter 12.5 · 3.9 points · correct note: A4 is outside the key read from the surrounding notes, does not belong to the Bb around it and rubs a semitone against a held note. Worth checking by ear: it sits two octaves and a major third above a sounding note, where an overtone can be mistaken for a note. The surroundings follow no clear key or chords, so this rests on little.
- **o02-free-atonal** · n24, quarter 4 · 3.7 points · correct note: F3 is outside the key read from the surrounding notes, fits neither C nor Am, the two likeliest chords and rubs a semitone against a held note. The surroundings follow no clear key or chords, so this rests on little.
- **r01-ostinato-one-wrong** · n41, quarter 18 · 4.0 points · real error: B4 is C5 in 6 other occurrences of this passage. The surroundings follow no clear key or chords, so this rests on little.
- **r02-diatonic-sequence** · n22, quarter 10 · 3.1 points · correct note: F4 does not belong to the Em around it and rubs a semitone against a held note.
- **r03-ornamented-repeat** · n49, quarter 27.75 · 4.7 points · correct note: Bb4 is outside the declared C major, does not belong to the G around it and rubs a semitone against a held note.
- **r03-ornamented-repeat** · n29, quarter 17 · 3.5 points · correct note: Eb5 is outside the declared C major, does not belong to the C around it and rubs a semitone against a held note. For keeping it: it is short and moves by step on both sides, like a passing or neighbour note.
- **p09-phrygian-dominant-one-wrong** · n19, quarter 9 · 4.9 points · real error: G4 is outside the declared E phrygian-dominant, does not belong to the E around it and rubs a semitone against a held note.
