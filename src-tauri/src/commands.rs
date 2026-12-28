//! Tauri command wrappers.
//!
//! All behaviour lives in the host-agnostic `chiptune_voice_engine` crate; each
//! command here only adapts it to Tauri. The browser-mode server
//! (`crates/browser-server`) exposes the same operations over HTTP, so any new
//! command must be added to both hosts and to `src/lib/tauri/commands.ts`.

use std::{collections::HashMap, path::PathBuf};

use chiptune_voice_engine::{
    analysis::{AnalyzeMusicRequestDto, InspectMusicRequestDto, InspectionDto, MusicReportDto},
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
        analysis::SaveAnalysisReportResultDto,
        recovery::{RecoveredSessionDto, RecoverySummaryDto, RecoveryWriteDto},
        reference_audio::{LocateReferenceAudioRequest, ReferenceAudioFile},
        session::{RecentSessionDto, SaveSessionResultDto},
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

// The musical-analysis commands are `async` for the same reason as the session
// commands below: a synchronous Tauri command would run a multi-second analysis
// on the main thread and freeze the webview. The engine bounds the work itself
// (admission limit, deadline, cancellation); see `chiptune_voice_engine::analysis::control`.

#[tauri::command]
pub async fn analyze_music(request: AnalyzeMusicRequestDto) -> Result<MusicReportDto, AppError> {
    tauri::async_runtime::spawn_blocking(move || operations::analysis::analyze_music(request))
        .await
        .map_err(|_| AppError::analysis_failed())?
}

#[tauri::command]
pub async fn read_harmony(
    request: operations::harmony::ReadHarmonyRequest,
) -> Result<chiptune_voice_engine::midi::harmony::Reading, AppError> {
    tauri::async_runtime::spawn_blocking(move || operations::harmony::read_harmony(request))
        .await
        .map_err(|_| AppError::analysis_failed())?
}

#[tauri::command]
pub async fn compare_repeats(
    request: operations::repeats::CompareRepeatsRequest,
) -> Result<operations::repeats::CompareRepeatsResult, AppError> {
    tauri::async_runtime::spawn_blocking(move || operations::repeats::compare_repeats(request))
        .await
        .map_err(|_| AppError::analysis_failed())?
}

#[tauri::command]
pub async fn search_patterns(
    request: operations::patterns::PatternSearchRequest,
) -> Result<chiptune_voice_engine::midi::patterns::PatternReport, AppError> {
    tauri::async_runtime::spawn_blocking(move || operations::patterns::search_patterns(request))
        .await
        .map_err(|_| AppError::analysis_failed())?
}

#[tauri::command]
pub async fn inspect_music_structure(
    request: InspectMusicRequestDto,
) -> Result<InspectionDto, AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        operations::analysis::inspect_music_structure(request)
    })
    .await
    .map_err(|_| AppError::analysis_failed())?
}

#[tauri::command]
pub async fn cancel_music_analysis(request_id: String) -> Result<bool, AppError> {
    Ok(operations::analysis::cancel_music_analysis(&request_id))
}

#[tauri::command]
pub async fn save_analysis_report(
    path: String,
    contents: String,
) -> Result<SaveAnalysisReportResultDto, AppError> {
    operations::analysis::save_analysis_report(&path, &contents)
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

// A recording is tens of megabytes. It crosses the bridge as raw bytes, not as JSON.

#[tauri::command]
pub async fn read_reference_audio(path: String) -> Result<tauri::ipc::Response, AppError> {
    operations::reference_audio::read_reference_audio(&path).map(tauri::ipc::Response::new)
}

#[tauri::command]
pub async fn locate_reference_audio(
    request: LocateReferenceAudioRequest,
) -> Result<Option<ReferenceAudioFile>, AppError> {
    Ok(operations::reference_audio::locate_reference_audio(
        &request,
    ))
}

#[tauri::command]
pub async fn load_session(path: String) -> Result<String, AppError> {
    operations::session::load_session(&path)
}

#[tauri::command]
pub async fn write_session_recovery(
    app: AppHandle,
    slot_id: String,
    session_path: Option<String>,
    contents: String,
) -> Result<RecoveryWriteDto, AppError> {
    operations::recovery::write_session_recovery(
        &app_state_dir(&app)?,
        &slot_id,
        session_path,
        contents,
    )
}

#[tauri::command]
pub async fn list_session_recoveries(app: AppHandle) -> Result<Vec<RecoverySummaryDto>, AppError> {
    operations::recovery::list_session_recoveries(&app_state_dir(&app)?, |path| {
        std::path::Path::new(path).exists()
    })
}

#[tauri::command]
pub async fn read_session_recovery(
    app: AppHandle,
    slot_id: String,
) -> Result<Option<RecoveredSessionDto>, AppError> {
    operations::recovery::read_session_recovery(&app_state_dir(&app)?, &slot_id)
}

#[tauri::command]
pub async fn discard_session_recovery(app: AppHandle, slot_id: String) -> Result<(), AppError> {
    operations::recovery::discard_session_recovery(&app_state_dir(&app)?, &slot_id)
}

#[tauri::command]
pub async fn delete_session_recovery(app: AppHandle, slot_id: String) -> Result<(), AppError> {
    operations::recovery::delete_session_recovery(&app_state_dir(&app)?, &slot_id)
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
