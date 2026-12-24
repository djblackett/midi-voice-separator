//! M4 v1. Assignment-independent musical hypotheses on one immutable Timeline.
//! All spans are half-open ticks. Class masks use bit 0 for C. Scores are
//! deterministic ranking units, never voice confidence or probabilities.
use super::timeline::Timeline;
use serde::Serialize;
mod chords;
mod evidence;
mod reading;
mod resolution;
mod tonal;

pub use chords::{witnesses_in, Bass, Candidate, Chord, ChordPath, Quality, Segment};
pub use evidence::Observation;
pub use reading::{read, ChordReading, Guide, Reading, ReadingSpan, TonalSpan, Verdict};
pub use resolution::{Motion, Resolution};
pub use tonal::{Centre, Function, Key, KeyFit, Mode, Modulation};

#[derive(Clone, Copy, Debug)]
pub enum Segmentation<'a> {
    Variable,
    Quarters,
    /// Strictly increasing ticks including zero and the end of the document.
    Supplied(&'a [u64]),
}

#[derive(Clone, Copy, Debug)]
pub struct Options<'a> {
    pub segmentation: Segmentation<'a>,
    pub condition_on_key: bool,
    pub interpret_bass: bool,
    pub contextual_resolutions: bool,
}
impl Default for Options<'_> {
    fn default() -> Self {
        Self {
            segmentation: Segmentation::Variable,
            condition_on_key: true,
            interpret_bass: true,
            contextual_resolutions: true,
        }
    }
}

#[derive(Default, Debug, Serialize, PartialEq, Eq)]
pub struct Work {
    pub intervals: usize,
    pub spans: usize,
    pub truncated_starts: usize,
    pub templates: usize,
    pub pruned_templates: usize,
    pub transitions: usize,
    pub peak_states: usize,
    pub key_transitions: usize,
    pub edges: usize,
    pub triples: usize,
    pub skipped_predecessors: usize,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Analysis {
    pub version: u8,
    pub document: String,
    pub ppq: u16,
    pub global: Vec<KeyFit>,
    pub centres: Vec<Centre>,
    pub modulations: Vec<Modulation>,
    pub paths: Vec<ChordPath>,
    pub resolutions: Vec<Resolution>,
    pub work: Work,
}

pub fn analyze(t: &Timeline) -> Result<Analysis, &'static str> {
    analyze_with(t, Options::default())
}

const MAX_INTERVALS: usize = 16_384;
pub fn analyze_with(t: &Timeline, options: Options<'_>) -> Result<Analysis, &'static str> {
    let end = t.events().iter().map(|e| e.end).max().unwrap_or(0);
    let q = u64::from(t.ppq());
    let mut ticks = vec![0];
    for c in t.changes().iter().filter(|c| c.tick > 0 && c.tick < end) {
        if c.releases
            .iter()
            .copied()
            .chain(c.attacks.clone())
            .any(|i| {
                let e = &t.events()[i];
                e.channel != 9 && e.start < e.end
            })
        {
            ticks.push(c.tick);
        }
    }
    if end > 0 {
        ticks.push(end);
    }
    if ticks.len() > MAX_INTERVALS + 1 || t.events().len() > 50_000 {
        return Err("harmonic analysis budget exceeded");
    }
    let variable = matches!(options.segmentation, Segmentation::Variable);
    let grid = match options.segmentation {
        Segmentation::Variable => ticks.clone(),
        Segmentation::Quarters => {
            if end.div_ceil(q) > MAX_INTERVALS as u64 {
                return Err("quarter grid budget exceeded");
            }
            (0..end.div_ceil(q)).map(|i| i * q).chain([end]).collect()
        }
        Segmentation::Supplied(v) => {
            if v.len() > MAX_INTERVALS + 1
                || v.first() != Some(&0)
                || v.last() != Some(&end)
                || v.windows(2).any(|w| w[0] >= w[1])
            {
                return Err("invalid harmonic boundaries");
            }
            v.to_vec()
        }
    };
    let mut work = Work {
        intervals: ticks.len() - 1,
        ..Default::default()
    };
    let index = evidence::Index::new(t, end);
    let (global, centres, modulations) = tonal::decode(&index, &ticks, &mut work);
    let paths = chords::decode(&index, &grid, variable, options, &centres, &mut work);
    let resolutions = resolution::infer(t, &paths, options.contextual_resolutions, &mut work)?;
    Ok(Analysis {
        version: 1,
        document: t.document().into(),
        ppq: t.ppq(),
        global,
        centres,
        modulations,
        paths,
        resolutions,
        work,
    })
}
