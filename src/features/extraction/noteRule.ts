import {
  createAssignmentRule,
  describeRule,
  isRuleComplete,
  noteMatchesRule,
} from "../../domain/midi/assignmentRules";
import type { Bar } from "../../domain/midi/barGrid";
import { LOW_CONFIDENCE_THRESHOLD, type MidiNote } from "../../domain/midi/midiProject";

/**
 * Finding notes by what they are. The separation editor's assignment rules decide pitch,
 * bar and channel; the rest is added here. A rule only finds notes: what happens to them
 * is the musician's next step.
 */
export interface NoteRule {
  readonly minPitch: number | null;
  readonly maxPitch: number | null;
  /** Counted from one, both included. */
  readonly startBar: number | null;
  readonly endBar: number | null;
  readonly channel: number | null;
  /** In quarter notes. */
  readonly minLength: number | null;
  readonly maxLength: number | null;
  readonly minVelocity: number | null;
  readonly maxVelocity: number | null;
  readonly scale: "inside" | "outside" | null;
  readonly figure: "arpeggio" | null;
  /** The automatic separation's voice: where it put the note, not where it belongs. */
  readonly voiceId: string | null;
  /** Only notes the automatic separation marked as uncertain. */
  readonly unsure: boolean;
}

export const EMPTY_RULE: NoteRule = {
  minPitch: null,
  maxPitch: null,
  startBar: null,
  endBar: null,
  channel: null,
  minLength: null,
  maxLength: null,
  minVelocity: null,
  maxVelocity: null,
  scale: null,
  figure: null,
  voiceId: null,
  unsure: false,
};

export interface RuleContext {
  readonly bars: readonly Bar[];
  readonly ppq: number;
  /** `null` where nothing is declared, or for a drum note. */
  readonly isOutsideScale: (note: MidiNote) => boolean | null;
  readonly isInArpeggio: (note: MidiNote) => boolean;
}

function positionRule(rule: NoteRule) {
  const { minPitch, maxPitch, startBar, endBar, channel } = rule;
  return { ...createAssignmentRule("rule", ""), minPitch, maxPitch, startBar, endBar, channel };
}

export function isRuleEmpty(rule: NoteRule): boolean {
  return Object.keys(EMPTY_RULE).every(
    (key) => rule[key as keyof NoteRule] === EMPTY_RULE[key as keyof NoteRule],
  );
}

/** Every condition must hold. An empty rule finds nothing rather than everything. */
export function notesMatchingRule(
  notes: readonly MidiNote[],
  rule: NoteRule,
  context: RuleContext,
): MidiNote[] {
  if (isRuleEmpty(rule)) return [];
  const place = positionRule(rule);
  const placed = isRuleComplete(place);
  // Half a tick of slack, so 0.33 finds a triplet whose length is a rounded third.
  const longerThan = (rule.minLength ?? 0) * context.ppq - 0.5;
  const shorterThan = (rule.maxLength ?? Number.POSITIVE_INFINITY) * context.ppq + 0.5;
  return notes.filter(
    (note) =>
      (!placed || noteMatchesRule(note, place, context.bars)) &&
      note.durationTicks >= longerThan &&
      note.durationTicks <= shorterThan &&
      note.velocity >= (rule.minVelocity ?? 0) &&
      note.velocity <= (rule.maxVelocity ?? 127) &&
      (rule.voiceId === null || note.voiceId === rule.voiceId) &&
      (!rule.unsure || note.assignmentConfidence < LOW_CONFIDENCE_THRESHOLD) &&
      (rule.scale === null || context.isOutsideScale(note) === (rule.scale === "outside")) &&
      (rule.figure === null || context.isInArpeggio(note)),
  );
}

function range(name: string, low: number | null, high: number | null): string[] {
  if (low === null && high === null) return [];
  if (low === null) return [`${name} up to ${high}`];
  return [high === null ? `${name} from ${low}` : `${name} ${low}–${high}`];
}

export function describeNoteRule(rule: NoteRule, voiceName: (id: string) => string): string {
  const place = positionRule(rule);
  return [
    ...(isRuleComplete(place) ? [describeRule(place)] : []),
    ...range("length", rule.minLength, rule.maxLength),
    ...range("velocity", rule.minVelocity, rule.maxVelocity),
    ...(rule.scale ? [`${rule.scale} the declared scale`] : []),
    ...(rule.figure ? ["in an arpeggio"] : []),
    ...(rule.voiceId ? [`automatic ${voiceName(rule.voiceId)}`] : []),
    ...(rule.unsure ? ["automatically placed with doubt"] : []),
  ].join(" · ");
}
