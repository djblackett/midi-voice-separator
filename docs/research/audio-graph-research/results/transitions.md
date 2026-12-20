# Latency-transition experiment

The compensated direct path of a two-path graph, when the parallel path's reported latency changes from L0 to L1 at sample 24000 (48 kHz). The latent path is muted, so the output is the direct path alone; its ideal steady state after the change is x[n - L1].

Columns: *step ratio* = largest sample-to-sample step in the transition region divided by the largest step anywhere in the input (values above 1 are a click); *HF excess* = energy of the second difference in the 1024 samples after the change relative to the ideal signal, in dB; *level dip* = lowest 64-sample RMS in that region relative to the ideal, in dB; *inexact samples* = samples after the change that differ from the ideal x[n - L1]. Every row was also checked bit-for-bit against the reference interpreter.

| signal | L0 -> L1 | policy | step ratio | HF excess dB | level dip dB | inexact samples | matches reference |
|---|---|---|---|---|---|---|---|
| sine 440 Hz | 0 -> 256 | jump | 13.26 | +23.3 | 0.0 | 0 | yes |
| sine 440 Hz | 0 -> 256 | crossfade 32 | 1.00 | +1.8 | -4.0 | 31 | yes |
| sine 440 Hz | 0 -> 256 | crossfade 128 | 1.00 | -0.2 | -6.2 | 127 | yes |
| sine 440 Hz | 0 -> 256 | crossfade 512 | 1.00 | -1.6 | -7.2 | 510 | yes |
| sine 440 Hz | 0 -> 256 | dip 128 | 1.00 | +0.1 | -11.5 | 127 | yes |
| sine 440 Hz | 0 -> 256 | dip 512 | 1.00 | -1.7 | -24.0 | 511 | yes |
| sine 440 Hz | 256 -> 0 | jump | 13.66 | +23.3 | 0.0 | 0 | yes |
| sine 440 Hz | 256 -> 0 | crossfade 32 | 1.43 | +2.2 | -1.1 | 31 | yes |
| sine 440 Hz | 256 -> 0 | crossfade 128 | 1.01 | +0.3 | -6.2 | 127 | yes |
| sine 440 Hz | 256 -> 0 | crossfade 512 | 1.00 | -0.9 | -7.6 | 510 | yes |
| sine 440 Hz | 256 -> 0 | dip 128 | 1.00 | +0.2 | -11.4 | 127 | yes |
| sine 440 Hz | 256 -> 0 | dip 512 | 1.00 | -1.6 | -22.2 | 511 | yes |
| sine 440 Hz | 100 -> 117 | jump | 15.44 | +25.0 | 0.0 | 0 | yes |
| sine 440 Hz | 100 -> 117 | crossfade 32 | 1.00 | +0.7 | 0.0 | 31 | yes |
| sine 440 Hz | 100 -> 117 | crossfade 128 | 1.00 | -0.2 | -1.5 | 127 | yes |
| sine 440 Hz | 100 -> 117 | crossfade 512 | 1.00 | -0.5 | -1.6 | 511 | yes |
| sine 440 Hz | 100 -> 117 | dip 128 | 1.00 | +0.2 | -10.9 | 127 | yes |
| sine 440 Hz | 100 -> 117 | dip 512 | 1.00 | -1.5 | -22.7 | 511 | yes |
| sine 5 kHz | 0 -> 256 | jump | 2.30 | +0.2 | 0.0 | 0 | yes |
| sine 5 kHz | 0 -> 256 | crossfade 32 | 1.02 | -0.0 | -1.3 | 30 | yes |
| sine 5 kHz | 0 -> 256 | crossfade 128 | 1.01 | -0.3 | -5.2 | 122 | yes |
| sine 5 kHz | 0 -> 256 | crossfade 512 | 1.00 | -1.2 | -6.1 | 490 | yes |
| sine 5 kHz | 0 -> 256 | dip 128 | 1.00 | -0.4 | -10.8 | 127 | yes |
| sine 5 kHz | 0 -> 256 | dip 512 | 1.00 | -1.8 | -22.9 | 511 | yes |
| sine 5 kHz | 256 -> 0 | jump | 1.55 | +0.2 | 0.0 | 0 | yes |
| sine 5 kHz | 256 -> 0 | crossfade 32 | 1.00 | -0.1 | -1.2 | 30 | yes |
| sine 5 kHz | 256 -> 0 | crossfade 128 | 1.00 | -0.3 | -5.0 | 122 | yes |
| sine 5 kHz | 256 -> 0 | crossfade 512 | 1.00 | -1.3 | -6.0 | 490 | yes |
| sine 5 kHz | 256 -> 0 | dip 128 | 1.00 | -0.4 | -10.6 | 127 | yes |
| sine 5 kHz | 256 -> 0 | dip 512 | 1.00 | -1.8 | -22.6 | 511 | yes |
| sine 5 kHz | 100 -> 117 | jump | 1.64 | +0.1 | 0.0 | 0 | yes |
| sine 5 kHz | 100 -> 117 | crossfade 32 | 1.03 | -0.0 | -0.6 | 31 | yes |
| sine 5 kHz | 100 -> 117 | crossfade 128 | 1.01 | -0.1 | -2.3 | 127 | yes |
| sine 5 kHz | 100 -> 117 | crossfade 512 | 1.00 | -0.7 | -2.6 | 511 | yes |
| sine 5 kHz | 100 -> 117 | dip 128 | 1.00 | -0.4 | -11.0 | 127 | yes |
| sine 5 kHz | 100 -> 117 | dip 512 | 1.00 | -1.8 | -23.0 | 511 | yes |
| noise | 0 -> 256 | jump | 1.00 | +0.0 | 0.0 | 0 | yes |
| noise | 0 -> 256 | crossfade 32 | 1.00 | -0.1 | -0.9 | 31 | yes |
| noise | 0 -> 256 | crossfade 128 | 1.00 | -0.2 | -2.8 | 127 | yes |
| noise | 0 -> 256 | crossfade 512 | 0.97 | -0.8 | -2.8 | 511 | yes |
| noise | 0 -> 256 | dip 128 | 1.00 | -0.4 | -9.4 | 127 | yes |
| noise | 0 -> 256 | dip 512 | 0.97 | -1.8 | -22.0 | 511 | yes |
| noise | 256 -> 0 | jump | 1.00 | +0.0 | 0.0 | 0 | yes |
| noise | 256 -> 0 | crossfade 32 | 1.00 | -0.1 | -0.9 | 31 | yes |
| noise | 256 -> 0 | crossfade 128 | 0.99 | -0.3 | -3.6 | 127 | yes |
| noise | 256 -> 0 | crossfade 512 | 0.99 | -0.8 | -3.9 | 511 | yes |
| noise | 256 -> 0 | dip 128 | 0.99 | -0.5 | -11.4 | 127 | yes |
| noise | 256 -> 0 | dip 512 | 0.99 | -1.8 | -23.6 | 511 | yes |
| noise | 100 -> 117 | jump | 1.00 | -0.0 | 0.0 | 0 | yes |
| noise | 100 -> 117 | crossfade 32 | 1.00 | -0.0 | -0.7 | 31 | yes |
| noise | 100 -> 117 | crossfade 128 | 1.00 | -0.2 | -3.2 | 127 | yes |
| noise | 100 -> 117 | crossfade 512 | 0.97 | -0.8 | -4.2 | 511 | yes |
| noise | 100 -> 117 | dip 128 | 1.00 | -0.4 | -11.2 | 127 | yes |
| noise | 100 -> 117 | dip 512 | 0.97 | -1.8 | -23.1 | 511 | yes |

Reading the table: a jump is exact from the first sample but produces a step whenever the signal is not already rough (it repeats |L1 - L0| input samples when compensation grows and skips them when it shrinks). For white noise the step metric cannot see a jump, because noise already contains steps of every size. A crossfade of N samples removes the step and is inexact for N samples; during it the output is a blend of two time-shifted copies, i.e. a comb filter, so tonal material loses level by an amount that depends on the phase difference (here up to 7.6 dB). A dip (fade out, jump, fade in) never blends two copies but always passes through silence. No policy is both continuous and exactly equal to an instant switch.
