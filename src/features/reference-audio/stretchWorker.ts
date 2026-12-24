import { TimeStretcher, type SampleSlice } from "./timeStretch";

// Runs the stretcher away from the page. The page sends each frame's samples along, so
// the recording itself is never copied here as a whole.

export type StretchRequest =
  | { readonly kind: "open"; readonly id: number; readonly sampleRate: number }
  | {
      readonly kind: "render";
      readonly id: number;
      readonly positions: Float64Array;
      readonly slice: SampleSlice;
    }
  | { readonly kind: "close"; readonly id: number };

export interface StretchReply {
  readonly id: number;
  readonly channels: readonly Float32Array[];
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<StretchRequest>) => void;
  postMessage: (reply: StretchReply, transfer: Transferable[]) => void;
};
const streams = new Map<number, TimeStretcher>();

scope.onmessage = ({ data }) => {
  switch (data.kind) {
    case "open":
      streams.set(data.id, new TimeStretcher(data.sampleRate));
      return;
    case "close":
      streams.delete(data.id);
      return;
    case "render": {
      const channels = streams.get(data.id)?.render(data.positions, data.slice);
      if (channels) {
        scope.postMessage(
          { id: data.id, channels },
          channels.map(({ buffer }) => buffer),
        );
      }
    }
  }
};
