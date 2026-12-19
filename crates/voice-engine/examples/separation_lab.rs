//! Offline measurement adapter. No answer keys or corpus identifiers cross stdin.
use chiptune_voice_engine::{
    midi::{exporter::export_midi_bytes, model::*, parser::parse_midi_project},
    operations::midi::{import_midi, reassign_voices},
};
use midly::{Format, Header, MetaMessage, MidiMessage, Smf, Timing, TrackEvent, TrackEventKind};
use serde_json::json;
use std::{
    collections::HashMap,
    io::{self, BufRead},
    path::Path,
    time::Instant,
};

#[path = "separation_lab/figures.rs"]
mod figures;
#[path = "separation_lab/graph.rs"]
mod graph;
#[path = "separation_lab/harmony.rs"]
mod harmony;

type Event = (u32, u32, u8, u8, u8);

fn blind(events: Vec<Event>) -> MidiProjectDto {
    let mut changes = vec![];
    for (start, end, pitch, channel, velocity) in events {
        assert!(
            start < end
                && end < 1 << 28
                && pitch < 128
                && channel < 16
                && (1..128).contains(&velocity)
        );
        changes.push((start, true, pitch, channel, velocity));
        changes.push((end, false, pitch, channel, 0));
    }
    changes.sort_unstable();
    let mut track = vec![];
    let mut previous = 0;
    for (tick, on, pitch, channel, velocity) in changes {
        let key = pitch.into();
        let vel = velocity.into();
        let message = if on {
            MidiMessage::NoteOn { key, vel }
        } else {
            MidiMessage::NoteOff { key, vel }
        };
        track.push(TrackEvent {
            delta: (tick - previous).into(),
            kind: TrackEventKind::Midi {
                channel: channel.into(),
                message,
            },
        });
        previous = tick;
    }
    track.push(TrackEvent {
        delta: 0.into(),
        kind: TrackEventKind::Meta(MetaMessage::EndOfTrack),
    });
    let smf = Smf {
        header: Header::new(Format::SingleTrack, Timing::Metrical(480.into())),
        tracks: vec![track],
    };
    let mut bytes = vec![];
    smf.write_std(&mut bytes).unwrap();
    let project = parse_midi_project(Path::new("blind.mid"), &bytes).unwrap();
    assert!(project.warnings.is_empty() && project.ppq == 480 && project.track_count == 1);
    project
}

fn measure(
    mut project: MidiProjectDto,
    locks: HashMap<String, String>,
    cap: Option<usize>,
    freeze: bool,
) {
    use AssignmentMode::*;
    use SeparationStrategy::*;
    let events: Vec<_> = project
        .notes
        .iter_mut()
        .map(|n| {
            if !freeze {
                n.voice_id.clear();
                n.assignment_reason = AssignmentReason::Imported;
                n.assignment_confidence = 0.;
            }
            (n.start_tick, n.end_tick, n.pitch, n.channel, n.velocity)
        })
        .collect();
    if !freeze {
        project.voices.clear();
    }
    let mut outputs = vec![];
    for mode in [Greedy, Global, Contig] {
        for strategy in [Balanced, ChannelPriority, RegisterPriority, StrictChannel] {
            // V2 only scored these four. Skip unrelated work on long sweeps.
            if std::env::args().nth(1).as_deref() == Some("robust")
                && !(strategy == Balanced || (mode == Contig && strategy == StrictChannel))
            {
                continue;
            }
            let input = project.clone();
            let start = Instant::now();
            let result = reassign_voices(input, locks.clone(), cap, strategy, mode).unwrap();
            let micros = start.elapsed().as_micros();
            assert_eq!(result.project.notes.len(), project.notes.len());
            for (before, after) in project.notes.iter().zip(&result.project.notes) {
                assert_eq!(before.id, after.id);
                assert!(!after.voice_id.is_empty());
                if let Some(pin) = locks.get(&after.id) {
                    assert_eq!(pin, &after.voice_id);
                }
            }
            let data = if freeze {
                json!(result)
            } else {
                json!(result
                    .project
                    .notes
                    .iter()
                    .map(|n| &n.voice_id)
                    .collect::<Vec<_>>())
            };
            outputs.push(json!([format!("{mode:?}/{strategy:?}"), data, micros]));
        }
    }
    println!(
        "{}",
        json!([events, project.strategy_suggestion.strategy, outputs])
    );
}

fn freeze() {
    let mut smoke = None;
    for name in [
        "boss-battle-6-combined",
        "boss-battle-6-separate-tracks",
        "two-note-smoke",
    ] {
        let imported = import_midi(format!("fixtures/{name}.mid")).unwrap();
        println!("{}", json!([name, imported]));
        measure(imported.project.clone(), HashMap::new(), None, true);
        smoke = Some(imported.project);
    }
    let base = smoke.unwrap();
    let path = std::env::temp_dir().join(format!("separation-{}.mid", std::process::id()));
    let mut file = std::fs::File::create_new(&path).unwrap();
    io::Write::write_all(&mut file, &export_midi_bytes(&base).unwrap()).unwrap();
    drop(file);
    let mut restored = import_midi(path.to_str().unwrap().into()).unwrap();
    std::fs::remove_file(path).unwrap();
    restored.project.file_name = "restored.mid".into();
    assert_eq!(
        restored.provenance,
        AssignmentProvenanceDto::AppExportedVoiceTracks
    );
    for case in ["restored", "lock", "cap", "drum", "creation", "repair"] {
        let mut p = base.clone();
        let mut locks = HashMap::new();
        let mut cap = None;
        match case {
            "restored" => p = restored.project.clone(),
            "lock" => {
                locks.insert(p.notes[1].id.clone(), "voice-1".into());
            }
            "cap" => {
                cap = Some(1);
                p.notes[1].start_tick = 240;
                p.notes[1].duration_ticks = 720;
            }
            "drum" => p.notes[0].channel = 9,
            "creation" => {
                let mut n = p.notes[0].clone();
                n.source_track_index = -1;
                n.pitch = 48;
                n.id = "created".into();
                locks.insert(n.id.clone(), "drawn".into());
                p.notes.push(n);
            }
            "repair" => {
                p.notes[0].start_tick = 960;
                p.notes[0].end_tick = 1440;
                p.duration_ticks = 1440;
            }
            _ => unreachable!(),
        }
        println!(
            "{}",
            json!([
                case,
                &p,
                &locks,
                cap,
                if case == "restored" {
                    Some(&restored)
                } else {
                    None
                }
            ])
        );
        measure(p, locks, cap, true);
    }
}

// One frozen, assignment-free analysis per score. Avoid the microcase modes'
// exhaustive candidate traces and multiple ablations on full-length works.
fn evidence() {
    use chiptune_voice_engine::midi::{figures, harmony, timeline::Timeline};
    for line in io::stdin().lock().lines() {
        let input: Vec<Event> = serde_json::from_str(&line.unwrap()).unwrap();
        assert!(input.len() <= 4096);
        let timeline = Timeline::project("blind", &blind(input)).unwrap();
        let events: Vec<_> = timeline
            .events()
            .iter()
            .map(|e| (e.start, e.end, e.pitch, e.channel, e.velocity))
            .collect();
        let figures = figures::recognize(&timeline);
        let resolutions = harmony::analyze(&timeline).map(|h| h.resolutions);
        println!(
            "{}",
            json!({"events":events, "figures":figures.figures, "resolutions":resolutions})
        );
    }
}

fn main() {
    match std::env::args().nth(1).as_deref() {
        Some("evidence") => return evidence(),
        Some("harmony") => return harmony::blind_trials(false),
        Some("harmony-oracle") => return harmony::blind_trials(true),
        Some("harmony-profile") => return harmony::profile(),
        Some("figures") => return figures::blind_trials(),
        Some("figure-profile") => return figures::profile(),
        Some("graph") => return graph::blind_trials(),
        Some("profile") => return graph::profile(),
        Some("freeze") => return freeze(),
        _ => {}
    }
    for line in io::stdin().lock().lines() {
        measure(
            blind(serde_json::from_str(&line.unwrap()).unwrap()),
            HashMap::new(),
            None,
            false,
        );
    }
}
