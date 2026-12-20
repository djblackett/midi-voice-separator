//! Shared *definitional* pieces of the semantics: configuration, parameter
//! defaults and the pure source functions. Both the reference interpreter and
//! the compiled executor use these; everything that processes or schedules
//! audio is implemented independently in each.

use crate::rng::hash64;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Transition {
    /// The compensation tap moves instantly (samples are skipped or repeated).
    Jump,
    /// Linear crossfade between the old and new tap over n samples.
    Crossfade(u32),
    /// Fade old tap out over n/2, then fade new tap in over n - n/2.
    Dip(u32),
}

#[derive(Clone, Debug)]
pub struct Config {
    pub sample_rate: f32,
    /// Largest block the host may request.
    pub max_block: usize,
    /// Largest supported reported latency and compensation tap (samples).
    pub max_latency: u32,
    /// Largest delay-line length for Delay / FbDelay nodes.
    pub max_delay: u32,
    pub pdc: bool,
    pub align_sinks: bool,
    pub sidechain_pdc: bool,
    pub transition: Transition,
    /// Sink ids mapped to host output columns (2 columns per sink).
    pub sink_columns: Vec<u32>,
}

impl Default for Config {
    fn default() -> Self {
        Config {
            sample_rate: 48000.0,
            max_block: 1024,
            max_latency: 2048,
            max_delay: 4096,
            pdc: true,
            align_sinks: true,
            sidechain_pdc: true,
            transition: Transition::Crossfade(64),
            sink_columns: vec![1000, 1001],
        }
    }
}

impl Config {
    /// Ring capacity (power of two) for output histories / latent buffers.
    pub fn history_cap(&self) -> usize {
        (self.max_latency as usize + self.max_block + 1).next_power_of_two()
    }
    pub fn delay_cap(&self, max_delay: u32) -> usize {
        (max_delay as usize + self.max_block + 1).next_power_of_two()
    }
    pub fn columns(&self) -> usize {
        self.sink_columns.len() * 2
    }
}

/// Deterministic noise in [-1, 1): a pure function of (seed, sample, channel).
#[inline]
pub fn noise(seed: u64, n: u64, c: usize) -> f32 {
    let h = hash64(seed ^ hash64(n.wrapping_mul(2).wrapping_add(c as u64)));
    ((h >> 40) as f32) / ((1u64 << 23) as f32) - 1.0
}

#[inline]
pub fn sine(freq: f32, sr: f32, n: u64) -> f32 {
    ((2.0 * std::f64::consts::PI * freq as f64 * n as f64) / sr as f64).sin() as f32
}
