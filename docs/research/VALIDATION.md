# Consolidation inventory and validation

## Scope and layout

Inventory taken before structural edits: 925 files, 719 distinct byte hashes, 119 groups of exact duplicates (206 excess copies). 774 files were tracked and 151 were newly imported in the working tree. Programme counts:

| Original directory                | Files | Canonical use                                                            |
| --------------------------------- | ----: | ------------------------------------------------------------------------ |
| external-investigation-v1         |    20 | Voice-separation V1 chapters and experiments                             |
| external-investigation-v2         |    66 | V2 chapters, V1/V2 executable snapshots                                  |
| external-investigation-v3         |   123 | V3 chapters, cumulative experiment snapshot                              |
| external-investigation-v4         |   178 | V4 chapters, cumulative experiment snapshot                              |
| symbolic-music-engine-research    |   308 | Symbolic prototype, corpus and benchmarks                                |
| transcription-refinement-research |   160 | Acoustic V1/V2, requirements, manifests, evidence and listening examples |
| audio-graph-research              |    47 | Standalone Rust and verification/benchmark results                       |
| midi-reconstruction-commercial    |    23 | Historical evidence and validation/design notes                          |

No directory was physically relocated. The programme-level index makes the archive paths navigable without disrupting relative imports and historical checkout references. The [inventory](INVENTORY.tsv) is the complete deletion/relocation manifest: original SHA-256 and byte count, original path, identical-copy group, disposition, preserved path and final SHA-256. 62 identical numbered voice-separation narrative chapters were removed (30 V1, 18 V2, 14 V3); all 863 other original files remain. All 719 distinct original content groups have a preserved representative, allowing documented link and privacy-placeholder changes. Eight new navigation/manifest/validation files and one audio attribution file give 872 files after consolidation.

## Deliberately retained duplicates and differing versions

144 excess same-hash copies remain in the executable archives and cross-programme snapshots. Scripts, requirements, result summaries, data, figures and reproduction instructions may be referenced by relative imports, commands, checksums or original archive-specific paths. No experimental code was moved or deleted. In particular V3 QBE imports V2 perturbation and alignment scripts by relative path; acoustic V2 needs its V1 shared libraries. Keep archive READMEs, reproduction instructions and logs as version-specific entry points. The same-relative-path comparison also found differing `README.md`, `research-log.md`, V2 `results/expB/conditions.json`, `curves.csv`, `results/expC/profiles.json`, `experiments/expC_audio_roundtrip/output/profiles.json`, and `manifests/expA_pieces.tsv`; all versions were preserved.

## Reference and integrity checks

[Reference repair manifest](REFERENCE-REPAIRS.tsv) lists modified original files. Historical Markdown links to duplicate chapters now point to the earliest version; obsolete source archive links to V1–V4 and symbolic research were redirected. The commercial reports refer to an external music-software-opportunities corpus absent from this checkout; those citations retain the original archive-relative filename as text. The original read-only checkout reference remains historical, with project-owner and path placeholders. Acoustic V2 instructions now specify a scratch-copy overlay and correct fetch path. Audio graph reproduction specifies a standalone copy outside the application Cargo workspace.

- Original file inventory compared with current paths and hashes: no missing retained originals. Canonical chapter changes are link-only; original hashes remain in the manifest. The final hashes refer to Git content. Two retained curves CSV files have existing checkout CRLF versus repository LF; normalized bytes match exactly.
- Static Python parse, JSON decoding and gzip decompression passed for 126 Python scripts, 185 JSON files and 40 gzip files.
- Archived SHA-256 result manifests: 34 of 36 entries verified (including 12 decompressed payloads). The two V3 `bp/trans.jsonl` entries were already absent, as explicitly documented in each V3 reproduction guide; the full reference-containing file requires licensed JKU-PDD locally.
- Local Markdown destination and heading-anchor checks passed for 1,147 destinations and 19 heading anchors across documentation. External URLs were not polled. Absent external commercial sources are recorded as textual citations.
- Acoustic V2 local imports (`analyze`, `audit_v1`, `refine`, `trlib`, `v2_collect`, `v2_refits`, `v2_symbolic`, `v2_targeted`, `v2lib`) are present in the V1/V2 overlay. Full experiment execution, dependencies, datasets and hardware were not provisioned for this maintenance task. Historical numerical results are preserved rather than regenerated. Existing audio samples carry the research-only MAESTRO/Salamander attribution; no new external assets fetched.
- No application feature files changed. No full integration, native or audio tests run for the documentation-only update.
