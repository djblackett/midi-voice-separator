# 3. Formal semantics of the reference audio graph

This chapter is normative: the reference interpreter (`src/reference.rs`) and
the compiled executor (`src/plan.rs`, `src/exec.rs`) are two independent
implementations of exactly these rules, and the verification harness checks
that they agree bit for bit.

## 3.1 Time, samples and numbers

* Time is a sample index `n ∈ ℕ` on one global clock starting at 0. The sample
  rate `sr` is a label: no processor except `Sine` depends on it, so it only
  determines deadlines (`B / sr` for a block of `B` samples).
* Samples are IEEE-754 `f32`. Every formula below is evaluated in `f32` in the
  order written, with no fused multiply-add and no reassociation (Rust does
  not contract floating-point expressions unless asked). Two implementations
  that follow the formulas therefore agree **bit for bit**; this is the
  equivalence the harness checks. `-0.0` and `+0.0` are treated as equal.
* Meaning is defined **per sample**. A host block of `B` samples is only a
  scheduling unit: for any partition of time into blocks the output must be
  identical ("block-size independence").

## 3.2 Graph

A graph is a set of nodes and a set of edges.

**Node** `v = (id, kind, ch, params, delay, max_delay, latency, bypass, mute, inc)`.

* `id` is a stable user-visible identity; `inc` (incarnation) identifies the
  processor *instance*. State belongs to the incarnation (§3.7).
* `ch ∈ {1, 2}` is the channel count of the output. Input ports expect `ch`
  channels, except `Pan`, whose main input is mono and output stereo.
* Kinds: sources `Noise{seed}`, `Sine{freq}`, `Impulse{at}`, `Dc`; processors
  `Gain`, `Pan`, `OnePole`, `Delay`, `FbDelay`, `Latent`, `Compressor`, `Mul`,
  `Bus`, `Sink`.

**Edge** `e = (id, from, to, port, gain, inc)` with `port ∈ {Main, Side}`.
`Side` is only valid into `Compressor` and `Mul` (sidechain). Edge ids define
the **summation order** (ascending).

**Channel rule.** An edge from a node with `c_out` channels into a port
expecting `c_in` channels is valid iff `c_out = c_in`, or `c_out = 1` (a mono
signal is duplicated to every channel). Stereo into mono is rejected.

### 3.2.1 Supported topologies and feedback

Let `D` be the *dependency graph*: all edges except those leaving an `FbDelay`.
A graph is valid only if `D` is acyclic. Consequently:

* Every cycle must pass through at least one `FbDelay` with `delay ≥ 1`.
* Instantaneous (algebraic, delay-free) feedback is **rejected**, never solved.
  A delay-free loop `y = f(y + x)` has no defined value per sample without an
  implicit solver; JACK2 and PipeWire avoid it by turning loop links into
  one-period-delayed links (§2), Faust by an implicit one-sample delay in `~`.
  Here the delay is explicit and visible in the graph.
* An `FbDelay` output at `n` depends only on its inputs at `≤ n - d`. The
  executor therefore splits a host block into chunks of at most
  `min d` samples over all `FbDelay` nodes, which preserves per-sample
  semantics for any `d ≥ 1` (§5.4).

Other validity rules: no self-loops, no edges into sources or out of sinks,
unique ids, parameters finite, `delay ≤ max_delay ≤ config.max_delay`,
`FbDelay.delay ≥ 1`, `latency ≤ config.max_latency`, every compensation tap
`≤ config.max_latency`, bypass not allowed on sources or `FbDelay`.

## 3.3 Parameters

Each node has up to four parameters; each edge has one (its gain). A
parameter has a current target `to`, a ramp start value `from`, a ramp length
`len` and a start time `s`. Its value at sample `n ≥ s` is

```
v(n) = to                                    if len = 0 or n - s + 1 ≥ len
v(n) = from + (to - from) * ((n - s + 1) / len)   otherwise (the division in f32)
```

Setting a parameter at time `t` sets `from := v(t-1)` (the value used for the
previous sample), `to`, `len`, `s := t`. A parameter advances every sample
whether or not its node is bypassed or muted. The accumulating form
`v += step` is **not** equivalent (rounding drifts) and is used as mutant M06.

## 3.4 Input summation and latency-compensation taps

Every node keeps an **output history** `h_v(m)`, defined for all `m`:
`h_v(m) = 0` before the node's incarnation was created, and equal to its
output at `m` afterwards.

Each edge `e` reads its source through a *tap* with current offset `cur(e)`
(the compensation, §3.6). Without a transition the tap value is
`r_e(n) = h_from(n - cur)`. The input of port `p` of node `v` is

```
acc := 0
for e in edges into (v, p), ascending edge id:
    acc := acc + gain_e(n) * r_e(n)        (per channel, mono sources duplicated)
```

## 3.5 Processor formulas (per sample `n`, per channel `c`)

`x` is the main input, `s` the side input, `p0..p3` parameter values at `n`.
Unless noted, a **bypassed** node outputs `x` (Pan: `x` on both channels) and
its state does not change ("frozen"). A **muted** node outputs exactly `0.0`
after computing (state continues).

| kind | output | state update | bypass |
|---|---|---|---|
| Noise | `noise(seed,n,c) * p0` | none | not allowed |
| Sine | `sin(2π·freq·n/sr) * p0` (sine evaluated in f64, rounded to f32) | none | not allowed |
| Impulse | `(n = at ? 1 : 0) * p0` | none | not allowed |
| Dc | `p0` | none | not allowed |
| Gain | `x * p0` | none | `x` |
| Pan | `L = x*(1 - p0)`, `R = x*p0` | none | `x`, `x` |
| OnePole | `y := y + p0*(x - y)`; output `y` | `y` | `x`, frozen |
| Delay | own-clock line: write `x`, output the value written `delay` writes ago (0 if fewer) | line | `x`, frozen (clock pauses) |
| Latent | `p0 * x(n - latency)` (absolute-time input history) | history | `x(n - latency)`: latency-preserving bypass, history continues |
| Compressor | `k = max_c |key_c|`, key = side if any side edge exists else main; `coef = k > e ? p2 : p3`; `e := e + coef*(k - e)`; `over = e - p0`; `g = over > 0 ? 1/(1 + p1*over) : 1`; output `x*g` | envelope `e` | `x`, frozen |
| Mul | `x * s` (s = 0 with no side edge) | none | `x` |
| Bus, Sink | `x` | none | `x` |
| FbDelay | `x(n - delay)` of its own absolute-time input history | history | not allowed |

`Delay` is an *intentional* delay and reports no latency. `Latent` models a
look-ahead plugin: its delay is *reported latency* and is compensated.

## 3.6 Latency compensation

* `L(v) = latency` for `Latent`, else 0 (also when muted or bypassed).
* An edge is *aligned* unless it leaves an `FbDelay` (feedback paths are never
  compensated: compensation can only add delay, and adding delay inside a loop
  changes the loop, it cannot remove latency) or it is a sidechain edge with
  sidechain compensation disabled.
* Arrival `A(v) = max over aligned in-edges e of A(from) + L(from)`; 0 if none.
* `comp(e) = A(to) - (A(from) + L(from))` for aligned edges, 0 otherwise.
* With sink alignment, `total = max A(sink)` and aligned edges into a sink get
  `comp += total - A(sink)` so every sink has the same total latency.

The objective is **alignment at every summing point** (including sidechain
keys) relative to a common time origin at the sources, at the cost of added
delay. Limitations: sources are assumed simultaneous (no input-monitoring
latency), feedback paths are not aligned, and compensation is bounded by
`max_latency`.

### 3.6.1 Changing compensation during playback

When a transaction at time `t` changes `comp(e)` from `c0` to `c1`, the tap
transitions according to the configured policy, with `w_k = (k+1)/N` for the
`k`-th sample after `t`:

* **Jump**: `r(n) = h(n - c1)` immediately.
* **Crossfade(N)**: `r(n) = h(n - c0)*(1 - w_k) + h(n - c1)*w_k` for `k < N`.
* **Dip(N)**: with `N1 = ⌊N/2⌋`, `N2 = N - N1`: `h(n - c0)*(1 - (k+1)/N1)` for
  `k < N1`, then `h(n - c1)*((k - N1 + 1)/N2)`.

Rules that make sequential edits well defined: several changes at the *same*
sample collapse into one transition from the value in force before that sample
(and none if it returns to it); a change during a running transition restarts
from the current target (`old := cur`), which may itself be discontinuous.
Only Jump keeps the output exactly equal to the instant-switch result; the
other policies trade `N` inexact samples for continuity (chapter 7).

## 3.7 Edits and state

Edits are **transactions**: an ordered list of operations with one activation
time `t`. A transaction is applied to a copy of the graph; if any operation
fails or the resulting graph is invalid, nothing changes (intermediate states
may be invalid, e.g. while rerouting). Committed transactions take effect in
commit order; all transactions with activation time `t` are applied, in
commit order, before sample `t` is computed; then parameter events with time
`t` are applied in submission order.

Which state survives:

| operation | identity | processor state | output history | parameters |
|---|---|---|---|---|
| unrelated edit | kept | kept | kept | kept (ramps continue) |
| reconnect, move insert, change send | kept | kept | kept | kept |
| add node | new incarnation | fresh | zeros before creation | initial values |
| remove node | gone | dropped (after tail policy) | dropped | — |
| SetParam / SetEdgeGain | kept | kept | kept | ramp from `v(t-1)` |
| SetDelay | kept | kept; read tap moves | kept | kept |
| SetLatency | kept | kept; read tap moves; compensation transitions | kept | kept |
| bypass / mute | kept | frozen while bypassed / continues while muted | continues | continue |
| Replace, transfer and compatible (same kind, channels, capacity) | new incarnation | **carried over** | carried over | new initial values |
| Replace otherwise | new incarnation | fresh | zeros | new initial values |
| ResetState(node) | kept | fresh | kept | kept |
| ResetState(all) | kept | fresh everywhere | cleared everywhere | kept; transitions end |

Removal tail policies (`model::sugar::Tail`) are defined as two transactions:
`FadeOut(N)` ramps every outgoing edge gain to 0 over N samples, then removes
the node at `t + N`; `RingOut(N)` disconnects the inputs at `t` and removes the
node at `t + N`, so a delay or reverb tail drains naturally. Moving an insert
is a set of disconnect/connect operations in one transaction, so the node's
identity, and therefore its buffers, move with it.

## 3.8 Outputs

Sinks are mapped to host columns by configuration (two columns per sink; a
mono sink is duplicated). Every node is evaluated at every sample, including
nodes that cannot reach a sink, so that their state and output history
evolve exactly as if they were audible. This makes dead-node elimination a
semantics-*changing* transformation unless it can prove the history will never
be observed (chapter 5).
