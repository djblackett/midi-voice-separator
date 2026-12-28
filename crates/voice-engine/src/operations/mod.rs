//! Host-agnostic entry points, one per frontend command.
//!
//! Argument and result types are the serializable DTOs the frontend already
//! uses, so a host only has to deserialize arguments and serialize results.

pub mod analysis;
pub mod harmony;
pub mod midi;
pub mod patterns;
pub mod recovery;
pub mod reference_audio;
pub mod repeats;
pub mod session;

use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackendStatus {
    status: &'static str,
    application: &'static str,
}

pub fn backend_status() -> BackendStatus {
    BackendStatus {
        status: "ready",
        application: "Chiptune Voice Separator",
    }
}
