import { useEffect, useRef, useState } from "react";
import { cancelMusicAnalysis, readHarmony } from "../../lib/tauri/commands";
import {
  HarmonyReader,
  IDLE_READER,
  sameHarmonyInput,
  type HarmonyInput,
  type HarmonyReaderState,
} from "./harmonyReader";

/** The chords of `input`, read in the background. `null` reads nothing. */
export function useHarmonyReading(
  input: HarmonyInput | null,
): HarmonyReaderState & { readonly stale: boolean } {
  const [state, setState] = useState<HarmonyReaderState>(IDLE_READER);
  const reader = useRef<HarmonyReader | null>(null);
  useEffect(() => {
    const created = new HarmonyReader({
      read: readHarmony,
      cancel: (requestId) => void cancelMusicAnalysis(requestId),
      newRequestId: () => globalThis.crypto.randomUUID(),
      onChange: setState,
    });
    reader.current = created;
    return () => {
      created.dispose();
      reader.current = null;
    };
  }, []);
  useEffect(() => {
    reader.current?.want(input);
  }, [input]);
  return { ...state, stale: input !== null && !sameHarmonyInput(state.input, input) };
}
