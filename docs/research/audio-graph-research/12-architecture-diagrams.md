# 12. Architecture diagrams

Mermaid source (renders on GitHub and most Markdown viewers) followed by a
plain-text version.

## 12.1 Control plane, data plane and reclamation

```mermaid
flowchart LR
  subgraph NRT[Control thread - may allocate]
    E[edit transaction] --> FP[footprint / conflict check]
    FP --> V[apply to copy of document + validate]
    V -->|invalid| R[reject; document unchanged]
    V --> C[compile Plan: order, slots, routing, PDC, buffers, patches]
    D[drop retired plans]
  end
  subgraph RT[Audio callback - no alloc, no free, no locks]
    P[peek publish queue] -->|act_time reached| A[adopt: move live state, apply patches]
    A --> X[process chunk up to next boundary]
    A --> Q2[push old plan]
  end
  C -->|SPSC publish, cap Q| P
  Q2 -->|SPSC return, cap Q+1| D
  EV[parameter events] -->|SPSC| RT
```

```
 control thread                                        audio thread
 ──────────────                                        ────────────
 txn ─► conflict? ─► copy+validate ─► compile ─► [publish queue, cap Q] ─► adopt at act_time
                          │                                                    │ move state into
                          └─► reject (unchanged)                               │ new plan's slots
 drop ◄──────────────────────────── [return queue, cap Q+1] ◄──── old plan ◄───┘
```

## 12.2 Adoption: what moves

```mermaid
flowchart TB
  subgraph Old[running plan v]
    o1[slot 0: OnePole live state + history]
    o2[slot 1: Delay live buffer]
    o3[slot 2: removed node]
  end
  subgraph New[plan v+1 built off-thread]
    n1[slot 0: new Gain fresh]
    n2[slot 1: placeholder for OnePole]
    n3[slot 2: placeholder for Delay]
  end
  o1 -- mem::swap --> n2
  o2 -- mem::swap --> n3
  Old -- pushed back with placeholders and removed node --> Reclaim[control thread drops it]
```

## 12.3 One callback

```
host block [now, now+B)
  pos = 0
  while pos < B:
     t = now + pos
     adopt every plan with act_time ≤ t      (transactions first)
     apply every parameter event with time ≤ t
     end = min(B, next plan time, next event time, pos + min FbDelay delay)
     for step in plan.steps:                 (FbRead*, then topological order)
         gather inputs (edge-id order; taps read ring if compensated or fading)
         kernel (params advance every sample)
         write output buffer and output-history ring; copy sinks to host
     pos = end
```

## 12.4 Verification harness

```mermaid
flowchart LR
  G[seeded generators: graphs, edits, events, invalid txns] --> S[Scenario]
  S --> RI[reference interpreter: per sample, recursion, path-enumerated PDC]
  S --> EX[compiled executor: serial / 2-4 threads, block sizes 1, 64, random]
  RI --> CMP{bit-exact compare}
  EX --> CMP
  S --> MT[metamorphic transforms] --> EX
  AN[closed forms + impulse oracle] --> CMPA{analytic checks}
  EX --> CMPA
  EX --> RTC[allocator + context-switch counters]
  F[fault flags M01-M20, O1] -.-> EX
```

## 12.5 Graph used in the latency-transition experiment

```
            ┌──► Latent (muted, reports L0 → L1) ──┐
 source ────┤                                      ├──► Bus ──► Sink
            └──────── tap(comp = L) ───────────────┘
```
