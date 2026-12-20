# V4 · 06 Algorithm recommendations

Each recommendation is backed by a measured result. "Do" items are supported on held-out data. "Do not" items failed
on held-out data, on dev data, or both.

## Do

1. **Generate hypotheses broadly, accept them narrowly.**
   - Baselines and pattern alignment are cheap proposal generators: about 900 hypotheses for a 40 s excerpt in
     2–3 s of Python.
   - Their raw precision is low. Pattern consensus deletes were 36% correct on Basic Pitch, guarded and held-out;
     inserts were 1–4%.
   - Treat them as candidates, never as corrections.

2. **Verify each candidate with evidence that does not come from the matcher.**
   - Local audio around the hypothesis is the most valuable such evidence: salience at the pitch, salience at the
     alternatives (the other octave, the lower note whose harmonic it might be), odd-harmonic "own" evidence, and
     onset gain.
   - Octave fixes went from 0% to 63.6% recall at 90% precision on held-out synth.

3. **Keep two separate confidences and show both.**
   - *Relatedness*: are these passages the same figure? V3's M5c chance check, in "about k chance matches in this
     piece" form.
   - *Error*: is this difference a mistake? The verifier's score.
   - A maximal relatedness still means only 25–39% error precision. Never derive one from the other.

4. **Use a musician-confirmed occurrence, but as a better reference, not as permission.**
   - Confirmed repair doubled precision over consensus on every subset (64% vs 28% on held-out synth).
   - It is the most persuasive source of wrong changes on deliberate variations: 377 on clean held-out synth.
   - Its proposals must go through the same verifier and the same variation checks as any other.

5. **Start with three repair kinds only:**
   - *delete* of ghosts and transients, verified by audio;
   - *octave*, verified by audio;
   - *merge* of same-pitch fragments with a gap under 40 ms, verified by context.

   Exclude duplicate deletion (B6) unless the objective is single-channel performance MIDI and the user has said so.

6. **Use a review queue with two cut-offs and allow it to be empty.**
   - At most k suggestions per section, and only those above an absolute threshold.
   - Top-5-per-piece precision on corrupted held-out material was 83–100%.
   - With a rank cut-off alone, every item on a clean piece would be wrong.

7. **Calibrate per material, not once.**
   - A threshold set on dev for 90% precision gave 75% on new Basic Pitch pieces and 36% on corrupted real pieces.
   - Display rank and evidence ("the energy at this pitch is explained by the C below") rather than a percentage,
     and let a musician's accept and reject decisions recalibrate the threshold within a project.

8. **Fix overlap in the separator, not in the notes.**
   - For automatic separation, V2's tail trim added 0.17–0.38 link F1. Perfect repair of every error category moved
     it by −0.05 to +0.04.
   - The T2 timing-consistent cover and the soft overlap rule from V2 are the right place for this.

## Do not

1. **Do not auto-apply repairs to imported MIDI.** At a cost ratio of 5:1, automatic audio-assisted deletion lost
   on every real-music subset ([05](05-results.md) §7).

2. **Do not retime toward a grid or toward another occurrence as a "repair".**
   - Every retime proposal in V4 was wrong. Below 50 ms they undo expressive timing; above it no labelled errors
     existed.
   - Quantisation is a score-objective action the user takes explicitly.

3. **Do not insert notes from pattern consensus or inpainting** in a repair feature.
   - Insert precision never exceeded a few percent, and audio salience at a proposed pitch is confounded by lower
     notes' harmonics.
   - If inserts are offered at all, offer them as "this occurrence lacks a note the others have", shown as an
     alignment, with no proposed note.

4. **Do not use DAW-style clean-up (minimum length, gap joining) as default preprocessing.** On Basic Pitch output
   it cut note F1 from 0.786 to 0.644 and QBE recall from 0.94 to 0.65. On clean input it created 1,266 errors.

5. **Do not multiply match confidence into repair confidence.** S × match was no better than S alone.

6. **Do not tune detectors on random (MDTK-style) corruption alone.**
   - The design-family results, where B7-ghost matches the injected overtone shape, were far better than results on
     Basic Pitch output.
   - Held-out families and real transcriptions are the test.

## Algorithm sketch: the verifier

```
for each hypothesis h (kind, targets, proposed values, source):
    if any target is owned by a musician-confirmed track: mark "protected", do not suggest
    S = pattern support, relatedness (from M5c), match   # shown, not multiplied
    H = local symbolic context (pitch-class weight, overtone relation, duration, register gap)
    A = local audio probe at the hypothesis only (kinds: delete, octave, merge; skipped for others)
    p = logistic_kind(source, S, H, A)                    # per kind, recalibrated per project
    suggest if p >= threshold_kind and rank within section <= k
    record evidence strings for display
```

For the audio probe, compute a constant-Q slice (Q ≈ 17, 2–6 frequencies, a 40–250 ms window) per suspicious
region once and cache it. V4's direct-DFT probes read each audio sample 30–45 times, and caching should remove most
of that (not measured).
