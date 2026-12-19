import {
  FIGURE_KIND_NAMES,
  FIGURE_READING_NAMES,
  MOTION_NAMES,
  REJECTION_NAMES,
  bassName,
  chordDescription,
  chordName,
  formatCount,
  functionName,
  keyName,
  maskNames,
  pitchClassName,
  signedSemitones,
} from "./analysisFormat";
import {
  UNCERTAINTY_NAMES,
  noteIdsAt,
  structureId,
  type AnalysisModel,
  type StructureRef,
} from "./analysisModel";
import type { ChordCandidate, KeyFit, WitnessList } from "./analysisTypes";

export interface InspectorFact {
  readonly label: string;
  readonly value: string;
}

export interface NoteGroup {
  readonly label: string;
  readonly noteIds: readonly string[];
  /** More notes matched than are listed (witness lists are capped). */
  readonly total: number;
}

export interface CompetingReading {
  readonly label: string;
  readonly detail: string;
}

/** The pitch-class masks whose witnesses the inspector asks the engine for. */
export interface WitnessRequest {
  readonly start: number;
  readonly end: number;
  readonly masks: readonly number[];
}

export interface WitnessResult {
  readonly support: WitnessList | null;
  readonly contrary: WitnessList | null;
}

export interface InspectorView {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly startTick: number;
  readonly endTick: number;
  /** Read directly from the notes. */
  readonly observed: readonly InspectorFact[];
  /** What the engine concluded from them. Hypotheses, not facts. */
  readonly inferred: readonly InspectorFact[];
  /** Ordinal diagnostics from a bounded search. Not probabilities. */
  readonly scores: readonly InspectorFact[];
  readonly supporting: readonly NoteGroup[];
  readonly contrary: readonly NoteGroup[];
  readonly contraryNotes: readonly string[];
  readonly competing: readonly CompetingReading[];
  readonly caveats: readonly string[];
  /** Present when the engine can list the notes behind a chord reading. */
  readonly witnessRequest: WitnessRequest | null;
}

export const SCORE_CAVEAT =
  "Scores are ordinal ranking units from a bounded search over a few hypotheses. They are not probabilities, are not calibrated, and cannot be compared between different kinds of structure.";

function witnessGroup(
  model: AnalysisModel,
  label: string,
  list: WitnessList | null,
): NoteGroup | null {
  if (!list) {
    return null;
  }
  return {
    label,
    noteIds: noteIdsAt(
      model,
      list.witnesses.map((witness) => witness.note),
    ),
    total: list.total,
  };
}

function candidateLine(candidate: ChordCandidate): string {
  return `${chordName(candidate.chord)} · value ${candidate.value} · supports ${maskNames(candidate.support)} · contradicted by ${maskNames(candidate.contrary)} · missing ${maskNames(candidate.missing)}`;
}

function keyFitLine(fit: KeyFit): string {
  return `${keyName(fit.key)} · score ${fit.score}${fit.outside ? ` · outside tones ${maskNames(fit.outside)}` : ""}`;
}

export function buildInspectorView(
  model: AnalysisModel,
  ref: StructureRef,
  witnesses: WitnessResult | null = null,
): InspectorView | null {
  const id = structureId(ref);
  switch (ref.kind) {
    case "chord": {
      const item = model.chords.items.find((candidate) => candidate.index === ref.index);
      if (!item) {
        return null;
      }
      const s = item.segment;
      const selected = s.selected;
      const supporting = witnessGroup(
        model,
        "Notes that sound the chord's tones",
        witnesses?.support ?? null,
      );
      const contrary = witnessGroup(
        model,
        "Notes that sound tones outside the chord",
        witnesses?.contrary ?? null,
      );
      return {
        id,
        title: selected.chord ? chordName(selected.chord) : "No chord reading",
        subtitle: selected.chord
          ? `${chordDescription(selected.chord)}${s.ambiguous ? " · ambiguous" : ""}`
          : s.heard === 0
            ? "Silence"
            : "Notes sound, but no chord explains them",
        startTick: s.start,
        endTick: s.end,
        observed: [
          { label: "Pitch classes sounding", value: maskNames(s.heard) },
          {
            label: "Lowest sounding class",
            value: s.lowestClass === null ? "none" : pitchClassName(s.lowestClass),
          },
          ...(s.pedal === null ? [] : [{ label: "Held bass", value: `MIDI ${s.pedal}` }]),
        ],
        inferred: [
          { label: "Chord", value: chordDescription(selected.chord) },
          { label: "Bass reading", value: bassName(selected.bass) },
          ...(s.function
            ? [{ label: "Function in the local key", value: functionName(s.function) }]
            : []),
          { label: "Tones the span supports", value: maskNames(selected.support) },
          { label: "Tones the chord lacks", value: maskNames(selected.missing) },
        ],
        scores: [
          { label: "Chord value", value: String(selected.value) },
          { label: "Template fit", value: String(selected.fit) },
          { label: "Bass adjustment", value: String(selected.bassDelta) },
          { label: "Key adjustment", value: String(selected.keyDelta) },
          {
            label: "Margin over best rival",
            value: s.margin === null ? "no rival" : String(s.margin),
          },
          { label: "Path change cost", value: String(s.delta) },
        ],
        supporting: supporting ? [supporting] : [],
        contrary: contrary ? [contrary] : [],
        contraryNotes: [],
        competing: [
          ...s.alternatives.map((candidate) => ({
            label: candidate.chord ? chordName(candidate.chord) : "No chord",
            detail: candidateLine(candidate),
          })),
          ...s.rivalPaths
            .map((chord, i) => ({ chord, i }))
            .filter(({ chord }) => chord && chord.root !== selected.chord?.root)
            .map(({ chord, i }) => ({
              label: `${chordName(chord)} (alternative path ${i + 2})`,
              detail: "Another complete path the beam kept reads this span differently.",
            })),
        ],
        caveats: [
          s.ambiguous
            ? "A rival reading is within the ambiguity margin, so the chord is not used for function labels."
            : "No rival came within the ambiguity margin, which says nothing about whether the reading is musically right.",
          SCORE_CAVEAT,
        ],
        witnessRequest: {
          start: s.start,
          end: s.end,
          masks: [selected.support, selected.contrary],
        },
      };
    }
    case "centre": {
      const item = model.centres.items.find((candidate) => candidate.index === ref.index);
      if (!item) {
        return null;
      }
      const c = item.centre;
      const supporting = witnessGroup(
        model,
        "Notes sounding the proposed tonic",
        witnesses?.support ?? null,
      );
      const contrary = witnessGroup(
        model,
        "Notes outside the proposed key profile",
        witnesses?.contrary ?? null,
      );
      return {
        id,
        title: c.selected.key ? keyName(c.selected.key) : "No tonal centre",
        subtitle: c.ambiguous ? "Local key · ambiguous" : "Local key",
        startTick: c.start,
        endTick: c.end,
        observed: [
          { label: "Ticks the tonic class sounds", value: formatCount(c.selected.tonicTicks) },
          { label: "Ticks the tonic class is lowest", value: formatCount(c.selected.bassTicks) },
        ],
        inferred: [
          { label: "Key", value: keyName(c.selected.key) },
          { label: "Pitch classes outside the key", value: maskNames(c.selected.outside) },
        ],
        scores: [{ label: "Key profile score", value: String(c.selected.score) }],
        supporting: supporting ? [supporting] : [],
        contrary: contrary ? [contrary] : [],
        contraryNotes: [],
        competing: c.alternatives.map((fit) => ({
          label: keyName(fit.key),
          detail: keyFitLine(fit),
        })),
        caveats: [
          c.ambiguous
            ? "A rival key came within the ambiguity margin; chords here are not given a function."
            : "This is the best of a small set of 24 major/minor profiles and a neutral reading. Modal and chromatic passages are not modelled.",
          SCORE_CAVEAT,
        ],
        witnessRequest: c.selected.key
          ? { start: c.start, end: c.end, masks: [1 << c.selected.key.tonic, c.selected.outside] }
          : null,
      };
    }
    case "modulation": {
      const item = model.modulations.find((candidate) => candidate.index === ref.index);
      if (!item) {
        return null;
      }
      const m = item.modulation;
      const proposed = witnessGroup(
        model,
        "Proposed new tonic notes in the change window",
        witnesses?.support ?? null,
      );
      const previous = witnessGroup(
        model,
        "Previous tonic notes in the change window",
        witnesses?.contrary ?? null,
      );
      return {
        id,
        title: `${keyName(m.from)} → ${keyName(m.to)}`,
        subtitle: "Possible modulation",
        startTick: m.interval[0],
        endTick: m.interval[1],
        observed: [
          { label: "Inspection window", value: `ticks ${m.interval[0]}–${m.interval[1]}` },
        ],
        inferred: [
          { label: "Change", value: `from ${keyName(m.from)} to ${keyName(m.to)}` },
          { label: "Approximate tick", value: formatCount(m.tick) },
        ],
        scores: [{ label: "Gain over extending the old key", value: String(m.gain) }],
        supporting: [proposed, previous].filter((group) => group !== null),
        contrary: [],
        contraryNotes: [],
        competing: [
          {
            label: "Continue the previous key",
            detail: "The gain compares this change with extending the previous centre.",
          },
        ],
        caveats: [
          "The window is a fixed one-quarter allowance either side, not a statistical interval. Tonic witnesses show sounding notes in this window, not proof of a modulation.",
          SCORE_CAVEAT,
        ],
        witnessRequest: {
          start: m.interval[0],
          end: m.interval[1],
          masks: [1 << m.to.tonic, 1 << m.from.tonic],
        },
      };
    }
    case "figure": {
      const figure =
        model.report.figures.status === "complete"
          ? model.report.figures.value.figures[ref.index]
          : undefined;
      const occurrence = figure?.occurrences[ref.occurrence];
      if (!figure || !occurrence) {
        return null;
      }
      const noteIds = noteIdsAt(model, occurrence.notes);
      const allNoteIds = noteIdsAt(
        model,
        figure.occurrences.flatMap((o) => o.notes),
      );
      const evidence = figure.evidence;
      const observed: InspectorFact[] = [
        { label: "Notes in this occurrence", value: String(occurrence.notes.length) },
        { label: "Occurrences of the figure", value: String(figure.occurrences.length) },
        {
          label: "Meter position",
          value: `${occurrence.meter.numerator}/${occurrence.meter.denominator}, beat ${occurrence.meter.beat + 1}${occurrence.meter.phase[0] === 0 ? "" : ` + ${occurrence.meter.phase[0]}/${occurrence.meter.phase[1]}`}`,
        },
      ];
      const contrary: InspectorFact[] = [];
      const caveats = [
        "A figure is a hypothesis about repetition. It does not say which voice a note belongs to.",
        SCORE_CAVEAT,
      ];
      if (evidence.kind === "cycle") {
        observed.push(
          { label: "Cycle length", value: `${evidence.period} notes` },
          {
            label: "Pitch classes in the cycle",
            value: evidence.classes.map(pitchClassName).join(" "),
          },
          { label: "Largest timing deviation", value: `${evidence.maxDeviation} ticks` },
        );
        if (evidence.alternatingRegisters) {
          contrary.push({
            label: "Contrary",
            value:
              "Odd and even notes sit in separate registers, which also reads as two interleaved streams.",
          });
        }
        if (evidence.switches > 0) {
          contrary.push({
            label: "Contrary",
            value: `The line switches channel or track ${evidence.switches} time(s).`,
          });
        }
        if (evidence.simultaneousAttacks > 0) {
          contrary.push({
            label: "Contrary",
            value: `${evidence.simultaneousAttacks} attack(s) coincide with other notes of the figure.`,
          });
        }
      } else {
        observed.push(
          {
            label: "Interval steps",
            value: evidence.intervals.map(signedSemitones).join(" ") || "none",
          },
          { label: "Onset gaps (ticks)", value: evidence.onsetDeltas.join(", ") || "none" },
          { label: "Same bar phase", value: evidence.samePhase ? "yes" : "no" },
          { label: "Largest timing deviation", value: `${evidence.maxDeviation} ticks` },
        );
        if (evidence.edits > 0) {
          contrary.push({
            label: "Contrary",
            value: `${evidence.edits} note(s) differ from the reference occurrence.`,
          });
        }
      }
      const inferred: InspectorFact[] = [
        { label: "Kind", value: FIGURE_KIND_NAMES[figure.kind] },
        {
          label: "Relationship to the first occurrence",
          value:
            occurrence.transposition !== null
              ? `transposed ${signedSemitones(occurrence.transposition)} semitones, ${occurrence.offset} ticks later`
              : occurrence.offset === 0
                ? "reference occurrence"
                : `repeat, ${occurrence.offset} ticks later`,
        },
      ];
      const competing: CompetingReading[] = [
        {
          label: `Rival reading: ${FIGURE_READING_NAMES[figure.rival]}`,
          detail: "The strongest competing explanation of the same notes.",
        },
      ];
      if (figure.overlap) {
        competing.push({
          label: `Overlapping ${FIGURE_KIND_NAMES[figure.overlap.kind].toLowerCase()} (support ${figure.overlap.support})`,
          detail: `A proposal sharing at least one attack was set aside (${figure.overlap.occurrenceCount} occurrence(s)).`,
        });
      }
      return {
        id,
        title: FIGURE_KIND_NAMES[figure.kind],
        subtitle: `Occurrence ${ref.occurrence + 1} of ${figure.occurrences.length}`,
        startTick: occurrence.start,
        endTick: occurrence.end,
        observed,
        inferred,
        scores: [{ label: "Figure support", value: String(figure.support) }],
        supporting: [
          { label: "Notes in this occurrence", noteIds, total: noteIds.length },
          { label: "Notes in every occurrence", noteIds: allNoteIds, total: allNoteIds.length },
        ],
        contrary: figure.overlap
          ? [
              {
                label: "Notes in returned overlapping rival occurrences",
                noteIds: noteIdsAt(
                  model,
                  figure.overlap.occurrences.flatMap((o) => o.notes),
                ),
                total: figure.overlap.occurrences.reduce((count, o) => count + o.notes.length, 0),
              },
            ]
          : [],
        contraryNotes: contrary.map((fact) => fact.value),
        competing,
        caveats,
        witnessRequest: null,
      };
    }
    case "rejection": {
      const rejected =
        model.report.figures.status === "complete"
          ? model.report.figures.value.diagnostics.rejected[ref.index]
          : null;
      const span = model.uncertain.items.find(
        (item) => item.ref.kind === "rejection" && item.ref.index === ref.index,
      );
      if (!rejected || !span) return null;
      const noteIds = noteIdsAt(model, rejected.example);
      return {
        id,
        title: "Withheld figure",
        subtitle: REJECTION_NAMES[rejected.reason] ?? rejected.reason,
        startTick: span.start,
        endTick: span.end,
        observed: [{ label: "Example notes", value: String(noteIds.length) }],
        inferred: [
          { label: "Rejection reason", value: REJECTION_NAMES[rejected.reason] ?? rejected.reason },
        ],
        scores: [{ label: "Proposals rejected for this reason", value: String(rejected.count) }],
        supporting: [],
        contrary: [
          { label: "Example notes involved in the rejection", noteIds, total: noteIds.length },
        ],
        contraryNotes: [],
        competing: [],
        caveats: [
          "The engine returns a representative rejection example and count. A withheld figure may still be musically meaningful.",
          SCORE_CAVEAT,
        ],
        witnessRequest: null,
      };
    }
    case "resolution": {
      const item = model.resolutions.items.find((candidate) => candidate.index === ref.index);
      if (!item) {
        return null;
      }
      const r = item.resolution;
      const from = model.input.notes[r.from];
      const to = model.input.notes[r.to];
      const pathCount = (mask: number) => [0, 1, 2].filter((bit) => mask & (1 << bit)).length;
      return {
        id,
        title: `${MOTION_NAMES[r.kind]} ${r.motion > 0 ? "up" : "down"} ${Math.abs(r.motion)}`,
        subtitle: r.accepted
          ? "Supported resolution"
          : r.competing
            ? "Contested resolution"
            : "Unsupported resolution",
        startTick: item.start,
        endTick: item.end,
        observed: [
          { label: "From note", value: `MIDI ${from.pitch} at tick ${from.startTick}` },
          { label: "To note", value: `MIDI ${to.pitch} at tick ${to.startTick}` },
          { label: "Step", value: `${signedSemitones(r.motion)} semitones` },
          { label: "On an accented position", value: r.accented ? "yes" : "no" },
          { label: "Source note longer than half a quarter", value: r.long ? "yes" : "no" },
        ],
        inferred: [{ label: "Reading", value: MOTION_NAMES[r.kind] }],
        scores: [
          { label: "Chord paths that agree", value: String(pathCount(r.supportingPaths)) },
          { label: "Chord paths that disagree", value: String(pathCount(r.contraryPaths)) },
        ],
        supporting: [
          {
            label: "Notes of the link",
            noteIds: noteIdsAt(
              model,
              [r.before ?? r.from, r.from, r.to].filter((v, i, all) => all.indexOf(v) === i),
            ),
            total: new Set([r.before ?? r.from, r.from, r.to]).size,
          },
        ],
        contrary: [],
        contraryNotes: [
          ...(r.contraryPaths
            ? [`${pathCount(r.contraryPaths)} alternative chord path(s) do not read this link.`]
            : []),
          ...(r.competing ? [UNCERTAINTY_NAMES.contestedResolution] : []),
        ],
        competing: [],
        caveats: [
          "A resolution is judged against the chord paths, so it is only as good as those readings.",
          SCORE_CAVEAT,
        ],
        witnessRequest: null,
      };
    }
  }
}
