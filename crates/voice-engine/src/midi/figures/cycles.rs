use super::*;

const WIDTH: usize = 4;

#[derive(Clone, Copy)]
struct Path {
    notes: [usize; LENGTH],
    pulse: u64,
    deviation: u64,
    cost: u64,
}

impl Search<'_> {
    pub(super) fn cycles(&mut self) {
        let mut beam = Vec::with_capacity(WIDTH);
        let mut next = Vec::with_capacity(WIDTH * DEGREE);
        for (start, e) in self.events.iter().enumerate() {
            if e.channel == 9 || e.start == e.end || e.end - e.start > self.ppq {
                continue;
            }
            beam.clear();
            beam.push(Path {
                notes: [start; LENGTH],
                pulse: 0,
                deviation: 0,
                cost: 0,
            });
            let mut best: Option<Figure> = None;
            for depth in 1..LENGTH {
                next.clear();
                for path in &beam {
                    let last = path.notes[depth - 1];
                    for edge in &self.graph.rows[last].edges {
                        self.stats.extensions += 1;
                        let e = &self.events[edge.to];
                        if e.end == e.start
                            || e.end - e.start > self.ppq
                            || edge.onset_delta > self.ppq
                        {
                            continue;
                        }
                        let mut p = *path;
                        p.notes[depth] = edge.to;
                        if depth == 1 {
                            p.pulse = edge.onset_delta;
                        }
                        let error = p.pulse.abs_diff(edge.onset_delta);
                        if error * 6 > p.pulse {
                            continue;
                        }
                        // Once a repeat is due, discard paths incompatible with every period.
                        if depth >= 4 && !(2..=4).any(|k| self.periodic(&p.notes[..=depth], k)) {
                            self.stats
                                .reject(Rejection::InconsistentCycle, &p.notes[..=depth]);
                            continue;
                        }
                        p.deviation = p.deviation.max(error);
                        p.cost += 64 * edge.gap
                            + 128 * error
                            + self.ppq
                                * (u64::from(edge.motion.unsigned_abs())
                                    + 8 * u64::from(!edge.same_channel));
                        next.push(p);
                    }
                }
                if next.is_empty() {
                    break;
                }
                next.sort_unstable_by_key(|p| (p.cost, p.notes));
                self.stats.path_prunes += next.len().saturating_sub(WIDTH);
                next.truncate(WIDTH);
                std::mem::swap(&mut beam, &mut next);
                if depth < 5 {
                    continue;
                }
                for p in &beam {
                    if let Some(f) = self.cycle(&p.notes[..=depth], p.pulse, p.deviation) {
                        self.retain(&mut best, f);
                    }
                }
            }
            self.proposals.extend(best);
        }
    }

    fn periodic(&self, notes: &[usize], k: usize) -> bool {
        notes
            .iter()
            .zip(&notes[k..])
            .all(|(&i, &j)| self.events[i].pitch % 12 == self.events[j].pitch % 12)
    }

    fn cycle(&mut self, notes: &[usize], pulse: u64, deviation: u64) -> Option<Figure> {
        self.candidate(Kind::Arpeggio, notes);
        let period = (2..=4).find(|&k| 2 * k <= notes.len() && self.periodic(notes, k))?;
        let classes: Vec<_> = notes[..period]
            .iter()
            .map(|&i| self.events[i].pitch % 12)
            .collect();
        let mask = classes.iter().fold(0u16, |m, c| m | (1 << c));
        let pitches = notes.iter().map(|&i| self.events[i].pitch);
        let width = pitches.clone().max().unwrap() - pitches.min().unwrap();
        if mask.count_ones() < 3 || width > 24 {
            self.stats.reject(
                match mask.count_ones() {
                    1 => Rejection::CommonPulse,
                    2 => Rejection::Tremolo,
                    _ => Rejection::WideAlternation,
                },
                notes,
            );
            return None;
        }
        let alternating_registers = self.alternating(notes);
        let switches = self.switches(notes);
        let simultaneous_attacks = notes
            .iter()
            .filter(|&&i| {
                let tick = self.events[i].start;
                self.timeline.onsets()[self.timeline.onset_at_or_after(tick)]
                    .events
                    .len()
                    > 1
            })
            .count();
        let continuity_support = if alternating_registers || switches > 0 {
            0
        } else if pulse * 2 > self.ppq || simultaneous_attacks > 0 {
            20
        } else {
            50
        };
        let pairs = notes
            .iter()
            .copied()
            .zip(notes[period..].iter().copied())
            .collect();
        Some(Figure {
            kind: Kind::Arpeggio,
            overlap: None,
            occurrences: vec![self.occurrence(notes, 0, None, vec![])],
            support: 100 + notes.len() as u16 * 5 - (deviation * 24 / pulse) as u16,
            rival: if pulse * 2 > self.ppq {
                Reading::BrokenChord
            } else {
                Reading::IndependentStreams
            },
            evidence: Evidence::Cycle {
                period,
                classes,
                pairs,
                pulse,
                max_deviation: deviation,
                alternating_registers,
                switches,
                simultaneous_attacks,
                continuity_support,
            },
        })
    }
}
