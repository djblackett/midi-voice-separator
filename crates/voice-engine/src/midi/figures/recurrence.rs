use super::*;
use std::collections::VecDeque;

const BUCKET: usize = 8;

#[derive(Debug, Ord, PartialOrd, Eq, PartialEq)]
enum Seed {
    Motion(i16),
    Rhythm(i64),
}

fn distinct<T: Ord>(mut values: Vec<T>) -> usize {
    values.sort_unstable();
    values.dedup();
    values.len()
}

impl Search<'_> {
    // Short paths prefer the earliest clean continuation. Motion and routing
    // break close contests. Unlike the cycle beam, timing need not be regular.
    fn strand(&mut self, start: usize) -> Vec<usize> {
        let mut notes = vec![start];
        while notes.len() < LENGTH {
            let row = &self.graph.rows[*notes.last().unwrap()];
            self.stats.extensions += row.edges.len();
            let next = row
                .edges
                .iter()
                .filter(|e| {
                    let n = &self.events[e.to];
                    e.gap <= self.ppq && n.end > n.start
                })
                .min_by_key(|e| {
                    (
                        64 * e.gap
                            + self.ppq
                                * (u64::from(e.motion.unsigned_abs())
                                    + 10 * u64::from(!e.same_channel)),
                        e.to,
                    )
                });
            let Some(edge) = next else { break };
            notes.push(edge.to);
        }
        notes
    }

    fn delta(&self, i: usize, j: usize) -> u64 {
        self.events[j].start - self.events[i].start
    }

    fn motion(&self, i: usize, j: usize) -> i16 {
        i16::from(self.events[j].pitch) - i16::from(self.events[i].pitch)
    }

    fn bin(&self, ticks: u64) -> i64 {
        ((ticks * 16 + self.ppq / 2) / self.ppq) as i64
    }

    pub(super) fn recurrences(&mut self) {
        let mut buckets = BTreeMap::<Seed, VecDeque<usize>>::new();
        let mut strands = Vec::with_capacity(self.events.len());
        for (i, e) in self.events.iter().enumerate() {
            if e.channel == 9 || e.start == e.end {
                strands.push(vec![]);
                continue;
            }
            let path = self.strand(i);
            strands.push(path);
        }
        for (i, right) in strands.iter().enumerate().filter(|(_, p)| p.len() >= 4) {
            let pitch = self.motion(i, right[1]);
            let time = self.bin(self.delta(i, right[1]));
            let mut candidates = vec![];
            for key in [
                Seed::Motion(pitch),
                Seed::Rhythm(time),
                Seed::Rhythm(time - 1),
                Seed::Rhythm(time + 1),
            ] {
                if let Some(bucket) = buckets.get(&key) {
                    self.stats.bucket_hits += bucket.len();
                    candidates.extend(bucket.iter().copied());
                }
            }
            candidates.sort_unstable();
            candidates.dedup();
            let mut best: Option<Figure> = None;
            for j in candidates {
                let path = &strands[j];
                if self.events[path[3]].end > self.events[i].start {
                    continue;
                }
                self.stats.comparisons += 1;
                if let Some(f) = self.align(path, right) {
                    self.retain(&mut best, f);
                }
            }
            self.proposals.extend(best);
            for key in [Seed::Motion(pitch), Seed::Rhythm(time)] {
                let bucket = buckets.entry(key).or_default();
                if bucket.len() == BUCKET {
                    bucket.pop_front();
                    self.stats.bucket_evictions += 1;
                }
                bucket.push_back(i);
            }
        }
    }

    // Align to a fixed time translation. One internal extra attack on either
    // side is allowed, but never invent a note to complete a weak fragment.
    fn align(&mut self, left: &[usize], right: &[usize]) -> Option<Figure> {
        let (a, b) = (left[0], right[0]);
        let lag = self.delta(a, b);
        let mut pairs = Vec::with_capacity(LENGTH);
        let (mut i, mut j) = (0, 0);
        let (mut lengths, mut deviation) = ((0, 0), 0);
        let mut skipped = false;
        while i < left.len() && j < right.len() && self.events[left[i]].end <= self.events[b].start
        {
            let (x, y) = (self.delta(a, left[i]), self.delta(b, right[j]));
            let error = x.abs_diff(y);
            if error * 32 <= self.ppq {
                pairs.push((left[i], right[j]));
                deviation = deviation.max(error);
                i += 1;
                j += 1;
                lengths = (i, j);
            } else if skipped {
                break;
            } else {
                skipped = true;
                if x < y {
                    i += 1;
                } else {
                    j += 1;
                }
            }
        }
        let (l, r) = lengths;
        let edits = l + r - 2 * pairs.len();
        if pairs.len() < 4 + edits {
            self.stats.reject(
                if skipped {
                    Rejection::TimingMismatch
                } else {
                    Rejection::TooShort
                },
                &[a, b],
            );
            return None;
        }
        let first = &left[..l];
        let second = &right[..r];
        let shift = self.motion(a, b);
        let melodic = pairs.iter().all(|&(x, y)| self.motion(x, y) == shift);
        let kind = if melodic { Kind::Melody } else { Kind::Rhythm };
        self.candidate(kind, first);
        self.candidate(kind, second);
        // Require three adjacent, pitch-stable statements to call a ground.
        let third = if melodic
            && shift == 0
            && edits == 0
            && right.len() >= 2 * r
            && left.get(l) == Some(&b)
        {
            let window = &right[r..2 * r];
            if first.iter().zip(window).all(|(&x, &z)| {
                self.motion(x, z) == 0 && self.delta(x, z).abs_diff(2 * lag) * 32 <= self.ppq
            }) {
                for p in [first, second, window] {
                    self.candidate(Kind::Ostinato, p);
                }
                Some(window)
            } else {
                None
            }
        } else {
            None
        };

        let intervals: Vec<_> = pairs
            .windows(2)
            .map(|p| self.motion(p[0].0, p[1].0))
            .collect();
        let onset_deltas: Vec<_> = pairs
            .windows(2)
            .map(|p| self.delta(p[0].0, p[1].0))
            .collect();
        let rests: Vec<_> = pairs
            .windows(2)
            .map(|p| self.events[p[1].0].start - self.events[p[0].0].end)
            .collect();
        let duration_matches = pairs
            .iter()
            .filter(|&&(x, y)| {
                let duration = |n: usize| self.events[n].end - self.events[n].start;
                duration(x).abs_diff(duration(y)) * 16 <= self.ppq
            })
            .count();
        let rhythm = distinct(onset_deltas.iter().map(|&d| self.bin(d)).collect());
        let shape = distinct(intervals.clone());
        let contour =
            shape >= 3 && intervals.iter().any(|&d| d > 0) && intervals.iter().any(|&d| d < 0);
        let strong_rhythm = rhythm >= 3 && duration_matches + 1 >= pairs.len();
        let issue = if [first, second]
            .iter()
            .any(|p| self.switches(p) * 2 >= p.len())
        {
            Some(Rejection::AlternatingSources)
        } else if self.alternating(first) || self.alternating(second) {
            Some(Rejection::WideAlternation)
        } else if rhythm <= 1 && !(melodic && contour && pairs.len() >= 5) {
            Some(Rejection::CommonPulse)
        } else if !(strong_rhythm && pairs.len() >= 5 || melodic && contour) {
            Some(Rejection::WeakShape)
        } else {
            None
        };
        if let Some(reason) = issue {
            self.stats.reject(reason, first);
            return None;
        }
        let transfer = melodic.then_some(shift);
        let mut occurrences = vec![
            self.occurrence(first, 0, melodic.then_some(0), vec![]),
            self.occurrence(second, lag, transfer, pairs),
        ];
        let same_phase = occurrences[0].meter == occurrences[1].meter;
        let mut stable_lag = None;
        if let Some(third) = third.filter(|p| self.switches(p) * 2 < r) {
            for (&x, &z) in first.iter().zip(third) {
                deviation = deviation.max(self.delta(x, z).abs_diff(2 * lag));
            }
            stable_lag = Some(lag);
            occurrences.push(self.occurrence(
                third,
                self.delta(a, third[0]),
                Some(0),
                first.iter().copied().zip(third.iter().copied()).collect(),
            ));
        }
        let kind = if stable_lag.is_some() {
            Kind::Ostinato
        } else {
            kind
        };
        let base = match kind {
            Kind::Ostinato => 90,
            Kind::Melody => 40,
            _ => 20,
        };
        let support = base
            + (5 * occurrences[1].pairs.len() + duration_matches + rhythm + usize::from(same_phase))
                as u16
            - 6 * edits as u16
            - (deviation * 128 / self.ppq) as u16;
        Some(Figure {
            kind,
            overlap: None,
            support,
            occurrences,
            rival: match kind {
                Kind::Melody => Reading::SharedRhythm,
                Kind::Ostinato => Reading::RepeatedMotif,
                _ => Reading::CommonSubdivision,
            },
            evidence: Evidence::Recurrence {
                intervals,
                onset_deltas,
                rests,
                duration_matches,
                max_deviation: deviation,
                edits,
                same_phase,
                stable_lag,
            },
        })
    }
}
