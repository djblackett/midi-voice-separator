//! The comparison architecture: separately implemented tools. Each tool takes
//! MIDI-like input, re-derives whatever it needs (its own parse, its own key
//! finding with its own defaults) and returns time spans with labels. Results
//! are combined afterwards by time-span intersection. The analytical algorithms
//! are the same functions the unified engine uses, so differences come from the
//! composition model, not from better or worse analysis.
use crate::analysis;
use crate::model::*;
use crate::theory::*;
use std::cell::RefCell;

pub type Midi = Vec<(Tick, Tick, u8, u16)>;

#[derive(Clone, Copy, Debug)]
pub struct ToolConfig {
    pub key_window_bars: i64,
    pub modulation_penalty: f64,
}

#[derive(Default, Debug, Clone, Copy)]
pub struct Counters {
    pub parses: usize,
    pub key_runs: usize,
    pub harmony_runs: usize,
}

thread_local! {
    pub static COUNTERS: RefCell<Counters> = RefCell::new(Counters::default());
}
pub fn reset_counters() {
    COUNTERS.with(|c| *c.borrow_mut() = Counters::default());
}
pub fn counters() -> Counters {
    COUNTERS.with(|c| *c.borrow())
}

pub fn export(score: &Score) -> Midi {
    let mut v: Vec<_> = score.notes.values().map(|n| (n.onset, n.dur, n.pitch, n.part.0)).collect();
    v.sort();
    v
}

fn parse(midi: &Midi, num: u8) -> Score {
    COUNTERS.with(|c| c.borrow_mut().parses += 1);
    let mut s = Score::new(&[("t0", None), ("t1", None), ("t2", None)], num, 4, 500_000);
    for &(on, d, p, t) in midi {
        s.add(on, d, p, PartId(t), None);
    }
    s
}

fn keys(s: &Score, cfg: ToolConfig) -> Vec<analysis::KeyRegion> {
    COUNTERS.with(|c| c.borrow_mut().key_runs += 1);
    let all = s.sorted();
    analysis::key_regions(s, &all, cfg.key_window_bars, cfg.modulation_penalty)
}

pub fn key_at(regions: &[analysis::KeyRegion], t: Tick) -> Option<Key> {
    regions.iter().find(|r| r.start <= t && t < r.end).map(|r| r.key)
}

/// Roman-numeral tool: its own parse, key finding and harmony.
pub fn roman_tool(midi: &Midi, num: u8, cfg: ToolConfig) -> Vec<(Tick, Tick, Roman, Func, Key)> {
    let s = parse(midi, num);
    let k = keys(&s, cfg);
    COUNTERS.with(|c| c.borrow_mut().harmony_runs += 1);
    let all = s.sorted();
    analysis::harmony(&s, &all, None)
        .into_iter()
        .filter_map(|seg| {
            let key = key_at(&k, seg.start)?;
            let r = roman_of(key, seg.label);
            Some((seg.start, seg.end, r, function_of(key, r), key))
        })
        .collect()
}

/// Accompaniment tool: harmony over the given tracks only.
pub fn accompaniment_tool(midi: &Midi, num: u8, tracks: &[u16]) -> Vec<(Tick, Tick, u16, u8)> {
    let s = parse(midi, num);
    COUNTERS.with(|c| c.borrow_mut().harmony_runs += 1);
    let sel = s.sorted_filtered(|n| tracks.contains(&n.part.0));
    analysis::harmony(&s, &sel, None).into_iter().map(|g| (g.start, g.end, g.label.mask(), g.bass_pc)).collect()
}

/// Melodic search tool over one track. Degree matching runs the tool's own key finding.
pub fn melodic_tool(midi: &Midi, num: u8, track: u16, query: &[(Tick, u8)], kind: crate::query::Melodic, cfg: ToolConfig) -> Vec<(Tick, Tick, Vec<(Tick, u8)>, Option<Key>)> {
    let s = parse(midi, num);
    let mel: Vec<&Note> = s.sorted_filtered(|n| n.part.0 == track);
    let regions = if kind == crate::query::Melodic::Degrees { keys(&s, cfg) } else { vec![] };
    let deg = |on: Tick, p: u8| -> Option<i32> {
        let key = key_at(&regions, on)?;
        let n = Note { id: NoteId(0), onset: on, dur: 1, pitch: p, vel: 0, part: PartId(0), micro: 0, spelling: None };
        Some(analysis::degree_index(&n, key, false))
    };
    let sig = |w: &[(Tick, u8)]| -> Option<Vec<i32>> {
        match kind {
            crate::query::Melodic::Chromatic => Some(w.windows(2).map(|x| x[1].1 as i32 - x[0].1 as i32).collect()),
            crate::query::Melodic::Contour => Some(w.windows(2).map(|x| (x[1].1 as i32 - x[0].1 as i32).signum()).collect()),
            crate::query::Melodic::Degrees => {
                let d: Option<Vec<i32>> = w.iter().map(|x| deg(x.0, x.1)).collect();
                d.map(|d| d.windows(2).map(|x| x[1] - x[0]).collect())
            }
        }
    };
    // The query arrives as raw notes; a separate tool must find its key itself.
    let qsig = match kind {
        crate::query::Melodic::Degrees => {
            let qs = {
                let mut q = Score::new(&[("q", None)], num, 4, 500_000);
                let t0 = query[0].0;
                for &(on, p) in query {
                    q.add(on - t0, PPQ / 2, p, PartId(0), None);
                }
                q
            };
            let all = qs.sorted();
            let key = analysis::passage_key(&all)[0].key;
            let d: Vec<i32> = query
                .iter()
                .map(|&(on, p)| analysis::degree_index(&Note { id: NoteId(0), onset: on, dur: 1, pitch: p, vel: 0, part: PartId(0), micro: 0, spelling: None }, key, false))
                .collect();
            Some(d.windows(2).map(|x| x[1] - x[0]).collect())
        }
        _ => sig(query),
    };
    let pts: Vec<(Tick, u8)> = mel.iter().map(|n| (n.onset, n.pitch)).collect();
    let durs: Vec<Tick> = mel.iter().map(|n| n.dur).collect();
    let m = query.len();
    let mut out = vec![];
    if pts.len() < m || qsig.is_none() {
        return out;
    }
    for i in 0..=pts.len() - m {
        let w = &pts[i..i + m];
        if sig(w) == qsig {
            out.push((w[0].0, w[m - 1].0 + durs[i + m - 1], w.to_vec(), key_at(&regions, w[0].0)));
        }
    }
    out
}

/// Recover note content for a span from raw MIDI. Ambiguous when several notes of
/// the same track and pitch overlap the span (the case note ids make trivial).
pub fn notes_in_span(midi: &Midi, track: u16, start: Tick, end: Tick) -> Vec<(Tick, Tick, u8, u16)> {
    midi.iter().filter(|n| n.3 == track && n.0 >= start && n.0 < end).cloned().collect()
}
