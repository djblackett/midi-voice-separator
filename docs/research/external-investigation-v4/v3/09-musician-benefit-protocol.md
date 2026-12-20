# V3 · Protocol for measuring practical musician benefit

Two kinds of study, never mixed in reporting:

- **S · Simulated interaction cost** (executed in P2 for E5-like strategies): a scripted user with a gesture
  model. Cheap, repeatable, and blind to perception, fatigue and trust.
- **H · Human usability study** (not executed): real musicians, real tasks, timed.

## H1 · Lightweight within-subject study for an independent developer

**Participants.** 5–8 musicians who already edit MIDI (arrangers, transcribers, producers). Enough to find
large effects and usability failures; not enough for population claims. Record years of MIDI editing and
DAW.

**Material.** 6 excerpts of 16–32 bars, each with a known target (the notated parts or a musician-agreed
reference reconstruction), in three pairs of matched difficulty:
(a) chorale or string-quartet texture, (b) piano with accompaniment figures, (c) audio-transcribed MIDI
(Melodyne if available; label the source). Include one excerpt with a recurring motif and one with an
arpeggiated accompaniment. Use only development material or new material; never the repository's reserved
families.

**Task.** "Extract the melody, the bass and the accompaniment into three tracks, as you would before
arranging." Agree the target interpretation for each excerpt before the session; where several readings are
acceptable, list them.

**Conditions** (the six in the brief), each participant doing each condition once on counterbalanced
excerpts (Latin square on condition × excerpt pair):

| # | Condition | Notes |
| --- | --- | --- |
| C1 | conventional manual MIDI editing in the participant's own DAW | baseline; record DAW |
| C2 | progressive manual extraction in E1 | |
| C3 | E1 + query-by-example (E2/E3) | |
| C4 | E1 + part-profile suggestions (E4) | |
| C5 | automatic separation (Global) + manual correction | |
| C6 | hybrid: seed, search, complete, correct (E2–E5) | |

Train each tool for 5 minutes on a separate excerpt. Time limit per excerpt: 15 minutes.

**Measures** (logged by the application where possible).

| Measure | How |
| --- | --- |
| Completion time | from first action to "done" (or limit) |
| Selection gestures | count of selection, brush and lasso actions |
| Suggestions accepted / rejected / edited | per suggestion, with time spent on each |
| Review time | time with a suggestion focused or auditioned |
| Incorrect notes needing correction | notes changed after first assignment |
| Final accuracy | note-assignment accuracy against the agreed reading(s), best-matching reading |
| Timing preservation | onset and release of every note unchanged (should be exactly 100%: assignment is metadata) |
| Subjective effort | NASA-TLX raw, after each condition |
| Confidence | "How confident are you that every note is in the right track?" 1–7 |
| Notes | think-aloud on one excerpt; post-session interview: what would you never trust the tool with? |

**Analysis.** Per-participant paired differences against C1 and C5 (time, accuracy at fixed time limit,
TLX). Report medians and every participant's values; with n ≤ 8, no significance claims beyond large
consistent effects. Report failures and abandoned suggestions in full.

**Decision rule (provisional, freeze before the session).** E2 ships to preview if C3 reduces median
completion time by ≥ 20% against C2 with no loss of final accuracy, and if participants reject fewer than
one suggestion per two accepted. E5 ships if C6 beats C5 on time with accuracy within 1 point.

## S2 · Simulated interaction cost to run before H1

Extend P2 so that simulation can rank designs before people are recruited.

- Gesture costs from the literature or a pilot (e.g. click 1 unit, lasso 3, brush stroke 2, review of one
  suggestion 1.5) and sensitivity analysis across ±50%.
- Strategies: C2 (manual runs), C3 (search then accept confident occurrences, correct the rest), C5
  (Global then segment corrections, P2), C6 (seed, search, scoped complete, correct).
- Report total cost and accuracy curves per piece; flag strategies whose ranking flips within the cost
  sensitivity range.
- Inputs: development material only, plus the musician's own Melodyne exports once available.
