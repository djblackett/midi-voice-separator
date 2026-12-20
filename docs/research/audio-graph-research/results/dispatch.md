# Static vs dynamic dispatch micro-benchmark

1000 processors (alternating one-pole and gain), one 64-sample block each, best of 5 runs of 3000 passes. The buffer is refilled before every pass.

| dispatch | ns per processor per block |
|---|---|
| enum match | 40.8 |
| Box<dyn Trait> | 40.8 |
