//! Experimental, read-only comparison of repeated passages, shared by both hosts.
use crate::{
    analysis::control::{global, WorkError},
    error::AppError,
    midi::repeat_compare::{compare, Difference, Sounding, VERSION},
};
use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareRepeatsRequest {
    pub request_id: String,
    pub ppq: u16,
    /// `(start tick, pitch)`; answers refer to notes by their position here.
    pub notes: Vec<(u64, u8)>,
    /// Timing resolution per quarter note.
    pub cells: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareRepeatsResult {
    pub version: &'static str,
    pub differences: Vec<Difference>,
}

pub fn compare_repeats(request: CompareRepeatsRequest) -> Result<CompareRepeatsResult, AppError> {
    let id = request.request_id.clone();
    if id.is_empty() || id.len() > 256 {
        return Err(AppError::invalid_analysis_request(
            "Invalid repeat comparison request ID.",
        ));
    }
    global().run_bounded(&id, Duration::from_secs(20), move |cancelled| {
        let notes: Vec<Sounding> = request
            .notes
            .iter()
            .map(|&(start, pitch)| Sounding { start, pitch })
            .collect();
        let result = compare(&notes, request.ppq, request.cells, cancelled);
        if cancelled() {
            return Err(WorkError::Cancelled);
        }
        result
            .map(|differences| CompareRepeatsResult {
                version: VERSION,
                differences,
            })
            .map_err(|message| WorkError::Refused(AppError::invalid_analysis_request(message)))
    })
}
