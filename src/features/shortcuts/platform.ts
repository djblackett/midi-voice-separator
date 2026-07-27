/**
 * Whether to name the `ctrlOrMeta` modifier "Cmd"/"Option" rather than
 * "Ctrl"/"Alt". Read once at module load: the platform cannot change mid-run,
 * and keeping it out of `commandCatalog` leaves that module free of globals.
 */
export const IS_MAC_PLATFORM =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
