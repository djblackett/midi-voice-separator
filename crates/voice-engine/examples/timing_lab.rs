//! Blind, offline T1 retrieval adapter. Rows use the caller's observation indices.
//! No MIDI round-trip here: even overlapping equal pitches must remain intact.
use chiptune_voice_engine::midi::timeline::{
    observations::{Class, Policy, View},
    Event, Timeline,
};
use serde_json::json;
use std::{
    io::{self, BufRead},
    time::Instant,
};

type Note = (u64, u64, u8, u8, u8);

fn main() {
    for line in io::stdin().lock().lines() {
        let (raw, input): (bool, Vec<Note>) = serde_json::from_str(&line.unwrap()).unwrap();
        let events = input
            .into_iter()
            .enumerate()
            .map(|(i, (start, end, pitch, channel, velocity))| Event {
                id: format!("{i:06}"),
                start,
                end,
                pitch,
                channel,
                velocity,
                track: 0,
            })
            .collect();
        let timeline = Timeline::new("trial", 480, events, vec![]).unwrap();
        let ids: Vec<usize> = timeline
            .events()
            .iter()
            .map(|n| n.id.parse().unwrap())
            .collect();
        let clock = Instant::now();
        let strict = timeline.successors(12).unwrap();
        let strict_ns = clock.elapsed().as_nanos();
        let mut rows = vec![vec![]; ids.len()];
        for (i, row) in strict.rows.iter().enumerate() {
            rows[ids[i]] = row.edges.iter().map(|e| ids[e.to]).collect();
        }
        let mut result = json!({"strict":rows,"strict_ns":strict_ns});
        if raw {
            let clock = Instant::now();
            let view = View::new(&timeline, &[]).unwrap();
            result["view_ns"] = json!(clock.elapsed().as_nanos());
            for policy in [
                Policy::Absolute,
                Policy::Beat,
                Policy::HalfDuration,
                Policy::Bounded,
            ] {
                let clock = Instant::now();
                let graph = view.successors(12, policy).unwrap();
                let ns = clock.elapsed().as_nanos();
                assert_eq!(graph.strict, strict);
                let mut additions = vec![vec![]; ids.len()];
                for (i, row) in graph.additions.iter().enumerate() {
                    additions[ids[i]] = row
                        .iter()
                        .map(|c| (ids[c.to], c.evidence.class == Class::Ambiguous))
                        .collect();
                }
                result[format!("{policy:?}")] = json!([ns, additions]);
            }
        }
        println!("{result}");
    }
}
