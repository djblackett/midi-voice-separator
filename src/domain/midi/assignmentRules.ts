import type { Bar } from "./barGrid";
import { formatMidiChannel, formatPitchName, type MidiNote } from "./midiProject";
import type { VoiceOverrides } from "./voiceAssignments";

/**
 * The assignment rule cascade: an ordered, editable list of
 * predicate → voice rules, evaluated first-match-wins.
 *
 * This generalises the pitch-range markers in `rangeRules.ts`, which are
 * the same idea restricted to a single pitch predicate and exactly three
 * bands. The value of the general form is that a separation becomes a
 * short, reviewable *description* — "channel 2 below C3 is the bass" —
 * rather than a few hundred individual facts about notes.
 *
 * Precedence is deliberately borrowed rather than reinvented:
 * `applyRangePatchPreservingHandCorrections` already encodes "a note whose
 * override was not made by a rule is a hand correction, and hand
 * corrections win". Rules sit under manual edits and over the heuristic,
 * and the cascade reuses that exact machinery so there is only one notion
 * of rule-assigned in the app.
 */

export interface AssignmentRule {
  readonly id: string;
  readonly enabled: boolean;
  readonly voiceId: string;
  /** MIDI channel (0-based), or null for any. */
  readonly channel: number | null;
  /** Inclusive pitch bounds; null for unbounded. */
  readonly minPitch: number | null;
  readonly maxPitch: number | null;
  /** Inclusive 1-based bar numbers; null for unbounded. */
  readonly startBar: number | null;
  readonly endBar: number | null;
}

export function createAssignmentRule(id: string, voiceId: string): AssignmentRule {
  return {
    id,
    enabled: true,
    voiceId,
    channel: null,
    minPitch: null,
    maxPitch: null,
    startBar: null,
    endBar: null,
  };
}

/**
 * A rule with no predicate at all matches every note, which as the first
 * row would silently swallow the whole file. Treating it as unmatchable
 * instead makes a half-built rule inert until it says something.
 */
export function isRuleComplete(rule: AssignmentRule): boolean {
  return (
    rule.channel !== null ||
    rule.minPitch !== null ||
    rule.maxPitch !== null ||
    rule.startBar !== null ||
    rule.endBar !== null
  );
}

function barTickWindow(
  rule: AssignmentRule,
  bars: readonly Bar[],
): { startTick: number; endTick: number } {
  const first = rule.startBar !== null ? bars[rule.startBar - 1] : undefined;
  const last = rule.endBar !== null ? bars[rule.endBar - 1] : undefined;
  return {
    startTick: first?.startTick ?? Number.NEGATIVE_INFINITY,
    endTick: last?.endTick ?? Number.POSITIVE_INFINITY,
  };
}

export function noteMatchesRule(
  note: MidiNote,
  rule: AssignmentRule,
  bars: readonly Bar[],
): boolean {
  if (!rule.enabled || !isRuleComplete(rule)) {
    return false;
  }
  if (rule.channel !== null && note.channel !== rule.channel) {
    return false;
  }
  if (rule.minPitch !== null && note.pitch < rule.minPitch) {
    return false;
  }
  if (rule.maxPitch !== null && note.pitch > rule.maxPitch) {
    return false;
  }
  const window = barTickWindow(rule, bars);
  return note.startTick >= window.startTick && note.startTick < window.endTick;
}

export interface RuleEvaluation {
  /** noteId -> voiceId for every note some rule claimed. */
  readonly assignments: VoiceOverrides;
  /** Notes each rule actually won, after earlier rules took theirs. */
  readonly matchCountByRuleId: Readonly<Record<string, number>>;
  /**
   * Enabled, complete rules that match notes but win none — every note they
   * describe was already claimed above them. Surfaced because a rule that
   * silently does nothing is the cascade's characteristic failure, and the
   * fix (reorder it) is only obvious once you can see it happening.
   */
  readonly shadowedRuleIds: readonly string[];
}

export function evaluateAssignmentRules(
  notes: readonly MidiNote[],
  rules: readonly AssignmentRule[],
  bars: readonly Bar[],
): RuleEvaluation {
  const assignments: VoiceOverrides = {};
  const matchCountByRuleId: Record<string, number> = {};
  /** Rules that matched a note some earlier rule had already claimed. */
  const outrankedSomewhere = new Set<string>();

  for (const rule of rules) {
    matchCountByRuleId[rule.id] = 0;
  }

  for (const note of notes) {
    let claimed = false;
    // Deliberately does not break on the winner: knowing which later rules
    // *would* have matched is the only way to tell a rule that describes
    // nothing from one that is merely outranked, and those need different
    // fixes (rewrite it, versus move it up).
    for (const rule of rules) {
      if (!noteMatchesRule(note, rule, bars)) {
        continue;
      }
      if (claimed) {
        outrankedSomewhere.add(rule.id);
        continue;
      }
      claimed = true;
      assignments[note.id] = rule.voiceId;
      matchCountByRuleId[rule.id] += 1;
    }
  }

  const shadowedRuleIds = rules
    .filter(
      (rule) =>
        rule.enabled &&
        isRuleComplete(rule) &&
        matchCountByRuleId[rule.id] === 0 &&
        outrankedSomewhere.has(rule.id),
    )
    .map((rule) => rule.id);

  return { assignments, matchCountByRuleId, shadowedRuleIds };
}

export function describeRule(rule: AssignmentRule): string {
  if (!isRuleComplete(rule)) {
    return "Any note (add a condition)";
  }
  const parts: string[] = [];
  if (rule.channel !== null) {
    parts.push(formatMidiChannel(rule.channel));
  }
  if (rule.minPitch !== null && rule.maxPitch !== null) {
    parts.push(`${formatPitchName(rule.minPitch)}–${formatPitchName(rule.maxPitch)}`);
  } else if (rule.minPitch !== null) {
    parts.push(`≥ ${formatPitchName(rule.minPitch)}`);
  } else if (rule.maxPitch !== null) {
    parts.push(`≤ ${formatPitchName(rule.maxPitch)}`);
  }
  if (rule.startBar !== null && rule.endBar !== null) {
    parts.push(`bars ${rule.startBar}–${rule.endBar}`);
  } else if (rule.startBar !== null) {
    parts.push(`from bar ${rule.startBar}`);
  } else if (rule.endBar !== null) {
    parts.push(`to bar ${rule.endBar}`);
  }
  return parts.join(" · ");
}

export function moveRule(
  rules: readonly AssignmentRule[],
  ruleId: string,
  direction: -1 | 1,
): AssignmentRule[] {
  const index = rules.findIndex((rule) => rule.id === ruleId);
  const target = index + direction;
  if (index === -1 || target < 0 || target >= rules.length) {
    return [...rules];
  }
  const next = [...rules];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function formatRuleCascadeSummary(evaluation: RuleEvaluation, totalNotes: number): string {
  const claimed = Object.keys(evaluation.assignments).length;
  if (claimed === 0) {
    return "No notes match these rules.";
  }
  const shadowed = evaluation.shadowedRuleIds.length;
  const base = `${claimed} of ${totalNotes} notes claimed by rules; the heuristic keeps the rest.`;
  return shadowed > 0
    ? `${base} ${shadowed} rule${shadowed === 1 ? " is" : "s are"} shadowed.`
    : base;
}
