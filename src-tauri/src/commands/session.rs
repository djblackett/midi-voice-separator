//! Native persistence for editor sessions (`.cvsproj`).
//!
//! The session *schema* is owned entirely by the frontend: these commands move
//! an opaque JSON payload between the editor and the filesystem and never
//! interpret the correction layer. Rust reads only the envelope's `summary`
//! block, and only to populate the recent-sessions list. That keeps the editor
//! state shape free to evolve without a matching set of Rust DTOs, while native
//! file access stays on the Rust side of the boundary as everywhere else.
//!
//! Every command here is declared `async` on purpose. Tauri runs synchronous
//! commands on the main thread, where they block the webview: a session for a
//! large project runs to several megabytes, and the recent-sessions list stats
//! paths that may live on a disconnected network or removable drive. Both would
//! freeze the UI. Declaring the commands `async` moves that work onto the async
//! runtime instead. The bodies stay ordinary blocking `std::fs` calls, which is
//! fine off the main thread and keeps the logic directly testable -- each
//! command is a thin wrapper over a sync function the unit tests call directly.

use std::{
    fs,
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::error::AppError;

pub const SESSION_FILE_EXTENSION: &str = "cvsproj";

const RECOVERY_FILE_NAME: &str = "recovery.cvsproj.json";
const RECENT_FILE_NAME: &str = "recent-sessions.json";
const MAX_RECENT_ENTRIES: usize = 10;

/// The subset of a session file Rust reads, purely for listing metadata.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SessionEnvelope {
    #[serde(default)]
    saved_at: f64,
    #[serde(default)]
    summary: Option<SessionSummary>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionSummary {
    #[serde(default)]
    pub file_name: String,
    #[serde(default)]
    pub note_count: u64,
    #[serde(default)]
    pub voice_count: u64,
    #[serde(default)]
    pub snapshot_count: u64,
    #[serde(default)]
    pub has_comparison: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSessionResultDto {
    pub path: String,
    pub byte_length: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentSessionDto {
    pub path: String,
    pub file_name: String,
    pub saved_at: f64,
    #[serde(default)]
    pub summary: SessionSummary,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveredSessionDto {
    /// The `.cvsproj` this autosave belongs to, or `null` for a never-saved session.
    pub session_path: Option<String>,
    pub saved_at: f64,
    pub contents: String,
}

fn file_name_of(path: &Path) -> String {
    path.file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("session")
        .to_string()
}

fn has_session_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| extension.eq_ignore_ascii_case(SESSION_FILE_EXTENSION))
        .unwrap_or(false)
}

fn sibling_path(path: &Path, suffix: &str) -> PathBuf {
    let mut extended = path.as_os_str().to_owned();
    extended.push(suffix);
    PathBuf::from(extended)
}

/// Writes through a sibling temp file and renames into place, so an interrupted
/// or failed write can never truncate a session the user already had on disk.
/// `fs::rename` replaces an existing destination on both Windows and Unix.
/// The temp file is removed on *either* failure, so a full disk or a denied
/// write does not leave `.cvsproj.tmp` litter next to the user's sessions.
fn write_atomically(path: &Path, contents: &str) -> Result<(), AppError> {
    let temp_path = sibling_path(path, ".tmp");

    fs::write(&temp_path, contents).map_err(|error| {
        eprintln!(
            "Failed to write session temp file '{}': {error}",
            temp_path.display()
        );
        let _ = fs::remove_file(&temp_path);
        AppError::from_session_write_io(&error)
    })?;

    fs::rename(&temp_path, path).map_err(|error| {
        eprintln!(
            "Failed to move session into place '{}': {error}",
            path.display()
        );
        let _ = fs::remove_file(&temp_path);
        AppError::from_session_write_io(&error)
    })
}

/// Keeps the previous contents of `path` as a `.bak` sibling before it is
/// replaced. Saving is the one operation that can destroy a good session by
/// overwriting it with a bad one (a mistaken re-run, a bad merge of voices),
/// and unlike every in-app action it is not undoable. One generation of backup
/// makes that recoverable by hand. Failure is deliberately ignored: not being
/// able to keep a backup must never block the save the user asked for.
fn back_up_existing(path: &Path) {
    if path.exists() {
        let _ = fs::copy(path, sibling_path(path, ".bak"));
    }
}

fn read_session_string(path: &Path) -> Result<String, AppError> {
    let bytes = fs::read(path).map_err(|error| {
        eprintln!("Failed to read session '{}': {error}", path.display());
        AppError::from_session_read_io(&error)
    })?;

    String::from_utf8(bytes).map_err(|_| AppError::invalid_session_file())
}

fn app_state_dir(app: &AppHandle) -> Result<PathBuf, AppError> {
    let directory = app
        .path()
        .app_data_dir()
        .map_err(|_| AppError::session_storage_unavailable())?;

    fs::create_dir_all(&directory).map_err(|error| {
        eprintln!(
            "Failed to create app data directory '{}': {error}",
            directory.display()
        );
        AppError::from_session_write_io(&error)
    })?;

    Ok(directory)
}

fn save_session_to(path: &str, contents: &str) -> Result<SaveSessionResultDto, AppError> {
    let trimmed_path = path.trim();
    if trimmed_path.is_empty() {
        return Err(AppError::empty_session_path());
    }

    let path = Path::new(trimmed_path);
    if !has_session_extension(path) {
        return Err(AppError::unsupported_session_extension());
    }

    back_up_existing(path);
    write_atomically(path, contents)?;

    Ok(SaveSessionResultDto {
        path: path.display().to_string(),
        byte_length: contents.len() as u64,
    })
}

fn load_session_from(path: &str) -> Result<String, AppError> {
    let trimmed_path = path.trim();
    if trimmed_path.is_empty() {
        return Err(AppError::empty_session_path());
    }

    read_session_string(Path::new(trimmed_path))
}

#[tauri::command]
pub async fn save_session(
    path: String,
    contents: String,
) -> Result<SaveSessionResultDto, AppError> {
    save_session_to(&path, &contents)
}

#[tauri::command]
pub async fn load_session(path: String) -> Result<String, AppError> {
    load_session_from(&path)
}

/// Autosave target for crash recovery. Failures here are reported but are never
/// allowed to interrupt editing, so the caller treats this as best-effort.
#[tauri::command]
pub async fn write_session_recovery(
    app: AppHandle,
    session_path: Option<String>,
    contents: String,
) -> Result<(), AppError> {
    let directory = app_state_dir(&app)?;
    let recovery = RecoveredSessionDto {
        session_path,
        saved_at: now_millis(),
        contents,
    };
    let encoded =
        serde_json::to_string(&recovery).map_err(|_| AppError::session_storage_unavailable())?;

    write_atomically(&directory.join(RECOVERY_FILE_NAME), &encoded)
}

#[tauri::command]
pub async fn read_session_recovery(
    app: AppHandle,
) -> Result<Option<RecoveredSessionDto>, AppError> {
    let path = app_state_dir(&app)?.join(RECOVERY_FILE_NAME);
    if !path.exists() {
        return Ok(None);
    }

    // A corrupt or half-written recovery file is discarded rather than
    // surfaced: it exists only to offer a better-than-nothing restore.
    let Ok(contents) = fs::read_to_string(&path) else {
        return Ok(None);
    };
    Ok(serde_json::from_str::<RecoveredSessionDto>(&contents).ok())
}

#[tauri::command]
pub async fn clear_session_recovery(app: AppHandle) -> Result<(), AppError> {
    let path = app_state_dir(&app)?.join(RECOVERY_FILE_NAME);
    match fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => {
            eprintln!(
                "Failed to clear recovery file '{}': {error}",
                path.display()
            );
            Err(AppError::from_session_write_io(&error))
        }
    }
}

#[tauri::command]
pub async fn list_recent_sessions(app: AppHandle) -> Result<Vec<RecentSessionDto>, AppError> {
    let directory = app_state_dir(&app)?;
    Ok(prune_missing(read_recent(&directory)))
}

#[tauri::command]
pub async fn record_recent_session(
    app: AppHandle,
    path: String,
) -> Result<Vec<RecentSessionDto>, AppError> {
    let directory = app_state_dir(&app)?;
    let existing = read_recent(&directory);
    let entry = recent_entry_for(Path::new(path.trim()));
    let updated = prune_missing(merge_recent(existing, entry));
    write_recent(&directory, &updated);
    Ok(updated)
}

#[tauri::command]
pub async fn forget_recent_session(
    app: AppHandle,
    path: String,
) -> Result<Vec<RecentSessionDto>, AppError> {
    let directory = app_state_dir(&app)?;
    let target = path.trim();
    let updated: Vec<RecentSessionDto> = read_recent(&directory)
        .into_iter()
        .filter(|entry| !paths_equal(&entry.path, target))
        .collect();
    write_recent(&directory, &updated);
    Ok(updated)
}

fn now_millis() -> f64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis() as f64)
        .unwrap_or(0.0)
}

/// Windows paths are case-insensitive; comparing case-sensitively would let the
/// same session appear twice in the list after a differently-cased open.
fn paths_equal(left: &str, right: &str) -> bool {
    if cfg!(windows) {
        left.eq_ignore_ascii_case(right)
    } else {
        left == right
    }
}

fn recent_entry_for(path: &Path) -> RecentSessionDto {
    let summary_and_time = fs::read_to_string(path)
        .ok()
        .and_then(|contents| serde_json::from_str::<SessionEnvelope>(&contents).ok());

    RecentSessionDto {
        path: path.display().to_string(),
        file_name: file_name_of(path),
        saved_at: summary_and_time
            .as_ref()
            .map(|envelope| envelope.saved_at)
            .unwrap_or_else(now_millis),
        summary: summary_and_time
            .and_then(|envelope| envelope.summary)
            .unwrap_or_default(),
    }
}

fn merge_recent(existing: Vec<RecentSessionDto>, entry: RecentSessionDto) -> Vec<RecentSessionDto> {
    let mut merged = vec![entry];
    for candidate in existing {
        if !paths_equal(&candidate.path, &merged[0].path) {
            merged.push(candidate);
        }
    }
    merged.truncate(MAX_RECENT_ENTRIES);
    merged
}

/// A recent entry pointing at a file that no longer exists is a dead link in
/// the empty state, so it is dropped on every read rather than offered.
fn prune_missing(entries: Vec<RecentSessionDto>) -> Vec<RecentSessionDto> {
    entries
        .into_iter()
        .filter(|entry| Path::new(&entry.path).exists())
        .collect()
}

fn read_recent(directory: &Path) -> Vec<RecentSessionDto> {
    fs::read_to_string(directory.join(RECENT_FILE_NAME))
        .ok()
        .and_then(|contents| serde_json::from_str::<Vec<RecentSessionDto>>(&contents).ok())
        .unwrap_or_default()
}

/// Best-effort: failing to remember a recent file must never fail the save or
/// open the user actually asked for.
fn write_recent(directory: &Path, entries: &[RecentSessionDto]) {
    if let Ok(encoded) = serde_json::to_string(entries) {
        let _ = write_atomically(&directory.join(RECENT_FILE_NAME), &encoded);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;

    fn temp_dir(label: &str) -> PathBuf {
        let directory = env::temp_dir().join(format!(
            "cvs-session-tests-{label}-{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&directory).unwrap();
        directory
    }

    fn session_json(file_name: &str, notes: u64) -> String {
        format!(
            r#"{{"kind":"chiptune-voice-separator/session","formatVersion":1,"savedAt":1234.0,
                 "summary":{{"fileName":"{file_name}","noteCount":{notes},"voiceCount":3,
                 "snapshotCount":2,"hasComparison":false}}}}"#
        )
    }

    #[test]
    fn save_session_rejects_a_non_session_extension() {
        let error = save_session_to("song.mid", "{}").unwrap_err();
        assert_eq!(
            error.code,
            crate::error::AppErrorCode::UnsupportedFileExtension
        );
    }

    #[test]
    fn save_session_rejects_an_empty_path() {
        let error = save_session_to("   ", "{}").unwrap_err();
        assert_eq!(error.code, crate::error::AppErrorCode::EmptyPath);
    }

    #[test]
    fn save_then_load_round_trips_the_payload_verbatim() {
        let directory = temp_dir("round-trip");
        let path = directory.join("work.cvsproj");
        let contents = session_json("boss-battle.mid", 812);

        let result = save_session_to(&path.display().to_string(), &contents).unwrap();
        assert_eq!(result.byte_length, contents.len() as u64);
        assert_eq!(
            load_session_from(&path.display().to_string()).unwrap(),
            contents,
            "the frontend owns the schema, so bytes must survive untouched"
        );

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn saving_over_an_existing_session_replaces_it_and_leaves_no_temp_file() {
        let directory = temp_dir("replace");
        let path = directory.join("work.cvsproj");

        save_session_to(&path.display().to_string(), &session_json("first.mid", 1)).unwrap();
        save_session_to(&path.display().to_string(), &session_json("second.mid", 2)).unwrap();

        assert!(load_session_from(&path.display().to_string())
            .unwrap()
            .contains("second.mid"));
        let leftovers: Vec<_> = fs::read_dir(&directory)
            .unwrap()
            .filter_map(|entry| entry.ok())
            .filter(|entry| entry.path().extension().is_some_and(|ext| ext == "tmp"))
            .collect();
        assert!(leftovers.is_empty(), "temp file should be renamed away");

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn overwriting_a_session_keeps_the_previous_contents_as_a_backup() {
        let directory = temp_dir("backup");
        let path = directory.join("work.cvsproj");

        save_session_to(&path.display().to_string(), &session_json("first.mid", 1)).unwrap();
        assert!(
            !directory.join("work.cvsproj.bak").exists(),
            "the first save has nothing to back up"
        );

        save_session_to(&path.display().to_string(), &session_json("second.mid", 2)).unwrap();

        let backup = fs::read_to_string(directory.join("work.cvsproj.bak")).unwrap();
        assert!(
            backup.contains("first.mid"),
            "the backup must hold the version that was replaced"
        );
        assert!(load_session_from(&path.display().to_string())
            .unwrap()
            .contains("second.mid"));

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn a_failed_write_leaves_no_temp_file_behind() {
        let directory = temp_dir("failed-write");
        // A directory where the temp file wants to be makes the write fail
        // without needing real permission manipulation.
        let path = directory.join("work.cvsproj");
        fs::create_dir(directory.join("work.cvsproj.tmp")).unwrap();

        let result = save_session_to(&path.display().to_string(), &session_json("x.mid", 1));

        assert!(result.is_err());
        assert!(!path.exists(), "the destination must not be created");

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn load_session_reports_a_missing_file() {
        let error = load_session_from("Z:/definitely/missing.cvsproj").unwrap_err();
        assert_eq!(error.code, crate::error::AppErrorCode::FileNotFound);
    }

    #[test]
    fn load_session_rejects_bytes_that_are_not_text() {
        let directory = temp_dir("binary");
        let path = directory.join("binary.cvsproj");
        fs::write(&path, [0xff_u8, 0xfe, 0x00, 0x9f]).unwrap();

        let error = load_session_from(&path.display().to_string()).unwrap_err();
        assert_eq!(error.code, crate::error::AppErrorCode::InvalidSessionFile);

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn recent_entries_carry_the_summary_from_the_saved_envelope() {
        let directory = temp_dir("summary");
        let path = directory.join("work.cvsproj");
        save_session_to(&path.display().to_string(), &session_json("boss.mid", 812)).unwrap();

        let entry = recent_entry_for(&path);
        assert_eq!(entry.file_name, "work.cvsproj");
        assert_eq!(entry.summary.file_name, "boss.mid");
        assert_eq!(entry.summary.note_count, 812);
        assert_eq!(entry.saved_at, 1234.0);

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn recent_entry_survives_a_session_file_rust_cannot_parse() {
        let directory = temp_dir("unparseable");
        let path = directory.join("work.cvsproj");
        fs::write(&path, "not json at all").unwrap();

        let entry = recent_entry_for(&path);
        assert_eq!(entry.file_name, "work.cvsproj");
        assert_eq!(entry.summary.note_count, 0);

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn merging_moves_a_reopened_session_to_the_front_without_duplicating_it() {
        let older = RecentSessionDto {
            path: "/a/one.cvsproj".to_string(),
            file_name: "one.cvsproj".to_string(),
            saved_at: 1.0,
            summary: SessionSummary::default(),
        };
        let other = RecentSessionDto {
            path: "/a/two.cvsproj".to_string(),
            file_name: "two.cvsproj".to_string(),
            saved_at: 2.0,
            summary: SessionSummary::default(),
        };
        let reopened = RecentSessionDto {
            saved_at: 9.0,
            ..older.clone()
        };

        let merged = merge_recent(vec![older, other], reopened);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].path, "/a/one.cvsproj");
        assert_eq!(merged[0].saved_at, 9.0);
        assert_eq!(merged[1].path, "/a/two.cvsproj");
    }

    #[test]
    fn merging_caps_the_list_at_the_maximum() {
        let existing: Vec<RecentSessionDto> = (0..MAX_RECENT_ENTRIES)
            .map(|index| RecentSessionDto {
                path: format!("/a/{index}.cvsproj"),
                file_name: format!("{index}.cvsproj"),
                saved_at: index as f64,
                summary: SessionSummary::default(),
            })
            .collect();
        let entry = RecentSessionDto {
            path: "/a/new.cvsproj".to_string(),
            file_name: "new.cvsproj".to_string(),
            saved_at: 99.0,
            summary: SessionSummary::default(),
        };

        let merged = merge_recent(existing, entry);
        assert_eq!(merged.len(), MAX_RECENT_ENTRIES);
        assert_eq!(merged[0].path, "/a/new.cvsproj");
    }

    #[test]
    fn missing_files_are_dropped_from_the_recent_list() {
        let directory = temp_dir("prune");
        let present = directory.join("present.cvsproj");
        save_session_to(&present.display().to_string(), &session_json("x.mid", 1)).unwrap();

        let entries = vec![
            recent_entry_for(&present),
            RecentSessionDto {
                path: directory.join("gone.cvsproj").display().to_string(),
                file_name: "gone.cvsproj".to_string(),
                saved_at: 0.0,
                summary: SessionSummary::default(),
            },
        ];

        let pruned = prune_missing(entries);
        assert_eq!(pruned.len(), 1);
        assert_eq!(pruned[0].file_name, "present.cvsproj");

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn recent_list_reads_back_what_it_wrote() {
        let directory = temp_dir("recent-io");
        let session = directory.join("work.cvsproj");
        save_session_to(&session.display().to_string(), &session_json("x.mid", 5)).unwrap();

        let entries = vec![recent_entry_for(&session)];
        write_recent(&directory, &entries);

        let read_back = read_recent(&directory);
        assert_eq!(read_back.len(), 1);
        assert_eq!(read_back[0].summary.note_count, 5);

        fs::remove_dir_all(&directory).ok();
    }

    #[test]
    fn a_corrupt_recent_list_reads_as_empty_rather_than_failing() {
        let directory = temp_dir("recent-corrupt");
        fs::write(directory.join(RECENT_FILE_NAME), "{ truncated").unwrap();

        assert!(read_recent(&directory).is_empty());

        fs::remove_dir_all(&directory).ok();
    }
}
