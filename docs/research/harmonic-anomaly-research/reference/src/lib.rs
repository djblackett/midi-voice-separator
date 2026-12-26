//! Contextual review of notes in an imperfect MIDI transcription. Standard library only, deterministic.
//!
//! The output is a ranking in *points*. Points are not probabilities and must not be shown as percentages.
//! Nothing here changes a note. Times are quarter notes (`f64`); convert from ticks at the boundary.
pub mod collection;
pub mod harmony;
pub mod local;
pub mod repeat;
pub mod review;

pub use collection::{Collection, Region};
pub use review::{review, Evidence, Finding, Options, Sensitivity};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Note {
    pub onset: f64,
    pub dur: f64,
    pub pitch: u8,
}
impl Note {
    pub fn pc(&self) -> usize {
        self.pitch as usize % 12
    }
    pub fn end(&self) -> f64 {
        self.onset + self.dur.max(0.05)
    }
}
