use super::*;
use chiptune_voice_engine::midi::{
    harmony::{analyze, analyze_with, Options, Segmentation},
    timeline::Timeline,
};
use std::io::Write;

pub fn blind_trials(oracle: bool) {
    for line in io::stdin().lock().lines() {
        let text = line.unwrap();
        let (input, bounds): (Vec<Event>, Vec<u64>) = if oracle {
            serde_json::from_str(&text).unwrap()
        } else {
            (serde_json::from_str(&text).unwrap(), vec![])
        };
        let t = Timeline::project("blind", &blind(input)).unwrap();
        if oracle {
            let result = analyze_with(
                &t,
                Options {
                    segmentation: Segmentation::Supplied(&bounds),
                    ..Options::default()
                },
            )
            .unwrap();
            println!("{}", serde_json::to_string(&result).unwrap());
            continue;
        }
        let events: Vec<_> = t
            .events()
            .iter()
            .map(|e| (e.start, e.end, e.pitch, e.channel, e.velocity))
            .collect();
        let bare = Options {
            segmentation: Segmentation::Variable,
            condition_on_key: false,
            interpret_bass: false,
            contextual_resolutions: false,
        };
        let keyed = Options {
            condition_on_key: true,
            ..bare
        };
        let bass = Options {
            interpret_bass: true,
            ..keyed
        };
        let mut out = json!({"events":events});
        for (name, options) in [
            (
                "beat",
                Options {
                    segmentation: Segmentation::Quarters,
                    ..bare
                },
            ),
            ("variable", bare),
            ("local", keyed),
            ("bass", bass),
            ("full", Options::default()),
        ] {
            let result = analyze_with(&t, options).unwrap();
            out[name] = json!(result);
        }
        println!("{out}");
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
        let result = analyze(&t);
        times.push(start.elapsed().as_micros());
        let bytes = serde_json::to_vec(&result).unwrap();
        if run == 0 {
            summary = match &result {
                Ok(r) => {
                    json!({"notes":t.events().len(),"work":r.work,"segments":r.paths[0].segments.len(),
                    "bytes":serde_json::to_vec(r).unwrap().len()})
                }
                Err(reason) => json!({"notes":t.events().len(),"refused":reason}),
            };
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
