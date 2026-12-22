/**
 * What ending playback does with the playhead. A preference of the person at this
 * machine, like a volume knob: it is kept by the browser (or the native web view),
 * never in a session, the document or its undo history.
 */
export type StopBehaviour = "return" | "stay";

const STOP_BEHAVIOURS: Record<StopBehaviour, { readonly label: string; readonly hint: string }> = {
  return: {
    label: "Return to start",
    hint: "Space ends playback and goes back to the loop start or, without a loop, to where playback began",
  },
  stay: {
    label: "Remain at playhead",
    hint: "Space pauses, and goes on from the same place",
  },
};

export const stopBehaviourOf = (behaviour: StopBehaviour) => STOP_BEHAVIOURS[behaviour];

export const otherStopBehaviour = (behaviour: StopBehaviour): StopBehaviour =>
  behaviour === "return" ? "stay" : "return";

export const DEFAULT_STOP_BEHAVIOUR: StopBehaviour = "return";
const STORAGE_KEY = "chiptune-voice-separator.transport.on-stop";

/** Storage can be missing or refuse (private windows, policy); the default then applies. */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadStopBehaviour(
  from: Pick<Storage, "getItem"> | null = storage(),
): StopBehaviour {
  try {
    const saved = from?.getItem(STORAGE_KEY);
    return saved === "return" || saved === "stay" ? saved : DEFAULT_STOP_BEHAVIOUR;
  } catch {
    return DEFAULT_STOP_BEHAVIOUR;
  }
}

export function saveStopBehaviour(
  behaviour: StopBehaviour,
  to: Pick<Storage, "setItem"> | null = storage(),
): void {
  try {
    to?.setItem(STORAGE_KEY, behaviour);
  } catch {
    // It still applies until the application closes.
  }
}
