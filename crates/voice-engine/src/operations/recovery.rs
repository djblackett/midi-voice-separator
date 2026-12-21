//! Crash-recovery store for editor sessions.
//!
//! Autosave writes the complete session (the imported notes included) to an
//! application-managed folder, never to the user's own `.cvsproj`, so a
//! session that was never saved can be recovered after the app is closed,
//! crashes or is killed. Each open session writes to its own *slot*, so
//! importing another file or opening another session never overwrites the
//! recoverable copy of earlier work.
//!
//! Guarantees, and how they are kept:
//!
//! - **No torn files.** A write goes to a unique temporary file that is flushed
//!   to disk (`sync_all`) before it is renamed into place. A crash leaves either
//!   the old copy or the new one, never a mixture.
//! - **Corruption is detected, not trusted.** Every record carries the length
//!   and an FNV-1a hash of its session payload. A record that fails to parse or
//!   to verify is ignored in favour of the newest one that does.
//! - **One older generation is kept.** The previous good copy is renamed to
//!   `<slot>.prev.json` before the new one takes its place, so a latest copy
//!   damaged after it was written (by a disk fault or a person) still leaves
//!   the one before it.
//! - **Discarding is reversible for a while.** Discarding marks a slot instead
//!   of deleting it; marked slots are removed after `DISCARDED_RETENTION_MS`.
//!   Only an explicit save (which makes the work durable elsewhere) or an
//!   explicit delete removes a slot at once.
//! - **Bounded growth without deleting the only copy of recent work.** Beyond
//!   `MAX_ACTIVE_SLOTS`, only slots older than `STALE_ACTIVE_MS` are removed,
//!   oldest first.
//!
//! Ordering between writes is the caller's job: the frontend keeps at most one
//! write per slot in flight, in order. These functions are plain blocking code
//! so both hosts can run them off their UI thread.

use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
};

use serde::{Deserialize, Serialize};

use crate::error::AppError;

use super::session::{summarize_session_contents, SessionSummary};

const RECOVERY_DIR: &str = "recovery";
/// The single-slot file written by earlier versions; migrated on first list.
const LEGACY_RECOVERY_FILE_NAME: &str = "recovery.cvsproj.json";
const CURRENT_SUFFIX: &str = ".json";
const PREVIOUS_SUFFIX: &str = ".prev.json";
const DISCARDED_SUFFIX: &str = ".discarded";
const TEMP_MARKER: &str = ".tmp-";
const RECORD_FORMAT: u32 = 1;
const MAX_SLOT_ID_LENGTH: usize = 64;

const DAY_MS: f64 = 24.0 * 60.0 * 60.0 * 1000.0;
/// How long a discarded slot stays recoverable.
pub const DISCARDED_RETENTION_MS: f64 = 7.0 * DAY_MS;
/// Active slots kept regardless of age.
pub const MAX_ACTIVE_SLOTS: usize = 20;
/// Age after which an active slot beyond the cap may be removed.
pub const STALE_ACTIVE_MS: f64 = 30.0 * DAY_MS;
/// Temporary files older than this belong to a write that never finished.
const ORPHAN_TEMP_MS: f64 = 60.0 * 60.0 * 1000.0;

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

/// What is stored on disk for one generation of a slot.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RecoveryRecord {
    format: u32,
    slot_id: String,
    session_path: Option<String>,
    saved_at: f64,
    contents_length: u64,
    contents_hash: String,
    #[serde(default)]
    summary: SessionSummary,
    contents: String,
}

/// A recoverable session as the frontend restores it.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecoveredSessionDto {
    pub slot_id: String,
    /// The `.cvsproj` this work belongs to, or `null` for a never-saved session.
    pub session_path: Option<String>,
    pub saved_at: f64,
    pub contents: String,
    /// The newest copy was unreadable, so an older generation was used.
    pub from_older_copy: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum RecoveryStatus {
    /// The newest copy verified.
    Ok,
    /// The newest copy was damaged; an older verified copy is available.
    OlderCopy,
    /// No copy of this slot verifies. Kept so the musician is told, never
    /// silently dropped.
    Unreadable,
}

/// One slot, as listed in the recovery prompt. Carries no session payload.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecoverySummaryDto {
    pub slot_id: String,
    pub session_path: Option<String>,
    /// Whether `session_path` still names an existing file.
    pub session_path_exists: bool,
    pub saved_at: f64,
    pub byte_length: u64,
    pub summary: SessionSummary,
    pub status: RecoveryStatus,
    pub discarded_at: Option<f64>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryWriteDto {
    pub saved_at: f64,
    pub byte_length: u64,
}

/// The legacy single-slot record.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyRecovery {
    session_path: Option<String>,
    saved_at: f64,
    contents: String,
}

fn now_millis() -> f64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis() as f64)
        .unwrap_or(0.0)
}

/// FNV-1a, 64 bit. Not cryptographic: it detects truncation and accidental
/// damage, which is all a recovery file needs.
fn content_hash(contents: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in contents.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    format!("{hash:016x}")
}

fn validate_slot_id(slot_id: &str) -> Result<(), AppError> {
    let valid = !slot_id.is_empty()
        && slot_id.len() <= MAX_SLOT_ID_LENGTH
        && slot_id.chars().all(|character| {
            character.is_ascii_alphanumeric() || character == '-' || character == '_'
        });
    if valid {
        Ok(())
    } else {
        Err(AppError::invalid_request("Invalid recovery slot id."))
    }
}

fn recovery_dir(state_dir: &Path) -> PathBuf {
    state_dir.join(RECOVERY_DIR)
}

fn current_path(dir: &Path, slot_id: &str) -> PathBuf {
    dir.join(format!("{slot_id}{CURRENT_SUFFIX}"))
}

fn previous_path(dir: &Path, slot_id: &str) -> PathBuf {
    dir.join(format!("{slot_id}{PREVIOUS_SUFFIX}"))
}

fn discarded_marker(dir: &Path, slot_id: &str) -> PathBuf {
    dir.join(format!("{slot_id}{DISCARDED_SUFFIX}"))
}

fn temp_prefix(slot_id: &str) -> String {
    format!("{slot_id}{TEMP_MARKER}")
}

/// The slot a file in the recovery folder belongs to, if any.
fn slot_of_file(name: &str) -> Option<&str> {
    if let Some(index) = name.find(TEMP_MARKER) {
        return Some(&name[..index]);
    }
    name.strip_suffix(PREVIOUS_SUFFIX)
        .or_else(|| name.strip_suffix(DISCARDED_SUFFIX))
        .or_else(|| name.strip_suffix(CURRENT_SUFFIX))
}

fn ensure_dir(dir: &Path) -> Result<(), AppError> {
    fs::create_dir_all(dir).map_err(|error| {
        eprintln!(
            "Failed to create recovery folder '{}': {error}",
            dir.display()
        );
        AppError::from_session_write_io(&error)
    })
}

/// Writes `bytes` to a new file and flushes it to the device before returning.
fn write_durably(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut file = fs::File::create(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

/// Flushes the directory entry on platforms where a rename is not durable until
/// its directory is. Best effort: Windows cannot open a directory this way.
fn sync_dir(dir: &Path) {
    if cfg!(unix) {
        if let Ok(handle) = fs::File::open(dir) {
            let _ = handle.sync_all();
        }
    }
}

fn parse_record(text: &str) -> Option<RecoveryRecord> {
    let record = serde_json::from_str::<RecoveryRecord>(text).ok()?;
    let verifies = record.format == RECORD_FORMAT
        && record.contents.len() as u64 == record.contents_length
        && content_hash(&record.contents) == record.contents_hash;
    verifies.then_some(record)
}

fn read_record(path: &Path) -> Option<RecoveryRecord> {
    fs::read_to_string(path)
        .ok()
        .and_then(|text| parse_record(&text))
}

/// Every file of a slot that could hold a record: the current copy, the older
/// generation, and complete temp files left by an interrupted write.
fn record_candidates(dir: &Path, slot_id: &str) -> Vec<(PathBuf, bool)> {
    let mut candidates = vec![
        (current_path(dir, slot_id), true),
        (previous_path(dir, slot_id), false),
    ];
    let prefix = temp_prefix(slot_id);
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            if entry.file_name().to_string_lossy().starts_with(&prefix) {
                candidates.push((entry.path(), false));
            }
        }
    }
    candidates
}

/// The newest verifying record of a slot, and whether it is the current copy.
fn best_record(dir: &Path, slot_id: &str) -> Option<(RecoveryRecord, bool)> {
    let mut best: Option<(RecoveryRecord, bool)> = None;
    for (path, is_current) in record_candidates(dir, slot_id) {
        let Some(record) = read_record(&path) else {
            continue;
        };
        if record.slot_id != slot_id {
            continue;
        }
        let newer = best
            .as_ref()
            .is_none_or(|(chosen, _)| record.saved_at > chosen.saved_at);
        if newer {
            best = Some((record, is_current));
        }
    }
    best
}

fn read_discarded_at(dir: &Path, slot_id: &str) -> Option<f64> {
    let marker = discarded_marker(dir, slot_id);
    if !marker.exists() {
        return None;
    }
    // A marker that cannot be read is dated by the file itself, never as the
    // epoch: that would expire the slot's work at once.
    Some(
        fs::read_to_string(&marker)
            .ok()
            .and_then(|text| text.trim().parse::<f64>().ok())
            .or_else(|| modified_epoch_ms(&marker))
            .unwrap_or_else(now_millis),
    )
}

/// Writes one autosave of `slot_id`.
///
/// `session_path` is stored as given; the host decides what it means (a real
/// path natively, a workspace path in browser mode).
pub fn write_session_recovery(
    state_dir: &Path,
    slot_id: &str,
    session_path: Option<String>,
    contents: String,
) -> Result<RecoveryWriteDto, AppError> {
    validate_slot_id(slot_id)?;
    let dir = recovery_dir(state_dir);
    ensure_dir(&dir)?;

    let saved_at = now_millis();
    let byte_length = contents.len() as u64;
    let record = RecoveryRecord {
        format: RECORD_FORMAT,
        slot_id: slot_id.to_string(),
        session_path,
        saved_at,
        contents_length: byte_length,
        contents_hash: content_hash(&contents),
        summary: summarize_session_contents(&contents),
        contents,
    };
    let encoded =
        serde_json::to_vec(&record).map_err(|_| AppError::session_storage_unavailable())?;
    let temp_name = format!(
        "{}{}-{}",
        temp_prefix(slot_id),
        std::process::id(),
        TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
    );
    install_record(&dir, slot_id, &encoded, &temp_name)?;
    Ok(RecoveryWriteDto {
        saved_at,
        byte_length,
    })
}

/// Flushes `encoded` to `temp_name`, then swaps it in as the slot's current copy.
fn install_record(
    dir: &Path,
    slot_id: &str,
    encoded: &[u8],
    temp_name: &str,
) -> Result<(), AppError> {
    let temp = dir.join(temp_name);
    if let Err(error) = write_durably(&temp, encoded) {
        eprintln!(
            "Failed to write recovery file '{}': {error}",
            temp.display()
        );
        let _ = fs::remove_file(&temp);
        return Err(AppError::from_session_write_io(&error));
    }

    let current = current_path(dir, slot_id);
    // Keep the last good copy as the older generation. If this rename fails the
    // write still goes ahead: losing the older copy is better than losing the
    // newer one.
    if current.exists() {
        let _ = fs::rename(&current, previous_path(dir, slot_id));
    }
    if let Err(error) = fs::rename(&temp, &current) {
        eprintln!(
            "Failed to move recovery file into place '{}': {error}",
            current.display()
        );
        let _ = fs::remove_file(&temp);
        return Err(AppError::from_session_write_io(&error));
    }
    sync_dir(dir);

    // Writing to a discarded slot means its work was restored and resumed.
    let _ = fs::remove_file(discarded_marker(dir, slot_id));
    remove_slot_temps(dir, slot_id);
    Ok(())
}

/// Removes a slot's leftover temp files. Safe after a completed write: the
/// frontend never has two writes of one slot in flight.
fn remove_slot_temps(dir: &Path, slot_id: &str) {
    let prefix = temp_prefix(slot_id);
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            if entry.file_name().to_string_lossy().starts_with(&prefix) {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
}

/// The newest verifying copy of a slot, or `None` when no copy verifies.
pub fn read_session_recovery(
    state_dir: &Path,
    slot_id: &str,
) -> Result<Option<RecoveredSessionDto>, AppError> {
    validate_slot_id(slot_id)?;
    let dir = recovery_dir(state_dir);
    Ok(
        best_record(&dir, slot_id).map(|(record, is_current)| RecoveredSessionDto {
            slot_id: record.slot_id,
            session_path: record.session_path,
            saved_at: record.saved_at,
            contents: record.contents,
            from_older_copy: !is_current,
        }),
    )
}

/// Marks a slot as discarded. Its files stay for `DISCARDED_RETENTION_MS`.
pub fn discard_session_recovery(state_dir: &Path, slot_id: &str) -> Result<(), AppError> {
    validate_slot_id(slot_id)?;
    let dir = recovery_dir(state_dir);
    if !current_path(&dir, slot_id).exists() && !previous_path(&dir, slot_id).exists() {
        return Ok(());
    }
    // Written beside the slot and renamed into place, so an interrupted discard
    // leaves either no marker or a complete one.
    let temp = dir.join(format!(
        "{}{}-{}-marker",
        temp_prefix(slot_id),
        std::process::id(),
        TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
    ));
    let result = write_durably(&temp, now_millis().to_string().as_bytes())
        .and_then(|()| fs::rename(&temp, discarded_marker(&dir, slot_id)));
    result.map_err(|error| {
        let _ = fs::remove_file(&temp);
        eprintln!("Failed to discard recovery slot '{slot_id}': {error}");
        AppError::from_session_write_io(&error)
    })
}

/// Removes every file of a slot. Used once its work is durably saved.
pub fn delete_session_recovery(state_dir: &Path, slot_id: &str) -> Result<(), AppError> {
    validate_slot_id(slot_id)?;
    remove_slot(&recovery_dir(state_dir), slot_id);
    Ok(())
}

fn remove_slot(dir: &Path, slot_id: &str) {
    for path in [
        current_path(dir, slot_id),
        previous_path(dir, slot_id),
        discarded_marker(dir, slot_id),
    ] {
        let _ = fs::remove_file(path);
    }
    remove_slot_temps(dir, slot_id);
}

/// Moves a recovery file written by an earlier version into its own slot.
fn migrate_legacy(state_dir: &Path) {
    let legacy = state_dir.join(LEGACY_RECOVERY_FILE_NAME);
    let Ok(text) = fs::read_to_string(&legacy) else {
        return;
    };
    let Ok(old) = serde_json::from_str::<LegacyRecovery>(&text) else {
        // Unreadable even as the old format: keep it for a person to inspect.
        return;
    };
    let slot_id = format!("legacy-{}", old.saved_at.max(0.0) as u64);
    if write_session_recovery(state_dir, &slot_id, old.session_path, old.contents).is_ok() {
        let _ = fs::remove_file(&legacy);
    }
}

/// When `path` was last written, in milliseconds since the epoch.
fn modified_epoch_ms(path: &Path) -> Option<f64> {
    fs::metadata(path)
        .and_then(|metadata| metadata.modified())
        .ok()
        .and_then(|modified| modified.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|since| since.as_millis() as f64)
}

fn file_age_ms(path: &Path, now: f64) -> f64 {
    modified_epoch_ms(path).map_or(0.0, |modified| now - modified)
}

/// Lists every recoverable slot, newest first, applying the retention policy.
///
/// `session_path_exists` lets the host decide what a stored session path
/// refers to.
pub fn list_session_recoveries(
    state_dir: &Path,
    session_path_exists: impl Fn(&str) -> bool,
) -> Result<Vec<RecoverySummaryDto>, AppError> {
    migrate_legacy(state_dir);
    let dir = recovery_dir(state_dir);
    let Ok(entries) = fs::read_dir(&dir) else {
        return Ok(Vec::new());
    };
    let now = now_millis();

    let mut slot_ids: Vec<String> = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(slot_id) = slot_of_file(&name) else {
            continue;
        };
        if name.contains(TEMP_MARKER) && file_age_ms(&entry.path(), now) > ORPHAN_TEMP_MS {
            // An interrupted write: keep it only if it is the slot's best copy.
            if read_record(&entry.path()).is_none() {
                let _ = fs::remove_file(entry.path());
                continue;
            }
        }
        if validate_slot_id(slot_id).is_ok() && !slot_ids.iter().any(|known| known == slot_id) {
            slot_ids.push(slot_id.to_string());
        }
    }

    let mut listed: Vec<RecoverySummaryDto> = Vec::new();
    for slot_id in slot_ids {
        let discarded_at = read_discarded_at(&dir, &slot_id);
        if discarded_at.is_some_and(|at| now - at > DISCARDED_RETENTION_MS) {
            remove_slot(&dir, &slot_id);
            continue;
        }
        let summary = match best_record(&dir, &slot_id) {
            Some((record, is_current)) => RecoverySummaryDto {
                session_path_exists: record
                    .session_path
                    .as_deref()
                    .is_some_and(&session_path_exists),
                slot_id: record.slot_id,
                session_path: record.session_path,
                saved_at: record.saved_at,
                byte_length: record.contents_length,
                summary: record.summary,
                status: if is_current {
                    RecoveryStatus::Ok
                } else {
                    RecoveryStatus::OlderCopy
                },
                discarded_at,
            },
            None => {
                // Nothing verifies. A slot with only a marker left is just gone.
                let files_left =
                    current_path(&dir, &slot_id).exists() || previous_path(&dir, &slot_id).exists();
                if !files_left {
                    remove_slot(&dir, &slot_id);
                    continue;
                }
                RecoverySummaryDto {
                    slot_id: slot_id.clone(),
                    session_path: None,
                    session_path_exists: false,
                    // Dated by whichever damaged copy was written last.
                    saved_at: [current_path(&dir, &slot_id), previous_path(&dir, &slot_id)]
                        .iter()
                        .filter_map(|path| modified_epoch_ms(path))
                        .fold(None, |newest: Option<f64>, at| {
                            Some(newest.map_or(at, |known| known.max(at)))
                        })
                        .unwrap_or(now),
                    byte_length: 0,
                    summary: SessionSummary::default(),
                    status: RecoveryStatus::Unreadable,
                    discarded_at,
                }
            }
        };
        listed.push(summary);
    }

    listed.sort_by(|left, right| right.saved_at.total_cmp(&left.saved_at));

    // Cap active slots, but only by removing old ones: recent unsaved work is
    // never deleted to make room.
    let mut active_seen = 0;
    listed.retain(|entry| {
        // Discarded slots have their own retention; unreadable ones are kept
        // for a person to inspect, never removed to make room.
        if entry.discarded_at.is_some() || entry.status == RecoveryStatus::Unreadable {
            return true;
        }
        active_seen += 1;
        let stale = now - entry.saved_at > STALE_ACTIVE_MS;
        if active_seen > MAX_ACTIVE_SLOTS && stale {
            remove_slot(&dir, &entry.slot_id);
            return false;
        }
        true
    });
    Ok(listed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;

    fn temp_dir(label: &str) -> PathBuf {
        let directory = env::temp_dir().join(format!(
            "cvs-recovery-tests-{label}-{}-{}",
            std::process::id(),
            TEMP_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = fs::remove_dir_all(&directory);
        fs::create_dir_all(&directory).unwrap();
        directory
    }

    fn session(notes: u64) -> String {
        format!(
            r#"{{"kind":"chiptune-voice-separator/session","formatVersion":3,"savedAt":1,"summary":{{"fileName":"song.mid","noteCount":{notes},"voiceCount":2,"snapshotCount":1,"hasComparison":false}},"payload":"{}"}}"#,
            "x".repeat(notes as usize)
        )
    }

    fn list(state: &Path) -> Vec<RecoverySummaryDto> {
        list_session_recoveries(state, |_| true).unwrap()
    }

    #[test]
    fn a_written_slot_reads_back_verbatim_and_lists_its_summary() {
        let state = temp_dir("round-trip");
        let contents = session(12);
        write_session_recovery(
            &state,
            "slot-a",
            Some("work.cvsproj".into()),
            contents.clone(),
        )
        .unwrap();

        let read = read_session_recovery(&state, "slot-a").unwrap().unwrap();
        assert_eq!(read.contents, contents);
        assert_eq!(read.session_path.as_deref(), Some("work.cvsproj"));
        assert!(!read.from_older_copy);

        let listed = list(&state);
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].summary.note_count, 12);
        assert_eq!(listed[0].summary.file_name, "song.mid");
        assert_eq!(listed[0].status, RecoveryStatus::Ok);
        assert!(listed[0].session_path_exists);
    }

    #[test]
    fn two_sessions_keep_separate_slots() {
        let state = temp_dir("slots");
        write_session_recovery(&state, "first", None, session(1)).unwrap();
        write_session_recovery(&state, "second", None, session(2)).unwrap();
        let listed = list(&state);
        assert_eq!(listed.len(), 2);
        assert_eq!(
            read_session_recovery(&state, "first")
                .unwrap()
                .unwrap()
                .contents,
            session(1)
        );
    }

    #[test]
    fn a_damaged_latest_copy_falls_back_to_the_previous_generation() {
        let state = temp_dir("damaged");
        write_session_recovery(&state, "slot", None, session(5)).unwrap();
        write_session_recovery(&state, "slot", None, session(6)).unwrap();
        let current = current_path(&recovery_dir(&state), "slot");
        // Truncate the newest copy, as a failing disk or an interrupted copy would.
        let bytes = fs::read(&current).unwrap();
        fs::write(&current, &bytes[..bytes.len() / 2]).unwrap();

        let read = read_session_recovery(&state, "slot").unwrap().unwrap();
        assert_eq!(read.contents, session(5));
        assert!(read.from_older_copy);
        assert_eq!(list(&state)[0].status, RecoveryStatus::OlderCopy);
    }

    #[test]
    fn a_payload_altered_without_changing_its_length_is_rejected() {
        let state = temp_dir("altered");
        write_session_recovery(&state, "slot", None, session(5)).unwrap();
        let current = current_path(&recovery_dir(&state), "slot");
        let text = fs::read_to_string(&current).unwrap();
        fs::write(&current, text.replacen("xxxxx", "yyyyy", 1)).unwrap();
        assert!(read_session_recovery(&state, "slot").unwrap().is_none());
        // Still listed, so the musician learns the work could not be read.
        assert_eq!(list(&state)[0].status, RecoveryStatus::Unreadable);
    }

    #[test]
    fn a_complete_temp_file_from_an_interrupted_write_is_recovered() {
        let state = temp_dir("interrupted");
        write_session_recovery(&state, "slot", None, session(5)).unwrap();
        let dir = recovery_dir(&state);
        // Simulate a crash after the new copy was flushed but before it was renamed:
        // the current copy has been moved aside and the temp file holds the newest.
        write_session_recovery(&state, "other", None, session(9)).unwrap();
        let newest = fs::read(current_path(&dir, "other")).unwrap();
        let text = String::from_utf8(newest)
            .unwrap()
            .replace("\"slotId\":\"other\"", "\"slotId\":\"slot\"");
        fs::rename(current_path(&dir, "slot"), previous_path(&dir, "slot")).unwrap();
        fs::write(dir.join(format!("{}123-0", temp_prefix("slot"))), text).unwrap();

        let read = read_session_recovery(&state, "slot").unwrap().unwrap();
        assert_eq!(read.contents, session(9));
    }

    #[test]
    fn a_failed_write_keeps_the_last_good_copy() {
        let state = temp_dir("failed");
        write_session_recovery(&state, "slot", None, session(3)).unwrap();
        let dir = recovery_dir(&state);
        // A directory where the temp file must go makes the write fail.
        let temp_name = format!("{}blocked", temp_prefix("slot"));
        fs::create_dir(dir.join(&temp_name)).unwrap();
        assert!(install_record(&dir, "slot", session(4).as_bytes(), &temp_name).is_err());
        let _ = fs::remove_dir(dir.join(&temp_name));
        assert_eq!(
            read_session_recovery(&state, "slot")
                .unwrap()
                .unwrap()
                .contents,
            session(3)
        );
    }

    #[test]
    fn discarding_keeps_the_work_until_the_retention_period_ends() {
        let state = temp_dir("discard");
        write_session_recovery(&state, "slot", None, session(3)).unwrap();
        discard_session_recovery(&state, "slot").unwrap();
        let listed = list(&state);
        assert_eq!(listed.len(), 1);
        assert!(listed[0].discarded_at.is_some());
        assert!(read_session_recovery(&state, "slot").unwrap().is_some());

        // Writing again (the work was restored and edited) revives the slot.
        write_session_recovery(&state, "slot", None, session(4)).unwrap();
        assert!(list(&state)[0].discarded_at.is_none());

        // An old discard is removed on the next list.
        discard_session_recovery(&state, "slot").unwrap();
        let marker = discarded_marker(&recovery_dir(&state), "slot");
        fs::write(
            &marker,
            format!("{}", now_millis() - DISCARDED_RETENTION_MS - 1.0),
        )
        .unwrap();
        assert!(list(&state).is_empty());
        assert!(read_session_recovery(&state, "slot").unwrap().is_none());
    }

    #[test]
    fn deleting_removes_every_generation() {
        let state = temp_dir("delete");
        write_session_recovery(&state, "slot", None, session(3)).unwrap();
        write_session_recovery(&state, "slot", None, session(4)).unwrap();
        delete_session_recovery(&state, "slot").unwrap();
        assert!(read_session_recovery(&state, "slot").unwrap().is_none());
        assert!(list(&state).is_empty());
    }

    #[test]
    fn the_legacy_single_file_is_migrated_into_a_slot() {
        let state = temp_dir("legacy");
        let legacy = serde_json::json!({
            "sessionPath": null,
            "savedAt": 1234.0,
            "contents": session(7),
        });
        fs::write(state.join(LEGACY_RECOVERY_FILE_NAME), legacy.to_string()).unwrap();
        let listed = list(&state);
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].slot_id, "legacy-1234");
        assert!(!state.join(LEGACY_RECOVERY_FILE_NAME).exists());
        assert_eq!(
            read_session_recovery(&state, "legacy-1234")
                .unwrap()
                .unwrap()
                .contents,
            session(7)
        );
    }

    #[test]
    fn the_cap_removes_only_old_slots() {
        let state = temp_dir("cap");
        for index in 0..(MAX_ACTIVE_SLOTS + 3) {
            write_session_recovery(&state, &format!("slot-{index}"), None, session(1)).unwrap();
        }
        // Everything is recent, so nothing is removed despite exceeding the cap.
        assert_eq!(list(&state).len(), MAX_ACTIVE_SLOTS + 3);
    }

    #[test]
    fn an_unreadable_slot_is_dated_by_its_file_and_survives_the_cap() {
        let state = temp_dir("unreadable-cap");
        for index in 0..(MAX_ACTIVE_SLOTS + 2) {
            write_session_recovery(&state, &format!("slot-{index}"), None, session(1)).unwrap();
        }
        write_session_recovery(&state, "broken", None, session(2)).unwrap();
        let current = current_path(&recovery_dir(&state), "broken");
        fs::write(&current, "{ not a record").unwrap();
        let listed = list(&state);
        let broken = listed
            .iter()
            .find(|entry| entry.slot_id == "broken")
            .expect("the damaged slot is still listed");
        assert_eq!(broken.status, RecoveryStatus::Unreadable);
        // A real timestamp: written moments ago, not an age read as 1970.
        assert!((now_millis() - broken.saved_at).abs() < DAY_MS);
        assert!(current.exists());
    }

    #[test]
    fn an_unparsable_discard_marker_does_not_expire_the_slot() {
        let state = temp_dir("marker");
        write_session_recovery(&state, "slot", None, session(3)).unwrap();
        // An interrupted marker write from an earlier version left it empty.
        fs::write(discarded_marker(&recovery_dir(&state), "slot"), "").unwrap();
        let listed = list(&state);
        assert_eq!(listed.len(), 1);
        let at = listed[0].discarded_at.expect("still marked as discarded");
        assert!((now_millis() - at).abs() < DAY_MS);
        assert!(read_session_recovery(&state, "slot").unwrap().is_some());
    }

    #[test]
    fn discarding_leaves_no_temp_file_behind() {
        let state = temp_dir("marker-temp");
        write_session_recovery(&state, "slot", None, session(3)).unwrap();
        discard_session_recovery(&state, "slot").unwrap();
        let names: Vec<String> = fs::read_dir(recovery_dir(&state))
            .unwrap()
            .flatten()
            .map(|entry| entry.file_name().to_string_lossy().into_owned())
            .collect();
        assert!(
            names.iter().all(|name| !name.contains(TEMP_MARKER)),
            "{names:?}"
        );
    }

    #[test]
    fn a_missing_session_file_is_reported() {
        let state = temp_dir("missing");
        write_session_recovery(&state, "slot", Some("gone.cvsproj".into()), session(1)).unwrap();
        let listed = list_session_recoveries(&state, |_| false).unwrap();
        assert!(!listed[0].session_path_exists);
    }

    #[test]
    fn slot_ids_cannot_escape_the_recovery_folder() {
        let state = temp_dir("escape");
        for bad in ["", "../x", "a/b", "a\\b", "a.b", &"x".repeat(65)] {
            assert!(write_session_recovery(&state, bad, None, session(1)).is_err());
            assert!(read_session_recovery(&state, bad).is_err());
        }
    }

    #[test]
    fn large_sessions_round_trip() {
        let state = temp_dir("large");
        let contents = session(8_000_000);
        write_session_recovery(&state, "big", None, contents.clone()).unwrap();
        assert_eq!(
            read_session_recovery(&state, "big")
                .unwrap()
                .unwrap()
                .contents
                .len(),
            contents.len()
        );
    }
}
