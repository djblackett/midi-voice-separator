use chiptune_voice_engine::midi::{
    figures::{recognize, Evidence, Kind, Rejection, DEGREE},
    model::{AssignmentReason, TimeSignatureDto},
    parser::parse_midi_project,
    timeline::{Event, Timeline},
};
use std::path::Path;

fn notes(pitches: &[u8], step: u64) -> Vec<Event> {
    pitches
        .iter()
        .enumerate()
        .map(|(i, &pitch)| Event {
            id: format!("event-{i}"),
            pitch,
            start: i as u64 * step,
            end: i as u64 * step + step / 2,
            channel: 0,
            track: 0,
            velocity: 88,
        })
        .collect()
}

fn timeline(events: Vec<Event>) -> Timeline {
    Timeline::new("take", 480, events, vec![]).unwrap()
}

#[test]
fn empty_zero_length_percussion_and_giant_gaps() {
    let mut events = notes(&[60, 64, 67, 60, 64, 67], 120);
    for i in 0..4 {
        let mut input = events.clone();
        match i {
            0 => input.clear(),
            1 => input.iter_mut().for_each(|e| e.end = e.start),
            2 => input.iter_mut().for_each(|e| e.channel = 9),
            _ => input.iter_mut().enumerate().for_each(|(j, e)| {
                e.start = j as u64 * (1 << 50);
                e.end = e.start + 20;
            }),
        }
        assert!(recognize(&timeline(input)).figures.is_empty());
    }
    events.iter_mut().for_each(|e| e.end = e.start + 121);
    assert!(recognize(&timeline(events)).figures.is_empty());
}

#[test]
fn meter_is_evidence_and_distant_copies_need_no_successor_between_them() {
    let make = |scale: u64| {
        let mut events = notes(&[61, 63, 68, 65, 66, 56, 58, 63, 60, 61], 120);
        for e in &mut events {
            let delay = if e.start >= 600 { 12_787 } else { 0 };
            e.start = (e.start + delay) * scale;
            e.end = (e.end + delay) * scale;
        }
        if scale > 1 {
            events.reverse();
        }
        Timeline::new(
            "take",
            (480 * scale) as u16,
            events,
            vec![TimeSignatureDto {
                tick: 12500 * scale,
                numerator: 6,
                denominator: 8,
            }],
        )
        .unwrap()
    };
    let a = recognize(&make(1));
    let b = recognize(&make(3));
    assert_eq!(a.diagnostics, b.diagnostics);
    assert_eq!(a.figures.len(), 1);
    for result in [&a, &b] {
        let f = &result.figures[0];
        assert_eq!(f.kind, Kind::Melody);
        assert_eq!(f.occurrences[1].transposition, Some(-5));
        assert_eq!(
            f.occurrences[1].pairs,
            vec![(0, 5), (1, 6), (2, 7), (3, 8), (4, 9)]
        );
        assert!(matches!(
            f.evidence,
            Evidence::Recurrence {
                same_phase: false,
                ..
            }
        ));
    }
    assert_eq!(a.figures[0].support, b.figures[0].support);
    assert_eq!(
        a.figures[0].occurrences[1].meter,
        b.figures[0].occurrences[1].meter
    );
    assert_eq!(
        a.figures[0].occurrences[1].offset * 3,
        b.figures[0].occurrences[1].offset
    );
}

#[test]
fn cycle_is_distinct_from_stream_identity_and_tremolo() {
    let mut events = notes(&[60, 64, 67, 60, 64, 67, 60, 64, 67], 100);
    for (i, e) in events.iter_mut().enumerate() {
        e.channel = (i % 3) as u8;
    }
    let result = recognize(&timeline(events));
    let f = &result.figures[0];
    assert_eq!(f.kind, Kind::Arpeggio);
    let Evidence::Cycle {
        period,
        pairs,
        continuity_support,
        ..
    } = &f.evidence
    else {
        panic!()
    };
    assert_eq!((*period, *continuity_support), (3, 0));
    assert_eq!(pairs, &vec![(0, 3), (1, 4), (2, 5), (3, 6), (4, 7), (5, 8)]);
    assert!(f.overlap.as_ref().is_some_and(|o| o.support <= f.support));
    let trill = recognize(&timeline(notes(&[60, 62, 60, 62, 60, 62, 60, 62], 90)));
    assert!(trill.figures.is_empty());
    assert!(trill.diagnostics.rejected.contains_key(&Rejection::Tremolo));
}

#[test]
fn saturated_buckets_have_bounded_work() {
    let count = 500;
    let t = timeline(notes(&vec![55; count], 120));
    let analysis = recognize(&t);
    assert!(analysis.figures.is_empty());
    let d = analysis.diagnostics;
    assert!(d.bucket_evictions > 0);
    assert!(d.comparisons <= d.bucket_hits && d.bucket_hits <= 32 * count);
    assert!(d.extensions <= 11 * 5 * DEGREE * count);
    assert!(d.rejected.contains_key(&Rejection::CommonPulse));
}

#[test]
fn real_projection_ignores_editor_state_and_uses_only_legitimate_edges() {
    let mut p = parse_midi_project(
        Path::new("example.mid"),
        include_bytes!("../../../fixtures/boss-battle-6-combined.mid"),
    )
    .unwrap();
    let t = Timeline::project("work", &p).unwrap();
    let result = recognize(&t);
    assert!(!result.figures.is_empty());
    p.voices.clear();
    p.notes.reverse();
    for n in &mut p.notes {
        n.voice_id = "other".into();
        n.assignment_confidence = 0.01;
        n.assignment_reason = AssignmentReason::UserLocked;
    }
    assert_eq!(result, recognize(&Timeline::project("work", &p).unwrap()));
    let graph = t.successors(DEGREE).unwrap();
    let mut used = std::collections::BTreeSet::new();
    for f in result.figures {
        for o in &f.occurrences {
            for &note in &o.notes {
                assert!(used.insert(note));
            }
            for pair in o.notes.windows(2) {
                assert!(graph.rows[pair[0]].edges.iter().any(|e| e.to == pair[1]));
            }
            for &(a, b) in &o.pairs {
                assert!(f.occurrences[0].notes.contains(&a) && o.notes.contains(&b));
            }
        }
    }
}
