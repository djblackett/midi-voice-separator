# Manual voice assignment — UX brainstorm

Unranked-then-ranked idea dump for the hand-correction loop: selection, painting, smart
continuation, and structure highlighting. Written against the code as of 2026-08-08, so each
idea names where it would plug in. This is a brainstorm, not a plan — several of these
contradict each other on purpose.

---

## The reframe

Every manual assignment tool in the app today is **imperative and note-scoped**: point at notes,
say which voice. Pencil, brush, lasso, wand, marquee, `1`–`9`, pitch ranges — all of them are
"here are some notes, here is their colour."

The three moves that make this dramatically better are all shifts of _what the user's gesture
means_:

1. **From notes to musical objects.** The unit of work should be the chord, the arpeggio figure,
   the phrase, the repeated bar, the parallel-thirds ribbon — not the note. A chiptune file has
   maybe 3,000 notes and maybe 80 musical objects.
2. **From commands to constraints.** A correction should be able to be a _rule_ the re-run
   respects ("channel 3 below C3 is Bass"), not just a fact about one note. Pitch-range markers
   are already a hardcoded special case of this; generalise it.
3. **From doing to confirming.** The system should propose and the human should accept. Ghost
   previews, disagreement maps, and propagation offers turn 200 clicks into 20 keystrokes.

Everything below is an instance of one of those three.

---

## Part 1 — Make musical structure a first-class selectable object

This is the direct answer to the chord / arpeggiated-chord question, and then some.

### 1.1 The three alignment families (the specific ask)

`selectChord` currently requires **both** boundaries within `ppq/8`. That is the strictest of
three genuinely different musical objects, and the other two are the ones that actually carry
diagnostic information:

| Family              | Definition                        | What it usually means                                                                                                                                            | Currently        |
| ------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **Block chord**     | same onset **and** same offset    | a real simultaneity; almost always wants to be split across voices, one note each                                                                                | ✅ `selectChord` |
| **Onset cluster**   | same onset, **different** offsets | a stab over a held pedal, or a chord voiced with mixed lengths. The long note is usually a _different_ voice from the short ones                                 | ❌               |
| **Release cluster** | different onsets, **same** offset | **the arpeggio tell.** Notes rolled in one at a time that all release on the bar line are one harmonic gesture — very often one voice's figuration, not N voices | ❌               |

Concretely: expose `selectOnsetCluster` and `selectReleaseCluster` alongside `selectChord` in
`smartSelect.ts`, wire all three to the context menu and to a modifier on double-click
(double-click = block chord, `Alt`+double-click = onset cluster, `Shift`+double-click = release
cluster). Cheap — it's the same filter with one predicate dropped.

The release cluster is the interesting one because the correct action is _the opposite_ of the
block chord's. A block chord says "split these into different voices." A release cluster
frequently says "these are all one voice, stop splitting them."

### 1.2 Arpeggio-figure detection (do this properly, it's the chiptune case)

The genre-native construct: a single channel alternating between 2–4 pitches at 1/16 or faster to
fake a chord. A separator that doesn't know about this shreds it into three voices with insane
leap counts, and `voiceDiagnostics.countLargeLeaps` will flag it as suspicious _for the wrong
reason_ — it isn't a bad assignment, it's a misread of a valid idiom.

Detection is easy and very reliable:

- take a run of notes that are monophonic (no overlap), short, and near-uniform IOI;
- autocorrelate the pitch sequence — look for period `k ∈ {2,3,4}` where `pitch[i] == pitch[i+k]`
  holds for most `i`;
- require the pitch set to be a plausible chord (≤ 4 distinct pitches inside an octave-ish span).

Then offer, as one action: **"Treat as arpeggio figure → one voice."** And render it specially:
a translucent slab spanning the run, labelled with the implied chord, with the individual notes
drawn small inside it. It reads as one object because it _is_ one object.

The inverse action matters too — **"Explode arpeggio into held chord"** — for people who want the
sustained harmonic reduction rather than the figuration.

> **Sequencing note.** This is not just a nice selection gesture — it is a **prerequisite** for
> voice threads (§4.1) and the disagreement map (§4.3), both of which misreport arpeggios badly
> without it. See "The one hard ordering constraint" at the end of this document.

### 1.3 Parallel-motion ribbons

Two lines a fixed interval apart moving in lockstep (pulse 1 + pulse 2 doubled in 3rds/6ths) is
the second great chiptune idiom. Detect pairs of notes with identical onset+duration and a stable
interval sustained over ≥ 4 consecutive events, and offer **"Split parallel doubling"**: upper
line to voice X, lower to voice Y, for the whole ribbon at once. One click can resolve an entire
section that the greedy heuristic zigzags through.

### 1.4 Loop/repeat propagation — the biggest labour multiplier in the genre

Chiptune is loop-based. If bars 5–8 are a literal repeat of 1–4, then **every correction you make
in bars 1–4 has 1–7 more homes.**

- Hash each bar (or each 2-bar window) on `(pitch, startTick mod bar, duration, channel)` tuples.
- Cluster identical/near-identical hashes into repeat groups; render them as an arrangement strip
  above the ruler (`A A B A' C ...`).
- After any correction, if the touched notes fall inside a repeat group, offer a non-modal
  toast: **"This figure repeats 7× — apply the same assignment to all? (14 conflicts skipped)"**
  with a preview highlight of every target site.

This is the single highest-leverage item in this document for real files. It converts the work
from "correct 3,000 notes" to "correct 400 notes and confirm 7 propagations."

Near-repeats (same rhythm, transposed pitch) deserve the same treatment one tier down, matched by
interval sequence rather than absolute pitch.

### 1.5 Select Similar / Grow — Photoshop's `Select > Similar` for notes

Select one note, then broaden along any attribute: same channel, same velocity, same duration,
same pitch class, same metric position, same voice, same assignment reason, same confidence band.
Repeated presses of `Grow` walk outward through a fixed ladder. Trivially cheap — every predicate
already exists on `MidiNote` — and it composes with everything downstream.

### 1.6 Metric-position selection

"Every note on beat 1." "Every off-beat 16th." "Everything inside bars 17–24." Chiptune basses and
drums live at fixed grid positions, so grid-relative selection often isolates a whole part
instantly. The tempo map and grid machinery already exist in `tempoMap.ts` and `noteRepairGrid.ts`.

### 1.7 The semantic expand/contract ladder

Steal JetBrains' `Ctrl+W` wholesale. One key expands the selection up a hierarchy, another
contracts:

```
note → chord/cluster → beat → phrase → bar → repeat-group → whole voice → all
```

This replaces four separate menu items with two keys and a mental model, and it is the natural
home for every object type in this section. Implementation is a stack of previous selections plus
an ordered list of "expanders" — each of which you'd have written anyway.

### 1.8 A query bar

`Ctrl+K` already opens a command palette. Add a sibling: a **note query bar**.

```
pitch < C3 and channel = 2 and confidence < 0.4
voice = 3 and duration < 1/16
overlaps(voice 2) and not locked
```

Query → highlight with a live count → `Enter` selects → `1`–`9` assigns. Every predicate is
already computed somewhere in `src/domain/midi/`. This is the power-user escape hatch that means
you never have to build a checkbox for the 40th filter someone wants, and it's how people who
already think in regex/SQL/`ast-grep` want to work.

---

## Part 2 — Painting

### 2.1 The line-follow brush (magnetic / snake brush)

The current brush is a **geometric** capsule: everything within `r` pixels. In dense polyphony
that is exactly wrong — a circle of radius 18 over a four-voice texture hits all four voices.

A **melodic** brush instead grabs, at each step, only the notes that continue the line under the
cursor: as you sweep right, it follows continuity (small pitch delta, small gap) rather than
proximity. It's the magnetic lasso from Photoshop, applied along the time axis. `selectPhrase`'s
`areConnected` already encodes the continuity predicate; this is that logic driven incrementally
by the pointer instead of flood-filled from a click.

Practically: hold a modifier to switch Brush into "follow" mode, or make it a fifth tool. This is
probably the most-used tool in the app once it exists.

### 2.2 Scribble-seeded segmentation (GrabCut for MIDI)

The genuinely big one. Borrowed from interactive image segmentation (GrabCut, graph-cut with
scribbles) and After Effects' Roto Brush.

The user scribbles a few notes as "voice 1", a few as "voice 2", and the system solves the
assignment for the whole region with those scribbles as **hard constraints** — then previews the
result for accept/reject.

The architecture for this already exists: locked notes are hard constraints, and "Re-run
separation" is the solver. What's missing is (a) **scoping** the re-run to a time window or a
selection instead of the whole file, and (b) framing it as a gesture rather than a settings panel.

**"Re-solve this region"** — with my scribbles pinned — is a three-part feature built almost
entirely from parts you already shipped, and it changes the interaction from labelling every note
to labelling a handful of examples.

### 2.3 The history brush / revert brush

Paint notes back to what the algorithm said, or back to a named snapshot, or back to side A.
Photoshop's history brush. Right now an over-eager stroke has to be undone wholesale; a revert
brush lets you fix the 3 notes you shouldn't have caught without losing the 40 you should have.
Given `editorSnapshots.ts` and the branch model, the source-of-truth for "revert to what" is
already addressable.

### 2.4 Paint masks (protect what you trust)

A modifier or toolbar toggle that restricts any stroke to a subset:

- only notes below confidence _X_ (the confidence heatmap becomes a live paint mask);
- only notes currently in voice _Y_ (recolour one voice's notes without disturbing neighbours);
- never locked notes (should probably be the default, with an override);
- only flagged / only unflagged.

This is Photoshop's "lock transparent pixels", and it's what makes a big fast brush safe. Right
now a big brush is dangerous, so people use a small one, so the brush is slow.

### 2.5 Live tolerance after the fact

After a wand click, `[`/`]` (or a drag) should **grow and shrink the flood in place**, live, before
commit — rather than requiring you to set "Reach" on a slider, click, undo, adjust, click again.
Same for the phrase gap threshold. Post-hoc parameter scrubbing on a live preview is one of the
highest-satisfaction interactions in any creative tool; the wand already computes a preview, so
this is re-running `selectPhrase` on a parameter change.

### 2.6 Stroke-as-trajectory

Draw a **line** through time — not over notes, but through empty space — describing where you
believe a voice goes. The system then picks the best _path_ of real notes along it (shortest path
/ Viterbi with distance-to-your-curve as an emission cost and the existing continuity score as a
transition cost).

This is how a musician would describe a line to another human: they'd trace it in the air. It
handles voice crossings gracefully, which nothing else here does, because the trajectory can cross
and the path follows it.

### 2.7 Cursor-anchored feedback

Small, cheap, disproportionately good: a badge that follows the cursor during a stroke reading
**`+14 → Voice 3 (2 locked, skipped)`**. Today you find out what a stroke did by looking at the
result. `paintOverlay.ts` already draws the cursor, so this is one more text draw.

### 2.8 Marking menus instead of a context list

Right-click currently opens a list menu. A **marking menu** (Kurtenbach's, as in Maya) shows the
voice swatches radially, but a confident user just flicks the direction without waiting for the
menu to appear — the gesture and the menu are the same input. For an action performed hundreds of
times per session with ≤ 8 targets, this is a measurable speed win and it teaches itself: the
novice reads, the expert flicks, and there's no transition cost between the two.

### 2.9 Spring-loaded voices (quasimodes)

From Raskin's _The Humane Interface_: **hold** `3` and paint to paint into voice 3 for exactly as
long as the key is down, then snap back to the previous active voice. Modes you hold cannot be
forgotten; modes you toggle can. Given item #5 on `UX_IMPROVEMENTS.md` is "nobody knows what mode
they're in", making the most common mode switch a quasimode addresses the disease rather than the
symptom.

### 2.10 The bubble cursor

Notes in a zoomed-out chiptune are a few pixels tall. The **bubble cursor** (Grossman & Balakrishnan)
makes the cursor's effective target always the _nearest_ note — the hit area grows and shrinks
dynamically to fill the empty space around it, so you never miss. It's the single best-studied fix
for small-target acquisition, and `hitTestNoteAtPoint` is already the choke point where it'd live.

### 2.11 Drag-to-lane in voice-lane view

Lane view has one horizontal band per voice, which makes assignment _physically_ obvious: drag the
note into the lane. If that gesture isn't there, it's the most discoverable assignment interaction
in the app and it's sitting unused. Same for dragging a whole selection, with a drop-shadow
preview in the target lane.

---

## Part 3 — Smart continuation and propagation

### 3.1 `Tab`-to-extend along the voice

With a run selected, one key **extends the selection forward** to the next note the separator
thinks continues that line; repeat to keep extending; shift-modifier to extend backward. You watch
it walk down the melody and stop it when it goes wrong. This is `selectPhrase`'s connectivity, but
_stepped_ rather than flooded — which matters, because a flood commits to the whole thing while a
step lets you supervise.

### 3.2 Ghost-text predictive assignment

Copilot's ghost text, applied to voices. After you correct a few notes, the system renders its
prediction for the _upcoming_ notes in a ghosted voice colour. `Tab` accepts the next _n_; `Esc`
dismisses. You're not assigning notes, you're reviewing a stream of guesses at reading speed.

The prediction can just be the existing heuristic conditioned on your recent corrections — it
doesn't need to be smart to be useful, it needs to be _visible and cheap to accept_.

### 3.3 Programming by example ("do that everywhere")

Excel's Flash Fill / Trifacta's predictive transforms. Watch the last _N_ corrections, infer the
feature the user is keying on (channel? register? duration? metric position?), and offer:

> **You've moved 6 notes on channel 3 below C3 into Bass. Apply to the remaining 122 matches?**

with a live preview count and a "show me" that selects them. The inferred pattern should be
_editable_ — expose it as the query from §1.8 so the human can fix an over-general guess instead of
declining it.

### 3.4 Rules instead of edits — the assignment cascade

Generalise pitch ranges into an ordered, editable **rule list**:

```
1. channel 10                    → Percussion      (1,204 notes)
2. pitch < C3 and channel = 2    → Bass              (388 notes)
3. top line in bars 33–64        → Lead              (256 notes)
   ── heuristic fills the rest ──                   (1,912 notes)
   ── manual overrides on top ──                       (47 notes)
```

Properties that make this good: rules survive re-runs (they're inputs, not outputs); each shows a
live match count; conflicts between rules are visible as shadowed rows; manual note overrides sit
_above_ the cascade so hand corrections always win; and the whole thing is a compact, reviewable,
saveable description of the separation. It is Lightroom smart collections / email filters / CSS
cascade, and it turns an hour of clicking into a five-line document.

`rangeRules.ts` is the seed. `voiceReconciliation.ts` and the lock-respecting re-run are the
machinery.

### 3.5 The fill handle

Excel's corner-drag. With a repeating figure selected, drag the selection's right edge to extend
the same assignment pattern across subsequent repeats of it. Fuses §1.4 and §3.1 into one direct
manipulation.

### 3.6 Real-time assignment pass ("the karaoke method")

Play the file and press `1`–`9` in real time to assign whatever is currently sounding. This sounds
like a toy, and for polyphony it is — but for a single line it's how video-annotation and
transcription tools get their throughput, and it's how musicians actually track a voice: by ear,
in time. Add a slow-down control and a punch-in/punch-out region and it's a legitimate first pass
on a monophonic lead. Errors get cleaned up by everything else in this document.

---

## Part 4 — Seeing what's wrong

### 4.1 Voice threads (do this one)

Draw a faint polyline connecting consecutive notes within each voice — a spaghetti/parallel-
coordinates plot laid over the roll.

Why this is the best visualisation for this problem: a correct separation looks like smooth,
mostly-parallel, rarely-crossing curves. A wrong one looks like a thread that zigzags across an
octave and back. **Human vision is exceptionally good at judging curve smoothness and exceptionally
bad at judging "is this rectangle the right shade of blue among 12 shades of blue."** You'd be
converting the task from a colour-matching problem into a shape problem, which is free accuracy.

Cheap to build (`drawPianoRoll.ts`, one pass per voice over time-sorted notes), toggleable, and it
composes with the heatmap.

> **Blocked on §1.2.** An arpeggio drawn as a thread is a sawtooth — precisely the shape this view
> teaches you to distrust — so threads shipped before arpeggio detection would slander the most
> correct thing in a chiptune file. Arp runs must render as a slab, or have their thread smoothed
> through the figure's contour.

### 4.2 Structure overlays

Render the objects from Part 1 as visible scenery, independent of selection:

- **onset rails** — a vertical tick joining notes that start together;
- **release rails** — the same for shared offsets, drawn differently (this is the arpeggio hint the
  user asked for, as an always-on ambient cue rather than a gesture);
- **arpeggio slabs** — translucent blocks behind detected figures, labelled with the implied chord;
- **crossing markers** — a small `✕` wherever two voices swap register, since that's failure mode #1;
- **ribbon brackets** — for parallel-motion pairs.

Behind a "Structure" toggle group so it doesn't become soup.

### 4.3 The disagreement map — ensemble as a to-do list

The strongest idea in this section, and it's nearly free given what's built.

You already have multiple strategies (Balanced / Channel / Register / Strict) × two search modes,
plus a diff engine that matches voices by note overlap rather than id, plus a cost evaluator. So:

**Run two configurations, diff them, and highlight only the notes where they disagree.**

Typically ~5% of notes. That set is, with high reliability, _exactly_ the set worth a human's
attention — it's query-by-committee from active learning, and it's the same instinct as a second
radiologist reading the same scan. It beats `assignmentConfidence` because confidence is the
algorithm's self-report under one scoring function, whereas disagreement is an _independent_
signal. Both together are better than either.

Present it as a work queue: `47 notes where Greedy and Global disagree`, steppable like flagged
review, each with both proposals offered as one-click choices.

> **Wants §1.2 first.** Arpeggios are where strategies disagree hardest (Register priority shreds a
> three-pitch arp into three voices; Channel priority keeps it as one), so an un-arp-aware queue is
> largely the same idiom recurring, with no single action that resolves it. An "it's an arpeggio →
> one voice" verdict collapses dozens of entries into one keystroke.

### 4.4 Musical-implausibility heat (a second opinion on the note level)

Confidence says "the algorithm wasn't sure." A separate score should say "this is musically weird
regardless of what the algorithm thinks":

- leaps > an octave inside a voice (already counted in `voiceDiagnostics`);
- a voice whose rhythmic density changes abruptly;
- same-voice overlaps (already found in `voiceConflicts.ts`);
- a voice that vanishes for 8 bars and returns;
- a note outside the voice's established register by > 2σ;
- a voice crossing another voice for exactly one note (a **track swap** — see §7).

Surfaced as an alternate heat colouring, and as severity-ranked entries in a problems list.

### 4.5 A Problems panel

Generalise flagged-note review into an IDE-style problems list: every issue type (low confidence,
overlap, crossing, disagreement, implausible leap, orphan voice, unlocked change vs. baseline),
grouped by _cluster_ rather than listed by note, sorted by severity, each with a jump-to and a
one-click fix where one exists. `reviewQueue.ts` and the smart-fix suggestions are two thirds of
this already; what's missing is the unified list and the clustering.

Clustering matters enormously: "47 flagged notes" is demoralising, "6 problem spots" is a morning.

### 4.6 A completion model

Nothing currently tells you when you're **done**. Add a headline the whole session drives toward:

> **83% resolved** — 2,140 confident · 260 locked by you · 47 flagged in 6 clusters · 12 overlaps

Plus a per-region completion strip on the minimap so you can see which parts of the file you
haven't been to. People finish tasks that have visible ends.

### 4.7 Harmonic context lane

A strip under the roll showing the detected chord per beat. Its use here is specific: **the note in
a stack that doesn't belong to the current chord is usually the melody**, and therefore usually the
lead voice. It's a cheap, legible feature that directly informs the decision the user is making.

### 4.8 Audit-by-ear mode

Solo/mute already exist; the missing piece is a _workflow_. Auto-play each voice alone in turn,
optionally at 1.5×, with a hotkey that drops a marker at the playhead whenever something sounds
wrong. It's a film-spotting session for your separation: listen once, collect timestamps, then work
the marker list. Errors that are invisible on screen are often obvious in one bar of listening —
one wrong note in a bass line _sticks out_ audibly in a way it never does visually.

Markers should be first-class and persisted anyway; they're useful for a dozen other things.

### 4.9 The squint test

A "texture view": zoom fully out, draw notes as pure voice-coloured pixels, no gridlines, no
labels. Correct separation looks like clean bands; a broken one looks like static. Ten seconds of
looking tells you where to work. Effectively free — it's the existing renderer with everything
turned off.

---

## Part 5 — Explanation and trust

### 5.1 "Why is this note in voice 3?"

`assignmentProvenance.ts` exists but the reasoning isn't surfaced where the decision is questioned.
On hover or in the inspector:

> **Voice 3** — nearest continuation (Δpitch 2, gap 0 ticks, score 0.42).
> Runner-up: **Voice 1** (Δpitch 7, gap 120 ticks, score 0.39).
> _It would have gone to Voice 1 if the pitch weight were 15% lower._

That last line — the **counterfactual** — is what turns a black box into a tool. It tells the user
whether to fix this note or to fix the _settings_, which is the difference between 200 clicks and
one dropdown change. Local explanation in the LIME/SHAP sense, but computed exactly rather than
approximated, because you own the scoring function.

### 5.2 Show the runners-up as one-click alternates

If the scorer already ranks candidate voices, the top 2–3 should be offered directly on the note:
three swatches, sorted, with scores. Most corrections are "it should have been the second choice",
and that shouldn't require knowing which voice number that is.

### 5.3 Correction review as a diff

You have a full diff engine. Before export (or before "commit"), show the user's session as a
reviewable change list — "you moved 260 notes; here they are, grouped by what you did" — with the
ability to revert individual groups. Reviewing your own work catches the stroke that caught 40 notes
when you meant 4, which is currently invisible until export.

---

## Part 6 — Modes, grammar, ergonomics

### 6.1 A composable command grammar

31 flat bindings don't scale; a **verb–object grammar** does. Vim's operator-pending model:

```
a3      assign voice 3      to the current selection
a3 ic   assign voice 3      to the inner chord
sp      select                 phrase
s]      select                 to end of bar
l       lock                   selection
.       repeat last operation
```

`verb ∈ {assign, select, lock, play, revert}` × `object ∈ {note, chord, cluster, phrase, bar,
repeat-group, line, voice}` gives you 40 operations from 13 keys, all composable, all learnable
because the pieces compose predictably. The objects are exactly Part 1's structures; the verbs
mostly exist. And `.` (repeat last operation) alone is worth the exercise.

This is a big swing and it might be too much for this app's audience — but the app is _already_
deeply keyboard-driven with a command registry, and this is the shape that registry wants to grow
into.

### 6.2 The magic lens / toolglass

Bier et al., 1993 — a movable, semi-transparent lens you drag over the content that renders what's
underneath differently: confidence, channel, provenance, the other A/B side. **Local mode instead of
global mode.**

The app currently has eight competing global view modes fighting over one canvas and a documented
"which mode am I in" problem. A lens sidesteps the whole conflict: you don't switch the app to
heatmap mode, you drag the heat lens over the bar you're looking at, in context, with everything
else unchanged. Weird, thirty years old, and an unusually good fit here.

### 6.3 Per-voice identity beyond colour

Twelve colours before repeating is already past what anyone can hold. Give each voice a **timbre**
(you already cycle waveforms), an **icon/glyph**, a **hatch pattern** for colourblind safety, and a
name people actually use ("Lead", "Bass", "Arp") — then let notes be identified by _any_ of those
channels. "The flute" is trackable; "voice 7" is not.

### 6.4 Non-linear undo / history panel

Photoshop's history palette. Snapshots exist; the missing rung is a scrollable list of the last 50
actions with the ability to jump back or to revert one action out of the middle. Especially valuable
paired with §5.3.

### 6.5 The persistent mode chip

Already item #5 in `UX_IMPROVEMENTS.md` and it belongs here too: one always-visible chip reading
**"Brush · Voice 3 · click = repaint"**, plus `Esc` reliably stepping back toward neutral. Every
idea in this document adds a mode; the chip is the tax you pay for that, and it should be paid
before, not after.

---

## Part 7 — Alternate representations

### 7.1 A tracker view (this one is thematically perfect)

FamiTracker / Impulse Tracker / Deflemask lay out music as **one column per channel, one row per
tick**, read top to bottom. That is _the native notation of chiptune_ — the people using this app
very likely already read it.

Voice assignment in a tracker grid is astonishingly legible: a voice is a column, and a wrong note
is a value in the wrong column, which the eye catches the way it catches a typo in a list of
numbers. It also makes assignment a _text-editing_ operation — cut a cell, paste it in the next
column, select a rectangular block — with all the speed that implies.

Even a read-only tracker panel next to the roll would be a strong verification surface.

### 7.2 A score view

Voice separation _is_ the notation problem — "voices" in the engraving sense are exactly what's
being recovered. A crude engraved preview per voice answers "is this a musically coherent line?"
faster than anything visual on a piano roll, because centuries of notation design went into making
incoherent lines look wrong.

### 7.3 Feature-space view

Plot notes not in time×pitch but in a 2-D projection of (pitch, duration, velocity, channel, IOI,
metric position) — UMAP/PCA, or just two hand-picked axes. Instruments cluster. Lasso a cluster
here and you've selected a _part_, even though its notes are scattered across the whole timeline.

Direct analogue: iZotope RX's spectral editor, where you select in a space that isn't the timeline
because that's where the thing you want is actually contiguous. The same lasso tool works
unmodified; only the projection changes.

### 7.4 Piano-roll "onion skin" against the other side

While editing side B, render side A's assignment as a faint underlay so divergence is visible in
place rather than only in the diff panel.

---

## Part 8 — Where the weird ideas came from

A map of the borrowings, since several are load-bearing above:

| Source                                                  | Borrowed as                                                                                                                                                                                                                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Photoshop magic wand + tolerance                        | live post-hoc flood scrubbing (§2.5)                                                                                                                                                                                                                                    |
| Photoshop magnetic lasso                                | the line-follow brush (§2.1)                                                                                                                                                                                                                                            |
| Photoshop history brush                                 | the revert brush (§2.3)                                                                                                                                                                                                                                                 |
| Photoshop lock-transparent-pixels                       | paint masks (§2.4)                                                                                                                                                                                                                                                      |
| GrabCut / graph-cut segmentation                        | scribble-seeded region re-solve (§2.2)                                                                                                                                                                                                                                  |
| After Effects Roto Brush                                | propagating a scribble through time (§2.2)                                                                                                                                                                                                                              |
| iZotope RX spectral editing                             | selecting in feature space (§7.3)                                                                                                                                                                                                                                       |
| **Radar multi-hypothesis target tracking**              | the whole vocabulary: voices are _tracks_, notes are _measurements_, errors are **track breaks** and **track swaps**, and the predicted-next-note **gate** can literally be drawn on screen (§4.4). Voice separation and MHT are the same problem with different nouns. |
| Active learning / query-by-committee                    | the disagreement map (§4.3)                                                                                                                                                                                                                                             |
| LIME / SHAP local explanation                           | "why this voice", with counterfactual (§5.1)                                                                                                                                                                                                                            |
| Excel Flash Fill                                        | programming-by-example propagation (§3.3)                                                                                                                                                                                                                               |
| Excel fill handle                                       | drag-to-extend an assignment pattern (§3.5)                                                                                                                                                                                                                             |
| GitHub Copilot ghost text                               | predictive assignment preview (§3.2)                                                                                                                                                                                                                                    |
| JetBrains `Ctrl+W`                                      | semantic expand/contract ladder (§1.7)                                                                                                                                                                                                                                  |
| Vim operator-pending                                    | the verb–object command grammar (§6.1)                                                                                                                                                                                                                                  |
| IDE problems panel                                      | clustered issue queue (§4.5)                                                                                                                                                                                                                                            |
| Git diff / staged review                                | reviewing your own corrections (§5.3)                                                                                                                                                                                                                                   |
| `ast-grep` / regex                                      | the note query bar (§1.8)                                                                                                                                                                                                                                               |
| Lightroom smart collections, email filters, CSS cascade | the assignment rule cascade (§3.4)                                                                                                                                                                                                                                      |
| Maya marking menus (Kurtenbach)                         | radial voice assignment (§2.8)                                                                                                                                                                                                                                          |
| Raskin, _The Humane Interface_                          | spring-loaded voice quasimodes (§2.9)                                                                                                                                                                                                                                   |
| Grossman & Balakrishnan, bubble cursor                  | never missing a 3-pixel note (§2.10)                                                                                                                                                                                                                                    |
| Bier et al., toolglass & magic lenses (1993)            | local rendering mode instead of global (§6.2)                                                                                                                                                                                                                           |
| Parallel-coordinates / spaghetti plots / subway maps    | voice threads (§4.1)                                                                                                                                                                                                                                                    |
| FamiTracker / Impulse Tracker                           | the tracker view (§7.1)                                                                                                                                                                                                                                                 |
| Music engraving / species counterpoint                  | score view (§7.2), voice-leading lint (below)                                                                                                                                                                                                                           |
| Video-annotation hotkey tagging                         | the real-time assignment pass (§3.6)                                                                                                                                                                                                                                    |
| Film spotting sessions                                  | audit-by-ear with markers (§4.8)                                                                                                                                                                                                                                        |
| Chordify / Hooktheory                                   | the harmonic context lane (§4.7)                                                                                                                                                                                                                                        |

**One more from counterpoint:** a **voice-leading lint**. Species counterpoint encodes centuries of
rules about what a well-formed voice does — no crossing, prefer stepwise motion, stay in range,
resolve leaps by step, avoid parallel unisons between independent voices. Run them as toggleable
lint rules over the separation and you get a musically-grounded second opinion that owes nothing to
the assignment heuristic. Some of them will be wrong for chiptune (parallel octaves are idiomatic);
toggles handle that.

---

## If only a few get built

Ranked by (value to the working loop) ÷ (cost), given what's already in the codebase — but read the
ordering constraint under the list first, because it overrides the raw ranking in one place.

1. **Onset / release cluster selection** (§1.1) — the original ask, and the release cluster is
   genuinely the arpeggio tell. One predicate dropped from `selectChord`, pure functions, one
   context-menu entry each. A near-freebie.
2. **Arpeggio figure detection** (§1.2) — autocorrelation detection, slabs, and the two actions.
   A real feature, comparable in size to the disagreement map, and ranked this high because two
   later items depend on it (see below) rather than because it is cheap.
3. **Voice threads** (§4.1) — turns colour-matching into shape-judging. A drawing pass. Cheapest
   large win in the document.
4. **Disagreement map** (§4.3) — a near-perfect work queue assembled from the strategy runner and
   the diff engine you already own.
5. **Repeat-group propagation** (§1.4) — the biggest labour multiplier for loop-based music. "Apply
   to all 7 repeats."
6. **"Why this voice?" with a counterfactual** (§5.1) — the difference between fixing 200 notes and
   changing one setting. `assignmentProvenance.ts` is already there.
7. **Scoped scribble re-solve** (§2.2) — re-run separation, but seeded and scoped. Recombines three
   shipped features into a new interaction.
8. **The line-follow brush** (§2.1) — becomes the default tool.
9. **Paint masks + cursor badge** (§2.4, §2.7) — makes a big fast brush safe, which is what makes it
   fast.
10. **The assignment rule cascade** (§3.4) — the deepest change here, and the one that makes
    corrections survive re-runs as _intent_ rather than as facts.
11. **Semantic expand/contract** (§1.7) — the interaction spine everything in Part 1 hangs off.

### The one hard ordering constraint

**Arpeggio figure detection (§1.2) must land before voice threads (§4.1) and before the
disagreement map (§4.3).** Not a preference — shipping either of those first makes them lie:

- **Threads misfire on arpeggios.** An arp rendered as a polyline is a sawtooth: a hard zigzag
  across a third or a fifth, repeated. That is exactly the shape the thread view exists to make you
  distrust. The most legible signal in the redesign would be screaming "broken" at the most correct
  thing in the file. Arp runs need to render as a slab rather than a thread (or have the thread
  smoothed through the figure's contour). The same latent bug is already present in
  `voiceDiagnostics.countLargeLeaps` — threads don't create it, they just make it constant and
  visible.
- **The disagreement queue will be dominated by arpeggios.** They are precisely where strategies
  part company: Register priority shreds a fast three-pitch arp into three voices, Channel priority
  keeps it as one. So the ~5% disagreement set won't be a nice spread of hard cases; a large share
  will be the same idiom recurring, stepped through note by note with no single action that says
  the right thing. Giving that queue an "it's an arpeggio → one voice" verdict collapses dozens of
  entries into one keystroke.

Cheap synergy worth planning for: **arpeggio detection (§1.2) and repeat-group propagation (§1.4)
both want the same primitive** — a canonical hash over a run of notes, invariant to absolute tick
and (for near-repeats) to transposition. Build it once, in one place, for both.

### Wildcards

In rough order of how likely they are to be secretly great: **the tracker view** (§7.1), **the magic
lens** (§6.2), **ghost-text prediction** (§3.2), **feature-space lasso** (§7.3).
