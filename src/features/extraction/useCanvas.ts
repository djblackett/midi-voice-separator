import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export interface ElementSize {
  readonly width: number;
  readonly height: number;
  /** Width taken by a vertical scrollbar, 0 when there is none or it overlays. */
  readonly scrollbar: number;
}

/** The element's content box, tracked through every layout change. */
export function useElementSize(ref: RefObject<HTMLElement | null>): ElementSize {
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0, scrollbar: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
        scrollbar: Math.max(0, element.offsetWidth - element.clientWidth),
      };
      setSize((current) =>
        current.width === next.width &&
        current.height === next.height &&
        current.scrollbar === next.scrollbar
          ? current
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** A canvas redrawn at device resolution whenever `draw` changes identity. */
export function useCanvas(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): RefObject<HTMLCanvasElement | null> {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || width <= 0 || height <= 0) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    const pixelWidth = Math.floor(width * ratio);
    const pixelHeight = Math.floor(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(context);
  }, [width, height, draw]);
  return ref;
}

/**
 * A wheel listener that may call `preventDefault`. React attaches `onWheel`
 * passively, which would let Ctrl+wheel zoom the whole page.
 */
export function useWheel(
  ref: RefObject<HTMLElement | null>,
  handler: (event: WheelEvent) => void,
): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const listener = (event: WheelEvent) => latest.current(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [ref]);
}
