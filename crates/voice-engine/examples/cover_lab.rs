//! Offline M5B batch adapter. The only note fields accepted are observations.
//! Each line requests one graph with several explicitly priced runs.
use chiptune_voice_engine::{
    midi::timeline::{observations::Policy, Event, Timeline},
    path_cover::{Cover, Error, Experiment, Horizon, Score, Settings, MAX_NOTES},
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    io::{self, BufRead, Read},
    time::Instant,
};

type Note = (u64, u64, u8, u8, u8);
type Run = (i64, i64, i64, Option<(usize, usize)>);
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Query {
    notes: Vec<Note>,
    graph: String,
    // gap price per quarter, birth in semitones, overlap in 1/480 semitone,
    // optional inclusive count interval
    runs: Vec<Run>,
    joint: Option<Joint>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Joint {
    nodes: usize,
    features: Vec<Feature>,
}

#[derive(Deserialize)]
enum Feature {
    Base,
    RelativeOverlap,
    DurationChange,
    FixedRest,
    RelativeRest,
}

fn describe(cover: &Cover, ids: &[usize]) -> Value {
    let paths: Vec<Vec<_>> = cover
        .paths
        .iter()
        .map(|p| p.iter().map(|&j| ids[j]).collect())
        .collect();
    let conflicts: Vec<_> = cover
        .timing
        .paths
        .iter()
        .map(|c| format!("{c:?}"))
        .collect();
    json!({"paths":paths,"objective":cover.objective,"work":cover.work,
        "relaxed":cover.timing.relaxed(),"conflicts":conflicts,
        "shared":cover.timing.shared.as_ref().map(|c|format!("{c:?}"))})
}

fn run(q: Query) -> Result<Value, Error> {
    if q.notes.len() > MAX_NOTES {
        return Err(Error::NoteBudget);
    }
    if q.runs.is_empty() || q.runs.len() > 25 {
        return Err(Error::Input("run count"));
    }
    let events = q
        .notes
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
    let t = Timeline::new("trial", 480, events, vec![]).map_err(Error::Input)?;
    let ids: Vec<usize> = t.events().iter().map(|e| e.id.parse().unwrap()).collect();
    let clock = Instant::now();
    let policy = match q.graph.as_str() {
        "A" | "strict7" | "strict12" => Policy::Strict,
        "soft" | "half12" => Policy::HalfDuration,
        "bounded12" | "bounded16" | "matched" | "bounded12-half" => Policy::Bounded,
        "absolute12" => Policy::Absolute,
        "beat12" => Policy::Beat,
        _ => return Err(Error::Input("unknown graph")),
    };
    let lab = Experiment::new(&t, &[], policy)?;
    let candidates = match q.graph.as_str() {
        "A" => lab.horizon(Horizon::ExperimentA)?,
        "soft" => lab.horizon(Horizon::Soft)?,
        "strict7" => lab.successors(7, None)?,
        "bounded16" => lab.successors(12, None)?,
        "matched" => {
            // Spend exactly as many candidate slots at each source as M2.
            let mut slots: Vec<_> = t
                .successors(12)
                .map_err(Error::Input)?
                .rows
                .iter()
                .map(|r| r.edges.len())
                .collect();
            lab.successors(12, Some(12))?
                .into_iter()
                .filter(|c| {
                    let slot = &mut slots[c.from];
                    if *slot == 0 {
                        return false;
                    }
                    *slot -= 1;
                    true
                })
                .collect()
        }
        _ => lab.successors(12, Some(12))?,
    };
    // Identical pool and prices, changing only the timing constraints.
    let lab = if q.graph == "bounded12-half" {
        Experiment::new(&t, &[], Policy::HalfDuration)?
    } else {
        lab
    };
    if q.joint
        .as_ref()
        .is_some_and(|j| j.features.len() != q.runs.len())
    {
        return Err(Error::Input("feature count"));
    }
    let graph_ns = clock.elapsed().as_nanos();
    let mut rows = vec![vec![]; ids.len()];
    for e in &candidates {
        rows[ids[e.from]].push(ids[e.to])
    }
    let mut runs = vec![];
    for (index, (gap_per_quarter, birth, flat_overlap, chains)) in q.runs.into_iter().enumerate() {
        let clock = Instant::now();
        let mut settings = Settings::new(birth.checked_mul(480).ok_or(Error::Overflow)?);
        settings.chains = chains;
        settings.synchronize = true;
        let score = Score {
            gap_per_quarter,
            flat_overlap,
        };
        let edges = candidates
            .iter()
            .map(|e| {
                let mut link = e.price(480, score)?;
                if let Some(j) = &q.joint {
                    let (a, b) = (&t.events()[e.from], &t.events()[e.to]);
                    let d = i128::from(a.end - a.start);
                    let other = i128::from(b.end - b.start);
                    let gap = i128::from(e.gap_ticks);
                    let extra = match j.features[index] {
                        Feature::Base => 0,
                        Feature::RelativeOverlap => {
                            960 * i128::from(a.end.saturating_sub(b.start)) / d.max(1)
                        }
                        Feature::DurationChange => 960 * (d - other).abs() / d.max(other).max(1),
                        Feature::FixedRest => {
                            if gap > 0 {
                                3840
                            } else {
                                0
                            }
                        }
                        Feature::RelativeRest => (3840 * gap / d.max(1)).min(11520),
                    };
                    link.cost = i64::try_from(i128::from(link.cost) + extra)
                        .map_err(|_| Error::Overflow)?;
                }
                Ok(link)
            })
            .collect::<Result<Vec<_>, _>>()?;
        if let Some(j) = &q.joint {
            let result = lab.joint(&edges, &settings, j.nodes)?;
            let ns = clock.elapsed().as_nanos();
            runs.push(json!({
                "additive":describe(&result.additive,&ids),
                "repair":result.repair.as_ref().map(|c|describe(c,&ids)),
                "best":result.best.as_ref().map(|c|describe(c,&ids)),
                "status":format!("{:?}",result.status),"lower":result.lower,
                "scans":result.scans,"nodes":result.nodes,"limited":result.limited,
                "cuts":result.cuts,"witness":result.witness,"ns":ns
            }));
            continue;
        }
        let result = lab.solve(&edges, &settings);
        let ns = clock.elapsed().as_nanos();
        let cover = match result {
            Ok(c) => c,
            Err(e) => {
                runs.push(json!({"error":format!("{e:?}")}));
                continue;
            }
        };
        let mut value = describe(&cover, &ids);
        value["ns"] = json!(ns);
        runs.push(value);
    }
    // Conflict indices use M2 order. Paths and rows use input indices.
    Ok(json!({"canonical":ids,"rows":rows,"graph_ns":graph_ns,"runs":runs}))
}

fn main() -> io::Result<()> {
    let mut input = io::stdin().lock();
    loop {
        let mut line = String::new();
        if input.by_ref().take(1_048_577).read_line(&mut line)? == 0 {
            break;
        }
        if line.len() > 1_048_576 {
            println!("{}", json!({"error":"LineBudget"}));
            break;
        }
        let result = serde_json::from_str(&line)
            .map_err(|_| Error::Input("invalid request"))
            .and_then(run);
        println!(
            "{}",
            result.unwrap_or_else(|e| json!({"error":format!("{e:?}")}))
        );
    }
    Ok(())
}
