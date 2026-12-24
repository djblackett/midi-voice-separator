//! Read-only chord reading for the reconstruction workspace, shared by both hosts.
use crate::{
    analysis::control::{global, WorkError},
    error::AppError,
    midi::{
        harmony::{read, Guide, Reading},
        model::TimeSignatureDto,
        timeline::{Event, Timeline},
    },
};
use serde::Deserialize;
use std::time::Duration;

/// `(start tick, end tick, pitch, channel)`. Notes carry no ids or names: the
/// answer is about time spans, and the request is sent again after every edit.
#[derive(Clone, Copy, Debug, Deserialize)]
pub struct SoundingNote(pub u64, pub u64, pub u8, pub u8);

/// A tonality the musician declared, from `start` until the next one. Mask 0
/// means that nothing is declared from there on.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeclaredTonality {
    pub start: u64,
    pub mask: u16,
    pub tonic: Option<u8>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadHarmonyRequest {
    pub request_id: String,
    pub ppq: u16,
    pub notes: Vec<SoundingNote>,
    pub time_signatures: Vec<TimeSignatureDto>,
    pub declared: Vec<DeclaredTonality>,
}

pub fn read_harmony(request: ReadHarmonyRequest) -> Result<Reading, AppError> {
    let id = request.request_id.clone();
    if id.is_empty() || id.len() > 256 {
        return Err(AppError::invalid_analysis_request(
            "Invalid chord reading request ID.",
        ));
    }
    global().run_bounded(&id, Duration::from_secs(10), move |cancelled| {
        let refusal = |message| WorkError::Refused(AppError::invalid_analysis_request(message));
        let events = request
            .notes
            .iter()
            .enumerate()
            .map(|(i, &SoundingNote(start, end, pitch, channel))| Event {
                id: i.to_string(),
                start,
                end,
                pitch,
                velocity: 64,
                channel,
                track: 0,
            })
            .collect();
        let guides: Vec<Guide> = request
            .declared
            .iter()
            .map(|d| Guide {
                start: d.start,
                mask: d.mask,
                tonic: d.tonic,
            })
            .collect();
        let timeline = Timeline::new("harmony", request.ppq, events, request.time_signatures)
            .map_err(refusal)?;
        let result = read(&timeline, &guides, cancelled);
        if cancelled() {
            return Err(WorkError::Cancelled);
        }
        result.map_err(refusal)
    })
}
