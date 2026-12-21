# Part V. Visual organisation: separate channels for ownership, selection and listening, and room for the roll

The visual design should do three jobs, in this order. First, keep **ownership** permanently readable. Today, selecting a note paints it white with an orange halo, which hides its owner at the moment the musician is about to commit it [code `drawExtraction.ts:116-133`]. Second, give each other kind of state its own non-hue channel, so that "selected", "would be dropped by this filter", "silent right now", "locked", "proposed" and "hidden but counted" never compete for the same visual variable. Third, give the piano roll the screen. On a 1366×768 laptop, today's fixed stack of header, toolbar, arrangement lanes and two control bars leaves the roll an estimated 300 px high. That is about 6 px per semitone over four octaves, too small for pitch names, which the code draws only on notes at least 11 px high [code `drawExtraction.ts:73, 108`]. A reorganised layout gives the roll roughly twice that height on the same screen. The piano roll stays the primary notation. Voice lanes become a toggle over the same notes. The arrangement shrinks into an overview strip that carries per-owner density, unassigned density, search hits, ambiguity and review progress. Audio comparison needs a spectrogram, not only the planned waveform, because the question is which pitch, not where. The evidence behind these choices is mostly framework and convergent prior art, not controlled studies of music editors. Overview+detail is preferred by users but not reliably faster, CVD-safe colour is a perceptual given, and mode-error and dynamic-query results transfer by inference. Each recommendation carries its strength. Seven annotated wireframes (`diagrams/a`–`g`) show the proposals. They use monochrome greys plus two accent hues that stand for owners. The hues are placeholders, not a chosen palette.

---

## How to read this part

- **Labels.** As in the shared brief. Literature: [E] empirical, [F] framework, [S] speculative or ours. Software: [DOC] official documentation, [PR] practitioner report, [INF] inferred. Dave's repo: [code] path:line (read only, `feat/selection-audition` @ `48f1736`), [doc] repo document. Recommendation strength: **Strong evidence**, **Moderate**, **Needs user testing**, **Our judgement**. Items marked (K) in the literature notes were cited from prior knowledge and not re-verified; that status is carried forward. No application, Dave's included, was run for this part. Every pixel figure about today's app is an estimate from fixed constants in the code.
- **Relation to other parts.** The state model and vocabulary come from `04-interaction-vocabulary-and-state-model.md`. Keys follow the proposed defaults in `05-expert-interaction.md` §15. Where this part refines 04's "how it is drawn" column, it says so and why (section 3).
- **What the wireframes are.** Static, schematic, hand-drawn SVG. They specify information placement and state encoding, not styling. They deliberately avoid dashboard tropes: no cards of KPIs, no charts for their own sake, no decoration. Every element is either a note, a control the musician uses in the edit–audition loop, or a count that changes what they do next.

| Wireframe | File | Shows |
|---|---|---|
| A | [diagrams/a-main-workspace.svg](diagrams/a-main-workspace.svg) | Main reconstruction workspace |
| B | [diagrams/b-state-encoding-legend.svg](diagrams/b-state-encoding-legend.svg) | Note-state encoding legend, colour and greyscale |
| C | [diagrams/c-selection-refinement-chain.svg](diagrams/c-selection-refinement-chain.svg) | Refinement chain with a live, musically binned histogram |
| D | [diagrams/d-proposal-review-in-context.svg](diagrams/d-proposal-review-in-context.svg) | Reviewing pattern matches in context |
| E | [diagrams/e-audio-comparison.svg](diagrams/e-audio-comparison.svg) | Spectrogram under the roll, harmonics of the selected note |
| F | [diagrams/f-small-vs-large-display.svg](diagrams/f-small-vs-large-display.svg) | 1366×768 today and proposed, 2560×1440 proposed |
| G | [diagrams/g-session-progress-overview.svg](diagrams/g-session-progress-overview.svg) | Session progress overview |

---

## 1. Piano roll first; voice lanes as a view; notation and arrangement as checks

The candidate representations do different jobs. None of the notes found a controlled study comparing piano-roll and staff-notation readability for editing or error detection (lit notes Q7, Gaps), so the comparison rests on frameworks and on what each view makes visible.

| Representation | Makes visible | Hides or costs | Role in this editor | Basis |
|---|---|---|---|---|
| **Shared piano roll**, owner = hue | Exact time and pitch; overlaps; crossings and unisons between owners; density | Owner identity depends on hue (so it needs a redundant cue); dense at small sizes | **Primary notation**, always in view | Nash's heuristic: modeless input with the primary notation always in view ([Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284)) [F]; visibility was the strongest flow correlate, r = .53 with overall flow, n = 245 ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)) [E, correlational] |
| **Voice lanes** (one lane per owner, same time axis, same note ids) | Each line's continuity, gaps, leaps; monophony violations | Relations between owners: crossings and doublings are split across lanes (CDN hidden dependencies and juxtaposability) ([Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139)) [F] | **Toggle**, not a separate editor. Best for Workflow 8 (same-register voices) and for checking a line | Cococo's voice lanes were part of the steering set that raised controllability for novices ([Louie et al. 2020](https://youralien.github.io/files/cococo_chi2020_copy.pdf)) [E]; the separation editor already has a lane view [doc audit Q4] |
| **Staff notation** | Spelling, metre, voicing as a performer reads it; rests; stems for voices | Performed timing and overlaps (quantisation hides evidence); needs spelling and voice decisions first | **Later, read-only check** for notation-bound output (the MusicXML direction in Dave's music-software research) | No comparative study found; Dorico and MuseScore filters show notation users want voice-aware selection ([DOC](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_selecting/write_mode_filters_r.html)) |
| **Track arrangement** (one horizontal lane per track, notes as small marks) | Which parts are active where; empty regions; overall progress | Pitch; it costs 39 px of height per track in today's layout [code `ArrangementPane.tsx:22-29`] | **Compressed into the overview strip** (per-owner density lanes a few px high) rather than a stack of lanes above the roll | Sequencer sub-devices spread across views produce "flow fission" (Nash & Blackwell 2014, [chapter](https://uwe-repository.worktribe.com/OutputFile/817284)) [F] |
| **Spectrogram** (audio) | Which pitches the recording contains, with their partials | Nothing about ownership | **Optional pane under the roll** on the shared time axis (section 6) | Sonic Visualiser layers aligned views ([arXiv 2111.03895](https://arxiv.org/pdf/2111.03895)) [DOC, secondary]; Dave's acoustic research |

**Recommendation.** Keep one shared roll as the primary notation. Make voice lanes a one-key view toggle over the same note store (05 places it in the `Shift+V` view menu). Fold the arrangement into the overview strip. Defer notation to the MusicXML product direction. (Moderate: Nash's visibility and single-context findings and the CDN argument; Our judgement on the specific layout.) This also follows the agreed synthesis: ownership is a label on stable note ids, voice lanes are views, and tracks are generated at export.

**What the lane view must add to stay honest.** Splitting by owner hides the relations the shared roll shows. In the lane view, draw a thin line from each note to the next note of the same owner. Where two owners cross, or share a unison, draw a short connector between the lanes at that moment, so a crossing reads as a crossing rather than as two unrelated lines. Notes claimed by two owners (a unison doubling) appear in both lanes with a small link mark. (Our judgement; 07 proposes the same connecting lines as a redundant ownership cue.)

---

## 2. Layout: overview above, one roll, a compact inspector beside it (wireframe A)

![Wireframe A: main reconstruction workspace](diagrams/a-main-workspace.svg)

| # | Element | What it does | Today | Strength |
|---|---|---|---|---|
| 1 | **Overview strip** (whole piece) | Per-owner density lanes a few pixels high, an unassigned-density lane (darker = more remaining), the viewport box, and the selection's extent marked above it. Search hits, ambiguous regions and review marks use the same strip (wireframes D and G). Click or drag to navigate | An overview strip of the whole piece with a draggable viewport exists [code `ArrangementPane.tsx:83-129`]; it does not mark selection, hits or review | Moderate. Users prefer overview+detail, but speed results are mixed and task-dependent (Cockburn, Karlson & Bederson 2009 review, (K) [doi](https://doi.org/10.1145/1456650.1456652)); Hornbæk et al. found an overview preferred but **not faster** ((K) [doi](https://doi.org/10.1145/586081.586086)). Keep it thin and measure, rather than expecting a speed gain |
| 2 | **Ruler** | Bars; the loop region; the **asserted key band** (a musician assertion, section 7); phrase marks | Ruler with click-to-seek; no loop in this workspace [doc `part-extraction.md:241-242`] | Our judgement |
| 3 | **Owners rail** | One row per owner: digit key, hue swatch, count, mute/solo. Unassigned shows its count **including hidden notes**. Collapses to digit and swatch | Arrangement lanes, 38 px plus a 1 px border each, stacked above the roll [code `ArrangementPane.tsx:22-29`] | Our judgement |
| 4 | **Roll**: owner hue fill, selection as a thick outline | The owner's colour stays visible on selected notes | Selected notes are white with an orange halo [code `drawExtraction.ts:116-133`] | Moderate. Hue is a preattentive feature for category ([Healey & Enns 2012](https://doi.org/10.1109/TVCG.2011.127), (K)) [F]; overwriting it removes the cue exactly when it is needed. Fender Studio Pro also draws selected notes white ([DOC](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)), so this is a common convention, but there only one Part is editable at a time |
| 5 | **Proposal** | Hollow, thin dashed outline in the proposed owner's hue. Not part of the document until accepted | Teal pattern previews with a pale outline [code `drawExtraction.ts:135-146`] | Needs user testing (see section 3 on 04's alternative) |
| 6 | **Voice-lane toggle** | Same ids and time axis, split by owner | Absent in reconstruction | Moderate |
| 7 | **Compact inspector** | Count, frozen or live, owner breakdown (a stacked bar), pitch and bar span, binned duration histogram, the recipe, selection history | Selection count in the selection bar; hover readout in the footer [code `REC:96-99`; `EW:1552-1559`] | Moderate (details on demand, Shneiderman 1996 (K) [F]); contents Need user testing |
| 8 | **Commit and hear controls in the inspector** | Assign keys with no global destination; hold `A` for the selection only, hold `Q` for everything except it | Destination select, X, U, Shift+N; I/O segmented control [code `REC:49-144`] | Strong evidence for frequent audition (Nash & Blackwell); Strong evidence for held over latched modes (Sellen et al. 1992, [Buxton](https://billbuxton.com/ModeErrors.html)) [E]; the specific controls are Our judgement |
| 9 | **One listening bar** | Audition filter (Normal / Only selection / All except), the focus ↔ full-mix blend, loop, audible count, MIDI ↔ recording | Two overlapping controls: "Listen to" and the Audition segmented control [code `extractionView.ts:65-138`; `auditionMode.ts:15-83`] | Moderate (Melodyne's Editing Mix Fader [DOC](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live)) |
| 10 | **Labelled undo** in the header; a status line saying what happened and what undo restores | "Undo: Assign 8 notes to Bass" | Unlabelled Undo/Redo buttons [code `App.tsx:3591-3606`] | Our judgement |

Three layout rules follow from Nash's single-context heuristic ([chapter](https://uwe-repository.worktribe.com/OutputFile/817284)) [F]:
- **No floating windows.** The pattern dock today is a docked side panel (280–560 px, width not persisted [code `EW:1486-1515`]), which is right. Make it share the inspector column rather than adding a third column.
- **The roll is the only pane that may grow.** Everything else has a fixed small height or collapses.
- **Controls the musician uses inside the edit–audition loop sit within a short eye movement of the notes.** That means the inspector beside the roll and the listening bar directly under it. Transport-only controls (sound choice, export) move to a menu.

---

## 3. Colour and state semantics: one channel per kind of state (wireframe B)

![Wireframe B: state encoding legend](diagrams/b-state-encoding-legend.svg)

The core rule: **hue means ownership, and nothing overwrites it.** Every other state gets a channel of its own, chosen so that combinations stay legible. Wireframe B's greyscale column shows the test: remove hue, and every state except owner identity must still be distinguishable. Owner identity then needs its own redundant cue.

| # | State | Channel | Why this channel | Today | Strength |
|---|---|---|---|---|---|
| 1 | Owned | Fill hue. Redundant cues: owner initial inside the note at close zoom, the owners rail, the lane view, hover | Hue is good for a few nominal categories; luminance carries detail (Ware, (K)) [F] | 12-colour track palette; unassigned slate [code `partExtraction.ts:45-58`] | Moderate |
| 2 | Selected | Thick outline over the fill; **solid = frozen ids, dashed = live query** (as 04 specifies) | Outline is independent of fill, so the owner stays visible | White fill and orange halo [code] | Moderate |
| 3 | Previewed (a pending filter would drop it) | **Diagonal hatching** over the fill, always on the side the focused button would drop | Hatching is texture, not luminance, so it cannot be confused with "silent" | Short side dimmed to 30%, whichever button is about to be pressed [code `drawExtraction.ts:124-134`; `EW:255-261`] | Our judgement |
| 4 | Excluded from audition (silent now) | **Dimming** (about 35% opacity) or desaturation. Applies to everything the current listening state silences | "Faded = not sounding" is a natural mapping; it is a temporary state, and dimming is easy to reverse visually | No visual treatment: "No visual treatment of excluded notes on the roll this milestone" [doc `selection-audition-design.md:53-55`] | Moderate (all sibling parts agree inaudible notes must be drawn) |
| 5 | Hidden by the view, still counted | Not drawn; a count badge in the owners rail and gutter; tick marks in the overview strip | Hidden notes must never be pruned or forgotten silently | Selection silently pruned to the visible set [code `EW:226-240`] | Moderate (Sibelius decondensing: filters "can hide material by mistake", [Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/) [PR]) |
| 6 | Locked (confirmed) | Shape: a solid left edge plus a small square pin | A glyph survives every fill and opacity | No lock state | Our judgement |
| 7 | Proposed | **Hollow** (no fill) is the proposal channel; a thin dashed outline whose hue names the proposed owner | See below | Teal fill with a pale outline | Needs user testing |
| 8 | Original before a content edit | Thin dotted outline at the old position, joined to the edited note by a hairline | Shows what changed without a separate view | No content editing in this roll | Our judgement |
| 9 | Ambiguous region | A band above the roll ("2 readings · hear A/B") plus a light stipple behind the notes: region-level, never per-note numbers | Conjunctions such as "uncertain and alto" do not pop out ([Healey & Enns](https://doi.org/10.1109/TVCG.2011.127), (K)), so doubt is a region and a filter, not a per-note texture to search for | Percentages on pattern results [code `PatternPanel.tsx:109, 140-142`] | Moderate (see section 5) |
| 10 | Combinations | Channels are orthogonal: dimming does not dim the selection outline; the pin sits inside it | | | Our judgement |
| 11 | Marked as artefact (document state) | Dimmed, because it is silent, plus a strike line saying why | Keeps hatching for transient previews only | No artefact state | Our judgement |

**Where this refines 04's drawing column.** 04 §4.1 suggests "artefact hatch", that inaudible notes be "desaturated or hatched", that the Refine strip's live preview "dims the part that will be dropped", and that proposals use "a proposal hue, distinct from every owner colour". This part assigns the channels differently, for these reasons:
- **Dimming means one thing: silent now.** The refine preview therefore uses hatching, not dimming. Otherwise "about to be dropped from the selection" and "not sounding" look the same while the musician is listening to a refinement, which is exactly when both are on screen.
- **Hatching is reserved for transient previews.** Artefact notes are silent, so they are dimmed like any silent note, and a strike line marks the reason.
- **Proposals use hollowness, and the outline's hue names the proposed owner.** The question a musician asks of a proposal is "to whom?", and the hue answers it directly. A single proposal hue (today's teal) would need a separate arrow or label to answer it. The cost is that hue is no longer exclusively "current owner". The hollow fill keeps the two distinguishable, and the greyscale check in wireframe B passes. If testing shows confusion, fall back to 04's dedicated proposal hue. It must stay hollow and must not be one of the owner hues. **Needs user testing** either way.

**De-emphasised context needs its own channel too.** Today's "With context" view draws owned notes at 27% alpha as non-selectable ghosts [code `drawExtraction.ts:96-104`]. Under the rule above, 27% alpha would read as "silent". Draw context notes as **half-height bars at full hue** instead. They read as "there, not in focus" and stay distinct from silent notes. (Our judgement; Needs user testing.)

**Colour-vision deficiency.** About 8% of men and roughly 0.4–0.5% of women of Northern European ancestry have congenital red-green deficiency ([Birch 2012](https://doi.org/10.1364/JOSAA.29.000313), (K)) [E]. Ware recommends on the order of 5–10 highly distinguishable nominal colours ((K)) [F]. Today's palette has 12 hues [code `partExtraction.ts:45-57`]: sky `#38bdf8`, amber `#fbbf24`, emerald `#34d399`, rose `#fb7185`, violet `#a78bfa`, orange `#fb923c`, lime `#a3e635`, pink `#f472b6`, cyan `#22d3ee`, fuchsia `#e879f9`, yellow `#facc15`, indigo `#818cf8`. Several groups are near neighbours even with normal vision: amber/orange/yellow, sky/cyan, pink/fuchsia/rose. Emerald and lime against rose and orange are the classic red-green confusion axis. The selection halo `#f97316` sits beside amber and orange. These are [INF] judgements from the hex values; no CVD simulation was run. **Recommendations:**
- Use at most 8 owner hues, chosen and checked under protan, deutan and tritan simulation (Machado, Oliveira & Fernandes 2009, (K) [doi](https://doi.org/10.1109/TVCG.2009.113)).
- Beyond 8 owners, reuse hues with a second cue (owner initial, outline pattern) rather than adding near-duplicates.
- A published CVD-oriented categorical set such as Okabe–Ito is a reasonable starting point (prior knowledge, unverified this session).
- Never rely on hue alone. Give owner identity the redundant cues in row 1. Thin connecting lines between successive notes of a part are a further cue that 07 also proposes.
- **Strength:** Moderate (perceptual frameworks plus epidemiology); the specific palette is Our judgement and must be simulated.

**Dark theme.** The app is dark-themed (background `#0b1120` [code `drawExtraction.ts:8`]). The selection outline must contrast with both the note fill and the background, and no single colour does that against every hue. Use a **two-tone outline**: a 1 px dark inner line and a 2 px near-white outer line. It reads on light and dark fills alike. (Our judgement.)

---

## 4. Refining a selection with a live, musically binned histogram (wireframe C)

![Wireframe C: selection refinement chain](diagrams/c-selection-refinement-chain.svg)

| # | Element | Rule | Strength |
|---|---|---|---|
| 1 | **Time range** | Marquee or ruler drag; plain = replace, Shift = add, Alt = subtract, Shift+Alt = intersect, on every selector (Photoshop [DOC](https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html), SpectraLayers [DOC](https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html)) | Moderate (convergent prior art) |
| 2 | **Duration histogram in musical bins** | Bins from 1/32 to 2+ bars with a tolerance; the threshold is a draggable handle; brushing bars selects (dynamic query); Shift and Alt combine | **Strong evidence** for live, tightly coupled filter controls: dynamic queries were faster than natural-language and paper interfaces on 4 of 5 tasks, N = 18, within-subjects, for example 58.8 s against 189.9 s ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)) [E]; transfer to musical selection is [INF] |
| 3 | **Hatched preview** of the side to be dropped; keys `F` (keep), `Alt+F` (remove), `F` applies | Correct for both directions, unlike today's always-dim-the-short-side preview | Our judgement |
| 4 | **Pitch fence** on the keyboard gutter | Alt-drag subtracts the band, Shift+Alt-drag intersects | Moderate (the practitioner range-trim workflow in Melodyne, [KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8889017) [PR]; Logic and FL key-range selection [DOC]) |
| 5 | **Result with recipe**; hold `A` / hold `Q` to hear; `1`–`9` or `Shift+N` to commit, selection kept | The recipe makes a compound selection checkable before commit ("bars 9–16, keep ≥ 1/8, minus below C3") | Our judgement (the software notes propose a visible "selection recipe") |
| 6 | **Selection history** chips; `Alt+←` / `Alt+→`; `Ctrl+B` to save as a named selection | Every step is restorable; undoing a later commit restores the selection it used | Moderate (Helix jumplist with save-selection [DOC](https://docs.helix-editor.com/keymap.html)) |
| 7 | **Live or frozen**, always shown | Frozen = these ids; live = the recipe re-evaluated as notes change | Moderate ([ParaView Freeze Selection](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html) [DOC]) |
| 8 | **Exact-tick bars against musical bins** | Today: one bar and one slider step per distinct exact tick length [code `LengthSplitStrip.tsx:17-75`; `lengthSplit.ts:8-43`]. On performed durations this would give dozens of slivers [INF, untested]. Keep an "exact lengths" toggle for quantised and chiptune material | Needs user testing on Melodyne output |

Two observations shape this. Dave reports that the current split took him about five seconds. That is his own manual report and does not appear in the repo, where the only "5 seconds" is the autosave check. So the control itself is not the bottleneck; what surrounds it is (Part IV, Workflow 1). And the histogram is the obvious place for a **second facet**. A velocity histogram in the same strip supports the chiptune and VGM practice of deleting low-velocity harmonics before redrawing by ear [research midi-reconstruction-commercial/04-workflow-maps.md]. Velocity on audio-derived MIDI is distrusted by practitioners ([KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8987277) [PR]), so label it as such. (Our judgement.)

---

## 5. Proposals, pattern correspondence and uncertainty, shown in context (wireframe D)

![Wireframe D: proposal review in context](diagrams/d-proposal-review-in-context.svg)

| # | Element | Rule | Strength |
|---|---|---|---|
| 1 | **Abstention banner** | A seed below 5 notes does not search; the banner says why and how to fix it (grow with `E`) | Strong within Dave's V3: "Three notes return mostly chance matches; from five notes calibrated precision is above 97%" [research v3/01] |
| 2 | **Linked hits in the overview** | Arcs from the seed to every hit; solid marks for Confident, hollow for Also possible; the focused hit is heavier | Moderate. Shneiderman's "overview first, zoom and filter, details on demand" ((K) [F]); the arc form is Our judgement |
| 3 | **Hit in the roll** | Dashed hollow proposals in the proposed owner's hue; a one-line label: bar, transformation, what is missing | Needs user testing |
| 4 | **Correspondence** | Matching numbers on seed and hit notes; a dotted slot for a missing seed note; "other note in the interval" called out | Our judgement. Today's correspondence table [code `PatternPanel.tsx:118-170`] has the data; this puts it on the notes |
| 5 | **Seed inset** | The seed drawn beside the hit, so the view does not have to jump; hold `C` to compare seed and hit, hold `A` for the hit alone | Our judgement |
| 6 | **Grouped list, no percentages** | Confident / Also possible, each row naming what was relaxed ("transposed +5", "rhythm varied") | Strong within V3 (R1/R2: "Show what was relaxed… never a percentage"; chance calibration took precision from 46% to 94% at 63% recall) [research v3/01, v3/08] |
| 7 | **Accept all confident** | One labelled undo step; the count is shown first | Strong within V3/V4 ("batch shows a count and a list first, and is one undo step") [research v4/07] |
| 8 | **Rejected and accepted** | Rejections are remembered as constraints, not offered again; accepted hits become a named selection | Moderate (Amershi et al. G12 "remember recent interactions", (K) [F]; V4 spec) |
| 9 | **Review keys** | `Tab` / `Shift+Tab`, `X` accept, `R` reject, `Shift+X` accept all confident, `Shift+Space` hit in context, `Alt+click` to drop one note from a partial match | Moderate (V3 F1 asked for keyboard stepping [research]); keys are 05's defaults |

**Uncertainty display: coarse, regional, calibrated, actionable.** The human–AI literature argues against per-note percentages:
- Explanations raised acceptance regardless of correctness, with no gain over confidence alone (~1,626 participants) ([Bansal et al. 2021](https://aiweb.cs.washington.edu/ai/pubs/bansal-chi21.pdf)) [E].
- Confidence improved trust calibration but not reliably joint accuracy ([Zhang et al. 2020](https://arxiv.org/abs/2001.02114)) [E, abstract-level].
- Modern networks are systematically overconfident until recalibrated ([Guo et al. 2017](https://proceedings.mlr.press/v70/guo17a.html), (K)) [E].
- Discrete, frequency-framed displays outperform bare numbers in several studies ([Kay et al. 2016](https://doi.org/10.1145/2858036.2858558); [Fernandes et al. 2018](https://doi.org/10.1145/3173574.3173718), both (K)) [E].

So show **two or three levels at most**: "confident", "also possible", and a region band saying "2 readings" or "can't tell". Show them only where calibration exists, and always next to an action (hear A/B, pick one, refine the seed). Put ambiguity in the overview strip as region marks. Separately, draw **review coverage**, so that the absence of a mark is not read as "verified" (Parasuraman & Manzey 2010 on omission errors, (K) [doi](https://doi.org/10.1177/0018720810376055) [F]). **Recommendation strength: Moderate** (strong framework convergence and Dave's own V3/V4 findings; no study in a music editor).

---

## 6. Audio under the roll: a spectrogram with the selected note's partials (wireframe E)

![Wireframe E: audio comparison](diagrams/e-audio-comparison.svg)

| # | Element | Rule | Strength |
|---|---|---|---|
| 1 | **Shared time axis** | Roll and spectrogram share zoom, scroll and playhead | Moderate (Sonic Visualiser's aligned layers; Bitwig shows audio behind notes [DOC](https://www.bitwig.com/userguide/latest/working_with_note_events)) |
| 2 | **Log-frequency spectrogram** | Partials appear as horizontal streaks; the pane toggles and has a minimum roll height it may not take away | Strong within Dave's acoustic research ("spectrogram under the piano roll… A/B against the MIDI") [research transcription-refinement 01] |
| 3 | **Selected note's time span** | Dashed box through the spectrogram | Our judgement |
| 4 | **Harmonic comb** | The selected note's partials k = 1…8 marked; filled = unshared with other sounding notes, hollow = shared | Strong within the acoustic research ("the selected note's partials marked shared/unshared"); Melodyne shows the overtone series on hover [DOC](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live) |
| 5 | **Partials in words** | Which partials are present, weak, or shared with which notes. Facts, not a verdict | Our judgement |
| 6 | **Named-pitch hint** (later, gated) | Click a key plus "about here"; propose a note or say "can't tell". Only if Melodyne leaves 5% or more of notes missing on Dave's material | Strong within acoustic V2 (only a named pitch plus approximate time worked: 34% at 10% false accepts) [research] |
| 7 | **MIDI ↔ recording balance**, a one-key switch at the same position, loop, slow-down at pitch, alignment offset | Hearing first, then seeing | Moderate (Tony sonifies estimates alongside the recording [DOC](https://sonicvisualiser.org/tony); Melodyne's mix fader [DOC]) |
| 8 | **Snap to spectral peaks** when dragging a note's pitch or onset; Shift drags freely | | Moderate ([Audacity spectral selection](https://manual.audacityteam.org/man/spectral_selection.html) [DOC]) |

**Challenge to the W4 plan.** W4 plans a waveform pane "in the vertical stack" [doc `DEVELOPMENT-ROADMAP.md:26-29`]. A waveform shows onsets and sections, but it carries no information about which pitches sound [INF]. Since the correction questions are about pitch (Part IV, Workflows 3, 7 and 9), a waveform alone will not support them. Build the spectrogram first, or both together. (Moderate; Dave's own acoustic research reached the same conclusion.)

**Rendering.** Spectrogram tiles should be computed in the background and drawn progressively. An added 500 ms of latency reduced interaction rate and exploration in a visual-analysis study ([Liu & Heer 2014](https://doi.org/10.1109/TVCG.2014.2346452)) [E, abstract-level], so the roll must never wait for the spectrogram. (Moderate.)

---

## 7. Harmonic annotation, pitch-class views and phrase boundaries

**Asserted key band.** A thin band on the ruler shows musician-asserted key regions ("D minor · bars 9–24"), editable in the inspector. Unasserted regions are visibly blank, not filled with a guessed key. This is the visual form of the single most effective input in Dave's symbolic study: "a few musician confirmations (key regions) did more for precision than any algorithmic technique tried" [research symbolic 01]. (Strong within Dave's research; the visual form is Our judgement.)

**Pitch-class lens.** A pitch-class colour mode conflicts with ownership hue, because both want the fill. Two options:
1. **Notch markers.** A small notch on the note's top edge marks "outside the asserted key", leaving the fill alone. It stays on as long as the lens is toggled.
2. **Temporary pitch-class colouring.** Bitwig offers pitch-class colouring arranged on the circle of fifths "so consonant intervals look similar" ([DOC](https://www.bitwig.com/userguide/latest/working_with_note_events)). Use it only as a hold-to-view lens that replaces owner hue while the key is held, never as a latched mode. A latched colour-mode switch would make the meaning of hue change silently, which is a mode error in visual form (Sellen et al.'s finding that visual mode indicators were the weaker remedy is the relevant caution [E]).

**Recommend the notch for everyday use and the held lens for analysis** (Our judgement; Needs user testing). Chord labels above the roll are optional and only for asserted harmony; do not show detected chord symbols as fact.

**Phrase boundaries** are secondary notation: small triangles on the ruler placed by the musician (wireframe A, callout 2). Algorithm-suggested boundaries, if any, are drawn fainter and become solid only when confirmed. Phrase marks then scope the ladder's "phrase" rung and region-scoped re-solves. Nash's heuristics and Garcia et al.'s composer studies both stress informal, personal annotation ([chapter](https://uwe-repository.worktribe.com/OutputFile/817284); [PaperComposer](https://eprints-gro.gold.ac.uk/17308/1/p1-garcia.pdf)) [F, small-N qualitative]. (Moderate framework support.)

---

## 8. Original against corrected: ghost overlays and one-key compare

When note content changes (W2), show the **original as a thin dotted outline** at its old pitch and time, joined to the edited note by a hairline (wireframe B, row 8). Hold `C` to hear and see the original version of the visible scope; release to return. The same Compare quasimode toggles current ↔ checkpoint and variant A ↔ B (04 §2.2). Precedents: Lightroom's `\` before/after toggle ([PR](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/)), and Melodyne's Note Assignment Mode showing "the original state of the audio source" ([DOC](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)). Keep ghost overlays off by default beyond the edited region, so they do not double the density of a dense roll. (Moderate for compare; Our judgement for the overlay form.)

---

## 9. Semantic zoom and overview+detail

A piano roll gets illegible both zoomed out (notes become slivers) and zoomed in (no context). Semantic zoom, where an object's representation changes with scale rather than only its size ([Perlin & Fox 1993](https://doi.org/10.1145/166117.166125), (K)) [F], suggests three levels:

| Level | When | Notes drawn as | Extra information |
|---|---|---|---|
| Far (many bars per screen) | Under about 4 px per beat | **Density bands per owner and for unassigned** (how many notes sound per beat, by owner) | Peak-simultaneity marks; ambiguity bands |
| Middle | Default editing scale | Rectangles with owner fill; leading-edge mark for repeated notes (exists [code `drawExtraction.ts:80-84`]) | Selection outline, previews, locks |
| Near | Note height at least 11 px | Rectangles with pitch name and owner initial | Velocity tick; partial comb if audio is open |

**Overview+detail rules.**
- The overview strip is always visible and never distorted. Fisheye distortion can impair target acquisition and spatial memory (Cockburn et al. review, (K)) [F].
- **Zoom to selection** with `Z`, back with `Shift+Z` (a previous-zoom stack, as Melodyne restores the previous zoom on a background double-click [DOC]).
- **Fold** empty pitch rows on request, or fold to the focused owner's range (Live's Fold to Notes and Fold to Scale [DOC](https://www.ableton.com/en/live-manual/12/editing-midi/)). This is the cheapest way to win pitch resolution on small screens.
- Keep the pitch axis stable when visibility changes. Today it already spans the whole piece's range so the axis does not jump [code `EW:177-188`]. Keep that property when fold is added: fold is an explicit request, not a side effect.

**Strength:** Moderate for overview+detail and fold (convergent prior art; preference evidence); Needs user testing for the density level.

---

## 10. Visual hierarchy, density, panes and the inspector

**Hierarchy.** From most to least salient:
1. Notes, carrying owner hue.
2. The selection outline.
3. The playhead.
4. Proposals and previews.
5. The grid, as quiet lines, with bar lines heavier than beat lines.
6. Chrome.

Today's grid is already quiet (bar line `#33415c`, beat line `#1b2740` on `#0b1120` [code `drawExtraction.ts:8-12`]). Keep it that way. Today's chrome is the issue: three bars of controls sit between the arrangement and the roll (Part IV and wireframe F).

**Panes.** Every pane except the roll is collapsible and resizable, and its size and open state persist:
- the owners rail;
- the inspector, together with the pattern review list, which shares its column;
- the spectrogram.

Today the arrangement height is persisted, but the dock width is not [code `EW:1285-1315, 1486-1515`]. A collapsed pane leaves a narrow strip with its key so it can be reopened without the mouse. (Our judgement.)

**The inspector is contextual, not a property dump.**
- **No selection:** owners, progress, open notes.
- **A selection:** the summary in wireframe A, callout 7.
- **A single note:** pitch, bar.beat, length in beats, velocity, owner and claim provenance, lock state, annotations, candidate octave or overtone alternatives, and the key-region control (04's Inspect primitive).
- **A review set:** the grouped list (wireframe D).

Beaudouin-Lafon classes property inspectors as reducing temporal indirection compared with dialogs ([CHI 2000](https://www.lri.fr/~mbl/papers/CHI2000/paper.pdf)) [F]. (Moderate.)

**No dialogs inside the edit–audition unit.** Parameters for operations appear in the inspector after the operation, adjustable in place (Blender's Adjust Last Operation on F9, binding verified in source [SRC]). Interruptions inside a task unit cost more annoyance and frustration than at boundaries ([Adamczyk & Bailey 2004](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf)) [E, N = 16]. (Moderate.)

---

## 11. Small and large desktop displays (wireframe F)

![Wireframe F: small vs large display](diagrams/f-small-vs-large-display.svg)

| # | Point | Detail |
|---|---|---|
| 1 | Track lanes push the roll down | Each lane costs 39 px [code `ArrangementPane.tsx:22-29`]; with 4 tracks plus Unassigned, the arrangement takes about 255 px |
| 2 | Roll height today at 1366×768 | About 300 px after the window frame (~30), app header (~40), toolbar (~36), arrangement (~255), splitter, two control bars (~70) and status (~24). **Estimate**: heights other than the arrangement constants are approximations from CSS; the app was not run. Over a four-octave range (an assumed range), that is about 6 px per semitone, below the 11 px needed for pitch names [code `drawExtraction.ts:73, 108`]. The repo's own docs note that dense music needs pitch zoom or more roll height at low resolutions [doc `reconstruction-workspace.md:55, 91-96`] |
| 3 | Owners collapse | A 40 px rail of digits and swatches |
| 4 | Inspector as a drawer | Opens on demand over the roll's right edge; the bottom bar carries a one-line selection summary |
| 5 | One bottom bar | Listening, selection summary and status merged (32 px) |
| 6 | Spectrogram on request | Never takes the roll below a minimum height (about 300 px is a reasonable floor, Our judgement) |
| 7 | Large screens | Owners rail (≈220 px) and inspector (≈340 px) stay docked; the roll gets ≈900 px with the spectrogram open and ≈1,260 px without |

**Rules.**
- **Text stays the same CSS size at every resolution.** Larger screens show more bars and more context, not smaller type.
- **Breakpoints by height, not width.** Height is the scarce dimension for a piano roll. Today's CSS already hides some tool-rail hints below 650 px height [code `extraction.css:862-877`]. Extend that idea to the whole stack.
- **Pitch range fits the selection or the focused owner on request** (fold, `Alt+0` pitch fit in 05) before anything is shrunk.

**Strength:** Our judgement, with the estimates flagged. The first check is to measure real heights on Dave's laptop.

---

## 12. High-DPI canvas rendering

What the code does today:
- `useCanvas` sizes the backing store to `floor(width × devicePixelRatio)` and applies `setTransform(ratio, 0, 0, ratio, 0, 0)`, then draws in CSS pixels [code `useCanvas.ts:43-50`]. That is the right foundation.
- Grid lines are drawn as `fillRect(Math.round(x), 0, 1, height)` in CSS pixels [code `drawExtraction.ts:32`].
- Note rectangles use unrounded positions [code `drawExtraction.ts:75-79`].

Four consequences follow. All are [INF] from the code and were not observed:
1. **Fractional ratios blur 1 px lines.** Windows laptops commonly run at 125% or 150% scaling, giving ratios of 1.25 or 1.5. A 1-CSS-px line at an integer CSS coordinate becomes 1.25 or 1.5 device pixels wide and lands across pixel boundaries, so grid lines blur or vary in weight across the roll. **Fix:** snap in device space. Compute `xd = Math.round(x × dpr)`, draw lines `1` device pixel wide under an identity transform, or use `fillRect(xd / dpr, 0, 1 / dpr, h)` under the scaled transform. Do the same for note edges and selection outlines, so a 2 px outline is exactly two device pixels everywhere.
2. **Fractional backing-store sizes.** When `width × ratio` is not an integer, `floor()` makes the backing store slightly smaller than the CSS box, so the browser scales it by a fraction of a pixel. **Fix:** size the CSS box to `pixelWidth / ratio` or accept a sub-pixel gutter.
3. **Ratio changes.** Moving the window between a 1× and a 2× monitor changes `devicePixelRatio` without necessarily changing the element's CSS size. The effect re-runs only when `width`, `height` or `draw` change, so the backing store can stay at the old resolution until the next redraw. **Fix:** listen for `matchMedia('(resolution: Xdppx)')` changes and redraw.
4. **Cost at large sizes.** At 2560×1440 and a ratio of 2, the roll canvas is roughly 3,900 × 1,800 device pixels. Redrawing the whole roll to move the playhead or a hover state is wasteful. **Fix:** split into layers, each a separate canvas: grid and notes (redrawn on document or view change); selection, previews and hatching (redrawn on selection change); playhead and hover (redrawn every frame or on pointer move). Dave's own timings, from headless Chromium without a GPU on one machine, are box select 17–33 ms and playback start 109–134 ms at 1,292 notes, and 880–913 ms at 20,000 notes [doc `part-extraction.md:216-234`]. Layering protects the selection-feedback budget as pieces grow.

Hatch patterns should be created at device resolution: a `CanvasPattern` built at CSS scale will blur. Canvas text at 11 px [code `drawExtraction.ts:16`] stays crisp with the transform in place, but labels drawn at fractional positions should be snapped too. **Strength:** Our judgement, from canvas behaviour and the code; verify on a 125% Windows display first.

---

## 13. Accessibility

**Keyboard access.**
- The roll is a `<canvas role="img" aria-label="Extraction piano roll">` [code `ExtractionRoll.tsx:225-230`]. It is not a focusable widget, but global arrow-key stepping already lets a keyboard user move through notes and hear each one [code `EW:796-821`].
- Make the roll a single tab stop with a visible focus ring. When the roll has focus, arrows step notes as today.
- Lists (owners, review set, named selections) use roving focus, as 05 §3 specifies. Every pane collapse and every review action has a key.
- (Moderate: 05's focus-management analysis; Our judgement on the roll.)

**Screen-reader summaries.**
- The footer status already uses `role="status"` [code `EW:1553`], which screen readers announce politely. The selection count, however, is a plain paragraph [code `REC:96-99`].
- Add a debounced polite live region that summarises the selection after each change: "14 notes selected: 12 Unassigned, 2 Melody; A3 to E5; bars 10 to 12; none hidden".
- On arrow stepping, announce the note: "E5, bar 11 beat 3, eighth note, Melody".
- After a commit, announce its label: "Assigned 14 notes to Melody. Undo restores the previous owners."
- These summaries are also the cheapest way to make the hidden-count rule (section 3, row 5) audible.
- (Our judgement; REAPER's OSARA community shows screen-reader users already edit MIDI by stepping and hearing notes ([REAPER Accessibility Wiki](https://reaperaccessibility.com/wiki/Editing_midi_in_reaper_using_osara)) [PR].)

**Reduced motion.**
- No `prefers-reduced-motion` rule exists in the app's CSS (searched `src/styles/*.css`) [code].
- The workspace moves the view in three ways: page-turning during playback [code `EW:1356-1391`], edge auto-pan during a marquee [code `ER:185-199`], and reframing to pattern results [code `EW:672-705`]. When reduced motion is requested, these should jump rather than animate, and continuous-scroll follow modes should be off.
- Page-turn is already the default, which is the right choice for editing anyway: continuous scroll moves notes under the pointer [INF, software notes]. (Our judgement.)

**Contrast.**
- Treat WCAG's commonly cited thresholds as the floor: 4.5:1 for text and 3:1 for meaningful non-text marks such as outlines and focus rings. These figures are from prior knowledge and were not verified this session.
- The two-tone selection outline (section 3) satisfies the non-text rule against any owner hue.
- The quiet grid is deliberately low-contrast. That is acceptable because the grid is not needed to understand state, but bar lines should stay distinguishable from beat lines.
- Offer a high-contrast palette. Canvas content ignores the operating system's forced-colours mode [INF], so the app must supply its own.

**Never colour alone.** Every state in wireframe B has a non-hue channel, and owner identity has redundant cues. (Moderate.)

---

## 14. Keeping the musician's place

The most common way to lose context in a piano roll is the view moving on its own. The rules:
1. **The view moves on a selection change only if the selection is off screen.** A Cubase practitioner thread complains that the "Key Editor jumps to Start when Selecting a New Track Event" ([PR, title only](https://forums.steinberg.net/t/key-editor-jumps-to-start-when-selecting-a-new-track-event/958703.md)). Today, selecting a pattern result always reframes the view [code `EW:672-705`]. Replace that with the seed inset and overview link of wireframe D, plus `Z` to zoom when wanted.
2. **Zoom is anchored where the musician is looking.** Ctrl+wheel already anchors on the pointer [code `EW:542-585`]. Keyboard zoom should anchor on the selection or the playhead, not the view centre.
3. **A previous-zoom stack** (`Shift+Z`) and selection history (`Alt+←`) make every jump reversible.
4. **Follow modes are explicit.** Page-turn during playback by default, with an indicator; Studio Pro documents explicit autoscroll modes ([DOC](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)).
5. **One time axis for every pane.** Overview, ruler, roll, lanes and spectrogram share zoom and scroll, so nothing has to be re-found when switching attention.
6. **A "where I stopped" marker** in the overview, restored when a session opens (wireframe G).

**Strength:** Moderate for rules 1–3 (practitioner complaints and documented precedents); Our judgement for the rest.

---

## 15. Session progress at a glance (wireframe G)

![Wireframe G: session progress overview](diagrams/g-session-progress-overview.svg)

| # | Element | Rule | Strength |
|---|---|---|---|
| 1 | **Counts that never depend on the view** | "312 of 4,120 unassigned · 48 of them hidden by the current view" | Moderate (hidden-material risk from Sibelius decondensing [PR]) |
| 2 | **Unassigned per bar** | A greyscale density lane: where the work is, not just how much | Our judgement (the commercial study's recommended "density view" is the same idea applied to a filter [research]) |
| 3 | **Reviewed**, set by the musician | Solid bars over the bar ranges marked reviewed | Moderate (review coverage against omission errors, from the automation-bias literature) |
| 4 | **Listened through**, recorded passively | A thinner, quieter line, so "heard" is never mistaken for "checked" | Needs user testing |
| 5 | **Notes and flags** | Filled pins = open, hollow = closed; flags dropped with `T` during playback land here | Moderate (secondary notation [F]) |
| 6 | **Variants** | A named region with A/B readings; one key compares | Moderate (Terry et al. 2004, N = 3, qualitative; Kery et al. 2017 survey [E]) |
| 7 | **Where I stopped** | A dashed marker, with the view and selection restored on open | Our judgement (Altmann & Trafton's goal-memory model, (K) [F]) |
| 8 | **Checkpoints** | Automatic before every batch accept and re-solve; compare any two; restore is one labelled step | Our judgement (snapshots already exist in the code, include extraction state, and are reachable only from the separation editor [code `App.tsx:2327-2358, 3574-3580, 5877-5894`]) |

The strip is the same overview strip as wireframe A, expanded on request: one component, two heights. It is not a separate dashboard.

---

## 16. Recommendations and their evidence

| # | Recommendation | Strength |
|---|---|---|
| V1 | Never overwrite owner hue; draw selection as a two-tone outline (solid frozen, dashed live) | Moderate |
| V2 | One channel per state: hatching = preview, dimming = silent, hollow = proposal, glyph = lock, badge = hidden, strike = artefact, region band = ambiguity | Our judgement; Needs user testing for proposal hue |
| V3 | Draw silent notes as dimmed; draw context notes as half-height bars, not low alpha | Moderate / Our judgement |
| V4 | At most 8 owner hues, CVD-simulated; owner initial at close zoom and lane view as redundant cues | Moderate |
| V5 | Piano roll primary; voice lanes as a toggle; arrangement folded into the overview strip; notation later | Moderate |
| V6 | Overview strip carrying owner density, unassigned density, selection extent, hits, ambiguity and review | Moderate (preferred; not shown to be faster) |
| V7 | Duration histogram in musical bins with tolerance, brushable, with a correct two-way preview; keep an exact-lengths toggle | Strong for dynamic queries in general; Needs user testing for binning |
| V8 | Pitch fence on the gutter as a selector with set algebra | Moderate |
| V9 | Proposals in context: abstain below 5 notes, grouped Confident / Also possible, transformation labels, no percentages, keyboard review, remembered rejections | Strong within Dave's V3/V4; Moderate externally |
| V10 | Uncertainty as at most three calibrated levels, per region, linked to an action; review coverage drawn separately | Moderate |
| V11 | Spectrogram (not only a waveform) under the roll with the selected note's partials marked shared or unshared, MIDI ↔ recording balance, loop, slow-down | Strong within Dave's acoustic research; Moderate externally |
| V12 | Asserted key band; out-of-key notch; pitch-class colouring only as a held lens | Strong within the symbolic study for key assertion; Our judgement for the drawing |
| V13 | Ghost outline of originals plus a held compare key | Moderate |
| V14 | Semantic zoom: density bands far, labels near; zoom to selection and back; fold | Moderate / Needs user testing |
| V15 | Only the roll grows; every other pane collapses to a keyed strip; sizes persist | Our judgement |
| V16 | Contextual inspector instead of dialogs; parameters adjustable after the operation | Moderate |
| V17 | Height-based breakpoints; constant text size; roll at least ≈300 px with every optional pane open | Our judgement |
| V18 | Device-pixel snapping, ratio-change redraw, layered canvases | Our judgement (verify on a 125% display) |
| V19 | Focusable roll, live-region summaries, reduced-motion jumps, two-tone outline for contrast, own high-contrast palette | Our judgement, standards-based |
| V20 | The view never moves on its own unless the target is off screen; previous-zoom and selection history; one time axis | Moderate |

## What could not be established

- No controlled comparison of piano roll and staff notation for editing or error detection was found. No study of state encoding in a music editor was found. The channel assignments are reasoned from perceptual frameworks and from sibling software.
- The overview+detail evidence is about preference, not speed. Whether the strip speeds up reconstruction work is unknown and should be measured (11-usability-testing-protocol.md).
- Today's on-screen heights are estimates. The colour-confusion judgements on the current palette were not simulated. High-DPI blurring is inferred from the drawing code, not observed.
- WCAG thresholds, the Okabe–Ito palette, and several perception sources (Ware, Healey & Enns, Birch, Machado, Cockburn et al., Hornbæk et al., Perlin & Fox) are cited from prior knowledge and were not re-verified this session.
- The wireframes are schematic. Their hues are placeholders, their note layouts are illustrative, and the spectrogram in wireframe E is computed from ideal equal-tempered partials, not from audio.
