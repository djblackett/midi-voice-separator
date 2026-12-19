import { useMemo } from "react";
import type { PianoRollViewport } from "../../domain/midi/viewport";
import {
  LAB_LAYERS,
  sameStructure,
  structureId,
  type LabLayerId,
  type StructureRef,
} from "./analysisModel";
import {
  chordName,
  keyShortName,
  functionShortName,
  signedSemitones,
  MOTION_NAMES,
} from "./analysisFormat";
import type { LabOverlay } from "./useAnalysisLab";
import { UNCERTAINTY_NAMES } from "./analysisModel";

export const LAB_ROW_HEIGHT = 22;

interface Mark {
  start: number;
  end: number;
  label: string;
  ref: StructureRef;
}

function marksFor(overlay: LabOverlay, layer: LabLayerId, start: number, end: number): Mark[] {
  const { model } = overlay;
  switch (layer) {
    case "harmony":
      return model.chords.overlapping(start, end).map(({ start, end, index, segment: s }) => ({
        start,
        end,
        ref: { kind: "chord", index },
        label:
          chordName(s.selected.chord) +
          (s.ambiguous ? " ?" : "") +
          (s.alternatives[0] ? " / " + chordName(s.alternatives[0].chord) : "") +
          (s.function ? " · " + functionShortName(s.function) : ""),
      }));
    case "keys":
      return [
        ...model.centres.overlapping(start, end).map(({ start, end, index, centre }) => ({
          start,
          end,
          ref: { kind: "centre" as const, index },
          label: keyShortName(centre.selected.key) + (centre.ambiguous ? " ?" : ""),
        })),
        ...model.modulations
          .filter((m) => m.tick >= start && m.tick < end)
          .map(({ tick, index, modulation }) => ({
            start: tick,
            end: tick,
            ref: { kind: "modulation" as const, index },
            label: "→ " + keyShortName(modulation.to),
          })),
      ];
    case "motifs":
    case "ostinatos":
      return model.figureOccurrences[layer].overlapping(start, end).map((item) => ({
        start: item.start,
        end: item.end,
        ref: { kind: "figure", index: item.figureIndex, occurrence: item.occurrenceIndex },
        label:
          (item.figure.kind === "melody"
            ? "M"
            : item.figure.kind === "rhythm"
              ? "R"
              : item.figure.kind === "arpeggio"
                ? "A"
                : "O") +
          (item.figureIndex + 1) +
          (item.occurrence.transposition === null
            ? ""
            : " " + signedSemitones(item.occurrence.transposition)),
      }));
    case "resolutions":
      return model.resolutions
        .overlapping(start, end)
        .filter((item) => item.resolution.accepted)
        .map(({ start, end, index, resolution }) => ({
          start,
          end,
          ref: { kind: "resolution", index },
          label: MOTION_NAMES[resolution.kind],
        }));
    case "uncertain":
      return model.uncertain
        .overlapping(start, end)
        .map((item) => ({ ...item, label: UNCERTAINTY_NAMES[item.reason] }));
  }
}

export function AnalysisRibbon({
  overlay,
  viewport,
  gutter,
  tick,
}: {
  overlay: LabOverlay;
  viewport: PianoRollViewport;
  gutter: number;
  tick: number | null;
}) {
  const rows = useMemo(() => {
    const span = Math.max(1, viewport.endTick - viewport.startTick);
    const width = Math.max(1, viewport.width - gutter);
    const x = (t: number) =>
      Math.min(width, Math.max(0, ((t - viewport.startTick) / span) * width));
    return LAB_LAYERS.filter(({ id }) => overlay.layers.has(id)).map(({ id, label }) => {
      const marks = marksFor(overlay, id, viewport.startTick, viewport.endTick);
      // At overview zoom retain one accessible mark per small screen interval.
      // The selected item always wins collisions, and zoom reveals more detail.
      const slots = new Map<number, Mark>();
      for (const mark of marks) {
        const slot = Math.floor(x(mark.start) / 12);
        const old = slots.get(slot);
        if (!old || sameStructure(mark.ref, overlay.selected) || mark.ref.kind === "modulation")
          slots.set(slot, mark);
      }
      return {
        id,
        label,
        omitted: marks.length - slots.size,
        marks: [...slots.values()].map((mark) => ({
          ...mark,
          left: x(mark.start),
          width: Math.max(6, x(mark.end) - x(mark.start)),
        })),
      };
    });
  }, [overlay, viewport, gutter]);
  const playhead =
    tick === null
      ? null
      : ((tick - viewport.startTick) / Math.max(1, viewport.endTick - viewport.startTick)) * 100;
  return (
    <div className="lab-ribbon" aria-label="Musical analysis timeline">
      {rows.map((row) => (
        <div
          className="lab-ribbon-row"
          key={row.id}
          data-layer={row.id}
          style={{ height: LAB_ROW_HEIGHT, paddingLeft: gutter }}
        >
          <span
            className="lab-ribbon-label"
            style={{ width: gutter }}
            title={
              row.omitted ? row.label + " · " + row.omitted + " hidden at this zoom" : row.label
            }
          >
            {row.label}
            {row.omitted ? " +" : ""}
          </span>
          <div className="lab-ribbon-track">
            {row.marks.map((mark) => (
              <button
                type="button"
                key={structureId(mark.ref) + ":" + mark.start}
                className="lab-mark"
                aria-pressed={sameStructure(mark.ref, overlay.selected)}
                title={mark.label + " · ticks " + mark.start + "–" + mark.end}
                aria-label={"Inspect " + mark.label + " at tick " + mark.start}
                style={{ left: mark.left, width: mark.width }}
                onClick={() => overlay.select(mark.ref)}
              >
                {mark.label}
              </button>
            ))}
            {playhead !== null && playhead >= 0 && playhead <= 100 ? (
              <span className="lab-playhead" style={{ left: playhead + "%" }} />
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
