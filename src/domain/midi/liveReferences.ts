export function pruneLiveNoteIds(
  references: ReadonlySet<string>,
  liveNoteIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const next = new Set([...references].filter((noteId) => liveNoteIds.has(noteId)));
  return next.size === references.size ? references : next;
}

export function pruneLiveVoiceId(
  voiceId: string | null,
  liveVoiceIds: ReadonlySet<string>,
): string | null {
  return voiceId !== null && !liveVoiceIds.has(voiceId) ? null : voiceId;
}
