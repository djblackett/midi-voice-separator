import { useState } from "react";
import { chordName, type ChordReading } from "../../domain/midi/harmonyReading";
import { MAX_CHORD_LABEL, type TickRange } from "../../domain/midi/harmonyState";
import { pitchClassesIn, pitchClassName, type Tonality } from "../../domain/midi/tonality";
import type { LaneChord } from "./harmonyLaneItems";
import { Popover } from "./Popover";

interface ChordDetailsProps {
  readonly anchor: HTMLElement;
  readonly takeFocus: boolean;
  readonly chord: LaneChord;
  /** What the engine reads where the musician named a chord. */
  readonly readHere: { readonly reading: ChordReading; readonly bass: number | null } | null;
  readonly tonality: Tonality | null;
  readonly range: string;
  readonly stale: boolean;
  readonly onClose: () => void;
  readonly onLoop: (range: TickRange, play: boolean) => void;
  /** Keeps a name for the whole span; it then stays whatever the notes say. */
  readonly onName: (chord: LaneChord, label: string) => void;
  readonly onRemove: (chord: LaneChord) => void;
}

function names(mask: number, tonality: Tonality | null): string {
  return pitchClassesIn(mask)
    .map((pitchClass) => pitchClassName(pitchClass, tonality))
    .join(" ");
}

export function ChordDetails(props: ChordDetailsProps) {
  const { chord, tonality, readHere } = props;
  const { span, annotation } = chord;
  // The lane marks an unclear reading with "?"; in a name of the musician's own it stays.
  const plain = annotation ? annotation.label : chord.label.replace(/\?$/, "");
  const [label, setLabel] = useState(annotation?.label ?? plain);
  const [best, ...rivals] = span?.readings ?? [];
  const bass = span?.bass ?? null;
  const isNew = span === null && annotation === null;
  return (
    <Popover
      anchor={props.anchor}
      takeFocus={props.takeFocus}
      label={isNew ? `Name a chord, bars ${props.range}` : `Chord ${plain}, bars ${props.range}`}
      className="chord-details"
      onClose={props.onClose}
    >
      <header>
        <strong>{isNew ? "Name a chord" : plain}</strong>
        <span>{props.range}</span>
        <button type="button" aria-label="Close chord details" onClick={props.onClose}>
          ×
        </button>
      </header>
      <p className="harmony-source">
        {isNew
          ? "A name of your own for this passage, instead of the reading."
          : annotation
            ? "Named by you. It stays as it is when the notes change."
            : chord.kind === "unclear"
              ? "Read from the notes, and unclear: several roots explain them about equally well."
              : "Read from the notes."}
        {props.stale && !annotation ? " The notes have changed since." : ""}
      </p>
      {best ? (
        <dl>
          <dt>Sounding</dt>
          <dd>{names(best.sounding, tonality) || "–"}</dd>
          {best.missing ? (
            <>
              <dt>Not heard</dt>
              <dd>{names(best.missing, tonality)}</dd>
            </>
          ) : null}
          {best.other ? (
            <>
              <dt>Other notes</dt>
              <dd title="Passing notes, suspensions, a melody, or notes worth a look">
                {names(best.other, tonality)}
              </dd>
            </>
          ) : null}
          {bass !== null ? (
            <>
              <dt>Bass</dt>
              <dd>
                {pitchClassName(bass, tonality)}
                {bass === best.chord.root
                  ? " (the root)"
                  : pitchClassesIn(best.sounding).includes(bass)
                    ? " (inversion)"
                    : " (not in the chord)"}
              </dd>
            </>
          ) : null}
          <dt>Support</dt>
          <dd title="This reading's share among the chords the app compares. It is not a probability that the chord is right.">
            {best.support}%{" "}
            <small>of the readings compared, not a probability of being right</small>
          </dd>
        </dl>
      ) : null}
      {rivals.length > 0 ? (
        <div className="harmony-rivals" role="group" aria-label="Other readings">
          <span>Or:</span>
          {rivals.map((rival) => {
            const name = chordName(rival, bass, tonality);
            return (
              <button
                key={name}
                type="button"
                title={`Name this passage ${name}. Heard: ${names(rival.sounding, tonality) || "–"}${
                  rival.missing ? `; not heard: ${names(rival.missing, tonality)}` : ""
                }`}
                onClick={() => props.onName(chord, name)}
              >
                {name} <small>{rival.support < 1 ? "<1" : rival.support}%</small>
              </button>
            );
          })}
        </div>
      ) : null}
      {readHere ? (
        <p>
          The notes read as <strong>{chordName(readHere.reading, readHere.bass, tonality)}</strong>{" "}
          ({readHere.reading.support}% support).
        </p>
      ) : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (label.trim()) props.onName(chord, label);
        }}
      >
        <input
          aria-label="Chord name"
          data-first-focus
          placeholder="Am7, F/A, N.C. …"
          value={label}
          maxLength={MAX_CHORD_LABEL}
          onChange={(event) => setLabel(event.target.value)}
        />
        <button
          type="submit"
          disabled={!label.trim() || label === annotation?.label}
          title="Your name replaces the reading in the lane. No note changes"
        >
          {annotation ? "Rename" : label === plain && !isNew ? "Keep this name" : "Use this name"}
        </button>
        {annotation ? (
          <button
            type="button"
            title="Go back to what is read from the notes"
            onClick={() => props.onRemove(chord)}
          >
            Remove
          </button>
        ) : null}
      </form>
      <footer>
        <button
          type="button"
          title="Loop this chord (or double-click it in the lane)"
          onClick={() => props.onLoop(chord, false)}
        >
          Loop
        </button>
        <button type="button" onClick={() => props.onLoop(chord, true)}>
          Loop and play
        </button>
      </footer>
    </Popover>
  );
}
