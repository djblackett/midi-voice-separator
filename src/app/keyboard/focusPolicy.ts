/**
 * Who owns a key press: the focused control or the application's shortcuts.
 *
 * A mouse click leaves keyboard focus on the button, select or checkbox it
 * pressed. Without a policy the next Space then "presses" that control again
 * instead of starting playback, and a focused select swallows every shortcut.
 *
 * The policy, in one sentence: a control keeps the keys it genuinely needs,
 * and Space activates a control only if the user moved to it with the keyboard.
 *
 * - Text entry (text, number and similar inputs, textareas, editable content)
 *   keeps every key.
 * - A select keeps every key when it was reached from the keyboard. After a
 *   pointer interaction it keeps only the keys that change its value, and a
 *   completed pointer selection returns focus to the page (`blurAfterPointerChange`).
 * - A slider, scrollbar or divider keeps the keys that move it (arrows, Home/End,
 *   Page Up/Down), also those it has no use for: an arrow key on a loop bracket must
 *   never reach past it and move notes.
 * - A menu, list box or dialog that is open keeps every key pressed without Ctrl or Cmd.
 * - Buttons and other Space-activated controls keep Space only when focus
 *   arrived by keyboard (Tab, a shortcut). After a click, Space belongs to the
 *   application and the control is not activated a second time.
 * - Anything else (the page, canvases, lanes) leaves every key to the application.
 *
 * "Focus arrived by keyboard" is tracked here rather than read from
 * `:focus-visible`, because Chromium starts matching `:focus-visible` on a
 * mouse-focused button as soon as any key is pressed, which is exactly the
 * moment the answer is needed.
 */

export type FocusOrigin = "pointer" | "keyboard";

export type ControlKind =
  /** Text, number, search and other inputs, textareas and editable content. */
  | "text"
  | "select"
  | "slider"
  /** An item of an open menu or list box, or a control in a dialog. */
  | "popup"
  /** Buttons, checkboxes, radios, links, summaries and ARIA equivalents. */
  | "activator"
  | "other";

/** The keys a select or slider uses to move its value. */
const VALUE_KEYS: ReadonlySet<string> = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

const SELECT_KEYS: ReadonlySet<string> = new Set([...VALUE_KEYS, "Enter"]);

/** Whether the focused control, rather than the application, handles `key`. */
export function controlOwnsKey(kind: ControlKind, origin: FocusOrigin, key: string): boolean {
  switch (kind) {
    case "text":
    case "popup":
      return true;
    case "select":
      return origin === "keyboard" || SELECT_KEYS.has(key);
    case "slider":
      return VALUE_KEYS.has(key);
    case "activator":
      return key === " " && origin === "keyboard";
    case "other":
      return false;
  }
}

/**
 * Space is the one key a pointer-focused control would otherwise act on
 * natively, so the application must also cancel that native action.
 */
export function spaceWouldActivateControl(kind: ControlKind, origin: FocusOrigin): boolean {
  return (kind === "activator" || kind === "select") && origin === "pointer";
}

const NON_TEXT_INPUT_TYPES: ReadonlySet<string> = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

const ACTIVATOR_ROLES: ReadonlySet<string> = new Set([
  "button",
  "checkbox",
  "link",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radio",
  "switch",
  "tab",
]);

const VALUE_ROLES: ReadonlySet<string> = new Set([
  "slider",
  "scrollbar",
  "separator",
  "spinbutton",
]);

const POPUP_SELECTOR = '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]';

/**
 * Whether Enter presses the focused control, because the user went to it with the
 * keyboard. An application command on plain Enter must then wait.
 */
export function enterPressesControl(event: Pick<KeyboardEvent, "key" | "target">): boolean {
  const element = event.target instanceof Element ? event.target : null;
  return (
    event.key === "Enter" &&
    classifyControl(element) === "activator" &&
    focusOriginOf(element) === "keyboard"
  );
}

/** Reads how a focused element behaves with the keyboard. */
export function classifyControl(element: Element | null): ControlKind {
  if (!(element instanceof HTMLElement)) {
    return "other";
  }
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) {
    return "text";
  }
  if (element instanceof HTMLSelectElement) {
    return "select";
  }
  if (element instanceof HTMLInputElement) {
    if (element.type === "range") {
      return "slider";
    }
    return NON_TEXT_INPUT_TYPES.has(element.type) ? "activator" : "text";
  }
  if (element.closest(POPUP_SELECTOR) !== null) {
    return "popup";
  }
  if (
    element instanceof HTMLButtonElement ||
    element.tagName === "SUMMARY" ||
    (element instanceof HTMLAnchorElement && element.hasAttribute("href"))
  ) {
    return "activator";
  }
  const role = element.getAttribute("role");
  if (role !== null && VALUE_ROLES.has(role)) {
    return "slider";
  }
  return role !== null && ACTIVATOR_ROLES.has(role) ? "activator" : "other";
}

// --- Focus origin tracking -----------------------------------------------

const pointerFocused = new WeakSet<Element>();
let pointerIsDown = false;
let lastInput: "pointer" | "keyboard" | null = null;
/** The pointer-focused control the window left behind when it lost focus. */
let leftBehind: Element | null = null;

export function focusOriginOf(element: Element | null): FocusOrigin {
  return element !== null && pointerFocused.has(element) ? "pointer" : "keyboard";
}

/** Whether the next Space keyup must also be cancelled (see `claimSpace`). */
let spaceClaimed = false;

/** Marks the current Space press as the application's, so no control also acts on it. */
export function claimSpace(event: Pick<KeyboardEvent, "preventDefault">): void {
  event.preventDefault();
  spaceClaimed = true;
}

/**
 * Installs the document-level listeners the policy depends on. Returns a
 * function that removes them. Call once, from the application root.
 */
export function installFocusPolicy(target: Document = document): () => void {
  const markPointerFocus = () => {
    const active = target.activeElement;
    if (active !== null && active !== target.body) {
      pointerFocused.add(active);
    }
  };
  const onPointerDown = (event: Event) => {
    pointerIsDown = true;
    lastInput = "pointer";
    // A click on the control that already has focus does not move focus, so
    // record the pointer interaction on it directly.
    if (event.target instanceof Element) {
      const active = target.activeElement;
      if (active !== null && active.contains(event.target)) {
        pointerFocused.add(active);
      }
    }
  };
  const onPointerEnd = () => {
    pointerIsDown = false;
  };
  const onClick = (event: Event) => {
    // A label click focuses its control after the pointer is released.
    if (event.target instanceof Element && event.target.closest("label") !== null) {
      markPointerFocus();
    }
  };
  const onFocusIn = (event: Event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    // Coming back to the window focuses the same control again, without a pointer.
    // Nobody moved to it with the keyboard, so Space still belongs to the transport.
    const returning = event.target === leftBehind;
    leftBehind = null;
    if (pointerIsDown || returning) {
      pointerFocused.add(event.target);
    } else {
      pointerFocused.delete(event.target);
    }
  };
  const onWindowBlur = () => {
    const active = target.activeElement;
    leftBehind = active !== null && pointerFocused.has(active) ? active : null;
    // A release outside the window is never reported.
    pointerIsDown = false;
  };
  const onKeyDownCapture = () => {
    lastInput = "keyboard";
  };
  const onKeyUpCapture = (event: KeyboardEvent) => {
    if (event.key === " " && spaceClaimed) {
      spaceClaimed = false;
      // Firefox and Safari press a button on the keyup.
      event.preventDefault();
    }
  };
  const onChangeCapture = (event: Event) => {
    blurAfterPointerChange(event.target, lastInput);
  };

  target.addEventListener("pointerdown", onPointerDown, true);
  target.addEventListener("pointerup", onPointerEnd, true);
  target.addEventListener("pointercancel", onPointerEnd, true);
  target.addEventListener("click", onClick, true);
  target.addEventListener("focusin", onFocusIn, true);
  target.addEventListener("keydown", onKeyDownCapture, true);
  target.addEventListener("keyup", onKeyUpCapture, true);
  target.addEventListener("change", onChangeCapture, true);
  target.defaultView?.addEventListener("blur", onWindowBlur);
  return () => {
    target.removeEventListener("pointerdown", onPointerDown, true);
    target.removeEventListener("pointerup", onPointerEnd, true);
    target.removeEventListener("pointercancel", onPointerEnd, true);
    target.removeEventListener("click", onClick, true);
    target.removeEventListener("focusin", onFocusIn, true);
    target.removeEventListener("keydown", onKeyDownCapture, true);
    target.removeEventListener("keyup", onKeyUpCapture, true);
    target.removeEventListener("change", onChangeCapture, true);
    target.defaultView?.removeEventListener("blur", onWindowBlur);
  };
}

/**
 * A completed dropdown choice made with the pointer returns focus to the page,
 * so the next shortcut or Space reaches the application. A change made with the
 * keyboard (arrow keys on a focused select) keeps focus, since that user is
 * still working in the control.
 */
export function blurAfterPointerChange(
  target: EventTarget | null,
  lastInputKind: "pointer" | "keyboard" | null,
): void {
  if (lastInputKind === "pointer" && target instanceof HTMLSelectElement) {
    target.blur();
  }
}

/**
 * The keydown policy for the application's own shortcut handler: whether the
 * focused control owns this key, and whether the application must cancel the
 * control's native Space action.
 */
export function keyOwnership(
  event: Pick<KeyboardEvent, "key" | "target" | "ctrlKey" | "metaKey">,
): {
  readonly controlOwnsKey: boolean;
  readonly cancelNativeSpace: boolean;
} {
  const element = event.target instanceof Element ? event.target : null;
  const kind = classifyControl(element);
  const origin = focusOriginOf(element);
  const isCommand = event.ctrlKey || event.metaKey;
  const owns = controlOwnsKey(kind, origin, event.key) && !(kind === "popup" && isCommand);
  return {
    controlOwnsKey: owns,
    cancelNativeSpace: event.key === " " && !owns && spaceWouldActivateControl(kind, origin),
  };
}
