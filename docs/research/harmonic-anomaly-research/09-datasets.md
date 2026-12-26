# 9 · Datasets and licences

**Nothing third-party is included in this package**: no scores, recordings, transcriptions or tables learned from them. Exact commits are in [`data/versions.csv`](data/versions.csv).

| Dataset | Used for | Size used | Licence (read in the source) | Quality | Limits |
|---|---|---|---|---|---|
| DCML corpora, 25 collections | clean scores, chord and key labels, injected errors | 887 pieces, 1,087,290 notes | CC BY-NC-SA 4.0 (LICENSE or README of each) | expert harmony labels, reviewed | classical, Monteverdi to Bartók; labels are one analyst's reading; mostly piano |
| MAESTRO v3 | real piano for natural errors | 33 excerpts of 80 s | CC BY-NC-SA 4.0 | notes from the instrument itself | competition piano; transcribers are often trained on it |
| ASAP | beats and keys for those excerpts | same | CC BY-NC-SA 4.0 | aligned to scores | subset of MAESTRO |
| Rendered DCML scores | natural errors on known notes | 33 pieces, TimGM6mb soundfont | derived from the above | exact truth | synthetic sound, simple timbres |
| POP909 | pop check for injected errors | 127 songs, 125,325 notes | MIT for the repository | arranged by professionals | the songs themselves are copyrighted: do not ship |
| Fixtures here | tests | 25 passages | original | labelled by design | tiny, author's taste |

**Not used**

| Dataset | Why it would help | Status |
|---|---|---|
| Weimar Jazz Database | real chromatic solos | site not reachable; licence not verified here |
| MusicNet, Slakh2100, URMP, Bach10 | ensembles | licence not verified here; not needed until audio work |
| When in Rome | more harmony labels | downloaded, not used; licence differs by part |
| MDTK / ACME | published corruptions | not reachable |
| **Melodyne exports with corrected versions** | the only data that answers the real question | **does not exist publicly as far as we found. Dave has it.** |

**Commercial use.** NC data may be used to *evaluate* an idea in private research; whether weights learned from it may ship in a commercial product is a legal question this package does not answer. The scorecard's harmony tables were therefore set by hand, and lost only 0.010 AP against the learned ones. Its *rule weights* were rounded from fits on DCML development data. If that matters, refit them on Dave's own corrected files. This is caution, not legal advice.
