import { describe, expect, it } from "vitest";
import { controlOwnsKey, spaceWouldActivateControl, type ControlKind } from "./focusPolicy";

describe("controlOwnsKey", () => {
  it("leaves every key to a text field, whatever focused it", () => {
    for (const key of [" ", "a", "x", "ArrowLeft", "Home", "Backspace"]) {
      expect(controlOwnsKey("text", "pointer", key)).toBe(true);
      expect(controlOwnsKey("text", "keyboard", key)).toBe(true);
    }
  });

  it("gives Space to a button only when the keyboard focused it", () => {
    expect(controlOwnsKey("activator", "keyboard", " ")).toBe(true);
    expect(controlOwnsKey("activator", "pointer", " ")).toBe(false);
  });

  it("never lets a button keep application shortcuts", () => {
    for (const origin of ["pointer", "keyboard"] as const) {
      for (const key of ["x", "u", "i", "ArrowRight", "Escape", "Enter", "="]) {
        expect(controlOwnsKey("activator", origin, key)).toBe(false);
      }
    }
  });

  it("keeps all keys for a select reached by keyboard", () => {
    for (const key of [" ", "b", "ArrowDown", "Enter"]) {
      expect(controlOwnsKey("select", "keyboard", key)).toBe(true);
    }
  });

  it("returns letters and Space to the application after a pointer select, but not its value keys", () => {
    expect(controlOwnsKey("select", "pointer", " ")).toBe(false);
    expect(controlOwnsKey("select", "pointer", "i")).toBe(false);
    expect(controlOwnsKey("select", "pointer", "ArrowDown")).toBe(true);
    expect(controlOwnsKey("select", "pointer", "Enter")).toBe(true);
  });

  it("keeps a slider's movement keys and gives it no others", () => {
    for (const key of [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End",
      "PageUp",
    ]) {
      expect(controlOwnsKey("slider", "pointer", key)).toBe(true);
    }
    expect(controlOwnsKey("slider", "pointer", " ")).toBe(false);
    expect(controlOwnsKey("slider", "keyboard", "x")).toBe(false);
  });

  it("leaves every key to an open menu, list or dialog", () => {
    for (const key of [" ", "ArrowUp", "ArrowLeft", "Enter", "x"]) {
      expect(controlOwnsKey("popup", "pointer", key)).toBe(true);
      expect(controlOwnsKey("popup", "keyboard", key)).toBe(true);
    }
  });

  it("leaves everything to the application for other elements", () => {
    for (const key of [" ", "ArrowUp", "x"]) {
      expect(controlOwnsKey("other", "keyboard", key)).toBe(false);
    }
  });
});

describe("spaceWouldActivateControl", () => {
  it("is true only for a pointer-focused control that Space would act on", () => {
    const kinds: ControlKind[] = ["text", "select", "slider", "activator", "other"];
    const risky = kinds.filter((kind) => spaceWouldActivateControl(kind, "pointer"));
    expect(risky).toEqual(["select", "activator"]);
    expect(kinds.some((kind) => spaceWouldActivateControl(kind, "keyboard"))).toBe(false);
  });
});
