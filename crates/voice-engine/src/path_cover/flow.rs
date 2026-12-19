//! Sparse incremental min-cost flow. Each new left vertex supplies one unit.
//! Reduced costs are nonnegative on the active residual network.
use super::{Error, Link};
use std::{cmp::Reverse, collections::BinaryHeap};

const SINK: usize = 0;
const ENDS: usize = 1;
const LINKS: usize = 2;
const FIRST: usize = 3;

struct Arc {
    to: usize,
    reverse: usize,
    capacity: usize,
    cost: i128,
}

struct Network {
    rows: Vec<Vec<Arc>>,
    potential: Vec<i128>,
    distance: Vec<i128>,
    via: Vec<(usize, usize)>,
    queue: BinaryHeap<Reverse<(i128, usize)>>,
    touched: Vec<usize>,
}

impl Network {
    fn reduced(&self, u: usize, arc: &Arc) -> Result<i128, Error> {
        let cost = arc
            .cost
            .checked_add(self.potential[u])
            .and_then(|c| c.checked_sub(self.potential[arc.to]))
            .ok_or(Error::Overflow)?;
        if cost < 0 {
            return Err(Error::InvalidCertificate);
        }
        Ok(cost)
    }

    fn add(&mut self, u: usize, v: usize, capacity: usize, cost: i64) {
        let (a, b) = (self.rows[u].len(), self.rows[v].len());
        self.rows[u].push(Arc {
            to: v,
            reverse: b,
            capacity,
            cost: i128::from(cost),
        });
        self.rows[v].push(Arc {
            to: u,
            reverse: a,
            capacity: 0,
            cost: -i128::from(cost),
        });
    }

    fn augment(&mut self, source: usize, remaining: &mut usize) -> Result<(), Error> {
        // The new row has no incoming residual arcs. Price it just tightly
        // enough to admit negative original costs without Bellman-Ford.
        let mut price = i128::MIN;
        for arc in &self.rows[source] {
            price = price.max(
                self.potential[arc.to]
                    .checked_sub(arc.cost)
                    .ok_or(Error::Overflow)?,
            );
        }
        self.potential[source] = price;
        self.distance[source] = 0;
        self.touched.push(source);
        self.queue.push(Reverse((0, source)));
        let stop = loop {
            let Reverse((d, u)) = self.queue.pop().ok_or(Error::Infeasible)?;
            if u == SINK {
                break d;
            }
            if d != self.distance[u] {
                continue;
            }
            // Charge even unsuccessful subproblems to the same search budget.
            *remaining = remaining
                .checked_sub(self.rows[u].len())
                .ok_or(Error::WorkBudget)?;
            for (index, arc) in self.rows[u].iter().enumerate() {
                if arc.capacity == 0 {
                    continue;
                }
                let v = arc.to;
                let reduced = self.reduced(u, arc)?;
                let next = d.checked_add(reduced).ok_or(Error::Overflow)?;
                if next < self.distance[v] {
                    if self.distance[v] == i128::MAX {
                        self.touched.push(v)
                    }
                    self.distance[v] = next;
                    self.via[v] = (u, index);
                    self.queue.push(Reverse((next, v)));
                }
            }
        };
        // Truncated shortest distances minus a common constant. Unseen
        // vertices (and tentative labels >= stop) need no update.
        self.queue.clear();
        for v in self.touched.drain(..) {
            let d = std::mem::replace(&mut self.distance[v], i128::MAX);
            if d < stop {
                self.potential[v] = self.potential[v]
                    .checked_sub(stop - d)
                    .ok_or(Error::Overflow)?;
            }
        }
        let mut v = SINK;
        while v != source {
            let (u, index) = self.via[v];
            let rev = self.rows[u][index].reverse;
            self.rows[u][index].capacity -= 1;
            self.rows[v][rev].capacity += 1;
            v = u;
        }
        Ok(())
    }
}

pub(super) fn solve(
    n: usize,
    edges: &[Link],
    forced: &[Option<usize>],
    birth: i64,
    min: usize,
    max: usize,
    remaining: &mut usize,
) -> Result<Vec<Option<usize>>, Error> {
    let size = FIRST + 2 * n;
    let mut net = Network {
        rows: (0..size).map(|_| Vec::new()).collect(),
        potential: vec![0; size],
        distance: vec![i128::MAX; size],
        via: vec![(0, 0); size],
        queue: BinaryHeap::new(),
        touched: vec![],
    };
    // Bypass redundant hubs to avoid scanning their high-degree reverse rows.
    let pinned = forced.iter().flatten().count();
    if min > n - pinned {
        return Err(Error::Infeasible);
    }
    let ends = if max < n - pinned {
        net.add(ENDS, SINK, max, 0);
        ENDS
    } else {
        SINK
    };
    let links = if min > 0 {
        net.add(LINKS, SINK, n - min - pinned, 0);
        LINKS
    } else {
        SINK
    };
    let right = FIRST + n;
    for (i, target) in forced.iter().enumerate() {
        net.add(right + i, links, 1, 0);
        if target.is_none() {
            net.add(FIRST + i, ends, 1, birth)
        }
    }
    for &Link { from, to, cost } in edges {
        net.add(FIRST + from, right + to, 1, cost)
    }
    let mut next = forced.to_vec();
    for (i, slot) in next.iter().enumerate() {
        if slot.is_none() {
            net.augment(FIRST + i, remaining)?
        }
    }
    // All supplies are now active. No negative reduced residual arc implies
    // no improving circulation, even through a saturated count constraint.
    for (u, row) in net.rows.iter().enumerate() {
        for arc in row.iter().filter(|a| a.capacity > 0) {
            net.reduced(u, arc)?;
        }
    }
    for (i, slot) in next.iter_mut().enumerate() {
        for a in &net.rows[FIRST + i] {
            if a.to >= right && a.capacity == 0 {
                *slot = Some(a.to - right)
            }
        }
    }
    Ok(next)
}
