/**
 * What the webviews of both hosts were found to decode. Kept in step with
 * `REFERENCE_AUDIO_EXTENSIONS` in the engine, which refuses to read anything else.
 */
export const REFERENCE_AUDIO_EXTENSIONS = [
  "wav",
  "mp3",
  "flac",
  "ogg",
  "oga",
  "opus",
  "m4a",
] as const;

export const REFERENCE_AUDIO_FILTER = {
  name: "Recordings",
  extensions: REFERENCE_AUDIO_EXTENSIONS,
};
