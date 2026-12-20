# Strong evidence describes products, not buyers

*Part of the `midi-reconstruction-commercial` research archive. Research date 2026-12-20. A short guide to `data/evidence_register.csv` (173 rows) and `data/competitor_matrix.csv` (37 rows). Counts are computed from the two files as delivered. They are counts of what was read, not market statistics.*

The register's **50 "strong" rows are almost all about what products do, cost and license**: 22 vendor-documentation rows, 16 licence rows, 9 price rows and 3 legal-guidance rows. **None of the 25 complaint rows is rated strong.** Ten are moderate, two weak and thirteen anecdotal. There are only **3 purchase-signal rows** (two moderate, one anecdotal), and the **7 simulation rows are all rated weak**, because they come from scripted users and cost models, not people. Read that way, the register is well suited to judging competition, prices and licensing, and poorly suited to judging demand. The demand verdict in this archive rests on about 25 complaint rows, 14 counterevidence rows and 3 purchase signals.

## Evidence register: eleven categories

| Category | Rows | Strong | Moderate | Weak | Anecdotal | What it holds |
|---|---|---|---|---|---|---|
| vendor-doc | 46 | 22 | 7 | 17 | 0 | Manuals, changelogs, vendor blogs and product pages: capabilities and vendor framing |
| licence | 27 | 16 | 9 | 2 | 0 | Code, model-weight and dataset licences |
| complaint | 25 | 0 | 10 | 2 | 13 | First-person user problems with transcribed MIDI |
| price | 21 | 9 | 9 | 3 | 0 | Listed prices, upgrade ladders, human-service rates |
| counterevidence | 14 | 0 | 8 | 2 | 4 | Praise, ear-transcription preference, thin issue trackers, business-model base rates |
| review | 12 | 0 | 7 | 5 | 0 | Independent press reviews |
| legal-guidance | 11 | 3 | 6 | 2 | 0 | Copyright Office, Canadian guidance, platform policies |
| simulation | 7 | 0 | 0 | 7 | 0 | V3, V4 and symbolic-engine results; **not evidence of productivity, demand or willingness to pay** |
| workaround | 5 | 0 | 3 | 0 | 2 | User-built pipelines and filters |
| purchase-signal | 3 | 0 | 2 | 0 | 1 | A described purchase (E-119), quoted upgrade cost with ownership (E-117), an unread gig title (E-024) |
| tutorial | 2 | 0 | 1 | 1 | 0 | Step-by-step guides; none states timings |
| **Total** | **173** | **50** | **62** | **41** | **20** | |

Each row has an ID (E-001 to E-173), category, segments, source name, URL, date of evidence, date accessed, summary, a verbatim quote, an independence note, a strength rating, the problem IDs it bears on (P-01 to P-11, defined in `06-documented-user-problems.md`) and notes. Eleven rows point to local files rather than web pages: the simulation rows, the V3 protocol, and the product's own code and documentation.

**Segments.** Rows are tagged with one or more of S1–S10 (defined in `03-customer-segmentation.md`), and 15 rows carry no segment because they are general, such as business-model base rates. Producers and hobby arrangers (S7) appear on 98 rows and arrangers and transcribers (S2) on 69, but most of those are vendor and price rows that apply to many segments. Chiptune and tracker musicians (S10) appear on only 8 rows and orchestrators (S6) on 5. The S10 rows are few but unusually specific to the product's feature set (`03`).

**Problems.** By tagged rows, clutter and extra notes (P-01) lead with 29, then merged parts (P-05) with 20, cost and paywalls (P-08) and skyline or Explode failures (P-11) with 14 each, and fragmented sustains (P-03), timing (P-04) and chord analysis (P-07) with 11 each. No reusable cleanup across files (P-09) has 1. Tagged-row counts include vendor and documentation rows. For **independent user reports**, use the counts in `06-documented-user-problems.md` instead, such as about ten for P-01 and about five for P-05.

## How to read the strength ratings and independence notes

The strength rating combines the source type with how direct the evidence is. A **strong** row is an official page stating a fact about itself, such as a price, a capability or a licence. A **moderate** row is an independent first-person account with visible detail, or an independent review. A **weak** row is vendor framing about a market, a dated or indirect source, or an internal simulation. An **anecdotal** row is a single short post, an undated comment or a reply in a thread already counted.

The independence note says why a row may or may not count separately. Grouped roughly, **71 rows** are official documentation, publisher or listing pages; **31** are independent users or individuals; **23** are vendor pages or vendor framing; **16** are independent press; and **5** are marked as the same thread, post or vendor as another row. The remaining 27 rows have specific notes, such as union rate sheets, platform policies, single seller listings, one peer-reviewed paper and the internal research documents. Three rules from the notes matter when counting. **Rows marked "same thread", "same post" or "same vendor" do not add an independent voice.** Vendor blogs that repeat the generic error list are counted **once** together. And two articles by the same author or vendor (the two Arranger For Hire pieces, the two MusicRadar reviews) count as **one source**. A vendor with an interest in the conclusion, such as a human-transcription service arguing for the ear, is flagged in the note and rated weak.

## Competitor matrix: 37 rows, nothing tested

The matrix has one row per product and columns for version and date, price and editions, platforms, and ten capabilities. Those are audio-to-MIDI, polyphonic note editing, moving notes between parts keeping timing, select by rule, pattern search or select-similar, batch extraction of repeats, voice-leading-aware split, a non-destructive correction layer, MIDI export and MusicXML export. Every row also carries an **evidence type per capability** (official documentation, vendor marketing, press, users only, or not found with where it was looked for) and notes. The last row is **the project owner's own product as a reference**, at commit `ad856d3`, and the Prism (Aurally Sound) row is a placeholder, not researched.

**No product was installed or tested.** "Not found" means the pages read did not describe a capability, never that the product lacks it. Read that way, the matrix's capability columns show where the documented market thins out. (The counts below include the project owner's own reference row.) Pattern search or select-similar is found in only **2** rows, the code-only research toolkits music21 and Humdrum, and is not found or absent in 35. Batch extraction of repeats is partly present in 4 rows and absent or not found in 33. A voice-leading-aware split is partly present only in Songscription (a vendor claim) and the project owner's product, with Divisimate rated weak by a 2020 review. A non-destructive correction layer is partly present only in Melodyne's Note Assignment and the project owner's manual repair layer. Moving notes between parts while keeping timing is "yes" only for music21 (via code) and the project owner's product, and partial in 13 rows, from RipX Layers to DAW splits and notation Explode. MusicXML export is marked yes for Klangio and capella audio2score, and native but not researched for MuseScore and Dorico. By contrast, audio-to-MIDI is present in 14 rows and MIDI export in 13. The pattern restates the archive's central tension in data form. The capabilities with the fewest documented competitors are also the ones no user asked for (`06`).

## Conclusion

The two files are best used asymmetrically. Trust the competitor matrix and the price and licence rows for what products claim, and verify the few claims that matter (RipX's MIDI import above all) by hand. Treat the complaint rows as evidence that the problem exists and recurs, not that it is valuable. And treat the empty cells, no purchase of a cleanup tool and no request for pattern search, as findings in their own right.
