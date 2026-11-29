# FESTRA

Sponsorship growth command centre for CampusFest 2025. One book answers where the desk stands, why, what blocks the target, what to do next, and whether the action worked.

Built for the RISA Labs Growth APM assignment, Challenge B, Bengaluru. Vinnay Gupta.

The ₹25 lakh base and ₹30 lakh stretch are planning choices for cash collected before the 12 April gate. They are not results, and they are not in the source workbook.

## Submission

| Deliverable | Location |
| --- | --- |
| Working product | https://festra.apps.grok.bot |
| Three-slide strategy PDF | [docs/FESTRA-slides.pdf](docs/FESTRA-slides.pdf), also `/FESTRA-slides.pdf` on the desk |
| README | this file |

Name on slide 1: Vinnay Gupta. Headlines, in order: `₹30 LAKH BEFORE THE FIRST GATE OPENS.` `STOP BUYING ATTENTION. START BUYING CONVERSION.` `EVERY BET EARNS ITS NEXT RUPEE.`

Prioritisation: supported rupees on the current snapshot. After 12 April, cash already in the book ranks above new acquisition. A channel with no confirmed cash after 30 or more brands is rejected.

## The decision

Qualification is ahead of the revised plan (60 brands against 55). Confirmation is behind (24 partnerships against 28). Confirmed cash in the source book is ₹20,00,000, all of it associated with warm introductions (₹6,40,000), creator referrals (₹7,25,000) and the partner form (₹6,35,000). Generic email reached 91 brands and confirmed nothing. LinkedIn reached 37 and confirmed nothing.

The next rupee leaves generic email and LinkedIn. It goes to warm introductions, creator referrals, the partner form, a small revival hold, and a vertical outbound test that has not been run and is labelled as an assumption. Eighteen qualified brands have no opportunity. Eight negotiations are stale. The simulated ledger has collected ₹16,15,000 and is still owed ₹3,85,000, all of it overdue on 20 April. None of those receipts are in the source pack.

The three strategy slides are in [docs/FESTRA-slides.pdf](docs/FESTRA-slides.pdf). They are not a page of the operating desk.

## Run it

```bash
npm install
npm test
npm run dev
```

Open `http://localhost:3000`. The first request creates a local Postgres-compatible database in `.data/pglite` and loads the workbook. `.data/` is not committed.

Stack: Next.js 15, React 19, TypeScript, Tailwind v4, Recharts, Vitest. Local database is PGlite. Hosted database is Postgres (`cursor-app.json`). Chat uses Gemini on the server; default `gemini-3.5-flash-lite` (Flash 3.5). Flash 3.8, Flash 3.6, Hydrogen 4, and workspace calculation are in the menu. A question calls the selected model first. If that call fails, the API response is shown and the workspace calculation is used. `GEMINI_API_KEY` stays on the server.

`npm run build` runs the production migration against `DATABASE_URL` when that variable exists, and does nothing when it does not. `cursor-app.json` asks the hosted app for Postgres.

## Walk the demo

`/guide` lists the eight steps. In short: read the command centre, open Growth Radar, ask why the cash target is at risk, ask which negotiating deals are blocking it, ask what a ₹20,000 shift to warm introductions does, ask for the follow-up task, approve the card, then ask how much of the original dataset reached the bank. The last answer has to say the workbook has no receipts.

Change a proposed value or a stage and ask again. The number moves, because the answer is computed from the current rows.

## How the book is built

`scripts/ingest-workbook.mjs` turns the workbook into `src/lib/workbook-file.ts`. The spreadsheet and the loose JSON copy are not part of the published app. The app never imports the spreadsheet library. `src/lib/domain/build.ts` dedupes identical history and interaction ids, keeps conflicting ids as errors, and then adds the simulated layer. `assemble()` in `src/lib/domain/view.ts` is the only place a dashboard number, a scenario, a radar item or an assistant answer is allowed to come from.

A date means the end of that calendar day in Asia/Kolkata. Each brand and each opportunity uses the latest version whose effective time is at or before that instant. Later rows do not leak backward. On 15 March the book has 55 qualified brands, 17 partnerships and ₹15,05,000 of combined confirmed value. The partnership confirmed on 2 April is not in that day. On 14 March the target in force is still 40 qualified brands and 20 partnerships.

Brand names are labels. Joins use `brand_id`.

## Populations that are not the same thing

Contacts, outreach attempts, responding brands, qualified brands and partnerships are different sets. An interaction count is not a brand count. A positive reply is not a qualification. A campaign on an opportunity is an observation, not a cause. A planned date is not completed work. A confirmed value is not a bank receipt. An activation link does not show that attendance moved. The funnel prints the population on every step, and the step from brands to opportunities is a ratio, not a conversion rate. One brand, Beardo, holds two opportunities. The forward model does not invent a second opportunity per new qualified brand, and it says so.

Lost and withdrawn deals stay visible and stay out of the open pipeline. Confirmed value is zero unless the latest stage is partner confirmed. In-kind is not cash and is not invoiced.

## Targets

Two source versions. The 15 January launch plan is 40 qualified brands and 20 partnerships. The 15 March revision is 55 and 28. The cash figures of ₹25,00,000 and ₹30,00,000 live in `goals` as assumptions. Settings can change them. Changing them does not rewrite the source targets.

## Money

Six stocks, kept apart on Cash Control:

| Stock | What it is | Where it comes from |
| --- | --- | --- |
| Contracted cash | Confirmed value of partner-confirmed cash deals | Source |
| Contracted in-kind | Confirmed value of partner-confirmed in-kind deals | Source |
| Invoiced | Issued invoices, excluding drafts and cancellations | Simulated, or typed in here |
| Collected | Completed payments on or before the snapshot | Simulated, or typed in here |
| Outstanding | Invoiced minus valid payments | Simulated |
| Overdue | Outstanding whose due date is before the snapshot | Simulated |

The workbook has no bank ledger. The simulated rule is one invoice per confirmed cash deal, issued the day after confirmation, due 15 days later. Confirmed before 20 March: paid in full 10 days after issue. Confirmed from 20 to 28 March: 60 percent paid 12 days after issue. Confirmed on or after 29 March: invoiced, nothing received. Beardo also has a failed attempt for the full amount, and it does not count. On 20 April that produces ₹16,15,000 collected, ₹20,00,000 invoiced, ₹3,85,000 outstanding, all of it overdue. On 11 April the overdue slice is ₹94,000, because the rest is not yet due. In-kind has no invoice.

A user can add an invoice or a receipt. The row is marked USER. A receipt cannot exceed what is outstanding, cannot land on a draft or a cancelled invoice, and cannot be dated before the invoice. Source rows are not overwritten. There are no source invoice rows to overwrite.

## Campaigns

Counts on the campaign page are unique brands, except the column that says interactions. Qualified brands are attributed by the latest qualification's campaign. Confirmed cash is the latest confirmed value of partner-confirmed cash deals on that campaign. Budgets and spend are simulated management figures, dated so a past snapshot does not see spend from the future. Cost per qualified brand is blank when the sample is too small to be a ratio worth quoting, and the page says why.

## Forecast

Weighted open cash is proposed value times a stage probability, for open cash deals only. The default probabilities are assumptions: prospecting 0.15, contacted 0.25, proposal sent 0.40, negotiating 0.55. On 20 April that is ₹6,10,500.

Projected cash, before any new acquisition, is collected cash, plus outstanding times the recovery assumption, plus uninvoiced contracted cash times the collection assumption, plus weighted open cash times the collection assumption. The default collection rate is 0.80 and the default recovery is 0.70. The observed collection ratio on the simulated invoices is shown beside them and does not silently replace the assumption.

Coverage is weighted open cash divided by the gap between contracted cash and the planning target. The floor of 2× is an assumption. The book is under it.

The cash path on the command centre adds four stocks and stops there: collected, outstanding times the recovery assumption, uninvoiced contracted cash times the collection assumption, and weighted open cash times the collection assumption. On 20 April that projection is short of both ₹25 lakh and ₹30 lakh. The five bets are ranked from that same snapshot. Forcing a decision on the negotiating book, and collecting the overdue invoices, are already inside the projection. Warm introductions, creator referrals and the partner form share one workspace budget. Generic email and LinkedIn are rejected because confirmed cash is zero after 30 or more brands. Their modelled collection, if they keep their own budget, is zero. A channel you create in Campaign Studio is marked USER and starts with no source history.

## Scenarios

A scenario does not put an existing opportunity through the funnel again. Existing projected cash is the book. Incremental brands are budget divided by observed cost per brand, capped by weekly capacity times weeks, then converted at the observed response, qualification and cash-win rates. With zero weeks left, incremental cash is zero even if the budget doubles. After 12 April a four-week plan is labelled as a forward model, not as cash that can still arrive before the gate.

The thesis mix is 35 percent warm introductions, 30 percent creator referrals, 15 percent the partner form, 10 percent revival and 10 percent a planned vertical outbound motion. Email and LinkedIn are zero. The vertical rates are assumptions. Channels observed on fewer than 20 brands carry that warning. Sensitivity moves one lever by 20 percent at a time.

## Experiments

Five hypotheses. The interval is Wilson's. A normal approximation is not used. Below the minimum sample the recommendation is inconclusive, which is not a polite word for success. No observations means not started. The recommended decision and a human decision are stored separately. Loaded baselines are observational. They are not controlled tests, and the page says so.

## Brand score

A weighted model with the inputs on the brand page. Default weights are industry 20, audience 15, seniority 10, engagement 20, capacity 15, maturity 20, normalised so they sum to 100. Industry fit is an assumption. Unqualified brands are capped at 20. Dormant brands are multiplied by 0.55. The score is not a probability.

## Growth Radar

Items are computed from the snapshot. Stale negotiations are listed one by one. Stale proposals, early stages, missing next steps and overdue tasks are grouped. Qualified brands with no opportunity carry an impact that is marked modelled. A channel-decline alert requires both halves of the window to have at least 10 brands and a late rate at least 15 points worse. Resolve, dismiss and snooze hide the row. They do not change the deal.

## Work

Tasks have an owner, a due date, a status, comments and a history of edits. The board, the table and the calendar are the same rows. Dragging asks before it writes. A historical snapshot is read-only: the banner reads `HISTORICAL SNAPSHOT - DATA AS OF` and the date, and a write from that date is rejected.

## Intelligence

The assistant has tools, and the tools call `assemble`. A proposal to create tasks, change a budget or update an opportunity is stored as pending. Approving it applies the change once. A second approval finds the proposal no longer pending. Declining writes nothing.

The workspace analyst answers in a fixed shape: direct answer, evidence, calculation, what it means, next action, confidence, sources. It refuses a bank balance from the source pack, a causal reading of an activation, and any series the book does not hold. If a question says "the eight negotiating deals" and the book has a different count, the answer gives the count it found. Follow-up questions can exclude a channel and then refer to "the best remaining" campaign. The budget change is still only a proposal.

Anyone can open the published desk and use the conversation without signing in. The selected model is called first. The default is Flash 3.5. The menu also lists Flash 3.8, Flash 3.6, Hydrogen 4, and the workspace calculation. If the live model fails, the API error is shown and the workspace calculation is used. New conversation starts a fresh thread and leaves earlier ones in the list. Thought signatures from the model are sent back unchanged. The published book cannot be edited or reset. Search runs in the page. The spreadsheet is compiled into the server and is not shipped as its own file.

## What stays put

Source rows are inserted once. An edit appends a history version with source class USER, or updates a workspace table (a budget, a task, an invoice) and writes an activity row. `data_version` increments. The in-memory book is dropped and read again. Reset truncates every table and reloads the workbook plus the simulation. The source file is not modified.

The 20 April source checkpoints are checked on Overview and in Settings. They stay green when the simulated ledger or a user edit changes, because the check uses source rows only. The books you are looking at are shown separately.

## Market context, and what was left out

The slides cite only figures that were checked: AISHE 2022-23 (1,107 colleges in Bengaluru Urban), Census 2011 (district population 96,21,551, 90.94 percent urban), Tracxn via the New Indian Express (52 of India's 124 unicorns in Bengaluru in 2025), Tracxn's 2025 funding share (Bengaluru 32 percent, Mumbai 18 percent), Inc42 on D2C (Bengaluru second, not first), Tracxn in November 2026 (1,354 internet-first brands in the city, 224 funded), BCG and Snap in October 2024 on Gen Z consumption, FICCI-EY in March 2026 on organised live events, and WPP Media's March 2026 sporting-nation figure as a proxy rather than a fest rate card. Belkins' 2025 cold-email reply rate and Atradius on Indian B2B overdue invoices are context for outbound and collection, not measurements of this book. Wilson's interval is used because a normal approximation on a small sample should not be (Brown, Cai and DasGupta, 2001).

No district enrolment figure and no campus footfall is quoted, because none was verified. Old fest budgets from other cities are not used as Bengaluru prices. There is no rigorous study that warm outreach beats cold, and the slides do not invent one.

## Tests

`npm test` covers the source checkpoints, dedupe, the 15 March reconstruction, Beardo's stage path, the ledger rules including the failed payment, a user edit that moves weighted pipeline without moving the source check, campaign brand counts, the eight stale negotiations, the eighteen idle qualified brands, weekly totals, a scenario that does not double-count, and the inconclusive experiments. A second file asks the analyst the demo questions, including the bank question, the March snapshot, a count that no longer matches the question, a remembered exclusion, a budget proposal that does not apply itself, and a weighted total that changes after an edit.

`scripts/smoke-write.ts` runs the same checks through the database: a historical date is rejected, a task and a stage change persist, a proposal applies once, and reset restores the source checkpoints.

## Limits

The collection rule is a labelled simulation. It is not a reconstruction of a bank account, because the source has no account. Stage probabilities, industry fit, the coverage floor and the vertical-outbound rates are choices. Campaign association is not an incrementality test. Several channels are observed on fewer than twenty brands. The score will happily rank a brand the team should ignore, which is why the inputs are on the page. The live model is only as available as the provider. When it is not, the workspace answer is the answer.

## Metric glossary

| Name | Definition |
| --- | --- |
| Brands researched | Brands in the book on the snapshot date. |
| Brands contacted | Brands with an outreach, an introduction or an inbound form by that date. |
| Brands responded | Brands with a reply, a meeting, an introduction or an inbound form. A qualification status of "engaged" is not this. |
| Qualified brands | Brands whose latest qualification version says qualified. |
| Opportunities | Opportunity records created by the date. Not a conversion from brands. |
| Proposals reached | Opportunities that have ever been in proposal sent or later. |
| Reached negotiation | Opportunities that have ever been in negotiating or later. |
| Confirmed now | Latest stage is partner confirmed. Withdrawn is not included. |
| Confirmed cash | Sum of confirmed value on those deals where support is cash. |
| Confirmed in-kind | The same, for in-kind. Not cash. |
| Open pipeline | Prospecting, contacted, proposal sent, negotiating. Lost and withdrawn are out. |
| Weighted open cash | Open cash proposed value times the stage probability assumption. |
| Invoiced / collected / outstanding / overdue | Ledger rules above. Simulated unless a row says USER. |
| Attainment | Collected divided by the cash planning target. It is not the book projection. |
| Coverage | Weighted open cash divided by the gap from contracted cash to the planning target. |
| Response rate | Responding brands divided by brands reached. |
| Qualification rate | Qualified brands divided by responding brands, inside one campaign. |
| Win rate | Confirmed cash deals divided by opportunities on that campaign. |
| Cost per qualified brand | Simulated spend divided by qualified brands. Suppressed when the sample is thin. |
| Planning target | The workspace cash goal. Not a source field. |
