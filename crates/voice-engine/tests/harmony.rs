use chiptune_voice_engine::midi::{
    harmony::*,
    model::{AssignmentReason, TimeSignatureDto},
    parser::parse_midi_project,
    timeline::{Event, Timeline},
};
use std::path::Path;

fn notes(a: u64, b: u64, pitches: &[u8]) -> Vec<Event> {
    pitches
        .iter()
        .map(|&pitch| Event {
            id: format!("{a}-{pitch}"),
            start: a,
            end: b,
            pitch,
            velocity: 88,
            channel: 0,
            track: 0,
        })
        .collect()
}
fn take(events: Vec<Event>) -> Timeline {
    Timeline::new("take", 480, events, vec![]).unwrap()
}

#[test]
fn silence_drums_zero_intervals_and_unexplained_mass() {
    let mut drums = notes(0, 480, &[48, 52, 55]);
    for e in &mut drums {
        e.channel = 9;
    }
    let mut input = notes(480, 480, &[60, 64, 67]);
    input.extend(drums);
    input.extend(notes(960, 1440, &[48]));
    for t in [take(vec![]), take(input)] {
        let r = analyze(&t).unwrap();
        assert!(r.global[0].key.is_none() && r.centres.iter().all(|c| c.selected.key.is_none()));
        assert!(r.resolutions.is_empty());
        for s in &r.paths[0].segments {
            assert!(s.selected.chord.is_none());
            assert_eq!(s.observed.sounding, t.occupancy(s.start..s.end));
            assert_eq!(
                s.observed.sounding.iter().sum::<u64>(),
                if s.start == 960 { 480 } else { 0 }
            );
        }
    }
}

#[test]
fn missing_notes_and_broken_chords_never_enter_the_sounding_set() {
    let t = take(notes(0, 480, &[48, 60, 64]));
    let r = analyze(&t).unwrap();
    let s = &r.paths[0].segments[0];
    assert_eq!(
        s.selected.chord,
        Some(Chord {
            root: 0,
            quality: Quality::Major
        })
    );
    assert_eq!(s.selected.missing, 1 << 7);
    assert_eq!(s.observed.sounding[7], 0);
    assert_eq!(s.observed.sounding[0], 480);
    assert_eq!(s.observed.accents[0], 3);
    assert_eq!(s.witnesses(&t, 1), vec![(0, 480), (1, 480)]);
    assert!(s.witnesses(&t, s.selected.missing).is_empty());
    let broken = take(
        [60, 64, 67, 60, 64, 67]
            .into_iter()
            .zip(0..)
            .flat_map(|(p, i)| notes(i * 120, (i + 1) * 120, &[p]))
            .collect(),
    );
    assert!(broken
        .changes()
        .iter()
        .all(|c| c.sounding.iter().sum::<u32>() <= 1));
    let b = analyze(&broken).unwrap();
    assert_eq!(b.paths[0].segments.len(), 1);
    assert_eq!(b.paths[0].segments[0].selected.chord, s.selected.chord);
}

#[test]
fn uncertain_sixth_and_seventh_retain_complete_readings() {
    let r = analyze(&take(notes(0, 960, &[45, 60, 64, 67]))).unwrap();
    let s = &r.paths[0].segments[0];
    assert!(s.ambiguous && s.function.is_none());
    assert_eq!(s.selected.chord.unwrap().quality, Quality::Minor7);
    let alt = &r.paths[1].segments[0].selected;
    assert_eq!(alt.chord.unwrap().quality, Quality::Sixth);
    assert_eq!(alt.bass, Bass::Inversion(3));
    assert!(s.alternatives.contains(alt));
    assert!(s.alternatives.iter().any(|c| c.chord.is_none()));
}

#[test]
fn offbeat_change_scales_exactly_and_suspension_requires_preparation() {
    let make = |scale: u64, hold: bool| {
        let mut input = notes(0, 370, &[48, 55, 64]);
        input.extend(notes(370, 900, &[43, 59, 62]));
        input.extend(notes(if hold { 200 } else { 370 }, 610, &[72]));
        input.extend(notes(610, 900, &[71]));
        if scale > 1 {
            input.reverse();
        }
        for e in &mut input {
            e.start *= scale;
            e.end *= scale;
        }
        let t = Timeline::new(
            "source",
            480 * scale as u16,
            input,
            vec![TimeSignatureDto {
                tick: 80 * scale,
                numerator: 6,
                denominator: 8,
            }],
        )
        .unwrap();
        analyze(&t).unwrap()
    };
    let a = make(1, true);
    let b = make(3, true);
    assert_eq!(a.resolutions, b.resolutions);
    assert!(a
        .resolutions
        .iter()
        .any(|r| r.accepted && r.kind == Motion::Suspension));
    assert!(!make(1, false)
        .resolutions
        .iter()
        .any(|r| r.kind == Motion::Suspension));
    assert_eq!(a.work, b.work);
    assert!(a.paths[0].segments.iter().any(|s| s.start == 370));
    assert_eq!(a.paths.len(), b.paths.len());
    for (left, right) in a.paths.iter().zip(&b.paths) {
        assert_eq!(left.score, right.score);
        assert_eq!(left.segments.len(), right.segments.len());
        assert_eq!(
            left.score,
            left.segments.iter().map(|s| s.delta).sum::<i64>()
        );
        for (x, y) in left.segments.iter().zip(&right.segments) {
            assert_eq!((3 * x.start, 3 * x.end), (y.start, y.end));
            assert_eq!(x.selected, y.selected);
            assert_eq!(x.observed.sounding.map(|n| n * 3), y.observed.sounding);
            assert_eq!(x.observed.accents, y.observed.accents);
        }
    }
}

#[test]
fn sparse_range_and_supplied_grid_validation() {
    let end = (1 << 53) - 1;
    let mut events = notes(0, 480, &[48, 55, 64]);
    events.extend(notes(end - 480, end, &[43, 59, 62]));
    let t = take(events);
    let r = analyze(&t).unwrap();
    assert_eq!(r.work.intervals, 3);
    assert!(r.paths[0].segments[1].selected.chord.is_none());
    let run = |segmentation: Segmentation<'_>| {
        analyze_with(
            &t,
            Options {
                segmentation,
                ..Options::default()
            },
        )
    };
    assert!(run(Segmentation::Quarters).is_err());
    for v in [
        &[][..],
        &[0, 1],
        &[1, end],
        &[0, 1, 1, end],
        &[0, end, 3, end],
    ] {
        assert!(run(Segmentation::Supplied(v)).is_err());
    }
    assert_eq!(
        run(Segmentation::Supplied(&[0, end])).unwrap().work.spans,
        1
    );
    let many = take((0..16385).flat_map(|i| notes(i, i + 1, &[60])).collect());
    assert_eq!(
        analyze(&many).unwrap_err(),
        "harmonic analysis budget exceeded"
    );
}

#[test]
fn projection_ignores_assignment_and_canonicalizes_repaired_order() {
    let mut p = parse_midi_project(
        Path::new("example.mid"),
        include_bytes!("../../../fixtures/boss-battle-6-combined.mid"),
    )
    .unwrap();
    p.notes.truncate(80);
    let first = analyze(&Timeline::project("doc", &p).unwrap()).unwrap();
    p.voices.clear();
    p.notes.reverse();
    for n in &mut p.notes {
        n.voice_id = "other".into();
        n.assignment_confidence = 0.02;
        n.assignment_reason = AssignmentReason::UserLocked;
    }
    let t = Timeline::project("doc", &p).unwrap();
    assert_eq!(first, analyze(&t).unwrap());
    assert!(first.work.spans <= 8 * first.work.intervals && first.work.peak_states <= 9);
    let g = t.successors(7).unwrap();
    for s in &first.paths[0].segments {
        let actual = s.witnesses(&t, s.selected.support | s.selected.contrary);
        let expected: Vec<_> = t
            .events()
            .iter()
            .enumerate()
            .filter(|(_, e)| {
                e.channel != 9 && e.start < e.end && e.start < s.end && e.end > s.start
            })
            .map(|(i, e)| (i, e.end.min(s.end) - e.start.max(s.start)))
            .collect();
        assert_eq!(actual, expected);
    }
    for r in first.resolutions {
        assert!(g.rows[r.from].edges.iter().any(|e| e.to == r.to));
        if let Some(i) = r.before {
            assert!(g.rows[i].edges.iter().any(|e| e.to == r.from));
        }
    }
}
