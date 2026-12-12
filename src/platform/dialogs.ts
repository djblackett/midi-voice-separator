import { confirm } from "@tauri-apps/plugin-dialog";
import { isBrowserRuntime } from "./runtime";

/**
 * Asks the user to confirm a destructive action. Native: the Tauri warning
 * dialog. Browser: the browser's own `confirm`. If no prompt can be shown at
 * all, resolves `false`, so work is never silently discarded.
 */
export async function confirmAction(message: string, title: string): Promise<boolean> {
  if (isBrowserRuntime()) {
    try {
      return window.confirm(message);
    } catch {
      return false;
    }
  }
  try {
    return await confirm(message, { title, kind: "warning" });
  } catch {
    return false;
  }
}
