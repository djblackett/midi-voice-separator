import { importMidi, type AssignmentOperationResult } from "../../lib/tauri/commands";
import { pickFile, type FileFilter } from "../../platform/files";

export const MIDI_FILE_FILTERS: readonly FileFilter[] = [
  {
    name: "MIDI files",
    extensions: ["mid", "midi"],
  },
];

export async function selectAndImportMidi(): Promise<AssignmentOperationResult | null> {
  const selectedPath = await pickFile(MIDI_FILE_FILTERS);

  if (selectedPath === null) {
    return null;
  }

  return importMidi(selectedPath);
}
