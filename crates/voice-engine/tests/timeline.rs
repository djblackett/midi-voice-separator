use chiptune_voice_engine::midi::{
    model::{AssignmentReason, TimeSignatureDto as Meter},
    parser::parse_midi_project,
    timeline::{successors::*, Event, Timeline, MAX_EVENTS},
};
use std::path::Path;

fn event(id: usize, start: u64, end: u64, pitch: u8) -> Event {
    Event {
        id: id.to_string(),
        start,
        end,
        pitch,
        channel: 0,
        track: -1,
        velocity: 88,
    }
}
fn timeline(events: Vec<Event>) -> Timeline {
    Timeline::new("piece", 480, events, vec![]).unwrap()
}

#[test]
fn projection_ignores_assignments_and_repaired_input_order() {
    let mut p = parse_midi_project(
        Path::new("example.mid"),
        include_bytes!("../../../fixtures/two-note-smoke.mid"),
    )
    .unwrap();
    p.notes[0].start_tick = 960;
    p.notes[0].end_tick = 960 + p.notes[0].duration_ticks;
    p.duration_ticks = p.notes[0].end_tick;
    let before = p.clone();
    let a = Timeline::project("piece", &p).unwrap();
    assert_eq!(p, before);
    assert_eq!(a.index(&p.notes[0].id), Some(1));
    p.notes.reverse();
    for v in &mut p.voices {
        v.label = "changed".into();
        v.id = "other".into();
    }
    for n in &mut p.notes {
        n.voice_id = "other".into();
        n.assignment_reason = AssignmentReason::UserLocked;
        n.assignment_confidence = 0.123;
    }
    let b = Timeline::project("piece", &p).unwrap();
    assert_eq!(a, b);
    assert_eq!(a.successors(8), b.successors(8));
    p.notes[0].duration_ticks += 1;
    assert!(Timeline::project("piece", &p).is_err());
}

#[test]
fn sweep_matches_naive_intersections_and_handles_release_before_attack() {
    let mut drum = event(4, 0, 50, 35);
    drum.channel = 9;
    let t = timeline(vec![
        event(0, 0, 10, 60),
        event(1, 5, 20, 72),
        event(2, 10, 30, 48),
        event(3, 10, 10, 47),
        drum,
    ]);
    assert_eq!(t.state_at(10).lowest, Some(48));
    assert_eq!(t.state_at(10).sounding[0], 2);
    assert_eq!(t.state_at(10).attacks.len(), 2);
    assert_eq!(t.state_at(10).releases, vec![t.index("0").unwrap()]);
    assert_eq!(t.occupancy(7..28)[0], 21);
    assert_eq!(t.occupancy(0..100).iter().sum::<u64>(), 30);
    assert_eq!(
        t.neighbours(5),
        (Some(&t.onsets()[0]), Some(&t.onsets()[2]))
    );
    assert_eq!(t.same_phase(480), &[1]);
    assert_eq!(t.decision(0, 2, 8), Some(Decision::Percussion));
    for tick in 0..60 {
        let expected: Vec<_> = t
            .events()
            .iter()
            .enumerate()
            .filter_map(|(i, e)| (e.start <= tick && tick < e.end).then_some(i))
            .collect();
        assert_eq!(t.active(tick), expected);
    }
    assert!(timeline(vec![]).active(0).is_empty());
}

#[test]
fn exact_meter_change_and_scaled_graph_even_with_ties() {
    let make = |scale: u64| {
        let mut events: Vec<_> = (0..120)
            .map(|i| {
                let tick = (i / 3) as u64 * 137;
                event(i, tick * scale, (tick + 97) * scale, 48 + (i % 9) as u8)
            })
            .collect();
        if scale != 1 {
            events.reverse();
        }
        Timeline::new(
            "piece",
            479 * scale as u16,
            events,
            vec![Meter {
                tick: 301 * scale,
                numerator: 6,
                denominator: 8,
            }],
        )
        .unwrap()
    };
    let a = make(1);
    let b = make(3);
    assert!(a.position(300).inferred_default);
    assert_eq!(a.state_at(301).tick, 301);
    assert_eq!(a.position(302).phase, (2, 479));
    assert_eq!(a.position(301 + 479 * 3).bar_in_segment, 1);
    assert_eq!(a.quarters(137), b.quarters(411));
    for (i, e) in a.events().iter().enumerate() {
        assert_eq!(b.index(&e.id), Some(i));
        assert_eq!(a.position(e.start), b.position(3 * e.start));
        let mut edges = b.candidates(i).unwrap();
        for edge in &mut edges {
            edge.gap /= 3;
            edge.onset_delta /= 3;
        }
        assert_eq!(a.candidates(i).unwrap(), edges);
    }
    assert_eq!(
        a.occupancy(100..4500).map(|v| v * 3),
        b.occupancy(300..13500)
    );
}

#[test]
fn disjoint_streams_and_crossing_options_coexist() {
    let t = timeline(vec![
        event(0, 0, 10, 48),
        event(1, 10, 20, 72),
        event(2, 20, 30, 48),
        event(3, 30, 40, 72),
    ]);
    let graph = t.successors(2).unwrap();
    for i in 0..2 {
        assert!(graph.rows[i].endpoints_allowed);
        assert_eq!(
            graph.rows[i].edges.iter().map(|e| e.to).collect::<Vec<_>>(),
            [i + 1, i + 2]
        );
    }
    let t = timeline(vec![
        event(0, 0, 10, 62),
        event(1, 0, 10, 67),
        event(2, 10, 20, 64),
        event(3, 10, 20, 65),
    ]);
    for i in 0..2 {
        for j in 2..4 {
            assert!(matches!(
                t.decision(i, j, 2),
                Some(Decision::Retained { .. })
            ));
        }
    }
}

#[test]
fn explain_budget_losses_without_scanning_dense_products() {
    let mut events = vec![event(0, 0, 10, 48), event(1, 1, 1, 48)];
    events.extend((2..1002).map(|i| event(i, 10, 11, 60)));
    events.extend((1002..1012).map(|i| event(i, i as u64, i as u64 + 1, 90)));
    let t = timeline(events);
    let graph = t.successors(1).unwrap();
    let row = &graph.rows[0];
    assert_eq!(row.omitted_in_groups, 992);
    assert_eq!(row.later_groups, 7);
    assert!(row.probes <= MAX_PROBES);
    assert_eq!(row.pruned + 1, t.candidates(0).unwrap().len());
    assert_eq!(t.decision(0, 1, 1), Some(Decision::Overlap));
    assert_eq!(t.decision(2, 3, 1), Some(Decision::NotLater));
    assert_eq!(
        t.decision(0, t.index("999").unwrap(), 1),
        Some(Decision::GroupLimit)
    );
    assert_eq!(
        t.decision(0, t.index("1011").unwrap(), 1),
        Some(Decision::BeyondWindow)
    );
    assert!(matches!(
        t.decision(0, 3, 1),
        Some(Decision::Pruned { rank: 2, .. })
    ));
    assert!(t.successors(MAX_DEGREE + 1).is_err());
}

#[test]
fn every_budget_is_a_prefix_on_shuffled_dense_unisons() {
    let mut events: Vec<_> = (0..173)
        .map(|i| {
            let tick = (i / 13) as u64 * 240;
            let mut e = event(
                i,
                tick,
                tick + if i % 5 == 0 { 500 } else { 120 },
                (i % 4) as u8 + 60,
            );
            if i % 11 == 0 {
                e.channel = 9;
            }
            e
        })
        .collect();
    let a = timeline(events.clone());
    events.rotate_left(39);
    events.reverse();
    let b = timeline(events);
    assert_eq!(a, b);
    let full: Vec<_> = (0..a.events().len())
        .map(|i| a.candidates(i).unwrap())
        .collect();
    for k in 0..=MAX_DEGREE {
        let graph = b.successors(k).unwrap();
        for (i, row) in graph.rows.iter().enumerate() {
            let source = &b.events()[i];
            assert_eq!(row.edges, full[i][..k.min(full[i].len())]);
            assert_eq!(row.pruned + row.edges.len(), full[i].len());
            assert!(row.probes <= MAX_PROBES);
            for edge in &row.edges {
                let target = &b.events()[edge.to];
                assert!(source.start < target.start && source.end <= target.start);
                assert!(source.channel != 9 && target.channel != 9);
            }
        }
    }
}

#[test]
fn invalid_inputs_and_extreme_silence() {
    let n = event(1, 1, 2, 60);
    assert!(Timeline::new("piece", 0, vec![], vec![]).is_err());
    assert!(Timeline::new("piece", 1, vec![n.clone(); MAX_EVENTS + 1], vec![]).is_err());
    assert!(Timeline::new("piece", 1, vec![n.clone(), n], vec![]).is_err());
    for e in [
        event(0, 2, 1, 60),
        event(0, 1, 1 << 53, 60),
        event(0, 1, 2, 128),
    ] {
        assert!(Timeline::new("piece", 1, vec![e], vec![]).is_err());
    }
    for denominator in [0, 3] {
        assert!(Timeline::new(
            "piece",
            1,
            vec![],
            vec![Meter {
                tick: 0,
                numerator: 4,
                denominator
            }]
        )
        .is_err());
    }
    let last = (1 << 53) - 1;
    let t = timeline(vec![
        event(0, 0, 0, 60),
        event(1, 0, 0, 60),
        event(2, last, last, 120),
    ]);
    assert_eq!(t.changes().len(), 2);
    assert_eq!(t.candidates(0).unwrap()[0].gap, last);
    assert_eq!(t.occupancy(0..u64::MAX), [0; 12]);
}
