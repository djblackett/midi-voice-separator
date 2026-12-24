/**
 * Turns the bytes of an audio file into samples, with the webview's own decoder.
 *
 * The result has the sample rate of the output device, so that playback at normal speed
 * hands samples through unaltered. A stereo minute takes about 23 MB.
 */

export const MAX_RECORDING_MINUTES = 30;
/** Smaller files cannot be too long at any usual bit rate, so they are not probed. */
const PROBE_FROM_BYTES = 4 * 1024 * 1024;
const PROBE_TIMEOUT_MS = 5000;
const FALLBACK_SAMPLE_RATE = 48_000;

const unusable = (message: string) => new Error(message);
const tooLong = () =>
  unusable(
    `This recording is longer than ${MAX_RECORDING_MINUTES} minutes. Attach only the part that belongs to this piece.`,
  );

function deviceSampleRate(): number {
  try {
    const context = new AudioContext();
    const { sampleRate } = context;
    void context.close();
    return sampleRate;
  } catch {
    // No output device: the waveform is still worth having.
    return FALLBACK_SAMPLE_RATE;
  }
}

/** The length according to the file's header, or `null` if that cannot be had. */
function probeSeconds(bytes: ArrayBuffer): Promise<number | null> {
  const url = URL.createObjectURL(new Blob([bytes]));
  const element = document.createElement("audio");
  return new Promise<number | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), PROBE_TIMEOUT_MS);
    element.preload = "metadata";
    element.onloadedmetadata = () => {
      clearTimeout(timer);
      resolve(Number.isFinite(element.duration) ? element.duration : null);
    };
    element.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    element.src = url;
  }).finally(() => {
    element.onloadedmetadata = null;
    element.onerror = null;
    element.removeAttribute("src");
    element.load();
    URL.revokeObjectURL(url);
  });
}

export async function decodeRecording(bytes: ArrayBuffer): Promise<AudioBuffer> {
  if (typeof OfflineAudioContext !== "function") {
    throw unusable("Audio is unavailable here, so the recording cannot be opened.");
  }
  if (bytes.byteLength >= PROBE_FROM_BYTES) {
    // Before decoding: afterwards the memory would already have been needed.
    const seconds = await probeSeconds(bytes);
    if (seconds !== null && seconds > MAX_RECORDING_MINUTES * 60) {
      throw tooLong();
    }
  }
  let buffer: AudioBuffer;
  try {
    buffer = await new OfflineAudioContext(1, 1, deviceSampleRate()).decodeAudioData(bytes);
  } catch {
    throw unusable("The file is damaged, or in a format that cannot be decoded here.");
  }
  // For files whose header says nothing, and long ones at a very low bit rate.
  if (buffer.duration > MAX_RECORDING_MINUTES * 60) throw tooLong();
  if (!(buffer.duration > 0)) throw unusable("The file contains no sound.");
  return buffer;
}

export async function sha256Hex(bytes: ArrayBuffer): Promise<string | null> {
  // Absent outside secure contexts; localhost and the native shell are secure.
  if (!globalThis.crypto?.subtle) return null;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
