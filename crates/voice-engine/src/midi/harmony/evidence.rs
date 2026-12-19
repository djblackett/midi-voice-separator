use super::*;

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct Observation {
    /// Actual ticks with any instance sounding. No implied or doubled tones.
    pub sounding: [u64; 12],
    pub lowest: [u64; 12],
    pub accents: [u32; 12],
    /// A continuous lowest note over changing upper sets, in MIDI pitch.
    pub pedal: Option<u8>,
}

#[derive(Default, Clone, Copy)]
struct Prefix {
    bass: [u64; 12],
    accents: [u32; 12],
}
struct Point {
    tick: u64,
    low: Option<u8>,
    run: usize,
    before: Prefix,
    after: Prefix,
}

pub(super) struct Index<'a> {
    pub t: &'a Timeline,
    points: Vec<Point>,
    runs: Vec<(u64, u64, bool)>,
}

impl<'a> Index<'a> {
    pub fn new(t: &'a Timeline, end: u64) -> Self {
        let mut points = Vec::new();
        let mut runs = vec![];
        let mut prefix = Prefix::default();
        let mut last = None;
        let mut mask = [false; 12];
        let mut previous_tick = 0;
        for c in t.changes().iter().take_while(|c| c.tick <= end) {
            let mut attacks = [false; 12];
            let mut reattack = false;
            for i in c.attacks.clone() {
                let e = &t.events()[i];
                if e.channel != 9 && e.end > e.start {
                    attacks[e.pitch as usize % 12] = true;
                    reattack |= Some(e.pitch) == c.lowest;
                }
            }
            let set = c.sounding.map(|n| n > 0);
            if c.tick != 0 && c.lowest == last && mask == set && !attacks.contains(&true) {
                continue;
            }
            if let Some(p) = last {
                prefix.bass[p as usize % 12] += c.tick - previous_tick;
            }
            if c.tick == 0 || c.lowest != last || reattack {
                runs.push((c.tick, end, false));
            } else if (0..12).any(|i| mask[i] && !set[i])
                && (0..12).any(|i| !mask[i] && set[i])
                && (0..12).filter(|&i| attacks[i]).count() >= 2
            {
                // Require an upper sonority replacement. An ornament over
                // otherwise sustained voices is insufficient on its own.
                runs.last_mut().unwrap().2 = true;
            }
            let before = prefix;
            let pos = t.position(c.tick);
            let accent = 1 + u32::from(pos.phase.0 == 0) * (1 + u32::from(pos.beat_in_bar == 0));
            for (i, on) in attacks.iter().enumerate() {
                if *on {
                    prefix.accents[i] += accent;
                }
            }
            points.push(Point {
                tick: c.tick,
                low: c.lowest,
                run: runs.len() - 1,
                before,
                after: prefix,
            });
            last = c.lowest;
            previous_tick = c.tick;
            mask = set;
        }
        for i in 1..runs.len() {
            runs[i - 1].1 = runs[i].0;
        }
        Self { t, points, runs }
    }

    fn at(&self, tick: u64) -> &Point {
        &self.points[self.points.partition_point(|p| p.tick <= tick) - 1]
    }

    fn prefix(&self, tick: u64) -> Prefix {
        let p = self.at(tick);
        if tick == p.tick {
            return p.before;
        }
        let mut out = p.after;
        if let Some(low) = p.low {
            out.bass[low as usize % 12] += tick - p.tick;
        }
        out
    }

    pub fn observe(&self, a: u64, b: u64) -> Observation {
        let left = self.prefix(a);
        let right = self.prefix(b);
        let point = self.at(a);
        let (start, end, changes) = self.runs[point.run];
        let pedal = point.low.filter(|_| {
            changes
                && end >= b
                && (start < a || end > b)
                && end - start >= u64::from(self.t.ppq()) * 2
        });
        Observation {
            sounding: self.t.occupancy(a..b),
            lowest: std::array::from_fn(|i| right.bass[i] - left.bass[i]),
            accents: std::array::from_fn(|i| right.accents[i] - left.accents[i]),
            pedal,
        }
    }
}
