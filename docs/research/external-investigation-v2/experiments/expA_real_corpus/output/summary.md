Pieces read: 669, usable: 498.
Excluded: {'5 parts, not a four-part chorale': 16, '7 parts, not a four-part chorale': 7, '8 parts, not a four-part chorale': 10, '6 parts, not a four-part chorale': 5, '15 parts, not a four-part chorale': 1, 'overlap inside part': 3, '12 parts, not a four-part chorale': 1, '14 parts, not a four-part chorale': 1, 'chord inside part': 118, '9 parts, not a four-part chorale': 1, 'parse error': 8}

## View: collapsed

Dev pieces 143, test pieces 346, rejected by lab adapter 0, excluded for a changed round trip 9: palestrina/Kyrie_103.krn, palestrina/Agnus_04.krn, palestrina/Agnus_II_28.krn, monteverdi/madrigal.3.6.mxl, monteverdi/madrigal.5.3.mxl, monteverdi/madrigal.5.4.mxl, monteverdi/madrigal.5.5.mxl, monteverdi/madrigal.5.7.mxl, monteverdi/madrigal.5.8.mxl.
Chosen on dev: repository `Contig/StrictChannel` (dev 0.9506); comparator `pathcover a=16.0 lam=32.0` (dev 0.9307).

| Corpus (test) | pieces | notes | `Greedy/Balanced` | `Global/Balanced` | `Contig/Balanced` | `Contig/StrictChannel` | `rank-oracle-count` | `pathcover a=16.0 lam=32.0` |
|---|---|---|---|---|---|---|---|---|
| bach-chorales | 254 | 58906 | 84.93 | 97.55 | 97.77 | 97.79 | 95.73 | 95.04 |
| monteverdi | 32 | 26182 | 76.26 | 81.94 | 85.11 | 85.23 | 74.94 | 85.34 |
| palestrina | 58 | 29219 | 74.59 | 80.84 | 82.53 | 82.76 | 75.20 | 83.69 |
| quartets | 2 | 3130 | 80.82 | 88.56 | 90.50 | 90.47 | 83.32 | 83.25 |
| ALL | 346 | 117437 | 82.37 | 93.26 | 94.00 | 94.07 | 90.30 | 92.17 |

All repository configurations, test macro link F1 (%):

| Configuration | bach-chorales | monteverdi | palestrina | quartets | ALL |
|---|---|---|---|---|---|
| `Contig/Balanced` | 97.77 | 85.11 | 82.53 | 90.50 | 94.00 |
| `Contig/ChannelPriority` | 97.77 | 85.11 | 82.53 | 90.50 | 94.00 |
| `Contig/RegisterPriority` | 97.75 | 84.91 | 82.24 | 90.41 | 93.92 |
| `Contig/StrictChannel` | 97.79 | 85.23 | 82.76 | 90.47 | 94.07 |
| `Global/Balanced` | 97.55 | 81.94 | 80.84 | 88.56 | 93.26 |
| `Global/ChannelPriority` | 97.55 | 81.95 | 81.00 | 88.66 | 93.28 |
| `Global/RegisterPriority` | 96.57 | 80.95 | 79.77 | 88.29 | 92.26 |
| `Global/StrictChannel` | 94.87 | 81.96 | 80.75 | 85.46 | 91.26 |
| `Greedy/Balanced` | 84.93 | 76.26 | 74.59 | 80.82 | 82.37 |
| `Greedy/ChannelPriority` | 84.93 | 76.26 | 74.59 | 80.82 | 82.37 |
| `Greedy/RegisterPriority` | 81.93 | 75.50 | 72.01 | 79.16 | 79.66 |
| `Greedy/StrictChannel` | 85.23 | 76.82 | 74.69 | 81.42 | 82.67 |
| `rank-oracle-count` | 95.73 | 74.94 | 75.20 | 83.32 | 90.30 |

Whole-piece selection headroom on test (macro F1 %): best fixed configuration, best of twelve per piece, best of twelve plus comparator per piece:

| Corpus | best fixed | oracle over 12 | oracle over 12 + comparator |
|---|---|---|---|
| bach-chorales | 97.79 | 97.95 | 97.96 |
| monteverdi | 85.23 | 85.32 | 86.02 |
| palestrina | 82.76 | 83.07 | 84.13 |
| quartets | 90.47 | 90.53 | 90.53 |
| ALL | 94.07 | 94.24 | 94.50 |

Paired bootstrap, test: `pathcover a=16.0 lam=32.0` minus `Contig/StrictChannel` (points of macro F1):

| Corpus | mean diff | 95% interval | pieces where comparator better / worse |
|---|---|---|---|
| bach-chorales | -2.76 | [-3.02, -2.49] | 8 / 225 |
| monteverdi | +0.11 | [-0.50, +0.70] | 17 / 15 |
| palestrina | +0.93 | [+0.46, +1.36] | 43 / 14 |
| ALL | -1.90 | [-2.17, -1.62] | 68 / 256 |

Comparator sensitivity on dev (macro F1 %, rows alpha, columns lambda):

| alpha \ lambda | 8 | 16 | 32 | 64 | 128 |
|---|---|---|---|---|---|
| 0 | 55.60 | 59.81 | 66.37 | 73.93 | 86.38 |
| 2 | 85.12 | 87.81 | 89.41 | 90.11 | 89.50 |
| 4 | 90.19 | 91.83 | 91.92 | 91.36 | 90.45 |
| 8 | 91.54 | 92.57 | 92.59 | 92.19 | 91.64 |
| 16 | 91.64 | 92.81 | 93.07 | 92.89 | 92.50 |

Comparator chain count minus true part count on test (mean, min, max): bach-chorales: +0.1 (0, 5); monteverdi: +30.2 (11, 49); palestrina: +28.4 (-1, 69); quartets: +25.5 (16, 35)

Repository engine time per piece (median ms; largest piece ms, notes): Contig: 0.13 (1.4, 1697); Global: 31.58 (377.0, 1708); Greedy: 0.02 (0.3, 1708)

## View: channels

Dev pieces 144, test pieces 354, rejected by lab adapter 0, excluded for a changed round trip 0: none.
Chosen on dev: repository `Global/StrictChannel` (dev 1.0000); comparator `pathcover a=16.0 lam=32.0` (dev 0.9363).

| Corpus (test) | pieces | notes | `Greedy/Balanced` | `Global/Balanced` | `Contig/Balanced` | `Global/StrictChannel` | `rank-oracle-count` | `pathcover a=16.0 lam=32.0` |
|---|---|---|---|---|---|---|---|---|
| bach-chorales | 254 | 58906 | 92.35 | 99.48 | 99.96 | 100.00 | 92.65 | 94.95 |
| monteverdi | 37 | 31362 | 90.16 | 94.41 | 94.33 | 99.91 | 67.27 | 87.15 |
| palestrina | 61 | 31146 | 90.57 | 95.36 | 94.37 | 99.98 | 72.20 | 87.79 |
| quartets | 2 | 3130 | 90.13 | 96.38 | 95.54 | 100.00 | 80.22 | 83.51 |
| ALL | 354 | 124544 | 91.80 | 98.22 | 98.38 | 99.99 | 86.41 | 92.84 |

All repository configurations, test macro link F1 (%):

| Configuration | bach-chorales | monteverdi | palestrina | quartets | ALL |
|---|---|---|---|---|---|
| `Contig/Balanced` | 99.96 | 94.33 | 94.37 | 95.54 | 98.38 |
| `Contig/ChannelPriority` | 99.96 | 95.60 | 95.29 | 96.62 | 98.68 |
| `Contig/RegisterPriority` | 99.96 | 93.24 | 93.35 | 95.22 | 98.09 |
| `Contig/StrictChannel` | 99.96 | 95.77 | 95.31 | 97.01 | 98.71 |
| `Global/Balanced` | 99.48 | 94.41 | 95.36 | 96.38 | 98.22 |
| `Global/ChannelPriority` | 99.99 | 99.39 | 99.86 | 99.90 | 99.91 |
| `Global/RegisterPriority` | 97.82 | 87.99 | 88.34 | 93.17 | 95.13 |
| `Global/StrictChannel` | 100.00 | 99.91 | 99.98 | 100.00 | 99.99 |
| `Greedy/Balanced` | 92.35 | 90.16 | 90.57 | 90.13 | 91.80 |
| `Greedy/ChannelPriority` | 99.38 | 98.50 | 98.41 | 99.06 | 99.12 |
| `Greedy/RegisterPriority` | 83.94 | 81.50 | 81.60 | 82.86 | 83.28 |
| `Greedy/StrictChannel` | 100.00 | 99.65 | 99.08 | 100.00 | 99.80 |
| `rank-oracle-count` | 92.65 | 67.27 | 72.20 | 80.22 | 86.41 |

Whole-piece selection headroom on test (macro F1 %): best fixed configuration, best of twelve per piece, best of twelve plus comparator per piece:

| Corpus | best fixed | oracle over 12 | oracle over 12 + comparator |
|---|---|---|---|
| bach-chorales | 100.00 | 100.00 | 100.00 |
| monteverdi | 99.91 | 99.91 | 99.91 |
| palestrina | 99.98 | 99.98 | 99.98 |
| quartets | 100.00 | 100.00 | 100.00 |
| ALL | 99.99 | 99.99 | 99.99 |

Paired bootstrap, test: `pathcover a=16.0 lam=32.0` minus `Global/StrictChannel` (points of macro F1):

| Corpus | mean diff | 95% interval | pieces where comparator better / worse |
|---|---|---|---|
| bach-chorales | -5.05 | [-5.36, -4.73] | 0 / 252 |
| monteverdi | -12.76 | [-13.59, -11.96] | 0 / 37 |
| palestrina | -12.19 | [-13.40, -10.98] | 0 / 60 |
| ALL | -7.15 | [-7.63, -6.68] | 0 / 351 |

Comparator sensitivity on dev (macro F1 %, rows alpha, columns lambda):

| alpha \ lambda | 8 | 16 | 32 | 64 | 128 |
|---|---|---|---|---|---|
| 0 | 54.20 | 58.55 | 65.50 | 72.78 | 84.87 |
| 2 | 85.33 | 88.08 | 89.40 | 90.18 | 89.76 |
| 4 | 90.52 | 92.30 | 92.51 | 91.94 | 90.89 |
| 8 | 91.94 | 93.12 | 93.22 | 92.91 | 92.30 |
| 16 | 92.11 | 93.35 | 93.63 | 93.51 | 93.20 |

Comparator chain count minus true part count on test (mean, min, max): bach-chorales: +0.1 (0, 5); monteverdi: +24.4 (7, 44); palestrina: +24.4 (0, 73); quartets: +23.5 (12, 35)

Repository engine time per piece (median ms; largest piece ms, notes): Contig: 0.13 (1.8, 1697); Global: 31.88 (365.4, 1708); Greedy: 0.02 (0.3, 1708)
