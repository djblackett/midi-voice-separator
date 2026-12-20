# P1/P2 part completion summary

## P1 · accuracy on non-anchor notes, mean over pieces (k = confirmed 4-note fragments per part)

### all
| method | k=1 | k=2 | k=4 | k=8 |
| --- | --: | --: | --: | --: |
| register | 66.8 | 72.6 | 74.4 | 75.6 |
| cover+label | 44.2 | 51.6 | 60.7 | 70.4 |
| anchored | 45.1 | 55.1 | 66.1 | 77.1 |
| sweep | 62.9 | 70.9 | 76.0 | 80.8 |
| lab:Global | 72.5 | 72.2 | 73.8 | 78.3 |
| lab:Contig | 58.2 | 63.2 | 68.8 | 75.9 |

### bach-chorales
| method | k=1 | k=2 | k=4 | k=8 |
| --- | --: | --: | --: | --: |
| register | 81.2 | 88.8 | 90.0 | 92.7 |
| cover+label | 57.3 | 66.6 | 75.2 | 83.8 |
| anchored | 58.7 | 70.7 | 83.2 | 90.8 |
| sweep | 80.0 | 91.3 | 94.4 | 97.0 |
| lab:Global | 92.9 | 92.1 | 92.5 | 93.9 |
| lab:Contig | 82.8 | 85.8 | 88.5 | 92.1 |

### palestrina
| method | k=1 | k=2 | k=4 | k=8 |
| --- | --: | --: | --: | --: |
| register | 59.5 | 61.3 | 63.1 | 62.7 |
| cover+label | 33.6 | 40.2 | 48.9 | 59.2 |
| anchored | 34.0 | 45.3 | 53.3 | 66.3 |
| sweep | 50.9 | 55.0 | 61.2 | 67.8 |
| lab:Global | 57.2 | 56.8 | 57.8 | 64.1 |
| lab:Contig | 33.5 | 43.3 | 49.9 | 59.9 |

### monteverdi
| method | k=1 | k=2 | k=4 | k=8 |
| --- | --: | --: | --: | --: |
| register | 45.5 | 51.4 | 54.3 | 54.2 |
| cover+label | 28.4 | 32.8 | 43.6 | 55.0 |
| anchored | 28.8 | 33.9 | 44.7 | 60.6 |
| sweep | 40.6 | 45.8 | 54.1 | 61.4 |
| lab:Global | 45.3 | 45.9 | 51.0 | 60.1 |
| lab:Contig | 32.0 | 36.3 | 46.9 | 58.1 |

## P2 · simulated correction effort from one fragment per part

Gestures = corrections until every unmasked note is right (cap 120). 'start' = accuracy before any
correction. Notes confirmed counts notes the musician explicitly assigned. Disturbed = previously
correct notes made wrong by a re-solve. Medians over pieces; 'unfinished' = pieces still wrong at the cap.

### all
| strategy | pieces | start | gestures to 95% | to 98% | to 100% | unfinished | notes confirmed | disturbed |
| --- | --: | --: | --: | --: | --: | --: | --: | --: |
| sweep-resolve | 60 | 61.1 | 21 | 24 | 26 | 16 | 70 | 162 |
| sweep-scoped | 60 | 61.1 | 15 | 16 | 18 | 13 | 58 | 50 |
| sweep-scoped-click | 60 | 61.1 | 26 | 29 | 30 | 21 | 30 | 76 |
| anchored-scoped | 60 | 38.6 | 31 | 34 | 34 | 11 | 172 | 70 |
| cover-fixed | 60 | 40.9 | 32 | 32 | 35 | 8 | 176 | 0 |
| global-fixed | 59 | 80.5 | 6 | 7 | 8 | 6 | 49 | 0 |
| contig-fixed | 59 | 53.3 | 13 | 14 | 15 | 5 | 125 | 0 |
| register-fixed | 60 | 69.3 | 32 | 36 | 40 | 18 | 98 | 0 |

### bach-chorales
| strategy | pieces | start | gestures to 95% | to 98% | to 100% | unfinished | notes confirmed | disturbed |
| --- | --: | --: | --: | --: | --: | --: | --: | --: |
| sweep-resolve | 30 | 81.3 | 1 | 4 | 4 | 0 | 19 | 12 |
| sweep-scoped | 30 | 81.3 | 3 | 4 | 6 | 0 | 17 | 14 |
| sweep-scoped-click | 30 | 81.3 | 4 | 6 | 10 | 0 | 10 | 20 |
| anchored-scoped | 30 | 53.0 | 15 | 18 | 18 | 1 | 104 | 36 |
| cover-fixed | 30 | 61.2 | 13 | 15 | 16 | 1 | 74 | 0 |
| global-fixed | 30 | 97.5 | 0 | 1 | 2 | 0 | 4 | 0 |
| contig-fixed | 30 | 89.5 | 1 | 2 | 4 | 0 | 22 | 0 |
| register-fixed | 30 | 89.3 | 8 | 12 | 14 | 0 | 21 | 0 |

### palestrina
| strategy | pieces | start | gestures to 95% | to 98% | to 100% | unfinished | notes confirmed | disturbed |
| --- | --: | --: | --: | --: | --: | --: | --: | --: |
| sweep-resolve | 15 | 48.7 | 71 | 73 | 79 | 5 | 194 | 738 |
| sweep-scoped | 15 | 48.7 | 73 | 80 | 84 | 4 | 156 | 137 |
| sweep-scoped-click | 15 | 48.7 | 106 | 113 | 117 | 7 | 117 | 145 |
| anchored-scoped | 15 | 34.3 | 87 | 89 | 95 | 2 | 296 | 83 |
| cover-fixed | 15 | 34.3 | 76 | 79 | 79 | 2 | 279 | 0 |
| global-fixed | 15 | 53.4 | 50 | 52 | 54 | 1 | 232 | 0 |
| contig-fixed | 15 | 40.1 | 65 | 66 | 68 | 1 | 264 | 0 |
| register-fixed | 15 | 60.7 | 83 | 92 | 95 | 7 | 208 | 0 |

### monteverdi
| strategy | pieces | start | gestures to 95% | to 98% | to 100% | unfinished | notes confirmed | disturbed |
| --- | --: | --: | --: | --: | --: | --: | --: | --: |
| sweep-resolve | 15 | 37.3 | >cap | >cap | >cap | 11 | 286 | 1878 |
| sweep-scoped | 15 | 37.3 | >cap | >cap | >cap | 9 | 268 | 215 |
| sweep-scoped-click | 15 | 37.3 | >cap | >cap | >cap | 14 | 120 | 261 |
| anchored-scoped | 15 | 26.9 | 120 | >cap | >cap | 8 | 424 | 136 |
| cover-fixed | 15 | 31.2 | 104 | 109 | 111 | 5 | 430 | 0 |
| global-fixed | 14 | 46.4 | 72 | 76 | 78 | 5 | 406 | 0 |
| contig-fixed | 14 | 30.0 | 86 | 90 | 92 | 4 | 460 | 0 |
| register-fixed | 15 | 45.8 | >cap | >cap | >cap | 11 | 275 | 0 |

Pieces: 60; notes per piece median 298 (range 150–1260).
