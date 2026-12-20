# Experiment 3: downstream effects of repair (held-out cases)

Export F1 uses mir_eval's default tolerances (onset 50 ms; offset max(50 ms, 20% of the reference
duration); exact pitch) with greedy one-to-one matching, not mir_eval itself. Link F1 is V2's
PathCover/strict separation. QBE recall is pooled over reference occurrences of exactly repeating
4-quarter figures; correspondence accuracy is the share of matched note pairs that pair the right
reference notes. Debt = residual errors + 2 x accepted false corrections (a model, not a user study).

## synth design

| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| none | – | – | 0.887 | 0.480 | 0.334 | 0.99 | 0.17 | 0.99 | 2144 | 2144 |
| preprocess | – | – | 0.887 | 0.483 | 0.331 | 0.99 | 0.17 | 1.00 | 2097 | 2097 |
| symbolic | 199 | 22 | 0.894 | 0.487 | 0.338 | 0.99 | 0.17 | 0.99 | 1988 | 2032 |
| symbolic+pattern | 208 | 26 | 0.894 | 0.487 | 0.338 | 0.99 | 0.17 | 0.99 | 1987 | 2039 |
| audio-assisted | 349 | 15 | 0.909 | 0.492 | 0.344 | 0.99 | 0.16 | 1.00 | 1859 | 1889 |
| recommended | 338 | 12 | 0.909 | 0.492 | 0.345 | 0.99 | 0.16 | 0.99 | 1868 | 1892 |
| oracle-spurious | – | – | 0.907 | 0.491 | 0.343 | 0.99 | 0.17 | 1.00 | 1782 | 1782 |
| oracle-octave | – | – | 0.910 | 0.494 | 0.340 | 1.00 | 0.16 | 1.00 | 1977 | 1977 |
| oracle-split | – | – | 0.906 | 0.518 | 0.325 | 1.00 | 0.16 | 1.00 | 1626 | 1626 |
| oracle-merged | – | – | 0.906 | 0.516 | 0.361 | 1.00 | 0.16 | 0.99 | 1972 | 1972 |
| oracle-onset | – | – | 0.887 | 0.480 | 0.334 | 0.99 | 0.17 | 0.99 | 2144 | 2144 |
| oracle-duration | – | – | 0.887 | 0.553 | 0.364 | 0.99 | 0.17 | 0.99 | 1572 | 1572 |
| oracle-missing | – | – | 0.913 | 0.516 | 0.319 | 1.00 | 0.16 | 1.00 | 1764 | 1764 |
| oracle-all | – | – | 0.997 | 0.666 | 0.372 | 1.00 | 0.14 | 1.00 | 154 | 154 |

Oracle gain over no repair (prioritisation): change in each measure when one category is
repaired perfectly.

| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |
| --- | --: | --: | --: | --: | --: |
| spurious | 0.020 | 0.011 | 0.009 | -0.00 | -362 |
| octave | 0.024 | 0.014 | 0.006 | 0.01 | -167 |
| split | 0.019 | 0.037 | -0.009 | 0.01 | -518 |
| merged | 0.020 | 0.036 | 0.028 | 0.01 | -172 |
| onset | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| duration | 0.000 | 0.073 | 0.030 | 0.00 | -572 |
| missing | 0.026 | 0.036 | -0.015 | 0.01 | -380 |

## synth held-out families

| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| none | – | – | 0.783 | 0.691 | 0.325 | 1.00 | 0.17 | 0.98 | 5163 | 5163 |
| preprocess | – | – | 0.841 | 0.725 | 0.298 | 1.00 | 0.16 | 0.98 | 3703 | 3703 |
| symbolic | 1062 | 13 | 0.826 | 0.730 | 0.324 | 1.00 | 0.17 | 0.98 | 4127 | 4153 |
| symbolic+pattern | 1104 | 13 | 0.828 | 0.732 | 0.322 | 1.00 | 0.17 | 0.98 | 4085 | 4111 |
| audio-assisted | 2077 | 36 | 0.869 | 0.772 | 0.325 | 1.00 | 0.17 | 0.99 | 3158 | 3230 |
| recommended | 1756 | 36 | 0.858 | 0.755 | 0.330 | 1.00 | 0.17 | 0.98 | 3479 | 3551 |
| oracle-spurious | – | – | 0.889 | 0.795 | 0.314 | 1.00 | 0.17 | 1.00 | 2785 | 2785 |
| oracle-octave | – | – | 0.783 | 0.691 | 0.325 | 1.00 | 0.17 | 0.98 | 5163 | 5163 |
| oracle-split | – | – | 0.868 | 0.857 | 0.285 | 1.00 | 0.14 | 0.98 | 2378 | 2378 |
| oracle-merged | – | – | 0.783 | 0.691 | 0.325 | 1.00 | 0.17 | 0.98 | 5163 | 5163 |
| oracle-onset | – | – | 0.783 | 0.691 | 0.325 | 1.00 | 0.17 | 0.98 | 5163 | 5163 |
| oracle-duration | – | – | 0.783 | 0.773 | 0.316 | 1.00 | 0.17 | 0.98 | 4334 | 4334 |
| oracle-missing | – | – | 0.783 | 0.691 | 0.325 | 1.00 | 0.17 | 0.98 | 5163 | 5163 |
| oracle-all | – | – | 1.000 | 1.000 | 0.274 | 1.00 | 0.14 | 1.00 | 0 | 0 |

Oracle gain over no repair (prioritisation): change in each measure when one category is
repaired perfectly.

| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |
| --- | --: | --: | --: | --: | --: |
| spurious | 0.106 | 0.103 | -0.011 | 0.00 | -2378 |
| octave | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| split | 0.085 | 0.165 | -0.040 | 0.00 | -2785 |
| merged | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| onset | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| duration | 0.000 | 0.082 | -0.009 | 0.00 | -829 |
| missing | 0.000 | 0.000 | 0.000 | 0.00 | 0 |

## synth clean (variations only)

| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| none | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| preprocess | – | – | 0.955 | 0.874 | 0.971 | 1.00 | 0.14 | 1.00 | 1266 | 1266 |
| symbolic | 19 | 19 | 0.999 | 0.999 | 0.971 | 1.00 | 0.14 | 1.00 | 19 | 57 |
| symbolic+pattern | 19 | 19 | 0.999 | 0.999 | 0.971 | 1.00 | 0.14 | 1.00 | 19 | 57 |
| audio-assisted | 10 | 10 | 0.999 | 0.999 | 0.971 | 1.00 | 0.14 | 1.00 | 10 | 30 |
| recommended | 10 | 10 | 0.999 | 0.999 | 0.971 | 1.00 | 0.14 | 1.00 | 10 | 30 |
| oracle-spurious | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-octave | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-split | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-merged | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-onset | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-duration | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-missing | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |
| oracle-all | – | – | 1.000 | 1.000 | 0.970 | 1.00 | 0.14 | 1.00 | 0 | 0 |

Oracle gain over no repair (prioritisation): change in each measure when one category is
repaired perfectly.

| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |
| --- | --: | --: | --: | --: | --: |
| spurious | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| octave | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| split | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| merged | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| onset | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| duration | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| missing | 0.000 | 0.000 | 0.000 | 0.00 | 0 |

## Basic Pitch held-out pieces

| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| none | – | – | 0.786 | 0.431 | 0.242 | 0.94 | 0.49 | 0.94 | 6360 | 6360 |
| preprocess | – | – | 0.644 | 0.274 | 0.259 | 0.65 | 0.41 | 0.96 | 7847 | 7847 |
| symbolic | 188 | 6 | 0.793 | 0.435 | 0.243 | 0.94 | 0.54 | 0.94 | 6202 | 6214 |
| symbolic+pattern | 211 | 8 | 0.794 | 0.435 | 0.243 | 0.94 | 0.52 | 0.94 | 6191 | 6207 |
| audio-assisted | 898 | 72 | 0.813 | 0.446 | 0.248 | 0.91 | 0.53 | 0.95 | 5724 | 5868 |
| recommended | 897 | 72 | 0.813 | 0.446 | 0.249 | 0.91 | 0.53 | 0.95 | 5725 | 5869 |
| oracle-spurious | – | – | 0.861 | 0.472 | 0.252 | 0.93 | 0.55 | 0.95 | 4478 | 4478 |
| oracle-octave | – | – | 0.820 | 0.444 | 0.246 | 0.94 | 0.52 | 0.93 | 6154 | 6154 |
| oracle-split | – | – | 0.819 | 0.479 | 0.240 | 0.94 | 0.54 | 0.94 | 5058 | 5058 |
| oracle-merged | – | – | 0.800 | 0.461 | 0.249 | 0.94 | 0.51 | 0.94 | 6176 | 6176 |
| oracle-onset | – | – | 0.786 | 0.431 | 0.242 | 0.94 | 0.49 | 0.94 | 6360 | 6360 |
| oracle-duration | – | – | 0.786 | 0.596 | 0.259 | 0.94 | 0.49 | 0.94 | 4354 | 4354 |
| oracle-missing | – | – | 0.836 | 0.478 | 0.203 | 0.94 | 0.59 | 0.89 | 5417 | 5417 |
| oracle-all | – | – | 0.999 | 0.753 | 0.232 | 0.94 | 0.63 | 0.88 | 281 | 281 |

Oracle gain over no repair (prioritisation): change in each measure when one category is
repaired perfectly.

| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |
| --- | --: | --: | --: | --: | --: |
| spurious | 0.074 | 0.042 | 0.010 | -0.01 | -1882 |
| octave | 0.034 | 0.013 | 0.004 | 0.00 | -206 |
| split | 0.033 | 0.048 | -0.002 | 0.00 | -1302 |
| merged | 0.013 | 0.031 | 0.007 | 0.00 | -184 |
| onset | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| duration | 0.000 | 0.165 | 0.017 | 0.00 | -2006 |
| missing | 0.049 | 0.047 | -0.039 | 0.00 | -943 |

## held-out pieces, design corruption

| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| none | – | – | 0.887 | 0.517 | 0.175 | 0.98 | 0.75 | 0.87 | 1402 | 1402 |
| preprocess | – | – | 0.876 | 0.496 | 0.176 | 0.94 | 0.73 | 0.87 | 1547 | 1547 |
| symbolic | 98 | 10 | 0.892 | 0.520 | 0.175 | 1.00 | 0.74 | 0.87 | 1324 | 1344 |
| symbolic+pattern | 101 | 14 | 0.892 | 0.520 | 0.175 | 1.00 | 0.74 | 0.87 | 1328 | 1356 |
| audio-assisted | 357 | 179 | 0.878 | 0.514 | 0.185 | 1.00 | 0.72 | 0.89 | 1419 | 1777 |
| recommended | 193 | 45 | 0.894 | 0.522 | 0.175 | 1.00 | 0.73 | 0.87 | 1304 | 1394 |
| oracle-spurious | – | – | 0.907 | 0.529 | 0.175 | 0.98 | 0.74 | 0.87 | 1161 | 1161 |
| oracle-octave | – | – | 0.913 | 0.531 | 0.174 | 1.00 | 0.72 | 0.86 | 1279 | 1279 |
| oracle-split | – | – | 0.908 | 0.552 | 0.166 | 0.98 | 0.71 | 0.87 | 1068 | 1068 |
| oracle-merged | – | – | 0.903 | 0.543 | 0.194 | 0.98 | 0.74 | 0.86 | 1306 | 1306 |
| oracle-onset | – | – | 0.887 | 0.517 | 0.175 | 0.98 | 0.75 | 0.87 | 1402 | 1402 |
| oracle-duration | – | – | 0.887 | 0.590 | 0.181 | 0.98 | 0.75 | 0.87 | 1031 | 1031 |
| oracle-missing | – | – | 0.909 | 0.546 | 0.170 | 0.98 | 0.67 | 0.86 | 1184 | 1184 |
| oracle-all | – | – | 0.997 | 0.690 | 0.187 | 0.98 | 0.65 | 0.86 | 118 | 118 |

Oracle gain over no repair (prioritisation): change in each measure when one category is
repaired perfectly.

| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |
| --- | --: | --: | --: | --: | --: |
| spurious | 0.021 | 0.012 | 0.000 | 0.00 | -241 |
| octave | 0.026 | 0.014 | -0.000 | 0.02 | -123 |
| split | 0.021 | 0.035 | -0.008 | 0.00 | -334 |
| merged | 0.017 | 0.026 | 0.020 | 0.00 | -96 |
| onset | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| duration | 0.000 | 0.073 | 0.006 | 0.00 | -371 |
| missing | 0.023 | 0.030 | -0.005 | 0.00 | -218 |

## held-out pieces, held-out families

| policy | accepted | false corr. | note F1 | on+off F1 | link F1 | QBE recall | QBE prec. | corr. acc. | residual errors | debt |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| none | – | – | 0.775 | 0.678 | 0.128 | 0.79 | 0.67 | 0.85 | 3111 | 3111 |
| preprocess | – | – | 0.824 | 0.716 | 0.121 | 0.90 | 0.71 | 0.85 | 2378 | 2378 |
| symbolic | 316 | 7 | 0.794 | 0.695 | 0.128 | 0.83 | 0.67 | 0.86 | 2810 | 2824 |
| symbolic+pattern | 391 | 12 | 0.799 | 0.701 | 0.125 | 0.88 | 0.70 | 0.85 | 2745 | 2769 |
| audio-assisted | 1271 | 192 | 0.822 | 0.729 | 0.126 | 0.79 | 0.76 | 0.88 | 2229 | 2613 |
| recommended | 851 | 43 | 0.823 | 0.720 | 0.130 | 0.85 | 0.70 | 0.83 | 2346 | 2432 |
| oracle-spurious | – | – | 0.872 | 0.769 | 0.117 | 0.73 | 0.75 | 0.86 | 1734 | 1734 |
| oracle-octave | – | – | 0.775 | 0.678 | 0.128 | 0.79 | 0.67 | 0.85 | 3111 | 3111 |
| oracle-split | – | – | 0.846 | 0.818 | 0.108 | 0.94 | 0.62 | 0.85 | 1652 | 1652 |
| oracle-merged | – | – | 0.775 | 0.678 | 0.128 | 0.79 | 0.67 | 0.85 | 3111 | 3111 |
| oracle-onset | – | – | 0.775 | 0.678 | 0.128 | 0.79 | 0.67 | 0.85 | 3111 | 3111 |
| oracle-duration | – | – | 0.775 | 0.749 | 0.129 | 0.79 | 0.67 | 0.85 | 2670 | 2670 |
| oracle-missing | – | – | 0.792 | 0.696 | 0.123 | 0.90 | 0.70 | 0.85 | 2913 | 2913 |
| oracle-all | – | – | 0.988 | 0.967 | 0.099 | 1.00 | 0.64 | 0.88 | 76 | 76 |

Oracle gain over no repair (prioritisation): change in each measure when one category is
repaired perfectly.

| category | Δ note F1 | Δ on+off F1 | Δ link F1 | Δ QBE recall | Δ residual |
| --- | --: | --: | --: | --: | --: |
| spurious | 0.098 | 0.091 | -0.011 | -0.06 | -1377 |
| octave | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| split | 0.071 | 0.140 | -0.020 | 0.15 | -1459 |
| merged | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| onset | 0.000 | 0.000 | 0.000 | 0.00 | 0 |
| duration | 0.000 | 0.071 | 0.002 | 0.00 | -441 |
| missing | 0.017 | 0.018 | -0.005 | 0.10 | -198 |

## Cost

| material | cases | mean audio (s) | hypotheses per case | hypothesis generation (s) | features incl. local audio (s) | audio samples read / audio length |
| --- | --: | --: | --: | --: | --: | --: |
| bp | 22 | 44.2 | 896 | 3.42 | 1.09 | 30.9 |
| real+ | 22 | 44.2 | 911 | 2.50 | 1.14 | 32.2 |
| synth | 90 | 33.0 | 906 | 2.30 | 1.15 | 44.6 |
