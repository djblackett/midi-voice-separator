use super::*;
use chiptune_voice_engine::midi::{
    figures::{inspect, recognize, DEGREE},
    timeline::Timeline,
};
use std::{collections::BTreeSet, io::Write};

pub fn blind_trials() {
    for line in io::stdin().lock().lines() {
        let p = blind(serde_json::from_str(&line.unwrap()).unwrap());
        let t = Timeline::project("blind", &p).unwrap();
        assert!(
            t.events().len() <= 256,
            "candidate tracing only for small cases"
        );
        let mut candidates = BTreeSet::new();
        let result = inspect(&t, |kind, notes| {
            candidates.insert((kind, notes.to_vec()));
        });
        let edges: Vec<_> = t
            .successors(DEGREE)
            .unwrap()
            .rows
            .iter()
            .map(|r| r.edges.iter().map(|e| e.to).collect::<Vec<_>>())
            .collect();
        let events: Vec<_> = t
            .events()
            .iter()
            .map(|e| (e.start, e.end, e.pitch, e.channel, e.velocity))
            .collect();
        println!(
            "{}",
            json!({"events":events,"edges":edges,"candidates":candidates,"result":result})
        );
    }
}

pub fn profile() {
    let name = std::env::args().nth(2).unwrap();
    let p = graph::workload(&name);
    let warm = if name.starts_with("boss-") { 30 } else { 3 };
    let mut times = vec![];
    let mut first = vec![];
    let mut summary = json!(null);
    for run in 0..=warm {
        let start = Instant::now();
        let t = Timeline::project("profile", &p).unwrap();
        let result = recognize(&t);
        times.push(start.elapsed().as_micros());
        let bytes = serde_json::to_vec(&result).unwrap();
        if run == 0 {
            summary = json!({"notes":t.events().len(),"figures":result.figures.len(),
                "bytes":bytes.len(),"diagnostics":result.diagnostics});
            first = bytes;
        } else {
            assert_eq!(first, bytes);
        }
    }
    summary["micros"] = json!(times);
    println!("{summary}");
    io::stdout().flush().unwrap();
    io::stdin().read_line(&mut String::new()).unwrap();
}
