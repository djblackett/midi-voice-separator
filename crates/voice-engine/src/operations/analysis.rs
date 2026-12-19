//! Host entry points for the musical analysis laboratory (M4.5).
//!
//! All four commands are read-only with respect to the document: they take an
//! immutable snapshot (or a report to write), keep no analysis cache and never
//! call the separation, import, export or session code.
use crate::{
    analysis::{
        self, clamp_deadline_ms,
        control::{self, WorkError},
        AnalysisError, AnalyzeMusicRequestDto, InspectMusicRequestDto, InspectionDto,
        MusicReportDto,
    },
    error::AppError,
};
use serde::Serialize;
use std::{fs, path::Path, time::Duration};

pub const REPORT_FILE_EXTENSION: &str = "json";
/// Identifies a lab report so a reader never mistakes it for another JSON file.
pub const REPORT_KIND: &str = "chiptune-voice-separator.analysis-report";
pub const MAX_REPORT_BYTES: usize = 8 * 1024 * 1024;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveAnalysisReportResultDto {
    pub path: String,
    pub byte_length: u64,
}

fn work_error(error: AnalysisError) -> WorkError {
    match error {
        AnalysisError::Cancelled => WorkError::Cancelled,
        AnalysisError::Invalid(message) => {
            WorkError::Refused(AppError::invalid_analysis_request(message))
        }
    }
}

/// Run the requested layers, bounded by the admission limit and a wall-clock
/// allowance. The result is complete or absent; there is no partial report.
pub fn analyze_music(request: AnalyzeMusicRequestDto) -> Result<MusicReportDto, AppError> {
    let deadline = Duration::from_millis(clamp_deadline_ms(request.deadline_ms));
    let request_id = request.request_id.clone();
    control::global().run_bounded(&request_id, deadline, move |cancelled| {
        analysis::analyze(&request, cancelled).map_err(work_error)
    })
}

/// Witness lookup for one selected structure. Shares the bounds of an analysis.
pub fn inspect_music_structure(request: InspectMusicRequestDto) -> Result<InspectionDto, AppError> {
    let deadline = Duration::from_millis(clamp_deadline_ms(request.deadline_ms));
    let request_id = request.request_id.clone();
    control::global().run_bounded(&request_id, deadline, move |cancelled| {
        analysis::inspect(&request, cancelled).map_err(work_error)
    })
}

/// Asks a running analysis or inspection to stop. Returns whether it was running.
pub fn cancel_music_analysis(request_id: &str) -> bool {
    control::global().cancel(request_id)
}

/// Writes a user-assembled analysis report. The engine only checks that the
/// contents are a JSON object carrying the report marker; it never interprets
/// annotations, and it never treats them as ground truth.
pub fn save_analysis_report(
    path: &str,
    contents: &str,
) -> Result<SaveAnalysisReportResultDto, AppError> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(AppError::empty_path());
    }
    let path = Path::new(trimmed);
    let extension_ok = path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case(REPORT_FILE_EXTENSION));
    if !extension_ok {
        return Err(AppError::invalid_analysis_request(
            "Analysis reports must use the .json extension.",
        ));
    }
    if contents.len() > MAX_REPORT_BYTES {
        return Err(AppError::invalid_analysis_request(format!(
            "The report is larger than the {} MiB limit.",
            MAX_REPORT_BYTES / (1024 * 1024)
        )));
    }
    let parsed: serde_json::Value = serde_json::from_str(contents)
        .map_err(|_| AppError::invalid_analysis_request("The report is not valid JSON."))?;
    if parsed.get("kind").and_then(|kind| kind.as_str()) != Some(REPORT_KIND) {
        return Err(AppError::invalid_analysis_request(
            "The contents are not an analysis report.",
        ));
    }
    let mut temporary = path.as_os_str().to_owned();
    temporary.push(".tmp");
    let temporary = std::path::PathBuf::from(temporary);
    fs::write(&temporary, contents).map_err(|error| {
        let _ = fs::remove_file(&temporary);
        AppError::from_session_write_io(&error)
    })?;
    fs::rename(&temporary, path).map_err(|error| {
        let _ = fs::remove_file(&temporary);
        AppError::from_session_write_io(&error)
    })?;
    Ok(SaveAnalysisReportResultDto {
        path: path.display().to_string(),
        byte_length: contents.len() as u64,
    })
}
