//! Analytical representations over the same canonical events. Each
//! representation is a signature computed from engine claims plus an
//! equivalence relation; none of them sees the construction specification.
use crate::analysis;
use crate::corpus::{diffs, ratio_eq, Cadence, Property};
use crate::engine::{Body, Engine};
use crate::model::*;
use crate::theory::*;
use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Rep {
    /// V3 baseline: translation-invariant point set over all notes.
    Geometric,
    /// Same, melody part only.
    GeometricMelody,
    Literal,
    PitchClassHarmony,
    TriadHarmony,
    RomanNumerals,
    Functions,
    ChromaticIntervals,
    ScaleDegrees,
    DiatonicSteps,
    Contour,
    RhythmExact,
    RhythmRatio,
    SkeletonDegrees,
    SkeletonRhythm,
    AccompanimentFunction,
    AccompanimentFigureAware,
    PhraseFunction,
    Theme,
}
pub const REPS: [Rep; 19] = [
    Rep::Geometric,
    Rep::GeometricMelody,
    Rep::Literal,
    Rep::PitchClassHarmony,
    Rep::TriadHarmony,
    Rep::RomanNumerals,
    Rep::Functions,
    Rep::ChromaticIntervals,
    Rep::ScaleDegrees,
    Rep::DiatonicSteps,
    Rep::Contour,
    Rep::RhythmExact,
    Rep::RhythmRatio,
    Rep::SkeletonDegrees,
    Rep::SkeletonRhythm,
    Rep::AccompanimentFunction,
    Rep::AccompanimentFigureAware,
    Rep::PhraseFunction,
    Rep::Theme,
];

impl Rep {
    /// The musical property this representation is designed to detect.
    pub fn target(self) -> Property {
        match self {
            Rep::Geometric => Property::LiteralTransposed,
            Rep::Literal => Property::Literal,
            Rep::TriadHarmony => Property::HarmonyTriads,
            Rep::GeometricMelody => Property::MelodyChromatic,
            Rep::PitchClassHarmony => Property::HarmonyPcs,
            Rep::RomanNumerals => Property::HarmonyRoman,
            Rep::Functions => Property::HarmonyFunction,
            Rep::ChromaticIntervals => Property::MelodyChromatic,
            Rep::ScaleDegrees => Property::MelodyDegrees,
            Rep::DiatonicSteps => Property::MelodySteps,
            Rep::Contour => Property::MelodyContour,
            Rep::RhythmExact => Property::RhythmExact,
            Rep::RhythmRatio => Property::RhythmRatio,
            Rep::SkeletonDegrees => Property::SkeletonMelody,
            Rep::SkeletonRhythm => Property::SkeletonRhythm,
            Rep::AccompanimentFunction | Rep::AccompanimentFigureAware => Property::AccompanimentFunction,
            Rep::PhraseFunction => Property::PhraseFunction,
            Rep::Theme => Property::Theme,
        }
    }
    /// Which other analytical layers this representation needs.
    pub fn needs(self) -> &'static [&'static str] {
        match self {
            Rep::Geometric | Rep::Literal | Rep::GeometricMelody => &["notes"],
            Rep::ChromaticIntervals | Rep::Contour | Rep::RhythmExact | Rep::RhythmRatio => &["notes", "part roles"],
            Rep::PitchClassHarmony | Rep::TriadHarmony => &["notes", "meter"],
            Rep::RomanNumerals | Rep::Functions => &["notes", "meter", "key", "harmony"],
            Rep::ScaleDegrees | Rep::DiatonicSteps => &["notes", "part roles", "key", "spelling"],
            Rep::SkeletonDegrees | Rep::SkeletonRhythm | Rep::Theme => &["notes", "part roles", "meter", "key", "harmony", "reduction"],
            Rep::AccompanimentFunction => &["notes", "part roles", "meter", "accompaniment harmony"],
            Rep::AccompanimentFigureAware => &["notes", "part roles", "meter", "figure period", "accompaniment harmony"],
            Rep::PhraseFunction => &["notes", "part roles", "meter", "key", "harmony", "degrees", "cadence"],
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Sig {
    pub points: Vec<(Tick, i32)>,
    pub mel_points: Vec<(Tick, i32)>,
    pub literal: Vec<(Tick, Tick, u8, u16)>,
    pub pcs: Vec<u16>,
    pub triads: Vec<u16>,
    pub roman: Vec<Roman>,
    pub func: Vec<Func>,
    pub chromatic: Vec<i32>,
    pub degrees: Vec<u8>,
    pub steps: Vec<i32>,
    pub contour: Vec<i8>,
    pub rhythm: Vec<(Tick, Tick)>,
    pub iois: Vec<Tick>,
    pub skel_deg: Vec<u8>,
    pub skel_onsets: Vec<Tick>,
    pub accomp: (Vec<(u16, u8)>, Vec<Tick>),
    pub accomp_fig: (Vec<(u16, u8)>, Vec<Tick>),
    pub phrase: (i64, Cadence),
    pub key: Option<Key>,
    pub key_ambiguous: bool,
    pub key_alternatives: Vec<Key>,
}

pub fn signatures(e: &Engine) -> Sig {
    let s = &e.score;
    let all = s.sorted();
    let melody = analysis::melody_notes(s, &all);
    let points = all.iter().map(|n| (n.onset, n.pitch as i32)).collect();
    let mel_points = melody.iter().map(|n| (n.onset, n.pitch as i32)).collect();
    let mut literal: Vec<_> = all.iter().map(|n| (n.onset, n.dur, n.pitch, n.part.0)).collect();
    literal.sort();
    let harm = e.chord_segs("harmony");
    let pcs = crate::corpus::dedup(harm.iter().map(|h| h.1.label.mask()).collect());
    let triads = crate::corpus::dedup(harm.iter().map(|h| crate::corpus::triad_mask(h.1.label)).collect());
    let nums: Vec<(Roman, Func)> = e
        .store
        .of("numeral")
        .map(|c| match c.body {
            Body::Numeral { roman, func } => (roman, func),
            _ => unreachable!(),
        })
        .collect();
    let roman = crate::corpus::dedup(nums.iter().map(|x| x.0).collect());
    let func = crate::corpus::dedup(nums.iter().map(|x| x.1).collect());
    let degree_of = |id: NoteId| {
        e.store.of("degree").find_map(|c| match c.body {
            Body::Degree { note, degree, index, .. } if note == id => Some((degree, index)),
            _ => None,
        })
    };
    let chromatic = melody.windows(2).map(|w| w[1].pitch as i32 - w[0].pitch as i32).collect();
    let dd: Vec<(u8, i32)> = melody.iter().filter_map(|n| degree_of(n.id)).collect();
    let degrees = dd.iter().map(|x| x.0).collect();
    let steps = dd.windows(2).map(|w| w[1].1 - w[0].1).collect();
    let contour = melody.windows(2).map(|w| (w[1].pitch as i32 - w[0].pitch as i32).signum() as i8).collect();
    let t0 = melody.first().map(|n| n.onset).unwrap_or(0);
    let rhythm = melody.iter().map(|n| (n.onset - t0, n.dur)).collect();
    let end = s.end_tick();
    let bar = s.bar_ticks_at(0);
    let phrase_end = ((end + bar - 1) / bar) * bar;
    let mut ons: Vec<Tick> = melody.iter().map(|n| n.onset).collect();
    ons.push(phrase_end);
    let iois = diffs(&ons);
    let mut sk: Vec<(Tick, NoteId)> = e
        .store
        .of("skeleton")
        .filter_map(|c| match c.body {
            Body::Structural { note, beat } => Some((beat, note)),
            _ => None,
        })
        .collect();
    sk.sort();
    let skel_deg = sk.iter().filter_map(|(_, id)| degree_of(*id).map(|d| d.0)).collect();
    let skel_onsets = sk.iter().map(|x| x.0).collect();
    let accomp_of = |provider: &str| {
        let mut acc: Vec<((u16, u8), Tick)> = vec![];
        for (_, h) in e.chord_segs(provider) {
            let item = (h.label.mask(), h.bass_pc);
            match acc.last_mut() {
                Some((x, d)) if *x == item => *d += h.end - h.start,
                _ => acc.push((item, h.end - h.start)),
            }
        }
        (acc.iter().map(|x| x.0).collect::<Vec<_>>(), acc.iter().map(|x| x.1).collect::<Vec<_>>())
    };
    let phrase = e
        .store
        .of("phrase")
        .find_map(|c| match c.body {
            Body::Phrase { bars, cadence } => Some((bars, cadence)),
            _ => None,
        })
        .unwrap_or((0, Cadence::None));
    let kc = e.store.of("key").next();
    let (key, key_ambiguous, key_alternatives) = match kc.map(|c| &c.body) {
        Some(Body::Key { key, ambiguous, alternatives }) => (Some(*key), *ambiguous, alternatives.iter().map(|a| a.key).collect()),
        _ => (None, false, vec![]),
    };
    Sig {
        points,
        mel_points,
        literal,
        pcs,
        triads,
        roman,
        func,
        chromatic,
        degrees,
        steps,
        contour,
        rhythm,
        iois,
        skel_deg,
        skel_onsets,
        accomp: accomp_of("accompaniment"),
        accomp_fig: accomp_of("accompaniment_figure"),
        phrase,
        key,
        key_ambiguous,
        key_alternatives,
    }
}

pub const GEOMETRIC_THRESHOLD: f64 = 0.9;

pub fn equivalent(a: &Sig, b: &Sig, r: Rep) -> bool {
    match r {
        Rep::Geometric => analysis::translation_match(&a.points, &b.points) >= GEOMETRIC_THRESHOLD,
        Rep::GeometricMelody => analysis::translation_match(&a.mel_points, &b.mel_points) >= GEOMETRIC_THRESHOLD,
        Rep::Literal => a.literal == b.literal,
        Rep::PitchClassHarmony => a.pcs == b.pcs,
        Rep::TriadHarmony => a.triads == b.triads,
        Rep::RomanNumerals => a.roman == b.roman,
        Rep::Functions => a.func == b.func,
        Rep::ChromaticIntervals => a.chromatic == b.chromatic,
        Rep::ScaleDegrees => a.degrees == b.degrees,
        Rep::DiatonicSteps => a.steps == b.steps,
        Rep::Contour => a.contour == b.contour,
        Rep::RhythmExact => a.rhythm == b.rhythm,
        Rep::RhythmRatio => ratio_eq(&a.iois, &b.iois),
        Rep::SkeletonDegrees => a.skel_deg == b.skel_deg,
        Rep::SkeletonRhythm => a.skel_onsets == b.skel_onsets,
        Rep::AccompanimentFunction => a.accomp.0 == b.accomp.0 && ratio_eq(&a.accomp.1, &b.accomp.1),
        Rep::AccompanimentFigureAware => a.accomp_fig.0 == b.accomp_fig.0 && ratio_eq(&a.accomp_fig.1, &b.accomp_fig.1),
        Rep::PhraseFunction => a.phrase == b.phrase,
        Rep::Theme => a.skel_deg == b.skel_deg && ratio_eq(&diffs(&a.skel_onsets), &diffs(&b.skel_onsets)),
    }
}
