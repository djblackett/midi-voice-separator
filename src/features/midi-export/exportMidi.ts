import type { MidiProject } from "../../domain/midi/midiProject";
import { exportMidi, type ExportMidiResult } from "../../lib/tauri/commands";
import { chooseSaveTarget, deliverSavedFile } from "../../platform/files";

function defaultExportName(fileName: string, contents: string): string {
  return `${fileName.replace(/\.(mid|midi)$/i, "")}-${contents}.mid`;
}

export async function selectAndExportMidi(
  project: MidiProject,
  contents: "voices" | "parts" = "voices",
): Promise<ExportMidiResult | null> {
  const selectedPath = await chooseSaveTarget(
    defaultExportName(project.fileName, contents),
    [
      {
        name: "MIDI files",
        extensions: ["mid"],
      },
    ],
    "exports",
  );

  if (selectedPath === null) {
    return null;
  }

  const result = await exportMidi(selectedPath, project);
  deliverSavedFile(result.path);
  return result;
}
