# Research log

*`midi-reconstruction-commercial` archive. Research dates 2026-12-19/20. This log records what was done, what could not be read, and the limits observed. Access details for the first half come from the method and access sections of the four files in `research_notes/`.*

## First half (2026-12-20): web and local research

Four research notes were written on 2026-12-20. Three were desk research on the web: competitor capabilities, workflows and frustrations, and willingness to pay, pricing and IP. The fourth covered local context and demo tasks. Pages were read with a fetch tool that returns an extraction of each page. Where the tool served a stored copy, its retrieval date is recorded in the notes. Content reused from the 2026-12-19 commercial research is marked "(earlier notes)" and was not re-read. The local-context note was prepared from local project materials only. That covered V3, V4, the symbolic-engine study, the V1/V2 dataset tables and the earlier commercial research, plus a **read-only** clone of the repository (`EXAMPLE_READ_ONLY_CHECKOUT`, newest branch head `ad856d3`, 2026-12-19). The clone was read with `git show`, `git ls-tree` and `git grep`. It was not re-fetched, and nothing in it was modified.

From the notes, the first-half files 03–07, 13 and 14 and the two data files were written: `data/evidence_register.csv` (173 rows) and `data/competitor_matrix.csv` (37 rows). **No software was installed or tested**, so every competitor capability is "not tested", labelled by source type.

## Second half (2026-12-20): synthesis only

Files 01, 02, 08–12 and 15, `README.md` and this log were written from the first-half files, `data/`, `research_notes/`, the V3 musician-benefit protocol (`../external-investigation-v3/v3/09-musician-benefit-protocol.md`) and the earlier commercial research's files 01, 07, 08, 09 and 10 in `/mnt/project-files/music-software-opportunities/`. **No new web research was done.** Every URL cited in the second-half files was checked by script against the text of those inputs, and all were found there. Counts in `02-evidence-overview.md` were computed directly from the two CSV files. Scenario arithmetic in `09-pricing-hypotheses.md` uses the earlier research's fee (Paddle 5% + US$0.50) and refund (5%) assumptions, and was re-checked by hand. No figure, price, conversion rate, timing or market size was invented. Every traffic, conversion, uptake and threshold value is labelled as an assumption or a suggestion.

No file outside `/mnt/project-files/midi-reconstruction-commercial/` was modified. The first-half files in this folder were left unchanged.

## Sources blocked or unreadable

| Source | What happened | Consequence |
|---|---|---|
| Reddit (e.g. r/WeAreTheMusicMakers search) | "Access to this website has been blocked" | Largest hobbyist venue missing; segment sizes unknown |
| YouTube | Search results page refused (robots disallowed) | No tutorial titles, view counts or stated cleanup timings |
| REAPER documentation (cockos.com wiki) | Pages returned only a generic Cockos product page; the User Guide PDF (v6.81) gave only its table of contents; direct download from reaper.fm blocked by the session's network settings | REAPER MIDI-editor actions and ReaScripts unverified |
| REAPER forum | Earlier notes record a bot check; not attempted | ReaScript ecosystem unknown |
| Justice Laws (laws-lois.justice.gc.ca) | robots.txt disallows automated access | Canadian Copyright Act text (incl. s. 29.22) not read directly |
| Office of the Privacy Commissioner of Canada, cross-border guideline | robots.txt could not be read, so the page was not fetched | No Canadian privacy guidance cited directly |
| KVR forum threads p=8918100, p=8999940, p=8973968 | Client errors | Some producer evidence missing |
| Sweetwater Melodyne polyphonic tutorial | Failed to load | Tutorial timings missing |
| Upwork music-transcription page | Client error | No freelance rate data from Upwork |
| Apple Discussions thread 5194172 | Redirected to the support home page; not followed | — |
| Samplab's own site | Redirected to apple.com | Current status and pricing unknown |
| Steinberg's Cubase feature page | No content returned | VariAudio edition gating from a third-party guide only |
| Gearspace, VI-Control | Searches returned no relevant thread URLs | Orchestrator and professional-composer evidence absent |

## What was not used

**No CAPTCHA was met**, and none was attempted. **No cache, archive or mirror** was used to get around a block or refusal. The JKU-PDD files referred to in the local notes come from an unofficial GitHub mirror used by the earlier V3 research. This research used no mirror itself, and it flags that material as unclear for any demo. Nothing was signed up for, logged into, downloaded, purchased, posted or published, and **no person was contacted**. No trial of any competitor (RipX, Melodyne, Klangio or others) was started. Where the archive recommends a trial or a hands-on test, starting it is the project owner's decision.
