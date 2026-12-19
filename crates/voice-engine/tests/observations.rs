use chiptune_voice_engine::midi::{
    model::TempoChangeDto,
    timeline::{
        observations::{
            Class::*,
            Policy::{Absolute, Beat, Bounded, HalfDuration, Strict as StrictPolicy},
            Rhythm, View, EXTRA,
        },
        Event, Timeline,
    },
};

fn make(notes: &[(u64, u64, u8)]) -> Timeline {
    let events = notes
        .iter()
        .enumerate()
        .map(|(i, &(start, end, pitch))| Event {
            id: format!("note-{i}"),
            start,
            end,
            pitch,
            channel: 0,
            velocity: 77,
            track: 1,
        })
        .collect();
    Timeline::new("controls", 500, events, vec![]).unwrap()
}

#[test]
fn exact_legato_bleed_and_retriggers() {
    // At this PPQ and the implicit tempo, one tick is one millisecond.
    let timeline = make(&[
        (0, 250, 60),
        (250, 520, 62),
        (500, 755, 62),
        (750, 1000, 65),
    ]);
    let v = View::new(&timeline, &[]).unwrap();
    assert_eq!(v.compatibility(0, 1, Bounded).unwrap().class, Strict);
    let bleed = v.compatibility(1, 2, Bounded).unwrap();
    assert_eq!(bleed.class, Plausible);
    assert_eq!(bleed.gap, -20 * 500_000);
    assert!(bleed.penalty > v.compatibility(2, 3, Bounded).unwrap().penalty);
    assert!(v.consistent(&[0, 1, 2, 3], Bounded));
    assert!(!v.consistent(&[0, 1, 2, 3], StrictPolicy));
    assert!(v
        .successors(12, Bounded)
        .unwrap()
        .targets(1)
        .any(|i| i == 2));
    assert!(v.compatibility(0, 4, Bounded).is_none());
}

#[test]
fn grace_attacks_are_ordered_but_close_independent_attacks_remain_ambiguous() {
    let t = make(&[(0, 30, 70), (20, 50, 71), (20, 400, 72), (45, 400, 74)]);
    let v = View::new(&t, &[]).unwrap();
    assert_eq!(v.compatibility(0, 1, Bounded).unwrap().class, Ambiguous);
    assert_eq!(v.compatibility(0, 2, Bounded).unwrap().class, Ambiguous);
    assert_eq!(v.compatibility(1, 2, Bounded).unwrap().class, Incompatible);
    assert_eq!(v.compatibility(2, 3, Bounded).unwrap().class, Incompatible);
    assert_eq!(v.compatibility(1, 0, Bounded).unwrap().class, Incompatible);
    assert_eq!(v.compatibility(1, 3, Bounded).unwrap().class, Ambiguous);
    assert!(!v.consistent(&[1, 2], Bounded));
    // A short, genuine overlap also fits the timing hypothesis. Availability
    // cannot establish whether this is legato or an independent attack.
    assert!(v.consistent(&[0, 2], Bounded));
}

#[test]
fn held_chord_under_melody_does_not_get_seconds_of_slack() {
    let t = make(&[
        (0, 4000, 48),
        (0, 4000, 52),
        (0, 4000, 55),
        (0, 500, 72),
        (500, 1000, 74),
        (1000, 2000, 75),
        (2000, 3000, 77),
        (3000, 4400, 79),
    ]);
    let v = View::new(&t, &[]).unwrap();
    for i in 0..3 {
        for j in 0..8 {
            assert_eq!(v.compatibility(i, j, Bounded).unwrap().class, Incompatible);
        }
        assert_ne!(
            v.compatibility(i, 7, HalfDuration).unwrap().class,
            Incompatible
        );
    }
    assert!(v.consistent(&[3, 4, 5, 6, 7], Bounded));
}

#[test]
fn pairwise_choices_can_require_contradictory_middle_note_shifts() {
    let t = make(&[(0, 200, 60), (105, 305, 64), (210, 410, 65)]);
    let v = View::new(&t, &[]).unwrap();
    // Each minimum duration is 120 ms. The middle note must begin at
    // or after 120 and release by 230, giving only 110 ms.
    assert!(v.consistent(&[0, 1], Bounded));
    assert!(v.consistent(&[1, 2], Bounded));
    assert!(!v.consistent(&[0, 1, 2], Bounded));
    assert!(v.consistent(&[0, 1, 2], HalfDuration));
}

#[test]
fn expressive_mixed_rhythm_and_tempo_changes_leave_the_source_untouched() {
    let notes = make(&[
        (0, 167, 60),
        (169, 330, 62),
        (333, 500, 65),
        (500, 750, 67),
        (750, 1000, 69),
    ]);
    let tempo = |tick, rate| TempoChangeDto {
        tick,
        microseconds_per_quarter: rate,
    };
    let map = [tempo(625, 1_000_000), tempo(0, 500_000)];
    let original = (notes.events().to_vec(), map.clone());
    let v = View::new(&notes, &map).unwrap();
    let obs = v.observations();
    assert_eq!(obs[1].attack.alternatives[0], Rhythm::Free);
    assert_eq!(
        obs[1].attack.alternatives[2],
        Rhythm::Grid {
            per_quarter: 3,
            cell: 1,
            residual: 7
        }
    );
    assert_eq!(
        obs[1].release.alternatives[2],
        Rhythm::Grid {
            per_quarter: 3,
            cell: 2,
            residual: -10
        }
    );
    assert_eq!(
        obs[4].attack.alternatives[1],
        Rhythm::Grid {
            per_quarter: 2,
            cell: 3,
            residual: 0
        }
    );
    assert_eq!(obs[4].attack.physical, 875 * 500_000);
    assert_eq!(obs[4].attack.quarters, (3, 2));
    assert_eq!(v.window(3, Beat).unwrap().allowance, 250 * 500_000);
    assert_eq!(v.window(3, Absolute).unwrap().allowance, 150 * 500_000);
    assert_eq!(v.window(3, Bounded).unwrap().allowance, 150 * 500_000);
    v.successors(12, Bounded).unwrap();
    assert_eq!(original, (notes.events().to_vec(), map));
    assert!(View::new(&notes, &[tempo(0, 1), tempo(0, 2)]).is_err());
    assert!(View::new(&notes, &[tempo(33, 0)]).is_err());
}

#[test]
fn ordered_m2_rows_identical_at_all_degrees_and_under_permutation() {
    let mut events = make(&[
        (0, 0, 35),
        (0, 250, 55),
        (200, 300, 59),
        (201, 300, 60),
        (202, 300, 61),
        (203, 300, 62),
        (204, 300, 63),
        (205, 300, 64),
        (250, 310, 67),
        (6000, 7000, 55),
    ])
    .events()
    .to_vec();
    events[2].channel = 9;
    let t = Timeline::new("test", 500, events.clone(), vec![]).unwrap();
    events.reverse();
    let reversed = Timeline::new("test", 500, events, vec![]).unwrap();
    let v = View::new(&t, &[]).unwrap();
    for degree in 0..=12 {
        let strict = v.successors(degree, StrictPolicy).unwrap();
        assert_eq!(strict.strict, t.successors(degree).unwrap());
        assert!(strict.additions.iter().all(Vec::is_empty));
        let tolerant = v.successors(degree, Bounded).unwrap();
        assert_eq!(tolerant.strict, strict.strict);
        assert_eq!(
            tolerant,
            View::new(&reversed, &[])
                .unwrap()
                .successors(degree, Bounded)
                .unwrap()
        );
        assert_eq!(tolerant.additions[1].len(), EXTRA);
        for (i, row) in tolerant.additions.iter().enumerate() {
            assert!(row.len() <= EXTRA);
            for j in tolerant.targets(i) {
                assert!(i < j && i != 2 && j != 2);
                assert!(v.consistent(&[i, j], Bounded));
            }
        }
    }
    assert!(v.successors(13, Bounded).is_err());
}

#[test]
fn analysis_does_not_mutate_import_or_depend_on_its_assignments() {
    use chiptune_voice_engine::midi::parser::parse_midi_project;
    let mut project = parse_midi_project(
        std::path::Path::new("test.mid"),
        include_bytes!("../../../fixtures/boss-battle-6-combined.mid"),
    )
    .unwrap();
    let before = project.clone();
    let analyze = |p: &chiptune_voice_engine::midi::MidiProjectDto| {
        let timeline = Timeline::project("test", p).unwrap();
        let view = View::new(&timeline, &p.tempo_changes).unwrap();
        let graph = view.successors(12, Bounded).unwrap();
        assert_eq!(timeline.successors(12).unwrap(), graph.strict);
        graph
    };
    let graph = analyze(&project);
    assert_eq!(project, before);
    project.notes.reverse();
    project.voices.clear();
    for note in &mut project.notes {
        note.voice_id.clear();
    }
    assert_eq!(graph, analyze(&project));
}
