# FESTRA briefing

Read this once. Do not read the README before the interview. Numbers below are the 20 April 2025 book unless dated otherwise.

## What you handed in

1. Product: https://festra.apps.grok.bot
2. Three-slide PDF: `docs/FESTRA-slides.pdf` (Strategy PDF on the desk, not a page)
3. README: research, math, sources, setup, limits

You are Vinnay Gupta. Challenge B. Bengaluru. CampusFest 2025 is a fictional operating history.

## One sentence

Qualification is ahead. Confirmation is behind. The next rupee buys conversion and collection of the book we already have, not more cold reach.

## City

Bengaluru Urban: 1,107 colleges (AISHE 2022-23), 96.2 lakh people and 90.9% urban (Census 2011), 52 of 124 Indian unicorns (Tracxn / New Indian Express 2025), 32% of India tech funding vs Mumbai 18%. D2C funding here is second, not first (Inc42). 1,354 internet-first brands, 224 funded (Tracxn, Nov 2026). The buyer exists. A logo on a flex does not make them pay.

Do not quote unverified campus footfall or other cities' fest rate cards.

## Targets (do not mix)

| Number | What it is |
| --- | --- |
| 40 / 20 | Source launch plan (15 Jan): qualified brands / partnerships |
| 55 / 28 | Source revised plan (15 Mar) |
| ₹25,00,000 | Workspace base for cash collected before 12 April. Assumption. Not in the workbook. |
| ₹30,00,000 | Workspace stretch. Same. |
| 12 April 2025 | Gate. New outreach after this is not cash before the gate. |

## 20 April position

- Qualified 60 / 55. Partnerships 24 / 28. That split is the diagnosis.
- Confirmed cash ₹20,00,000 (20 cash deals). In-kind ₹2,40,000 beside it, not cash.
- Collected ₹16,15,000. Invoiced ₹20,00,000. Outstanding = overdue = ₹3,85,000. All ledger rows are simulated. The workbook has no bank.
- Attainment = collected / ₹25L = 65%. Not the projection.
- Weighted open cash ₹6,10,500 on ₹14,40,000 open proposals (stage probabilities).
- 18 qualified brands have no opportunity. 8 cash deals are negotiating, ₹7,20,000 proposed.

Channel cash (association, not cause):

- Creator referrals ₹7,25,000 (19 brands)
- Warm introductions ₹6,40,000 (8 brands)
- Partner form ₹6,35,000 (17 brands)
- Email ₹0 after 91 brands. LinkedIn ₹0 after 37. Revival ₹0 after 20.

## Cash path (memorise)

Collected + outstanding × 0.70 + uninvoiced contracted × 0.80 + weighted open × 0.80.

₹16,15,000 + ₹2,69,500 + ₹0 + ₹4,88,400 = **₹23,72,900**.

₹1,27,100 short of ₹25L. ₹6,27,100 short of ₹30L. No new logos in this figure.

11 April: same collected and same projection; overdue was ₹94,000 because the rest was not yet due. The shortfall was already there before the gate.

Stage probabilities (assumptions): prospecting 0.15, contacted 0.25, proposal sent 0.40, negotiating 0.55. Collection 0.80. Recovery 0.70.

Ledger rule: one invoice per confirmed cash deal, day after confirmation, due in 15 days. Confirmed before 20 Mar: paid in full. 20–28 Mar: 60% paid. On or after 29 Mar: invoiced, unpaid. Beardo has a failed full-amount attempt that does not count. In-kind is not invoiced.

## Five bets

Framework: supported rupees on this snapshot. After the gate, in-book cash ranks 1–2 so it is not added on top of the projection. Reject if confirmed cash is 0 after ≥30 brands.

| Rank | Bet | Expected | Note |
| --- | --- | --- | --- |
| 1 | Force a decision on the negotiating book | ₹3,16,800 | Already inside the projection. Budget ₹0. |
| 2 | Collect the overdue invoices | ₹2,69,500 | Outstanding × 0.70. Already inside. Simulated. |
| 3 | Partner Interest Form | ₹4,37,641 | Share of one ₹2,35,000 thesis budget. |
| 4 | Creator Network Referrals | ₹2,87,195 | Same budget. Not a second plan. |
| 5 | Warm Partner Introductions | ₹2,19,131 | Same. High historical cash, small remaining capacity. |

Thesis mix of that one budget: warm 35%, creator 30%, form 15%, revival 10%, vertical test 10%, email 0, LinkedIn 0. Incremental modelled collection ₹9,48,300 over four weeks. After the gate, that is not cash before the gate.

Reject: email, LinkedIn. Their own budgets model ₹0.

Hold: revival; vertical outbound (assumed rates, ₹4,333). Vertical is a test, not a scale-up.

Kill: negotiating deal with no decision date in 7 days is marked lost. Invoice 30 days past due with a quiet brand drops the recovery assumption. A channel keeps ₹0 budget until it has a confirmed cash deal. Vertical stops at 30 sends if qualification is at or below the failure threshold.

## What the product is

One engine: `assemble()`. Every page, scenario, radar item, and analyst number comes from it. Joins are `brand_id`. A date is end of that calendar day in Asia/Kolkata. Later rows do not leak back.

15 March: 55 qualified, 17 partnerships, ₹15,05,000 combined confirmed. The 2 April partnership is absent. 14 March still uses the 40/20 target.

Populations that are not the same: contacts, attempts, responding brands, qualified brands, partnerships. A reply is not a qualification. A campaign on a deal is observational. A confirmed value is not a receipt. An activation link does not prove attendance moved. Lost and withdrawn stay visible and stay out of the open pipeline.

Writes append USER history. Source rows are not overwritten. Approve is required before a chatbot proposal writes. Historical dates are read-only. Published book is read-only.

Pages: Overview, Radar, Pipeline, Campaigns, Brands, Cash, Experiments, Tasks, Scenarios, Bets, Time Machine, Intelligence, Settings. Charts sit on the same series as the tables.

## Chat

Default **Flash 3.5**. Menu: 3.8, 3.6, Hydrogen 4, workspace calculation.

Selected model is called once. If it fails, the API response is shown, then the workspace answer. No cascade.

Workspace answers: direct answer, evidence, calculation, what it means, next action, confidence, sources (SOURCE / SIMULATED / USER / ASSUMPTION).

It will refuse: a bank balance from the workbook; a causal attendance claim from an activation; any series the book does not hold. If they say "the eight negotiating deals" and the count has moved, it says the count it found.

Demo sequence: diagnosis → radar → why cash is at risk → which negotiating deals → ₹20,000 shift to warm intros (open book not counted twice) → propose a task → approve it → "how much of the original dataset reached the bank?" (must say none).

Change a stage or a proposed value and ask again. The number must move.

## Experiments

Wilson interval, not a normal approximation. Below minimum sample: inconclusive. No observations: not started. Recommended decision and human decision are stored separately. Loaded baselines are observational, not controlled.

## If they attack

- "Did you hit ₹30 lakh?" No. Stretch is a plan. Collected is ₹16,15,000.
- "Is the projection cash?" No. Attainment is collected / target.
- "Warm works, so scale it with a new budget on top of the book?" No. In-book expected cash is already in ₹23,72,900. New budget is one shared mix, after the gate it is not pre-gate cash.
- "Email reached 91, that is the engine." Reach without confirmed cash after 30+ brands is the reject rule.
- "Your receipts prove collection." They are labelled SIMULATED. Source has no ledger.
- "Why Bengaluru if D2C is second?" Buyer density and funding share. We did not claim it is the cheapest or the only D2C capital.
- "Coverage?" Weighted open / gap from contracted cash to ₹25L = 1.2× vs a 2× floor. Under it. The floor is an assumption.
- "Beardo?" Two opportunities. Failed payment does not count. Funnel brand→opportunity is a ratio, not a conversion.

## Limits to say yourself

Campaign association is not incrementality. Several channels have n < 20. Industry fit and stage probabilities are choices. Vertical rates are assumed. Live Gemini is only as available as Google; the workspace answer is the fallback. Shared public desk: unsigned visitors share one actor.

## Rubric (what they score)

20% targets and funnel math. 20% five bets and rejects. 15% kill rules and experiments. 20% dashboard that writes through. 20% grounded chatbot. 5% this explanation.

A large number or a pretty UI without the distinctions above loses.
