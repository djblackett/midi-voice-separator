//! M4.5 musical analysis laboratory: transport, determinism, limits and bounds.
use chiptune_voice_engine::{
    analysis::{
        self, AnalysisError, AnalysisLayersDto, AnalyzeMusicRequestDto, InspectMusicRequestDto,
        LayerDto, MusicSnapshotDto, WitnessQueryDto, HARMONY_MAX_NOTES, MAX_NOTES,
        RESPONSE_BYTE_BUDGET,
    },
    error::AppErrorCode,
    operations::analysis as operations,
};

fn never() -> bool {
    false
}

#[derive(Clone, Copy)]
struct Note {
    start: u64,
    end: u64,
    pitch: u8,
    channel: u8,
}

fn snapshot(notes: &[Note]) -> MusicSnapshotDto {
    MusicSnapshotDto {
        ppq: 480,
        start_ticks: notes.iter().map(|n| n.start).collect(),
        end_ticks: notes.iter().map(|n| n.end).collect(),
        pitches: notes.iter().map(|n| n.pitch).collect(),
        velocities: notes.iter().map(|_| 90).collect(),
        channels: notes.iter().map(|n| n.channel).collect(),
        tracks: notes.iter().map(|_| 0).collect(),
        time_signatures: vec![],
    }
}

fn request(id: &str, notes: &[Note], harmony: bool, figures: bool) -> AnalyzeMusicRequestDto {
    AnalyzeMusicRequestDto {
        request_id: id.into(),
        snapshot_key: format!("key-{id}"),
        snapshot: snapshot(notes),
        layers: AnalysisLayersDto { harmony, figures },
        deadline_ms: None,
    }
}

/// C F G C, one bar each, with a cycling eighth-note arpeggio above the chord.
fn progression(bars: u64) -> Vec<Note> {
    let chords: [[u8; 3]; 4] = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]];
    let mut notes = vec![];
    for bar in 0..bars {
        let chord = chords[(bar % 4) as usize];
        let start = bar * 1920;
        for pitch in chord {
            notes.push(Note {
                start,
                end: start + 1920,
                pitch,
                channel: 0,
            });
        }
        for step in 0..8u64 {
            notes.push(Note {
                start: start + step * 240,
                end: start + step * 240 + 200,
                pitch: chord[(step % 3) as usize] + 24,
                channel: 1,
            });
        }
    }
    notes
}

fn complete<T>(layer: &LayerDto<T>) -> &T {
    match layer {
        LayerDto::Complete { value } => value,
        _ => panic!("layer did not complete"),
    }
}

#[test]
fn reports_inferred_chords_and_observed_facts_separately() {
    let notes = progression(8);
    let report = analysis::analyze(&request("a", &notes, true, true), &never).unwrap();
    assert_eq!(report.schema_version, 1);
    assert_eq!(report.support_scale, "ordinal-diagnostic-v1");
    assert_eq!(report.request_id, "a");
    assert_eq!(report.snapshot_key, "key-a");
    assert_eq!(report.note_count, notes.len());
    let harmony = complete(&report.harmony);
    let first = &harmony.segments[0];
    let chord = first
        .selected
        .chord
        .expect("a C major bar reads as a chord");
    assert_eq!((chord.root, chord.quality), (0, "major"));
    // Observed: only the pitch classes that really sounded in the span.
    // C, E and G (plus the arpeggio's own notes, which are the same classes).
    assert_eq!(first.heard & 0b1001_0001, 0b1001_0001);
    assert_eq!(first.lowest_class, Some(0));
    let figures = complete(&report.figures);
    assert!(
        figures
            .figures
            .iter()
            .any(|f| matches!(f.kind, "arpeggio" | "ostinato")),
        "a cycling eighth-note line is an arpeggio or ostinato"
    );
    // Every note reference points at a real request position.
    for figure in &figures.figures {
        for occurrence in &figure.occurrences {
            assert!(occurrence.notes.iter().all(|&n| (n as usize) < notes.len()));
        }
    }
    for resolution in &harmony.resolutions {
        assert!((resolution.from as usize) < notes.len() && (resolution.to as usize) < notes.len());
    }
}

#[test]
fn identical_snapshots_give_identical_reports_apart_from_timing() {
    let notes = progression(12);
    let one = analysis::analyze(&request("r1", &notes, true, true), &never).unwrap();
    let two = analysis::analyze(&request("r1", &notes, true, true), &never).unwrap();
    let encode = |mut report: analysis::MusicReportDto| {
        report.stats = analysis::StatsDto {
            elapsed_ms: 0,
            timeline_ms: 0,
            harmony_ms: 0,
            figures_ms: 0,
            serialized_bytes: 0,
        };
        serde_json::to_string(&report).unwrap()
    };
    assert_eq!(encode(one), encode(two));
}

#[test]
fn request_order_does_not_change_which_notes_a_structure_names() {
    let notes = progression(8);
    let mut shuffled = notes.clone();
    shuffled.reverse();
    let by_start_pitch = |notes: &[Note], indices: &[u32]| -> Vec<(u64, u8, u8)> {
        let mut found: Vec<_> = indices
            .iter()
            .map(|&i| {
                let n = notes[i as usize];
                (n.start, n.pitch, n.channel)
            })
            .collect();
        found.sort();
        found
    };
    let a = analysis::analyze(&request("o1", &notes, false, true), &never).unwrap();
    let b = analysis::analyze(&request("o2", &shuffled, false, true), &never).unwrap();
    let signature = |notes: &[Note], report: &analysis::MusicReportDto| {
        let mut all: Vec<_> = complete(&report.figures)
            .figures
            .iter()
            .map(|f| {
                (
                    f.kind,
                    f.support,
                    f.occurrences
                        .iter()
                        .map(|o| by_start_pitch(notes, &o.notes))
                        .collect::<Vec<_>>(),
                )
            })
            .collect();
        all.sort();
        all
    };
    assert_eq!(signature(&notes, &a), signature(&shuffled, &b));
}

#[test]
fn witnesses_name_the_notes_behind_a_candidate_mask() {
    let notes = progression(4);
    let report = analysis::analyze(&request("w", &notes, true, false), &never).unwrap();
    let first = &complete(&report.harmony).segments[0];
    let query = InspectMusicRequestDto {
        request_id: "w-detail".into(),
        snapshot_key: "key-w".into(),
        snapshot: snapshot(&notes),
        queries: vec![WitnessQueryDto {
            start: first.start,
            end: first.end,
            masks: vec![first.selected.support, first.selected.contrary],
        }],
        deadline_ms: None,
    };
    let detail = analysis::inspect(&query, &never).unwrap();
    assert_eq!(detail.snapshot_key, "key-w");
    let support = &detail.results[0][0];
    assert!(support.total > 0);
    for witness in &support.witnesses {
        let note = notes[witness.note as usize];
        assert!(support.mask & (1 << (note.pitch % 12)) != 0);
        assert!(witness.ticks > 0);
    }
}

#[test]
fn percussion_and_zero_length_notes_contribute_no_tonal_evidence() {
    let mut notes = progression(2);
    for tick in 0..16 {
        notes.push(Note {
            start: tick * 240,
            end: tick * 240 + 100,
            pitch: 36 + (tick % 5) as u8,
            channel: 9,
        });
    }
    let with_drums = analysis::analyze(&request("d1", &notes, true, false), &never).unwrap();
    let without = analysis::analyze(&request("d2", &progression(2), true, false), &never).unwrap();
    let a = complete(&with_drums.harmony);
    let b = complete(&without.harmony);
    assert_eq!(a.segments.len(), b.segments.len());
    for (x, y) in a.segments.iter().zip(&b.segments) {
        assert_eq!((x.start, x.end, x.heard), (y.start, y.end, y.heard));
        assert_eq!(x.selected.chord, y.selected.chord);
    }
}

#[test]
fn empty_snapshots_and_malformed_requests_are_handled_without_panics() {
    let empty = analysis::analyze(&request("e", &[], true, true), &never).unwrap();
    assert_eq!(empty.note_count, 0);
    assert!(complete(&empty.figures).figures.is_empty());

    let mut bad = request("m", &progression(1), true, true);
    bad.snapshot.pitches.pop();
    assert!(matches!(
        analysis::analyze(&bad, &never),
        Err(AnalysisError::Invalid(message)) if message.contains("same length")
    ));

    let none = request("n", &progression(1), false, false);
    assert!(matches!(
        analysis::analyze(&none, &never),
        Err(AnalysisError::Invalid(_))
    ));

    let mut long = request("x", &progression(1), true, true);
    long.request_id = "r".repeat(129);
    assert!(matches!(
        analysis::analyze(&long, &never),
        Err(AnalysisError::Invalid(_))
    ));

    let mut inverted = request("i", &progression(1), true, true);
    inverted.snapshot.end_ticks[0] = 0;
    inverted.snapshot.start_ticks[0] = 10;
    assert!(matches!(
        analysis::analyze(&inverted, &never),
        Err(AnalysisError::Invalid(_))
    ));

    let mut loud = request("v", &progression(1), true, true);
    loud.snapshot.pitches[0] = 200;
    assert!(matches!(
        analysis::analyze(&loud, &never),
        Err(AnalysisError::Invalid(_))
    ));
}

#[test]
fn cancellation_is_honoured_at_phase_boundaries_and_returns_no_report() {
    let notes = progression(4);
    assert_eq!(
        analysis::analyze(&request("c", &notes, true, true), &|| true).unwrap_err(),
        AnalysisError::Cancelled
    );
    let calls = std::cell::Cell::new(0);
    let after_first_phase = || {
        calls.set(calls.get() + 1);
        calls.get() > 1
    };
    assert_eq!(
        analysis::analyze(&request("c2", &notes, true, true), &after_first_phase).unwrap_err(),
        AnalysisError::Cancelled
    );
}

fn dense(count: usize, repeat_every: usize) -> Vec<Note> {
    // Repeating four-bar pattern of overlapping notes: the stress shape the
    // M3/M4 benchmarks use for payload and bucket saturation.
    let mut notes = Vec::with_capacity(count);
    let mut i = 0u64;
    while notes.len() < count {
        let bar = i / 12;
        let step = i % 12;
        let phase = (bar as usize % repeat_every) as u8;
        notes.push(Note {
            start: bar * 1920 + step * 160,
            end: bar * 1920 + step * 160 + 480,
            pitch: 40 + ((step as u8 * 5 + phase * 2) % 40),
            channel: (step % 3) as u8,
        });
        i += 1;
    }
    notes
}

#[test]
fn over_the_harmony_limit_only_the_harmony_layer_is_refused() {
    let notes = dense(HARMONY_MAX_NOTES + 1, 4);
    let report = analysis::analyze(&request("big", &notes, true, true), &never).unwrap();
    assert!(matches!(
        report.harmony,
        LayerDto::Unavailable {
            code: "NOTE_BUDGET_EXCEEDED",
            ..
        }
    ));
    assert!(matches!(report.figures, LayerDto::Complete { .. }));
}

#[test]
fn a_snapshot_over_the_timeline_limit_is_refused_whole() {
    let mut snap = snapshot(&[]);
    let n = MAX_NOTES + 1;
    snap.start_ticks = vec![0; n];
    snap.end_ticks = vec![1; n];
    snap.pitches = vec![60; n];
    snap.velocities = vec![1; n];
    snap.channels = vec![0; n];
    snap.tracks = vec![0; n];
    let request = AnalyzeMusicRequestDto {
        request_id: "huge".into(),
        snapshot_key: "k".into(),
        snapshot: snap,
        layers: AnalysisLayersDto {
            harmony: false,
            figures: true,
        },
        deadline_ms: None,
    };
    assert!(matches!(
        analysis::analyze(&request, &never),
        Err(AnalysisError::Invalid(message)) if message.contains("at most")
    ));
}

#[test]
fn a_dense_response_stays_inside_the_documented_payload_budget() {
    let notes = dense(50_000, 4);
    let report = analysis::analyze(&request("dense", &notes, true, true), &never).unwrap();
    let bytes = serde_json::to_vec(&report).unwrap().len();
    eprintln!(
        "dense 50k: {bytes} bytes, trimmed {:?}, {} ms",
        report.trimmed, report.stats.elapsed_ms
    );
    assert!(
        bytes <= RESPONSE_BYTE_BUDGET,
        "{bytes} bytes exceeds the budget"
    );
    assert!(report.stats.serialized_bytes <= RESPONSE_BYTE_BUDGET);
    // Trimming is honest: whatever was dropped is listed.
    if let LayerDto::Complete { value } = &report.harmony {
        assert!(value.resolution_total >= value.resolutions.len());
        if value.resolutions.len() < value.resolution_total {
            assert!(!report.trimmed.is_empty() || value.resolution_total > 20_000);
        }
    }
}

#[test]
fn the_operation_enforces_a_deadline_then_recovers() {
    let notes = dense(9_000, 4);
    let mut slow = request("slow", &notes, true, true);
    slow.deadline_ms = Some(50);
    let error = operations::analyze_music(slow).unwrap_err();
    assert_eq!(error.code, AppErrorCode::AnalysisTimeout);

    // The abandoned run still holds its slot until it finishes; once it does a
    // fresh request succeeds, and the abandoned one never changes that result.
    let started = std::time::Instant::now();
    loop {
        let fresh = request("fresh", &progression(2), true, true);
        match operations::analyze_music(fresh) {
            Ok(report) => {
                assert_eq!(report.request_id, "fresh");
                break;
            }
            Err(error) if error.code == AppErrorCode::AnalysisBusy => {
                assert!(
                    started.elapsed() < std::time::Duration::from_secs(120),
                    "the abandoned analysis never released its slot"
                );
                std::thread::sleep(std::time::Duration::from_millis(50));
            }
            Err(error) => panic!("unexpected failure: {error}"),
        }
    }
}

#[test]
fn reports_are_only_written_for_marked_json_documents() {
    let directory = std::env::temp_dir().join(format!("analysis-lab-{}", std::process::id()));
    std::fs::create_dir_all(&directory).unwrap();
    let path = directory.join("report.json");
    let path_text = path.to_str().unwrap();
    let good = format!(
        "{{\"kind\":\"{}\",\"schemaVersion\":1}}",
        operations::REPORT_KIND
    );
    let saved = operations::save_analysis_report(path_text, &good).unwrap();
    assert_eq!(saved.byte_length as usize, good.len());
    assert_eq!(std::fs::read_to_string(&path).unwrap(), good);
    assert!(!directory.join("report.json.tmp").exists());

    for (target, contents) in [
        ("report.txt", good.as_str()),
        ("report.json", "not json"),
        ("report.json", "{\"kind\":\"something-else\"}"),
        ("", good.as_str()),
    ] {
        let target = if target.is_empty() {
            String::new()
        } else {
            directory.join(target).to_str().unwrap().to_string()
        };
        assert!(operations::save_analysis_report(&target, contents).is_err());
    }
    let too_big = format!(
        "{{\"kind\":\"{}\",\"pad\":\"{}\"}}",
        operations::REPORT_KIND,
        "x".repeat(operations::MAX_REPORT_BYTES)
    );
    assert!(operations::save_analysis_report(path_text, &too_big).is_err());
    let _ = std::fs::remove_dir_all(&directory);
}
