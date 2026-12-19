# T2 provisional gates · 2026-12-19

Set after M5B and the tiny solver tests, before the T2 population run. These
are exploratory thresholds on exposed data. Keep the M5B base weights and
bounded12 with synchronized attacks as the primary hypothesis.

- Require feasible outputs on 100% of trials, with no silent substitutions,
  illegal links, changed observations or held-chord intrusions. Report proof
  coverage separately. Check every returned joint partition independently.
- Use at most 64 generated relaxations, 12 million total residual scans and
  64 repair deletions per setting. Require no hard refusals and agreement
  with exhaustive timing-constrained optima where a proof is claimed.
- Allow at most one percentage point of loss against strict12 on clean
  development and B clean in conditional F1, full F1 and membership.
- Seek at least 75% conditional F1 on mild. To warrant the extra machinery,
  require two points over the best fixed preprocessing control on conditional
  F1, no full F1 loss and no membership loss on mild and each C timbre.
  Compare metrics separately to the highest control in each column.
- For the constraint itself seek positive paired membership change over the
  same relaxed objective, without greater fragmentation. Report paired 95%
  family bootstrap intervals and uncertainty around zero. A valid interpretation
  alone cannot establish a musical gain. No independent confirmation here.
