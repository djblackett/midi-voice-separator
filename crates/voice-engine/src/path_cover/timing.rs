use super::{Error, Experiment};
use crate::midi::timeline::observations::{Class, Time};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Conflict {
    Incompatible(usize, usize),
    /// The selected prefix from this root through this note is impossible.
    Prefix {
        root: usize,
        from: usize,
        to: usize,
    },
    /// An attack shared by driver and delayed forces this suffix to fail.
    Synchronized {
        driver: usize,
        delayed: usize,
        note: usize,
    },
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Timing {
    /// First failure per inconsistent chain. Other chains are feasible.
    pub paths: Vec<Conflict>,
    pub synchronization_requested: bool,
    /// First extra failure, checked only when all paths pass independently.
    pub shared: Option<Conflict>,
}

impl Timing {
    pub fn relaxed(&self) -> bool {
        !self.paths.is_empty() || self.shared.is_some()
    }
}

impl Experiment<'_> {
    // All constraints propagate lower bounds forward. A later choice cannot
    // rescue an upper bound already exceeded by the earliest possible reading.
    fn release(&self, i: usize, after: Time) -> Result<Option<Time>, Error> {
        let w = self.view.window(i, self.policy).unwrap();
        let start = after.max(w.onset.0);
        let end = w
            .release
            .0
            .max(start.checked_add(w.min_duration).ok_or(Error::Overflow)?);
        Ok((start <= w.onset.1 && end <= w.release.1).then_some(end))
    }

    pub(super) fn validate(
        &self,
        paths: &[Vec<usize>],
        prev: &[Option<usize>],
        sync: bool,
    ) -> Result<Timing, Error> {
        let mut report = Timing {
            paths: vec![],
            synchronization_requested: sync,
            shared: None,
        };
        for path in paths {
            // Isolated notes, including percussion, retain their observation.
            let root = path[0];
            let mut end = self.release(root, 0)?.unwrap();
            for pair in path.windows(2) {
                let (from, to) = (pair[0], pair[1]);
                if self
                    .view
                    .compatibility(from, to, self.policy)
                    .unwrap()
                    .class
                    == Class::Incompatible
                {
                    report.paths.push(Conflict::Incompatible(from, to));
                    break;
                }
                if let Some(t) = self.release(to, end)? {
                    end = t
                } else {
                    report.paths.push(Conflict::Prefix { root, from, to });
                    break;
                }
            }
        }
        if sync && report.paths.is_empty() {
            let mut ends = vec![0; prev.len()];
            let mut cause = vec![None; prev.len()];
            for group in self.timeline.onsets() {
                let (start, driver) = group
                    .events
                    .clone()
                    .map(|i| {
                        let earliest = self.view.window(i, self.policy).unwrap().onset.0;
                        (prev[i].map_or(earliest, |p| earliest.max(ends[p])), i)
                    })
                    .max()
                    .unwrap();
                for i in group.events.clone() {
                    // Keep the last binding cross-path equality, even if
                    // the actual contradiction occurs several attacks later.
                    let w = self.view.window(i, self.policy).unwrap();
                    let own = prev[i].map_or(w.onset.0, |p| w.onset.0.max(ends[p]));
                    cause[i] = if start > own {
                        Some((driver, i))
                    } else {
                        prev[i].and_then(|p| cause[p])
                    };
                    let Some(t) = self.release(i, start)? else {
                        let (driver, delayed) = cause[i].ok_or(Error::InvalidCertificate)?;
                        report.shared = Some(Conflict::Synchronized {
                            driver,
                            delayed,
                            note: i,
                        });
                        return Ok(report);
                    };
                    ends[i] = t;
                }
            }
        }
        Ok(report)
    }
}
