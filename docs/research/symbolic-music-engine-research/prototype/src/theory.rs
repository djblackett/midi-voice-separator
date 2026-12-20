//! Pitch, spelling, key, chord and Roman-numeral vocabulary.
//!
//! Everything in this module is *vocabulary*, not inference: it defines what a
//! spelling, a scale degree or a chord label means. Deciding which label applies
//! to a passage is the job of the providers in `providers.rs`.
use serde::{Deserialize, Serialize};

pub const LETTER_PC: [i32; 7] = [0, 2, 4, 5, 7, 9, 11];
pub const LETTERS: [char; 7] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/// A written pitch class: letter plus alteration. Octave lives on the note.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Spelling {
    pub letter: u8,
    pub alter: i8,
}
impl Spelling {
    pub fn new(letter: u8, alter: i8) -> Self {
        Self { letter: letter % 7, alter }
    }
    pub fn pc(self) -> u8 {
        (LETTER_PC[self.letter as usize] + self.alter as i32).rem_euclid(12) as u8
    }
    pub fn name(self) -> String {
        let acc = match self.alter {
            -2 => "bb",
            -1 => "b",
            0 => "",
            1 => "#",
            2 => "##",
            _ => "?",
        };
        format!("{}{}", LETTERS[self.letter as usize], acc)
    }
    pub fn parse(s: &str) -> Option<Self> {
        let mut ch = s.chars();
        let l = ch.next()?.to_ascii_uppercase();
        let letter = LETTERS.iter().position(|&c| c == l)? as u8;
        let alter = ch.map(|c| match c {
            '#' => 1,
            'b' => -1,
            _ => 0,
        }).sum();
        Some(Self { letter, alter })
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Mode {
    Major,
    /// Natural-minor reference scale. Raised 6 and 7 are alterations (+1).
    Minor,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Key {
    pub tonic: Spelling,
    pub mode: Mode,
}

impl Key {
    pub fn new(tonic: &str, mode: Mode) -> Self {
        Self { tonic: Spelling::parse(tonic).expect("tonic"), mode }
    }
    pub fn offsets(self) -> [i32; 7] {
        match self.mode {
            Mode::Major => [0, 2, 4, 5, 7, 9, 11],
            Mode::Minor => [0, 2, 3, 5, 7, 8, 10],
        }
    }
    pub fn tonic_pc(self) -> u8 {
        self.tonic.pc()
    }
    pub fn name(self) -> String {
        format!(
            "{} {}",
            self.tonic.name(),
            if self.mode == Mode::Major { "major" } else { "minor" }
        )
    }
    /// Spelling of a degree (0-based, any integer) with an alteration.
    pub fn degree_spelling(self, degree: i32, alter: i8) -> Spelling {
        let d = degree.rem_euclid(7);
        let letter = ((self.tonic.letter as i32 + d) % 7) as u8;
        let target = self.tonic_pc() as i32 + self.offsets()[d as usize] + alter as i32;
        let natural = LETTER_PC[letter as usize];
        let mut a = (target - natural).rem_euclid(12);
        if a > 6 {
            a -= 12;
        }
        Spelling::new(letter, a as i8)
    }
    /// MIDI pitch of a degree, where degree 0 is the tonic in `octave` (C4 = 60 octave 4).
    pub fn degree_pitch(self, degree: i32, alter: i8, octave: i32) -> u8 {
        let d = degree.rem_euclid(7);
        let oct = degree.div_euclid(7);
        let base = 12 * (octave + 1) + self.tonic_pc() as i32;
        (base + 12 * oct + self.offsets()[d as usize] + alter as i32) as u8
    }
    /// Degree and alteration of a written spelling. Exact, no ambiguity.
    pub fn degree_of_spelling(self, s: Spelling) -> (u8, i8) {
        let d = (s.letter as i32 - self.tonic.letter as i32).rem_euclid(7);
        let expected = (self.tonic_pc() as i32 + self.offsets()[d as usize]).rem_euclid(12);
        let mut a = (s.pc() as i32 - expected).rem_euclid(12);
        if a > 6 {
            a -= 12;
        }
        (d as u8, a as i8)
    }
    /// Default reading of an unspelled pitch class. `ambiguous` marks chromatic pcs
    /// whose degree depends on a spelling convention (e.g. #4 vs b5).
    pub fn degree_of_pc(self, pc: u8) -> (u8, i8, bool) {
        let rel = (pc as i32 - self.tonic_pc() as i32).rem_euclid(12);
        let off = self.offsets();
        if let Some(d) = off.iter().position(|&o| o == rel) {
            return (d as u8, 0, false);
        }
        // Chromatic. Conventions: in major #1 #2 #4 #5 b7 (b3, b6 for mixture);
        // in minor raised 6 and 7, #4, b2.
        let table_major: [(i32, u8, i8); 5] = [(1, 0, 1), (3, 2, -1), (6, 3, 1), (8, 5, -1), (10, 6, -1)];
        let table_minor: [(i32, u8, i8); 5] = [(1, 1, -1), (4, 2, 1), (6, 3, 1), (9, 5, 1), (11, 6, 1)];
        let table = if self.mode == Mode::Major { table_major } else { table_minor };
        for (r, d, a) in table {
            if r == rel {
                return (d, a, true);
            }
        }
        (0, 0, true)
    }
    /// Pitch-class membership weight of a pc in this key's harmonic vocabulary.
    pub fn in_scale(self, pc: u8) -> bool {
        let rel = (pc as i32 - self.tonic_pc() as i32).rem_euclid(12);
        self.offsets().contains(&rel) || (self.mode == Mode::Minor && rel == 11)
    }
    pub fn all() -> Vec<Key> {
        // 24 keys with conventional tonic spellings.
        let maj = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
        let min = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
        let mut v = vec![];
        for t in maj {
            v.push(Key::new(t, Mode::Major));
        }
        for t in min {
            v.push(Key::new(t, Mode::Minor));
        }
        v
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Quality {
    Maj,
    Min,
    Dim,
    Aug,
    Dom7,
    Maj7,
    Min7,
    HalfDim7,
    Dim7,
}
pub const QUALITIES: [Quality; 9] = [
    Quality::Maj,
    Quality::Min,
    Quality::Dim,
    Quality::Aug,
    Quality::Dom7,
    Quality::Maj7,
    Quality::Min7,
    Quality::HalfDim7,
    Quality::Dim7,
];
impl Quality {
    pub fn intervals(self) -> &'static [i32] {
        match self {
            Quality::Maj => &[0, 4, 7],
            Quality::Min => &[0, 3, 7],
            Quality::Dim => &[0, 3, 6],
            Quality::Aug => &[0, 4, 8],
            Quality::Dom7 => &[0, 4, 7, 10],
            Quality::Maj7 => &[0, 4, 7, 11],
            Quality::Min7 => &[0, 3, 7, 10],
            Quality::HalfDim7 => &[0, 3, 6, 10],
            Quality::Dim7 => &[0, 3, 6, 9],
        }
    }
    /// Triad core used when comparing harmony "up to sevenths".
    pub fn triad(self) -> Quality {
        match self {
            Quality::Dom7 | Quality::Maj7 => Quality::Maj,
            Quality::Min7 => Quality::Min,
            Quality::HalfDim7 | Quality::Dim7 => Quality::Dim,
            q => q,
        }
    }
    pub fn suffix(self) -> &'static str {
        match self {
            Quality::Maj => "",
            Quality::Min => "m",
            Quality::Dim => "dim",
            Quality::Aug => "aug",
            Quality::Dom7 => "7",
            Quality::Maj7 => "maj7",
            Quality::Min7 => "m7",
            Quality::HalfDim7 => "m7b5",
            Quality::Dim7 => "dim7",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub struct ChordLabel {
    pub root: u8,
    pub quality: Quality,
}
impl ChordLabel {
    pub fn mask(self) -> u16 {
        self.quality
            .intervals()
            .iter()
            .fold(0u16, |m, i| m | 1 << ((self.root as i32 + i).rem_euclid(12)))
    }
    pub fn name(self) -> String {
        const N: [&str; 12] = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
        format!("{}{}", N[self.root as usize], self.quality.suffix())
    }
}

pub fn mask_of(pcs: impl IntoIterator<Item = u8>) -> u16 {
    pcs.into_iter().fold(0, |m, p| m | 1 << (p % 12))
}
pub fn mask_contains(m: u16, pc: u8) -> bool {
    m & (1 << (pc % 12)) != 0
}

/// Roman numeral relative to a key. `degree` is the root's scale degree (0-based),
/// `alter` the root alteration against that key's scale.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub struct Roman {
    pub degree: u8,
    pub alter: i8,
    pub quality: Quality,
}
impl Roman {
    pub fn name(self) -> String {
        const UP: [&str; 7] = ["I", "II", "III", "IV", "V", "VI", "VII"];
        let base = UP[self.degree as usize];
        let num = match self.quality.triad() {
            Quality::Min | Quality::Dim => base.to_lowercase(),
            _ => base.to_string(),
        };
        let acc = match self.alter {
            -1 => "b",
            1 => "#",
            _ => "",
        };
        let q = match self.quality {
            Quality::Dim => "o",
            Quality::Aug => "+",
            Quality::Dom7 | Quality::Min7 => "7",
            Quality::Maj7 => "M7",
            Quality::HalfDim7 => "ø7",
            Quality::Dim7 => "o7",
            _ => "",
        };
        format!("{acc}{num}{q}")
    }
    /// Parse "I", "ii", "V7", "viio", "bVII", "iiø7", "IVM7".
    pub fn parse(s: &str) -> Option<(Roman, u8)> {
        let mut s = s.trim();
        let mut alter = 0i8;
        if let Some(r) = s.strip_prefix('b') {
            alter = -1;
            s = r;
        } else if let Some(r) = s.strip_prefix('#') {
            alter = 1;
            s = r;
        }
        let numeral: String = s.chars().take_while(|c| "IViv".contains(*c)).collect();
        let rest = &s[numeral.len()..];
        let degree = match numeral.to_uppercase().as_str() {
            "I" => 0,
            "II" => 1,
            "III" => 2,
            "IV" => 3,
            "V" => 4,
            "VI" => 5,
            "VII" => 6,
            _ => return None,
        };
        let lower = numeral.chars().next()?.is_lowercase();
        let (qual_part, inv_part): (String, String) = {
            let q: String = rest.chars().take_while(|c| !c.is_ascii_digit() || *c == '7').collect();
            // inversion digits after quality: 6, 64 (7 consumed above only as quality marker)
            let r = &rest[q.len()..];
            (q, r.to_string())
        };
        let quality = match (lower, qual_part.as_str()) {
            (false, "") => Quality::Maj,
            (true, "") => Quality::Min,
            (_, "o") => Quality::Dim,
            (_, "+") => Quality::Aug,
            (false, "7") => Quality::Dom7,
            (true, "7") => Quality::Min7,
            (_, "M7") => Quality::Maj7,
            (_, "ø7") => Quality::HalfDim7,
            (_, "o7") => Quality::Dim7,
            _ => return None,
        };
        let seventh_figure = matches!(inv_part.as_str(), "65" | "43" | "42" | "2");
        let quality = match (seventh_figure, quality) {
            (true, Quality::Maj) => Quality::Dom7,
            (true, Quality::Min) => Quality::Min7,
            (true, Quality::Dim) => Quality::HalfDim7,
            (_, q) => q,
        };
        let inversion = match inv_part.as_str() {
            "" => 0,
            "6" | "65" => 1,
            "64" | "43" => 2,
            "42" | "2" => 3,
            _ => return None,
        };
        Some((Roman { degree, alter, quality }, inversion))
    }
    /// Root spelling of this numeral in a key.
    pub fn root_spelling(self, key: Key) -> Spelling {
        key.degree_spelling(self.degree as i32, self.alter)
    }
    pub fn chord(self, key: Key) -> ChordLabel {
        ChordLabel { root: self.root_spelling(key).pc(), quality: self.quality }
    }
    /// Spelled chord tones, root first, by stacked letters.
    pub fn spelled_tones(self, key: Key) -> Vec<Spelling> {
        let root = self.root_spelling(key);
        self.quality
            .intervals()
            .iter()
            .enumerate()
            .map(|(i, iv)| {
                let letter = (root.letter as usize + 2 * i) % 7;
                let target = root.pc() as i32 + iv;
                let mut a = (target - LETTER_PC[letter]).rem_euclid(12);
                if a > 6 {
                    a -= 12;
                }
                Spelling::new(letter as u8, a as i8)
            })
            .collect()
    }
}

/// Interpret an absolute chord label in a key.
pub fn roman_of(key: Key, chord: ChordLabel) -> Roman {
    let (degree, alter, _) = key.degree_of_pc(chord.root);
    // In minor, the raised leading-tone root (vii°) is degree 6 alter +1.
    Roman { degree, alter, quality: chord.quality }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Func {
    Tonic,
    Predominant,
    Dominant,
    Other,
}
impl Func {
    pub fn letter(self) -> char {
        match self {
            Func::Tonic => 'T',
            Func::Predominant => 'S',
            Func::Dominant => 'D',
            Func::Other => '?',
        }
    }
}

/// Conventional Riemann-style functional reading. Deliberately small: anything
/// outside it is `Other`, which is a reported limitation, not hidden.
pub fn function_of(key: Key, r: Roman) -> Func {
    let t = r.quality.triad();
    match (key.mode, r.degree, r.alter, t) {
        (Mode::Major, 0, 0, Quality::Maj) => Func::Tonic,
        (Mode::Major, 5, 0, Quality::Min) => Func::Tonic,
        (Mode::Major, 2, 0, Quality::Min) => Func::Tonic,
        (Mode::Major, 1, 0, Quality::Min) => Func::Predominant,
        (Mode::Major, 3, 0, Quality::Maj) => Func::Predominant,
        (Mode::Major, 4, 0, Quality::Maj) => Func::Dominant,
        (Mode::Major, 6, 0, Quality::Dim) => Func::Dominant,
        (Mode::Minor, 0, 0, Quality::Min) => Func::Tonic,
        (Mode::Minor, 5, 0, Quality::Maj) => Func::Tonic,
        (Mode::Minor, 2, 0, Quality::Maj) => Func::Tonic,
        (Mode::Minor, 1, 0, Quality::Dim) => Func::Predominant,
        (Mode::Minor, 3, 0, Quality::Min) => Func::Predominant,
        (Mode::Minor, 4, 0, Quality::Maj) => Func::Dominant,
        (Mode::Minor, 6, 1, Quality::Dim) => Func::Dominant,
        _ => Func::Other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn spelling_and_degrees() {
        let a_min = Key::new("A", Mode::Minor);
        assert_eq!(a_min.degree_spelling(6, 1).name(), "G#");
        let (r, inv) = Roman::parse("V7").unwrap();
        assert_eq!(inv, 0);
        let names: Vec<_> = r.spelled_tones(a_min).iter().map(|s| s.name()).collect();
        assert_eq!(names, ["E", "G#", "B", "D"]);
        let eb = Key::new("Eb", Mode::Major);
        assert_eq!(eb.degree_of_spelling(Spelling::parse("Ab").unwrap()), (3, 0));
        assert_eq!(Key::new("C", Mode::Major).degree_pitch(0, 0, 4), 60);
        assert_eq!(roman_of(a_min, ChordLabel { root: 8, quality: Quality::Dim }).name(), "#viio");
        let (r, inv) = Roman::parse("ii6").unwrap();
        assert_eq!((r.name(), inv), ("ii".into(), 1));
    }
}
