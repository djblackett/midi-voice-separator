import { useState } from "react";
import type { TickRange, TonalRegion } from "../../domain/midi/harmonyState";
import {
  customTonality,
  describeSignature,
  keysOfSignature,
  namedTonality,
  pitchClassName,
  sameTonality,
  SCALES,
  tonalityLabel,
  type KeySignature,
  type ScaleId,
  type Tonality,
} from "../../domain/midi/tonality";
import type { ScaleGuidance } from "./extractionSettings";
import { Popover } from "./Popover";

/** What a declaration covers: everything, a new passage, or an existing region by id. */
export type TonalityTarget = "project" | "loop" | "selection" | { readonly regionId: string };

export type AnalysisScope = "all" | "track";

interface TonalityPanelProps {
  readonly anchor: HTMLElement;
  readonly takeFocus: boolean;
  readonly target: TonalityTarget;
  /** Filled in at first, for example a suggestion that was clicked. */
  readonly initial: Tonality | null;
  readonly global: Tonality | null;
  readonly regions: readonly TonalRegion[];
  readonly loop: TickRange | null;
  readonly selection: TickRange | null;
  readonly formatRange: (range: TickRange) => string;
  /** The key signature in force at the start, if the file has one. */
  readonly signature: KeySignature | null;
  readonly signatureCount: number;
  /** Where it begins, when that is not the start of the piece. */
  readonly signatureStart: string | null;
  /** What the notes suggest; `null` while unknown. */
  readonly suggestion: Tonality | null;
  readonly reading: boolean;
  readonly guidance: ScaleGuidance;
  readonly laneShown: boolean;
  readonly analysisScope: AnalysisScope;
  readonly activeTrackName: string | null;
  readonly onDeclare: (target: TonalityTarget, tonality: Tonality | null) => void;
  readonly onRemoveRegion: (regionId: string) => void;
  readonly onRegionToLoop: (regionId: string) => void;
  readonly onShowRegion: (regionId: string) => void;
  readonly onGuidance: (guidance: ScaleGuidance) => void;
  readonly onLane: (shown: boolean) => void;
  readonly onAnalysisScope: (scope: AnalysisScope) => void;
  readonly onReview: () => void;
  readonly onClose: () => void;
}

const TONICS = ["C", "C#/Db", "D", "D#/Eb", "E", "F", "F#/Gb", "G", "G#/Ab", "A", "A#/Bb", "B"];

interface Draft {
  readonly scale: ScaleId | "none";
  readonly tonic: number | null;
  readonly mask: number;
}

function draftOf(tonality: Tonality | null): Draft {
  return tonality ?? { scale: "none", tonic: 0, mask: 0 };
}

function tonalityOf({ scale, tonic, mask }: Draft): Tonality | null {
  if (scale === "none") return null;
  return scale === "custom" ? customTonality(mask, tonic) : namedTonality(tonic ?? 0, scale);
}

const keyOfTarget = (target: TonalityTarget) =>
  typeof target === "string" ? target : target.regionId;

/** Declares what the musician takes the music to be in. It changes no note. */
export function TonalityPanel(props: TonalityPanelProps) {
  const { regions, guidance, signature, suggestion } = props;
  const [target, setTarget] = useState(props.target);
  const regionOf = (at: TonalityTarget) =>
    typeof at === "string" ? null : (regions.find(({ id }) => id === at.regionId) ?? null);
  const declaredAt = (at: TonalityTarget): Tonality | null =>
    at === "project" ? props.global : (regionOf(at)?.tonality ?? null);
  const [draft, setDraft] = useState<Draft>(() =>
    draftOf(
      props.initial ??
        // A new region starts from the project's key; one that says "none" shows that.
        (typeof props.target === "string" && props.target !== "project"
          ? props.global
          : declaredAt(props.target)),
    ),
  );
  if (typeof target !== "string" && regionOf(target) === null) {
    // Undo took the region away while its panel was open.
    setTarget("project");
    setDraft(draftOf(props.global));
  }
  const tonality = tonalityOf(draft);
  const region = regionOf(target);
  const isNew = target === "loop" || target === "selection";
  const unchanged = !isNew && sameTonality(tonality, declaredAt(target));
  const incomplete = draft.scale === "custom" && tonality === null;
  const { major, minor } = signature ? keysOfSignature(signature) : { major: null, minor: null };

  function chooseTarget(key: string) {
    const next: TonalityTarget =
      key === "project" || key === "loop" || key === "selection" ? key : { regionId: key };
    setTarget(next);
    if (next !== "loop" && next !== "selection") setDraft(draftOf(declaredAt(next)));
  }

  function toggleClass(pitchClass: number) {
    // Any change to a named scale's notes makes it the musician's own collection.
    setDraft({
      scale: "custom",
      tonic: draft.scale === "none" ? null : draft.tonic,
      mask: (tonality?.mask ?? draft.mask) ^ (1 << pitchClass),
    });
  }

  const suggest = (choice: Tonality) => (
    <button type="button" onClick={() => setDraft(draftOf(choice))}>
      {tonalityLabel(choice)}
    </button>
  );
  const box = (label: string, checked: boolean, onChange: (checked: boolean) => void) => (
    <label>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );

  return (
    <Popover
      anchor={props.anchor}
      takeFocus={props.takeFocus}
      label="Key and mode"
      className="tonality-panel"
      onClose={props.onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!unchanged && !incomplete) props.onDeclare(target, tonality);
        }}
      >
        <header>
          <strong>Key and mode</strong>
          <button type="button" aria-label="Close key and mode" onClick={props.onClose}>
            ×
          </button>
        </header>
        <div className="tonality-choice">
          <select
            aria-label="Tonic"
            value={draft.tonic ?? ""}
            disabled={draft.scale === "none"}
            onChange={(event) =>
              setDraft({
                ...draft,
                tonic: event.target.value === "" ? null : Number(event.target.value),
              })
            }
          >
            {draft.scale === "custom" ? <option value="">No tonic</option> : null}
            {TONICS.map((name, pitchClass) => (
              <option key={name} value={pitchClass}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Scale or mode"
            data-first-focus
            value={draft.scale}
            onChange={(event) => {
              const scale = event.target.value as Draft["scale"];
              setDraft({
                scale,
                tonic: scale === "custom" ? draft.tonic : (draft.tonic ?? 0),
                mask: tonality?.mask ?? draft.mask,
              });
            }}
          >
            <option value="none">No declared tonality</option>
            {SCALES.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
            <option value="custom">Custom notes</option>
          </select>
        </div>
        <div className="tonality-classes" role="group" aria-label="Notes in the collection">
          {TONICS.map((_, pitchClass) => {
            const inside = tonality !== null && ((tonality.mask >> pitchClass) & 1) === 1;
            const name = pitchClassName(pitchClass, tonality);
            return (
              <button
                key={pitchClass}
                type="button"
                aria-pressed={inside}
                aria-label={name}
                className={tonality?.tonic === pitchClass ? "tonic" : undefined}
                title={`${name}: ${inside ? "in" : "outside"} the collection. Click to change; it becomes a custom one`}
                onClick={() => toggleClass(pitchClass)}
              >
                {name}
              </button>
            );
          })}
        </div>
        <label className="tonality-target">
          Applies to
          <select
            aria-label="Applies to"
            value={keyOfTarget(target)}
            onChange={(event) => chooseTarget(event.target.value)}
          >
            <option value="project">Whole project</option>
            <option value="loop" disabled={!props.loop}>
              {props.loop ? `New region: loop ${props.formatRange(props.loop)}` : "Loop (none set)"}
            </option>
            <option value="selection" disabled={!props.selection}>
              {props.selection
                ? `New region: selection ${props.formatRange(props.selection)}`
                : "Selection (no notes selected)"}
            </option>
            {regions.map((entry) => (
              <option key={entry.id} value={entry.id}>
                Region {props.formatRange(entry)}
              </option>
            ))}
          </select>
        </label>
        <div className="tonality-actions">
          <button type="submit" className="extraction-commit" disabled={unchanged || incomplete}>
            {incomplete
              ? "Choose at least one note"
              : tonality
                ? `Declare ${tonalityLabel(tonality)}`
                : isNew
                  ? "Declare no tonality here"
                  : "Clear the declaration"}
          </button>
          {region ? (
            <>
              <button
                type="button"
                disabled={!props.loop}
                title="Set the region's boundaries to those of the loop. They can also be dragged in the harmony lane"
                onClick={() => props.onRegionToLoop(region.id)}
              >
                Fit to loop
              </button>
              <button
                type="button"
                title="Remove the region; the whole project's declaration applies here again"
                onClick={() => props.onRemoveRegion(region.id)}
              >
                Remove region
              </button>
            </>
          ) : null}
        </div>
        {signature || suggestion || props.reading ? (
          <div className="tonality-suggestions">
            <span>Suggestions, nothing is declared until you say so</span>
            {signature && major && minor ? (
              <p title="A key signature says which notes have accidentals, not the tonic or the mode">
                File’s key signature: {describeSignature(signature)} {suggest(major)}{" "}
                {suggest(minor)}
                {props.signatureStart ? ` (from ${props.signatureStart})` : ""}
                {props.signatureCount > 1 ? ` (first of ${props.signatureCount})` : ""}
              </p>
            ) : null}
            {suggestion ? (
              <p>The notes suggest {suggest(suggestion)}</p>
            ) : props.reading ? (
              <p>Reading the notes…</p>
            ) : null}
          </div>
        ) : null}
      </form>
      {regions.length > 0 ? (
        <ul className="tonality-regions" aria-label="Tonal regions">
          {regions.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                aria-pressed={region?.id === entry.id}
                title="Show and edit this region"
                onClick={() => {
                  chooseTarget(entry.id);
                  props.onShowRegion(entry.id);
                }}
              >
                {props.formatRange(entry)} ·{" "}
                {entry.tonality ? tonalityLabel(entry.tonality) : "No tonality"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <fieldset>
        <legend>Show in the piano roll</legend>
        {box("Scale rows", guidance.rows, (rows) => props.onGuidance({ ...guidance, rows }))}
        {box("Tonic row", guidance.tonic, (tonic) => props.onGuidance({ ...guidance, tonic }))}
        {box("Notes outside", guidance.outside, (outside) =>
          props.onGuidance({ ...guidance, outside }),
        )}
        {box("Harmony lane (H)", props.laneShown, props.onLane)}
      </fieldset>
      <div className="tonality-footer">
        <label title="Which notes the chords are read from. Mute, solo and what you listen to never matter">
          Read chords from
          <select
            aria-label="Read chords from"
            value={props.analysisScope}
            onChange={(event) => props.onAnalysisScope(event.target.value as AnalysisScope)}
          >
            <option value="all">All notes</option>
            <option value="track" disabled={props.activeTrackName === null}>
              {props.activeTrackName ? `${props.activeTrackName} only` : "Active track only"}
            </option>
          </select>
        </label>
        <button type="button" title="Notes outside the scale (W)" onClick={props.onReview}>
          Review notes outside
        </button>
      </div>
    </Popover>
  );
}
