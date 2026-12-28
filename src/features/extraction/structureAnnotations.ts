import type { MidiNote } from "../../domain/midi/midiProject";
import { buildVoiceThreadSegments } from "../piano-roll/voiceThreads";
import type { InspectorView } from "../analysis-lab/inspectorView";
import type { RollAnnotations } from "./drawAnnotations";
import {
  structureKind,
  type Structure,
  type StructureKindId,
  type StructurePlace,
} from "./musicalStructures";

export const SUPPORTING_COLOR = "#86efac";
export const CONTRARY_COLOR = "#fb923c";

type Frame = RollAnnotations["frames"][number];

export const EMPTY_ANNOTATIONS: RollAnnotations = {
  spans: [],
  frames: [],
  links: [],
  outlines: [],
};

function frameOf(
  place: Pick<StructurePlace, "startTick" | "endTick" | "noteIds">,
  notesById: ReadonlyMap<string, MidiNote>,
  color: string,
  dashed = false,
): Frame | null {
  let lowestPitch = 128;
  let highestPitch = -1;
  for (const id of place.noteIds) {
    const pitch = notesById.get(id)?.pitch;
    if (pitch === undefined) continue;
    lowestPitch = Math.min(lowestPitch, pitch);
    highestPitch = Math.max(highestPitch, pitch);
  }
  if (highestPitch < 0) return null;
  const { startTick, endTick } = place;
  return { startTick, endTick, lowestPitch, highestPitch, color, dashed };
}

/** The marks for the kinds switched on, plus the entry being looked at and its evidence. */
export function structureAnnotations(
  structures: readonly Structure[],
  overlays: ReadonlySet<StructureKindId>,
  active: { readonly structure: Structure; readonly place: number } | null,
  evidence: InspectorView | null,
  notesById: ReadonlyMap<string, MidiNote>,
): RollAnnotations {
  const spans: RollAnnotations["spans"][number][] = [];
  const frames: Frame[] = [];
  const links: RollAnnotations["links"][number][] = [];
  for (const structure of structures) {
    if (!overlays.has(structure.kind)) continue;
    const { color } = structureKind(structure.kind);
    for (const place of structure.places) {
      const { startTick, endTick } = place;
      if (structure.kind === "keys" || structure.kind === "chords") {
        const row = structure.kind === "keys" ? 0 : 1;
        const dashed = place.ref.kind === "modulation" || place.detail.includes("nearly as good");
        spans.push({ startTick, endTick, label: structure.title, color, row, dashed });
      } else if (structure.kind === "uncertain") {
        spans.push({ startTick, endTick, label: "?", color, row: 2, dashed: true });
      } else if (structure.kind === "resolutions") {
        const [from, to] = place.noteIds.map((id) => notesById.get(id));
        if (from && to) links.push({ from, to, color, arrow: true });
      } else {
        const frame = frameOf(place, notesById, color);
        if (frame) frames.push(frame);
      }
    }
  }
  if (active) {
    const { color } = structureKind(active.structure.kind);
    active.structure.places.forEach((place, index) => {
      // The place on show is solid; where else the same thing occurs is dashed.
      const frame = frameOf(place, notesById, index === active.place ? "#f8fafc" : color, index !== active.place); // prettier-ignore
      if (frame) frames.push(frame);
    });
  }
  const notesOf = (ids: readonly string[]) => ids.flatMap((id) => notesById.get(id) ?? []);
  const outlines =
    active === null || evidence === null
      ? []
      : [
          // A figure's second group is all its places, which the frames already show.
          { notes: notesOf(evidence.supporting[0]?.noteIds ?? []), color: SUPPORTING_COLOR },
          { notes: notesOf(evidence.contrary[0]?.noteIds ?? []), color: CONTRARY_COLOR },
        ].filter(({ notes }) => notes.length > 0);
  return { spans, frames, links, outlines };
}

/** Which lines join the notes: how a part runs is easier to judge than to read. */
export type LineSource = "off" | "tracks" | "voices";

export function lineAnnotations(
  source: LineSource,
  layers: readonly { readonly id: string; readonly color: string; readonly notes: readonly MidiNote[] }[], // prettier-ignore
  notesById: ReadonlyMap<string, MidiNote>,
  maxGapTicks: number,
): RollAnnotations["links"] {
  if (source === "off") return [];
  return layers.flatMap(({ id, color, notes }) =>
    buildVoiceThreadSegments(
      notes.map((note) => ({ ...note, voiceId: id })),
      undefined,
      maxGapTicks,
    ).flatMap(({ fromNoteId, toNoteId }) => {
      const from = notesById.get(fromNoteId);
      const to = notesById.get(toNoteId);
      return from && to ? [{ from, to, color }] : [];
    }),
  );
}
