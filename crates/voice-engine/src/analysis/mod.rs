//! M4.5 musical analysis laboratory: a host-independent, read-only projection of
//! the M2 timeline, M3 figures and M4 harmony engines.
//!
//! Nothing here touches assignments, imports, exports or sessions. A request
//! carries an immutable columnar snapshot of note content; the report carries
//! compact hypotheses that refer to notes by their position in that snapshot. A
//! DAW host can call [`analyze`] directly with its own events and revision key.
//!
//! The functions in this module are synchronous and deterministic. Bounding,
//! cancellation and admission control live in [`control`] and are applied by
//! [`crate::operations::analysis`].
pub mod control;
pub mod dto;
mod project;

pub use dto::*;
use project::{
    centre_dto, key_dto, key_fit_dto, mapped, occurrence_dto, resolution_kind, segment_dto,
    Projected,
};

use crate::midi::{
    figures::{self, Evidence, Rejection},
    harmony::{self, witnesses_in},
};
use std::time::Instant;

/// Why a run stopped without a report.
#[derive(Debug, PartialEq, Eq)]
pub enum AnalysisError {
    Invalid(String),
    Cancelled,
}

fn invalid(message: impl Into<String>) -> AnalysisError {
    AnalysisError::Invalid(message.into())
}

fn validate_token(label: &str, value: &str) -> Result<(), AnalysisError> {
    if value.is_empty() || value.len() > MAX_TOKEN_BYTES {
        return Err(invalid(format!(
            "{label} must be 1 to {MAX_TOKEN_BYTES} bytes."
        )));
    }
    Ok(())
}

pub fn clamp_deadline_ms(requested: Option<u64>) -> u64 {
    requested
        .unwrap_or(DEFAULT_DEADLINE_MS)
        .clamp(MIN_DEADLINE_MS, MAX_DEADLINE_MS)
}

/// Run the requested layers on one snapshot. `cancelled` is polled between
/// phases only; an engine phase that has started always completes.
pub fn analyze(
    request: &AnalyzeMusicRequestDto,
    cancelled: &dyn Fn() -> bool,
) -> Result<MusicReportDto, AnalysisError> {
    validate_token("requestId", &request.request_id)?;
    validate_token("snapshotKey", &request.snapshot_key)?;
    if !request.layers.harmony && !request.layers.figures {
        return Err(invalid("Select at least one analysis layer."));
    }
    let started = Instant::now();
    let projected = Projected::build(&request.snapshot)?;
    let timeline_ms = started.elapsed().as_millis() as u64;
    let note_count = request.snapshot.note_count();
    if cancelled() {
        return Err(AnalysisError::Cancelled);
    }

    let (harmony, harmony_ms) = if request.layers.harmony {
        let phase = Instant::now();
        let layer = harmony_layer(&projected, note_count);
        (layer, phase.elapsed().as_millis() as u64)
    } else {
        (LayerDto::Skipped, 0)
    };
    if cancelled() {
        return Err(AnalysisError::Cancelled);
    }

    let (figures, figures_ms) = if request.layers.figures {
        let phase = Instant::now();
        let layer = figures_layer(&projected);
        (layer, phase.elapsed().as_millis() as u64)
    } else {
        (LayerDto::Skipped, 0)
    };
    if cancelled() {
        return Err(AnalysisError::Cancelled);
    }

    let mut report = MusicReportDto {
        schema_version: SCHEMA_VERSION,
        request_id: request.request_id.clone(),
        snapshot_key: request.snapshot_key.clone(),
        note_count,
        ppq: request.snapshot.ppq,
        support_scale: SUPPORT_SCALE,
        harmony_version: 1,
        figures_version: figures::VERSION,
        harmony,
        figures,
        trimmed: vec![],
        stats: StatsDto {
            elapsed_ms: 0,
            timeline_ms,
            harmony_ms,
            figures_ms,
            serialized_bytes: 0,
        },
    };
    report.stats.elapsed_ms = started.elapsed().as_millis() as u64;
    if let LayerDto::Complete { value } = &report.harmony {
        if value.resolution_total > value.resolutions.len() {
            report.trimmed.push(format!(
                "Returned {} of {} resolution records (accepted and contested records first).",
                value.resolutions.len(),
                value.resolution_total
            ));
        }
    }
    fit_budget(&mut report, RESPONSE_BYTE_BUDGET);
    if cancelled() {
        return Err(AnalysisError::Cancelled);
    }
    Ok(report)
}

fn harmony_layer(p: &Projected, note_count: usize) -> LayerDto<HarmonyDto> {
    if note_count > HARMONY_MAX_NOTES {
        return LayerDto::Unavailable {
            code: "NOTE_BUDGET_EXCEEDED",
            message: format!(
                "Harmonic analysis accepts at most {HARMONY_MAX_NOTES} notes; this snapshot has {note_count}."
            ),
        };
    }
    let analysis = match harmony::analyze(&p.timeline) {
        Ok(analysis) => analysis,
        Err(reason) => {
            return LayerDto::Unavailable {
                code: "ENGINE_BUDGET_EXCEEDED",
                message: format!("Harmonic analysis was refused: {reason}."),
            }
        }
    };
    let map = &p.canonical_to_request;
    let best = analysis.paths.first();
    let segments = best
        .map(|path| {
            path.segments
                .iter()
                .map(|s| segment_dto(s, &analysis.paths))
                .collect()
        })
        .unwrap_or_default();
    let accepted = analysis.resolutions.iter().filter(|r| r.accepted).count();
    let competing = analysis.resolutions.iter().filter(|r| r.competing).count();
    let resolution_total = analysis.resolutions.len();
    // Keep what the engine accepted first, then contested links, then the rest,
    // and return them in time order.
    let mut order: Vec<usize> = (0..resolution_total).collect();
    order.sort_by_key(|&i| {
        let r = &analysis.resolutions[i];
        (!r.accepted, !r.competing, i)
    });
    order.truncate(MAX_RESOLUTIONS_RETURNED);
    order.sort_unstable();
    let resolutions = order
        .into_iter()
        .map(|i| {
            let r = &analysis.resolutions[i];
            ResolutionDto {
                before: r.before.map(|n| mapped(map, n)),
                from: mapped(map, r.from),
                to: mapped(map, r.to),
                kind: resolution_kind(r.kind),
                motion: r.motion,
                supporting_paths: r.supporting_paths,
                contrary_paths: r.contrary_paths,
                accented: r.accented,
                long: r.long,
                competing: r.competing,
                accepted: r.accepted,
            }
        })
        .collect();
    LayerDto::Complete {
        value: HarmonyDto {
            global: analysis.global.iter().take(4).map(key_fit_dto).collect(),
            centres: analysis.centres.iter().map(centre_dto).collect(),
            modulations: analysis
                .modulations
                .iter()
                .map(|m| ModulationDto {
                    from: key_dto(m.from),
                    to: key_dto(m.to),
                    tick: m.tick,
                    interval: m.interval,
                    gain: m.gain,
                })
                .collect(),
            path_scores: analysis.paths.iter().map(|p| p.score).collect(),
            segments,
            resolutions,
            resolution_total,
            resolution_accepted: accepted,
            resolution_competing: competing,
            work: WorkDto {
                intervals: analysis.work.intervals,
                spans: analysis.work.spans,
                truncated_starts: analysis.work.truncated_starts,
                templates: analysis.work.templates,
                pruned_templates: analysis.work.pruned_templates,
                transitions: analysis.work.transitions,
                peak_states: analysis.work.peak_states,
                key_transitions: analysis.work.key_transitions,
                edges: analysis.work.edges,
                triples: analysis.work.triples,
                skipped_predecessors: analysis.work.skipped_predecessors,
            },
        },
    }
}

fn kind_name(kind: figures::Kind) -> &'static str {
    match kind {
        figures::Kind::Arpeggio => "arpeggio",
        figures::Kind::Ostinato => "ostinato",
        figures::Kind::Melody => "melody",
        figures::Kind::Rhythm => "rhythm",
    }
}

fn reading_name(reading: figures::Reading) -> &'static str {
    match reading {
        figures::Reading::IndependentStreams => "independentStreams",
        figures::Reading::CommonSubdivision => "commonSubdivision",
        figures::Reading::SharedRhythm => "sharedRhythm",
        figures::Reading::RepeatedMotif => "repeatedMotif",
        figures::Reading::BrokenChord => "brokenChord",
    }
}

fn rejection_name(reason: Rejection) -> &'static str {
    match reason {
        Rejection::TooShort => "tooShort",
        Rejection::TimingMismatch => "timingMismatch",
        Rejection::CommonPulse => "commonPulse",
        Rejection::WeakShape => "weakShape",
        Rejection::AlternatingSources => "alternatingSources",
        Rejection::WideAlternation => "wideAlternation",
        Rejection::Tremolo => "tremolo",
        Rejection::InconsistentCycle => "inconsistentCycle",
        Rejection::StrongerOverlap => "strongerOverlap",
    }
}

const MAX_OVERLAP_OCCURRENCES: usize = 3;

fn figures_layer(p: &Projected) -> LayerDto<FiguresDto> {
    let analysis = figures::recognize(&p.timeline);
    let map = &p.canonical_to_request;
    let figures_out = analysis
        .figures
        .iter()
        .map(|f| FigureDto {
            kind: kind_name(f.kind),
            support: f.support,
            rival: reading_name(f.rival),
            overlap: f.overlap.as_ref().map(|a| AlternativeDto {
                kind: kind_name(a.kind),
                support: a.support,
                occurrence_count: a.occurrences.len(),
                occurrences: a
                    .occurrences
                    .iter()
                    .take(MAX_OVERLAP_OCCURRENCES)
                    .map(|o| occurrence_dto(o, map))
                    .collect(),
            }),
            occurrences: f
                .occurrences
                .iter()
                .map(|o| occurrence_dto(o, map))
                .collect(),
            evidence: match &f.evidence {
                Evidence::Cycle {
                    period,
                    classes,
                    pairs,
                    pulse,
                    max_deviation,
                    alternating_registers,
                    switches,
                    simultaneous_attacks,
                    continuity_support,
                } => EvidenceDto::Cycle {
                    period: *period,
                    classes: classes.clone(),
                    pairs: pairs
                        .iter()
                        .map(|&(a, b)| [mapped(map, a), mapped(map, b)])
                        .collect(),
                    pulse: *pulse,
                    max_deviation: *max_deviation,
                    alternating_registers: *alternating_registers,
                    switches: *switches,
                    simultaneous_attacks: *simultaneous_attacks,
                    continuity_support: *continuity_support,
                },
                Evidence::Recurrence {
                    intervals,
                    onset_deltas,
                    rests,
                    duration_matches,
                    max_deviation,
                    edits,
                    same_phase,
                    stable_lag,
                } => EvidenceDto::Recurrence {
                    intervals: intervals.clone(),
                    onset_deltas: onset_deltas.clone(),
                    rests: rests.clone(),
                    duration_matches: *duration_matches,
                    max_deviation: *max_deviation,
                    edits: *edits,
                    same_phase: *same_phase,
                    stable_lag: *stable_lag,
                },
            },
        })
        .collect();
    let d = &analysis.diagnostics;
    LayerDto::Complete {
        value: FiguresDto {
            figures: figures_out,
            diagnostics: FigureDiagnosticsDto {
                extensions: d.extensions,
                path_prunes: d.path_prunes,
                bucket_hits: d.bucket_hits,
                bucket_evictions: d.bucket_evictions,
                comparisons: d.comparisons,
                candidate_windows: d.candidate_windows,
                local_prunes: d.local_prunes,
                proposed: d.proposed,
                rejected: d
                    .rejected
                    .iter()
                    .map(|(&reason, &count)| RejectionDto {
                        reason: rejection_name(reason),
                        count,
                        example: d
                            .examples
                            .get(&reason)
                            .map(|notes| notes.iter().map(|&n| mapped(map, n)).collect())
                            .unwrap_or_default(),
                    })
                    .collect(),
            },
        },
    }
}

fn measure(report: &MusicReportDto) -> usize {
    serde_json::to_vec(report).map_or(usize::MAX, |bytes| bytes.len())
}

/// Trim detail, least valuable first, until the compact response fits the
/// documented budget. Observed facts and the selected interpretations are never
/// dropped; rivals and low-value records go first, and every step is recorded.
fn fit_budget(report: &mut MusicReportDto, budget: usize) {
    // Reserve space for the serialized byte count itself.
    let budget = budget.saturating_sub(20);
    let mut bytes = measure(report);
    type TrimStep = (&'static str, fn(&mut MusicReportDto));
    let steps: [TrimStep; 6] = [
        (
            "Dropped resolution records the engine neither accepted nor found contested.",
            |r| {
                if let LayerDto::Complete { value } = &mut r.harmony {
                    value.resolutions.retain(|x| x.accepted || x.competing);
                }
            },
        ),
        ("Dropped the overlapping-figure rivals.", |r| {
            if let LayerDto::Complete { value } = &mut r.figures {
                for f in &mut value.figures {
                    f.overlap = None;
                }
            }
        }),
        ("Kept only the strongest local rival per chord span.", |r| {
            if let LayerDto::Complete { value } = &mut r.harmony {
                for s in &mut value.segments {
                    s.alternatives.truncate(1);
                }
            }
        }),
        ("Dropped contested resolution links.", |r| {
            if let LayerDto::Complete { value } = &mut r.harmony {
                value.resolutions.retain(|x| x.accepted);
            }
        }),
        ("Dropped every local chord rival.", |r| {
            if let LayerDto::Complete { value } = &mut r.harmony {
                for s in &mut value.segments {
                    s.alternatives.clear();
                    s.rival_paths.clear();
                }
            }
        }),
        ("Dropped every resolution link.", |r| {
            if let LayerDto::Complete { value } = &mut r.harmony {
                value.resolutions.clear();
            }
        }),
    ];
    for (note, step) in steps {
        if bytes <= budget {
            break;
        }
        step(report);
        report.trimmed.push(note.to_string());
        bytes = measure(report);
    }
    if bytes > budget {
        // Refuse a layer rather than returning an oversized response.
        report.harmony = LayerDto::Unavailable {
            code: "RESPONSE_BUDGET_EXCEEDED",
            message: "The harmonic detail did not fit the response budget.".to_string(),
        };
        report
            .trimmed
            .push("Dropped the whole harmony layer.".to_string());
        bytes = measure(report);
    }
    if bytes > budget {
        report.figures = LayerDto::Unavailable {
            code: "RESPONSE_BUDGET_EXCEEDED",
            message: "The figure detail did not fit the response budget.".to_string(),
        };
        report
            .trimmed
            .push("Dropped the whole figures layer.".to_string());
        bytes = measure(report);
    }
    report.stats.serialized_bytes = bytes;
    report.stats.serialized_bytes = measure(report);
}

/// Answer pitch-class witness queries on one snapshot: which actual notes
/// sounded a candidate's supporting, contrary or missing classes over a span.
/// This is observed evidence, recomputed on demand instead of copied into every
/// span of the overview.
pub fn inspect(
    request: &InspectMusicRequestDto,
    cancelled: &dyn Fn() -> bool,
) -> Result<InspectionDto, AnalysisError> {
    validate_token("requestId", &request.request_id)?;
    validate_token("snapshotKey", &request.snapshot_key)?;
    if request.queries.is_empty() || request.queries.len() > MAX_WITNESS_QUERIES {
        return Err(invalid(format!(
            "Provide between 1 and {MAX_WITNESS_QUERIES} witness queries."
        )));
    }
    let projected = Projected::build(&request.snapshot)?;
    if cancelled() {
        return Err(AnalysisError::Cancelled);
    }
    let mut results = Vec::with_capacity(request.queries.len());
    for query in &request.queries {
        if query.start >= query.end || query.masks.is_empty() || query.masks.len() > 4 {
            return Err(invalid(
                "A witness query needs start < end and 1 to 4 masks.",
            ));
        }
        let lists = query
            .masks
            .iter()
            .map(|&mask| {
                let mut found: Vec<(u32, u64)> =
                    witnesses_in(&projected.timeline, query.start, query.end, mask)
                        .into_iter()
                        .map(|(i, ticks)| (mapped(&projected.canonical_to_request, i), ticks))
                        .collect();
                found.sort_unstable();
                let total = found.len();
                found.truncate(MAX_WITNESSES_PER_MASK);
                WitnessListDto {
                    mask,
                    total,
                    witnesses: found
                        .into_iter()
                        .map(|(note, ticks)| WitnessDto { note, ticks })
                        .collect(),
                }
            })
            .collect();
        results.push(lists);
    }
    Ok(InspectionDto {
        schema_version: SCHEMA_VERSION,
        request_id: request.request_id.clone(),
        snapshot_key: request.snapshot_key.clone(),
        note_count: request.snapshot.note_count(),
        results,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn progression_request() -> AnalyzeMusicRequestDto {
        let chords: [[u8; 3]; 4] = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]];
        let mut snapshot = MusicSnapshotDto {
            ppq: 480,
            ..Default::default()
        };
        let mut push = |start: u64, end: u64, pitch: u8, channel: u8| {
            snapshot.start_ticks.push(start);
            snapshot.end_ticks.push(end);
            snapshot.pitches.push(pitch);
            snapshot.velocities.push(90);
            snapshot.channels.push(channel);
            snapshot.tracks.push(0);
        };
        for bar in 0..16u64 {
            for pitch in chords[(bar % 4) as usize] {
                push(bar * 1920, bar * 1920 + 1920, pitch, 0);
            }
            for step in 0..8u64 {
                let pitch = chords[(bar % 4) as usize][(step % 3) as usize] + 24;
                push(
                    bar * 1920 + step * 240,
                    bar * 1920 + step * 240 + 200,
                    pitch,
                    1,
                );
            }
        }
        AnalyzeMusicRequestDto {
            request_id: "t".into(),
            snapshot_key: "k".into(),
            snapshot,
            layers: AnalysisLayersDto {
                harmony: true,
                figures: true,
            },
            deadline_ms: None,
        }
    }

    #[test]
    fn trimming_drops_rivals_first_and_keeps_the_selected_reading() {
        let mut report = analyze(&progression_request(), &|| false).unwrap();
        let LayerDto::Complete { value } = &report.harmony else {
            panic!("harmony should complete");
        };
        let chords_before: Vec<_> = value.segments.iter().map(|s| s.selected.chord).collect();
        let full = measure(&report);
        // A budget just under the full size forces exactly the cheapest steps.
        fit_budget(&mut report, full - 1);
        assert!(!report.trimmed.is_empty());
        assert!(
            report.trimmed.len() < 6,
            "only as much as needed is dropped"
        );
        let LayerDto::Complete { value } = &report.harmony else {
            panic!("a mild trim keeps the layer");
        };
        let chords_after: Vec<_> = value.segments.iter().map(|s| s.selected.chord).collect();
        assert_eq!(
            chords_before, chords_after,
            "selected readings are never trimmed"
        );
        assert!(report.stats.serialized_bytes < full);

        // An impossible budget refuses the layer instead of overshooting.
        fit_budget(&mut report, 10);
        assert!(matches!(
            report.harmony,
            LayerDto::Unavailable {
                code: "RESPONSE_BUDGET_EXCEEDED",
                ..
            }
        ));
    }
}
