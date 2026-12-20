//! Original passages written for this study, controlled transformations, and
//! oracle signatures computed from the construction specification (never from
//! the realised notes). Every passage here was composed for this research and
//! is released with it; nothing is taken from a third-party source.
use crate::model::*;
use crate::theory::*;
use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum Texture {
    Block,
    Sustain,
    Alberti,
    Arpeggio,
    Waltz,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct MelNote {
    /// Degree index: 0 = tonic in the melody octave, 7 = tonic an octave higher.
    pub deg: i32,
    pub alter: i8,
    pub ticks: Tick,
    pub rest: bool,
    pub ornament: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ProgChord {
    pub roman: Roman,
    pub inversion: u8,
    pub ticks: Tick,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Passage {
    pub name: String,
    pub key: Key,
    pub num: u8,
    pub den: u8,
    pub melody: Vec<MelNote>,
    pub prog: Vec<ProgChord>,
    pub texture: Texture,
    /// Upper-structure inversion (0 = root on bottom of the right-hand chord).
    pub voicing: u8,
    pub spread: bool,
    pub melody_octave: i32,
}

fn beats_to_ticks(s: &str) -> Tick {
    let v: f64 = if let Some((a, b)) = s.split_once('/') {
        a.parse::<f64>().unwrap() / b.parse::<f64>().unwrap()
    } else {
        s.parse().unwrap()
    };
    (v * PPQ as f64).round() as Tick
}

pub fn parse_melody(s: &str) -> Vec<MelNote> {
    s.split_whitespace()
        .filter(|t| *t != "|")
        .map(|t| {
            let (p, d) = t.split_once(':').expect("token needs :beats");
            let ticks = beats_to_ticks(d);
            if p == "r" {
                return MelNote { deg: 0, alter: 0, ticks, rest: true, ornament: false };
            }
            let mut alter = 0;
            let mut chars = p.chars().peekable();
            while let Some(&c) = chars.peek() {
                match c {
                    '#' => alter += 1,
                    'b' => alter -= 1,
                    _ => break,
                }
                chars.next();
            }
            let digit = chars.next().unwrap().to_digit(10).unwrap() as i32;
            let mut deg = digit - 1;
            for c in chars {
                match c {
                    '\'' => deg += 7,
                    ',' => deg -= 7,
                    _ => panic!("bad melody token {t}"),
                }
            }
            MelNote { deg, alter, ticks, rest: false, ornament: false }
        })
        .collect()
}

pub fn parse_prog(s: &str) -> Vec<ProgChord> {
    s.split_whitespace()
        .filter(|t| *t != "|")
        .map(|t| {
            let (r, d) = t.split_once(':').unwrap();
            let (roman, inversion) = Roman::parse(r).unwrap_or_else(|| panic!("bad roman {r}"));
            ProgChord { roman, inversion, ticks: beats_to_ticks(d) }
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
fn passage(name: &str, tonic: &str, mode: Mode, num: u8, mel: &str, prog: &str, texture: Texture) -> Passage {
    let p = Passage {
        name: name.into(),
        key: Key::new(tonic, mode),
        num,
        den: 4,
        melody: parse_melody(mel),
        prog: parse_prog(prog),
        texture,
        voicing: 0,
        spread: false,
        melody_octave: 4,
    };
    let ml: Tick = p.melody.iter().map(|m| m.ticks).sum();
    let pl: Tick = p.prog.iter().map(|c| c.ticks).sum();
    assert_eq!(ml, pl, "{name}: melody and progression lengths differ");
    assert_eq!(ml % (PPQ * num as Tick), 0, "{name}: not whole bars");
    p
}

/// The eight base passages. Original compositions for this study.
pub fn base_passages() -> Vec<Passage> {
    use Mode::*;
    use Texture::*;
    vec![
        passage("P1-C-major-block", "C", Major, 4,
            "3:1 4:1/2 5:1/2 1':1 5:1 | 6:1 4:1 2:2 | 3:1 5:1 4:1 2:1 | 1:3 r:1",
            "I:4 | IV:2 V7:2 | I6:2 V7:2 | I:4", Block),
        passage("P2-G-major-waltz", "G", Major, 3,
            "5:2 3:1 | 4:1 5:1 6:1 | 5:2 4:1 | 3:3 | 2:2 3:1 | 4:1 3:1 2:1 | 3:1 2:1 7,:1 | 1:3",
            "I:3 | IV:3 | V7:3 | I:3 | ii:3 | V7:3 | I64:1 V7:2 | I:3", Waltz),
        passage("P3-A-minor-alberti", "A", Minor, 4,
            "1:1 2:1/2 3:1/2 4:1 6:1 | 5:1 4:1 3:2 | 6:2 4:2 | 3:1 2:1 #7,:2",
            "i:2 iv:2 | V:1 V7:1 i:2 | VI:2 iv:2 | i6:1 V:3", Alberti),
        passage("P4-F-major-arpeggio", "F", Major, 4,
            "5:3/2 6:1/2 5:1 3:1 | 1':1 7:1/2 6:1/2 5:2 | 6:1 4:1 2:3/2 3:1/2 | 1:3 r:1",
            "I:4 | I:1 V6:1 I:2 | ii:1 IV:1 V7:2 | I:4", Arpeggio),
        passage("P5-D-minor-waltz", "D", Minor, 3,
            "5:1 6:1 5:1 | 3:2 1:1 | 4:1 3:1 2:1 | #7,:3 | 1:1 2:1 3:1 | 4:2 6:1 | 5:1 4:1 #7,:1 | 1:3",
            "i:3 | i:3 | iv:1 iio6:2 | V:3 | i:3 | iv:3 | i64:1 V7:2 | i:3", Waltz),
        passage("P6-Bb-major-hymn", "Bb", Major, 4,
            "1:1 2:1 3:1 1:1 | 4:1 3:1 2:2 | 3:1 4:1 5:1 6:1 | 5:4",
            "I:1 V6:1 I:1 I6:1 | IV:1 I6:1 V:2 | I6:1 IV:1 I64:1 vi:1 | V:4", Sustain),
        passage("P7-E-minor-arpeggio", "E", Minor, 4,
            "5:1 3:1 1:1 5,:1 | 6,:1 1:1 #7,:2 | 1:1/2 2:1/2 3:1 4:1/2 3:1/2 2:1 | 1:4",
            "i:4 | VI:2 V:2 | i:2 iv:1 V:1 | i:4", Arpeggio),
        passage("P8-D-major-leaps", "D", Major, 4,
            "1:1 5:1 3':1 1':1 | 7:1 5:1 2':2 | 1':1 6:1 4:1 2:1 | 1:2 r:2",
            "I:4 | V:4 | I:1 vi:1 IV:1 V7:1 | I:4", Block),
    ]
}

/// Hand-written alternative harmonisations (same melody), in passage order.
pub fn reharmonisations() -> Vec<&'static str> {
    vec![
        "vi:2 IV:2 | ii:2 V:2 | iii:2 IV:1 V:1 | I:4",
        "iii:3 | ii7:3 | V:3 | vi:3 | V7:3 | IV:3 | vi:1 V:2 | I:3",
        "VI:2 iio:2 | III:1 VII:1 VI:2 | iio:2 VII:2 | VI:1 V:3",
        "iii:2 I:2 | IV:2 V:2 | vi:1 IV:1 ii:1 V7:1 | I:4",
        "III:3 | VI:3 | iio:3 | V7:3 | VI:3 | iio6:3 | III:1 V:2 | i:3",
        "vi:1 ii:1 iii:1 vi:1 | ii:1 vi:1 ii:2 | vi:1 IV:1 I:1 ii:1 | V:4",
        "III:2 i6:2 | iv:1 VI:1 V7:2 | VI:1 III:1 iv:1 V7:1 | i:4",
        "I:2 vi:2 | iii:2 V:2 | vi:2 ii:1 V7:1 | I:4",
    ]
}

// ---------------------------------------------------------------- realisation

pub struct Realised {
    pub score: Score,
    pub melody: PartId,
    pub accomp: PartId,
    pub bass: PartId,
}

fn place_near(pc: u8, target: i32) -> u8 {
    let mut best = 0;
    let mut bd = i32::MAX;
    for p in 0..128 {
        if p % 12 == pc as i32 && (p - target).abs() < bd {
            bd = (p - target).abs();
            best = p;
        }
    }
    best as u8
}

/// Upper-structure chord voicing, spelled, ascending, starting at or above `floor`.
fn voice_chord(tones: &[Spelling], voicing: u8, spread: bool, floor: u8) -> Vec<(u8, Spelling)> {
    // three upper voices from the chord tones (sevenths keep root, 3rd, 7th + 5th).
    let mut order: Vec<Spelling> = if tones.len() >= 4 { vec![tones[0], tones[1], tones[3]] } else { tones.to_vec() };
    let k = voicing as usize % order.len();
    order.rotate_left(k);
    let mut out = vec![];
    let mut last = floor as i32 - 1;
    for (i, s) in order.iter().enumerate() {
        let mut p = s.pc() as i32;
        while p <= last {
            p += 12;
        }
        if spread && i == 1 {
            p += 12; // open position: middle voice up an octave
        }
        out.push((p as u8, *s));
        last = p;
    }
    out.sort();
    out
}

pub fn realise(p: &Passage) -> Realised {
    let mut s = Score::new(
        &[("melody", Some(Role::Melody)), ("accompaniment", Some(Role::Accompaniment)), ("bass", Some(Role::Bass))],
        p.num,
        p.den,
        500_000,
    );
    let (melody, accomp, bass) = (PartId(0), PartId(1), PartId(2));
    let mut t = 0;
    for m in &p.melody {
        if !m.rest {
            let pitch = p.key.degree_pitch(m.deg, m.alter, p.melody_octave);
            let sp = p.key.degree_spelling(m.deg, m.alter);
            s.add(t, m.ticks, pitch, melody, Some(sp));
        }
        t += m.ticks;
    }
    let beat = PPQ;
    let mut t = 0;
    for c in &p.prog {
        let tones = c.roman.spelled_tones(p.key);
        let bass_sp = tones[c.inversion as usize % tones.len()];
        let bp = place_near(bass_sp.pc(), 45);
        s.add(t, c.ticks, bp, bass, Some(bass_sp));
        let chord = voice_chord(&tones, p.voicing, p.spread, 55);
        let nbeats = (c.ticks / beat).max(1);
        let unit = c.ticks / nbeats;
        for b in 0..nbeats {
            let bt = t + b * unit;
            let bar_beat = (bt / beat) % p.num as Tick;
            match p.texture {
                Texture::Block => {
                    for (pi, sp) in &chord {
                        s.add(bt, unit, *pi, accomp, Some(*sp));
                    }
                }
                Texture::Sustain => {
                    if b == 0 {
                        for (pi, sp) in &chord {
                            s.add(bt, c.ticks, *pi, accomp, Some(*sp));
                        }
                    }
                }
                Texture::Waltz => {
                    if bar_beat != 0 {
                        for (pi, sp) in &chord {
                            s.add(bt, unit, *pi, accomp, Some(*sp));
                        }
                    }
                }
                Texture::Alberti | Texture::Arpeggio => {
                    let idx: [usize; 4] = if p.texture == Texture::Alberti { [0, 2, 1, 2] } else { [0, 1, 2, 1] };
                    let e = unit / 2;
                    for h in 0..2 {
                        let i0 = idx[(2 * (b as usize % 2) + h) % 4].min(chord.len() - 1);
                        let (pi, sp) = chord[i0];
                        s.add(bt + h as Tick * e, e, pi, accomp, Some(sp));
                    }
                }
            }
        }
        t += c.ticks;
    }
    Realised { score: s, melody, accomp, bass }
}

// ---------------------------------------------------------------- transformations

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Transform {
    Identity,
    Revoice,
    BassInversion,
    Transpose,
    ModalMutation,
    DiatonicSequence,
    Ornament,
    Texture,
    Reharmonise,
    FunctionSubstitute,
    Augment,
    RhythmVariant,
    ContourKeep,
    NewMelody,
    CadenceChange,
}
pub const TRANSFORMS: [Transform; 15] = [
    Transform::Identity,
    Transform::Revoice,
    Transform::BassInversion,
    Transform::Transpose,
    Transform::ModalMutation,
    Transform::DiatonicSequence,
    Transform::Ornament,
    Transform::Texture,
    Transform::Reharmonise,
    Transform::FunctionSubstitute,
    Transform::Augment,
    Transform::RhythmVariant,
    Transform::ContourKeep,
    Transform::NewMelody,
    Transform::CadenceChange,
];

fn diatonic_quality(mode: Mode, degree: u8) -> Quality {
    let maj = [Quality::Maj, Quality::Min, Quality::Min, Quality::Maj, Quality::Maj, Quality::Min, Quality::Dim];
    let min = [Quality::Min, Quality::Dim, Quality::Maj, Quality::Min, Quality::Maj, Quality::Maj, Quality::Dim];
    if mode == Mode::Major { maj[degree as usize] } else { min[degree as usize] }
}

fn sevenths_of(mode: Mode, degree: u8, q: Quality) -> Quality {
    // keep "is a seventh chord" while re-deriving the quality for a new mode/degree.
    let seventh = matches!(q, Quality::Dom7 | Quality::Maj7 | Quality::Min7 | Quality::HalfDim7 | Quality::Dim7);
    let t = if degree == 4 { Quality::Maj } else { diatonic_quality(mode, degree) };
    if !seventh {
        return t;
    }
    match (degree, t) {
        (4, _) => Quality::Dom7,
        (_, Quality::Maj) if (mode == Mode::Major && degree == 0) || degree == 3 && mode == Mode::Major => Quality::Maj7,
        (_, Quality::Maj) => Quality::Maj7,
        (_, Quality::Min) => Quality::Min7,
        (_, Quality::Dim) => Quality::HalfDim7,
        _ => q,
    }
}

pub fn apply(p: &Passage, t: Transform, index: usize) -> Passage {
    let mut q = p.clone();
    q.name = format!("{}~{:?}", p.name, t);
    match t {
        Transform::Identity => {}
        Transform::Revoice => {
            q.voicing = (p.voicing + 1) % 3;
            q.spread = !p.spread;
        }
        Transform::BassInversion => {
            let last = q.prog.len() - 1;
            for (i, c) in q.prog.iter_mut().enumerate() {
                if i != last && i != 0 {
                    c.inversion = if c.inversion == 0 { 1 } else { 0 };
                }
            }
        }
        Transform::Transpose => {
            let up = Spelling::new((p.key.tonic.letter + 3) % 7, 0); // a fourth up by letter
            let target = (p.key.tonic_pc() + 5) % 12;
            let alter = {
                let mut a = target as i32 - LETTER_PC[up.letter as usize];
                a = a.rem_euclid(12);
                if a > 6 { a - 12 } else { a }
            };
            q.key = Key { tonic: Spelling::new(up.letter, alter as i8), mode: p.key.mode };
            if q.key.tonic_pc() >= 8 {
                q.melody_octave = p.melody_octave - 1;
            }
        }
        Transform::ModalMutation => {
            let to = if p.key.mode == Mode::Major { Mode::Minor } else { Mode::Major };
            q.key = Key { tonic: p.key.tonic, mode: to };
            for m in q.melody.iter_mut() {
                let d = m.deg.rem_euclid(7);
                // leading tone stays a leading tone; other alterations dropped.
                m.alter = if d == 6 && to == Mode::Minor && p.key.mode == Mode::Major { 1 } else { 0 };
                if d == 6 && to == Mode::Major {
                    m.alter = 0;
                }
            }
            for c in q.prog.iter_mut() {
                let d = c.roman.degree;
                c.roman.quality = sevenths_of(to, d, c.roman.quality);
                c.roman.alter = if to == Mode::Minor && d == 6 { 1 } else { 0 };
            }
        }
        Transform::DiatonicSequence => {
            for m in q.melody.iter_mut() {
                m.deg += 1;
                m.alter = 0;
            }
            for c in q.prog.iter_mut() {
                let d = (c.roman.degree + 1) % 7;
                c.roman.degree = d;
                c.roman.alter = 0;
                let seventh = c.roman.quality != c.roman.quality.triad();
                let base = diatonic_quality(p.key.mode, d);
                c.roman.quality = if seventh {
                    match base {
                        Quality::Maj => if d == 4 { Quality::Dom7 } else { Quality::Maj7 },
                        Quality::Min => Quality::Min7,
                        _ => Quality::HalfDim7,
                    }
                } else {
                    base
                };
            }
        }
        Transform::Ornament => {
            let mel = p.melody.clone();
            let mut out = vec![];
            let half = PPQ / 2;
            let mut t = 0;
            let mut k = 0;
            for (i, m) in mel.iter().enumerate() {
                let next = mel.get(i + 1).filter(|n| !n.rest);
                let on_beat = t % PPQ == 0;
                if !m.rest && on_beat && m.ticks >= PPQ && next.is_some() {
                    let n = next.unwrap();
                    let step = n.deg - m.deg;
                    k += 1;
                    if k % 2 == 1 {
                        if step.abs() == 2 {
                            // passing tone at the end of the note
                            out.push(MelNote { ticks: m.ticks - half, ..m.clone() });
                            out.push(MelNote { deg: m.deg + step.signum(), alter: 0, ticks: half, rest: false, ornament: true });
                        } else if step.abs() <= 1 {
                            out.push(MelNote { ticks: m.ticks - half, ..m.clone() });
                            out.push(MelNote { deg: m.deg + 1, alter: 0, ticks: half, rest: false, ornament: true });
                        } else {
                            // accented appoggiatura from above
                            out.push(MelNote { deg: m.deg + 1, alter: 0, ticks: half, rest: false, ornament: true });
                            out.push(MelNote { ticks: m.ticks - half, ..m.clone() });
                        }
                        t += m.ticks;
                        continue;
                    }
                }
                out.push(m.clone());
                t += m.ticks;
            }
            q.melody = out;
        }
        Transform::Texture => {
            q.texture = match p.texture {
                Texture::Block => Texture::Alberti,
                Texture::Alberti => Texture::Arpeggio,
                Texture::Arpeggio => Texture::Block,
                Texture::Waltz => Texture::Arpeggio,
                Texture::Sustain => Texture::Alberti,
            };
        }
        Transform::Reharmonise => {
            q.prog = parse_prog(reharmonisations()[index]);
        }
        Transform::FunctionSubstitute => {
            let last = q.prog.len() - 1;
            for (i, c) in q.prog.iter_mut().enumerate() {
                if i == 0 || i == last {
                    continue;
                }
                let r = c.roman;
                let mode = p.key.mode;
                let new = match (mode, r.degree, r.quality.triad()) {
                    (Mode::Major, 0, _) => Some(5),
                    (Mode::Major, 5, _) => Some(0),
                    (Mode::Major, 3, _) => Some(1),
                    (Mode::Major, 1, _) => Some(3),
                    (Mode::Minor, 0, _) => Some(5),
                    (Mode::Minor, 5, _) => Some(0),
                    (Mode::Minor, 3, _) => Some(1),
                    (Mode::Minor, 1, _) => Some(3),
                    _ => None,
                };
                if let Some(d) = new {
                    c.roman = Roman { degree: d, alter: 0, quality: diatonic_quality(mode, d) };
                    c.inversion = 0;
                }
            }
        }
        Transform::Augment => {
            for m in q.melody.iter_mut() {
                m.ticks *= 2;
            }
            for c in q.prog.iter_mut() {
                c.ticks *= 2;
            }
        }
        Transform::RhythmVariant => {
            let mut t = 0;
            let mut i = 0;
            while i + 1 < q.melody.len() {
                let (a, b) = (q.melody[i].clone(), q.melody[i + 1].clone());
                let bar = PPQ * p.num as Tick;
                let pos = t % bar;
                if !a.rest && !b.rest && a.ticks == PPQ / 2 && b.ticks == PPQ / 2 && t % PPQ == 0 {
                    q.melody[i].ticks = 3 * PPQ / 4;
                    q.melody[i + 1].ticks = PPQ / 4;
                    t += PPQ;
                    i += 2;
                    continue;
                }
                if !a.rest && !b.rest && a.ticks == PPQ && b.ticks == PPQ && (pos == 0 || (p.num == 4 && pos == 2 * PPQ)) {
                    q.melody[i].ticks = 3 * PPQ / 2;
                    q.melody[i + 1].ticks = PPQ / 2;
                    t += 2 * PPQ;
                    i += 2;
                    continue;
                }
                t += a.ticks;
                i += 1;
            }
        }
        Transform::ContourKeep => {
            let mut prev_old: Option<i32> = None;
            let mut prev_new = 0;
            for m in q.melody.iter_mut().filter(|m| !m.rest) {
                let new = match prev_old {
                    None => m.deg,
                    Some(po) => {
                        let iv = m.deg - po;
                        let mag = match iv.abs() {
                            0 => 0,
                            1 => 2,
                            2 => 1,
                            x => x + 1,
                        };
                        prev_new + iv.signum() * mag
                    }
                };
                prev_old = Some(m.deg);
                m.deg = new;
                m.alter = 0;
                prev_new = new;
            }
        }
        Transform::NewMelody => {
            // Chord-tone melody, one note per beat, final note copied so that the
            // cadence is unchanged.
            let final_note = p.melody.iter().rev().find(|m| !m.rest).cloned().unwrap();
            let total: Tick = p.melody.iter().map(|m| m.ticks).sum();
            let last_start = total - p.prog.last().unwrap().ticks;
            let mut out = vec![];
            let mut prev = final_note.deg.rem_euclid(7) + 2;
            let mut dir = 1;
            let mut t = 0;
            let mut beat_no = 0usize;
            for c in &p.prog {
                let tones: Vec<i32> = c.roman.spelled_tones(p.key).iter().map(|s| p.key.degree_of_spelling(*s).0 as i32).collect();
                let mut ct = 0;
                while ct < c.ticks && t < last_start {
                    let step = |dir: i32| (1..=4).map(|k| prev + dir * k).find(|d| tones.contains(&d.rem_euclid(7)));
                    let mut cand = step(dir).unwrap_or(prev);
                    if !(-1..=9).contains(&cand) {
                        dir = -dir;
                        cand = step(dir).unwrap_or(prev);
                    }
                    out.push(MelNote { deg: cand, alter: 0, ticks: PPQ, rest: false, ornament: false });
                    prev = cand;
                    beat_no += 1;
                    if (index + beat_no) % 3 == 0 {
                        dir = -dir;
                    }
                    ct += PPQ;
                    t += PPQ;
                }
            }
            let used: Tick = out.iter().map(|m| m.ticks).sum();
            let mut fin = final_note.clone();
            fin.ticks = total - used;
            out.push(fin);
            q.melody = out;
        }
        Transform::CadenceChange => {
            let last = q.prog.len() - 1;
            let mode = p.key.mode;
            let fin = q.prog[last].roman;
            if fin.degree == 0 {
                q.prog[last].roman = Roman { degree: 4, alter: 0, quality: Quality::Maj };
                if let Some(m) = q.melody.iter_mut().rev().find(|m| !m.rest) {
                    m.deg += 1;
                    m.alter = 0;
                }
            } else {
                q.prog[last].roman = Roman { degree: 0, alter: 0, quality: diatonic_quality(mode, 0) };
                q.prog[last].inversion = 0;
                if let Some(m) = q.melody.iter_mut().rev().find(|m| !m.rest) {
                    m.deg = if m.deg.rem_euclid(7) == 6 { m.deg + 1 } else { m.deg - m.deg.rem_euclid(7) };
                    m.alter = 0;
                }
            }
        }
    }
    q
}

// ---------------------------------------------------------------- oracle signatures

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Property {
    Literal,
    LiteralTransposed,
    HarmonyTriads,
    HarmonyPcs,
    HarmonyRoman,
    HarmonyFunction,
    MelodyChromatic,
    MelodyDegrees,
    MelodySteps,
    MelodyContour,
    RhythmExact,
    RhythmRatio,
    SkeletonMelody,
    SkeletonRhythm,
    AccompanimentFunction,
    PhraseFunction,
    Theme,
}
pub const PROPERTIES: [Property; 17] = [
    Property::Literal,
    Property::LiteralTransposed,
    Property::HarmonyTriads,
    Property::HarmonyPcs,
    Property::HarmonyRoman,
    Property::HarmonyFunction,
    Property::MelodyChromatic,
    Property::MelodyDegrees,
    Property::MelodySteps,
    Property::MelodyContour,
    Property::RhythmExact,
    Property::RhythmRatio,
    Property::SkeletonMelody,
    Property::SkeletonRhythm,
    Property::AccompanimentFunction,
    Property::PhraseFunction,
    Property::Theme,
];

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Cadence {
    Authentic,
    Imperfect,
    Half,
    Deceptive,
    Plagal,
    None,
}

pub fn dedup<T: PartialEq + Clone>(v: Vec<T>) -> Vec<T> {
    let mut out: Vec<T> = vec![];
    for x in v {
        if out.last() != Some(&x) {
            out.push(x);
        }
    }
    out
}

/// Ratio-normalised list: each value multiplied by the other list's total, so
/// equal lists compare by exact integer equality.
pub fn ratio_eq(a: &[Tick], b: &[Tick]) -> bool {
    let (sa, sb): (Tick, Tick) = (a.iter().sum(), b.iter().sum());
    a.len() == b.len() && sa > 0 && sb > 0 && a.iter().zip(b).all(|(x, y)| x * sb == y * sa)
}

pub fn classify_cadence(key: Key, penult: Option<(Roman, u8)>, last: (Roman, u8), mel_last_deg: Option<u8>) -> Cadence {
    let f = |r: Roman| function_of(key, r);
    let (lr, linv) = last;
    match (penult.map(|(r, i)| (f(r), r.degree, i)), f(lr), lr.degree) {
        (_, Func::Dominant, 4) => Cadence::Half,
        (Some((Func::Dominant, 4, _)), Func::Tonic, 0) => {
            if linv == 0 && mel_last_deg == Some(0) { Cadence::Authentic } else { Cadence::Imperfect }
        }
        (Some((Func::Dominant, 4, _)), Func::Tonic, 5) => Cadence::Deceptive,
        (Some((Func::Predominant, 3, _)), Func::Tonic, 0) => Cadence::Plagal,
        _ => Cadence::None,
    }
}

/// Oracle signatures from the construction spec. These encode what the
/// transformation *meant* to preserve, independently of any analyser.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Oracle {
    pub literal: Vec<(Tick, Tick, u8, u16)>,
    pub literal_t: Vec<(Tick, Tick, i32, u16)>,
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
    pub phrase: (i64, Cadence),
}

impl Oracle {
    pub fn equal(&self, o: &Oracle, p: Property) -> bool {
        match p {
            Property::Literal => self.literal == o.literal,
            Property::LiteralTransposed => self.literal_t == o.literal_t,
            Property::HarmonyTriads => self.triads == o.triads,
            Property::HarmonyPcs => self.pcs == o.pcs,
            Property::HarmonyRoman => self.roman == o.roman,
            Property::HarmonyFunction => self.func == o.func,
            Property::MelodyChromatic => self.chromatic == o.chromatic,
            Property::MelodyDegrees => self.degrees == o.degrees,
            Property::MelodySteps => self.steps == o.steps,
            Property::MelodyContour => self.contour == o.contour,
            Property::RhythmExact => self.rhythm == o.rhythm,
            Property::RhythmRatio => ratio_eq(&self.iois, &o.iois),
            Property::SkeletonMelody => self.skel_deg == o.skel_deg,
            Property::SkeletonRhythm => self.skel_onsets == o.skel_onsets,
            Property::AccompanimentFunction => self.accomp.0 == o.accomp.0 && ratio_eq(&self.accomp.1, &o.accomp.1),
            Property::PhraseFunction => self.phrase == o.phrase,
            Property::Theme => self.skel_deg == o.skel_deg && ratio_eq(&diffs(&self.skel_onsets), &diffs(&o.skel_onsets)),
        }
    }
}

pub fn diffs(v: &[Tick]) -> Vec<Tick> {
    v.windows(2).map(|w| w[1] - w[0]).collect()
}

/// Spec-level reduction: one structural note per beat that has an attacked
/// chord tone of the *specified* chord. Ornament-marked notes are never structural.
pub fn spec_skeleton(p: &Passage) -> (Vec<u8>, Vec<Tick>) {
    let mut chords = vec![];
    let mut t = 0;
    for c in &p.prog {
        chords.push((t, t + c.ticks, c.roman.chord(p.key).mask()));
        t += c.ticks;
    }
    let mut notes = vec![];
    let mut t = 0;
    for m in &p.melody {
        if !m.rest {
            notes.push((t, m.clone()));
        }
        t += m.ticks;
    }
    let mut degs = vec![];
    let mut ons = vec![];
    let end = t;
    let mut b = 0;
    while b < end {
        let mask = chords.iter().find(|(s, e, _)| *s <= b && b < *e).map(|c| c.2).unwrap_or(0);
        let in_beat: Vec<&(Tick, MelNote)> = notes.iter().filter(|(on, _)| *on >= b && *on < b + PPQ).collect();
        let pick = in_beat.iter().find(|(_, m)| {
            !m.ornament && mask_contains(mask, p.key.degree_spelling(m.deg, m.alter).pc())
        }).or_else(|| in_beat.iter().find(|(_, m)| !m.ornament));
        if let Some((_, m)) = pick {
            let d = m.deg.rem_euclid(7) as u8;
            degs.push(d);
            ons.push(b);
        }
        b += PPQ;
    }
    (degs, ons)
}

pub fn oracle(p: &Passage) -> Oracle {
    let r = realise(p);
    let mut literal: Vec<(Tick, Tick, u8, u16)> = r.score.notes.values().map(|n| (n.onset, n.dur, n.pitch, n.part.0)).collect();
    literal.sort();
    let mel: Vec<(Tick, &MelNote)> = {
        let mut t = 0;
        let mut v = vec![];
        for m in &p.melody {
            if !m.rest {
                v.push((t, m));
            }
            t += m.ticks;
        }
        v
    };
    let pitches: Vec<i32> = mel.iter().map(|(_, m)| p.key.degree_pitch(m.deg, m.alter, p.melody_octave) as i32).collect();
    let chromatic = pitches.windows(2).map(|w| w[1] - w[0]).collect();
    let degrees = mel.iter().map(|(_, m)| m.deg.rem_euclid(7) as u8).collect();
    let steps = mel.windows(2).map(|w| w[1].1.deg - w[0].1.deg).collect();
    let contour = pitches.windows(2).map(|w| (w[1] - w[0]).signum() as i8).collect();
    let t0 = mel.first().map(|x| x.0).unwrap_or(0);
    let rhythm = mel.iter().map(|(t, m)| (t - t0, m.ticks)).collect();
    let mut onsets: Vec<Tick> = mel.iter().map(|x| x.0).collect();
    let total: Tick = p.melody.iter().map(|m| m.ticks).sum();
    onsets.push(total);
    let iois = diffs(&onsets);
    let (skel_deg, skel_onsets) = spec_skeleton(p);
    let pcs = dedup(p.prog.iter().map(|c| c.roman.chord(p.key).mask()).collect());
    let triads = dedup(p.prog.iter().map(|c| triad_mask(c.roman.chord(p.key))).collect());
    let literal_t = translate_normal(&literal);
    let roman = dedup(p.prog.iter().map(|c| c.roman).collect());
    let func = dedup(p.prog.iter().map(|c| function_of(p.key, c.roman)).collect());
    // accompaniment function: (chord, bass pc) with merged durations
    let mut acc: Vec<((u16, u8), Tick)> = vec![];
    for c in &p.prog {
        let tones = c.roman.spelled_tones(p.key);
        let item = (c.roman.chord(p.key).mask(), tones[c.inversion as usize % tones.len()].pc());
        match acc.last_mut() {
            Some((x, d)) if *x == item => *d += c.ticks,
            _ => acc.push((item, c.ticks)),
        }
    }
    let n = p.prog.len();
    let mel_last = mel.last().map(|(_, m)| m.deg.rem_euclid(7) as u8);
    let cad = classify_cadence(
        p.key,
        if n >= 2 { Some((p.prog[n - 2].roman, p.prog[n - 2].inversion)) } else { None },
        (p.prog[n - 1].roman, p.prog[n - 1].inversion),
        mel_last,
    );
    let bars = total / (PPQ * p.num as Tick);
    Oracle {
        literal,
        literal_t,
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
        accomp: (acc.iter().map(|x| x.0).collect(), acc.iter().map(|x| x.1).collect()),
        phrase: (bars, cad),
    }
}

/// First half of a passage (in whole bars) as its own passage, for motif-level tests.
pub fn head(p: &Passage) -> Passage {
    let total: Tick = p.melody.iter().map(|m| m.ticks).sum();
    let bars = total / (PPQ * p.num as Tick);
    let cut = (bars / 2).max(1) * PPQ * p.num as Tick;
    let mut q = p.clone();
    q.name = format!("{}[head]", p.name);
    let mut t = 0;
    q.melody = p
        .melody
        .iter()
        .filter_map(|m| {
            let s = t;
            t += m.ticks;
            (s < cut).then(|| MelNote { ticks: m.ticks.min(cut - s), ..m.clone() })
        })
        .collect();
    let mut t = 0;
    q.prog = p
        .prog
        .iter()
        .filter_map(|c| {
            let s = t;
            t += c.ticks;
            (s < cut).then(|| ProgChord { ticks: c.ticks.min(cut - s), ..c.clone() })
        })
        .collect();
    q
}

pub fn triad_mask(c: ChordLabel) -> u16 {
    ChordLabel { root: c.root, quality: c.quality.triad() }.mask()
}

/// Literal note list made invariant to a common time and pitch translation.
pub fn translate_normal(l: &[(Tick, Tick, u8, u16)]) -> Vec<(Tick, Tick, i32, u16)> {
    let t0 = l.iter().map(|x| x.0).min().unwrap_or(0);
    let p0 = l.iter().map(|x| x.2 as i32).min().unwrap_or(0);
    let mut v: Vec<_> = l.iter().map(|x| (x.0 - t0, x.1, x.2 as i32 - p0, x.3)).collect();
    v.sort();
    v
}
