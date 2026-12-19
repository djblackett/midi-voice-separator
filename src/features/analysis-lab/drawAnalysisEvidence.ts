import type { MidiNote } from "../../domain/midi/midiProject";
import type { PianoRollViewport } from "../../domain/midi/viewport";
import type { ViewGeometry } from "../piano-roll/viewGeometry";
import type { LabOverlay } from "./useAnalysisLab";

/** Paint only visible links and selected evidence, using the roll's own geometry. */
export function drawAnalysisEvidence(
  context: CanvasRenderingContext2D,
  overlay: LabOverlay,
  notes: ReadonlyMap<string, MidiNote>,
  viewport: PianoRollViewport,
  geometry: ViewGeometry,
  soloVoiceId: string | null,
  changed: ReadonlySet<string> | null,
) {
  const rect = (id: string) => {
    const note = notes.get(id);
    return note && (!soloVoiceId || note.voiceId === soloVoiceId) && (!changed || changed.has(id))
      ? geometry.noteRect(note)
      : null;
  };
  context.save();
  context.beginPath();
  context.rect(geometry.gutterWidth, 0, viewport.width - geometry.gutterWidth, viewport.height);
  context.clip();
  if (overlay.layers.has("resolutions")) {
    context.strokeStyle = "#efcc8f99";
    context.lineWidth = 1.5;
    const links = overlay.model.resolutions.overlapping(viewport.startTick, viewport.endTick);
    let count = 0;
    for (const { resolution } of links) {
      if (!resolution.accepted) continue;
      const from = rect(overlay.model.input.notes[resolution.from].id);
      const to = rect(overlay.model.input.notes[resolution.to].id);
      if (!from || !to) continue;
      context.beginPath();
      context.moveTo(from.right, (from.top + from.bottom) / 2);
      context.lineTo(to.left, (to.top + to.bottom) / 2);
      context.stroke();
      if (++count >= 200) break;
    }
  }
  context.lineWidth = 2;
  for (const [ids, color] of [
    [overlay.supporting, "#b9f3d1"],
    [overlay.contrary, "#ffad8c"],
  ] as const) {
    context.strokeStyle = color;
    for (const id of ids) {
      const box = rect(id);
      if (box)
        context.strokeRect(
          box.left,
          box.top,
          Math.max(2, box.right - box.left),
          box.bottom - box.top,
        );
    }
  }
  context.restore();
}
