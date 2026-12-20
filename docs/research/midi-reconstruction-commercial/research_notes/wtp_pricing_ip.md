# Willingness to pay, pricing and business models, and IP and licensing issues for a tool that rebuilds editable parts from dense, audio-derived polyphonic MIDI

**Research date:** 2026-12-20.

**Product in scope:** a desktop app (Tauri + Rust engine + React UI) by an independent developer in Nova Scotia. It takes the messy polyphonic MIDI that audio-to-MIDI tools produce (Basic Pitch, NeuralNote, Melodyne, Klangio, RipX and similar) and rebuilds editable, voice-separated parts.

**Relation to earlier notes.** These notes extend three files and do not repeat them:
- `music-software-opportunities/research_notes/Music software opportunities/business_models_pricing.md`. Reused from it, not re-researched: Waves' 2023 subscription reversal, the Sibelius and Dorico crossgrades, REAPER, JUCE, VST3 under MIT, the iLok, Paddle and Lemon Squeezy figures, and the Canadian tax notes.
- `.../deep_midi_to_notation.md`. Reused from it: AnthemScore, ScoreCloud, Songscription, MelodyScribe, Divisimate, the Fiverr ranges of 19 Dec 2026, and the AFM and CLC rates.
- `08-product-proposals.md`. Reused from it: US$49 one-time as the working price and the revenue scenarios.

Items reused from those notes are marked "(earlier notes)".

**Labels.** "Fact" means a source says so. "Estimate" means arithmetic on sourced figures. "Inference" and "speculation" are mine.

**Access notes:**
- **Pages that failed or were not read:**
  - Upwork's music-transcription page: client error.
  - The KVR forum thread on polyphonic pitch-to-MIDI tools: client error.
  - Justice Laws (laws-lois.justice.gc.ca): robots.txt disallows automated access. The Canadian Copyright Act's text was therefore not read directly, and no mirror or archive was used.
  - The Office of the Privacy Commissioner of Canada (OPC) cross-border guideline: robots.txt could not be read, so the page was not fetched.
  - Samplab's own site: it redirected to apple.com.
- **No CAPTCHA was met.** No sign-ups, logins, trials or contact.
- **Stored copies.** Many pages came from the fetch tool's stored copies. Where the tool gave a retrieval date, it is noted.

**Not legal advice.** Part 2 spots issues and points to where a Canadian IP or technology lawyer is needed. It draws no legal conclusions.

---

## Q1. What do adjacent products cost, and what paid upgrade paths exist?

### Takeaway
Buyers already pay real money for adjacent tools. Polyphonic audio-to-note editing sits behind Celemony's ladder:
- Melodyne essential (bundled or cheap) up to studio, at US$749 suggested retail for the essential-to-studio upgrade (US$249 on sale to 31 Dec 2026).
- RipX DAW lists at about 99 and DAW PRO at about 198. Currency is ambiguous in Sound On Sound's listing; Plugin Boutique shows US$198 for PRO.
- capella audio2score Pro 5 costs $188.
- Klangio and Samplab are subscriptions, from about £4 and US$9.99 a month.
- Basic Pitch and NeuralNote are free. Note that NeuralNote v2's model weights are non-commercial only.

The one-time anchors for a narrow helper tool are lower: Transcribe! US$39, Scaler 3 US$99 (US$39 upgrade), and the earlier notes' AnthemScore US$29–99 and Divisimate US$49–249.

### Cited Findings

**Celemony Melodyne 5 update and upgrade ladder** (US store, read 2026-12-20; "Offer lasts until December 31, 2026"). Sale price, then suggested retail in brackets:

| Upgrade to | From essential | From assistant | From editor | Update from same edition |
|---|---|---|---|---|
| studio | US$249 [US$749] | US$199 [US$549] | US$99 [US$349] | US$29 [US$149], from studio 3 or 4 |
| editor | US$149 [US$399] | US$99 [US$199] | — | US$29 [US$99] |
| assistant | US$49 [US$199] | — | — | US$19 [US$49] |

- Melodyne essential updates are "Free of charge."
- Up to five activations are priced as a single seat.
- Source: [Celemony shop: Updates and upgrades](https://shop.celemony.com/updates)
- (Earlier notes) Melodyne 5 Editor lists at US$399 (US$174 on sale to 30 Dec 2026). — [Plugin Boutique](https://www.pluginboutique.com/products/6461-)

**Hit'n'Mix RipX DAW 8** (Sound On Sound, 11 Dec 2025)
- Introductory prices to 1 Jan 2026: RipX DAW "$£79 (usually $£99)" and RipX DAW Pro "$£158 (usually $£198)", including VAT. The currency is printed ambiguously.
- Audio and MIDI are converted on import to a proprietary "Rip Audio" format.
- No subscription is mentioned.
- [Sound On Sound](https://www.soundonsound.com/news/hitnmix-ripx-daw-8-now-available)
- Plugin Boutique lists RipX DAW Pro at **$198.00**, rated 4.6 from 66 ratings. No upgrade prices are shown. The page was undated, read 2026-12-20. — [Plugin Boutique](https://www.pluginboutique.com/products/13040-RipX-DAW-Pro)

**capella audio2score Pro 5** (Sound On Sound, July 2024 issue)
- $188 including VAT. Audio input only. Exports PDF, MIDI and MusicXML.
- Verdict: "It works... sometimes." "A lot of work would certainly still be needed to make either a usable score or MIDI data."
- [Sound On Sound review](https://soundonsound.com/reviews/capella-audio2score-pro-5) (stored copy, retrieved 2026-12-19)

**Klangio**
- **Transcription Studio** (Sound On Sound, 23 Mar 2026): subscription "starting at a reduced £4 per month including VAT". It runs as a VST3/AU plug-in plus a standalone app, processing happens in the cloud, and it exports MIDI, MusicXML, PDF and GuitarPro. — [Sound On Sound](https://www.soundonsound.com/news/klangio-launch-transcription-studio)
- **Current pages** (read 2026-12-20): a "Winter Sale 30% OFF" banner, but no plan prices visible. The free tier "transcribes the first 30 seconds". Exports include "quantized and unquantized MIDI". — [Klangio homepage](https://klang.io/?p=19600); [Klangio Transcription Studio](https://klang.io/transcription-studio/)

**Samplab**
- KVR lists "Free / $9.99 per month", version 2.5.1, with stem splitting and chord detection exportable as MIDI. The page is undated. — [KVR](https://www.kvraudio.com/product/samplab-by-samplab)

**Moises** (iOS App Store, stored copy retrieved 2026-12-11)
- Premium Monthly $5.99, Premium Yearly $39.99, Pro Monthly $29.99. Rated 4.7 from 29K ratings. — [App Store](https://apps.apple.com/US/app/id1515796612)
- Premium adds stems beyond 4 (guitar, piano, strings, background vocals), files up to 20 minutes, and unlimited chord detection. The help page is undated. — [Moises Help](https://help.moises.ai/hc/en-us/articles/9410960985628)

**Transcribe! (Seventh String)**
- "$39 for a single copy". Licence covers one computer, or up to three for the buyer's exclusive use. Volume pricing: $31 each for 2–4 copies, down to $15 each for 100+.
- The buy page and FAQ do not state the upgrade policy.
- [Seventh String buy page](https://seventhstring.com/xscribe/buy.html); [FAQ](https://seventhstring.com/xscribe/faq.html)

**Scaler 3** (Plugin Boutique, read 2026-12-20)
- $99 list ($69 on sale). Scaler 3 Upgrade $39 ($29 on sale). The page doesn't say which earlier versions qualify for the upgrade. Sale ends 3 Jan.
- [Plugin Boutique](https://www.pluginboutique.com/meta_products/6414-Scaler-Music-Scaler-3)

**Captain Plugins (Mixed In Key)**
- The product page shows no price or billing model, and no audio-to-MIDI conversion feature. — [Mixed In Key](https://mixedinkey.com/captain-plugins/)

**Cubase 14 editions** (third-party buyer's guide, 11 Apr 2025)
- Pro $579 with "VariAudio 3". Artist $329 with "Basic VariAudio". Elements $99, with VariAudio not listed.
- Steinberg's own feature page could not be read (no content returned).
- [Electrikjam](https://www.electrikjam.com/?p=17201)

**Fender Studio Pro 8** (Sound On Sound, March 2026)
- Perpetual £169.99 / $169.99; subscription £19.99 a month or £159.99 a year.
- It has "Extract Notes" and "Extract Drums" (audio to MIDI): "terrific up to a point."
- The review does not mention whether Melodyne is bundled.
- [Sound On Sound](https://soundonsound.com/reviews/fender-studio-pro-8)

**Logic Pro for Mac**
- $199.99, version 13.0.1. Includes Stem Splitter ("11 distinct parts"), Flex Pitch, and improved chord detection.
- The listing does not mention audio-to-MIDI conversion.
- [App Store](https://apps.apple.com/us/app/logic-pro-x/id634148309?mt=12) (stored copy, retrieved 2026-12-14)

**Free tools**
- **Basic Pitch** is Apache-2.0 (see Q8). — [README](https://raw.githubusercontent.com/spotify/basic-pitch/main/README.md)
- **NeuralNote** code is Apache-2.0, but v2's weights are CC BY-NC 4.0 (see Q8). — [GitHub](https://github.com/damrsn/neuralnote)

**Earlier notes:**
- AnthemScore $29 / $39 / $99 one-time.
- ScoreCloud $4.99–19.99 a month.
- Songscription $9.99–29.99 a month.
- Divisimate $49 / $149 / $249.
- MelodyScribe $5 a month.

### Inferences
- **Inference: two price clusters.** Tools that both detect and edit polyphonic notes (Melodyne editor and studio, RipX PRO, audio2score Pro) sit at about US$150–400 street price and US$400–750 list. MIDI-side helpers and theory tools (Transcribe!, Scaler, AnthemScore, Divisimate Micro) sit at about US$29–99. A tool that cleans up rather than detects belongs in the second cluster unless it replaces a step users now pay Melodyne-studio money for.
- **Inference: Celemony's ladder shows a large population on the cheapest rung.** Essential updates are free, and Celemony runs heavy upgrade discounts (71–80% off suggested retail). That suggests many users sit on a cheap or bundled tier and are repeatedly courted to step up. A US$49 tool for "clean up the MIDI that Melodyne essential or Basic Pitch gave me" would be an alternative to a US$149–249 upgrade. This is a positioning hypothesis and is not tested.
- **Fact-based inference: a subscription ceiling for casual users.** Every audio-transcription entrant founded since 2020 (Klangio, Songscription, Samplab, Moises) charges a subscription of about £4–US$30 a month. That tells us their pricing, not whether buyers prefer it.

### Gaps
- Samplab's own pricing page could not be read; it redirected to apple.com. The KVR figure is undated.
- Klangio's current plan prices: the pricing anchor wasn't in the fetched content.
- Captain Plugins' price: not shown on its page.
- Transcribe!'s paid-upgrade policy: not on the pages read.
- Whether Fender Studio Pro 8 or Studio One still bundles Melodyne essential: no source read confirms it. A forum member mentions registering "the bundled Studio One version" of Melodyne, but the page is undated. — [Studio One Forum](https://studiooneforum.com/threads/upgrade-melodyne-or-find-alternative.1410/)
- Cubase VariAudio gating comes from a third-party guide only. Steinberg's page returned no content.

---

## Q2. Do users buy or combine several tools to finish one workflow?

### Takeaway
Yes, qualitatively, though the evidence is anecdotal. Users describe chains such as audio-to-MIDI tool, then DAW piano roll, then notation app, with heavy manual cleanup at each step. Reviewers of single-step products (audio2score, Studio Pro's Extract Notes) say the output needs substantial further work in another program. I found no survey or quantitative data on how many tools a typical user owns.

### Cited Findings
- **MuseScore forum, "Can you recommend a good MP3 to sheet music converter…"** (question dated 9 Apr 2023; replies undated) — [musescore.org node 347954](https://musescore.org/en/node/347954)
  - The original poster tried AnthemScore and AudioScore: "just not too accurate", with timing and bar lines needing extensive manual fixes.
  - A reply found Basic Pitch's MIDI the closest-sounding, but its notation unusable.
  - Suggested workflow: EQ to isolate one instrument at a time, then edit the MIDI in a DAW piano roll, "moving notes between instruments", then check by ear.
  - Melodyne was ruled out on cost: "$700 for the studio version".
  - Ensembles: "This gets really messy in an ensemble."
- **capella audio2score Pro 5 review** (July 2024): the reviewer recommends exporting to a notation application for further editing. "A lot of work would certainly still be needed." — [Sound On Sound](https://soundonsound.com/reviews/capella-audio2score-pro-5)
- **Fender Studio Pro 8 review** (March 2026): Extract Notes and Extract Drums are "terrific up to a point", with missed and extra notes. — [Sound On Sound](https://soundonsound.com/reviews/fender-studio-pro-8)
- **Steinberg forum** (16–19 Sep 2023)
  - A Cubase user who already owns VariAudio says correcting polyphonic material needs "a paid version" of Melodyne. The upgrade would cost $320.
  - Another user: "It may seem a bit expensive but for polyphonic editing it's absolutely the best."
  - Another notes Melodyne Assistant "can already interpret polyphonic material like solo piano tracks."
  - This shows users stacking a DAW and a separate polyphonic editor.
  - [Steinberg forum 868702](https://forums.steinberg.net/t/other-options-than-melodyne-for-cubase/868702)
- **Studio One Forum** (undated): Craig Anderton says Melodyne is "the only pitch correction software I know of that can handle polyphonic audio" and that essential "can extract MIDI from polyphonic material". A member says Studio is essential for "the DAW integration and ARA2 performance." — [Studio One Forum](https://studiooneforum.com/threads/upgrade-melodyne-or-find-alternative.1410/)
- **Muse Hub** (Muse Group's distribution hub for its free MuseScore) lists paid AI transcription apps beside each other: "Music Transcription Studio", "Piano2Notes", "Guitar2Tabs" and "Sheet Music Scanner". This shows a channel where MuseScore users are offered add-on transcription tools. The page was fetched at a Samplab URL but showed the AI-apps category, MuseHub site version 1.119.0, © 2026. — [MuseHub](https://www.musehub.com/app/samplab)

### Inferences
- **Inference: there is a seam between tools.** The pattern is detection (an AI or Melodyne tool), then manual voice and instrument assignment in a piano roll, then notation import. That middle step is exactly where this product would sit. The evidence that users pay for the seam itself is indirect: they pay for the tools on either side and complain about the manual middle.
- **Speculation:** Muse Hub's curation of paid transcription apps beside free MuseScore may be a distribution channel for a "clean up transcribed MIDI before notation" tool. Muse Hub's partner terms were not researched.

### Gaps
- No quantitative data on tool stacking: share of users owning both a stem splitter and Melodyne, or hours spent cleaning up.
- The KVR thread "what are currently the best tools for a polyphonic pitch-to-midi transcription?" failed to load (client error). — [KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8918100)
- Reddit and VI-Control were not searched. Earlier notes record bot checks on some forums.

---

## Q3. What do professionals charge for this work, and how often is it done?

### Takeaway
Public listings put human transcription at roughly:
- **€15–80 per minute of music** for a specialist guitar transcriber.
- **$20 per minute** for a solo, or $20 per instrument per 5 minutes for full band, with $35 lead sheets, on AirGigs.
- **$5–35 starting prices** on Fiverr (earlier notes).

Union and association rates for related copying work are about US$29–36 an hour (AFM) and CAD $62.64 an hour for "MIDI import cleanup" (CLC) (earlier notes). How often professionals do this task: **no source found.**

### Cited Findings
- **Antoine Dumouchel, guitar transcription** (Payhip, undated): "Expect to pay between 15 € and 80 € per minute of music depending on the complexity." Example quotes are €40, €85, €130 and €380 (piece durations not listed). PDF notation and tab, with MusicXML on request; usually under a week. — [Payhip](https://payhip.com/AntoineDumouchelGuitar/custom-transcriptions)
- **AirGigs listing "Lead Sheet, Solos & Full Band Transcriptions"** (read 2026-12-20): "Lead Sheet ($35 per song, $25 for +3 songs)", "$20 per minute of track" for solos, and "$20 per instrument, per 5 minutes of music". Deliverables include MIDI, PDF, Sibelius or Guitar Pro. 5 reviews, rated 5/5. — [AirGigs](https://www.airgigs.com/Music-Transcription-Services/74223/Lead-Sheet-Solos--Full-Band-Transcriptions)
- **Steinberg forum, 19 Sep 2023:** for very occasional use, "pay someone to do the job for you" may cost less than buying Melodyne. — [Steinberg forum 868702](https://forums.steinberg.net/t/other-options-than-melodyne-for-cubase/868702)
- **Earlier notes (reused, not re-read):**
  - Fiverr "midi-to-sheet-music": 2,100+ results, visible starts $5–35. "sheet-music-transcription": 1,200+ results, $5–20. Both read 19 Dec 2026.
  - AFM copyist time rates $26.37–35.31/hr (2026–27 charts); AFM Local 47 copying $28.94–35.83/hr (Feb 2025).
  - CLC "MIDI import cleanup" CAD $62.64/hr (Jul 2024).
  - Sources: [Fiverr](https://www.fiverr.com/gigs/midi-to-sheet-music); [AFM PDF](https://www.afm.org/wp-content/uploads/2026/05/Motion-Picture_TV-Film_-Music-Prep-Summary_2026-2027.pdf); [CLC report](https://composition.org/wp-content/uploads/2024/07/CLC-Music-Preparation-Report_ENG.pdf)

### Inferences
- **Estimate.** At €15–80 or $20 per minute of music, a 4-minute song costs about €60–320 or $80 for a soloist, and about $80 per instrument for full band at $20 per instrument per 5 minutes. A tool that cuts a professional transcriber's or arranger's cleanup time by an hour per song is worth about US$30–60 per song at AFM or CLC hourly rates. These are arithmetic on listed prices, not observed purchases of software.
- **Inference: two customer types with different willingness to pay.** Occasional users compare software prices with a one-off human job ($35–80). The comparison was made explicitly in the 2023 Steinberg thread. Frequent users, such as transcribers, arrangers and sheet-music sellers, compare it with their own hourly rate. A tool may serve the second group, and through them the first.

### Gaps
- Upwork's music-transcription listings failed to load (client error). SoundBetter showed no prices (earlier notes).
- No source on how often professionals do audio-to-parts reconstruction (jobs per week or month), and no published rates from commercial transcription houses.
- No dated review volumes, so seller order counts are unknown.

---

## Q4. What do users say about prices, and what do they say they would pay?

### Takeaway
Complaints focus on Melodyne's top tier ("$700 for the studio version") and on free features moving behind paywalls (Moises). Defenders say Melodyne is "absolutely the best" for polyphony and advise waiting for sales. I found no user statements of a specific desired price for a MIDI cleanup tool. The RipX price and subscription controversy named in the brief could not be confirmed: searches returned nothing relevant.

### Cited Findings
- "$700 for the studio version" was given as the reason not to buy Melodyne (MuseScore forum, 2023). — [musescore.org node 347954](https://musescore.org/en/node/347954)
- On a $320 upgrade quote (Steinberg forum, 16–17 Sep 2023):
  - The user "wouldn't spend a dime on a plugin just to correct a few notes."
  - Another user: "It may seem a bit expensive but for polyphonic editing it's absolutely the best."
  - [Steinberg forum 868702](https://forums.steinberg.net/t/other-options-than-melodyne-for-cubase/868702)
- Studio One Forum (undated): several members advise waiting for a sale. One says Celemony discounts upgrades about 50% "twice a year". Another bought Assistant for about £40 through a registration discount against a normal upgrade of about £125. — [Studio One Forum](https://studiooneforum.com/threads/upgrade-melodyne-or-find-alternative.1410/)
- Moises App Store review (25 Nov 2024): the upload feature "had been made paid when it had previously been free". "You are no longer an app for musicians, you have become a scam." — [App Store](https://apps.apple.com/US/app/id1515796612)
- Waves' subscription-only switch and its reversal two days later (27–29 Mar 2023) (earlier notes). — [MusicTech](https://www.musictech.com/news/industry/waves-subscription-only-u-turn-licenses/)

### Inferences
- **Inference: price sensitivity is about the tier, not the category.** Users accept Melodyne as worth paying for and object to the step from mid to top tier and to list prices. A helper that avoids a US$149–249 upgrade fits that resentment. A helper priced near US$149 does not.
- **Inference: removing free functionality causes the angriest reactions** (Moises, and Waves earlier). A free tier should be designed so it never needs to shrink.

### Gaps
- No confirmed source on RipX price or subscription changes. The search returned unrelated results, so this remains unverified.
- No survey of stated willingness to pay for MIDI cleanup or transcription tools.
- No Trustpilot or app-store review corpus for Klangio, Samplab or RipX.

---

## Q5. Which business models do comparable products use, and how do users react?

### Takeaway
All three models coexist:
- **One-time with paid major upgrades:** Melodyne, Transcribe!, Scaler, RipX, AnthemScore, audio2score.
- **Subscription:** Klangio, Songscription, Samplab, Moises, ScoreCloud. These are mostly cloud-processing tools, which have real per-use server costs.
- **Open-source core with paid or donated add-ons:** NeuralNote, Basic Pitch, Airwindows via Patreon, and MuseScore with paid apps on Muse Hub.

The strongest negative reactions recorded were to subscription-only switches (Waves, 2023) and to free features becoming paid (Moises). Local desktop processing lacks the per-use cost that justifies cloud subscriptions.

### Cited Findings
- **One-time plus paid upgrades:**
  - Melodyne: free essential updates; paid edition updates US$19–29; cross-tier upgrades US$49–249 on sale. — [Celemony](https://shop.celemony.com/updates)
  - Scaler 3: US$99, with a US$39 upgrade. — [Plugin Boutique](https://www.pluginboutique.com/meta_products/6414-Scaler-Music-Scaler-3)
  - Transcribe!: US$39. — [Seventh String](https://seventhstring.com/xscribe/buy.html)
  - RipX DAW 8: purchase; no subscription mentioned. — [Sound On Sound](https://www.soundonsound.com/news/hitnmix-ripx-daw-8-now-available)
- **Hybrid:** Fender Studio Pro 8 offers perpetual £169.99, or a subscription of £19.99 a month or £159.99 a year. Upgrades are free for perpetual buyers within 12 months. — [Sound On Sound](https://soundonsound.com/reviews/fender-studio-pro-8)
- **Subscription with cloud processing:** Klangio Transcription Studio "requires an internet connection because processing happens in the cloud", from £4 a month. — [Sound On Sound](https://www.soundonsound.com/news/klangio-launch-transcription-studio)
- **Free and open source:**
  - NeuralNote code is Apache-2.0, but v2's weights "may only be used non-commercially". — [GitHub](https://github.com/damrsn/neuralnote)
  - Airwindows: Patreon at about US$1.7k a month, undated (earlier notes). — [Patreon](https://www.patreon.com/airwindows)
  - Muse Hub carries paid AI transcription apps (Q2). — [MuseHub](https://www.musehub.com/app/samplab)
- **Reactions:**
  - Waves reversed in two days (earlier notes). — [MusicTech](https://www.musictech.com/news/industry/waves-subscription-only-u-turn-licenses/)
  - Moises review on paywalling (Q4). — [App Store](https://apps.apple.com/US/app/id1515796612)
  - Earlier notes found that 49% of independent audio companies earn under $20K a year (Moonbase 2025, self-selected sample). — [Moonbase](https://moonbase.sh/articles/state-of-audio-plugin-companies-2025-report/)

### Inferences
- **Inference: a model suited to a local-first Tauri desktop tool** is a one-time licence with a year or major version of updates, plus a free tier. Examples: a bar limit or watermark-free short exports, or a free build that handles only pre-quantized MIDI. This matches the earlier proposal of US$49 one-time. A subscription would need a cloud cost or continuous content (for example, model updates) to justify it, and the product has neither by design.
- **Inference on open source:** open-sourcing the Rust engine with a paid UI or "pro" passes would follow the NeuralNote and Basic Pitch pattern. But no case found here shows revenue from an open core with a paid add-on in this niche. Airwindows' Patreon figure is the only revenue datapoint, and it is small.

### Gaps
- Surge XT's funding model was not researched. MuseScore and Muse Hub revenue and partner terms were not researched.
- No conversion rates (free to paid) for any comparable tool.

---

## Q6. What copyright issues arise for MIDI, arrangements and transcriptions, sheet-music licensing, and users processing copyrighted audio (US and Canada)?

### Takeaway
**US:**
- The US Copyright Office says the copyright in an arrangement "covers only the additions, changes, or other new material", and that only the owner may authorise an adaptation.
- It also says "Transcribing or fixing a musical work in and of itself does not constitute authorship" (Compendium §802.8(B)).
- So a MIDI transcription of a copyrighted song is generally a copy or adaptation of the underlying musical work, not a new protected work. That is the Office's practice statement, not a court ruling.

**Canada:**
- The originality test is "skill and judgment" (CCH, 2004 SCC 13).
- Fair dealing purposes include research, private study, education, parody and satire, and criticism or review, and fairness is assessed afterwards.
- Private copying is limited to sound recordings on audio recording media, with a levy that today applies in practice only to blank CDs (29¢ per disc, 2025–2027).

**Sheet-music retail:** arrangements of copyrighted songs need publisher print licences. Musicnotes and ArrangeMe handle these for sellers, and ArrangeMe pays arrangers 10%. MuseScore.com has unpublished agreements with some publishers.

**For the product:** the main exposure is (a) features that pull audio from YouTube or streaming services, (b) any bundled or demo content, and (c) any marketing that implies users may share or sell transcriptions of commercial songs. Each needs legal review.

### Cited Findings
**United States**
- **Circular 14** (reviewed 07/2020):
  - A derivative work must "add new original copyrightable authorship". Its copyright "covers only the additions, changes, or other new material appearing for the first time."
  - "A musical arrangement of a preexisting musical work" is a listed example.
  - "Only the owner of copyright in a work has the right to prepare" an adaptation, and "The unauthorized adaptation of a work may constitute copyright infringement."
  - [US Copyright Office Circular 14](https://www.Copyright.Gov/circs/circ14.pdf)
- **Compendium (Third), ch. 800:**
  - §802.8(B): "Transcribing or fixing a musical work in and of itself does not constitute authorship."
  - §802.6(C): an arrangement is registrable where "sufficient new harmonies or instrumentation are added". "Simply assigning entire lines from a preexisting work to new instruments" is not enough (§802.6(C)(2)).
  - §802.4(A) treats files from notation software as copies. The portions read do not mention MIDI, and §802.9(E)(6) "Transcription" was cut off in the fetch.
  - [Compendium ch. 800 PDF](https://www.Copyright.Gov/comp3/chap800/ch800-performing-arts.pdf) (stored copy, retrieved 2026-12-18)

**Canada**
- **Originality:** *CCH Canadian Ltd. v. Law Society of Upper Canada*, 2004 SCC 13, para. 16: "What is required to attract copyright protection in the expression of an idea is an exercise of skill and judgment." As explained by Copibec (14 Apr 2022), "skill" is developed aptitude or practised ability, and "judgment" is evaluating options. — [Copibec](https://www.copibec.ca/en/nouvelle/427/talent-et-jugement-c-est-quoi-)
- **Fair dealing** (ESDC IP Job Aid #12, undated):
  - Copyright Act ss. 29, 29.1 and 29.2 cover research, private study, education, parody or satire, criticism or review, and news reporting. Fairness then turns on factors such as commercial nature, alternatives and harm.
  - "There is no authoritative definition of "Fair" until a judge rules it so."
  - "Always seek advice before using the Fair Dealing provision for products that may be widely circulated."
  - [ESDC Fair Dealing PDF](https://nginx2.cdn-rdc.service.canada.ca/eng/finance/ip/docs/fair_dealing.pdf)
- **Private copying levy:** the CPCC Private Copying Tariff 2025–2027 (Canada Gazette Part I, 8 Nov 2025) applies 29 cents per disc to CD-R, CD-RW, CD-R Audio and CD-RW Audio, under s. 70.1 of the Act. — [Canada Gazette](https://gazette.gc.ca/rp-pr/p1/2025/2025-11-08/html/sup1-eng.html)
- **Act text not read:** the Copyright Act's s. 29.22 (reproduction for private purposes) and Part VIII (private copying) could not be read. Justice Laws blocks automated access by robots.txt, and no mirror was used. — [Justice Laws s. 29.22](https://laws-lois.justice.gc.ca/eng/acts/C-42/section-29.22.html)

**Datasets and sheet-music platforms**
- **Lakh MIDI Dataset:** the curator states "attributing each of the MIDI files in the dataset to a particular author is not feasible". The files were scraped from public web sources (Q7). This bears on who owns MIDI transcriptions found online. — [LMD page](https://colinraffel.com/projects/lmd/)
- **Musicnotes:** "Musicnotes is not able to grant performance rights for the sheet music, as we are a retailer of copyrighted products." — [Musicnotes Song Permissions FAQ](https://help.musicnotes.com/hc/en-us/articles/360054660151-Song-Permissions-FAQs)
- **ArrangeMe** (Hal Leonard's self-publishing platform; blog post dated "Feb 23", year not shown):
  - An arrangement of a copyrighted title is "considered a derivative work of the original."
  - "ArrangeMe handles the print music licenses that cover the ability to create, upload, and sell your sheet music."
  - "You earn 10% of the sale price as a commission for the sale of an arrangement of a copyrighted title."
  - It does not handle performance licensing.
  - [ArrangeMe blog](https://blog.arrangeme.com/blog/common-questions-about-copyrighted-arrangements)
- **MuseScore.com** (forum statements, one dated 27 Jul 2020; not official policy):
  - "musescore.com does have agreements with certain publishers and pay royalties to those". Asked for a list of licensed songs: "No, such a list is not publicly available."
  - "if the song is not public domain, neither is your arrangement of it."
  - [musescore.org node 308334](https://musescore.org/en/node/308334)
- **Spleeter** warns that users of copyrighted material should first obtain authorization from the rights holders. — [PyPI spleeter](https://pypi.org/project/spleeter)

### Inferences (issue-spotting, not conclusions; legal advice needed)
- **Issue: users process their own versus others' audio.** The tool itself copies nothing. Users bring MIDI derived from audio they hold. A transcription of a commercial song is most likely a reproduction or adaptation of the underlying musical work. Whether a user's private, non-distributed transcription is permitted varies by jurisdiction. In Canada that would turn on s. 29.22 and fair dealing for research or private study; in the US, on fair use. A lawyer should advise on the end-user licence and on marketing language.
  - Possible EULA and ToS clauses to discuss: the user warrants rights or permitted use; no hosting or sharing; no implication of licence. Avoid marketing copy such as "turn any song into sheet music to sell".
- **Issue: the product's own copyright ownership claims.** Under US Office practice, the output of a deterministic cleanup tool is not a new authorship layer for the user, and even less one for the developer. The voice-assignment choices a user makes might be the kind of "skill and judgment" Canada protects, but that is uncertain and untested.
- **Issue: demos and marketing.** Use public-domain repertoire, the project owner's own music, or recordings licensed for the purpose in screenshots, videos and sample files. Do not use MIDI from Lakh, Slakh or the web for commercial songs. Lakh's files have unattributable authorship and cover commercial songs (inference from the curator's note).
- **Issue: sellers as a customer segment.** Arrangers who sell on Musicnotes, ArrangeMe or MuseScore.com operate under those platforms' print licences. A reconstruction tool used in that workflow doesn't change their licensing duties. That is worth stating in documentation (inference).
- **Issue: private copying is narrow.** Canada's levy-backed private copying covers sound recordings on audio media, and its tariff now applies only to blank CDs. So it is unlikely to be the relevant provision for MIDI transcriptions. This is inference: the Act text was not read, and legal advice is needed.

### Gaps
- Canadian Copyright Act text (ss. 29, 29.22, 80) not read directly (robots.txt).
- I found no CIPO, US Copyright Office or court source that addresses **MIDI files specifically** (sequenced versus transcribed).
- No publisher association position (MPA, Music Publishers Canada, NMPA) on MIDI transcriptions was found.
- Compendium §802.9(E)(6) "Transcription" was not read (truncated).
- Mechanical or print licensing routes in Canada (CMRRA, SODRAC/SOCAN) for users who want to publish transcriptions were not researched.

---

## Q7. What licences do the common transcription and MIDI datasets carry, and what does that mean for commercial training, evaluation and demos?

### Takeaway
Licences fall into three groups:

| Group | Datasets |
|---|---|
| **Non-commercial share-alike** | MAESTRO (CC BY-NC-SA 4.0), (n)ASAP (CC BY-NC-SA 4.0), MAPS (CC BY-NC-SA 2.0 FR) |
| **Attribution-only** | Lakh MIDI (CC-BY 4.0), Slakh2100 (CC BY 4.0), GiantMIDI-Piano (CC BY 4.0 per the README, plus a disclaimer to agree to), MusicNet (CC BY 4.0) |
| **Permissive** | POP909 (MIT) |
| **Unclear** | URMP (no terms on its page) and Bach10 (not found) |

"Attribution-only" covers only what the dataset author can license. Lakh's MIDI files are transcriptions of commercial songs of unknown authorship. Slakh is rendered from Lakh, and GiantMIDI is transcribed from YouTube recordings. The underlying musical works may still be under copyright whatever the dataset licence says. None of the pages read states whether models trained on the data may be used commercially.

### Cited Findings
- **MAESTRO:** "made available by Google LLC under a Creative Commons Attribution Non-Commercial Share-Alike 4.0 (CC BY-NC-SA 4.0) license". V3.0.0 is 101 GB; MIDI-only is 56 MB. The page says nothing about trained models. — [Magenta MAESTRO](https://magenta.tensorflow.org/datasets/maestro) (stored copy, retrieved 2026-12-19)
- **Lakh MIDI Dataset v0.1:** "distributed with a CC-BY 4.0 license". The files were scraped from public sources, and attributing authors "is not feasible". — [LMD](https://colinraffel.com/projects/lmd/)
- **Slakh2100 (redux):** CC BY 4.0, published 20 Oct 2019. Synthesised from Lakh v0.1 with sample-based virtual instruments. No terms are given for the instrument renders. — [Zenodo 4599666](https://zenodo.org/record/4599666) (stored copy, retrieved 2026-12-19)
- **POP909:** the repository is marked MIT licence, with a citation request only. The licence text itself was not captured. — [GitHub](https://www.github.com/music-x-lab/POP909-Dataset) (stored copy, retrieved 2026-10-30)
- **GiantMIDI-Piano:** the License heading says CC BY 4.0, without saying whether that covers the code, the data or both. The download requires agreeing to `disclaimer.md` (not read). The repository is archived. — [GitHub](https://github.com/bytedance/GiantMIDI-Piano) (stored copy, retrieved 2026-10-12)
- **(n)ASAP:** "Creative Commons Attribution Non-Commercial Share-Alike 4.0 (CC BY-NC-SA 4.0)". Performances come from MAESTRO, and the scores were written by non-professionals and corrected. — [ASAP README](https://raw.githubusercontent.com/CPJKU/asap-dataset/main/README.md) (stored copy, retrieved 2026-12-03)
- **MusicNet:** "Creative Commons Attribution 4.0 International". 330 freely-licensed classical recordings. Version 1.0, published 30 Nov 2016. — [Zenodo 5120004](https://zenodo.org/record/5120004)
- **MAPS:** "freely released with a Creative Commons license", linking to by-nc-sa/2.0/fr. Download goes through a subscription form. — [Telecom Paris ADASP](https://adasp.telecom-paris.fr/resources/2010-07-08-maps-database)
- **URMP:** the project page states no licence or terms. — [URMP page](https://labsites.rochester.edu/air/projects/URMP.html) (stored copy, retrieved 2026-12-19)
- **Bach10:** no licence page found. A search surfaced a "Bach10 Separation SMC2017" Zenodo record that was not read. — [Zenodo 344499](https://zenodo.org/record/344499)

### Inferences (not legal conclusions)
- **Evaluation (internal benchmarking, not distributed):** this is the least exposed use. NC licences restrict "commercial" use, and whether internal testing by a commercial developer is commercial use is a known grey area under CC NC. Legal advice is needed before even internal evaluation on MAESTRO, ASAP or MAPS. The safer course is to use CC BY or MIT sets (MusicNet, POP909, Slakh, Lakh) with attribution, or the project owner's own recordings and MIDI.
- **Training shipped models:** avoid weights trained on MAESTRO, ASAP or MAPS. Whether a model is an "adapted material" under CC BY-NC-SA is unsettled, and share-alike could be read to propagate. The earlier proposals already recommend this.
  - **Inference: Basic Pitch's own training data is not stated** in its README. If the product ships Basic Pitch weights, the training-data provenance question applies to them too. Apache-2.0 on the code may not settle it; this needs a lawyer.
- **Demos:** do not show Lakh, Slakh or GiantMIDI excerpts of commercial or recent works in marketing. Use public-domain works from MusicNet or POP909 only after checking each item. POP909 consists of Chinese pop songs, so its MIT licence covers the arrangements as distributed. Rights in the underlying songs are not addressed (inference).
- **Deterministic engine:** the project owner's engine is rules-based (earlier notes), so dataset licences matter mainly for evaluation and demos, not for what ships. This is a real advantage.

### Gaps
- GiantMIDI's `disclaimer.md`, POP909's LICENSE text, URMP terms and Bach10 terms were not read.
- No authoritative source (Creative Commons FAQ or case law) was read on whether model training or evaluation counts as NonCommercial use or creates "adapted material". This needs legal advice.

---

## Q8. What licences do the likely third-party dependencies carry?

### Takeaway
Most code licences are permissive:
- **Apache-2.0:** Basic Pitch, MT3, NeuralNote's code, ARA SDK.
- **MIT:** Demucs, Spleeter, Omnizart, CLAP.
- **MIT or Apache-2.0:** Tauri.
- **Unlicense:** midly.
- **VST3:** MIT since 3.8 (earlier notes).
- **JUCE:** free under US$20k revenue (earlier notes).

The risks sit with **model weights**:
- NeuralNote v2's weights are explicitly CC BY-NC 4.0.
- Demucs weights are described by their author in old issues as "provided for research purpose", while a 2026 Hugging Face upload tagged MIT has drawn months of unanswered questions about commercial use.
- Basic Pitch, MT3, Spleeter and Omnizart state no separate weights licence on the pages read.

### Cited Findings
- **Basic Pitch:** "licensed under the Apache License, Version 2.0". Copyright 2022 Spotify AB. The licence section also mentions a "GPL License" inconsistently. No separate weights licence and no training data are stated. — [README](https://raw.githubusercontent.com/spotify/basic-pitch/main/README.md) (stored copy, retrieved 2026-12-05)
- **Demucs:** "released under the MIT license". "This repository is not maintained anymore", with development moved to the adefossez fork. The default models were trained on MUSDB HQ plus "an extra training dataset of 800 songs" (unidentified). No weights licence is stated. — [README](https://raw.githubusercontent.com/facebookresearch/demucs/main/README.md) (stored copy, retrieved 2026-11-27)
  - **Hugging Face discussion** on adefossez/HTDemucs (repository published 2026-07-11, tagged MIT):
    - Users cite the author's earlier statements that the weights are "provided for research purpose".
    - From Aug to about Nov 2026, several users asked whether commercial use is allowed. No author reply appears.
    - [Hugging Face discussion](https://huggingface.co/adefossez/HTDemucs/discussions/1) (stored copy, retrieved 2026-12-17)
- **Spleeter:** "The code of Spleeter is MIT-licensed". Version 2.4.2, 3 Apr 2025. No model licence is stated. Warns users to obtain authorization for copyrighted material. — [PyPI](https://pypi.org/project/spleeter)
- **MT3:** Apache-2.0 per the repository sidebar; the licence text was not shown. No checkpoint licence or training datasets are named on the page. "This is not an officially supported Google product." — [GitHub](https://github.com:443/magenta/mt3)
- **Omnizart:** MIT. Version 0.6.3, 31 May 2026. No checkpoint licence is stated. — [PyPI](https://pypi.org/project/omnizart/) (stored copy, retrieved 2026-12-04)
- **NeuralNote:**
  - "NeuralNote's code is published under the **Apache-2.0** license".
  - v2 "replaces Spotify's Basic Pitch with MuScriptor".
  - The weights are CC BY-NC 4.0 and "may only be used non-commercially".
  - It uses JUCE Starter.
  - [GitHub](https://github.com/damrsn/neuralnote) (stored copy, retrieved 2026-09-29)
- **midly:** `license = "Unlicense"` (version 0.5.3). — [docs.rs Cargo.toml](https://docs.rs/crate/midly/0.5.3/source/Cargo.toml)
- **Tauri:** "licensed and distributed under the MIT license, and Apache 2.0 license". Stable v2.10.1, 4 Mar 2026. — [Wikipedia](https://en.wikipedia.org/wiki/Tauri_(software_framework)) (stored copy, retrieved 2026-11-30)
- **ARA SDK (Celemony):**
  - "Published under the Apache 2.0 license". Implementing the API "is considered normal use and does *not* make that software a 'derived work'." — [GitHub ARA_API](https://github.com/Celemony/ARA_API) (stored copy, retrieved 2026-10-17)
  - Released under Apache 2.0 in May 2021, "free from licensing costs", covering "the full range of the ARA specification 2.0". — [Synthtopia, 13 May 2021](https://www.synthtopia.com/content/2021/05/13/celemony-releases-ara-sdk-under-open-source-license/)
  - Trademark or logo terms are not stated on either page.
- **CLAP:** MIT. Code may be used "whether it is open source, closed source, free, or commercial". The only requirement is to make the licence available, for example in the manual or an about page. — [cleveraudio.org](https://cleveraudio.org/1-feature-overview/_open_licnese/) (stored copy, retrieved 2026-12-19)
- **Earlier notes:**
  - VST3 MIT since SDK 3.8 (29 Oct 2025).
  - JUCE Starter free under US$20k a year.
  - nih-plug's vst3-sys bindings are GPLv3.
  - The repository has no LICENSE file.
  - The Salamander piano samples are CC-BY-3.0.
  - Sources: [Steinberg VST3 licence](https://steinbergmedia.github.io/vst3_dev_portal/pages/VST+3+Licensing/VST3+License); [nih-plug](https://github.com/robbert-vdh/nih-plug)

### Inferences (issue-spotting)
- **Issue: do not bundle NeuralNote v2's model in a paid product.** Its CC BY-NC weights rule out commercial bundling unless separately licensed (fact-based inference).
- **Issue: Demucs weights.** Treat them as unclear for commercial bundling until the author or Meta clarifies, or seek legal advice. The code being MIT does not settle the weights.
- **Issue: Basic Pitch, MT3, Spleeter and Omnizart weights.** Their licence status rests on the repository licence. Whether Apache-2.0 or MIT on a repository covers checkpoints shipped in it is a question for counsel. Basic Pitch's weights sit in the Apache-licensed repository, which is likely the strongest case, but that is inference.
- **Design option that sidesteps most of this:** accept MIDI from whatever tool the user already runs (Melodyne, Basic Pitch, NeuralNote, Klangio, RipX), and ship no audio models. This keeps the product a MIDI-side tool and avoids the weights questions entirely. It is consistent with the product definition here.
- **Licence hygiene:** a full audit of the Cargo.lock and npm lockfile (for example cargo-deny and license-checker) is still outstanding (earlier notes). An about box or notices file will be needed for Apache-2.0 NOTICE files, MIT and CLAP attribution, and CC-BY samples.

### Gaps
- Licence texts were not read for MT3's LICENSE, Omnizart's checkpoints or MuScriptor's code.
- JUCE's current terms (earlier notes, June 2024) were not re-verified.
- Trademark rules for the ARA and CLAP names and logos were not found.

---

## Q9. What are the interoperability requirements (ARA2, MIDI export, MusicXML), app-store terms for user audio, and privacy considerations?

### Takeaway
- **ARA2** is free (Apache-2.0) and is the route DAW users associate with deep audio-editor integration. Melodyne owes its DAW reach to being first on ARA, according to forum users. An ARA plugin is relevant only if the product takes audio. For a MIDI-side tool, a standalone app plus drag-and-drop or file export of standard MIDI files and MusicXML is the expected interface. A CLAP or VST3 MIDI-effect form is free to build, licence-wise.
- **Apple's App Review Guideline 5.2.3** bars apps that "save, convert, or download media from third-party sources (e.g. Apple Music, YouTube, SoundCloud…)" without authorisation. A "paste a YouTube link" feature like Klangio's is an app-store and copyright risk for a Mac App Store build.
- **Privacy:** local processing avoids most PIPEDA cross-border questions. The OPC page on cross-border transfers could not be read.

### Cited Findings
- **ARA:** Apache-2.0, free of licensing costs, covering ARA 2.0. — [Synthtopia](https://www.synthtopia.com/content/2021/05/13/celemony-releases-ara-sdk-under-open-source-license/); [GitHub ARA_API](https://github.com/Celemony/ARA_API)
- **Users on ARA2:** one member said Melodyne was first to adopt ARA, which may explain its wide DAW support. Another said Studio is essential for "the DAW integration and ARA2 performance." — [Studio One Forum](https://studiooneforum.com/threads/upgrade-melodyne-or-find-alternative.1410/). Another forum user: RePitch "integrates perfectly with ARA2" (18 Sep 2023). — [Steinberg forum 868702](https://forums.steinberg.net/t/other-options-than-melodyne-for-cubase/868702)
- **Competitors' interchange formats:**
  - Klangio Transcription Studio exports "quantized and unquantized MIDI", MusicXML, PDF, LilyPond and Guitar Pro. — [Klangio](https://klang.io/transcription-studio/)
  - capella audio2score exports PDF, MIDI and MusicXML. — [Sound On Sound](https://soundonsound.com/reviews/capella-audio2score-pro-5)
  - (Earlier notes) MusicXML importer weak spots: voices, cross-staff notes, tuplets, hidden rests, key and time scope.
- **Apple Guideline 5.2.3**, as quoted in a developer forum thread (undated): "Apps should not facilitate illegal file sharing or include the ability to save, convert, or download media from third-party sources (e.g. Apple Music, YouTube, SoundCloud, Vimeo, etc.) without explicit authorization from those sources… Authorization must be provided upon request." — [Apple Developer Forums 765340](https://developer.apple.com/forums/thread/765340). Full guidelines: [App Review Guidelines](https://developer.apple.com/APP-store/review/guidelines/), not fetched directly.
- **Cloud processing in competitors:** Klangio Transcription Studio "requires an internet connection because processing happens in the cloud". — [Sound On Sound](https://www.soundonsound.com/news/klangio-launch-transcription-studio)
- **Privacy for Nova Scotia public bodies:** earlier notes cite PIIDPA as relevant to school or public-body customers if data leaves Canada. — [NS PIIDPA FAQ](https://novascotia.ca/just/iap/piidpaquest.asp)

### Inferences
- **Inference: ARA vs MIDI-effect forms.** ARA2 is designed for plugins that edit audio in the host timeline. It doesn't fit a MIDI-in, MIDI-out tool. A CLAP note-effect or VST3 MIDI plugin, or simply robust SMF export with one track or channel per voice plus MusicXML, is the lower-effort path. Whether DAW users want an in-DAW form for this task is unevidenced.
- **Inference: local-first is a marketing point and a compliance simplifier.** Klangio and others upload audio. A local Tauri app processing MIDI on-device collects no personal information by default. Any telemetry, crash reporting or licence checks still need a PIPEDA-compliant privacy notice; legal advice is needed on exact wording.
- **Inference: avoid link-ingestion features.** Grabbing audio from YouTube or TikTok links risks both Apple 5.2.3 (for a Mac App Store build) and platform terms of service. Direct sales outside the store are not bound by 5.2.3, but YouTube's own terms still apply. That was not researched here.

### Gaps
- The OPC cross-border processing guideline could not be read (robots.txt unreachable), so no Canadian privacy source is cited directly. PIPEDA obligations for telemetry need counsel or the OPC page read by hand.
- Microsoft Store and Mac App Store policies on music-processing apps beyond 5.2.3 were not researched. Notarisation and sandboxing implications for Tauri were not researched.
- No evidence was found on whether DAW users want a plugin form of a MIDI cleanup tool.
- Standard MIDI File conventions (for example, type 1 with one track per voice versus channels per voice) and how Dorico, MuseScore and Sibelius read each were not tested.
