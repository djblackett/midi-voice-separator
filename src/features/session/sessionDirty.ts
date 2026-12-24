import type { EditorDocument } from "../../app/editor/editorDocument";
import type { NamedSnapshot } from "../../app/editorSnapshots";
import type { BranchId } from "../../app/editor/editorBranch";
import { linkKey } from "../reference-audio/referenceLink";
import type { SessionPreferences, SessionState } from "./sessionFile";

/**
 * A cheap value identifying exactly the state a save would write.
 *
 * Documents are immutable and every editor command mints a new one, so object
 * identity is an exact equality test -- and a strictly better one than the
 * revision counter, which is not monotonic across undo (undo to revision 4 then
 * a fresh command returns to revision 5 with different content). Undoing back
 * to the saved document restores the very same object, so the session
 * correctly reads as clean again rather than staying falsely dirty.
 */
export interface SessionMarker {
  readonly documentA: EditorDocument;
  readonly documentB: EditorDocument | null;
  readonly snapshotsKey: string;
  readonly activeSide: BranchId;
  readonly preferencesKey: string;
  /** Which recording, and how it is aligned. How loud it is and how it is shown is not work. */
  readonly referenceKey: string;
}

/**
 * Snapshots are compared by value rather than array identity. A snapshot's
 * payload is immutable once created, so its id, name, and timestamp fully
 * describe the list -- and unlike identity, that survives the list being
 * rebuilt into an equal array.
 */
function snapshotsKey(snapshots: readonly NamedSnapshot[]): string {
  return snapshots
    .map((snapshot) => `${snapshot.id}:${snapshot.name}:${snapshot.createdAt}`)
    .join("|");
}

function preferencesKey(preferences: SessionPreferences): string {
  return JSON.stringify([
    preferences.separationStrategy,
    preferences.assignmentMode,
    preferences.maxVoiceCountInput,
    preferences.instrument,
    preferences.diffTargetId,
    preferences.pitchMarkers.map((marker) => [marker.id, marker.label, marker.pitch]),
    // Editing the cascade is setup work like moving a marker: it must mark
    // the session unsaved, or a rule list built and then closed is lost
    // without the guard ever asking.
    preferences.assignmentRules.map((rule) => [
      rule.id,
      rule.voiceId,
      rule.enabled,
      rule.channel,
      rule.minPitch,
      rule.maxPitch,
      rule.startBar,
      rule.endBar,
    ]),
  ]);
}

export function sessionMarker(state: SessionState): SessionMarker {
  return {
    documentA: state.branchA.present,
    documentB: state.branchB?.present ?? null,
    snapshotsKey: snapshotsKey(state.snapshots),
    activeSide: state.activeSide,
    preferencesKey: preferencesKey(state.preferences),
    referenceKey: linkKey(state.referenceAudio),
  };
}

/** A session with nothing saved yet is dirty only once it holds a project. */
export function isSessionDirty(saved: SessionMarker | null, current: SessionMarker): boolean {
  if (!saved) {
    return current.documentA.project !== null;
  }
  return (
    saved.documentA !== current.documentA ||
    saved.documentB !== current.documentB ||
    saved.snapshotsKey !== current.snapshotsKey ||
    saved.activeSide !== current.activeSide ||
    saved.preferencesKey !== current.preferencesKey ||
    saved.referenceKey !== current.referenceKey
  );
}

/** Title-bar style label: the file name plus an unsaved-changes marker. */
export function formatSessionLabel(sessionPath: string | null, isDirty: boolean): string {
  const name = sessionPath === null ? "Unsaved session" : fileNameFromPath(sessionPath);
  return isDirty ? `${name} •` : name;
}

export function fileNameFromPath(path: string): string {
  const segments = path.split(/[\\/]/);
  return segments[segments.length - 1] || path;
}
