//! Read-only pattern search entry point shared by both hosts.
use crate::{
    analysis::control::{global, WorkError},
    error::AppError,
    midi::{
        model::TimeSignatureDto,
        patterns::{discover, PatternReport, Variation},
        timeline::{Event, Timeline},
    },
};
use serde::Deserialize;
use std::time::Duration;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PatternSearchRequest {
    pub request_id: String,
    pub ppq: u16,
    pub events: Vec<Event>,
    pub time_signatures: Vec<TimeSignatureDto>,
    pub seed_ids: Vec<String>,
    pub variation: Variation,
}

pub fn search_patterns(request: PatternSearchRequest) -> Result<PatternReport, AppError> {
    let id = request.request_id.clone();
    if id.is_empty() || id.len() > 256 {
        return Err(AppError::invalid_analysis_request(
            "Invalid pattern search request ID.",
        ));
    }
    global().run_bounded(&id, Duration::from_secs(10), move |cancelled| {
        let refusal = |message| WorkError::Refused(AppError::invalid_analysis_request(message));
        let timeline = Timeline::new(
            "pattern-search",
            request.ppq,
            request.events,
            request.time_signatures,
        )
        .map_err(refusal)?;
        let result = discover(&timeline, &request.seed_ids, request.variation, cancelled);
        if cancelled() {
            return Err(WorkError::Cancelled);
        }
        result.map_err(refusal)
    })
}
