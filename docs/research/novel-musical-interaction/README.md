# Beyond the piano roll

**An interaction study for MIDI Voice Separator · 1 January 2027**

## Executive summary

Imagine two players crossing in the middle of a phrase. You can hear exactly how the lead should end. You cannot yet say who played the fourth note. Why must you settle that question before shaping the ending?

**Let the musician try an action against several readings of the same passage. Show where the action would actually differ.** If every reading produces exactly the same valid edit, the musician can approve it and leave the interpretation open. If they disagree, take the musician to the smallest useful comparison, play it with its surroundings, and offer a way to change the question. This makes the cost of ambiguity depend on what the musician is doing.

[Open the eight-attack demonstration](crossing.html) locally in a browser. Compare the two full mixes, then the isolated leads. Change the requested emphasis from the ending to the entire line. The same ambiguous music now requires a decision. The diagram works silently. This is a self-contained study with two authored readings, no recognition, saving or application integration. Git hosting may display source instead of running the file.

Three implications for everyday work follow.

- **Keep the piano roll as the place to check a claim.** A relationship view earns its space when it makes distant events comparable or lets the musician describe a change more precisely. A single wrong pitch is still a good job for an arrow key.
- **Separate finding a relationship from granting permission to use it.** A repeated accompaniment might share a wrong third, a different swing and a deliberately altered cadence. Finding all four occurrences licenses no edit. A preview should state exactly which property transfers and which differences survive.
- **Measure the effort of disagreeing.** A system that is quick to accept and laborious to contradict may cause more harm than a manual tool. Include music with no correct suggestion, count time spent checking and repairing, and test whether the musician can predict what will survive export.

Start with a fair comparison of short, matched listening excerpts against existing loop and selection controls. In parallel on paper, see if people understand why the ending can be edited while the line is unresolved. Defer any broader inference work until the observed obstacle is finding good alternatives.

## Reading paths

| Question                                                      | Chapter                                                                                                         |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| What does a note editor make expensive, and when does it win? | [1 · Intention, effort and expert practice](01-interaction.md)                                                  |
| What has been tried in music and elsewhere?                   | [2 · Research and annotated sources](02-precedents.md)                                                          |
| What could I actually do with a doubtful part?                | [3 · Listen, teach and postpone a decision](03-readings.md)                                                     |
| How could I compose or repair using relationships?            | [4 · Edit a family, a rhythm or a constraint](04-transformations.md)                                            |
| How do the gestures fit together on screen?                   | [5 · Annotated wireframes and passage walkthrough](05-workbench.md) and the [interactive figure](crossing.html) |
| Which mechanisms already exist?                               | [6 · Code and evidence audit](06-feasibility.md)                                                                |
| Which ideas merit trials and what would disprove them?        | [7 · Ranking, six protocols and prototype sequence](07-trials.md)                                               |
| Where might this lead and where should it stop?               | [8 · Product choices, negative findings and open questions](08-directions.md)                                   |

## Scope and evidence

The six designs are proposals. A documented feature, a published study, an archived experiment, a worked deduction and a prediction about musicians each have different evidential weight. The [source review](02-precedents.md) explains the transfers. The [audit](06-feasibility.md) identifies the checkout and implementation boundaries. The [trials](07-trials.md) are plans. No musicians were recruited, no private transcription was examined and no historical benchmark was rerun. All passage data here are original synthetic illustrations. Action counts, value scores and trial thresholds are design estimates.

This package supplements the [interaction study](../music-interaction-research/README.md), [visualization study](../music-visualization-research/README.md) and [symbolic experiments](../symbolic-music-engine-research/README.md). It makes no priority change to the [development roadmap](../DEVELOPMENT-ROADMAP.md). A successful reconstruction and verified parts export remain the practical tests in the [product vision](../../product-vision.md).
