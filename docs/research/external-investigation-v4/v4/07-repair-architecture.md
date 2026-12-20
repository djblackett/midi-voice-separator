# V4 · 07 Non-destructive repair architecture

## 1. Principles

1. **The imported notes are observations and are never rewritten.** A repair is a separate record that refers to
   observations by id.
2. **A proposal is not a change.** Only an explicit musician action turns a proposal into an accepted repair, and
   that action is one undo step.
3. **A proposed repair must not silently invalidate or reinterpret an explicit musician decision.** Notes owned by
   an E1 destination track are protected.
4. **MIDI event changes and interpretation changes are different things.** Deleting a note-on is an event change.
   Saying "these two identical notes are one part's note doubled by another part" is an interpretation; it changes
   no event and may change an export.
5. **Repairs are objective-aware.** The project records the output objective (performance, score, accompaniment
   or arrangement), and kinds whose correctness depends on it are offered only under the matching objective.
   Duplicates and retiming are the examples.

## 2. Where it lives in the repository (read-only analysis of `feat/e1-interactive-part-extraction` @ `ad856d3`)

E1 established a pattern that fits repair exactly:

- *"Destination tracks are a layer beside voices, not a reuse of them."*
- *"The layer stores note ids only … no extraction command is able to retime or duplicate a note."*
- *"It shares the editor's document, undo stack, snapshots and sessions."*
- Its invariants include *"Identical unisons stay separate notes"* and *"A newly drawn note is always
  unassigned."*

Repair should be a third layer beside voices (separator hypotheses) and destination tracks (musician
decisions):

```
Document
├── notes            (observations: id, tick, length, pitch, velocity, channel)   unchanged by repair
├── voices           (separator hypothesis; re-run replaces)                       existing
├── ownership        (E1: noteId → trackId, 256 buckets, copy-on-write)            existing
└── repairs          (NEW: proposals and decisions, by note id)
      ├── proposals: Map<ProposalId, Proposal>
      ├── decisions: Map<ProposalId, Decision>        accepted | rejected | modified
      ├── objective: "performance" | "score" | "accompaniment" | "arrangement" | unset
      └── calibration: per-kind thresholds learned from this project's decisions
```

### Proposal record

```ts
type Proposal = {
  id: ProposalId;
  kind: "delete" | "octave" | "merge" | "split" | "insert" | "duration" | "retime";
  layer: "event" | "interpretation";            // interpretation: doubling, ornament, grace note
  targets: NoteId[];                            // observations it reads or changes
  change:                                       // what accepting would do to the effective notes
    | { remove: NoteId[] }
    | { set: { noteId: NoteId; field: "pitch" | "startTick" | "endTick"; from: number; to: number }[] }
    | { join: [NoteId, NoteId] }
    | { cut: { noteId: NoteId; atTick: number } }
    | { add: NoteSpec[] };
  evidence: {
    relatedness?: { occurrences: number; chanceMatches: number };  // from M5c, shown as "≈k chance matches"
    errorScore: number;                          // verifier, per kind, project-calibrated
    reasons: string[];                           // e.g. "energy at D#7 is explained by the D#5 below"
    sources: ("rule" | "pattern" | "confirmedOccurrence" | "audio")[];
    audioChecked: boolean;
  };
  alternatives?: ProposalId[];                  // mutually exclusive options (octave up vs delete)
  conflictsWith?: ProposalId[];                 // touch the same note
  dependsOn?: ProposalId[];                     // e.g. merge after a delete
  provenance: { detector: string; version: number; createdAt: string; audioHash?: string };
  status: "proposed" | "stale" | "protected";
};
```

### Effective notes are derived, never stored

`effectiveNotes(document) = observations − removed + changed + added`. The roll, playback, separation, QBE and
export each read this derived view, or the raw observations, by an explicit switch. In the derived view:

- added notes get new ids and start **unassigned**, as E1 requires;
- a removed note keeps its id in the observations, so undo and "show original" stay exact.

## 3. Interaction with musician-confirmed track assignments

| Situation | Behaviour |
| --- | --- |
| Proposal targets a note owned by a destination track | Status `protected`. Not in the queue. Visible only in "All tracks" view with a lock icon, and only if the user turns on "check my tracks too". Accepting requires choosing to edit the track's note explicitly |
| Merge whose two fragments are owned by different tracks | Not generated. The ownership already says they are different notes |
| Delete of a duplicate where one copy is owned | Not generated. E1 keeps identical unisons |
| Accepted delete of an unassigned note | The note leaves the effective view. It never had an owner |
| Accepted octave fix of an unassigned note, later extracted | The track owns the repaired note. Provenance shows the repair |
| User changes an observation a proposal depends on (draws, edits, deletes) | Proposal becomes `stale` and leaves the queue |
| Re-running the separator | Voices change. Repairs and ownership do not |
| Undo of an extraction after a repair | Independent: both are commands on the one undo stack, in order |

The protection rule follows directly from the brief and from V4's evidence. Pattern repair toward a confirmed
occurrence was the most persuasive source of wrong changes, so the system must never use one musician decision
(a confirmed figure) to override another (a track assignment).

## 4. Review interaction

- **Queue.**
  - A side list of suggestions for the current section, ranked, at most k (default 5), and only above the
    project-calibrated threshold.
  - It shows *"No suggestions here"* when empty; on clean material it should usually be empty.
  - It reuses the stepping pattern of the existing `reviewQueue.ts`: next and previous, wrapping.
- **Inspect.** The roll highlights the target. A small panel shows the change, the two confidences ("same figure
  as bars 5 and 13, ≈0 chance matches" / "likely an overtone of D#5") and the reasons.
- **Audition.** Play the region as observed, as repaired, and, if the audio is attached, the original audio,
  with A/B toggling.
- **Decide.**
  - Accept, reject, or modify. Modify means accepting with an edit, such as a different octave or a different
    cut point.
  - Each decision is one undo step.
  - A rejection is remembered so the proposal is not offered again, and it lowers that detector's calibration
    for the project.
- **Batch.**
  - "Accept all ghost deletions in the selection" shows a count and a list first, and is one undo step.
  - Not offered for kinds whose held-out precision was below target (inserts, splits, durations, retimes).
- **Undo.** On the shared stack, like E1's `assignNotes`.
- **Export.**
  - Choose observed or effective notes.
  - Parts export (E1) uses effective notes and current ownership.
  - Repair records are kept in the session, not in the MIDI file. MIDI has no standard place for them, and E1
    already drops markers and text.

## 5. Sessions

A session with repair records is written as a new format version, so older builds refuse it with an explanation
rather than losing decisions. This follows E1's format-3 precedent. Proposals can be recomputed; decisions cannot,
so a session must store at least the decisions and the observation ids they refer to. Storing proposals as well
keeps the queue stable across detector upgrades. The record carries `detector` and `version`.

## 6. Audio, privacy and compute

- **The app imports MIDI only today.** No audio decoding exists in `voice-engine`; its dependencies are serde,
  serde_json and midly. Audio verification therefore requires the user to *attach* the source audio. Without
  audio, only symbolic verification is available, and V4 shows this is enough for very little on real
  transcriptions (§7 of [05](05-results.md)).
- **Local and CPU-only.**
  - Decode locally and analyse only the regions around suspicious hypotheses.
  - V4 measured about 1.1 s per 40 s excerpt for features including audio, at roughly 900 hypotheses, in
    unoptimised Python.
  - No audio leaves the machine. Store only a content hash and the file path in the session, never the audio.
- **Absent or mismatched audio.**
  - If the audio's length or a few onset checks do not match the MIDI, stop offering audio-dependent kinds and say
    so. Do not degrade silently.
  - Tempo maps matter: V4 assumed an exact 120 qpm map. A real Melodyne export carries Melodyne's tempo, and
    alignment must be checked.

## 7. What is deliberately absent

- No automatic modification of imported MIDI, by default or by preference.
- No inserts or retimes in the review queue.
- No percentages shown to the user. V4's calibration did not transfer to new material, so show reasons and ranks.
