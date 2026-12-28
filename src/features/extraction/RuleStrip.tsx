import { useEffect, useMemo, useState } from "react";
import type { MidiNote, MidiVoice } from "../../domain/midi/midiProject";
import { formatPitchName } from "../../domain/midi/midiProject";
import { describeNoteRule, EMPTY_RULE, isRuleEmpty, notesMatchingRule } from "./noteRule";
import type { NoteRule, RuleContext } from "./noteRule";

interface RuleStripProps {
  readonly notes: readonly MidiNote[];
  readonly context: RuleContext;
  readonly voices: readonly MidiVoice[];
  readonly channels: readonly number[];
  readonly scaleDeclared: boolean;
  /** "New selection", "Add to selection" and so on: what Select will do. */
  readonly combination: string;
  readonly onPreview: (notes: readonly MidiNote[] | null) => void;
  readonly onSelect: (notes: readonly MidiNote[], description: string) => void;
  readonly onClose: () => void;
}

type NumberField = {
  readonly [K in keyof NoteRule]: NoteRule[K] extends number | null ? K : never;
}[keyof NoteRule];

/** Conditions that must all hold. The notes they find are outlined on the roll at once. */
export function RuleStrip(props: RuleStripProps) {
  const { notes, context, onPreview } = props;
  const [rule, setRule] = useState<NoteRule>(EMPTY_RULE);
  const found = useMemo(() => notesMatchingRule(notes, rule, context), [notes, rule, context]);
  useEffect(() => {
    onPreview(found);
    return () => onPreview(null);
  }, [found, onPreview]);
  const change = (next: Partial<NoteRule>) => setRule((current) => ({ ...current, ...next }));
  const voiceName = (id: string) => props.voices.find((voice) => voice.id === id)?.label ?? id;

  const number = (field: NumberField, label: string, min: number, max: number, step = 1) => (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      placeholder="any"
      value={rule[field] ?? ""}
      onChange={({ target: { value } }) => change({ [field]: value === "" ? null : Number(value) })}
      onKeyDown={(event) => event.key === "Enter" && select()}
    />
  );
  function select() {
    if (found.length > 0) props.onSelect(found, describeNoteRule(rule, voiceName));
  }
  const pitch = (value: number | null) => (value === null ? "" : ` ${formatPitchName(value)}`);

  return (
    <div
      className="refine-strip rule-strip"
      role="group"
      aria-label="Find notes by rule"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          props.onClose();
        }
      }}
    >
      <strong>Find notes</strong>
      <span className="rule-field">
        Pitch{pitch(rule.minPitch)} {number("minPitch", "Lowest pitch", 0, 127)}–
        {number("maxPitch", "Highest pitch", 0, 127)}
        {pitch(rule.maxPitch)}
      </span>
      <span className="rule-field">
        Bars {number("startBar", "First bar", 1, context.bars.length)}–
        {number("endBar", "Last bar", 1, context.bars.length)}
      </span>
      <span className="rule-field" title="In quarter notes: 0.25 is a sixteenth, 4 a whole note">
        Length {number("minLength", "Shortest length", 0, 64, 0.25)}–
        {number("maxLength", "Longest length", 0, 64, 0.25)}
      </span>
      <span className="rule-field">
        Velocity {number("minVelocity", "Lowest velocity", 1, 127)}–
        {number("maxVelocity", "Highest velocity", 1, 127)}
      </span>
      {props.channels.length > 1 ? (
        <select
          aria-label="Channel"
          value={rule.channel ?? ""}
          onChange={({ target: { value } }) =>
            change({ channel: value === "" ? null : Number(value) })
          }
        >
          <option value="">Any channel</option>
          {props.channels.map((channel) => (
            <option key={channel} value={channel}>
              Channel {channel + 1}
            </option>
          ))}
        </select>
      ) : null}
      {props.scaleDeclared ? (
        <select
          aria-label="Scale"
          value={rule.scale ?? ""}
          onChange={({ target: { value } }) =>
            change({ scale: value === "" ? null : (value as "inside" | "outside") })
          }
        >
          <option value="">Any scale degree</option>
          <option value="inside">Inside the scale</option>
          <option value="outside">Outside the scale</option>
        </select>
      ) : null}
      <select
        aria-label="Automatic voice"
        title="Where the automatic separation put the note. A guess, not one of your tracks"
        value={rule.voiceId ?? ""}
        onChange={({ target: { value } }) => change({ voiceId: value === "" ? null : value })}
      >
        <option value="">Any automatic voice</option>
        {props.voices.map((voice) => (
          <option key={voice.id} value={voice.id}>
            Automatic {voice.label}
          </option>
        ))}
      </select>
      <label>
        <input
          type="checkbox"
          checked={rule.figure === "arpeggio"}
          onChange={({ target: { checked } }) => change({ figure: checked ? "arpeggio" : null })}
        />
        In an arpeggio
      </label>
      <label title="The automatic separation marked its own placement as uncertain">
        <input
          type="checkbox"
          checked={rule.unsure}
          onChange={({ target: { checked } }) => change({ unsure: checked })}
        />
        Placed with doubt
      </label>
      <output data-testid="rule-count">
        {isRuleEmpty(rule) ? "Set a condition" : `${found.length.toLocaleString()} found`}
      </output>
      <button type="button" disabled={found.length === 0} onClick={select}>
        {props.combination}
      </button>
      <button type="button" onClick={() => setRule(EMPTY_RULE)} disabled={isRuleEmpty(rule)}>
        Clear
      </button>
      <button type="button" onClick={props.onClose}>
        Close
      </button>
    </div>
  );
}
