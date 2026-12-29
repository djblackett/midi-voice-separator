import { useRef, useState, useEffect } from "react";
import { planPaste, type Alignment, type Fragment } from "./fragment";
import { cellAt } from "./passageLoop";
import { formatMusicalPosition, type MusicalGrid } from "./timeline";

export function PasteDialog({
  fragment,
  grid,
  tick,
  destination,
  close,
  apply,
}: {
  fragment: Fragment;
  grid: MusicalGrid;
  tick: number;
  destination: string;
  close: () => void;
  apply: (mode: Alignment, tick: number, transpose: number, single: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const [mode, setMode] = useState<Alignment>("beat");
  const [position, setPosition] = useState(tick);
  const [transpose, setTranspose] = useState(0);
  const [single, setSingle] = useState(false);
  function step(direction: number) {
    if (!Number.isSafeInteger(position)) return;
    const cell = cellAt(grid, position, mode === "bar" ? "bar" : "beat");
    const next =
      direction > 0
        ? cell.endTick
        : cellAt(grid, Math.max(0, cell.startTick - 1), mode === "bar" ? "bar" : "beat").startTick;
    if (next < grid.endTick) setPosition(next);
  }
  const plan = planPaste(fragment, grid, position, mode, transpose, single);
  return (
    <dialog
      ref={dialog}
      className="fragment"
      aria-label="Paste options"
      onCancel={close}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (plan.notes) apply(mode, position, transpose, single);
        }}
      >
        <strong>
          Paste {fragment.notes.length} notes into {destination}
        </strong>
        <label>
          Align{" "}
          <select value={mode} onChange={(e) => setMode(e.target.value as Alignment)}>
            <option value="onset">Normal · first onset</option>
            <option value="beat">Beat-relative</option>
            <option value="bar">Bar-relative</option>
          </select>
        </label>
        <label>
          Destination tick{" "}
          <input
            type="number"
            required
            min={0}
            max={grid.endTick - 1}
            value={position}
            onChange={(e) => setPosition(e.target.valueAsNumber)}
          />
        </label>
        <div>
          {[-1, 1].map((direction) => (
            <button type="button" key={direction} onClick={() => step(direction)}>
              {direction < 0 ? "Previous" : "Next"} {mode === "bar" ? "bar" : "beat"}
            </button>
          ))}
        </div>
        <label>
          Semitones{" "}
          <input
            type="number"
            required
            value={transpose}
            onChange={(e) => setTranspose(e.target.valueAsNumber)}
          />
        </label>
        <div>
          {[-12, -1, 1, 12].map((step) => (
            <button key={step} type="button" onClick={() => setTranspose(transpose + step)}>
              {step > 0 ? "+" : ""}
              {step}
            </button>
          ))}
        </div>
        <label>
          <input type="checkbox" checked={single} onChange={(e) => setSingle(e.target.checked)} />{" "}
          Rhythm on one pitch
        </label>
        <output>
          {plan.notes
            ? `First onset ${formatMusicalPosition(grid, plan.start)} · tick ${plan.start} · first pitch ${plan.notes.find((n) => n.startTick === plan.start)!.pitch}`
            : plan.error}
        </output>
        <div>
          <button disabled={!plan.notes}>Paste notes</button>{" "}
          <button type="button" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
