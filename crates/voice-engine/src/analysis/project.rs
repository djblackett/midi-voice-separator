//! Projection between the request's columnar snapshot, the M2 timeline and the
//! compact result types. Pure and allocation-bounded by the snapshot size.
use super::{dto::*, AnalysisError};
use crate::midi::{
    figures::Occurrence,
    harmony::{
        Bass, Candidate, Centre, Chord, ChordPath, Function, Key, KeyFit, Mode, Motion, Quality,
        Segment,
    },
    timeline::{Event, Timeline},
};

/// A timeline built from a snapshot, and the map from its canonical (sorted)
/// event indices back to positions in the request.
pub(super) struct Projected {
    pub timeline: Timeline,
    pub canonical_to_request: Vec<u32>,
}

impl Projected {
    pub fn build(s: &MusicSnapshotDto) -> Result<Self, AnalysisError> {
        let n = s.start_ticks.len();
        if n > MAX_NOTES {
            return Err(AnalysisError::Invalid(format!(
                "A snapshot may hold at most {MAX_NOTES} notes; this one has {n}."
            )));
        }
        if [
            s.end_ticks.len(),
            s.pitches.len(),
            s.velocities.len(),
            s.channels.len(),
            s.tracks.len(),
        ]
        .iter()
        .any(|&len| len != n)
        {
            return Err(AnalysisError::Invalid(
                "Every snapshot column must have the same length.".into(),
            ));
        }
        let events = (0..n)
            .map(|i| Event {
                id: i.to_string(),
                start: s.start_ticks[i],
                end: s.end_ticks[i],
                pitch: s.pitches[i],
                velocity: s.velocities[i],
                channel: s.channels[i],
                track: s.tracks[i],
            })
            .collect();
        let timeline = Timeline::new("snapshot", s.ppq, events, s.time_signatures.clone())
            .map_err(|reason| AnalysisError::Invalid(format!("Invalid snapshot: {reason}.")))?;
        let canonical_to_request = timeline
            .events()
            .iter()
            .map(|e| e.id.parse::<u32>().expect("ids are request positions"))
            .collect();
        Ok(Self {
            timeline,
            canonical_to_request,
        })
    }
}

pub(super) fn mapped(map: &[u32], canonical: usize) -> u32 {
    map[canonical]
}

fn quality_name(q: Quality) -> &'static str {
    match q {
        Quality::Major => "major",
        Quality::Minor => "minor",
        Quality::Diminished => "diminished",
        Quality::Augmented => "augmented",
        Quality::Sus4 => "sus4",
        Quality::Sus2 => "sus2",
        Quality::Dominant7 => "dominant7",
        Quality::Major7 => "major7",
        Quality::Minor7 => "minor7",
        Quality::HalfDiminished7 => "halfDiminished7",
        Quality::Diminished7 => "diminished7",
        Quality::Sixth => "sixth",
        Quality::Fifth => "fifth",
    }
}

pub(super) fn chord_dto(c: Chord) -> ChordDto {
    ChordDto {
        root: c.root % 12,
        quality: quality_name(c.quality),
    }
}

pub(super) fn key_dto(k: Key) -> KeyDto {
    KeyDto {
        tonic: k.0 % 12,
        mode: match k.1 {
            Mode::Major => "major",
            Mode::Minor => "minor",
        },
    }
}

pub(super) fn key_fit_dto(k: &KeyFit) -> KeyFitDto {
    KeyFitDto {
        key: k.key.map(key_dto),
        score: k.score,
        outside: k.outside,
        tonic_ticks: k.tonic_ticks,
        bass_ticks: k.bass_ticks,
    }
}

pub(super) fn centre_dto(c: &Centre) -> CentreDto {
    CentreDto {
        start: c.start,
        end: c.end,
        selected: key_fit_dto(&c.selected),
        ambiguous: c.ambiguous,
        alternatives: c.alternatives.iter().map(key_fit_dto).collect(),
    }
}

fn bass_dto(b: Bass) -> BassDto {
    match b {
        Bass::Inversion(index) => BassDto::Inversion { index },
        Bass::Pedal => BassDto::Pedal,
        Bass::Unknown => BassDto::Unknown,
    }
}

fn candidate_dto(c: &Candidate) -> CandidateDto {
    CandidateDto {
        chord: c.chord.map(chord_dto),
        support: c.support,
        contrary: c.contrary,
        missing: c.missing,
        bass: bass_dto(c.bass),
        lowest_reading: bass_dto(c.lowest_reading),
        fit: c.fit,
        bass_delta: c.bass_delta,
        key_delta: c.key_delta,
        value: c.fit + c.bass_delta + c.key_delta,
    }
}

fn function_dto(f: Function) -> FunctionDto {
    match f {
        Function::Tonic => FunctionDto::Tonic,
        Function::Predominant => FunctionDto::Predominant,
        Function::Dominant => FunctionDto::Dominant,
        Function::DeceptiveDominant => FunctionDto::DeceptiveDominant,
        Function::AppliedDominant { target } => FunctionDto::AppliedDominant { target },
    }
}

pub(super) fn segment_dto(s: &Segment, paths: &[ChordPath]) -> SegmentDto {
    let lowest_class = s
        .observed
        .lowest
        .iter()
        .enumerate()
        .filter(|(_, &ticks)| ticks > 0)
        .max_by_key(|&(class, &ticks)| (ticks, std::cmp::Reverse(class)))
        .map(|(class, _)| class as u8);
    let heard = s
        .observed
        .sounding
        .iter()
        .enumerate()
        .filter(|(_, &ticks)| ticks > 0)
        .fold(0u16, |mask, (class, _)| mask | (1 << class));
    let selected = candidate_dto(&s.selected);
    let margin = s
        .alternatives
        .first()
        .map(|rival| selected.value - (rival.fit + rival.bass_delta + rival.key_delta));
    let rival_paths = paths
        .iter()
        .skip(1)
        .map(|path| {
            let i = path.segments.partition_point(|x| x.end <= s.start);
            path.segments
                .get(i)
                .and_then(|x| x.selected.chord)
                .map(chord_dto)
        })
        .collect();
    SegmentDto {
        start: s.start,
        end: s.end,
        heard,
        lowest_class,
        pedal: s.observed.pedal,
        selected,
        ambiguous: s.ambiguous,
        margin,
        alternatives: s.alternatives.iter().map(candidate_dto).collect(),
        function: s.function.map(function_dto),
        delta: s.delta,
        rival_paths,
    }
}

pub(super) fn resolution_kind(kind: Motion) -> &'static str {
    match kind {
        Motion::Passing => "passing",
        Motion::Neighbour => "neighbour",
        Motion::Suspension => "suspension",
        Motion::Chromatic => "chromatic",
        Motion::Membership => "membership",
    }
}

pub(super) fn occurrence_dto(o: &Occurrence, map: &[u32]) -> OccurrenceDto {
    OccurrenceDto {
        notes: o.notes.iter().map(|&n| mapped(map, n)).collect(),
        start: o.start,
        end: o.end,
        meter: MeterDto {
            numerator: o.meter.0,
            denominator: o.meter.1,
            beat: o.meter.2,
            phase: [o.meter.3 .0, o.meter.3 .1],
        },
        offset: o.offset,
        transposition: o.transposition,
        pairs: o
            .pairs
            .iter()
            .map(|&(a, b)| [mapped(map, a), mapped(map, b)])
            .collect(),
    }
}
