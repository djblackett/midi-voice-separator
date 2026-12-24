//! Correctness of the chord reading's rules. Musical accuracy is measured
//! separately (`docs/chord-reading.md`); nothing here is a benchmark.
use chiptune_voice_engine::midi::{
    harmony::*,
    timeline::{Event, Timeline},
};

const Q: u64 = 480;
const C_MAJOR: u16 = 0b1010_1011_0101;

fn block(out: &mut Vec<Event>, from: u64, to: u64, pitches: &[u8]) {
    for &pitch in pitches {
        out.push(Event {
            id: out.len().to_string(),
            start: from,
            end: to,
            pitch,
            velocity: 80,
            channel: 0,
            track: 0,
        });
    }
}
/// One chord per half note.
fn halves(chords: &[&[u8]]) -> Vec<Event> {
    let mut out = vec![];
    for (i, pitches) in chords.iter().enumerate() {
        let start = i as u64 * 2 * Q;
        block(&mut out, start, start + 2 * Q, pitches);
    }
    out
}
fn reading(events: Vec<Event>, guides: &[Guide]) -> Reading {
    let t = Timeline::new("test", Q as u16, events, vec![]).unwrap();
    let r = read(&t, guides, &|| false).unwrap();
    // The spans always tile the piece, whatever the notes are.
    let end = t
        .events()
        .iter()
        .filter(|e| e.channel != 9)
        .map(|e| e.end)
        .max();
    let mut at = 0;
    for s in &r.spans {
        assert_eq!(s.start, at);
        assert!(s.end > s.start);
        at = s.end;
    }
    assert_eq!(at, end.unwrap_or(0));
    r
}
fn names(r: &Reading) -> Vec<(u64, u8, Quality)> {
    r.spans
        .iter()
        .filter_map(|s| {
            s.readings
                .first()
                .map(|c| (s.start, c.chord.root, c.chord.quality))
        })
        .collect()
}
const C: &[u8] = &[48, 60, 64, 67];
const F: &[u8] = &[41, 57, 60, 65];
const G7: &[u8] = &[43, 59, 62, 65];

#[test]
fn reads_a_cadence_with_boundaries_on_the_notes() {
    let r = reading(halves(&[C, F, G7, C]), &[]);
    assert_eq!(
        names(&r),
        [
            (0, 0, Quality::Major),
            (960, 5, Quality::Major),
            (1920, 7, Quality::Dominant7),
            (2880, 0, Quality::Major)
        ]
    );
    assert!(r.spans.iter().all(|s| s.verdict == Verdict::Chord));
    assert_eq!(r.tonality.len(), 1);
    assert_eq!((r.tonality[0].tonic, r.tonality[0].mode), (0, Mode::Major));
}

#[test]
fn a_boundary_between_frames_moves_to_the_attack() {
    let mut events = vec![];
    block(&mut events, 0, 990, C);
    block(&mut events, 990, 1980, F);
    let r = reading(events, &[]);
    assert_eq!(names(&r)[1], (990, 5, Quality::Major));
}

#[test]
fn the_lowest_note_is_evidence_and_not_the_root() {
    // C major over E, then over G.
    let r = reading(halves(&[C, &[40, 60, 64, 67], &[43, 60, 64, 72]]), &[]);
    assert!(
        names(&r).iter().all(|n| (n.1, n.2) == (0, Quality::Major)),
        "{r:?}"
    );
    // The bass is reported beside the chord, so a slash chord can be written.
    let r = reading(halves(&[&[40, 60, 64, 67], &[40, 60, 64, 67]]), &[]);
    assert_eq!((names(&r)[0].1, r.spans[0].bass), (0, Some(4)));
    // A held C under F and G7 does not make them C chords.
    let mut pedal = halves(&[
        &[60, 64, 67],
        &[57, 60, 65],
        &[59, 62, 65, 67],
        &[60, 64, 67],
    ]);
    block(&mut pedal, 0, 8 * Q, &[36]);
    let roots: Vec<_> = names(&reading(pedal, &[])).iter().map(|n| n.1).collect();
    assert_eq!(roots, [0, 5, 7, 0]);
}

#[test]
fn silence_single_lines_and_drums_name_no_chord() {
    assert!(reading(vec![], &[]).spans.is_empty());
    let mut events = vec![];
    block(&mut events, 0, Q, C);
    block(&mut events, 3 * Q, 8 * Q, &[60]);
    let r = reading(events, &[]);
    let verdicts: Vec<_> = r.spans.iter().map(|s| s.verdict).collect();
    assert_eq!(verdicts, [Verdict::Chord, Verdict::Silent, Verdict::Sparse]);
    assert!(r.spans[1].readings.is_empty() && r.spans[2].readings.is_empty());
    let mut drums = halves(&[C]);
    drums.iter_mut().for_each(|e| e.channel = 9);
    assert!(reading(drums, &[]).spans.is_empty());
}

#[test]
fn an_arpeggio_is_one_chord() {
    let mut events = vec![];
    for i in 0..16u64 {
        block(
            &mut events,
            i * 120,
            i * 120 + 120,
            &[[48, 52, 55, 60][i as usize % 4]],
        );
    }
    assert_eq!(names(&reading(events, &[])), [(0, 0, Quality::Major)]);
}

#[test]
fn power_and_suspended_chords_keep_their_names() {
    let r = reading(
        halves(&[
            &[45, 52, 57],
            &[45, 52, 57],
            &[45, 50, 52, 57],
            &[45, 50, 52, 57],
        ]),
        &[],
    );
    let found: Vec<_> = names(&r).iter().map(|n| (n.1, n.2)).collect();
    assert_eq!(found, [(9, Quality::Fifth), (9, Quality::Sus4)]);
}

#[test]
fn a_symmetric_chord_reports_its_rivals_instead_of_choosing_quietly() {
    let r = reading(halves(&[&[59, 62, 65, 68], &[59, 62, 65, 68]]), &[]);
    let s = &r.spans[0];
    assert_eq!(s.readings[0].chord.quality, Quality::Diminished7);
    assert_eq!(s.readings.len(), 4, "{s:?}");
    let supports: Vec<_> = s.readings.iter().map(|c| c.support).collect();
    assert!(supports[1..].windows(2).all(|w| w[0] >= w[1]));
}

#[test]
fn a_declaration_never_forces_a_diatonic_reading() {
    // C, D7 (secondary dominant), G, Ab (borrowed), C: all under declared C major,
    // and again under F sharp major, which has almost none of these notes.
    let chords: &[&[u8]] = &[
        C,
        &[50, 57, 60, 66],
        &[43, 59, 62, 67],
        &[44, 60, 63, 68],
        C,
    ];
    let expected = [
        (0, Quality::Major),
        (2, Quality::Dominant7),
        (7, Quality::Major),
        (8, Quality::Major),
        (0, Quality::Major),
    ];
    let f_sharp = (C_MAJOR << 6 | C_MAJOR >> 6) & 0xFFF;
    for (mask, tonic) in [
        (0, None),
        (C_MAJOR, Some(0)),
        (C_MAJOR, None),
        (f_sharp, Some(6)),
    ] {
        let r = reading(
            halves(chords),
            &[Guide {
                start: 0,
                mask,
                tonic,
            }],
        );
        let found: Vec<_> = names(&r).iter().map(|n| (n.1, n.2)).collect();
        assert_eq!(found, expected, "mask {mask:b}");
    }
}

#[test]
fn a_declared_region_guides_only_its_own_time() {
    let guides = [
        Guide {
            start: 4 * Q,
            mask: C_MAJOR,
            tonic: Some(9),
        },
        Guide {
            start: 8 * Q,
            mask: 0,
            tonic: None,
        },
    ];
    // C and E belong to C major and to A minor: here the declaration counts.
    let dyad: &[u8] = &[64, 72];
    let chords = [C, G7, dyad, dyad, C, G7];
    let (free, guided) = (
        reading(halves(&chords), &[]),
        reading(halves(&chords), &guides),
    );
    let within = |r: &Reading, from: u64, to: u64| -> Vec<_> {
        r.spans
            .iter()
            .filter(|s| s.start >= from && s.end <= to)
            .map(|s| (s.start, s.readings.clone()))
            .collect()
    };
    assert_eq!(within(&free, 0, 4 * Q), within(&guided, 0, 4 * Q));
    assert_ne!(within(&free, 4 * Q, 8 * Q), within(&guided, 4 * Q, 8 * Q));
    assert_eq!(within(&free, 8 * Q, 12 * Q), within(&guided, 8 * Q, 12 * Q));
}

#[test]
fn the_suggested_key_never_echoes_the_declaration() {
    let chords: Vec<&[u8]> = [C, F, &[43, 59, 62, 67], C].repeat(8);
    let free = reading(halves(&chords), &[]).tonality;
    assert_eq!((free[0].tonic, free[0].mode), (0, Mode::Major));
    for tonic in 0..12u8 {
        let mask = (0..12)
            .filter(|p| C_MAJOR >> p & 1 == 1)
            .fold(0, |m, p| m | 1 << ((p + u16::from(tonic)) % 12));
        let guide = Guide {
            start: 0,
            mask,
            tonic: Some(tonic),
        };
        assert_eq!(free, reading(halves(&chords), &[guide]).tonality);
    }
}

#[test]
fn the_answer_is_deterministic_and_ignores_input_order() {
    let mut events = halves(&[C, F, &[45, 60, 64, 67], G7, C]);
    let first = reading(events.clone(), &[]);
    events.reverse();
    assert_eq!(first, reading(events, &[]));
}

#[test]
fn refuses_bad_guides_and_oversized_pieces_and_stops_when_cancelled() {
    let t = Timeline::new("test", 480, halves(&[C, F]), vec![]).unwrap();
    let g = |start, mask| Guide {
        start,
        mask,
        tonic: None,
    };
    assert!(read(&t, &[g(0, 0x1000)], &|| false).is_err());
    assert!(read(&t, &[g(5, 1), g(5, 1)], &|| false).is_err());
    assert!(read(&t, &[], &|| true).is_err());
    let mut long = vec![];
    block(&mut long, 0, 120 * 40_000, C);
    let t = Timeline::new("test", 480, long, vec![]).unwrap();
    assert!(read(&t, &[], &|| false).is_err());
}
