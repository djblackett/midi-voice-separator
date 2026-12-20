# 4. Reference interpreter

`src/reference.rs` (about 500 lines) is the executable form of chapter 3. Its
goal is to be obviously right, not fast.

## Design choices that keep it independent

| aspect | reference interpreter | compiled executor |
|---|---|---|
| time step | one sample | chunks of a host block |
| evaluation order | demand-driven recursion with memoisation, nodes visited by id | precomputed topological schedule |
| feedback | FbDelay outputs computed first each sample, inputs consumed last | FbDelay split into read/write steps; chunk ≤ min delay |
| output history | full per-node `Vec` (trimmed far behind the horizon) | power-of-two ring per node indexed by absolute time |
| delay lines | `Vec` of every input written (own clock) | ring with write index |
| latency compensation | explicit enumeration of every path (exponential) | single dynamic-programming pass |
| parameters | `start` time and closed-form value per sample | step counter |
| state across edits | diff of incarnations at the edit sample | migration table + patches applied on the audio thread |
| storage | `BTreeMap`s | flat vectors and slots |

Shared with the executor, and therefore *not* independently verified by the
differential tests: the graph document and validation (`model.rs`), the
definitional source functions (`spec::noise`, `spec::sine`) and the
compatibility rule for state transfer. Validation is checked separately by
hand-written invalid cases (family E) and by mutant M16.

## Edit semantics as implemented

At sample `n`, for every committed transaction with activation time `n`, in
commit order:

1. apply the operations to a copy of the graph (validation must succeed; a
   disagreement with the controller is reported as a failure);
2. keep every node whose incarnation is unchanged; for a new incarnation
   created by `Replace` with a compatible transfer, move the old processor
   state *and* output history into it; create the rest fresh with zero
   history starting at `n`;
3. recompute compensation by path enumeration and retarget each surviving
   edge's tap (§3.6.1); new edges start at their compensation with no fade;
4. apply effects in operation order: parameter ramps (from the value used at
   `n-1`), node resets, global reset.

Then parameter events with time `n`; then the sample is computed.

## Analytically tractable processors

All processors were chosen so that impulse and step responses have closed
forms (delay: shifted impulse; one-pole: `a(1-a)^n`; gain ramps: linear;
feedback loop with gain `g` and delay `d`: `g^k` at `k·d`; latent: shifted
impulse; Mul of two aligned impulses: one impulse). Family A checks these
closed forms against the executor without using the reference, so a bug
shared by both implementations of a formula would still be caught there.
