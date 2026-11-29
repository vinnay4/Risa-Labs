# FESTRA handoff

This is the full record of what was built for the RISA Labs Growth APM assignment, Challenge B. It is not a slide outline and not an interview crib. `docs/INTERVIEW.md` is the short oral brief. `README.md` is the assignment README. This file is everything else: context, the operating book, the math, the product, the infrastructure, and the limits.

Author: Vinnay Gupta. Product: https://festra.apps.grok.bot. Workspace date in the book: 20 April 2025, Asia/Kolkata.

---

## 1. What this project is

FESTRA is a sponsorship growth command centre for CampusFest 2025, a fictional college festival. One operating book answers where the desk stands, why, what blocks the cash target, what to do next, and whether the action worked.

The assignment asked for:

- A city (we took Bengaluru)
- One of two challenges (we took Challenge B: cash collected from sponsors before the festival)
- Exactly three strategy slides
- A working dashboard that can measure, diagnose, decide, and execute
- An embedded chatbot that uses the dashboard data

What we handed in:

| Deliverable | Location |
| --- | --- |
| Working product | https://festra.apps.grok.bot |
| Three-slide strategy PDF | `docs/FESTRA-slides.pdf`, also served as `/FESTRA-slides.pdf` |
| README | `README.md` |
| Interview brief | `docs/INTERVIEW.md` |
| This handoff | `docs/HANDOFF.md` |

The three slide headlines, exact and unchangeable:

1. `₹30 LAKH BEFORE THE FIRST GATE OPENS.`
2. `STOP BUYING ATTENTION. START BUYING CONVERSION.`
3. `EVERY BET EARNS ITS NEXT RUPEE.`

Slide 1 names Vinnay Gupta. The slides are not a page of the desk. `/slides` exists only as a print source (`robots: noindex`) and is not in the navigation.

---

## 2. Assignment choices and rubric

The brief is `IIT Madras - RISA Labs Growth APM Assignment.pdf`.

Challenge A was attendance. Challenge B was sponsorship cash. We took B because the source pack is a sponsorship operating history, and because collected rupees are a cleaner target than logos on a flex.

The ₹25 lakh base and ₹30 lakh stretch are planning objectives for cash collected before 12 April 2025. They are not in the source workbook. They are not historical results. Settings can change them. Changing them does not rewrite the source targets (40/20 on 15 January, 55/28 on 15 March).

Rubric the work is scored on:

- 20% ambition, targets, funnel math
- 20% five bets, rejects, tradeoffs
- 15% kill rules and experiments
- 20% dashboard that writes through
- 20% grounded chatbot
- 5% explanation of the work

A large projected number or a polished UI without the distinctions in this file loses.

---

## 3. The decision

On 20 April 2025:

- Qualification is ahead of the revised plan: 60 qualified brands against 55.
- Confirmation is behind: 24 partnerships against 28.
- Confirmed cash in the source book is ₹20,00,000 (20 cash deals). In-kind is ₹2,40,000 beside it, and is not cash.
- Simulated collected cash is ₹16,15,000. Outstanding = overdue = ₹3,85,000. The workbook has no bank.
- All confirmed cash is associated with three motions: creator referrals ₹7,25,000, warm introductions ₹6,40,000, partner form ₹6,35,000.
- Brand Discovery Email reached 91 brands and confirmed ₹0. LinkedIn reached 37 and confirmed ₹0. Revival reached 20 and confirmed ₹0.

One sentence: qualification is ahead, confirmation is behind, and the next rupee buys conversion and collection of the book we already have, not more cold reach.

Prioritisation rule: supported rupees on the current snapshot. After 12 April, cash already in the book ranks above new acquisition so it is not counted twice. A channel with no confirmed cash after 30 or more brands is rejected.

---

## 4. Market context (Bengaluru)

Only figures that were checked are used. No district enrolment, no campus footfall, no other cities' fest rate cards as Bengaluru prices.

- AISHE 2022-23: 1,107 colleges in Bengaluru Urban
- Census 2011: district population 96,21,551, 90.94% urban
- Tracxn via New Indian Express: 52 of India's 124 unicorns in Bengaluru in 2025
- Tracxn 2025 funding share: Bengaluru 32%, Mumbai 18%
- Inc42: D2C funding in Bengaluru is second, not first
- Tracxn, November 2026: 1,354 internet-first brands in the city, 224 funded
- BCG and Snap, October 2024: Gen Z consumption (context)
- FICCI-EY, March 2026: organised live events ₹14,500 crore in 2025, toward ₹19,600 crore by 2028
- WPP Media, March 2026: sporting-nation figure as an attention proxy, not a fest rate card
- Belkins 2025: 0.45% cold-email reply rate across 7.5 million emails (outbound context, not this book)
- Gong: 344 cold emails for one meeting (context)
- Atradius 2025: 63% of Indian B2B credit sales overdue (collection context, not this ledger)
- Brown, Cai and DasGupta, 2001: Wilson interval for a small-sample rate

The buyer exists. A logo on a flex does not make them pay. There is no rigorous study that warm outreach beats cold, and the work does not invent one.

---

## 5. The operating book

The source is the Challenge B workbook. `scripts/ingest-workbook.mjs` compiles it into `src/lib/workbook-file.ts`. The spreadsheet is not part of the published app. The published app does not import `xlsx` at runtime.

`src/lib/domain/build.ts` turns that compiled file into a world:

- Dedupes identical history and interaction ids
- Keeps conflicting ids as errors in `import_audit`
- Then adds the simulated layer (invoices, payments, campaign budgets, spend, experiments, tasks)

Import audit on the source sheets:

| Sheet | Raw | Unique |
| --- | --- | --- |
| Brands | 180 | 180 |
| Contacts | 270 | 270 |
| Interactions | 953 | 950 |
| Qualification history | 434 | 433 |
| Opportunities | 58 | 58 |
| Opportunity history | 230 | 228 |
| Campaigns |  | 6 |
| Activations |  | 3 |

Every activation note states that a link does not establish that attendance moved.

Joins use `brand_id`. Brand names are labels.

Four source classes, stamped on every KPI:

- **SOURCE:** imported workbook. Inserted once. Never updated or deleted by the app.
- **SIMULATED:** seeded ledger, budgets, spend. Labelled on the page.
- **USER:** typed in the desk. Appends a history version. Source rows are not overwritten.
- **ASSUMPTION:** stage probabilities, collection rate, recovery, coverage floor, cash targets, industry fit, vertical outbound rates.

Time: a date means the end of that calendar day in Asia/Kolkata. Each brand and each opportunity uses the latest version whose effective time is at or before that instant. Later rows do not leak backward.

Checked reconstructions:

- 15 March 2025: 55 qualified, 17 partnerships, ₹15,05,000 combined confirmed value, collected ₹8,25,000. The partnership confirmed on 2 April (O004) is not in that day. Target in force is the revised plan (55/28).
- 14 March 2025: target in force is still 40 qualified and 20 partnerships.
- Beardo (A001 / O001): unreviewed and prospecting on 3 March, qualified on 4 March, proposal sent on 5 March, partner confirmed ₹2,00,000 on 8 March.

The 20 April source checkpoints are checked on Overview and in Settings. They stay green when the simulated ledger or a user edit changes, because the check uses source rows only. `sourceOnly: true` on `assemble()` is that view.

A historical snapshot is read-only. The banner reads `HISTORICAL SNAPSHOT - DATA AS OF` and the date. A write from that date is rejected.

---

## 6. Populations that are not the same thing

Contacts, outreach attempts, responding brands, qualified brands and partnerships are different sets.

- An interaction count is not a brand count.
- A positive reply is not a qualification. (Email: positive brands ≠ qualified brands.)
- A campaign on an opportunity is an observation, not a cause.
- A planned date is not completed work.
- A confirmed value is not a bank receipt.
- An activation link does not show that attendance moved.
- The step from brands to opportunities is a ratio, not a conversion rate. Beardo holds two opportunities. The forward model does not invent a second opportunity per new qualified brand, and it says so.

Lost and withdrawn deals stay visible and stay out of the open pipeline. Confirmed value is zero unless the latest stage is partner confirmed. In-kind is not cash and is not invoiced.

Funnel steps printed on Overview, with the population named on each:

- Brands researched
- Brands contacted
- Brands responded
- Qualified brands
- Opportunities
- Proposals reached
- Reached negotiation
- Confirmed now (latest stage partner confirmed; withdrawn excluded)

---

## 7. Targets

Two source versions:

| Effective | Label | Qualified | Partnerships |
| --- | --- | --- | --- |
| 15 January 2025 | Launch plan | 40 | 20 |
| 15 March 2025 | Sponsor revised plan | 55 | 28 |

Workspace cash goals in `goals`, class ASSUMPTION:

- Base: ₹25,00,000
- Stretch: ₹30,00,000
- Deadline: 12 April 2025 (`CASH_DEADLINE`)

After 12 April, incremental acquisition is a forward model. It is not cash that can still arrive before the gate.

---

## 8. 20 April source position

Source-only view (`assemble(..., { sourceOnly: true })`):

| Metric | Value |
| --- | --- |
| Qualified | 60 |
| Engaged | 28 |
| Dormant | 63 |
| Unqualified | 21 |
| Unreviewed | 8 |
| Partnerships | 24 |
| Confirmed cash | ₹20,00,000 (20 deals) |
| Confirmed in-kind | ₹2,40,000 (4 deals) |
| Negotiating | 8 deals, proposed ₹7,20,000 |
| Proposal sent | 6, proposed ₹3,30,000 |
| Contacted | 6, proposed ₹2,40,000 |
| Prospecting | 6, proposed ₹1,50,000 |
| Lost | 7, proposed ₹7,80,000 |
| Withdrawn | 1, proposed ₹80,000 |
| Open cash proposed | ₹14,40,000 |
| Collected / invoiced | ₹0 (source has no ledger) |
| Target in force | 55 / 28 |

With the simulated ledger attached:

| Metric | Value |
| --- | --- |
| Invoiced | ₹20,00,000 |
| Collected | ₹16,15,000 |
| Outstanding | ₹3,85,000 |
| Overdue | ₹3,85,000 |
| Weighted open cash | ₹6,10,500 |
| Attainment | collected / ₹25,00,000 = 64.6% |
| Coverage | weighted open / (₹25L − contracted cash) = 1.221× against a 2× floor |
| Idle qualified brands | 18 (qualified, zero opportunities) |
| Average confirmed cash deal | ₹1,00,000 |

11 April (day before the gate): collected still ₹16,15,000, outstanding still ₹3,85,000, overdue ₹94,000 because the rest is not yet due. Book projection already ₹23,72,900. The shortfall was present before the gate.

---

## 9. Money

Six stocks, kept apart on Cash Control:

| Stock | Meaning | Class |
| --- | --- | --- |
| Contracted cash | Confirmed value of partner-confirmed cash deals | SOURCE |
| Contracted in-kind | Confirmed value of partner-confirmed in-kind deals | SOURCE |
| Invoiced | Issued invoices, excluding drafts and cancellations | SIMULATED or USER |
| Collected | Completed payments on or before the snapshot | SIMULATED or USER |
| Outstanding | Invoiced minus valid payments | SIMULATED |
| Overdue | Outstanding whose due date is before the snapshot | SIMULATED |

Simulated ledger rule, because the workbook has no bank:

- One invoice per confirmed cash deal
- Issued the day after confirmation
- Due 15 days later
- Confirmed before 20 March: paid in full 10 days after issue
- Confirmed 20–28 March: 60% paid 12 days after issue
- Confirmed on or after 29 March: invoiced, nothing received
- Beardo also has a failed attempt for the full amount. It does not count
- In-kind has no invoice
- Drafts, cancellations and failed payments are ignored
- A future receipt is not collected on an earlier snapshot

A user can add an invoice or a receipt. The row is USER. A receipt cannot exceed outstanding, cannot land on a draft or cancelled invoice, and cannot be dated before the invoice.

The analyst, asked how much of the original dataset reached the bank, must say none. The workbook has no receipts. ₹16,15,000 is simulated.

---

## 10. Campaigns

Counts on the campaign page are unique brands, except the column that says interactions. Qualified brands are attributed by the latest qualification's campaign. Confirmed cash is the latest confirmed value of partner-confirmed cash deals on that campaign. Budgets and spend are simulated management figures, dated so a past snapshot does not see spend from the future. Cost per qualified brand is blank when the sample is too thin, and the page says why.

Source campaign outcomes on 20 April:

| Id | Name | Brands reached | Qualified | Confirmed cash |
| --- | --- | --- | --- | --- |
| SC05 | Creator Network Referrals | 19 | 15 | ₹7,25,000 |
| SC02 | Warm Partner Introductions | 8 | 8 | ₹6,40,000 (in-kind ₹1,45,000 beside it) |
| SC04 | Partner Interest Form | 17 | 13 | ₹6,35,000 |
| SC01 | Brand Discovery Email | 91 | 7 | ₹0 |
| SC03 | Brand Leader LinkedIn | 37 | 10 | ₹0 |
| SC06 | Past Conversation Revival | 20 | 7 | ₹0 |

Simulated management budgets:

| Id | Budget | Owner |
| --- | --- | --- |
| SC01 | ₹60,000 | T02 |
| SC02 | ₹40,000 | T01 |
| SC03 | ₹45,000 | T01 |
| SC04 | ₹20,000 | T02 |
| SC05 | ₹50,000 | T05 |
| SC06 | ₹20,000 | T02 |

Sum of those budgets: ₹2,35,000. That is the one thesis budget used by scenarios and bets. It is not six independent plans stacked on top of the book.

A campaign created in Campaign Studio is USER and starts with no source history.

Team:

| Id | Name | Role |
| --- | --- | --- |
| T01 | Riya Kapoor | Partnerships lead |
| T02 | Kabir Shah | Outbound and inbound |
| T03 | Meera Iyer | Partnerships |
| T05 | Nisha Rao | Creator partnerships |

---

## 11. Forecast and cash path

Weighted open cash = proposed value × stage probability, open cash deals only. Defaults (ASSUMPTION):

- Prospecting 0.15
- Contacted 0.25
- Proposal sent 0.40
- Negotiating 0.55
- Partner confirmed 1
- Lost 0
- Withdrawn 0

On 20 April that is ₹6,10,500 on ₹14,40,000 of open cash proposals.

Collection rate default 0.80. Outstanding recovery default 0.70. The observed collection ratio on the simulated invoices is shown in Settings and does not silently replace the assumption.

Stall days: prospecting 45, contacted 30, proposal sent 21, negotiating 14.

Coverage = weighted open cash / (planning target − contracted cash). Floor of 2× is an assumption. The book is under it (1.2×).

Cash path (`src/lib/domain/path.ts`), no new logos:

```
projected = collected
          + outstanding × recovery
          + uninvoiced contracted cash × collection
          + weighted open cash × collection
```

20 April:

- Collected ₹16,15,000
- Outstanding ₹3,85,000 × 0.70 = ₹2,69,500
- Uninvoiced contracted × 0.80 = ₹0
- Weighted open ₹6,10,500 × 0.80 = ₹4,88,400
- **Book projection ₹23,72,900**
- ₹1,27,100 short of ₹25L
- ₹6,27,100 short of ₹30L

Negotiating expected collection (already inside the projection): ₹3,16,800. Overdue expected (already inside): ₹2,69,500. Adding either on top of ₹23,72,900 double-counts.

Attainment is collected / target. It is not the projection.

---

## 12. Five bets

Computed in `src/lib/domain/bets.ts` from the same snapshot as the cash path. After the gate, `inBook` bets rank first so they are not added on top of the projection.

Stance rules:

- **Reject:** confirmed cash ₹0 after ≥30 brands. Modelled collection if that channel keeps its own budget is ₹0 because the observed win rate is 0.
- **Double down (in book):** force a decision on negotiating cash deals; collect overdue invoices.
- **Double down (new spend):** Partner Interest Form, Creator Network Referrals, Warm Partner Introductions, as shares of one thesis budget.
- **Hold:** revival; vertical outbound test (assumed rates, not a scale-up).

Ranking on 20 April by supported rupees:

| Rank | Bet | Expected | Budget | In book |
| --- | --- | --- | --- | --- |
| 1 | Force a decision on the negotiating book | ₹3,16,800 | ₹0 | Yes |
| 2 | Collect the overdue invoices | ₹2,69,500 | ₹0 | Yes |
| 3 | Partner Interest Form | ₹4,37,641 | share of ₹2,35,000 | No |
| 4 | Creator Network Referrals | ₹2,87,195 | share of ₹2,35,000 | No |
| 5 | Warm Partner Introductions | ₹2,19,131 | share of ₹2,35,000 | No |

Warm introductions look strongest historically and rank fifth for new rupees because remaining capacity is small. The form ranks third on the shared budget because observed rates produce more incremental collection.

Thesis mix of the ₹2,35,000 budget (`THESIS_ALLOCATION`):

- Warm introductions 35%
- Creator referrals 30%
- Partner form 15%
- Revival 10%
- Vertical outbound 10%
- Email 0
- LinkedIn 0

Four-week incremental modelled collection of that mix: ₹9,48,300. After 12 April this is not pre-gate cash. Vertical outbound on assumed rates models about ₹4,333.

Kill rules:

- Negotiating deal with no decision date in 7 days: mark lost so it leaves the weighted number
- Invoice 30 days past due and the brand is quiet: stop applying the 0.70 recovery assumption
- Channel with no confirmed cash: budget stays at zero until a partner-confirmed cash deal is attributed
- Vertical test: stop at 30 sends if qualification is at or below the failure threshold

Largest negotiating cash deal in the default book: Cedar Pantry, owned by Riya Kapoor.

---

## 13. Scenarios

`src/lib/domain/scenario.ts`. A scenario does not put an existing opportunity through the funnel again. Existing projected cash is the book. Incremental brands = budget / observed cost per brand, capped by weekly capacity × weeks, then converted at observed response, qualification and cash-win rates.

With zero weeks left, incremental cash is zero even if the budget doubles. That is tested.

After 12 April a four-week plan is labelled as a forward model.

Presets on the Scenarios page: base, conservative, thesis, stretch. Weeks 0–8. Sensitivity moves one lever by 20% at a time. Channels observed on fewer than 20 brands carry a warning. Vertical rates are assumptions. Filters other than the date are ignored so a campaign filter cannot shrink the plan.

---

## 14. Experiments

Five hypotheses seeded in `build.ts`. Interval is Wilson's, not a normal approximation. Below minimum sample: inconclusive. No observations: not started. Recommended decision and human decision are stored separately. Loaded baselines are observational, not controlled tests, and the page says so.

| Id | Name | Campaign | Min sample | Success / fail | Loaded state |
| --- | --- | --- | --- | --- | --- |
| EXP-01 | Warm introduction engine | SC02 | 20 | 0.40 / 0.15 qualification | Observing, n=8, inconclusive |
| EXP-02 | Creator network referrals | SC05 | 20 | 0.40 / 0.15 qualification | Observing, n=19, inconclusive |
| EXP-03 | Verticalised outbound | planned | 30 | 0.20 / 0.05 proposal rate | Not started. No vertical sends exist |
| EXP-04 | Partner interest form | SC04 | 20 | 0.55 / 0.30 qualification | Observing, n=17, inconclusive |
| EXP-05 | Dormant opportunity revival | SC06 | 20 | 0.35 / 0.10 proposal rate | Observing the old blanket revival, which is a different audience from the hypothesis |

Primary metrics, interventions, limitations and owners are on the experiment pages.

---

## 15. Brand score

`src/lib/domain/score.ts`. A weighted model with every input shown on the brand page. Not a probability. Default weights, normalised to 100: industry 20, audience 15, seniority 10, engagement 20, capacity 15, maturity 20.

Industry fit is an assumption (Personal care 90, Food and beverage 85, Consumer products 80, Media 70, Mobility 45, Education 35, else 40). Unqualified brands are capped at 20. Dormant brands are multiplied by 0.55.

---

## 16. Growth Radar

`src/lib/domain/radar.ts`. Items are computed from the snapshot, not typed in.

- Stale negotiations: listed one by one (8 on 20 April)
- Stale proposals, early stages, missing next steps, missing owners, overdue tasks: grouped
- Qualified brands with no opportunity: grouped, impact labelled modelled (18 on 20 April)
- Channel-decline: both halves of the window need at least 10 brands and a late rate at least 15 points worse

Resolve, dismiss and snooze hide the row. They do not change the deal.

---

## 17. Product surface

Stack: Next.js 15.5 App Router, React 19, TypeScript, Tailwind v4, Recharts, Lucide, Geist, Zod, Vitest. All desk pages are `dynamic = "force-dynamic"`. `Cache-Control: private, no-store`.

Pages:

| Route | What it is |
| --- | --- |
| `/` | Overview. Diagnosis, KPIs, cash-path bars and donut, weekly trend, funnel, campaign cash, radar preview, checkpoints |
| `/radar` | Growth Radar |
| `/pipeline` | Table and kanban. Lost and withdrawn visible. Confirmed value only at partner confirmed |
| `/pipeline/[id]` | Deal: stage history, ledger, tasks, notes |
| `/campaigns` | Unique brands, observational attribution, cash versus in-kind |
| `/campaigns/[id]` | Campaign studio: budget, brands, deals |
| `/brands` | Score, qualification mix, industry mix |
| `/brands/[id]` | Brand record, contacts, interactions, opportunities, score breakdown |
| `/cash` | Six stocks, invoice table, USER add/delete |
| `/experiments` | Wilson interval, scale / iterate / stop / inconclusive |
| `/experiments/[id]` | One hypothesis, observations, human decision |
| `/tasks` | Kanban, table, calendar. Same rows. Drag asks before it writes |
| `/scenarios` | Base / conservative / thesis / stretch |
| `/strategy` | Five ranked bets, rejected and held. Nav label is Bets |
| `/time` | Reconstruct any date, compare two dates |
| `/intelligence` | Full-page analyst |
| `/settings` | Assumptions, cash goals, model, checkpoints, demo reset |
| `/guide` | Eight-step reviewer sequence |
| `/slides` | Unlisted print source for the PDF |

Global shell: navy sidebar, search (Ctrl K), as-of date, campaign / industry / owner / stage filters, Ask FESTRA drawer. Charts sit on the same series as the tables. Copy is formal presentation language, not justificatory.

Published host (`CURSOR_APP_ID` or `VERCEL` set): the book cannot be edited. Chat still runs. The notice on the desk says so.

---

## 18. Analyst

Two engines, one book.

**Live models.** Gemini on the server. Key: `GEMINI_API_KEY`, never in the browser. Default `gemini-3.5-flash-lite` (Flash 3.5). Also wired: `gemini-3.8-flash` (Flash 3.8), `gemini-3.6-flash` (Flash 3.6), `gemini-4-hydrogen` (Hydrogen 4). A new page load always starts at Flash 3.5. A previous visitor's choice is not inherited. Settings and `viewer_prefs` are forced to Flash 3.5 on migration 005.

A question calls only the selected model. There is no cascade through the others. If the call fails, the UI pins the API response (429 named as rate-limited, 503 as unavailable, timeouts named, HTTP body surfaced) and then answers from the workspace calculation.

Gemini timeout: 25 seconds. Up to 5 tool rounds. Thought signatures are sent back unchanged. System prompt requires a tool call before any number, count, rupee, rate, date or deal name.

**Workspace calculation.** `src/lib/ai/analyst.ts`. Fixed shape: Direct answer, Evidence, Calculation, What it means, Next action, Confidence, Sources (SOURCE / SIMULATED / USER / ASSUMPTION).

It refuses:

- A bank balance from the source pack
- A causal attendance claim from an activation
- Any series the book does not hold

If the question says "the eight negotiating deals" and the book has another count, it says the count it found. Follow-ups can exclude a channel and then ask for "the best remaining". Memory is per conversation. A budget change remains a pending card.

Tools (`src/lib/ai/tools.ts`), all calling `assemble`:

- `get_dashboard_metrics`
- `get_campaign_performance`
- `get_pipeline_summary`
- `get_opportunity_details`
- `get_brand_history`
- `get_cash_collection_summary`
- `get_receivables`
- `get_overdue_invoices`
- `get_stalled_opportunities`
- `get_task_summary`
- `get_historical_snapshot`
- `compare_snapshots`
- `run_growth_scenario`
- `get_experiment_results`
- `get_recommended_actions`
- `propose_task_creation`
- `propose_opportunity_update`
- `propose_budget_change`

Proposal tools do not write. Approve applies once. A second approval finds the proposal no longer pending. Decline writes nothing.

Chat API:

- `POST /api/chat` SSE: `status`, `note`, `text`, `done`, `error`
- `GET /api/conversations` lists chats for the current actor
- `GET /api/conversations/[id]` reads one thread if `owner_sub` matches

Question length cap: 2,000 characters.

Reviewer sequence (`/guide`):

1. Overview
2. Growth Radar
3. Ask why the cash target is at risk
4. Ask which negotiating deals block it
5. Ask what a ₹20,000 shift from the lowest campaign to warm introductions does (open book not counted twice)
6. Ask for follow-up tasks on the largest negotiating deal (card appears)
7. Approve the card on Tasks (local desk only)
8. Ask how much of the original dataset reached the bank (workbook has no receipts)

Change a proposed value or a stage and ask again. The number moves.

---

## 19. Architecture

```
Browser (pages + Copilot)
  → Server actions and /api/chat
    → actorFrom / requireWriter / allowChat / takeSlot
      → getWorld()  (memoised until data_version changes)
        → assemble(world, filters)
          → pages, radar, bets, scenarios, analyst tools
```

`assemble()` in `src/lib/domain/view.ts` is the only implementation of a dashboard number, a scenario, a radar item, or an analyst figure.

Local database: PGlite at `.data/pglite`, gitignored. First request creates it and seeds the workbook.

Hosted database: Postgres. `cursor-app.json` is `{ "database": "postgres" }`. The platform sets `DATABASE_URL`. `npm run build` runs `scripts/migrate.mjs` when that variable exists, and does nothing when it does not.

`src/lib/db.ts`: parameterized queries. Multi-statement exec uses `client.query(sqlText)` with no params. Advisory lock 7272742 around schema setup. TLS certificate checking stays on. Connection pool max 5.

Schema: `migrations/001_schema.sql` through `005_flash35_default.sql`. If the folder is missing from the image, `src/lib/embedded-migrations.ts` holds the same SQL. A test asserts they match.

Writes (`src/lib/write.ts`): append USER history or update a workspace table (budget, task, invoice) and write an activity row. `data_version` increments. The in-memory book is dropped and read again. Reset truncates workspace tables and reloads the workbook plus the simulation. The source file is not modified.

`guardDate`: rejects writes when `asOf` is before the workspace date.

Published host: `requireWriter()` returns "This published book cannot be edited." Preview stage: "This preview can read the book. Changes are saved only on the published desk."

Rate limits (`rate_limits` table): chat per owner 30/min, chat all 60/min, gemini all 40/min, write per actor 40/min, write all 80/min. If the desk chat cap is hit, the workspace answer still returns with a note.

Identity (`src/lib/actor.ts`): Cursor identity when present. Unsigned visitors currently map to a shared actor `sub = "desk"`. Chat history is therefore shared among unsigned visitors on the public demo. Gemini spend is on the server key. This is a known limit of the public deployment.

`/api/health` returns ok, database kind, workspace date, model, whether Gemini is configured, and source checkpoint status. Cache-Control private, no-store.

---

## 20. What a local write can change

Via server actions in `src/lib/actions.ts`, all blocked on the published host:

- Opportunity stage, proposed value, owner, next action, expected close
- Brand qualification
- Campaign create and budget
- Invoice and payment
- Tasks, comments, notes
- Radar dismiss / snooze
- Experiment observation and human decision
- Forecast assumptions and cash goals
- Chat model (desk setting)
- Demo reset
- Approve or decline a chatbot proposal

---

## 21. Tests

`npm test` (Vitest):

- Source checkpoints
- Dedupe of identical retries
- 15 March reconstruction, no 2 April leak
- Beardo stage path
- Ledger rules including the failed Beardo payment
- 11 April overdue is ₹94,000, collected already ₹16,15,000
- User edit that moves weighted pipeline without moving the source check
- Campaign brand counts and cash attribution
- Eight stale negotiations, eighteen idle qualified brands
- Weekly totals match collected and contracted cash
- Scenario does not double-count the open book; zero weeks means zero incremental
- Wilson interval; creator experiment inconclusive; vertical not started
- Brand score working and unqualified cap
- Analyst: bank question, Beardo source cash, activation causality, missing series, 15 March, eight negotiating deals and Cedar Pantry / Riya Kapoor, mismatched count correction, remembered exclusion, budget proposal that does not apply itself, ₹20,000 shift without double-count
- Embedded migrations match files on disk

`scripts/smoke-write.ts`: historical write rejected, task and stage persist, proposal applies once, reset restores checkpoints.

---

## 22. How to run it

```bash
npm install
npm test
npm run dev
```

Open `http://localhost:3000`. First request creates `.data/pglite` and loads the book.

Live Gemini needs `GEMINI_API_KEY` on the server. Without it, a live-model turn fails with that message and the workspace calculation answers.

---

## 23. File map

| Path | Role |
| --- | --- |
| `src/lib/domain/view.ts` | `assemble`, funnel, weekly series, totals |
| `src/lib/domain/path.ts` | Cash path |
| `src/lib/domain/bets.ts` | Five bets |
| `src/lib/domain/scenario.ts` | Forward model |
| `src/lib/domain/radar.ts` | Exceptions |
| `src/lib/domain/experiments.ts` | Wilson interval |
| `src/lib/domain/score.ts` | Brand score |
| `src/lib/domain/diff.ts` | Time machine |
| `src/lib/domain/trust.ts` | Source checkpoints |
| `src/lib/domain/build.ts` | Workbook → world + simulated layer |
| `src/lib/domain/defaults.ts` | Assumptions, cash goals, stage order |
| `src/lib/ai/analyst.ts` | Deterministic analyst |
| `src/lib/ai/gemini.ts` | Live models |
| `src/lib/ai/tools.ts` | Tool specs and execution |
| `src/lib/ai/run.ts` | Stream: selected model, then fallback |
| `src/lib/ai/models.ts` | Menu and default Flash 3.5 |
| `src/lib/write.ts` | Mutations |
| `src/lib/actions.ts` | Server actions |
| `src/lib/actor.ts` | Identity |
| `src/lib/db.ts` | PGlite / Postgres |
| `src/lib/books.ts` | Load world from SQL |
| `src/lib/host.ts` | Published-host detection |
| `src/lib/limits.ts` | Rate limits |
| `src/components/copilot.tsx` | Chat UI, API-error banner |
| `src/components/charts.tsx` | Recharts wrappers |
| `src/components/shell.tsx` | Nav, search, filters |
| `scripts/ingest-workbook.mjs` | Workbook compile |
| `migrations/` | Schema |
| `public/FESTRA-slides.pdf` | Strategy PDF on the desk |

`festra-share/` is a copy of the app from an earlier share step. The live source of truth is the root `src/`.

---

## 24. What was built, in order

1. Ingested the Challenge B workbook into a typed world. Deduped identical history and interaction ids. Kept conflicting ids as errors.
2. Added a simulated invoice and payment layer, labelled, because the pack has no bank.
3. Implemented `assemble()` as the single metric engine, with Kolkata end-of-day as-of semantics and no future leakage.
4. Built the command-centre pages: measure, diagnose, decide, execute.
5. Ranked five bets from the same snapshot as the cash path. Rejected email and LinkedIn on a stated rule.
6. Built scenarios that never replay existing open deals as new volume.
7. Seeded five experiments with Wilson intervals and separate human decisions.
8. Embedded Gemini with tools that call `assemble`, plus a deterministic analyst with the same rules.
9. Required approval before any chatbot write.
10. Made the published book read-only.
11. Rebuilt chat: selected model first, show the API error, then the workspace answer. Default Flash 3.5 on every new session. Forced saved prefs to Flash 3.5.
12. Added charts across pages. Rewrote copy into formal presentation language.
13. Removed the in-app strategy-slides section from the nav. Shipped a separate three-page PDF with the exact headlines and the name Vinnay Gupta on slide 1.
14. Wrote README, interview brief, and this handoff.

---

## 25. Limits

- The collection rule is a labelled simulation. It is not a reconstruction of a bank account.
- Stage probabilities, industry fit, the coverage floor and the vertical-outbound rates are choices.
- Campaign association is not an incrementality test.
- Several channels are observed on fewer than twenty brands.
- The score will rank a brand the team should ignore, which is why the inputs are on the page.
- Live Gemini is only as available as Google. When it is not, the workspace answer is the answer.
- Public demo: unsigned visitors share one actor. Chats are not private between strangers. Gemini questions leave this server for Google when a live model is selected.
- Coverage is under the 2× floor. The floor is an assumption.

---

## 26. Metric glossary

| Name | Definition |
| --- | --- |
| Brands researched | Brands in the book on the snapshot date |
| Brands contacted | Brands with an outreach, an introduction or an inbound form by that date |
| Brands responded | Brands with a reply, a meeting, an introduction or an inbound form. Qualification "engaged" is not this |
| Qualified brands | Brands whose latest qualification version says qualified |
| Opportunities | Opportunity records created by the date. Not a conversion from brands |
| Proposals reached | Opportunities that have ever been in proposal sent or later |
| Reached negotiation | Opportunities that have ever been in negotiating or later |
| Confirmed now | Latest stage is partner confirmed. Withdrawn is not included |
| Confirmed cash | Sum of confirmed value on those deals where support is cash |
| Confirmed in-kind | The same, for in-kind. Not cash |
| Open pipeline | Prospecting, contacted, proposal sent, negotiating. Lost and withdrawn are out |
| Weighted open cash | Open cash proposed value times the stage probability assumption |
| Invoiced / collected / outstanding / overdue | Ledger rules above. Simulated unless a row says USER |
| Attainment | Collected divided by the cash planning target. Not the book projection |
| Coverage | Weighted open cash divided by the gap from contracted cash to the planning target |
| Response rate | Responding brands divided by brands reached |
| Qualification rate | Qualified brands divided by responding brands, inside one campaign |
| Win rate | Confirmed cash deals divided by opportunities on that campaign |
| Cost per qualified brand | Simulated spend divided by qualified brands. Suppressed when the sample is thin |
| Planning target | The workspace cash goal. Not a source field |
