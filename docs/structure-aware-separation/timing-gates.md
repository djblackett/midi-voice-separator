# T1 development criteria · 2026-12-19

Recorded after replaying C and inspecting B/B2 rows, before implementing or
selecting a tolerant graph. The piano Global link F1 loss from detected to timed
was 41.7 points and choir lost 50.1. This motivates testing availability first.
These are exploratory engineering gates on exposed development data.

- Require identical M2 ordered strict rows at every supported degree, immutable
  observations and tempo, deterministic forward edges, no simultaneous or drum
  links, and rejection of the long held-note negative controls. Reject an
  impossible joint timing even when both adjacent links are plausible.
- Use pooled original adjacent links with unique one-to-one observed endpoints.
  Never bridge a missing, duplicated or split note. Report hits over all original
  links too. Keep the strict degree-12 graph as a subset, with at most four extra
  edges per row. Keep extra non-reference edges below one per observed note
  on clean scores and two on C full. Count mask uncertainty separately.
- Target at least 98% conditional recall on 25 ms bleed and 10 ms jitter,
  at least 90% on combined mild and each full C timbre. Also show the
  investigation's more ambitious 98% full-transcription target. Report long
  rests separately. Require no loss on clean inputs.
- To justify complexity for retrieval, seek at least two percentage points over
  the stronger of snap, trim and their combination on combined mild and both
  C timbres. Report budgets and the simpler overlap ablations alongside.
  Treat an advantage bought by more edges as inconclusive until a matched
  budget comparison. No parameter search on the reserved families.
- A failure remains a useful experiment. No production promotion. Later T2
  should measure separation against the historical 75% mild link F1 ambition,
  clean degradation at most one point, and a separate membership gate.
