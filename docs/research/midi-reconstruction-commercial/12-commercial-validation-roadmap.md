# Run cheap tests inside the existing plan's gates

*Part of the `midi-reconstruction-commercial` research archive (second half). Research date 2026-12-20. Built on the earlier validation playbook (external archive `music-software-opportunities/09-validation-playbook.md`, unavailable in this checkout) and development strategy (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout), and on `10-interview-guide.md` and `11-prototype-evaluation-protocol.md` in this folder. **Every experiment that involves another person, a sign-up, a payment or a publication is a draft that requires the project owner's approval. None of it has been done, and no outreach was performed by this research.** All thresholds are suggested decision rules for the project owner to set before results arrive, because the inputs contain no benchmark response or conversion rates.*

The reconstruction line should not get a validation programme of its own. It should run as a **probe inside the earlier plan's main line**, Notation-ready MIDI, and be read at the same four gates (about weeks 6, 22, 34 and 44). That costs little, and it also answers the most important positioning question directly: is reconstruction a product, or a feature of the notation tool? The sequence below starts with experiments that need no contact at all. First, the project owner times himself on his own recordings, tests RipX's MIDI import hands-on, and checks REAPER by hand. Then come ten to twelve interviews and a handful of workflow observations, a before-and-after demo, and a small usability study run under the protocol in `11`. Last come a landing page that splits visitors between the cleanup framing and the notation framing, a waitlist, and a pricing test using refundable pre-orders at two disclosed prices. By Gate 2 the results should say which of four outcomes applies: continue, narrow, reposition into the notation line, or abandon. `15-go-no-go-framework.md` gives those rules. The weakest link is reach. Reddit, YouTube and the REAPER forum could not be read, so how many people the two target segments contain is unknown, and the first experiments may simply find too few people to judge.

## Experiments in the order to run them

### R0 · Desk checks that need no contact (weeks 0–4)

**What.** Five checks that the project owner can run alone. **(a) Developer self-test.** Time himself on T1–T4 (`11`) in his own DAW and Melodyne (C1), in E1 manual extraction (C2) and in automatic separation plus correction (C5), on his own recordings transcribed with Basic Pitch and Melodyne. The results are labelled "developer self-test, not user evidence". **(b) RipX hands-on test.** Import the same dense MIDI into RipX DAW, using its 21-day trial ([buy page](https://hitnmix.com/buy-ripx-wp/)), and attempt T1 and T3 with Layers and note transfer. Signing up for the trial is the project owner's decision. **(c) REAPER check by hand.** Read REAPER's MIDI-editor actions and look for existing ReaScripts that split or thin MIDI, which this research could not read. **(d) Rights checks.** Confirm the OpenGameArt fixture's CC0 status on its source page, and read Celemony's terms on showing Melodyne output publicly. **(e) Shared housekeeping** from the earlier plan, done once for both lines: a licence decision for the repository, a dependency audit, rebranding, and choosing a merchant of record other than Lemon Squeezy ([Michael Tsai](https://mjtsai.com/blog/2026/11/19/lemon-squeezy-shutting-down/)).

**Success.** E1 (C2 or C5) beats the project owner's own C1 clearly on T1 and T3. RipX's imported-MIDI workflow leaves at least one of T1 or T3 clearly worse than E1. No REAPER script found does both. **Failure.** RipX or a ReaScript already does T1 and T3 on dense imported MIDI about as well as E1. **Inconclusive.** The tasks are too easy to separate the tools; rebuild the excerpts with denser material and repeat once.

### R1 · Interviews (weeks 2–10)

**What.** Ten to twelve 30–40-minute conversations using `10-interview-guide.md`. The suggested mix is at least four from S7 (producers and hobby arrangers who stay in MIDI), at least three from S10 (chiptune, tracker and game-music cover makers), at least two from S3 (pianists and cover arrangers) and at least one from S2 (paid transcribers and arrangers). Recruitment draft messages are in the earlier playbook. Use them only where venue rules allow research requests, and only after the project owner approves.

**Success.** At least six of ten describe a specific instance in the last three months, in their own words before the capability sort, with cleanup they estimate at an hour or more. At least three agree to try the tool on their own file. **Failure.** Fewer than three describe recent pain, or most say stems first plus a DAW split is fine. **Inconclusive.** The pain is real but concentrated in one segment or one task; narrow to it and run five more interviews in that segment.

### R2 · Workflow observation (weeks 4–10)

**What.** With three to five R1 interviewees who agree, watch them do a real, current cleanup task on screen share, in their own tools, with no product shown. Record steps, tools and elapsed time. This is the first **observed** timing of the baseline, replacing the assumptions in `04-workflow-maps.md`.

**Success.** At least three of the observed tasks include a step that E1 handles directly (pulling a part out of merged MIDI, or keeping a polyphonic part together) and that takes the participant at least 15 minutes. **Failure.** The observed cleanup is short, or done mostly by re-playing or by ear. **Inconclusive.** Too few volunteers; fold the observation into R4 instead.

### R3 · Before-and-after demo video (weeks 4–6, draft only)

**What.** A two- to three-minute screen recording on the project owner's own legally clear material. The same transcription goes through a DAW's documented method (for example, a highest-note split that fails where the melody dips below the accompaniment), then through E1, with the parts export re-imported to show timing unchanged. Use it in R1 and R4 sessions. Posting it publicly is a separate decision for the project owner, subject to venue rules.

**Success.** In sessions, viewers answer "how is this different from what you do now?" by naming a failure case they recognise. If posted, at least some viewers ask to try it on their own files. **Failure.** Viewers describe it as ordinary cut-and-paste. View counts and likes count for nothing (09-validation-playbook.md (external archive `music-software-opportunities/09-validation-playbook.md`, unavailable in this checkout)).

### R4 · Small usability study (weeks 8–14)

**What.** Run `11-prototype-evaluation-protocol.md` with six to eight screened participants: T1 and T3 under C1, C2 and C5, with T2 and T4 in their today-form if time allows, plus the four commercial measures.

**Success.** The protocol's usability rule and commercial rule are both met: for at least four of six participants C2 or C5 takes at most 70% of their own C1 time with no accuracy loss, at least half would choose the tool for their next real file, and at least two pre-order within 14 days. **Failure.** No consistent time advantage on real transcriptions, or fewer than one in four would switch. **Inconclusive.** Faster but no switching, or switching but no pre-orders. Read that as a positioning or price problem and carry it to R5 and R7, not as a product verdict.

### R5 · Landing page with a positioning split (weeks 12–20)

**What.** One landing page, shared with the main line's free-tier page, that shows each visitor one of two framings. Variant B is the cleanup assistant: "Turn the busy MIDI your converter gave you into clean, separate parts, without moving a single note's timing." Variant G is the notation framing: "From a messy transcription to clean parts and notation-ready MusicXML." Both are drafts (`08-product-positioning.md`). Alternate the variants by calendar week if random assignment is not available. Each variant must state plainly what works today and what is coming. Variant G describes a feature that does not exist yet. The measure is waitlist sign-ups per unique visitor, by variant. Count visits without storing users' files or tracking across sites.

**Success.** At least 300 unique visitors across the two variants (the earlier playbook's floor for judging a launch), and one variant shows clearly more sign-ups per visitor. A suggested reading is at least 1.5 times the other, with at least 20 sign-ups in the leading variant. **Failure.** Fewer than ten sign-ups in total across eight weeks. **Inconclusive.** Fewer than 300 visitors means the problem is reach, not demand. Then the next step is R3's video and R8's community answers, not more features.

### R6 · Waitlist (runs with R5)

**What.** The sign-up form on R5's page, with the confirmation text from the earlier playbook (at most one email a month, unsubscribe anytime). Ask one optional question at sign-up: "Which tool made the MIDI you want to clean up?" The answers give segment and input-tool data at no further cost.

**Success.** At least 40 sign-ups in eight weeks, and at least five people who reply to the confirmation email offering a file or a call. **Failure.** Fewer than 15. **Inconclusive.** Between those values; extend once by four weeks with the demo video.

### R7 · Transparent pricing-interest test (weeks 14–22)

**What.** An early-bird **refundable pre-order** on R5's page through a merchant of record, at two prices alternated by calendar week, US$39 and US$59 (the hypotheses PH-1 and PH-3 in `09-pricing-hypotheses.md`). The page must disclose that early-bird prices vary during testing. Refund anyone who asks, and refund automatically if the product does not ship by the stated date. This follows the earlier playbook's V4 test and ground rules. If the main line runs its own pre-order, run one shared test with a separate reconstruction or "from transcription" option rather than two competing checkouts.

**Success.** At least 15 paid pre-orders in eight weeks across both prices. **Failure.** Fewer than five. **Inconclusive.** Five to fourteen; extend once for four weeks with the demo video, then decide. Read the price comparison only if each price has at least five pre-orders. Below that, the difference is noise.

### R8 · Community discussion without a pitch (ongoing, low effort)

**What.** Helpful answers to existing questions about cleaning up converter output, on the venues where the complaints were found (KVR, the Steinberg forum, MIDI.org, Renoise, OC ReMix, Basic Pitch and NeuralNote issue trackers), within each venue's rules on self-promotion. Link the tool only where allowed and where it answers the question. **Reading it.** Use these answers only to find interviewees and learn users' wording. Agreement and upvotes are compliments in the earlier playbook's ladder and decide nothing.

## Timeline against the earlier plan's gates

| Weeks | Earlier main line (Notation-ready MIDI) | Reconstruction probe (this archive) | Gate |
|---|---|---|---|
| 0–4 | Licence, audit, rebrand, merchant of record; MusicXML writer starts | **R0** desk checks (self-test, RipX, REAPER, rights) | |
| 2–10 | MusicXML writer, WebAssembly build, importer tests; cori trial; MuseScore 5.0 check | **R1** interviews; **R2** observations; **R3** demo video (draft) | **Gate 1, about week 6**: add R0's result. If RipX or a ReaScript already does T1 and T3 well, stop reconstruction as a standalone line here |
| 8–14 | — | **R4** usability study | |
| 12–22 | Free tier launch, pre-order page, demo video, composer interviews (earlier V3–V6) | **R5** positioning split, **R6** waitlist and **R7** price test, sharing the main line's page and checkout; **R8** ongoing | **Gate 2, about week 22**: apply `15-go-no-go-framework.md` |
| 22–34 | Paid desktop tier build | Only if Gate 2 says continue or narrow: the smallest valuable product (see `01-executive-summary.md`) | **Gate 3, about week 34** |
| 34–52 | Paid beta, v1.0, or switch to the second line | Paid beta of the reconstruction tier, or folded into the main line's beta | **Gate 4, about week 44** |

The week numbers count from whenever the project owner starts and, as in the earlier plan, assume roughly 20–25 hours a week in total, which is the earlier plan's assumption, not a known figure. Before Gate 2, the reconstruction probe should stay within the earlier plan's allowance for parallel probes, **about 10% of hours in any month** (10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout)). Work it shares with the main line does not count against that: the landing page, checkout, licence decision and MusicXML writer. Cash costs are limited to merchant-of-record fees on any pre-orders, at about 5% plus US$0.50 per transaction ([Flavio Copes](https://flaviocopes.com/payment-provider-fees/)), and anything the project owner chooses to spend on trials, incentives or licences, which this research does not estimate.

## What each gate decides for the reconstruction line

At **Gate 1** the question is whether the gap exists in practice. R0 is the evidence. A clear loss to RipX's MIDI import or to an existing ReaScript ends the standalone line and leaves reconstruction as a feature of the notation tool. At **Gate 2** the question is whether anyone changes workflow or pays, and the answer comes from R1–R7 read together under `15`. At **Gate 3** the reconstruction line, if alive, has to show that its paid tier works on pre-order customers' real files. At **Gate 4** it either has paying users of its own, or is kept as a feature inside the notation product.

## Conclusion

This roadmap's discipline is to spend almost nothing on the reconstruction line until its cheapest falsifier has had its chance. That falsifier is a hands-on test against RipX's MIDI import. If it fails there, no interview matters. If it passes, the side-by-side landing page and the pre-order test settle the questions desk research cannot: whether reconstruction is a product or a feature, and whether anyone pays. The order also protects the earlier plan. Every experiment here either shares work with the notation line or costs a few hours, so a negative result leaves the project owner exactly where the earlier research left him, with a clearer view of one more idea he does not need to build.
