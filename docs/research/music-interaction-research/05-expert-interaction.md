# Part VI. Put the musician's left hand in charge

**Bottom line.** The strongest music-specific evidence on expert fluency comes from keyboard-driven trackers. In Nash & Blackwell's logs, experts edited for a median of 13.2 s between auditions, against 67.2 s for novices, and made 2.36 edits per audition against 5.44 ([E] 1,195 sessions from 175 users; [NIME 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)). The hotkey literature shows that users do not move to the keyboard on their own. In Grossman et al.'s control group, 7 of 14 participants never used a hotkey, and hotkey use ran at 28.9% overall. Making the keys visible on demand (ExposeHK) raised it to 94–99% ([E] [CHI 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf); [CHI 2013](https://core.ac.uk/download/162998396.pdf)).

Dave's workspace already has single-key verbs and a palette, but four habits block expert use:
- The high-frequency keys sit under the mouse hand (`I`, `O`, `U`, `[`, `]`, `,`, `.`).
- Any focused `<select>` or slider silently kills every shortcut ([code] `src/app/App.tsx:1442-1447`).
- The same keys mean different things in the two workspaces: `[` `]`, `1`–`9` and the arrows, and in the separation editor's repair mode `1`–`9` and the arrows *mutate* notes.
- Rapid extraction is a latched mode, the condition that produced the most mode errors in Sellen, Kurtenbach & Buxton's experiments ([E] [Buxton](https://billbuxton.com/ModeErrors.html)).

This part proposes the following:
- one modifier table for the whole app (Shift add, Alt subtract, Shift+Alt intersect, Ctrl toggle);
- a left-hand keymap with spring-loaded tools and listening;
- a single focus owner;
- an ExposeHK-style overlay;
- a recipe dot-repeat;
- latency budgets: audio within about 25 ms of the key, under 100 ms worst case; visual feedback under 100 ms; live filter preview. Today's playback start measures 109–134 ms at 1,292 notes and 880–913 ms at 20,000 notes, headless ([doc] `docs/part-extraction.md:216-234`).

It ends with an evaluation plan that replicates Nash & Blackwell's edit–audition measure inside the app, with privacy-respecting, opt-in local logging. The keymap and most thresholds are **our judgement**. The evidence supports the principles, not the specific keys.

**Labels.** Literature: [E] empirical, [F] framework, [S] speculative or design recommendation (ours included). Software: [DOC] official docs, [SRC] source code, [PR] practitioner report, [INF] inferred. Dave's repo: [code] path:line read at `feat/selection-audition` @48f1736, [doc] repo document. Strength tags: **Strong evidence**, **Moderate**, **Needs user testing**, **Our judgement**. No third-party application was run. Nothing about native-window behaviour of Dave's Tauri build was tested; claims about it come from reading code. The primitive and operand definitions used here are in `04-interaction-vocabulary-and-state-model.md`.

---

## 1. Keyboard-first means the keyboard carries the verbs, not that the mouse goes away

Three findings support a keyboard-first design. They come from different domains, so they support the principle rather than this exact design.
1. **Experts audition often and edit in short bursts** ([E] Nash & Blackwell 2012, table above). Their tracker composer's workflow centred on F7 (play from cursor) and F8 (stop). The paper gives no shortcut-frequency counts. Nash says piano-roll part editors are "not always optimised for rapid entry and auditioning" ([F] [TENOR 2015](https://uwe-repository.worktribe.com/OutputFile/834139)).
2. **Users plateau on toolbars.** Lane et al. found experienced Office users kept using menus and icon toolbars ([E], unverified this session). Grossman's control group averaged 28.9% hotkey use. Malacria et al.'s ExposeHK reached 94% on a toolbar task, and hotkey selections were faster than pointing (2.74 s vs 4.16 s) with no error penalty ([E] N=36).
3. **Toolbars and latched tool palettes add indirection.** Beaudouin-Lafon classes toolbars as meta-instruments that "slow down interaction" and treats temporal activation (modes) as the slower form ([F] [CHI 2000](https://www.lri.fr/~mbl/papers/CHI2000/paper.pdf)).

The mouse keeps the job it is best at: spatial selection on the roll, which is high in Beaudouin-Lafon's "degree of compatibility". The keyboard takes every verb, every refinement and every listening action. In the current workspace the verbs already have keys, but pitch navigation has none, pattern review is mouse-only, and the split strip relies on its own key handler (audit Q1). **Moderate** (convergent evidence, none of it from MIDI editors).

---

## 2. Two hands, two jobs: the verbs must sit under the left hand

With the right hand on the mouse, any key right of roughly `T`/`G`/`B` on QWERTY forces a reach or a homing movement. That is the H operator in the keystroke-level model: the cost of moving a hand between devices ([F] Card, Moran & Newell; unverified this session). Today's highest-frequency loop keys mostly sit on the right:

| Today | Function | Hand with right on mouse |
|---|---|---|
| `X` | extract | left |
| `I` / `O` | hear only / exclude | **right** |
| `U` | unassign | **right** |
| `[` / `]` | previous/next destination | **right** |
| `,` / `.` | keep short / keep long | **right** |
| `N`, `M` | new track, mute | **right** |
| `R`, `V`, `S` | rapid, visibility, solo | left |
| arrows | step selection | **right** |
| `Space` | play | thumb |

Source: [code] `src/app/keyboard/keyboardCommands.ts:304-388`. The proposed keymap (§15) puts the edit–audition loop on `1`–`5`, `Q W E R T`, `A S D F G`, `Z X C V B`, `Tab`, `Shift`, `Alt`, `Ctrl` and `Space`. Right-hand keys are kept as aliases for keyboard-only work (arrows, `Enter`, `.`). **Our judgement.**

**Three coordination rules**
1. **Modifiers are read at pointer-down and shown on the cursor.** The roll already reads them at pointer-down [code `src/features/extraction/ExtractionRoll.tsx:237-250`]. Add a small cursor badge (+, −, ∩, ±) so the left hand's state is visible where the right hand is looking. Photoshop's Options-bar mode buttons do the same job and also work for pen users ([DOC] [Adobe helpx](https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html)). **Moderate.**
2. **Hold-key tools combine with drags.** The left hand holds `X` (rapid assign), `B` (brush), `D` (draw), `G` (lasso) or `Z` (zoom region) while the right hand drags. This is the two-handed version of Live's hold-`E` split and hold-`N` focus ([DOC] [Live 12 manual](https://www.ableton.com/en/live-manual/12/editing-midi/)). **Moderate.**
3. **Bind physical positions, not characters, for positional keys.** `chordMatches` compares `event.key` [code `src/app/keyboard/keyboardCommands.ts:643-653`]. On AZERTY, digits are shifted characters and `[` `]` need AltGr [INF], so `1`–`9` and the brackets would not work as designed. Store bindings by `event.code` (`Digit1`, `BracketLeft`) for positional keys and by `event.key` for mnemonic letters. Show labels from the OS layout where the webview exposes one: the Keyboard Map API is a Chromium feature, so it may work in WebView2 on Windows and not in WKWebView on macOS [INF]. **Our judgement.**

---

## 3. Focus management: one owner of the keyboard, and controls hand it back

### What the code does today

| Finding | Evidence | Consequence |
|---|---|---|
| All shortcuts come from one `window` keydown listener. | [code] `App.tsx:1462` | Good: one dispatcher. |
| Shortcuts are ignored whenever focus is in an `<input>`, `<textarea>`, **`<select>`** or contentEditable. | [code] `App.tsx:1442-1447` | After choosing a destination from the swatch `<select>`, changing "Listen to", picking a sound or changing the pattern variation ([code] `ExtractionWorkspace.tsx:1153, 1197`; `ReconstructionEditorControls.tsx:63`; `PatternPanel.tsx:60`), **X, I, O, 1–9 and Space all do nothing until the user clicks the roll** [INF from the code path; not run]. |
| Space on a focused button presses that button instead of playing. | [code] `App.tsx:1448` | After clicking any toolbar button with the mouse, Space re-presses it [INF from code]. |
| The Split by length slider re-implements `.` and `,` itself, because "the app ignores shortcuts while an input has focus". | [code] `src/features/extraction/LengthSplitStrip.tsx:54-61` | A workaround for the same rule; every future slider would need its own copy. |
| The cheatsheet and palette take the whole keyboard while open. | [code] `src/app/App.tsx:1435-1440` | Correct (modal by design, Escape closes). |
| The audit flagged native-window focus as untested. | [doc] audit Q1 Gaps; `docs/reconstruction-workspace.md:96` | Native acceptance is pending. |

### Recommendations

1. **A single focus owner.** The workspace surface (roll plus arrangement) owns the keyboard by default and shows it with a thin focus ring and a status-bar label: "Keys → Roll". Other controls borrow focus only while they are being operated. **Our judgement.**
2. **Controls hand focus back.** A `<select>` returns focus to the roll on `change`. A segmented control or toolbar button returns focus after activation, so Space never re-presses it. A slider keeps focus while being dragged or arrowed, then returns it on pointer-up, `Enter` or `Esc`. **Our judgement.**
3. **Only text entry swallows letters.** Narrow `focusInEditableField` to text-typed inputs, textareas and contentEditable. `<select>`, range inputs and buttons let non-conflicting shortcuts through. A range input keeps arrows, Home/End and PageUp/PageDown; a select keeps arrows and typeahead letters while its list is open. This removes the need for slider-local copies of shortcuts. **Our judgement.**
4. **No focus traps.** Only the palette, the cheatsheet and confirmation of unrecoverable actions (closing unsaved work) are modal. Every popover (palette swatches, Shift+G menu, view toggles) closes on `Esc`, on outside click and on its own key, and returns focus to where it came from. **Moderate** (interruption evidence: Adamczyk & Bailey [E] N=16, interruptions at task boundaries reduced annoyance by 56% vs worst moments, [CHI 2004](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf)).
5. **Roving focus in lists.** Track lanes, proposal lists, the Selections panel and any review queue are single tab stops. Arrow keys move within them (roving `tabindex` or `aria-activedescendant`), `Tab` leaves, `Enter` or `X` acts. This makes keyboard review of matches possible, which V3 asked for ("Step through with keys (next/previous, accept, reject…)" [doc via audit `v3/08-interaction-design.md:27-73`]). **Moderate.**
6. **Held quasimodes release on blur.** When a hold-key tool is active and the window loses focus (Alt+Tab, an OS dialog), treat it as key-up. Otherwise the app comes back stuck in "rapid assign" [INF]. **Our judgement.**
7. **Swallow webview accelerators deliberately.** In a WebView, some chords carry browser meanings: `Ctrl+R` reload, `Ctrl+0` / `Ctrl+=` page zoom, `Alt+←` history back, and `Ctrl+Shift+I` / `Ctrl+Shift+C` devtools in debug builds [INF; behaviour differs between WebView2, WKWebView and WebKitGTK and was not tested]. The keymap avoids reload and devtools chords. It does use `Ctrl+0` and `Alt+←`, which must `preventDefault`. **Our judgement.**

---

## 4. Wheels, trackpads and thumb wheels: one rule per axis in every timeline pane

### Today

| Pane | Plain wheel | Shift+wheel | Ctrl/Cmd+wheel | Ctrl/Cmd+Shift+wheel | Horizontal delta |
|---|---|---|---|---|---|
| Reconstruction roll | pans **time** (deltaY, else deltaX) | pans pitch (whole semitones) | zooms time at pointer | zooms pitch at pointer | pans time |
| Arrangement | scrolls the **track list** natively | pans time | zooms time at pointer | — | pans time |
| Separation roll | (time pan, not traced here) | pans pitch, or lanes in lane view | zooms time at pointer | zooms pitch at pointer | — |

Sources: [code] `ExtractionWorkspace.tsx:542-585`; `src/features/piano-roll/PianoRoll.tsx:1900-1960`. In the separation roll, Alt+wheel resizes the brush while the brush cursor is up [code `PianoRoll.tsx:1902-1906`].

**Problems.**
1. The same physical gesture pans time in one pane and scrolls tracks in the pane above it. The audit calls this a consistency problem.
2. On a trackpad, a two-finger vertical swipe over the roll pans time, not pitch, because deltaY is preferred [code `EW:557`]. Trackpad users expect vertical swipes to move vertically [INF].
3. In Chromium-based webviews, pinch gestures usually arrive as wheel events with `ctrlKey` set, so pinch zooms time at the pointer, apparently by accident. WKWebView on macOS delivers pinch as separate gesture events [INF; not tested]. A macOS build may therefore have no pinch zoom.

### Recommendation

| Input | Every timeline pane (roll, arrangement, overview) | Strength |
|---|---|---|
| Horizontal delta (trackpad sideways, thumb wheel, Shift+wheel on Windows mice) | pan time | Moderate |
| Vertical delta, plain | pan the pane's vertical axis: **pitch** in the roll, **lanes** in the arrangement | Needs user testing (reverses today's roll default) |
| Ctrl/Cmd + vertical, or pinch | zoom **time** at the pointer | Moderate (FL "zoom around the cursor" [DOC]; zoom-to-pointer is in place today) |
| Ctrl/Cmd+Shift + vertical | zoom **pitch** at the pointer | Moderate |
| Alt + vertical | adjust the active quasimode's size (brush radius while `B` is held; τ while the Refine strip shows chord brackets) | Our judgement |
| Setting | "Plain mouse wheel: time / pitch", default **time** for notched mice and **pitch** for trackpads | Needs user testing |

Telling a notched wheel from a trackpad from `WheelEvent` alone is unreliable. Signals such as fractional deltas, deltaMode and both axes being non-zero are heuristics [INF]. A visible setting is the honest fallback. **Our judgement.** Keep Melodyne's double-click-background "restore previous zoom" as `Shift+Z` ([DOC] [Celemony playback & zoom](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live)). Do not move the viewport on a selection change unless the selection is off-screen (the Cubase "jumps to Start" complaint [PR] [Steinberg forum](https://forums.steinberg.net/t/key-editor-jumps-to-start-when-selecting-a-new-track-event/958703.md)).

---

## 5. One modifier table for the whole app

### Current modifier uses, and the conflicts they create

| Gesture | Reconstruction roll | Separation roll |
|---|---|---|
| Click + Shift / Ctrl / Cmd | toggle [code `ER:243-250`] | additive (marquee) [code `src/features/piano-roll/PianoRoll.tsx:1576-1580`] |
| Click / marquee + Alt | remove [code `ER:249-250`] | erase stamp with brush; Alt+draw in repair [code `PianoRoll.tsx:1525-1599`] |
| Double-click + Alt / Shift | add same **onset** / same **release** cluster [code `ER:296-322`] | same cluster families [code `PianoRoll.tsx:1810-1812`] |
| Ruler + Shift | — | loop range [code `PianoRoll.tsx:1295`] |
| Wheel + Alt | — | brush size |

On the double-click, Alt means "a different chord family", while elsewhere Alt means subtract. ParaView shows the opposite convention to Photoshop (Ctrl add, Shift subtract) ([DOC] [ParaView guide §7.2.1](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html)). Musicians coming from image or spectral tools expect Photoshop's. SpectraLayers uses the same Replace / Add (Shift) / Subtract (Alt) / Intersect (Shift+Alt) on its harmonic selector ([DOC] [SpectraLayers 13](https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html)).

### Proposed: pointer modifiers mean set operations, on every selector

| Modifier on a selecting gesture | Meaning | Applies to |
|---|---|---|
| none | **replace** | click note, marquee, lasso, double-click (matched chord), piano-key click (same pitch), ruler drag (time range), lane-name click (owner), named-selection click, overview click |
| Shift | **add** (union) | same |
| Alt (Option) | **subtract** | same |
| Shift+Alt | **intersect** | same |
| Ctrl / Cmd | **toggle** each hit note | click and marquee only |
| Ctrl/Cmd + wheel | zoom at pointer | any timeline pane |

The double-click cluster families move to the ladder (`E` steps matched chord → struck chord → release cluster) and to the Shift+G menu. Modifiers on double-click then mean set algebra like everywhere else. **Moderate** (Photoshop and SpectraLayers [DOC]; no empirical test).

### Proposed: key modifiers have one meaning each

| Key modifier | Meaning | Examples |
|---|---|---|
| none | non-destructive or ownership-only verbs: select, refine, hear, view, assign | `E`, `F`, `A`, `1`–`9`, `X` |
| Shift | the extended or opposite variant of the same verb | `Shift+E` contract, `Shift+N` new from selection, `Shift+X` accept group, `Shift+S` clear solos |
| Alt | the subtractive variant inside selection verbs; second-tier view axes | `Alt+F` remove-by-test, `Alt+H` reveal, `Alt+=` pitch zoom |
| Ctrl/Cmd | **anything that changes what a note sounds like**, and app commands | `Ctrl+↑` transpose, `Ctrl+E` split, `Ctrl+J` join, `Ctrl+0` artefact, `Ctrl+Z`, `Ctrl+K` |

**The safety rule: no bare key changes a note's content.** Today the separation editor's repair mode puts transpose, nudge and resize on bare and Shift arrows [code `keyboardCommands.ts:175-264`], while reconstruction uses the same arrows to select. A habit carried from one workspace to the other can therefore silently move notes. Ownership changes (digits, `X`) stay on bare keys because they are cheap, audible, visible and do not change the sound of the export track. **Our judgement; the conflict itself is [code].**

**Platform caveats** (all [INF], none tested):
- On Windows, tapping Alt alone can move focus to a menu bar if a native menu exists.
- Some Linux window managers use Alt+drag to move windows.
- On many European layouts AltGr equals Ctrl+Alt, so `Ctrl+Alt+letter` can type a character. The keymap avoids Ctrl+Alt chords for this reason.

Provide the Photoshop-style mode buttons (replace, add, subtract, intersect) on the selection bar as a fallback. **Our judgement.**

### Workspace conflicts resolved

| Key | Separation editor today | Reconstruction today | Proposed everywhere |
|---|---|---|---|
| `[` `]` | brush smaller/larger | previous/next destination | **focus previous/next owner**; brush size moves to `{` `}` and Alt+wheel while `B` is held |
| `1`–`9` | assign the selection to voice n (mutating, repeatable) | make track n the destination (not mutating) | **assign the selection to owner n** (ownership only, labelled undo); with an empty selection, focus owner n |
| arrows | nudge/transpose in repair mode | select neighbour | **select neighbour** (and sound it); content edits on `Ctrl`+arrows |
| `A` | toggle arpeggio figures | — | **audition: only** (tap latches, hold momentary); arpeggio figures move to the `Shift+V` view popup |
| `S` | — | solo destination | **solo focused owner** |
| `E` / `Shift+E` | semantic ladder | — | **ladder in both** |
| `P` `B` `L` `W` `F` | latched paint tools | — | `P` propose · hold `B` brush · `L` lock · hold `G` lasso · `F` refine strip; the wand becomes the ladder's phrase rung |
| `Tab` | next flagged note | — | **next item in the active review set** (flags, proposals, ambiguity markers) |
| `H` | confidence heatmap | — | **hide selected** (Blender); heatmap moves to `Shift+V` |
| `,` `.` | — | keep short/long | `.` **repeat recipe**; keep-by-length lives in the Refine strip |
| `I` `O` | — | hear only / exclude | `I` **inspector**; `O` unbound; audition moves to `A` and `Q` |
| `R` | — | toggle rapid extraction | `R` **reject** the current proposal; rapid becomes hold `X` |
| Escape | clear selection or leave paint | clear selection or leave rapid | **one cascade** (§6) |

---

## 6. Contextual shortcuts are safe only when the context is visible and the verb is analogous

A key may change meaning with context only when two conditions hold. First, the context is a **visible focus scope**: the Roll, a focused list, the open Refine strip or an open popup, shown by a focus ring and the "Keys →" label. Second, the meaning is **the same verb on a different object**, which is Beaudouin-Lafon & Mackay's polymorphism ([F], unverified this session):
- `Tab` means "next item in the active set" for proposals, flags and ambiguity markers alike.
- `X` means "assign to the focused owner", whether the object is a selection or a proposed match. Accepting a match *is* assigning its notes.
- `F` both opens and applies the strip.

A digit typed immediately after `R` in the Refine strip sets the chord rank. Any other digit is the commit verb, so it applies the strip and assigns. That is the one deliberate exception, and the strip draws the rank field as active after `R` so the state is visible. **Our judgement.**

**Escape cascade**, one level per press:
1. cancel the drag in progress (this already pre-empts other Escape bindings, [code] `ER:205-213`);
2. close the popup, strip or inspector;
3. clear a latched audition filter (`A`/`Q`/`C`);
4. clear the selection (pushed to history; `Alt+←` restores it).

Never use Escape to leave a mode that is not shown on screen. **Our judgement.**

---

## 7. Spring-loaded tools: hold to use, release to return

Sellen, Kurtenbach & Buxton found that user-maintained modes cut mode errors and time compared with latched ones. In Experiment 2 (N=15 expert vi users), the sustained pedal had the fewest mode errors (F(2,28)=17.50, p<.0001) and was fastest. In Experiment 1, visual feedback alone helped less (ω²=4.8% vs 15.6% for the pedal). Kinesthetic holding, not the hardware, prevented the errors ([E] [Buxton](https://billbuxton.com/ModeErrors.html)). Dave's own UX notes already flag "Why isn't my click doing what I expect?" for the separation editor's paint and repair modes ([doc] `docs/history/UX_IMPROVEMENTS.md:161-169`, via audit). W2 plans "explicit edit modes" for the reconstruction rail ([doc] `docs/reconstruction-workspace.md:57-58`). **Strong evidence** for preferring quasimodes; the transfer from text editing to note editing is [INF].

| Hold | While held | Tap (no drag) | Replaces |
|---|---|---|---|
| `X` | every click or marquee sends the **unassigned** notes it touches to the focused owner | assign the selection to the focused owner | latched Rapid extraction `R` [code `EW:753-787`] |
| `B` | brush-paint ownership into the focused owner; `{` `}` or Alt+wheel set the size | — | latched brush tool |
| `D` | draw notes (pencil) | — | latched pencil |
| `G` | lasso selection (with set-algebra modifiers) | — | latched lasso |
| `Z` | drag a region to zoom to it (FL Studio's zoom tool [DOC]) | zoom to the selection (Live's `Z` [DOC]) | — |
| `A` | hear the selection only | latch "only" (chip shown) | `I` toggle |
| `Q` | hear everything except the selection | latch "exclude" | `O` toggle |
| `C` | hear **and see** the comparison state (original / checkpoint / variant / proposal) | latch the comparison | — |

**Tap versus hold.** Blender separates tap from drag on one key (Tab toggles the mode, Tab-drag opens a pie [SRC] [blender_default.py l.4717](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py)). For keys without a drag, use a time threshold. Start around 200–300 ms and tune it in testing. That value is our judgement, not a sourced one. Implementation needs key-up handling: the current registry resolves only keydown, and drops auto-repeats for non-repeatable commands [code `src/app/keyboard/keyboardCommands.ts:677-682`]. That repeat filter is the right base for holds.

**Where a latched state remains** (latched audition, a comparison, a visibility mode), show it in a persistent chip next to the transport and in the roll's frame colour. The rapid mode's destination-tinted frame is a good existing precedent [code `EW:1127-1135`]. Visual indicators are the weaker defence (Sellen et al.), so they supplement holding rather than replace it. **Moderate.**

---

## 8. Repeated operations: repeat the recipe, not just the last keystroke

| Key | Repeats | Source pattern | Strength |
|---|---|---|---|
| `.` (left-hand alias `Shift+R`) | the **last recipe**: every Refine and Grow since the last seed, plus the commit, re-run with the current selection as the seed (04 §2.4) | Vim `.` "Repeat last change, with count replaced" [DOC] [vimhelp](https://vimhelp.org/repeat.txt.html); Blender `Shift+R` repeat_last [SRC] | Needs user testing |
| `>` | the recipe with **numeric parameters advanced**: chord rank +1 and owner +1. "Repeat with next destination" peels SATB from block chords in four presses. | Vim counts [DOC] (by analogy) | Needs user testing |
| `Alt+.` | only the last document command (for example "assign to Bass") on the current selection | Audacity `Ctrl+R` repeat last effect [DOC] [Audacity manual](https://manual.audacityteam.org/man/spectral_selection.html) | Moderate |
| Key auto-repeat | `E`, arrows, `[` `]`, zoom, PageUp/PageDown, undo/redo | Blender select more/less with repeat [SRC]; Dave's `repeatable` flag [code `keyboardCommands.ts:161-162`] | Moderate |
| Adjust last | after any parametric operation (refine threshold, τ, re-solve settings, find-similar variation), a small panel stays open in the selection bar to change its parameters and recompute **from the pre-operation state** | Blender F9 `screen.redo_last` [SRC]; Melodyne Quantize Time live sliders with OK/Cancel [DOC] [Celemony macro](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic) | Moderate |

The breadcrumb that shows the current recipe (04 §3) doubles as the confirmation of what `.` will do. Hovering over `.` in the palette shows the recipe text. **Our judgement.**

---

## 9. Refinement chains stay fast only if each step is previewed live

Dynamic-query evidence is the strongest support for live refinement. In the HomeFinder study (N=18, within-subjects), dynamic queries were faster than natural-language or paper interfaces in 4 of 5 tasks (p<.005), for example 58.8 s against 189.9 s on Task 5, with satisfaction (QUIS) of 110 against 68 and 84 ([E] [Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)). Liu & Heer found that an added 500 ms of latency reduced interaction rate, dataset coverage and insight, with order effects that lasted into later low-latency sessions ([E] [IEEE TVCG 2014](https://idl.uw.edu/papers/latency); N not confirmed this session). The tasks were database and visual-analysis queries, so the transfer to musical selection is [INF]. **Strong evidence** for live, tightly coupled filters; Moderate for this musical form.

Five concrete rules for the Refine strip:
1. **Preview the dropped side of the pending action.** Today the preview always dims the short notes, even when the user is about to press Keep short [code `EW:255-261`].
2. **Show counts live** ("keep 41 · drop 17 · 3 hidden").
3. **Bin the duration histogram** for performed MIDI. Today there is one bar and one slider step per distinct tick length [code `lengthSplit.ts:8-43`; `LengthSplitStrip.tsx:17-75`], which may not scale to humanised Melodyne or Basic Pitch durations ([INF], untested).
4. **Make every predicate a key** inside the strip (04 §2.1).
5. **Applying never touches history.** It is already true that the split strip "never touches history" [code `EW:874-893`]. But it pushes to **selection history**, so `Alt+←` steps back through refinements.

---

## 10. Edit–audition cycles: budgets in milliseconds, measured in the app

| Event (input → first perceivable output) | Target | Worst acceptable | Basis | Current measurement |
|---|---|---|---|---|
| Key or hold (`A`, `Q`, `Shift+Space`, arrow step) → first audio sample of the audition | ≤ ~25 ms | < 100 ms | Nash heuristic "real-time audio under about 25 ms", "about 100 ms for basic control feedback" [F/S] ([Oxford Handbook](https://uwe-repository.worktribe.com/OutputFile/817284)); Wessel & Wright ≤10 ms is for performance control, so it is stricter than needed here [F] ([arXiv](https://arxiv.org/pdf/2010.01570)) | Playback start 109–134 ms at 1,292 notes; **880–913 ms at 20,000 notes**; "the interface can pause for about 0.2 seconds while it plays" at 20,000 notes ([doc] `part-extraction.md:216-234`; headless Chromium, no GPU, one Windows machine) |
| Note click → preview blip | ≤ ~25 ms | < 100 ms | same | not measured [code `EW:791-793`] |
| Live audition filter change while playing (I/O today) | next audio buffer; fades about 15 ms | < 100 ms | Dave's spec reconciles in place ([doc] `selection-audition-design.md:40-71`) | not measured |
| Pointer drag (marquee, threshold handle) → redraw | one frame (~16 ms) | < 100 ms | Ng/Jota latency perception ([E] via Annett et al. [GI 2014](https://sites.ualberta.ca/~wfb/publications/C-2014-GI-Latency.pdf)) | box select 17–33 ms ([doc]) |
| Refine predicate change → preview | one frame | < 100 ms | dynamic queries; Liu & Heer 500 ms penalty [E] | not measured |
| Commit (assign) → recoloured notes | < 100 ms | < 1 s | 0.1 / 1 / 10 s rules (hypotheses rather than measurements [F]) | one rapid extraction 18–80 ms ([doc]) |
| Undo → redraw **with selection restored** | < 100 ms | < 1 s | same | undo 18–80 ms ([doc]), selection not restored |
| Scoped re-solve or find similar → first results | < 1 s, progressive after that | never blocks editing | Card et al. 1 s; progressive analytics [F] (Stolper et al.) | not measured |

**What the numbers imply.** Audition start is the binding constraint. A 20,000-note piece already starts about nine times slower than the 100 ms worst case. The cause is not established in the notes. The likely fix, which is [INF] and untested, is to keep the playback schedule built and warm, and apply audition filters as gain or mask changes on an already-scheduled note set rather than rebuilding. Dave's spec already reconciles audibility in place while playing, which suggests the engine supports this ([doc] `selection-audition-design.md:40-71`). **Strong evidence** that audition cadence matters (Nash & Blackwell [E]); the specific thresholds are **Moderate** (heuristics).

The tracker data also tell the editor how much to play. Tracker playback episodes had a median of 1.84 s, roughly a beat to a bar at 120 bpm ([E] Nash & Blackwell 2012). Make `Shift+Space` (in context) default to the selection plus about one bar of pre-roll, not the whole piece. A loop region (planned in W3) should be a selection-scoped loop. **Our judgement.**

---

## 11. Non-destructive experimentation needs alternatives, not just undo

Preview plus linear undo lets a musician try one alternative at a time and lose it on moving on. Kery et al. found that 79% of data scientists comment out code at least "often", 72% duplicate files, and 48% skip version control for exploratory work because it is too heavy ([E] N=60 survey, [Variolite](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf)). A Melodyne user duplicates the track, repairs it, then commits ([PR] [Pro Recording Workshop](https://www.tapatalk.com/groups/prorecordingworkshop/viewtopic.php?p=361310)). Parallel-alternative tools have small-N, favourable evaluations (Terry et al. N=3; Juxtapose N=18) ([E]). **Moderate.**

| Mechanism | Interaction | Key |
|---|---|---|
| Labelled history | Every entry says what it did, to how many notes, and in which workspace. The Undo tooltip names it. | `Ctrl+Z`, `Ctrl+H` panel |
| Checkpoint | A named snapshot of ownership for a scope ("before re-splitting inner voices") | `Ctrl+Shift+K` |
| Variant | Parallel interpretations of one scope; one active; A/B in place | Compare chip; `C` |
| Compare | Toggle heard **and** shown state at the same playhead (Lightroom's `\` model [PR]) | tap/hold `C` |
| Proposal diff | Re-solve results shown as from → to before anything changes | `P`, then `C`, `X`/`R` |
| Adjust last | Change the parameters of the operation just done (Blender F9 [SRC]) | panel in the selection bar |
| Mark as artefact | Silence and exclude without deleting | `Ctrl+0` |

All of these are inline. The Lightroom practitioner request to "make it easier to compare two snapshots and to compare one snapshot with current edit" ([PR] [Adobe community, title only](https://community.adobe.com/feature-requests-676/p-make-it-easier-to-compare-two-snapshots-and-to-compare-one-snapshot-with-current-edit-664994)) argues for A/B between **any two** states from the start, not only original against current. **Our judgement.**

---

## 12. Avoid dialogs inside the edit–audition unit

Interrupted participants in Mark et al. finished faster but reported more stress (6.92 → 9.46 on a 1–20 scale), frustration and effort ([E] N=48, [CHI 2008](https://interruptions.net/literature/Mark-CHI08.pdf)). Interrupting at task boundaries is less costly (Adamczyk & Bailey [E]), and negotiated interruption generally beats immediate interruption (McFarlane 2002 [E/F], details unverified this session). Treat the roughly 13-second expert edit–audition unit as atomic.

The rules that follow:
- **No confirmation dialogs.** Make actions undoable instead.
- **No progress modals.** Long analyses run asynchronously and report in the status line or overview strip at the next pause.
- **No dialogs for parametric operations.** Use the inline strip plus Adjust last.
- **The only modals** are the palette, the cheatsheet and losing unsaved work.

The current workspace already follows most of this, with inline strips and a side dock. Keep it that way as W2 arrives. **Moderate.**

---

## 13. Discoverability without toolbar clutter

| Mechanism | Evidence | Status in the app | Recommendation |
|---|---|---|---|
| **Hold-to-reveal key labels (ExposeHK)** | Hotkey use 94% (ExposeHK) vs 50% (audio feedback) vs 35% (tooltips); more than 81% of first-block selections already used hotkeys ([E] N=36) | Absent | Hold `Ctrl` (alone, about half a second, no other input) to overlay each visible control and each roll region with its key. Hold `Shift` while the overlay is up to show the Shift layer. Because the app's verbs are mostly bare keys, the overlay is triggered by a hold of a modifier with no held meaning of its own. **Strong evidence** for the principle; the trigger is our judgement. |
| **Command palette that shows bindings** | Blender F3 operator search [SRC]; VS Code-style palettes ([INF]: showing bindings not verified this session) | `Ctrl+K` palette and `?` cheatsheet come from one registry; unavailable commands are dimmed with a reason; chords are searchable [code `src/features/shortcuts/commandCatalog.ts:40-51, 83-105`] | Keep it. Add "recently used" at the top. Show the recipe for `.`. Running a command from the palette flashes its key in the status line (rehearsal). |
| **Toolbar buttons that rehearse keys** | Marking menus rehearse the expert gesture during novice use ([F/E] Kurtenbach & Buxton, unverified this session) | Buttons show `<kbd>X</kbd>` and `<kbd>U</kbd>` [code `ReconstructionEditorControls.tsx:117-144`] | Every button shows its key. A mouse click on a button flashes the key for about a second. |
| **Feedback on mouse use** | Audio feedback raised hotkey use to 66.6%; disabling the menu item raised it to 72.8% ([E] Grossman N=42) | — | Optional "you could press X" status hint after repeated mouse use of the same command; never a sound by default in a music app. **Needs user testing.** A delay penalty is a weak lever (59.1% vs 57.1% in Grossman's pilot) and should not be used. |
| **Menus of named criteria** | Blender `Shift+G` similar menu [SRC] | — | `Shift+G` and `Shift+V` popups list their letters, so the second key is learned by reading once. |

Avoid adding toolbar buttons for each new primitive. Cockburn et al.'s vocabulary-extension cost ([F] [ACM CSUR](https://www.springerprofessional.de/doi/10.1145/2659796)) falls on whatever must be found, so primitives belong in the strip, the menus and the palette. **Moderate.**

---

## 14. Customisable shortcuts and mouse modifiers

The registry is already the right foundation. It has one declarative list, "first matching spec wins", group-scoped workspaces, a repeat policy and permission gates [code `keyboardCommands.ts:390-687`]. On top of it:
1. **Keymap editor** generated from the registry. It needs conflict detection across scopes, storage by `event.code` for positional keys, export/import as JSON, and "reset to default". **Our judgement.**
2. **Mouse-modifier table per context:** note body, note edge, empty grid, keyboard ruler, time ruler, lane header, overview strip. Each cell (context × modifier × gesture) holds one action. REAPER's Preferences > Mouse Modifiers is the model, but that is [INF] (training knowledge; the Cockos pages could not be read this session). Ship one opinionated default, and put the editor behind "Advanced". REAPER's multi-item editability options are described as "hard to find" and need paired settings in opposite states ([PR] [Admiral Bumblebee](https://www.admiralbumblebee.com/music/2018/07/28/reaper-multitrack-midi-editing)). **Our judgement.**
3. **Named recipes as bindable commands.** A saved recipe ("bass candidates → keep dur ≥ ½ → assign Bass") becomes a palette command and can take a key. This answers the Dorico and Cubase requests for key-bindable filters ([PR] Steinberg forum thread titles) and Vim macros as visible, named recipes (Vim `q`/`@` [DOC]). **Needs user testing.**

---

## 15. Proposed default keymap

Everything in this table is **our judgement**. The principles behind it are evidence-backed (§1–§7); the specific keys are not. "Scope": **G** global (not while typing text), **R** roll or workspace focus, **S** Refine strip open, **V** review set active (a proposal or flag is the current item), **H** held quasimode. "Hand" assumes QWERTY with the right hand on the mouse.

| Key | Action | Scope | Rationale | Conflict resolved |
|---|---|---|---|---|
| `Space` | Play / pause in the current listening state | G | Tracker F7/F8 analogue; thumb | Space no longer re-presses a focused button (focus returns to roll) |
| `Shift+Space` | Play selection in context (about one bar pre-roll) | G | Tracker episodes are about a bar (1.84 s median [E]) | Replaces "Listen to: Selected notes" seek-and-play |
| `Esc` | Cascade: drag → popup/strip → latched audition → selection | G | One predictable "back out" | Unifies two different Escape meanings |
| `Ctrl+Z` / `Ctrl+Shift+Z` (`Ctrl+Y`) | Undo / redo, restoring selection and focused owner | G | 04 §4.4 | Undo can say what it undoes (labels) |
| `Ctrl+H` | History panel (labelled entries, checkpoints) | G | Blender `Ctrl+Alt+Z` undo history [SRC], moved off Ctrl+Alt for AltGr safety | — |
| `Ctrl+K` | Command palette with bindings | G | Exists [code] | — |
| `?` | Shortcut cheatsheet | G | Exists [code] | — |
| hold `Ctrl` | Key-label overlay (ExposeHK) | G | §13 | — |
| `Ctrl+S` | Save session | G | Exists [code] | — |
| click / drag | Select (replace); Shift add · Alt subtract · Shift+Alt intersect · Ctrl toggle | R | §5 | Ctrl no longer equals Shift; Alt no longer means "onset family" on double-click |
| double-click | Matched chord (with set modifiers) | R | Today's default chord [code] | Onset and release families move to `E` and `Shift+G` |
| hold `G` + drag | Lasso | H | Left hand; spring-loaded | Replaces latched `L` lasso |
| `←` `→` | Previous / next note, sounding it | R | Exists in reconstruction [code]; Melodyne arrow stepping [DOC] | Arrows never mutate (repair moves to Ctrl) |
| `↑` `↓` | Next higher / lower sounding note | R | Exists [code] | same |
| `Shift`+arrows | Extend selection | R | Exists [code] | Shift+←/→ no longer resizes notes |
| `E` / `Shift+E` | Grow / contract along the musical ladder | R | Dave's ladder [code `selectionLadder.ts`] | Ported to reconstruction |
| `Shift+G`, then `P` `C` `D` `V` `M` `O` `S` | Select similar: pitch, pitch class, duration, velocity band, matches, owner, source | R | Blender `Shift+G` [SRC] | — |
| `F` / `Alt+F` | Refine strip: keep / remove by test; letters `D P V R M O K H U`; `F` applies | R, S | Kakoune/Helix keep/remove [DOC] | Replaces `,` `.` keep short/long |
| `R` then digit (in strip) | Chord rank from bottom (Shift+digit from top) | S | §6 exception | — |
| `Ctrl+Enter` (in strip) | Save the strip's test as a live named selection | S | ParaView live vs frozen [DOC] | — |
| `Ctrl+A` | Select all selectable (reports off-screen count) | R | Exists; scope made visible | Hidden scope surprise |
| `Ctrl+Shift+A` | Invert within the visibility scope | R | Live 12 [DOC] | — |
| `Alt+←` / `Alt+→` | Selection history back / forward | R | Helix jumplist [DOC]; browser convention | Must `preventDefault` webview back |
| `Ctrl+B` | Save (bookmark) selection, named | R | Kakoune `Z`, Helix `Ctrl-s` [DOC] | — |
| `.` / `Shift+R` | Repeat last recipe on the current selection | R | Vim `.` [DOC]; Blender `Shift+R` [SRC] | `.` no longer "keep long" |
| `>` | Repeat recipe, advancing rank and owner | R | §8 | — |
| `Alt+.` | Repeat last document command only | R | Audacity repeat effect [DOC] | — |
| `1`–`9` | Assign the selection to owner n; with no selection, focus owner n | R | Studio Pro Transfer Notes [DOC]; SATB on 1–4 [S] (Nash-derived notes) | Unifies "assign voice" and "pick destination" |
| `` ` `` / `U` | Return to Unassigned | R | `` ` `` sits left of `1` ("owner 0"); `U` kept | `U` was right-hand only |
| `X` | Assign to the focused owner; accept the current proposal in a review set | R, V | Exists; accept = assign | — |
| hold `X` + click/drag | Rapid assign of touched unassigned notes | H | Sellen et al. [E] | Replaces latched Rapid `R` |
| `Shift+X` | Accept all in the confident group (one undo step) | V | V3 F1 "Accept all confident is one gesture" [doc via audit] | — |
| `[` / `]` | Focus previous / next owner | R | Exists in reconstruction | Brush size moves to `{` `}` / Alt+wheel |
| `N` / `Shift+N` | New owner / new owner from selection | R | Exists [code] | — |
| `M` / `S` | Mute / solo focused owner (persisted) | R | DAW convention | `S` meant nothing in separation |
| `Shift+M` / `Shift+S` | Clear all mutes / all solos | R | One-key reset for forgotten solos [INF] | — |
| `L` / `Shift+L` | Lock / unlock (confirm) selection | R | 04 §2.3 | `L` was latched lasso |
| tap / hold `A` | Hear selection only (latch / momentary) | R, H | Melodyne Alt-play [DOC]; Sellen [E] | Replaces `I` |
| tap / hold `Q` | Hear everything except selection | R, H | Undocumented elsewhere; Dave's `O` | Replaces `O` |
| tap / hold `C` | Compare: current ↔ original / checkpoint / variant / proposal | R, H | Lightroom `\` [PR]; Tony [DOC] | — |
| `Alt+A` / `Alt+B` | Edit side A / B (separation A/B) | R | Exists [code] | Unchanged |
| `P` | Propose: scoped re-solve of the selection with locks | R | Dave's `scopedResolve.ts` [code]; Cococo, ISSE [E] | `P` was latched pencil |
| `Tab` / `Shift+Tab` | Next / previous item in the active review set (auditions it) | R, V | Exists for flags [code]; VS Code skip model [DOC] | Unified across workspaces |
| `R` | Reject the current proposal (remembered) | V | V4 "A rejection is remembered" [doc via audit] | `R` was rapid toggle |
| `I` | Inspector (details, candidates, key confirmation) | R | Details on demand [F] | `I` was audition |
| `T` | Annotate / tag | R | Secondary notation [F] | `T` voice threads → `Shift+V` |
| `Ctrl+↑` / `Ctrl+↓` | Transpose a semitone | R | Content edits need Ctrl (§5) | Bare arrows in repair mode |
| `Ctrl+Shift+↑` / `Ctrl+Shift+↓` | Transpose an octave | R | Octave errors common in audio-to-MIDI [INF] | — |
| `Ctrl+←` / `Ctrl+→` | Nudge onset by grid | R | §5 | Bare arrows in repair mode |
| `Ctrl+Shift+←` / `Ctrl+Shift+→` | Shorten / lengthen | R | Mirrors repair's Shift+←/→ with Ctrl | Shift+arrows now extend selection |
| `Delete` / `Backspace` | Delete selected notes (labelled undo) | R | Universal | Same as repair today |
| hold `D` + drag | Draw notes | H | Live hold-key modes [DOC]; Sellen [E] | Latched pencil |
| hold `B` + drag | Brush ownership into the focused owner; `{` `}` size | H | Dave's brush, spring-loaded | Latched brush; `[` `]` freed |
| `Ctrl+E` | Split note at pointer (or playhead) | R | Live `Ctrl/Cmd+E` [DOC] | — |
| `Ctrl+J` | Join same-pitch fragments | R | Live `Ctrl/Cmd+J` [DOC] | — |
| `Ctrl+0` | Mark / unmark as artefact | R | Live `0` deactivate [DOC] | Must `preventDefault` webview zoom reset |
| `Ctrl+G` | Group selection (linked occurrences) | R | Bellingham linked blocks [S] | — |
| `Ctrl+Shift+K` | Checkpoint | R | §11 | — |
| `V` / `Shift+V` | Cycle visibility / view-toggles popup (arpeggios, threads, heatmap, colour mode) | R | Exists (`V`) | Absorbs separation's `A`, `T`, `H` |
| `H` / `Shift+H` / `Alt+H` | Hide selected / hide unselected / reveal all (hidden still sound and stay selected) | R | Blender [SRC] | `H` heatmap → `Shift+V` |
| `=` `+` / `-` / `0` | Time zoom in / out / fit | R | Exists [code] | — |
| `Alt+=` / `Alt+-` / `Alt+0` | Pitch zoom in / out / fit | R | Pitch had no keys (audit Q1) | — |
| tap `Z` / `Shift+Z` / hold `Z` + drag | Zoom to selection / previous zoom / zoom to region | R, H | Live `Z` [DOC]; Melodyne previous zoom [DOC]; FL zoom tool [DOC] | — |
| `PageUp` / `PageDown` | Page time | R | Exists [code] | — |
| `Shift+PageUp` / `Shift+PageDown` | Page pitch (6 semitones, as the current buttons) | R | Pitch had no keys | — |
| `Home` | Centre on playhead | R | Exists [code] | — |

Unbound and kept free on purpose: `O`, `Y`, `J`, `K`, `W`, `,`, `/` (isolate, a candidate for Blender-style local view [SRC]), and every `Ctrl+Alt` chord (AltGr risk).

---

## 16. Evaluating whether any of this makes musicians faster

Every timing in the repo and in the prior research is either simulated (V3 P2 gesture counts) or assumed (commercial), and all manual acceptance items are pending ([doc] audit Q4/Q5). The commercial study's cheapest falsifier is Dave timing himself on demo tasks ([doc via audit] `midi-reconstruction-commercial/04-workflow-maps.md:103`). The instrumentation below makes that and any later musician study cheap. The protocol itself is in `11-usability-testing-protocol.md`.

### 16.1 Measures

| Measure | Operational definition | How collected | Reference point | Strength of the method |
|---|---|---|---|---|
| **Task completion time** | Time from the first event after task start to the first state in which the task's ownership target is met, checked against a reference assignment (Dave's own answer key per demo piece) | In-app log + answer key | Tony authors measured minutes of work per minute of music ([E] slides: about 10 min per minute of singing in another project, [Tony slides](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf)); do not cite Tony 2015 figures, which were not obtained | Moderate |
| **Interaction counts (KLM-style)** | Counts of K (keystrokes, holds counted once), P (pointings), B (clicks), D (drags), H (hand moves between devices), M (mental preparation), per task; also V3's weighted gesture cost (click 1, lasso 3, brush stroke 2 [doc via audit `v3/09-musician-benefit-protocol.md`]) | Log; H inferred from alternation of key and pointer events | Card, Moran & Newell's operator times can turn counts into seconds; values not quoted here because they were not verified this session [F] | Moderate (predictive, not observed) |
| **Error recovery cost** | For each undo: time and events from the erroneous command to the restored state, *including* re-selection | Log (undo plus the following selection events) | Today undo does not restore selection, so this captures the re-select cost directly | Moderate |
| **Mode-error count** | A command undone, or immediately reversed, within 5 s, whose effect depended on a latched state (focused owner, latched audition, visibility, any latched tool), plus "silent" keypresses swallowed by focus (key events resolved to no command while a non-text control had focus) | Log | Sellen et al. defined mode errors by observed slips [E] | Moderate |
| **Hotkey proportion** | Share of command invocations by key vs pointer vs palette, per command, per session | Log (input route) | Grossman control 28.9%; ExposeHK 94% [E] | Strong (directly comparable measure) |
| **Learning curve** | Task time over repetitions, fitted as T_n = T_1 · n^(−α) (power law of practice; Newell & Rosenbloom 1981 [F], unverified this session) | Repeated equivalent tasks across sessions | Compare α between conditions; watch for the "performance dip" when switching modality (Scarr et al. [F], unverified this session) | Moderate |
| **Edit–audition cadence** (Nash & Blackwell replication) | **Editing episode**: time from the end of one audition to the start of the next. **Edits per audition**: document commands in that episode. **Data changes per audition**: notes whose claim or content changed. **Audition length**: duration of each audition event. Medians and modes per participant. | Log | Experts 13.2 s / 2.36 edits / 4.00 changes; novices 67.2 s / 5.44 / 5.70; tracker playback median 1.84 s [E] | **Strong** (an established measure from the closest domain) |
| **Latency** | Key event timestamp → first audio callback containing the audition; input → next painted frame | In-app performance marks | §10 budgets | Strong (objective) |
| **Subjective flow and notation fit** | Nash's 16-item CDN questionnaire and flow survey, compared with his sequencer and tracker profiles ([F/E] [TENOR 2015](https://uwe-repository.worktribe.com/OutputFile/834139)) | Post-session questionnaire | n=245 sequencer survey | Moderate |
| **Creativity support** | Creativity Support Index, especially Exploration and Results Worth Effort ([E] Cherry & Latulipe 2014, details unverified this session) | Post-session | — | Moderate |
| **Workload** | NASA-TLX, especially frustration and effort, because faster can mean more stressed (Mark et al. [E]) | Post-session | — | Moderate |

### 16.2 Operator counts for three chains from 04 §3

These are illustrative design estimates, not measurements. Chain 1 assumes 16 three-note chords remaining after the length filter.

| Chain | Today (current build) | Proposed |
|---|---|---|
| 1 Bass from a texture | D (marquee) · P+B Split by length · D slider · P+B Keep long · **32 × (P+B with Alt)** to drop non-bass notes · P+B destination · H · K (`X`): **≈ 35 pointer actions, 1–2 H** | D (marquee) · K `F` `D` · D handle · K `F` `E` `F` `R` `1` `F` `Shift+Space` `4`: **2 drags, 11 keys, 0 H** |
| 2 Same recipe on the next passage | Repeat all of chain 1 (selection cleared, no repeat) | D · K `.` : **1 drag, 1 key** |
| 7 Review m matches of a riff | D · P+B Find similar · per match: P+B result · P+B Audition · P+B Extract or Reject: **≈ 3m + 2 pointer actions** | D · K `Shift+G` `M` · per match: K `Tab` (auditions) + K `X` or `R` · K `Shift+X` for the confident group: **1 drag, ≈ 2m + 3 keys, 0 H** |

The differences come from three features that do not exist today: chord-rank refinement, recipe repeat and keyboard review. They are therefore predictions about the proposed design, not about the current one. **Needs user testing.**

### 16.3 Instrumentation: local, opt-in, content-free

| Principle | Detail |
|---|---|
| Off by default; opt-in per session | A visible "Recording interaction log" chip whenever it is on; one click to stop and delete. |
| Local only | Append-only JSON Lines file in the app data folder. Nothing is transmitted. Export is a manual "Export log for study" action that shows the file before saving. |
| No musical content, no file names | Log note counts and operand types, never pitches, timings of notes, track names, file names or paths. Session id = random UUID per log. |
| Monotonic timestamps | `performance.now()`-style ms since log start; wall clock only in the header. |
| Retention | User-chosen; default delete after export or after 30 days (our judgement). |

**Event schema (one line per event):**
```
{ t, kind: "cmd" | "select" | "audition-start" | "audition-stop" | "undo" | "redo"
          | "focus" | "key-unresolved" | "mode" | "latency" | "task-mark",
  cmd?: commandId, route?: "key" | "pointer" | "palette" | "toolbar" | "hold",
  scope?: "roll" | "strip" | "list" | "popup",
  operand?: "note" | "sel" | "chord" | "phrase" | "owner" | "time" | "pitch" | "relation",
  n?: noteCount, changed?: notesChanged,
  latched?: { audition, visibility, focusedOwnerIndex, compare },
  latencyMs?: number, audioLatencyMs?: number }
```

From this, the edit–audition cadence (episodes between `audition-start` events), hotkey proportion (`route`), mode errors (`undo` within 5 s of a `cmd` while `latched` was non-default; `key-unresolved` with `scope` ≠ text) and latency distributions can all be computed offline. **Our judgement**; the measure definitions follow Nash & Blackwell [E].

### 16.4 Order of evaluation

1. **Dave alone, now.** Time four demo tasks on the current build with logging on. This is the commercial study's falsifier and gives a baseline cadence. It is cheap, and it fixes nothing on its own.
2. **Before and after single changes.** Focus hand-back (§3), selection kept after commit, and hold-`X` instead of latched Rapid can each be measured with mode-error and recovery counts in a few sessions. These are the changes the code reading says matter now.
3. **5–8 musicians, within-subject**, following V3's H1 protocol and `11-usability-testing-protocol.md`, with the CDN/flow questionnaire, CSI and NASA-TLX, and the logged cadence compared with Nash & Blackwell's expert and novice medians.

---

## Conclusion

The research does not show that any particular keymap is right. It shows that the gap between novice and expert speed is mostly a gap in how often a musician can hear what they just did, and in whether the fast path is visible. Dave's code already has the hard parts: one command registry, single-key verbs, and live, in-place audition filtering. What blocks experts are small, fixable frictions. Focus is lost to native controls. The busiest keys sit under the mouse hand. Latched modes make clicks commit. Modifiers and keys mean different things in different places. Audition start grows with piece size. Each of these can be measured with the in-app log before and after the change. The edit–audition interval gives a direct way to check whether the editor behaves like a tracker in an expert's hands or like a sequencer in a novice's.
