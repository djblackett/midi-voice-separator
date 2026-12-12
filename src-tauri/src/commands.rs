//! Tauri command wrappers.
//!
//! All behaviour lives in the host-agnostic `chiptune_voice_engine` crate; each
//! command here only adapts it to Tauri. The browser-mode server
//! (`crates/browser-server`) exposes the same operations over HTTP, so any new
//! command must be added to both hosts and to `src/lib/tauri/commands.ts`.

use std::{collections::HashMap, path::PathBuf};

use chiptune_voice_engine::{
    error::AppError,
    midi::{
        assignment_metric::{AssignmentEvaluationRequestDto, AssignmentMetricReportDto},
        model::{
            AssignmentMode, CrossImportComparisonRequestDto, CrossImportComparisonResponseDto,
            SeparationStrategy,
        },
        AssignmentOperationResultDto, ExportMidiResultDto, MidiProjectDto,
    },
    operations::{
        self,
        session::{RecentSessionDto, RecoveredSessionDto, SaveSessionResultDto},
        BackendStatus,
    },
};
use tauri::{AppHandle, Manager};

#[tauri::command]
pub fn backend_status() -> BackendStatus {
    operations::backend_status()
}

#[tauri::command]
pub fn evaluate_assignment(
    request: AssignmentEvaluationRequestDto,
) -> Result<AssignmentMetricReportDto, AppError> {
    operations::midi::evaluate_assignment(request)
}

#[tauri::command]
pub fn import_midi(path: String) -> Result<AssignmentOperationResultDto, AppError> {
    operations::midi::import_midi(path)
}

#[tauri::command]
pub fn compare_external_midi(
    request: CrossImportComparisonRequestDto,
) -> Result<CrossImportComparisonResponseDto, AppError> {
    operations::midi::compare_external_midi(request)
}

#[tauri::command]
pub fn export_midi(path: String, project: MidiProjectDto) -> Result<ExportMidiResultDto, AppError> {
    operations::midi::export_midi(path, project)
}

#[tauri::command]
pub fn reassign_voices(
    project: MidiProjectDto,
    locked: HashMap<String, String>,
    max_voice_count: Option<usize>,
    strategy: SeparationStrategy,
    mode: AssignmentMode,
) -> Result<AssignmentOperationResultDto, AppError> {
    operations::midi::reassign_voices(project, locked, max_voice_count, strategy, mode)
}

// Session commands are `async` on purpose. Tauri runs synchronous commands on
// the main thread, where they block the webview: a session for a large project
// runs to several megabytes, and the recent-sessions list stats paths that may
// live on a disconnected network or removable drive. `async` moves that work
// onto the async runtime; the engine functions themselves stay plain blocking
// `std::fs` code so they are directly unit-testable.

fn app_state_dir(app: &AppHandle) -> Result<PathBuf, AppError> {
    let directory = app
        .path()
        .app_data_dir()
        .map_err(|_| AppError::session_storage_unavailable())?;
    operations::session::ensure_state_dir(directory)
}

#[tauri::command]
pub async fn save_session(
    path: String,
    contents: String,
) -> Result<SaveSessionResultDto, AppError> {
    operations::session::save_session(&path, &contents)
}

#[tauri::command]
pub async fn load_session(path: String) -> Result<String, AppError> {
    operations::session::load_session(&path)
}

#[tauri::command]
pub async fn write_session_recovery(
    app: AppHandle,
    session_path: Option<String>,
    contents: String,
) -> Result<(), AppError> {
    operations::session::write_session_recovery(&app_state_dir(&app)?, session_path, contents)
}

#[tauri::command]
pub async fn read_session_recovery(
    app: AppHandle,
) -> Result<Option<RecoveredSessionDto>, AppError> {
    operations::session::read_session_recovery(&app_state_dir(&app)?)
}

#[tauri::command]
pub async fn clear_session_recovery(app: AppHandle) -> Result<(), AppError> {
    operations::session::clear_session_recovery(&app_state_dir(&app)?)
}

#[tauri::command]
pub async fn list_recent_sessions(app: AppHandle) -> Result<Vec<RecentSessionDto>, AppError> {
    operations::session::list_recent_sessions(&app_state_dir(&app)?)
}

#[tauri::command]
pub async fn record_recent_session(
    app: AppHandle,
    path: String,
) -> Result<Vec<RecentSessionDto>, AppError> {
    operations::session::record_recent_session(&app_state_dir(&app)?, path)
}

#[tauri::command]
pub async fn forget_recent_session(
    app: AppHandle,
    path: String,
) -> Result<Vec<RecentSessionDto>, AppError> {
    operations::session::forget_recent_session(&app_state_dir(&app)?, path)
}
