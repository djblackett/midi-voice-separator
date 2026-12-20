//! Canonical observations: notes, parts, meter and tempo maps, and reversible
//! change sets. Nothing here is inferred. Spellings are optional because MIDI
//! does not carry them; when present they come from a notated source.
use crate::theory::Spelling;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub type Tick = i64;
pub const PPQ: Tick = 480;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct NoteId(pub u32);
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct PartId(pub u16);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Role {
    Melody,
    Accompaniment,
    Bass,
    Other,
}

/// Where a fact came from. Analysis never upgrades an `Inferred` fact to `Asserted`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
pub enum Origin {
    /// Present in the source file (pitch, onset, track, written spelling).
    Observed,
    /// Stated by the musician (a part role, a key, a phrase boundary).
    Asserted,
    /// Produced by an analysis provider.
    Inferred,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Part {
    pub id: PartId,
    pub name: String,
    pub role: Option<Role>,
    pub role_origin: Origin,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Note {
    pub id: NoteId,
    /// Score-time onset (ticks). Performance onset is `onset + micro`.
    pub onset: Tick,
    pub dur: Tick,
    pub pitch: u8,
    pub vel: u8,
    pub part: PartId,
    /// Expressive timing deviation, kept separately so that rhythmic
    /// clarification can be exactly reversed.
    pub micro: i32,
    pub spelling: Option<Spelling>,
}
impl Note {
    pub fn end(&self) -> Tick {
        self.onset + self.dur
    }
    pub fn performed_onset(&self) -> Tick {
        self.onset + self.micro as Tick
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct MeterChange {
    pub tick: Tick,
    pub num: u8,
    pub den: u8,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct TempoChange {
    pub tick: Tick,
    pub us_per_quarter: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Score {
    pub notes: BTreeMap<NoteId, Note>,
    pub parts: Vec<Part>,
    pub meter: Vec<MeterChange>,
    pub tempo: Vec<TempoChange>,
    pub revision: u64,
    next_id: u32,
}

/// Metric position of a tick under the meter map.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct MetricPos {
    pub bar: i64,
    pub bar_start: Tick,
    pub beat: i64,
    pub beat_ticks: Tick,
    /// Offset from the beat start in ticks.
    pub offset: Tick,
    pub num: u8,
    pub den: u8,
}

impl Score {
    pub fn new(parts: &[(&str, Option<Role>)], num: u8, den: u8, us_per_quarter: u32) -> Self {
        Self {
            notes: BTreeMap::new(),
            parts: parts
                .iter()
                .enumerate()
                .map(|(i, (n, r))| Part {
                    id: PartId(i as u16),
                    name: n.to_string(),
                    role: *r,
                    role_origin: Origin::Asserted,
                })
                .collect(),
            meter: vec![MeterChange { tick: 0, num, den }],
            tempo: vec![TempoChange { tick: 0, us_per_quarter }],
            revision: 0,
            next_id: 1,
        }
    }
    pub fn fresh_id(&mut self) -> NoteId {
        let id = NoteId(self.next_id);
        self.next_id += 1;
        id
    }
    pub fn add(&mut self, onset: Tick, dur: Tick, pitch: u8, part: PartId, spelling: Option<Spelling>) -> NoteId {
        let id = self.fresh_id();
        self.notes.insert(id, Note { id, onset, dur, pitch, vel: 80, part, micro: 0, spelling });
        id
    }
    pub fn part_by_role(&self, role: Role) -> Option<PartId> {
        self.parts.iter().find(|p| p.role == Some(role)).map(|p| p.id)
    }
    pub fn end_tick(&self) -> Tick {
        self.notes.values().map(|n| n.end()).max().unwrap_or(0)
    }
    /// Notes sorted by (onset, pitch, id): the canonical order used by views.
    pub fn sorted(&self) -> Vec<&Note> {
        let mut v: Vec<&Note> = self.notes.values().collect();
        v.sort_by_key(|n| (n.onset, n.pitch, n.id));
        v
    }
    pub fn sorted_filtered(&self, f: impl Fn(&Note) -> bool) -> Vec<&Note> {
        let mut v: Vec<&Note> = self.notes.values().filter(|n| f(n)).collect();
        v.sort_by_key(|n| (n.onset, n.pitch, n.id));
        v
    }
    pub fn meter_at(&self, t: Tick) -> MeterChange {
        *self.meter.iter().rev().find(|m| m.tick <= t).unwrap_or(&self.meter[0])
    }
    pub fn beat_ticks_at(&self, t: Tick) -> Tick {
        PPQ * 4 / self.meter_at(t).den as Tick
    }
    pub fn metric(&self, t: Tick) -> MetricPos {
        let mut bar = 0i64;
        let mut seg_start = 0;
        let mut cur = self.meter[0];
        for m in &self.meter {
            if m.tick > t {
                break;
            }
            let bl = PPQ * 4 * cur.num as Tick / cur.den as Tick;
            bar += (m.tick - seg_start) / bl;
            seg_start = m.tick;
            cur = *m;
        }
        let bt = PPQ * 4 / cur.den as Tick;
        let bl = bt * cur.num as Tick;
        let k = (t - seg_start).div_euclid(bl);
        let bar_start = seg_start + k * bl;
        let within = t - bar_start;
        MetricPos {
            bar: bar + k,
            bar_start,
            beat: within / bt,
            beat_ticks: bt,
            offset: within % bt,
            num: cur.num,
            den: cur.den,
        }
    }
    pub fn bar_ticks_at(&self, t: Tick) -> Tick {
        let m = self.meter_at(t);
        PPQ * 4 * m.num as Tick / m.den as Tick
    }
    /// Ordinal metrical weight: 4 downbeat, 3 mid-bar strong beat (4/4 beat 3),
    /// 2 other beat, 1 half-beat, 0 weaker.
    pub fn weight(&self, t: Tick) -> u8 {
        let p = self.metric(t);
        if p.offset == 0 {
            if p.beat == 0 {
                4
            } else if p.num == 4 && p.beat == 2 {
                3
            } else {
                2
            }
        } else if p.offset * 2 == p.beat_ticks {
            1
        } else {
            0
        }
    }

    pub fn apply(&mut self, cs: &ChangeSet) -> Result<(), String> {
        // Validate every before-state first so a stale change set changes nothing.
        for e in &cs.edits {
            match e {
                Edit::Insert(n) => {
                    if self.notes.contains_key(&n.id) {
                        return Err(format!("note {:?} already exists", n.id));
                    }
                }
                Edit::Delete(n) | Edit::Modify { before: n, .. } => {
                    if self.notes.get(&n.id) != Some(n) {
                        return Err(format!("note {:?} changed since the proposal was made", n.id));
                    }
                }
            }
        }
        if let Some((before, _)) = &cs.meter {
            if &self.meter != before {
                return Err("meter map changed since the proposal was made".into());
            }
        }
        for e in &cs.edits {
            match e {
                Edit::Insert(n) => {
                    self.next_id = self.next_id.max(n.id.0 + 1);
                    self.notes.insert(n.id, n.clone());
                }
                Edit::Delete(n) => {
                    self.notes.remove(&n.id);
                }
                Edit::Modify { after, .. } => {
                    self.notes.insert(after.id, after.clone());
                }
            }
        }
        if let Some((_, after)) = &cs.meter {
            self.meter = after.clone();
        }
        self.revision += 1;
        Ok(())
    }

    /// Standard MIDI file, one track per part, with expressive offsets applied.
    pub fn to_midi(&self, with_micro: bool) -> Vec<u8> {
        use midly::{num::*, *};
        let mut tracks: Vec<Vec<TrackEvent>> = vec![];
        let mut meta = vec![];
        for m in &self.meter {
            meta.push((m.tick, TrackEventKind::Meta(MetaMessage::TimeSignature(m.num, m.den.trailing_zeros() as u8, 24, 8))));
        }
        for t in &self.tempo {
            meta.push((t.tick, TrackEventKind::Meta(MetaMessage::Tempo(u24::new(t.us_per_quarter)))));
        }
        tracks.push(delta(meta));
        for p in &self.parts {
            let mut ev = vec![];
            let name: &'static [u8] = Box::leak(p.name.clone().into_bytes().into_boxed_slice());
            ev.push((0, TrackEventKind::Meta(MetaMessage::TrackName(name))));
            let ch = u4::new(p.id.0 as u8 % 16);
            for n in self.notes.values().filter(|n| n.part == p.id) {
                let on = if with_micro { n.performed_onset() } else { n.onset }.max(0);
                ev.push((on, TrackEventKind::Midi { channel: ch, message: MidiMessage::NoteOn { key: u7::new(n.pitch), vel: u7::new(n.vel) } }));
                ev.push(((on + n.dur).max(on + 1), TrackEventKind::Midi { channel: ch, message: MidiMessage::NoteOff { key: u7::new(n.pitch), vel: u7::new(0) } }));
            }
            tracks.push(delta(ev));
        }
        fn delta(mut ev: Vec<(Tick, TrackEventKind<'static>)>) -> Vec<TrackEvent<'static>> {
            ev.sort_by_key(|(t, k)| (*t, matches!(k, TrackEventKind::Midi { message: MidiMessage::NoteOn { .. }, .. })));
            let mut last = 0;
            let mut out: Vec<TrackEvent> = ev
                .into_iter()
                .map(|(t, kind)| {
                    let d = (t - last) as u32;
                    last = t;
                    TrackEvent { delta: u28::new(d), kind }
                })
                .collect();
            out.push(TrackEvent { delta: u28::new(0), kind: TrackEventKind::Meta(MetaMessage::EndOfTrack) });
            out
        }
        let smf = Smf { header: Header::new(Format::Parallel, Timing::Metrical(u15::new(PPQ as u16))), tracks };
        let mut buf = vec![];
        smf.write_std(&mut buf).expect("midi write");
        buf
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub enum Edit {
    Insert(Note),
    Delete(Note),
    Modify { before: Note, after: Note },
}

/// A reversible change: every edit carries its complete before-state.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
pub struct ChangeSet {
    pub edits: Vec<Edit>,
    pub meter: Option<(Vec<MeterChange>, Vec<MeterChange>)>,
}
impl ChangeSet {
    pub fn inverse(&self) -> ChangeSet {
        ChangeSet {
            edits: self
                .edits
                .iter()
                .rev()
                .map(|e| match e {
                    Edit::Insert(n) => Edit::Delete(n.clone()),
                    Edit::Delete(n) => Edit::Insert(n.clone()),
                    Edit::Modify { before, after } => Edit::Modify { before: after.clone(), after: before.clone() },
                })
                .collect(),
            meter: self.meter.as_ref().map(|(b, a)| (a.clone(), b.clone())),
        }
    }
    pub fn is_empty(&self) -> bool {
        self.edits.is_empty() && self.meter.is_none()
    }
    /// Time span touched by the change (before and after states).
    pub fn span(&self) -> Option<(Tick, Tick)> {
        let mut lo = Tick::MAX;
        let mut hi = Tick::MIN;
        let mut f = |n: &Note| {
            lo = lo.min(n.onset.min(n.performed_onset()));
            hi = hi.max(n.end());
        };
        for e in &self.edits {
            match e {
                Edit::Insert(n) | Edit::Delete(n) => f(n),
                Edit::Modify { before, after } => {
                    f(before);
                    f(after)
                }
            }
        }
        (lo <= hi).then_some((lo, hi))
    }
    pub fn touched(&self) -> Vec<NoteId> {
        self.edits
            .iter()
            .map(|e| match e {
                Edit::Insert(n) | Edit::Delete(n) => n.id,
                Edit::Modify { before, .. } => before.id,
            })
            .collect()
    }
}
