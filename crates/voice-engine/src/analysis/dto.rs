//! Compact, serializable transport for the musical analysis laboratory.
//!
//! The request is a columnar snapshot of note content only: no voice ids, labels,
//! confidence or reasons, so an analysis can never depend on (or leak) assignment
//! state. Notes are named by their position in the request. Every note reference in
//! a result is such a position, never a canonical timeline index and never an id.
//!
//! Every `support`, `fit`, `value`, `margin` and `score` below is an ordinal
//! diagnostic from a bounded search over a small hypothesis set. None is a
//! probability, a calibrated confidence or comparable between detectors.
use crate::midi::model::TimeSignatureDto;
use serde::{Deserialize, Serialize};

pub const SCHEMA_VERSION: u8 = 1;
pub const SUPPORT_SCALE: &str = "ordinal-diagnostic-v1";

/// Largest snapshot any layer accepts. This is the M2 timeline budget.
pub const MAX_NOTES: usize = 100_000;
/// M4 refuses larger inputs; the harmony layer reports that as unavailable.
pub const HARMONY_MAX_NOTES: usize = 50_000;
/// Longest identifier echoed back, so a result can be matched to its request.
pub const MAX_TOKEN_BYTES: usize = 128;
/// Documented M4 target for additional response data. Detail is trimmed, in a
/// recorded order, until the compact response fits.
pub const RESPONSE_BYTE_BUDGET: usize = 4 * 1024 * 1024;
pub const MAX_RESOLUTIONS_RETURNED: usize = 20_000;
pub const MAX_WITNESSES_PER_MASK: usize = 512;
pub const MAX_WITNESS_QUERIES: usize = 8;

pub const DEFAULT_DEADLINE_MS: u64 = 30_000;
pub const MIN_DEADLINE_MS: u64 = 50;
pub const MAX_DEADLINE_MS: u64 = 120_000;

// ---------------------------------------------------------------------------
// Requests

#[derive(Debug, Clone, Default, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MusicSnapshotDto {
    pub ppq: u16,
    pub start_ticks: Vec<u64>,
    pub end_ticks: Vec<u64>,
    pub pitches: Vec<u8>,
    pub velocities: Vec<u8>,
    pub channels: Vec<u8>,
    pub tracks: Vec<i64>,
    #[serde(default)]
    pub time_signatures: Vec<TimeSignatureDto>,
}

impl MusicSnapshotDto {
    pub fn note_count(&self) -> usize {
        self.start_ticks.len()
    }
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisLayersDto {
    pub harmony: bool,
    pub figures: bool,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AnalyzeMusicRequestDto {
    /// Monotonic, caller-issued. Echoed back so a late result can be rejected.
    pub request_id: String,
    /// Opaque identity of the snapshot's content. Echoed back untouched.
    pub snapshot_key: String,
    pub snapshot: MusicSnapshotDto,
    pub layers: AnalysisLayersDto,
    /// Wall-clock allowance. Clamped; never changes which result is computed.
    #[serde(default)]
    pub deadline_ms: Option<u64>,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WitnessQueryDto {
    pub start: u64,
    pub end: u64,
    /// Pitch-class masks; bit 0 is C. One witness list is returned per mask.
    pub masks: Vec<u16>,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InspectMusicRequestDto {
    pub request_id: String,
    pub snapshot_key: String,
    pub snapshot: MusicSnapshotDto,
    pub queries: Vec<WitnessQueryDto>,
    #[serde(default)]
    pub deadline_ms: Option<u64>,
}

// ---------------------------------------------------------------------------
// Responses

/// One layer's outcome. A layer that cannot run says so and returns nothing:
/// there is never a partial or machine-speed-dependent substitute.
#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum LayerDto<T> {
    Complete { value: T },
    Unavailable { code: &'static str, message: String },
    Skipped,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StatsDto {
    pub elapsed_ms: u64,
    pub timeline_ms: u64,
    pub harmony_ms: u64,
    pub figures_ms: u64,
    pub serialized_bytes: usize,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MusicReportDto {
    pub schema_version: u8,
    pub request_id: String,
    pub snapshot_key: String,
    pub note_count: usize,
    pub ppq: u16,
    pub support_scale: &'static str,
    pub harmony_version: u8,
    pub figures_version: u8,
    pub harmony: LayerDto<HarmonyDto>,
    pub figures: LayerDto<FiguresDto>,
    /// Plain-language list of detail dropped to fit the payload budget.
    pub trimmed: Vec<String>,
    pub stats: StatsDto,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct KeyDto {
    pub tonic: u8,
    pub mode: &'static str,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct KeyFitDto {
    /// None is the neutral "no tonal centre" reading.
    pub key: Option<KeyDto>,
    pub score: i64,
    pub outside: u16,
    pub tonic_ticks: u64,
    pub bass_ticks: u64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CentreDto {
    pub start: u64,
    pub end: u64,
    pub selected: KeyFitDto,
    pub ambiguous: bool,
    pub alternatives: Vec<KeyFitDto>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ModulationDto {
    pub from: KeyDto,
    pub to: KeyDto,
    pub tick: u64,
    pub interval: [u64; 2],
    pub gain: i64,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ChordDto {
    pub root: u8,
    pub quality: &'static str,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum BassDto {
    Inversion { index: u8 },
    Pedal,
    Unknown,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum FunctionDto {
    Tonic,
    Predominant,
    Dominant,
    DeceptiveDominant,
    AppliedDominant { target: u8 },
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CandidateDto {
    /// None is "no chord": silence when nothing sounds, otherwise unexplained texture.
    pub chord: Option<ChordDto>,
    pub support: u16,
    pub contrary: u16,
    pub missing: u16,
    pub bass: BassDto,
    pub lowest_reading: BassDto,
    pub fit: i64,
    pub bass_delta: i64,
    pub key_delta: i64,
    /// fit + bass_delta + key_delta: the ranking value the decoder compared.
    pub value: i64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SegmentDto {
    pub start: u64,
    pub end: u64,
    /// Observed: pitch classes that actually sounded, as a mask. Doublings are not implied.
    pub heard: u16,
    /// Observed: the pitch class that spent the most ticks as the lowest sounding note.
    pub lowest_class: Option<u8>,
    /// Observed: an uninterrupted lowest MIDI pitch held under changing upper tones.
    pub pedal: Option<u8>,
    /// Inferred.
    pub selected: CandidateDto,
    pub ambiguous: bool,
    /// Value gap to the best local rival; None when there is no rival.
    pub margin: Option<i64>,
    pub alternatives: Vec<CandidateDto>,
    pub function: Option<FunctionDto>,
    pub delta: i64,
    /// What each other surviving complete path reads at this span's start.
    pub rival_paths: Vec<Option<ChordDto>>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ResolutionDto {
    pub before: Option<u32>,
    pub from: u32,
    pub to: u32,
    pub kind: &'static str,
    pub motion: i16,
    pub supporting_paths: u8,
    pub contrary_paths: u8,
    pub accented: bool,
    pub long: bool,
    pub competing: bool,
    pub accepted: bool,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkDto {
    pub intervals: usize,
    pub spans: usize,
    pub truncated_starts: usize,
    pub templates: usize,
    pub pruned_templates: usize,
    pub transitions: usize,
    pub peak_states: usize,
    pub key_transitions: usize,
    pub edges: usize,
    pub triples: usize,
    pub skipped_predecessors: usize,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct HarmonyDto {
    pub global: Vec<KeyFitDto>,
    pub centres: Vec<CentreDto>,
    pub modulations: Vec<ModulationDto>,
    pub path_scores: Vec<i64>,
    pub segments: Vec<SegmentDto>,
    pub resolutions: Vec<ResolutionDto>,
    pub resolution_total: usize,
    pub resolution_accepted: usize,
    pub resolution_competing: usize,
    pub work: WorkDto,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MeterDto {
    pub numerator: u8,
    pub denominator: u8,
    pub beat: u8,
    pub phase: [u64; 2],
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OccurrenceDto {
    pub notes: Vec<u32>,
    pub start: u64,
    pub end: u64,
    pub meter: MeterDto,
    /// Ticks from the first occurrence of this figure.
    pub offset: u64,
    /// Semitones from the reference occurrence, when the copy is transposed.
    pub transposition: Option<i16>,
    /// (reference note, copy note) pairs.
    pub pairs: Vec<[u32; 2]>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AlternativeDto {
    pub kind: &'static str,
    pub support: u16,
    pub occurrence_count: usize,
    pub occurrences: Vec<OccurrenceDto>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum EvidenceDto {
    #[serde(rename_all = "camelCase")]
    Cycle {
        period: usize,
        classes: Vec<u8>,
        pairs: Vec<[u32; 2]>,
        pulse: u64,
        max_deviation: u64,
        alternating_registers: bool,
        switches: usize,
        simultaneous_attacks: usize,
        continuity_support: u16,
    },
    #[serde(rename_all = "camelCase")]
    Recurrence {
        intervals: Vec<i16>,
        onset_deltas: Vec<u64>,
        rests: Vec<u64>,
        duration_matches: usize,
        max_deviation: u64,
        edits: usize,
        same_phase: bool,
        stable_lag: Option<u64>,
    },
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FigureDto {
    pub kind: &'static str,
    pub support: u16,
    /// The strongest competing reading of the same notes.
    pub rival: &'static str,
    pub overlap: Option<AlternativeDto>,
    pub occurrences: Vec<OccurrenceDto>,
    pub evidence: EvidenceDto,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RejectionDto {
    pub reason: &'static str,
    pub count: usize,
    pub example: Vec<u32>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FigureDiagnosticsDto {
    pub extensions: usize,
    pub path_prunes: usize,
    pub bucket_hits: usize,
    pub bucket_evictions: usize,
    pub comparisons: usize,
    pub candidate_windows: usize,
    pub local_prunes: usize,
    pub proposed: usize,
    pub rejected: Vec<RejectionDto>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FiguresDto {
    pub figures: Vec<FigureDto>,
    pub diagnostics: FigureDiagnosticsDto,
}

// ---------------------------------------------------------------------------
// Inspection

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WitnessDto {
    pub note: u32,
    pub ticks: u64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WitnessListDto {
    pub mask: u16,
    pub total: usize,
    pub witnesses: Vec<WitnessDto>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InspectionDto {
    pub schema_version: u8,
    pub request_id: String,
    pub snapshot_key: String,
    pub note_count: usize,
    pub results: Vec<Vec<WitnessListDto>>,
}
