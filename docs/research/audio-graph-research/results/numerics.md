# Numerical equivalence

30 generated scenarios with edits (6000 samples each). *Differing* counts samples whose bit pattern differs from the reference interpreter; *max rel* is the largest absolute difference divided by the peak of that output column.

| variant | differing samples | max abs diff | max rel diff | passes a 1e-5 relative tolerance? |
|---|---|---|---|---|
| correct, serial | 0 of 720000 | 0.00e0 | 0.00e0 | yes |
| correct, 3 threads (deps) | 0 of 720000 | 0.00e0 | 0.00e0 | yes |
| M05 reverse summation order | 156330 of 720000 | 9.54e-7 | 3.66e-7 | yes |
| M17 pairwise summation | 132589 of 720000 | 9.54e-7 | 4.57e-7 | yes |
| M06 incremental ramps | 153739 of 720000 | 1.20e-4 | 5.09e-5 | no |
| M18 arrival-order summation, 3 threads | 120249 of 720000 | 1.43e-6 | 2.74e-7 | yes |

## Reproducibility across repeated parallel runs

The same scenario run 10 times; *distinct outputs* counts different bit patterns among the 10 runs.

| variant | scenarios | scenarios with more than one distinct output |
|---|---|---|
| correct, 3 threads | 10 | 0 |
| M18 arrival-order summation, 3 threads | 10 | 10 |
