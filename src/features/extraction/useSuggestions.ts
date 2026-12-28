import { useMemo, useRef, useState } from "react";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import { reassignVoices } from "../../lib/tauri/commands";
import { ownerOf } from "../../domain/midi/noteOwnership";
import { findTrack, type ExtractionState } from "../../domain/midi/partExtraction";
import {
  arpeggioSuggestions,
  continuationSuggestions,
  repeatSuggestions,
  SUGGESTION_SOURCES,
  voiceSuggestions,
  type Suggestion,
  type SuggestionContext,
  type SuggestionSource,
} from "./partSuggestions";

/** A separator run made with the tracks as they were then. */
interface SeparatorRun {
  readonly notes: readonly MidiNote[];
  readonly ownership: ExtractionState["ownership"];
  readonly assigned: readonly MidiNote[];
  readonly milliseconds: number;
}

/**
 * Hints for the notes still unassigned, worked out from the notes and tracks as they are
 * at this moment, so none can be out of date. The separator run is the exception: it
 * takes a while, so it belongs to the notes it was given and is dropped when they change.
 */
export function useSuggestions(
  project: MidiProject,
  extraction: ExtractionState,
  context: SuggestionContext,
  open: boolean,
) {
  const [source, setSource] = useState<SuggestionSource>("repeats");
  const [run, setRun] = useState<SeparatorRun | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const latest = useRef({ project, extraction });
  latest.current = { project, extraction };
  const request = useRef(0);

  const current = run?.notes === project.notes ? run : null;
  const all = useMemo<readonly Suggestion[]>(() => {
    if (!open) return [];
    switch (source) {
      case "repeats":
        return repeatSuggestions(context);
      case "voice":
        return voiceSuggestions(context);
      case "arpeggio":
        return arpeggioSuggestions(context);
      case "continue":
        return current ? continuationSuggestions(current.assigned, context) : [];
    }
  }, [open, source, context, current]);
  /** Dismissing answers this set of notes; a changed suggestion is a new question. */
  const keyOf = ({ id, noteIds }: Suggestion) => `${id}:${noteIds.length}:${noteIds[0]}`;
  const suggestions = all.filter((suggestion) => !dismissed.has(keyOf(suggestion)));

  async function runSeparator() {
    const id = ++request.current;
    const { notes } = project;
    const { ownership } = extraction;
    const locks: Record<string, string> = {};
    for (const note of notes) {
      const owner = findTrack(extraction, ownerOf(ownership, note.id));
      if (owner) locks[note.id] = owner.id;
    }
    setRunning(true);
    setError("");
    const started = performance.now();
    try {
      // A locked note keeps the voice it is given, so a track's notes become the
      // beginning of a voice, and whatever joins that voice is a guess at more of it.
      const { project: assigned } = await reassignVoices(
        project,
        locks,
        undefined,
        "BALANCED",
        "GREEDY",
      );
      if (id !== request.current) return;
      if (latest.current.project.notes !== notes) {
        setError("The notes changed meanwhile, so the answer was dropped. Run it again");
        return;
      }
      setRun({
        notes,
        ownership,
        assigned: assigned.notes,
        milliseconds: performance.now() - started,
      });
    } catch (failure) {
      if (id === request.current) {
        setError((failure as { message?: string })?.message ?? "The separator could not be run");
      }
    } finally {
      if (id === request.current) setRunning(false);
    }
  }

  return {
    sources: SUGGESTION_SOURCES,
    source,
    setSource(next: SuggestionSource) {
      setSource(next);
      setActiveId(null);
    },
    suggestions,
    dismissedCount: all.length - suggestions.length,
    active: suggestions.find(({ id }) => id === activeId) ?? null,
    setActive: (suggestion: Suggestion | null) => setActiveId(suggestion?.id ?? null),
    dismiss(suggestion: Suggestion) {
      setDismissed((before) => new Set([...before, keyOf(suggestion)]));
      if (activeId === suggestion.id) setActiveId(null);
    },
    restore: () => setDismissed(new Set()),
    separator: {
      run: runSeparator,
      /** Its answer, if there is one, is ignored: the engine cannot stop halfway. */
      cancel() {
        request.current += 1;
        setRunning(false);
      },
      running,
      error,
      done: current !== null,
      milliseconds: current?.milliseconds ?? 0,
      /** Tracks were changed after the run, so a new one could answer differently. */
      outdated: current !== null && current.ownership !== extraction.ownership,
    },
  };
}

export type Suggestions = ReturnType<typeof useSuggestions>;
