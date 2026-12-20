//! Musician-seeded geometric point-set search on the existing pitched timeline.
use super::timeline::Timeline;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

const MAX_SEED: usize = 64;
const MAX_PROBES: usize = 4_000_000;
const MAX_WINDOW_NOTES: usize = 128;
const MAX_RESULTS: usize = 100;
const SCALES: &[f64] = &[1.0, 0.5, 2.0, 0.75, 1.5, 2.0 / 3.0, 4.0 / 3.0, 1.25];

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Variation {
    Exact,
    Transposed,
    Varied,
    Experimental,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Correspondence {
    pub source_id: String,
    pub target_id: String,
    pub onset_error_ticks: f64,
    pub duration_error_ticks: f64,
    pub pitch_error: i16,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PatternMatch {
    pub pairs: Vec<Correspondence>,
    pub missing_source_ids: Vec<String>,
    pub additional_note_ids: Vec<String>,
    pub additional_note_count: usize,
    pub start_tick: u64,
    pub end_tick: u64,
    pub transposition: i16,
    pub rhythmic_scale: f64,
    pub exact_structure: bool,
    pub coverage: f64,
    pub timing_fit: f64,
    pub duration_fit: f64,
    pub pitch_fit: f64,
    pub score: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PatternReport {
    pub algorithm: &'static str,
    pub seed_ids: Vec<String>,
    pub matches: Vec<PatternMatch>,
    pub short_seed: bool,
    pub limited: bool,
    pub hypotheses: usize,
    pub probes: usize,
}

struct Candidate {
    targets: Vec<usize>,
    result: PatternMatch,
}

struct Hypothesis {
    origin: f64,
    shift: i16,
    scale: f64,
    tolerance: f64,
}

impl Hypothesis {
    fn tick(&self, start: u64, source_start: u64) -> f64 {
        self.origin + (start - source_start) as f64 * self.scale
    }
}

/// Query a single pitch index and bounded onset window. Distinct observed IDs
/// are required, including when the seed has simultaneous repeated pitches.
struct Search<'a> {
    timeline: &'a Timeline,
    seed: HashSet<usize>,
    probes: usize,
}

impl Search<'_> {
    fn nearest(
        &mut self,
        pitch: i16,
        tick: f64,
        duration: f64,
        tolerance: f64,
        used: &[usize],
    ) -> Result<Option<usize>, &'static str> {
        self.probes += 1;
        if self.probes > MAX_PROBES {
            return Err("Pattern search exceeded its work budget. Try stricter variation.");
        }
        if !(0..=127).contains(&pitch) {
            return Ok(None);
        }
        let events = self.timeline.events();
        let indices = self.timeline.pitch_events(pitch as u8);
        let low = indices.partition_point(|&i| (events[i].start as f64) < tick - tolerance);
        let high = indices.partition_point(|&i| (events[i].start as f64) <= tick + tolerance);
        if high - low > MAX_WINDOW_NOTES {
            return Err("Too many simultaneous same-pitch notes to distinguish.");
        }
        Ok(indices[low..high]
            .iter()
            .copied()
            .filter(|i| !self.seed.contains(i) && !used.contains(i))
            .filter(|&i| tolerance > 0.0 || (events[i].end - events[i].start) as f64 == duration)
            .min_by(|&a, &b| {
                let cost = |i: usize| {
                    let note = &events[i];
                    (note.start as f64 - tick).abs()
                        + 0.25 * ((note.end - note.start) as f64 - duration).abs()
                };
                cost(a).total_cmp(&cost(b)).then(a.cmp(&b))
            }))
    }
}

fn rank(candidates: &mut Vec<Candidate>, limit: usize) -> bool {
    candidates.sort_by(|a, b| {
        b.result
            .score
            .total_cmp(&a.result.score)
            .then(b.result.exact_structure.cmp(&a.result.exact_structure))
            .then(a.result.start_tick.cmp(&b.result.start_tick))
            .then(a.targets.cmp(&b.targets))
    });
    let mut seen = HashSet::new();
    candidates.retain(|c| seen.insert(c.targets.clone()));
    let limited = candidates.len() > limit;
    candidates.truncate(limit);
    limited
}

/// The canonical seed events retain pitches, rhythm, contour, onset groups and
/// articulation in tick space. Velocity, routing and automatic voices are
/// incidental to the geometric transformation.
pub fn discover(
    timeline: &Timeline,
    seed_ids: &[String],
    variation: Variation,
    cancelled: &dyn Fn() -> bool,
) -> Result<PatternReport, &'static str> {
    if !(3..=MAX_SEED).contains(&seed_ids.len()) {
        return Err("Select between 3 and 64 pitched notes for a pattern search.");
    }
    let events = timeline.events();
    let mut seed: Vec<usize> = seed_ids
        .iter()
        .map(|id| timeline.index(id).ok_or("Unknown seed note."))
        .collect::<Result<_, _>>()?;
    seed.sort_unstable();
    let seed_set: HashSet<_> = seed.iter().copied().collect();
    if seed_set.len() != seed.len() || seed.iter().any(|&i| events[i].channel == 9) {
        return Err("Pattern seeds must contain distinct pitched notes.");
    }
    let source_start = events[seed[0]].start;
    let source_end = events[*seed.last().unwrap()].start;
    let short_seed = seed.len() < 5 || source_start == source_end;
    let varied = matches!(variation, Variation::Varied | Variation::Experimental)
        && seed.len() >= 4
        && source_start != source_end;
    let experimental = variation == Variation::Experimental && seed.len() >= 6 && varied;
    let scales = if varied { SCALES } else { &[1.0] };
    let tolerance = if varied {
        (f64::from(timeline.ppq()) / 16.0).max(1.0)
    } else {
        0.0
    };
    let anchor_source = seed[0];
    // Test the distant endpoint before evaluating the interior. This prunes
    // most hypotheses without traversing every selected event.
    let mut order = seed.clone();
    order.swap(1, seed.len() - 1);
    let mut search = Search {
        timeline,
        seed: seed_set,
        probes: 0,
    };
    let mut candidates = Vec::new();
    let mut limited = false;
    let mut hypotheses = 0;
    for (anchor, target) in events.iter().enumerate() {
        if cancelled() {
            return Err("Pattern search cancelled.");
        }
        if target.channel == 9 || search.seed.contains(&anchor) {
            continue;
        }
        let shift = i16::from(target.pitch) - i16::from(events[anchor_source].pitch);
        if variation == Variation::Exact && shift != 0 {
            continue;
        }
        for &scale in scales {
            hypotheses += 1;
            let hypothesis = Hypothesis {
                origin: target.start as f64,
                shift,
                scale,
                tolerance,
            };
            let mut used = vec![anchor];
            let mut mapping = vec![(anchor_source, anchor)];
            let mut missing = 0;
            let mut modified = 0;
            for &source in &order[1..] {
                let note = &events[source];
                let tick = hypothesis.tick(note.start, source_start);
                let length = (note.end - note.start) as f64 * scale;
                let pitch = i16::from(note.pitch) + shift;
                let mut found = search.nearest(pitch, tick, length, tolerance, &used)?;
                if found.is_none() && experimental && missing + modified == 0 {
                    // A single semitone substitution is a deliberately narrow
                    // experiment, not a general tonal transformation.
                    for offset in [-1, 1] {
                        if let Some(index) =
                            search.nearest(pitch + offset, tick, length, tolerance, &used)?
                        {
                            found = Some(index);
                            modified += 1;
                            break;
                        }
                    }
                }
                if let Some(index) = found {
                    used.push(index);
                    mapping.push((source, index));
                } else {
                    missing += 1;
                    if !experimental || missing + modified > 1 {
                        break;
                    }
                }
            }
            if mapping.len() + missing != seed.len()
                || missing + modified > usize::from(experimental)
            {
                continue;
            }
            mapping.sort_unstable();
            let result = evaluate(timeline, &seed, &mapping, &hypothesis, source_start);
            if (!varied && !result.exact_structure)
                || (varied && (result.duration_fit < 0.55 || result.score < 0.75))
            {
                continue;
            }
            used.sort_unstable();
            candidates.push(Candidate {
                targets: used,
                result,
            });
            if candidates.len() >= MAX_RESULTS * 3 {
                limited |= rank(&mut candidates, MAX_RESULTS * 2);
            }
        }
    }
    limited |= rank(&mut candidates, MAX_RESULTS);
    for candidate in &mut candidates {
        let result = &mut candidate.result;
        let start = events.partition_point(|n| n.start < result.start_tick);
        let end = events.partition_point(|n| n.start < result.end_tick);
        // These are surrounding observations, not inferred ornaments.
        for (i, note) in events.iter().enumerate().take(end).skip(start) {
            if candidate.targets.binary_search(&i).is_err() {
                result.additional_note_count += 1;
                if result.additional_note_ids.len() < MAX_WINDOW_NOTES {
                    result.additional_note_ids.push(note.id.clone());
                }
            }
        }
    }
    Ok(PatternReport {
        algorithm: "seeded-point-set-v1",
        seed_ids: seed.iter().map(|&i| events[i].id.clone()).collect(),
        matches: candidates.into_iter().map(|c| c.result).collect(),
        short_seed,
        limited,
        hypotheses,
        probes: search.probes,
    })
}

fn evaluate(
    timeline: &Timeline,
    seed: &[usize],
    mapping: &[(usize, usize)],
    hypothesis: &Hypothesis,
    source_start: u64,
) -> PatternMatch {
    let events = timeline.events();
    let pairs: Vec<_> = mapping
        .iter()
        .map(|&(s, t)| {
            let a = &events[s];
            let b = &events[t];
            Correspondence {
                source_id: a.id.clone(),
                target_id: b.id.clone(),
                onset_error_ticks: b.start as f64 - hypothesis.tick(a.start, source_start),
                duration_error_ticks: (b.end - b.start) as f64
                    - (a.end - a.start) as f64 * hypothesis.scale,
                pitch_error: i16::from(b.pitch) - i16::from(a.pitch) - hypothesis.shift,
            }
        })
        .collect();
    let count = pairs.len() as f64;
    let coverage = count / seed.len() as f64;
    let timing_fit = 1.0
        - pairs
            .iter()
            .map(|p| (p.onset_error_ticks.abs() / hypothesis.tolerance.max(1.0)).min(1.0))
            .sum::<f64>()
            / count;
    let duration_fit = 1.0
        - pairs
            .iter()
            .zip(mapping)
            .map(|(p, &(s, _))| {
                let expected = (events[s].end - events[s].start) as f64 * hypothesis.scale;
                (p.duration_error_ticks.abs() / expected.max(f64::from(timeline.ppq()) / 16.0))
                    .min(1.0)
            })
            .sum::<f64>()
            / count;
    let pitch_fit = pairs.iter().filter(|p| p.pitch_error == 0).count() as f64 / count;
    let exact_structure = coverage == 1.0
        && pairs.iter().all(|p| {
            p.onset_error_ticks == 0.0 && p.duration_error_ticks == 0.0 && p.pitch_error == 0
        });
    let score = coverage * (0.45 * pitch_fit + 0.35 * timing_fit + 0.20 * duration_fit);
    PatternMatch {
        pairs,
        missing_source_ids: seed
            .iter()
            .filter(|&&s| !mapping.iter().any(|&(source, _)| source == s))
            .map(|&i| events[i].id.clone())
            .collect(),
        additional_note_ids: vec![],
        additional_note_count: 0,
        start_tick: mapping.iter().map(|&(_, t)| events[t].start).min().unwrap(),
        end_tick: mapping.iter().map(|&(_, t)| events[t].end).max().unwrap(),
        transposition: hypothesis.shift,
        rhythmic_scale: hypothesis.scale,
        exact_structure,
        coverage,
        timing_fit,
        duration_fit,
        pitch_fit,
        score,
    }
}
