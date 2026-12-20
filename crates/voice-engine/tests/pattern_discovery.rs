use chiptune_voice_engine::midi::{
    parser::parse_midi_project,
    patterns::{discover, PatternReport, Variation},
    timeline::{Event, Timeline},
};
use std::{
    collections::{HashMap, HashSet},
    path::Path,
    time::Instant,
};

const SEED: [(u64, u8, u64); 7] = [
    (0, 60, 90),
    (120, 67, 75),
    (120, 64, 65),
    (300, 62, 100),
    (480, 62, 80),
    (600, 69, 135),
    (840, 65, 105),
];

fn note(id: String, start: u64, pitch: u8, length: u64) -> Event {
    Event {
        id,
        start,
        end: start + length,
        pitch,
        velocity: 90,
        channel: 0,
        track: 0,
    }
}

fn occurrence(label: &str, start: u64, shift: i16, scale: f64, jitter: bool) -> Vec<Event> {
    SEED.iter()
        .enumerate()
        .map(|(i, &(tick, pitch, duration))| {
            let offset = if jitter {
                [0, 4, -9, 6, -12, 11, -7][i]
            } else {
                0
            };
            let onset = (start as i64 + (tick as f64 * scale).round() as i64 + offset) as u64;
            let mut event = note(
                format!("{label}-{i}"),
                onset,
                (i16::from(pitch) + shift) as u8,
                (duration as f64 * scale).round() as u64 + if jitter { i as u64 } else { 0 },
            );
            event.track = (i % 3) as i64;
            event.channel = (i % 4) as u8;
            event
        })
        .collect()
}

fn seed_ids() -> Vec<String> {
    (0..SEED.len()).map(|i| format!("seed-{i}")).collect()
}

/// Replace generator labels with opaque, permuted identifiers before retrieval.
/// Only the scoring harness retains the mapping to source correspondences.
fn blinded(events: &mut [Event]) -> HashMap<String, String> {
    let mut order: Vec<usize> = (0..events.len()).collect();
    let mut random = 830_271u32;
    for i in (1..order.len()).rev() {
        random = random.wrapping_mul(1664525).wrapping_add(1013904223);
        order.swap(i, random as usize % (i + 1));
    }
    events
        .iter_mut()
        .zip(order)
        .map(|(event, number)| {
            let original = std::mem::replace(&mut event.id, format!("n-{number:06}"));
            (original, event.id.clone())
        })
        .collect()
}

fn unblind(mut report: PatternReport, ids: &HashMap<String, String>) -> PatternReport {
    let reverse: HashMap<_, _> = ids
        .iter()
        .map(|(original, opaque)| (opaque, original))
        .collect();
    for candidate in &mut report.matches {
        for pair in &mut candidate.pairs {
            pair.source_id = reverse[&pair.source_id].clone();
            pair.target_id = reverse[&pair.target_id].clone();
        }
    }
    report
}

fn labels(report: &PatternReport) -> Vec<String> {
    report
        .matches
        .iter()
        .map(|m| {
            let Some((first, _)) = m.pairs.first().unwrap().target_id.rsplit_once('-') else {
                return "false".into();
            };
            if m.pairs.iter().all(|p| {
                p.target_id == format!("{first}-{}", p.source_id.rsplit_once('-').unwrap().1)
            }) {
                first.to_owned()
            } else {
                "false".into()
            }
        })
        .collect()
}

#[test]
fn flexible_negative_cases() {
    let mut events = occurrence("seed", 0, 0, 1.0, false);
    let mut reordered = occurrence("reordered", 2000, 0, 1.0, false);
    let pitch = reordered[3].pitch;
    reordered[3].pitch = reordered[5].pitch;
    reordered[5].pitch = pitch;
    events.extend(reordered);
    let mut diatonic = occurrence("diatonic", 4000, 2, 1.0, false);
    // C-major to D-Dorian: semitone changes on E, A, and other scale degrees.
    diatonic[2].pitch -= 1;
    diatonic[5].pitch -= 1;
    events.extend(diatonic);
    events.extend(occurrence("offgrid", 6000, 3, 1.13, false));
    let mut missing_anchor = occurrence("missing-anchor", 8000, 2, 1.0, false);
    missing_anchor.remove(0);
    events.extend(missing_anchor);
    let timeline = Timeline::new("negative", 480, events, vec![]).unwrap();
    let report = discover(&timeline, &seed_ids(), Variation::Experimental, &|| false).unwrap();
    let got = labels(&report);
    println!("Experimental negative/unsupported transformations: retrieved {got:?}");
    assert!(!got.iter().any(
        |label| ["reordered", "diatonic", "offgrid", "missing-anchor"].contains(&label.as_str())
    ));
}

/// Independent exact-coordinate oracle (multiset, not greedy note matching).
/// Measures literal transformation retrieval on real music without asserting
/// that every coordinate repetition is a musician-confirmed relationship.
fn exact_oracle(events: &[Event], source: &[&Event]) -> HashSet<(u64, i16)> {
    let source_ids: HashSet<_> = source.iter().map(|n| &n.id).collect();
    let mut available = HashMap::new();
    for n in events
        .iter()
        .filter(|n| n.channel != 9 && !source_ids.contains(&n.id))
    {
        *available
            .entry((n.start, i16::from(n.pitch), n.end - n.start))
            .or_insert(0usize) += 1;
    }
    let first = source[0];
    let mut matches = HashSet::new();
    for target in events
        .iter()
        .filter(|n| n.channel != 9 && !source_ids.contains(&n.id))
    {
        let shift = i16::from(target.pitch) - i16::from(first.pitch);
        let mut required = HashMap::new();
        for n in source {
            let key = (
                target.start + n.start - first.start,
                i16::from(n.pitch) + shift,
                n.end - n.start,
            );
            *required.entry(key).or_insert(0usize) += 1;
        }
        if required
            .iter()
            .all(|(key, count)| available.get(key).unwrap_or(&0) >= count)
        {
            matches.insert((target.start, shift));
        }
    }
    matches
}

#[test]
fn natural_real_repetitions_and_permuted_null_controls() {
    let project = parse_midi_project(
        Path::new("example.mid"),
        include_bytes!("../../../fixtures/boss-battle-6-combined.mid"),
    )
    .unwrap();
    let timeline = Timeline::project("cc0-natural", &project).unwrap();
    let pitched: Vec<_> = timeline
        .events()
        .iter()
        .filter(|n| n.channel != 9 && n.pitch >= 60)
        .collect();
    for length in [3, 5, 7] {
        let mut gold_count = 0;
        let mut hits = 0;
        let mut retrieved = 0;
        let mut varied_results = 0;
        let mut null_results = 0;
        let mut null_experimental = 0;
        for trial in 0..12 {
            let offset = trial * (pitched.len() - length) / 12;
            let source = &pitched[offset..offset + length];
            let ids: Vec<_> = source.iter().map(|n| n.id.clone()).collect();
            let expected = exact_oracle(timeline.events(), source);
            let report = discover(&timeline, &ids, Variation::Transposed, &|| false).unwrap();
            let actual: HashSet<_> = report
                .matches
                .iter()
                .map(|m| (m.start_tick, m.transposition))
                .collect();
            assert_eq!(actual, expected, "length {length}, query {trial}");
            gold_count += expected.len();
            hits += actual.intersection(&expected).count();
            retrieved += actual.len();
            varied_results += discover(&timeline, &ids, Variation::Varied, &|| false)
                .unwrap()
                .matches
                .len();
            // Rotate pitch order independently of timing/duration, then search
            // this synthetic seed against the unchanged real composition.
            let mut events = timeline.events().to_vec();
            let origin = project.duration_ticks + u64::from(project.ppq);
            let mut null_ids = Vec::new();
            for (i, n) in source.iter().enumerate() {
                let id = format!("null-{i}");
                null_ids.push(id.clone());
                events.push(note(
                    id,
                    origin + n.start - source[0].start,
                    source[(i + 1) % length].pitch,
                    n.end - n.start,
                ));
            }
            let null = Timeline::new("null-control", project.ppq, events, vec![]).unwrap();
            null_results += discover(&null, &null_ids, Variation::Varied, &|| false)
                .unwrap()
                .matches
                .len();
            null_experimental += discover(&null, &null_ids, Variation::Experimental, &|| false)
                .unwrap()
                .matches
                .len();
        }
        println!("real {length}-note queries (12): transposed literal oracle: {hits}/{gold_count} hits, {retrieved} retrieved; varied natural {varied_results}; pitch-rotated null varied {null_results}, experimental {null_experimental}");
    }
}

#[test]
fn transformed_real_excerpts_in_dense_context() {
    let project = parse_midi_project(
        Path::new("example.mid"),
        include_bytes!("../../../fixtures/boss-battle-6-separate-tracks.mid"),
    )
    .unwrap();
    let real = Timeline::project("cc0-separate", &project).unwrap();
    let mut seen = HashSet::new();
    let pitched: Vec<_> = real
        .events()
        .iter()
        .filter(|n| n.channel != 9 && n.pitch >= 55 && seen.insert((n.start, n.pitch)))
        .collect();
    let mut total_hits = 0;
    let mut top5 = 0;
    let mut total_correct_pairs = 0;
    let mut total_results = 0;
    let mut elapsed = 0.0;
    // The two fixtures are variants of one work. These are transformations of
    // deterministically sampled real excerpts, with known injected positives;
    // any other retrievals are unlabelled.
    for trial in 0..12 {
        let offset = trial * (pitched.len() - 7) / 12;
        let source = &pitched[offset..offset + 7];
        let scale = [1.0, 0.5, 2.0][trial % 3];
        let shift = if trial % 2 == 0 { 3 } else { -3 };
        let mut events = real.events().to_vec();
        for (i, n) in source.iter().enumerate() {
            let delta = ((n.start - source[0].start) as f64 * scale).round() as u64;
            let jitter = if i == 0 || trial < 6 {
                0
            } else {
                u64::from(project.ppq) / 96 * (i % 3) as u64
            };
            events.push(note(
                format!("injected-{i}"),
                project.duration_ticks + u64::from(project.ppq) + delta + jitter,
                (i16::from(n.pitch) + shift) as u8,
                ((n.end - n.start) as f64 * scale).round() as u64,
            ));
        }
        let opaque = blinded(&mut events);
        let ids: Vec<_> = source.iter().map(|n| opaque[&n.id].clone()).collect();
        let expected: HashMap<_, _> = source
            .iter()
            .enumerate()
            .map(|(i, n)| (n.id.clone(), format!("injected-{i}")))
            .collect();
        let timeline = Timeline::new("injected", project.ppq, events, vec![]).unwrap();
        let started = Instant::now();
        let report = discover(&timeline, &ids, Variation::Varied, &|| false).unwrap();
        elapsed += started.elapsed().as_secs_f64() * 1000.0;
        let report = unblind(report, &opaque);
        total_results += report.matches.len();
        let correct = |pair: &chiptune_voice_engine::midi::patterns::Correspondence| {
            expected.get(&pair.source_id) == Some(&pair.target_id)
        };
        let best_pair_count = report
            .matches
            .iter()
            .map(|m| m.pairs.iter().filter(|p| correct(p)).count())
            .max()
            .unwrap_or(0);
        total_correct_pairs += best_pair_count;
        if let Some(rank) = report
            .matches
            .iter()
            .position(|m| m.pairs.len() == 7 && m.pairs.iter().all(correct))
        {
            total_hits += 1;
            top5 += usize::from(rank < 5);
        }
    }
    println!("real excerpt injections: {total_hits}/12 completely retrieved, top5 {top5}/12, best correspondence {total_correct_pairs}/84, {total_results} results including unlabelled; mean search {:.3}ms", elapsed / 12.0);
    assert!(total_hits >= 9, "real injected excerpt retrieval regressed");
}

fn metrics(report: &PatternReport, expected: &[&str]) {
    let labels = labels(report);
    let correct: HashSet<_> = labels
        .iter()
        .filter(|s| expected.contains(&s.as_str()))
        .collect();
    let top5: HashSet<_> = labels
        .iter()
        .take(5)
        .filter(|s| expected.contains(&s.as_str()))
        .collect();
    let pair_count: usize = report.matches.iter().map(|m| m.pairs.len()).sum();
    let correct_pairs: HashSet<_> = report
        .matches
        .iter()
        .flat_map(|m| &m.pairs)
        .filter(|pair| {
            pair.target_id
                .rsplit_once('-')
                .is_some_and(|(label, index)| {
                    expected.contains(&label) && pair.source_id == format!("seed-{index}")
                })
        })
        .map(|pair| (&pair.source_id, &pair.target_id))
        .collect();
    let expected_pairs = expected.len() * SEED.len() - usize::from(expected.contains(&"missing"));
    println!("expected={} returned={} precision={:.3} recall={:.3} top5={:.3} correspondence_precision={:.3} correspondence_recall={:.3} false={} probes={}",
        expected.len(), labels.len(), correct.len() as f64 / labels.len().max(1) as f64,
        correct.len() as f64 / expected.len().max(1) as f64, top5.len() as f64 / expected.len().max(1) as f64,
        correct_pairs.len() as f64 / pair_count.max(1) as f64,
        correct_pairs.len() as f64 / expected_pairs.max(1) as f64, labels.len() - correct.len(), report.probes);
}

#[test]
fn controlled_transformations_and_baselines() {
    let mut events = occurrence("seed", 0, 0, 1.0, false);
    for (label, start, shift, scale, jitter) in [
        ("exact", 2000, 0, 1.0, false),
        ("transpose", 4000, 5, 1.0, false),
        ("augmented", 6000, -8, 2.0, false),
        ("diminished", 8500, 12, 0.5, false),
        ("expressive", 10000, 3, 1.0, true),
        ("ornamented", 12000, -3, 1.0, false),
        ("missing", 14000, 7, 1.0, false),
        ("modified", 16000, -5, 1.0, false),
        ("unrelated", 18000, 0, 1.0, false),
    ] {
        let mut part = occurrence(label, start, shift, scale, jitter);
        match label {
            "missing" => {
                part.remove(4);
            }
            "modified" => {
                part[3].pitch += 1;
            }
            "unrelated" => {
                part[2].pitch += 3;
                part[4].pitch -= 4;
                part[5].pitch -= 2;
            }
            _ => {}
        }
        events.extend(part);
    }
    // An extra melodic attack inside the ornamented occurrence and simultaneous
    // unrelated accompaniment throughout the file. No voice/track identity is supplied.
    events.push(note("ornament".into(), 12400, 70, 40));
    for i in 0..300 {
        events.push(note(format!("bass-{i}"), i * 67, 36 + (i % 4) as u8, 80));
    }
    let opaque_ids = blinded(&mut events);
    let seed_ids: Vec<_> = seed_ids().iter().map(|id| opaque_ids[id].clone()).collect();
    let timeline = Timeline::new("controlled", 480, events, vec![]).unwrap();
    let truth = [
        "exact",
        "transpose",
        "augmented",
        "diminished",
        "expressive",
        "ornamented",
        "missing",
        "modified",
    ];
    for (variation, must_find) in [
        (Variation::Exact, &["exact"][..]),
        (
            Variation::Transposed,
            &["exact", "transpose", "ornamented"][..],
        ),
        (Variation::Varied, &truth[..6]),
        (Variation::Experimental, &truth[..]),
    ] {
        let started = Instant::now();
        let report = discover(&timeline, &seed_ids, variation, &|| false).unwrap();
        let report = unblind(report, &opaque_ids);
        print!(
            "{variation:?} {:.3}ms ",
            started.elapsed().as_secs_f64() * 1000.0
        );
        metrics(&report, &truth);
        let got = labels(&report);
        for label in must_find {
            assert!(
                got.contains(&label.to_string()),
                "{variation:?} missed {label}: {got:?}"
            );
        }
        assert!(!got.iter().any(|s| s == "unrelated"));
        for m in &report.matches {
            let ids: HashSet<_> = m.pairs.iter().map(|p| &p.target_id).collect();
            assert_eq!(ids.len(), m.pairs.len());
            assert_eq!(m.pairs.len() + m.missing_source_ids.len(), SEED.len());
        }
    }
}

#[test]
fn unrelated_material_and_short_ambiguity() {
    let mut events = occurrence("seed", 0, 0, 1.0, false);
    for i in 0..80 {
        events.push(note(format!("noise-{i}"), 2000 + i * 120, 40, 80));
    }
    let timeline = Timeline::new("null", 480, events, vec![]).unwrap();
    assert!(
        discover(&timeline, &seed_ids(), Variation::Varied, &|| false)
            .unwrap()
            .matches
            .is_empty()
    );
    let short = vec!["noise-0".into(), "noise-1".into(), "noise-2".into()];
    let report = discover(&timeline, &short, Variation::Varied, &|| false).unwrap();
    println!(
        "short repeating null motif: {} accidental structural matches",
        report.matches.len()
    );
    assert!(report.short_seed && report.matches.len() > 50);
    assert!(discover(
        &timeline,
        &["unknown".into(), "seed-0".into(), "seed-1".into()],
        Variation::Varied,
        &|| false
    )
    .is_err());
    assert!(discover(&timeline, &seed_ids(), Variation::Varied, &|| true).is_err());
}

#[test]
fn simultaneous_duplicate_ids_and_search_limits() {
    let events = vec![
        note("a".into(), 0, 60, 90),
        note("b".into(), 0, 60, 120),
        note("c".into(), 240, 65, 90),
        note("x".into(), 1000, 62, 90),
        note("y".into(), 1000, 62, 120),
        note("z".into(), 1240, 67, 90),
    ];
    let ids = vec!["b".into(), "a".into(), "c".into()];
    let timeline = Timeline::new("unisons", 480, events.clone(), vec![]).unwrap();
    let report = discover(&timeline, &ids, Variation::Transposed, &|| false).unwrap();
    assert_eq!(report.matches.len(), 1);
    assert_eq!(
        report.matches[0]
            .pairs
            .iter()
            .map(|p| p.target_id.as_str())
            .collect::<Vec<_>>(),
        ["x", "y", "z"]
    );
    let mut overfull = events;
    for i in 0..130 {
        overfull.push(note(format!("unison-{i}"), 1000, 62, 90));
    }
    let timeline = Timeline::new("overfull", 480, overfull, vec![]).unwrap();
    assert!(discover(&timeline, &ids, Variation::Transposed, &|| false).is_err());
    let events = (0..150)
        .map(|i| note(format!("pulse-{i}"), i * 120, 60, 90))
        .collect();
    let timeline = Timeline::new("capped", 480, events, vec![]).unwrap();
    let ids = vec!["pulse-0".into(), "pulse-1".into(), "pulse-2".into()];
    let report = discover(&timeline, &ids, Variation::Exact, &|| false).unwrap();
    assert_eq!(report.matches.len(), 100);
    assert!(report.limited);
}

#[test]
fn real_development_music() {
    // Real fixture already used for development, CC0 provenance in fixtures/README.md.
    let path = Path::new("../../fixtures/boss-battle-6-combined.mid");
    let project = parse_midi_project(
        path,
        include_bytes!("../../../fixtures/boss-battle-6-combined.mid"),
    )
    .unwrap();
    let real = Timeline::project("cc0", &project).unwrap();
    let notes = real.events();
    let selected: Vec<_> = notes
        .iter()
        .filter(|n| n.channel != 9 && n.pitch >= 60)
        .skip(40)
        .take(7)
        .collect();
    let ids: Vec<_> = selected.iter().map(|n| n.id.clone()).collect();
    let start = selected[0].start;
    let offset = project.duration_ticks + 480;
    let mut events = notes.to_vec();
    for (i, n) in selected.iter().enumerate() {
        events.push(note(
            format!("real-copy-{i}"),
            offset + (n.start - start) * 2,
            n.pitch + 3,
            (n.end - n.start) * 2,
        ));
    }
    let timeline = Timeline::new("real-with-copy", project.ppq, events, vec![]).unwrap();
    let started = Instant::now();
    let report = discover(&timeline, &ids, Variation::Varied, &|| false).unwrap();
    let rank = report
        .matches
        .iter()
        .position(|m| {
            m.pairs
                .iter()
                .all(|p| p.target_id.starts_with("real-copy-"))
        })
        .unwrap()
        + 1;
    println!("CC0 {} notes: injected transformed excerpt rank {rank}/{}; {:.3}ms; {} probes; other results unlabelled",
        timeline.events().len(), report.matches.len(), started.elapsed().as_secs_f64() * 1000.0, report.probes);
}

fn dense_case(count: usize, polyphony: usize) {
    let mut events = occurrence("seed", 0, 0, 1.0, false);
    events.extend(occurrence("target", 4000, 7, 1.5, true));
    let mut random = 7321u32;
    for i in 0..count {
        random = random.wrapping_mul(1664525).wrapping_add(1013904223);
        events.push(note(
            format!("background-{i}"),
            2000 + (i / polyphony) as u64 * 100,
            24 + (random % 72) as u8,
            60,
        ));
    }
    let started = Instant::now();
    let timeline = Timeline::new("dense", 480, events, vec![]).unwrap();
    let indexing = started.elapsed();
    let started = Instant::now();
    let report = discover(&timeline, &seed_ids(), Variation::Varied, &|| false).unwrap();
    let rank = labels(&report)
        .iter()
        .position(|label| label == "target")
        .map(|index| index + 1);
    println!("dense {} notes, {polyphony} background attacks per group: index {:.3}ms search {:.3}ms, rank {rank:?}/{}; probes={}, events storage >= {} KiB",
            timeline.events().len(), indexing.as_secs_f64() * 1000.0, started.elapsed().as_secs_f64() * 1000.0,
            report.matches.len(), report.probes, std::mem::size_of_val(timeline.events()) / 1024);
    if polyphony <= 8 {
        assert_eq!(rank, Some(1));
    }
}

#[test]
fn dense_1000() {
    dense_case(1000, 8);
}

#[test]
fn dense_10000() {
    dense_case(10000, 8);
}

#[test]
fn dense_50000() {
    dense_case(50000, 8);
}

#[test]
fn dense_polyphony() {
    dense_case(10000, 1);
    dense_case(10000, 32);
}
