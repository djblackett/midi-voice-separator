//! Pitch collections: a 12-bit mask plus an optional tonic. Any collection a musician can name fits.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Collection {
    /// bit 0 = C
    pub mask: u16,
    pub tonic: Option<u8>,
    /// Major and minor get the slightly richer profiles used by automatic inference.
    pub family: Family,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Family {
    Major,
    /// Natural minor plus the raised sixth and seventh.
    Minor,
    Other,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Region {
    pub start: f64,
    pub collection: Collection,
}
pub const NAMED: [(&str, &[u8]); 18] = [
    ("ionian", &[0, 2, 4, 5, 7, 9, 11]),
    ("dorian", &[0, 2, 3, 5, 7, 9, 10]),
    ("phrygian", &[0, 1, 3, 5, 7, 8, 10]),
    ("lydian", &[0, 2, 4, 6, 7, 9, 11]),
    ("mixolydian", &[0, 2, 4, 5, 7, 9, 10]),
    ("aeolian", &[0, 2, 3, 5, 7, 8, 10]),
    ("locrian", &[0, 1, 3, 5, 6, 8, 10]),
    ("harmonic-minor", &[0, 2, 3, 5, 7, 8, 11]),
    ("melodic-minor", &[0, 2, 3, 5, 7, 9, 11]),
    ("phrygian-dominant", &[0, 1, 4, 5, 7, 8, 10]),
    ("lydian-dominant", &[0, 2, 4, 6, 7, 9, 10]),
    ("altered", &[0, 1, 3, 4, 6, 8, 10]),
    ("double-harmonic", &[0, 1, 4, 5, 7, 8, 11]),
    ("major-pentatonic", &[0, 2, 4, 7, 9]),
    ("minor-pentatonic", &[0, 3, 5, 7, 10]),
    ("blues", &[0, 3, 5, 6, 7, 10]),
    ("whole-tone", &[0, 2, 4, 6, 8, 10]),
    ("octatonic-hw", &[0, 1, 3, 4, 6, 7, 9, 10]),
];
fn mask_of(tonic: u8, steps: &[u8]) -> u16 {
    steps.iter().fold(0, |m, s| m | 1 << ((tonic + s) % 12))
}
impl Collection {
    pub fn major(t: u8) -> Self {
        Self { mask: mask_of(t, NAMED[0].1), tonic: Some(t % 12), family: Family::Major }
    }
    pub fn minor(t: u8) -> Self {
        Self { mask: mask_of(t, &[0, 2, 3, 5, 7, 8, 9, 10, 11]), tonic: Some(t % 12), family: Family::Minor }
    }
    pub fn named(t: u8, name: &str) -> Option<Self> {
        match name {
            "major" => Some(Self::major(t)),
            "minor" => Some(Self::minor(t)),
            _ => NAMED.iter().find(|n| n.0 == name).map(|n| Self { mask: mask_of(t, n.1), tonic: Some(t % 12), family: Family::Other }),
        }
    }
    pub fn custom(mask: u16, tonic: Option<u8>) -> Self {
        Self { mask: mask & 0xFFF, tonic, family: Family::Other }
    }
    pub fn has(&self, pc: usize) -> bool {
        self.mask >> (pc % 12) & 1 == 1
    }
}
