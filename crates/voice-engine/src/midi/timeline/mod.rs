//! Immutable, document-local MIDI analysis. All indices refer to canonical order.
//! Channel 10 contributes timing but no tonal evidence or melodic links.
use super::model::{MidiProjectDto, TimeSignatureDto};
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, ops::Range};
pub mod observations;
pub mod successors;

pub const MAX_EVENTS: usize = 100_000;
const SAFE: u64 = (1 << 53) - 1;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct Event {
    pub id: String,
    pub start: u64,
    pub end: u64,
    pub pitch: u8,
    pub velocity: u8,
    pub channel: u8,
    pub track: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Onset {
    pub tick: u64,
    pub events: Range<usize>,
}

/// Counts after releases and attacks at tick. Zero spans only appear in attacks.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Change {
    pub tick: u64,
    pub attacks: Range<usize>,
    pub releases: Vec<usize>,
    pub sounding: [u32; 12],
    pub lowest: Option<u8>,
    occupied: [u64; 12],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MeterPosition {
    pub inferred_default: bool,
    pub numerator: u8,
    pub denominator: u8,
    pub bar_in_segment: u128,
    pub beat_in_bar: u8,
    /// Fraction of a denominator beat, in lowest terms.
    pub phase: (u64, u64),
}

fn reduced(mut n: u64, mut d: u64) -> (u64, u64) {
    let (a, b) = (n, d);
    while d != 0 {
        (n, d) = (d, n % d);
    }
    (a / n, b / n)
}

#[derive(Debug, PartialEq, Eq)]
pub struct Timeline {
    document: String,
    ppq: u16,
    events: Vec<Event>,
    by_id: BTreeMap<String, usize>,
    meter: Vec<TimeSignatureDto>,
    onsets: Vec<Onset>,
    changes: Vec<Change>,
    max_end: Vec<u64>,
    pitches: [Vec<usize>; 128],
    channels: [Vec<usize>; 16],
    phases: BTreeMap<u64, Vec<usize>>,
}

impl Timeline {
    /// Borrow the project without changing its ordering, warnings or assignments.
    pub fn project(document: &str, p: &MidiProjectDto) -> Result<Self, &'static str> {
        if p.notes.len() > MAX_EVENTS || p.time_signatures.len() > MAX_EVENTS {
            return Err("timeline budget exceeded");
        }
        let events = p
            .notes
            .iter()
            .map(|n| {
                if n.end_tick.checked_sub(n.start_tick) != Some(n.duration_ticks)
                    || n.id.len() > 256
                {
                    return Err("invalid note duration or identifier");
                }
                Ok(Event {
                    id: n.id.clone(),
                    start: n.start_tick,
                    end: n.end_tick,
                    pitch: n.pitch,
                    velocity: n.velocity,
                    channel: n.channel,
                    track: n.source_track_index,
                })
            })
            .collect::<Result<_, _>>()?;
        Self::new(document, p.ppq, events, p.time_signatures.clone())
    }

    pub fn new(
        document: &str,
        ppq: u16,
        mut events: Vec<Event>,
        mut meter: Vec<TimeSignatureDto>,
    ) -> Result<Self, &'static str> {
        if ppq == 0
            || document.is_empty()
            || document.len() > 256
            || events.len() > MAX_EVENTS
            || meter.len() > MAX_EVENTS
        {
            return Err("invalid document, PPQ or timeline budget");
        }
        meter.sort_unstable_by_key(|m| m.tick);
        meter.dedup();
        if meter.windows(2).any(|w| w[0].tick == w[1].tick)
            || meter
                .iter()
                .any(|m| m.tick > SAFE || m.numerator == 0 || !m.denominator.is_power_of_two())
        {
            return Err("invalid or conflicting meter");
        }
        if events.iter().any(|e| {
            e.start > e.end
                || e.end > SAFE
                || e.pitch > 127
                || e.velocity > 127
                || e.channel > 15
                || e.track.unsigned_abs() > SAFE
                || e.id.is_empty()
                || e.id.len() > 256
        }) {
            return Err("invalid event");
        }
        events.sort_unstable_by(|a, b| {
            let key = |e: &Event| (e.start, e.pitch, e.end, e.track, e.channel);
            key(a).cmp(&key(b)).then_with(|| a.id.cmp(&b.id))
        });
        let leaves = events.len().next_power_of_two();
        let mut t = Self {
            document: document.into(),
            ppq,
            events,
            meter,
            by_id: BTreeMap::new(),
            onsets: vec![],
            changes: vec![],
            max_end: vec![0; 2 * leaves],
            pitches: std::array::from_fn(|_| vec![]),
            channels: Default::default(),
            phases: BTreeMap::new(),
        };
        let mut boundaries = BTreeMap::<u64, Vec<usize>>::new();
        boundaries.entry(0).or_default();
        for m in &t.meter {
            boundaries.entry(m.tick).or_default();
        }
        for (i, e) in t.events.iter().enumerate() {
            if t.by_id.insert(e.id.clone(), i).is_some() {
                return Err("duplicate event id");
            }
            boundaries.entry(e.start).or_default();
            if e.end > e.start {
                boundaries.entry(e.end).or_default().push(i);
                t.max_end[leaves + i] = e.end;
            }
            if e.channel != 9 {
                t.pitches[e.pitch as usize].push(i);
                t.channels[e.channel as usize].push(i);
                t.phases
                    .entry(e.start % u64::from(ppq))
                    .or_default()
                    .push(i);
            }
        }
        for i in (1..leaves).rev() {
            t.max_end[i] = t.max_end[2 * i].max(t.max_end[2 * i + 1]);
        }
        let mut pitches = [0u32; 128];
        let mut sounding = [0u32; 12];
        let mut next = 0;
        for (tick, releases) in boundaries {
            let occupied = t.changes.last().map_or([0; 12], |c| c.mass_until(tick));
            for &i in &releases {
                let e = &t.events[i];
                if e.channel != 9 {
                    pitches[e.pitch as usize] -= 1;
                    sounding[e.pitch as usize % 12] -= 1;
                }
            }
            let first = next;
            while let Some(e) = t.events.get(next).filter(|e| e.start == tick) {
                if e.channel != 9 && e.end > tick {
                    pitches[e.pitch as usize] += 1;
                    sounding[e.pitch as usize % 12] += 1;
                }
                next += 1;
            }
            let attacks = first..next;
            if first != next {
                t.onsets.push(Onset {
                    tick,
                    events: attacks.clone(),
                });
            }
            let lowest = pitches.iter().position(|&n| n > 0).map(|p| p as u8);
            t.changes.push(Change {
                tick,
                attacks,
                releases,
                sounding,
                lowest,
                occupied,
            });
        }
        Ok(t)
    }

    pub fn document(&self) -> &str {
        &self.document
    }
    pub fn ppq(&self) -> u16 {
        self.ppq
    }
    pub fn events(&self) -> &[Event] {
        &self.events
    }
    pub fn index(&self, id: &str) -> Option<usize> {
        self.by_id.get(id).copied()
    }
    pub fn changes(&self) -> &[Change] {
        &self.changes
    }
    pub fn onsets(&self) -> &[Onset] {
        &self.onsets
    }
    pub fn signatures(&self) -> &[TimeSignatureDto] {
        &self.meter
    }
    /// Strictly earlier and later attack groups, skipping the entire simultaneous group.
    pub fn neighbours(&self, tick: u64) -> (Option<&Onset>, Option<&Onset>) {
        let i = self.onset_at_or_after(tick);
        let after = i + usize::from(self.onsets.get(i).is_some_and(|g| g.tick == tick));
        (self.onsets[..i].last(), self.onsets.get(after))
    }
    pub fn onset_at_or_after(&self, tick: u64) -> usize {
        self.onsets.partition_point(|g| g.tick < tick)
    }
    pub fn quarters(&self, ticks: u64) -> (u64, u64) {
        reduced(ticks, self.ppq.into())
    }
    /// Pitched attacks at the same quarter-note offset, in time order.
    pub fn same_phase(&self, tick: u64) -> &[usize] {
        self.phases
            .get(&(tick % u64::from(self.ppq)))
            .map_or(&[], Vec::as_slice)
    }
    pub fn pitch_events(&self, pitch: u8) -> &[usize] {
        self.pitches.get(pitch as usize).map_or(&[], Vec::as_slice)
    }
    pub fn position(&self, tick: u64) -> MeterPosition {
        let count = self.meter.partition_point(|m| m.tick <= tick);
        let (origin, n, d) = self.meter[..count]
            .last()
            .map_or((0, 4, 4), |m| (m.tick, m.numerator, m.denominator));
        // Exact even for fractional ticks per beat. A signature restarts the bar.
        let units = u128::from(tick - origin) * u128::from(d);
        let beat = u128::from(self.ppq) * 4;
        let beats = units / beat;
        MeterPosition {
            inferred_default: count == 0,
            numerator: n,
            denominator: d,
            bar_in_segment: beats / u128::from(n),
            beat_in_bar: (beats % u128::from(n)) as u8,
            phase: reduced((units % beat) as u64, beat as u64),
        }
    }
    pub fn state_at(&self, tick: u64) -> &Change {
        &self.changes[self.changes.partition_point(|c| c.tick <= tick) - 1]
    }
    /// Ticks with at least one sounding instance per class, capped across doublings.
    pub fn occupancy(&self, span: Range<u64>) -> [u64; 12] {
        if span.is_empty() {
            return [0; 12];
        }
        let a = self.state_at(span.start).mass_until(span.start);
        let b = self.state_at(span.end).mass_until(span.end);
        std::array::from_fn(|i| b[i] - a[i])
    }
    /// Stab half-open intervals, including percussion. Skip expired subtrees.
    pub fn active(&self, tick: u64) -> Vec<usize> {
        let mut result = vec![];
        self.visit(1, 0, self.max_end.len() / 2, tick, &mut result);
        result
    }
    fn visit(&self, node: usize, left: usize, width: usize, tick: u64, out: &mut Vec<usize>) {
        if self.max_end[node] <= tick || self.events[left].start > tick {
            return;
        }
        let leaves = self.max_end.len() / 2;
        if node >= leaves {
            let i = node - leaves;
            if self.events[i].start <= tick {
                out.push(i);
            }
        } else {
            self.visit(node * 2, left, width / 2, tick, out);
            self.visit(node * 2 + 1, left + width / 2, width / 2, tick, out);
        }
    }
}
impl Change {
    fn mass_until(&self, tick: u64) -> [u64; 12] {
        std::array::from_fn(|i| {
            self.occupied[i]
                + if self.sounding[i] > 0 {
                    tick - self.tick
                } else {
                    0
                }
        })
    }
}
