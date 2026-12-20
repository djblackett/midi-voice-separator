# 5 · Musical challenge taxonomy

First pass, 2026-12-19. This extends, rather than replaces, the repository's "Counterexamples that should shape the
model" table (README at `5848df6`). Each row says why conventional link-cost separators fail, what information could
resolve the case, whether MIDI alone carries it, which mechanism could use it, and how to measure success.
"Repo" names an existing module at `5848df6`; "new" marks a proposal from this research.

## 5.1 Four targets that must not be conflated

| Target | Defined by | Same notes can differ when… | Measurement |
| --- | --- | --- | --- |
| Compositional voice | the composer's part writing | a part divides (divisi), a melody passes between parts | notated-voice corpora |
| Notated voice | an editor's engraving choices | voices merge on a staff, rests are omitted, cross-staff writing | score corpora; engraving datasets |
| Perceptual stream | listeners' grouping | fast alternation splits one part; doubling fuses two | listening experiments only |
| Practical MIDI track | what an editor wants to export | a "line" is useful even if no listener hears it as one | task-based user studies |

A result on one target is not evidence for another. Experiment A measures the second.

## 5.2 Taxonomy

| # | Category | Why local continuity fails | Disambiguating information | In MIDI alone? | Mechanism (repo / new) | Measure of success |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Voice crossing** | nearest-pitch continuation swaps the voices at the crossing | contour continuation beyond the crossing, rhythm identity, motif identity | yes (rhythm, contour); timbre no | Global beam can reach it; Contig cannot inside a contig (repo); 2-step momentum term, rhythm-match term (new) | link F1 on crossing strata; crossing count error |
| 2 | **Temporary convergence / unison** | two notes collapse to one MIDI event; links into and out of it are unknowable | which note continues which (before/after), duration | partly: identical events lose identity | mask indistinguishable events (repo); allow one note in two voices (Gray & Bunescu 2020 do) (new) | scored with explicit equivalence classes |
| 3 | **Shared register** | pitch proximity gives near-ties | rhythm identity, onset regularity, motif | yes | rhythm/figure evidence M3 (repo); pairwise rhythm-similarity link feature (new) | contested-link accuracy |
| 4 | **Compound melody** | one source line alternates between registers; cost splits it | tempo vs pitch-distance fission threshold, notated part | timing yes; intent no | two task profiles: source chain vs perceptual streams (repo); tempo-aware gap/pitch trade-off (new) | report both targets separately |
| 5 | **Arpeggiated harmony** | each note can continue any of several | cycle period, harmony span | yes | pitch-class cycles M3 (repo) | cycle precision/recall; downstream link F1 |
| 6 | **Alberti bass / accompaniment figures** | the figure interleaves two "voices" a listener may hear as one | cycle + bass role | yes | cycles + role scores M6 (repo, planned) | role F1; link F1 |
| 7 | **Sustained pedal** | long note overlaps everything; later attacks look like a new voice | low-register occupancy, duration | yes | pedal hypothesis M4 (repo) | pedal detection F1; link F1 around pedals |
| 8 | **Imitation, fugue, canon** | entries begin in a register another voice just left | subject identity, entry order, rest before entry | yes | figure recurrence M3; entry heuristics à la de Valk & Weyde 2018 (new) | entry accuracy; WTC benchmark |
| 9 | **Suspension and delayed resolution** | the tied/held note's continuation is a step down later | harmonic boundary, step resolution | yes | resolution triples M4 (repo) | resolution-link precision ≥ 85% (repo gate) |
| 10 | **Voices that disappear and re-enter** | gap cost saturates; nearest free voice is taken | register memory, rest length, motif at re-entry | yes | long-gap recall gap in M2 (repo, open); per-voice register model (new) | re-entry link recall vs rest length |
| 11 | **Chordal textures with changing internal voices** | parallel pitch order is assumed | voice-leading economy across the progression | yes | Contig pitch order (repo); min-cost matching between consecutive sonorities (new) | inner-voice link F1 |
| 12 | **Chromatic harmony, remote modulation** | key evidence wrong or neutral | local key with neutral state | yes | neutral key state M4 (repo) | no assignment change when key support is low |
| 13 | **Romantic keyboard textures** | melody embedded in accompaniment, chords within a voice | salience, duration, top-line, figure | partly (velocity) | outside monophonic domain; polyphonic-voice models (Foscarin et al. 2024) | homophonic voice F1 |
| 14 | **Jazz voicings, extended harmony** | template dictionary too small; drop-2 voicings swap inner voices | voice-leading economy, guide-tone lines | yes | larger dictionaries only with evidence (repo says so) | inner-voice link F1 on jazz material |
| 15 | **Pedal sustain / overlapping MIDI** | key-up times do not reflect heard ends; overlaps break monophony | CC64 (not parsed), onset grid | sustain pedal not represented in repo DTOs | parse CC64 into an observation flag (new) | link F1 on performed vs score timing (ASAP) |
| 16 | **Genuinely ambiguous passages** | any single answer is wrong for some listener | none — ambiguity is the answer | — | show alternatives (repo M9); k-best covers (new) | agreement with each annotator; abstention value |
| 17 | **Tracker channel stealing, echo, doubling** (chip-specific) | channel continuity points the wrong way | routing exceptions, echo delay/attenuation | partly (velocity, fixed lag) | constraint layer (repo); echo detector by fixed lag + velocity ratio (new) | known-source link F1 on chip material |

## 5.3 What Experiment A says about the taxonomy

The difference between chorales (≈98) and Renaissance polyphony (≈83) in the collapsed view is driven mainly by rows
1, 2, 8 and 10: crossings, unisons, staggered entries and rests. Chorales are mostly rows 11 and 9. The next
experiment (A2/A4) will attribute the residual errors to these rows by local context (crossing within ±1 beat, unison
neighbour, rest > 1 quarter before the target note, entry after > 2 bars).
