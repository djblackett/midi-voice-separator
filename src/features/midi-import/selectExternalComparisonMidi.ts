import { pickFile } from "../../platform/files";
import { MIDI_FILE_FILTERS } from "./importMidi";

/** Selects a MIDI file that will remain an immutable external comparison reference. */
export async function selectExternalComparisonMidi(): Promise<string | null> {
  return pickFile(MIDI_FILE_FILTERS);
}
