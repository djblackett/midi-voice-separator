use super::*;
use chiptune_voice_engine::midi::timeline::{
    successors::{Row, MAX_DEGREE},
    Timeline,
};
use std::io::Write;

pub fn blind_trials() {
    for line in io::stdin().lock().lines() {
        let p = blind(serde_json::from_str(&line.unwrap()).unwrap());
        let start = Instant::now();
        let t = Timeline::project("blind", &p).unwrap();
        let graph = t.successors(MAX_DEGREE).unwrap();
        let micros = start.elapsed().as_micros();
        let events: Vec<_> = t
            .events()
            .iter()
            .map(|e| (e.start, e.end, e.pitch, e.channel, e.velocity))
            .collect();
        let ranked: Vec<_> = graph
            .rows
            .iter()
            .enumerate()
            .map(|(i, r)| {
                let edges = t.candidates(i).unwrap();
                assert_eq!(r.edges, edges[..edges.len().min(MAX_DEGREE)]);
                edges.iter().map(|e| e.to).collect::<Vec<_>>()
            })
            .collect();
        println!(
            "{}",
            json!({"events":events,"ranked":ranked,"micros":micros})
        );
    }
}

// Construct large inputs directly to isolate graph costs from SMF import/assignment.
pub(super) fn workload(name: &str) -> MidiProjectDto {
    if matches!(
        name,
        "boss-battle-6-combined" | "boss-battle-6-separate-tracks"
    ) {
        return import_midi(format!("fixtures/{name}.mid")).unwrap().project;
    }
    let mut p = import_midi("fixtures/two-note-smoke.mid".into())
        .unwrap()
        .project;
    let template = p.notes[0].clone();
    let count = match name {
        "repeat10k" => 10000,
        "repeat50k" | "ties50k" | "sparse50k" => 50000,
        _ => panic!("unknown workload"),
    };
    p.notes = (0..count)
        .map(|i| {
            let mut n = template.clone();
            n.start_tick = match name {
                "ties50k" => i / 25000 * 120,
                "sparse50k" => i * 100_000_000_000,
                _ => i / 4 * 120,
            };
            n.end_tick = n.start_tick + 120;
            n.duration_ticks = 120;
            n.pitch = 48 + (i % 16) as u8;
            n.id = i.to_string();
            n
        })
        .collect();
    p.duration_ticks = p.notes.last().unwrap().end_tick;
    p
}

pub fn profile() {
    let name = std::env::args().nth(2).unwrap();
    let p = workload(&name);
    let mut times = vec![];
    let mut summary = json!(null);
    let warm = if name.starts_with("boss-") { 30 } else { 3 };
    for run in 0..=warm {
        let start = Instant::now();
        let t = Timeline::project("profile", &p).unwrap();
        let g = t.successors(MAX_DEGREE).unwrap();
        times.push(start.elapsed().as_micros());
        let sum = |f: fn(&Row) -> usize| g.rows.iter().map(f).sum::<usize>();
        let sizes: Vec<usize> = (0..=MAX_DEGREE)
            .map(|k| g.rows.iter().map(|r| r.edges.len().min(k)).sum())
            .collect();
        let counts = json!({
            "edges_by_degree":sizes,
            "notes":g.rows.len(),"edges":sum(|r|r.edges.len()),"pruned":sum(|r|r.pruned),
            "probes":sum(|r|r.probes),"bucket_skips":sum(|r|r.omitted_in_groups),
            "window_skips":sum(|r|r.later_groups)
        });
        if run == 0 {
            summary = counts;
        } else {
            assert_eq!(summary, counts);
        }
    }
    summary["micros"] = json!(times);
    println!("{summary}");
    io::stdout().flush().unwrap();
    // Keep the process available for a parent-side peak RSS query.
    io::stdin().read_line(&mut String::new()).unwrap();
}
