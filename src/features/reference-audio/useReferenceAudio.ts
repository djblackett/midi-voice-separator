import { useEffect, useState, useSyncExternalStore } from "react";
import { locateReferenceAudio, readReferenceAudio } from "../../lib/tauri/commands";
import { pickFile } from "../../platform/files";
import { decodeRecording, sha256Hex } from "./decodeRecording";
import { REFERENCE_AUDIO_FILTER } from "./referenceFormats";
import { ReferenceLoader, type ReferenceBackend, type ReferenceState } from "./referenceLoader";

const hostBackend: ReferenceBackend = {
  read: readReferenceAudio,
  locate: ({ path, relativePath, byteLength }, sessionPath) =>
    locateReferenceAudio({ path, relativePath, byteLength, sessionPath }),
  digest: sha256Hex,
  decode: decodeRecording,
};

/** The application's one reference recording, with the actions a component may ask for. */
export interface ReferenceAudio {
  readonly state: ReferenceState;
  readonly loader: ReferenceLoader;
  /** Asks for a file, and attaches it or puts it in the place of the present one. */
  readonly choose: () => void;
  /** Asks where the missing file is. */
  readonly locate: () => void;
  /** Looks for the file again: a drive may have been connected since. */
  readonly retry: () => void;
}

export function useReferenceAudio(options: {
  readonly sessionPath: () => string | null;
  readonly onError: (error: unknown) => void;
}): ReferenceAudio {
  const [loader] = useState(() => new ReferenceLoader(hostBackend));
  const state = useSyncExternalStore(loader.subscribe, loader.getState);
  useEffect(() => () => loader.reset(), [loader]);
  const pickThen = (action: (path: string) => Promise<void>) => () => {
    // Another project may be opened while the dialog, or an upload, is under way.
    const isStillWanted = loader.guard();
    pickFile([REFERENCE_AUDIO_FILTER])
      .then((path) => (path !== null && isStillWanted() ? action(path) : undefined))
      .catch(options.onError);
  };
  return {
    state,
    loader,
    choose: pickThen(loader.attach),
    locate: pickThen(loader.locate),
    retry: () => void loader.retry(options.sessionPath()),
  };
}
