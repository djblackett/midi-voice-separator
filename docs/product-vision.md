# Product vision

## Purpose and originating workflow

MIDI Voice Separator originated from a composer's practical workflow for reconstructing editable
musical parts from imperfect transcriptions of audio arrangements:

1. Experiment with alternative arrangements of original compositions using tools such as Suno.
2. Obtain the resulting audio.
3. Generate an initial MIDI transcription using Melodyne or another suitable transcription engine.
4. Correct missed notes, spurious harmonics, timing errors and other transcription deficiencies.
5. Extract coherent, independently editable musical parts.
6. Export those parts into a DAW, where the composer retains full creative control.

The project succeeds if it makes this workflow substantially easier, faster and less frustrating
for the composer, regardless of commercial adoption or whether automatic voice separation reaches
state-of-the-art accuracy. A sufficiently mature manual workflow is itself a successful product.
Pattern discovery, automatic separation, symbolic music analysis and acoustic refinement are valuable
enhancements that can be developed incrementally as their practical benefits become clear.

## Development principles

- Assist musical judgment and preserve the musician's authority over note content and part ownership.
- Prioritize responsive navigation, reliable editing, easy auditioning and reversible operations.
- Preserve musical information, including expressive timing and the ability to inspect and recover
  original observations. Export independently editable parts reliably.
- Prefer automation that eliminates repetitive work, offers inspectable proposals and respects
  confirmed corrections. Let the musician decline or revise suggestions.
- Keep the manual workflow usable independently of unresolved research questions.
- Evaluate features through practical reconstruction tasks, including completion time, correction
  effort, listening and inspection, control over the result and export fidelity. Algorithmic
  benchmarks provide complementary evidence for proposed automation.

## Priorities and research

The [development roadmap](research/DEVELOPMENT-ROADMAP.md) translates this vision into priorities.
Essential workflow capabilities and their acceptance come first, followed by enhancements that
address observed friction. Optional automation should earn its place through musician benefit and
appropriate evidence. Longer-term research retains its own experimental goals and integration gates.
Commercial validation is independent of the composer's ability to use the application successfully.

Consult this vision and the [research index](research/README.md) when planning significant features.
Use the research record to choose and evaluate techniques while continuing to improve everyday usability.
