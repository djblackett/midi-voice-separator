//! Proposed host-independent API (compiled with the prototype so that it is at
//! least type-checked). It is a design artefact, not a stable interface: it shows
//! the boundary the research recommends between an engine and its hosts.
//!
//! Layers, from the bottom:
//! 1. **Observations**: an immutable, revisioned snapshot of notes, parts, meter
//!    and tempo maps. Hosts own files, playback, rendering and undo presentation.
//! 2. **Claims**: analytical statements about sets of notes with provenance,
//!    alternatives and dependencies. Musician assertions are claims with
//!    `Origin::Asserted`; they outrank inference and never delete it.
//! 3. **Providers**: versioned functions from a snapshot region (and the claims
//!    they declare as inputs) to claims, with a declared locality.
//! 4. **Queries**: an explicit predicate algebra over claims and notes, with a
//!    distinctiveness estimate attached to every result set.
//! 5. **Transformations**: requests that return proposals (edit transactions with
//!    declared invariants, validation and provenance), a question, or an
//!    infeasibility report.
use crate::engine::Claim;
use crate::invariants::Invariant;
use crate::model::*;
use crate::ops::Outcome;
use crate::theory::*;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

/// Wire-format version. Hosts must refuse a major version they do not know.
pub const API_VERSION: (u16, u16) = (0, 1);

/// Immutable observation snapshot. Cheap to clone (shared), tagged by revision.
#[derive(Clone)]
pub struct Snapshot {
    pub revision: u64,
    pub score: Arc<Score>,
}

/// A region of the timeline a provider is asked to (re)compute.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Region {
    pub start: Tick,
    pub end: Tick,
}

/// How far a provider's output can move when one note changes. The scheduler uses
/// this to decide what to recompute synchronously and what to defer.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Locality {
    /// Output for a bar depends only on that bar (the prototype's harmony).
    BarLocal,
    /// Output depends on a bounded context (key window scores: ±half a window).
    Window { bars: i64 },
    /// Output may change anywhere (Viterbi key path, phrase segmentation).
    Global,
}

/// Read access to claims for providers and queries.
pub trait ClaimView {
    fn claims_of(&self, provider: &str, region: Region) -> Vec<&Claim>;
    fn claims_on(&self, note: NoteId) -> Vec<&Claim>;
    /// The effective claim of a provider at a tick: an assertion if one covers
    /// it, otherwise the preferred inference.
    fn effective(&self, provider: &str, at: Tick) -> Option<&Claim>;
}

/// A claim as produced, before the store assigns an id.
#[derive(Clone, Debug, Serialize)]
pub struct ClaimDraft {
    pub provider: &'static str,
    pub notes: Vec<NoteId>,
    pub region: Region,
    pub body: serde_json::Value,
    /// Ids of input claims this one depends on (resolved by the store).
    pub depends: Vec<u32>,
    /// Ranked alternatives in the provider's own vocabulary.
    pub alternatives: Vec<serde_json::Value>,
}

/// An analysis provider. Providers are pure: same snapshot region and inputs,
/// same claims. They never edit the score.
pub trait Provider: Send + Sync {
    fn name(&self) -> &'static str;
    fn version(&self) -> u16;
    /// Providers whose claims this one reads.
    fn inputs(&self) -> &'static [&'static str];
    fn locality(&self) -> Locality;
    fn run(&self, snap: &Snapshot, region: Region, claims: &dyn ClaimView) -> Vec<ClaimDraft>;
}

/// Predicates the query layer composes. `Not` is never evaluated on its own: it
/// must be conjoined with a positive anchor, and `robust` asks for the negated
/// property to fail under every plausible alternative reading, not only the
/// preferred one.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum Predicate {
    /// Consecutive notes of one part whose signature equals the selection's.
    Melodic { view: MelodicView, part: Option<PartId> },
    /// Harmony over the candidate span compared with the selection's.
    Harmony { view: HarmonicView },
    Rhythm { view: RhythmView },
    AccompanimentFunction,
    InPart(PartId),
    And(Vec<Predicate>),
    Not { inner: Box<Predicate>, robust: bool },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum MelodicView {
    Chromatic,
    DiatonicSteps,
    ScaleDegrees,
    Contour,
    Skeleton,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum HarmonicView {
    PitchClasses,
    Triads,
    RomanNumerals,
    Functions,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum RhythmView {
    Exact,
    Ratio,
    Skeleton,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct QueryRequest {
    pub revision: u64,
    pub selection: Vec<NoteId>,
    pub predicate: Predicate,
}

/// One result, with the notes it is about and why it matched.
#[derive(Clone, Debug, Serialize)]
pub struct Hit {
    pub notes: Vec<NoteId>,
    pub region: Region,
    /// Claims each conjunct relied on.
    pub evidence: Vec<(String, Vec<u32>)>,
}

#[derive(Clone, Debug, Serialize)]
pub enum QueryResult {
    Hits {
        revision: u64,
        hits: Vec<Hit>,
        /// Expected number of hits of this predicate in a null model of the same
        /// material (V3's calibration, extended to composed predicates).
        chance_hits: f64,
    },
    /// The selection is not distinctive enough for this predicate: show nothing
    /// and suggest extending it, as V3 recommends for short selections.
    Abstain { reason: String, chance_hits: f64 },
}

/// Transformation requests. Each names its parameters explicitly; hidden
/// heuristics (which key? what happens to chromatic notes?) become fields.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum TransformRequest {
    DiatonicTranspose { notes: Vec<NoteId>, steps: i32, key: Option<Key>, chromatic: crate::ops::Chromatic },
    Revoice { region: Region, low: u8, high: u8, pinned: Vec<NoteId>, forbid_parallels: bool },
    ClarifyRhythm { notes: Vec<NoteId>, grid: Option<crate::ops::Grid> },
    ScaleRhythm { notes: Vec<NoteId>, num: i64, den: i64, collision: crate::ops::Collision },
    TransposeFamily { selection: Vec<NoteId>, steps: i32, key: Key, overlap: crate::ops::OverlapPolicy },
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Request {
    pub base_revision: u64,
    pub transform: TransformRequest,
    /// Extra invariants the musician requires. The engine reports infeasibility
    /// rather than relaxing them.
    #[serde(default)]
    pub require: Vec<RequiredInvariant>,
}

/// Wire form of the invariants a musician can require.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum RequiredInvariant {
    NotesUnchanged(Vec<NoteId>),
    IntervalsPreserved(Vec<NoteId>),
    RhythmRatiosPreserved(Vec<NoteId>),
    SpanEndUnchanged { start: Tick, end: Tick },
    PitchRange { notes: Vec<NoteId>, lo: u8, hi: u8 },
}
impl RequiredInvariant {
    pub fn to_internal(&self) -> Invariant {
        match self.clone() {
            RequiredInvariant::NotesUnchanged(v) => Invariant::NotesUnchanged(v),
            RequiredInvariant::IntervalsPreserved(v) => Invariant::IntervalsPreserved(v),
            RequiredInvariant::RhythmRatiosPreserved(v) => Invariant::RhythmRatiosPreserved(v),
            RequiredInvariant::SpanEndUnchanged { start, end } => Invariant::SpanEndUnchanged { start, end, part: None },
            RequiredInvariant::PitchRange { notes, lo, hi } => Invariant::PitchRange { notes, lo, hi },
        }
    }
}

/// What the engine needs from a host and nothing more. Audio, rendering, files,
/// devices and undo-history presentation stay in the host.
pub trait Host {
    /// Called when background analysis for `revision` is ready; the host decides
    /// whether to redraw. Results for an older revision are never delivered.
    fn analysis_ready(&self, revision: u64);
}

/// The engine facade the prototype's pieces add up to.
pub trait MusicEngine {
    fn snapshot(&self) -> Snapshot;
    /// Synchronous: bar- and window-local layers. Global layers are scheduled.
    fn apply(&mut self, base_revision: u64, changes: &ChangeSet) -> Result<u64, String>;
    fn assert(&mut self, a: crate::engine::Assertion) -> u64;
    fn query(&self, q: &QueryRequest) -> QueryResult;
    fn propose(&self, r: &Request) -> Outcome;
    fn explain(&self, claim: u32) -> Vec<String>;
}

/// Adapter: the prototype engine behind the facade (queries and proposals only
/// for the predicates and operations the prototype implements).
pub struct Prototype {
    pub engine: crate::engine::Engine,
}

impl MusicEngine for Prototype {
    fn snapshot(&self) -> Snapshot {
        Snapshot { revision: self.engine.score.revision, score: Arc::new(self.engine.score.clone()) }
    }
    fn apply(&mut self, base_revision: u64, changes: &ChangeSet) -> Result<u64, String> {
        if base_revision != self.engine.score.revision {
            // a host may rebase; the engine itself only checks note before-states
        }
        self.engine.score.apply(changes)?;
        self.engine.analyze();
        Ok(self.engine.score.revision)
    }
    fn assert(&mut self, a: crate::engine::Assertion) -> u64 {
        self.engine.assertions.push(a);
        self.engine.analyze();
        self.engine.score.revision
    }
    fn query(&self, q: &QueryRequest) -> QueryResult {
        let sel: Vec<&Note> = q.selection.iter().filter_map(|i| self.engine.score.notes.get(i)).collect();
        let kind = match &q.predicate {
            Predicate::Melodic { view: MelodicView::Chromatic, .. } => crate::query::Melodic::Chromatic,
            Predicate::Melodic { view: MelodicView::Contour, .. } => crate::query::Melodic::Contour,
            Predicate::Melodic { view: MelodicView::DiatonicSteps, .. } => crate::query::Melodic::Degrees,
            _ => return QueryResult::Abstain { reason: "predicate not implemented in the prototype facade".into(), chance_hits: f64::NAN },
        };
        if sel.len() < 5 {
            return QueryResult::Abstain { reason: "selections under five notes are not distinctive (V3)".into(), chance_hits: f64::NAN };
        }
        let deg = crate::query::degree_fn(&self.engine);
        let hits = crate::query::melodic_matches(&self.engine.score, &sel, kind, &deg)
            .into_iter()
            .map(|m| Hit { notes: m.notes, region: Region { start: m.start, end: m.end }, evidence: vec![] })
            .collect();
        QueryResult::Hits { revision: q.revision, hits, chance_hits: f64::NAN }
    }
    fn propose(&self, r: &Request) -> Outcome {
        let req: Vec<Invariant> = r.require.iter().map(|x| x.to_internal()).collect();
        let e = &self.engine;
        match &r.transform {
            TransformRequest::DiatonicTranspose { notes, steps, key, chromatic } => crate::ops::diatonic_transpose(
                e,
                notes,
                *steps,
                key.map(crate::ops::KeyChoice::This).unwrap_or(crate::ops::KeyChoice::Preferred),
                *chromatic,
                &req,
            ),
            TransformRequest::Revoice { region, low, high, pinned, forbid_parallels } => crate::ops::revoice(
                e,
                &crate::ops::RevoiceSpec { start: region.start, end: region.end, lo: *low, hi: *high, pinned: pinned.clone(), forbid_parallels: *forbid_parallels },
                &req,
            ),
            TransformRequest::ClarifyRhythm { notes, grid } => crate::ops::clarify_rhythm(e, notes, *grid, &req),
            TransformRequest::ScaleRhythm { notes, num, den, collision } => crate::ops::scale_rhythm(e, notes, *num, *den, *collision, &req),
            TransformRequest::TransposeFamily { selection, steps, key, overlap } => {
                let fam = crate::ops::find_family(e, selection, *key);
                crate::ops::transpose_family(e, &fam, *steps, *key, *overlap, &req)
            }
        }
    }
    fn explain(&self, claim: u32) -> Vec<String> {
        self.engine.explain(claim)
    }
}
