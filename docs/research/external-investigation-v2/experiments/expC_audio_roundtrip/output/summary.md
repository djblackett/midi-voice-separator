## Transcription error profile (Basic Pitch 0.4.0, synthetic audio)

- **piano** (22 excerpts, 3118 reference notes, 4801 transcribed): matched 98.0%, octave 1.2%, merged 0.1%, missing 0.8% of reference notes; fragments 7.9%, harmonic ghosts 25.6%, other spurious 21.4% (per reference note). Onset error median |3.9| ms, mean sd 6.0 ms; duration log2 ratio mean -0.04 (sd 0.38); legato pairs overlapping after transcription 33%, median overlap 0 ms.
- **choir** (22 excerpts, 3118 reference notes, 3590 transcribed): matched 97.7%, octave 0.2%, merged 0.4%, missing 1.7% of reference notes; fragments 6.8%, harmonic ghosts 6.8%, other spurious 3.6% (per reference note). Onset error median |4.4| ms, mean sd 6.4 ms; duration log2 ratio mean +0.04 (sd 0.35); legato pairs overlapping after transcription 48%, median overlap 0 ms.

## Separation along the ladder (macro over excerpts; link F1 / membership, %)


### piano

| System | variant | L0-clean | L1-detect | L2-timing | L3-full |
|---|---|---|---|---|---|
| `Greedy/Balanced` | raw | 77.0 / 54.2 | 77.5 / 54.6 | 47.3 / 42.4 | 45.1 / 37.1 |
| `Greedy/Balanced` | trim | 76.7 / 55.3 | 77.3 / 55.5 | 71.5 / 53.0 | 67.9 / 46.9 |
| `Global/Balanced` | raw | 90.3 / 85.6 | 90.3 / 85.1 | 48.6 / 52.9 | 45.2 / 48.0 |
| `Global/Balanced` | trim | 90.3 / 85.6 | 90.3 / 85.1 | 80.1 / 72.6 | 73.0 / 63.6 |
| `Contig/Balanced` | raw | 91.7 / 82.8 | 91.7 / 81.5 | 47.2 / 42.2 | 44.1 / 37.7 |
| `Contig/Balanced` | trim | 91.7 / 82.4 | 91.7 / 81.2 | 78.8 / 59.2 | 70.5 / 47.4 |
| `Contig/StrictChannel` | raw | 92.0 / 82.0 | 91.9 / 80.3 | 48.1 / 41.0 | 45.3 / 36.8 |
| `Contig/StrictChannel` | trim | 92.0 / 81.6 | 91.8 / 79.9 | 79.1 / 56.2 | 70.5 / 47.0 |
| `PathCover/strict` | raw | 90.4 / 69.2 | 90.1 / 68.7 | 53.0 / 32.0 | 53.2 / 30.0 |
| `PathCover/soft` | raw | 90.3 / 69.2 | 90.0 / 69.2 | 82.7 / 60.5 | 76.8 / 46.2 |

### choir

| System | variant | L0-clean | L1-detect | L2-timing | L3-full |
|---|---|---|---|---|---|
| `Greedy/Balanced` | raw | 77.0 / 54.2 | 76.8 / 53.2 | 39.4 / 37.1 | 36.6 / 36.4 |
| `Greedy/Balanced` | trim | 76.7 / 55.3 | 76.5 / 54.3 | 72.4 / 53.0 | 69.7 / 47.7 |
| `Global/Balanced` | raw | 90.3 / 85.6 | 89.4 / 83.3 | 39.3 / 46.6 | 36.7 / 44.7 |
| `Global/Balanced` | trim | 90.3 / 85.6 | 89.4 / 83.3 | 78.3 / 68.3 | 73.3 / 62.4 |
| `Contig/Balanced` | raw | 91.7 / 82.8 | 90.9 / 80.7 | 40.5 / 39.0 | 37.7 / 40.1 |
| `Contig/Balanced` | trim | 91.7 / 82.4 | 90.8 / 80.4 | 81.4 / 58.7 | 77.2 / 54.9 |
| `Contig/StrictChannel` | raw | 92.0 / 82.0 | 91.2 / 81.2 | 40.3 / 40.1 | 37.7 / 38.8 |
| `Contig/StrictChannel` | trim | 92.0 / 81.6 | 91.2 / 80.8 | 82.0 / 59.4 | 77.9 / 54.5 |
| `PathCover/strict` | raw | 90.4 / 69.2 | 89.8 / 66.1 | 44.4 / 28.4 | 42.8 / 27.1 |
| `PathCover/soft` | raw | 90.3 / 69.2 | 89.7 / 66.7 | 84.8 / 58.4 | 80.1 / 50.7 |
