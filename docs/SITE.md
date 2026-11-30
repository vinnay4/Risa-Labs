# FESTRA website inventory

This file is for another agent that needs to reconstruct, edit, or talk about the live product without opening it. It is a page-by-page inventory of the website: every route, every visible label, every default number on 20 April 2025, how the number is computed, and what each control does.

Companion files:

- `README.md` is the assignment README.
- `docs/INTERVIEW.md` is the short oral brief.
- `docs/HANDOFF.md` is the product and architecture record.

Live URL: https://festra.apps.grok.bot

All rupee figures below are the default book on workspace date **2025-04-20**, timezone **Asia/Kolkata**, end of that calendar day, with no user edits. Changing `asOf`, a filter, a stage, a budget, or an assumption changes the numbers. The engine is `assemble()` in `src/lib/domain/view.ts`. Formatting uses `Intl` `en-IN`: rupees look like `₹16,15,000`; compact rupees look like `₹7.25 L`; percents default to 0 decimals so attainment `0.646` renders as `65%`.

Do not invent bank receipts. Do not treat ₹25,00,000 or ₹30,00,000 as collected cash. Do not treat campaign association as causation. Do not use an em dash in new copy.

---

## 0. What the product is

FESTRA is a sponsorship growth command centre for CampusFest 2025 (fictional college festival). Challenge B, Bengaluru, Vinnay Gupta, RISA Labs Growth APM assignment.

The desk measures the book, diagnoses exceptions, ranks five bets, writes tasks and stages (locally), and answers questions through an analyst that reads the same engine as the pages.

On 20 April 2025 the diagnosis is: qualification is ahead (60 / 55), confirmation is behind (24 / 28), collected cash on the simulated ledger is ₹16,15,000 against a ₹25,00,000 planning target, and the book projection with no new logos is ₹23,72,900.

---

## 1. Global chrome (every desk page)

Files: `src/app/layout.tsx`, `src/app/(desk)/layout.tsx`, `src/components/shell.tsx`, `src/app/globals.css`.

### Document

- `html lang="en"`
- Title: `FESTRA: Sponsorship Growth Command Centre`
- Description: `Where the sponsorship book stands, why, what blocks the target, what to do next, and whether the action worked.`
- Fonts: Geist Sans and Geist Mono. Body uses Geist Sans, antialiased. Numeric values use class `num` (mono, tabular nums).
- Palette: navy `#101827`, ink `#172033`, muted `#667184`, line `#e4e0d4`, paper `#f3f1ea`, card `#fbfaf6`, good `#0e9a6c`, amber `#b7791f`, bad `#c44e4a`, brass `#c4a574`, elevated `#202d42`.
- Body background paper, text ink. Selection `#d9efe6`.
- All desk pages `dynamic = "force-dynamic"`. Response header `Cache-Control: private, no-store`.

If the database fails to open, the layout does not render the shell. It shows kicker `FESTRA`, heading `The books did not open`, and a truncated error with any Postgres URL replaced by `[database]`.

While the world is loading: `Loading the books...`

### Published / preview banners (above page content)

If `CURSOR_APP_ID` or `VERCEL` is set (`publishedHost()`):

> Questions go to the model you pick, and chats stay on this desk. The book itself cannot be edited.

If the Cursor identity stage is `preview` and the host is not published:

> This preview can read the book. Changes are saved only on the published desk.

Local `next dev` with no those env vars: no banner.

If the as-of date is before the workspace date (`2025-04-20`):

> HISTORICAL SNAPSHOT - DATA AS OF {asOf}

Writes from that date are rejected.

### Left sidebar (232px, navy)

Wordmark: square mark (navy fill, brass stroke, F-like path, green slash) plus letters `FESTRA` in white, tracking 0.16em, with a 56px brass underline.

Under the mark: event name `CampusFest 2025` (from `event.event_name`).

Nav items, in order. Query string (as-of and filters) is preserved when switching pages.

| Label | href | Icon |
| --- | --- | --- |
| Overview | `/` | LayoutDashboard |
| Growth Radar | `/radar` | Radar |
| Pipeline | `/pipeline` | Kanban |
| Campaigns | `/campaigns` | Megaphone |
| Brands | `/brands` | Building2 |
| Cash Control | `/cash` | Wallet |
| Experiments | `/experiments` | FlaskConical |
| Tasks | `/tasks` | ListTodo |
| Scenarios | `/scenarios` | SlidersHorizontal |
| Bets | `/strategy` | ListChecks |
| Time Machine | `/time` | History |
| FESTRA Intelligence | `/intelligence` | Sparkles |

Footer of sidebar:

- `Settings` → `/settings`
- `Source checkpoints hold.` or `Source checkpoints have drifted.`
- `CampusFest 2025 operating book.`
- `Strategy PDF` → `/FESTRA-slides.pdf` (brass)
- `Reviewer walkthrough` → `/guide`

On viewports below `lg`, the sidebar is hidden. A `Menu` button in the header opens it. Overlay button `Close menu` dismisses it.

### Top header

- Search field (opens command palette): `Search the book` plus `Ctrl K`. Keyboard Ctrl/Cmd+K also opens it.
- Navy button: `Ask FESTRA` (opens the copilot drawer on the right, 460px). On `/intelligence` the drawer is not used; that page embeds the same component full width.

Filter row, all query params, all default to All / workspace date:

| Label | Param | Options |
| --- | --- | --- |
| As of | `asOf` | date input, min `2025-01-15`, max `2025-04-20`, default workspace date |
| Campaign | `campaign` | All, then SC01–SC06 by name |
| Industry | `industry` | All, then Consumer products, Education, Food and beverage, Media, Mobility, Personal care |
| Owner | `owner` | All, then Riya Kapoor (T01), Kabir Shah (T02), Meera Iyer (T03), Nisha Rao (T05) |
| Stage | `stage` | All, prospecting, contacted, proposal sent, negotiating, partner confirmed, lost, withdrawn |
| Support | `support` | All, Cash, In-kind |

Setting a filter to empty or setting as-of back to the workspace date deletes that query key. Scenarios ignore all filters except the date.

### Command palette (Ctrl K)

Overlay. Input placeholder: `Search brands, deals, campaigns, pages`.

Needs at least 2 characters to search entities. Matches name, id, detail.

Sections: page names from NAV, then Brands, Opportunities, Campaigns, Tasks (max 6 each). Last row: `Ask FESTRA` or `Ask FESTRA: {query}`, which opens the copilot with that question.

Search is client-side over a catalog built on the server from `assemble()` (`src/lib/search-index.ts`). It does not query SQL per keystroke.

### Copilot drawer (shared with Intelligence)

File: `src/components/copilot.tsx`. Same component as the Intelligence page (`page` prop).

Default model on every mount: Flash 3.5 (`gemini-3.5-flash-lite`). Menu:

- Flash 3.8 (`gemini-3.8-flash`)
- Flash 3.6 (`gemini-3.6-flash`)
- Flash 3.5 (`gemini-3.5-flash-lite`)
- Hydrogen 4 (`gemini-4-hydrogen`)
- Workspace calculation (`deterministic`)

Header: `History` (mobile), model dropdown, `As of {date}`, close X in the drawer.

Empty state heading: `Questions on this snapshot`

Empty state body: `Figures are taken from the same engine as the pages. Recommended writes wait for approval.`

Seven prompt chips:

1. `Why are we at risk of missing our sponsorship cash target, and what should we do about it?`
2. `Which negotiating opportunities are blocking the cash target, and who owns the largest?`
3. `What happens if we shift ₹20,000 from the lowest-performing campaign to warm introductions?`
4. `Create follow-up tasks for the largest negotiating deal.`
5. `How much money has actually reached our bank account from the original dataset?`
6. `What did the pipeline look like on 15 March 2025?`
7. `Which campaign generated the most confirmed cash?`

Composer placeholder: `Ask FESTRA`. Button `Send`. Enter sends, Shift+Enter newline. Footer: `The selected model is called first. If it does not complete, the API response is shown and the workspace calculation follows.`

History sidebar: `New conversation`, heading `History`, empty `No stored conversations.` Conversations are scoped to `owner_sub`. Unsigned visitors currently share `sub = "desk"`.

When a live model fails, a pinned amber banner:

- kicker `API response`
- the note from the stream (`{model label} did not complete the request. {reason}`)

Then the workspace calculation is written as the assistant message. Engine label under assistant: `Flash 3.5` / etc if Gemini succeeded, else `Workspace calculation`.

Proposal cards: title, rationale, preview rows, buttons `Approve` and `Decline`. After approve: `Applied to the operating book.` After decline: `Declined. No change was written.` On the published host approve fails with `This published book cannot be edited.`

Retry button after a failed live call: `Retry with {model}`.

Status lines: `Asking Flash 3.5.` then on failure `The live model did not answer. Computing from the operating book.` or `Computing from the operating book.`

Question cap 2,000 characters. Chat rate 30/min per owner, 60/min all, Gemini 40/min. If the desk cap is hit, the live model is skipped and a note says the rate limit was reached before the live model was called.

`POST /api/chat` SSE events: `status`, `note`, `text`, `done`, `error`.

`GET /api/conversations` returns `{ model, conversations }`.

`GET /api/conversations/[id]` 404 text: `That chat is not in the books.`

### Shared UI atoms (`src/components/ui.tsx`)

- `PageIntro`: kicker (11px uppercase muted), title (28px), lede, optional aside.
- `Kpi`: label, source-class chip (`SOURCE` / `SIMULATED` / `USER` / `ASSUMPTION`), value, note, optional delta.
- `Chip` tones: neutral, good, bad, amber, source, simulated, user, assumption. Text is uppercase tracking.
- `Panel` / `PanelHead`.
- Charts (`src/components/charts.tsx`, Recharts, client): `Trend` (line), `MoneyBars` (INR bars), `CountBars` (horizontal counts), `StackBars`, `GroupBars`, `Mix` (donut). Tooltips use the same `inr` / `num` formatters.

### Team (used in owner filters and forms)

| Id | Name | Role |
| --- | --- | --- |
| T01 | Riya Kapoor | Partnerships lead |
| T02 | Kabir Shah | Outbound and inbound |
| T03 | Meera Iyer | Partnerships |
| T05 | Nisha Rao | Creator partnerships |

Event: name CampusFest 2025, history 2025-01-15 to 2025-04-20, currency INR, timezone Asia/Kolkata. Festival start/end timestamps are in the `event` row (early/mid April 2025 IST). The operating clock for the desk is the history end, not the festival start.

---

## 2. Overview `/`

File: `src/app/(desk)/page.tsx`.

### Top strip

Left: `Vinnay Gupta · Challenge B · Bengaluru · CampusFest 2025`

Right buttons:

- `Strategy PDF` → `/FESTRA-slides.pdf`
- `Allocation` → `/strategy`
- `Walkthrough` → `/guide`

### Intro

- Kicker: `Command centre` (or `Historical snapshot` if asOf < workspace)
- Title: `Operating position`
- Lede (first line of `positionBrief`): `Books as of 2025-04-20: 60 brands are qualified against a sponsor revised plan of 55, and 24 partnerships are confirmed against 28.`
- Aside button navy: `Ask FESTRA` → Intelligence with the cash-target question.

### Diagnosis panel (only if qualified ahead and partners behind, which is true on 20 April)

Kicker: `Diagnosis`

Body: `Qualification is ahead of the plan in force. Partnership confirmation is behind. The operating constraint is conversion and collection of the existing book, not additional top-of-funnel volume.`

### Eight KPI cards (2×4 on xl)

| Label | Value on 20 Apr | Tag | Note | Tone | Delta vs prior week |
| --- | --- | --- | --- | --- | --- |
| Cash collected | ₹16,15,000 | SIMULATED | Completed receipts on issued invoices. Not in the source workbook. | good | ₹0 vs prior week (collected already complete by 13 Apr) |
| Confirmed cash | ₹20,00,000 | SOURCE | 20 cash partnerships. In-kind ₹2,40,000 is excluded. |  | ₹0 vs prior week |
| Weighted open cash | ₹6,10,500 | ASSUMPTION | On ₹14,40,000 of open cash proposals, using stage probabilities. |  | none |
| Cash planning target | ₹25,00,000 | ASSUMPTION | Stretch ₹30,00,000. A workspace choice, not a source target. |  | none |
| Attainment | 65% | SIMULATED | Completed receipts divided by the planning target. The projection below is a different number. | amber | none |
| Partnerships | 24 / 28 | SOURCE | Sponsor revised plan | bad | 0 vs prior week |
| Qualified brands | 60 / 55 | SOURCE | Latest qualification status. A positive reply is not included. | good | 0 vs prior week |
| Receivables | ₹3,85,000 | SIMULATED | ₹3,85,000 of that is overdue on this date. | bad | none |

### Cash path to target

Kicker: `Cash path to target`

Paragraph (filled):

> Collected cash stands at ₹16,15,000. Recoverable outstanding at the 70% recovery rate adds ₹2,69,500. Uninvoiced contracted cash at the collection rate adds ₹0. Weighted open cash at the same rate adds ₹4,88,400. The operating projection, with no new acquisition, is ₹23,72,900: ₹1,27,100 below the ₹25,00,000 base and ₹6,27,100 below the ₹30,00,000 stretch. The 12 April gate has passed. Incremental acquisition is not cash before the gate.

Left chart `MoneyBars`: Collected, Recoverable, Uninvoiced, Weighted, Projection, Base.

Right chart `Mix` donut: Collected, Recoverable outstanding, Uninvoiced expected, Weighted expected.

Footer: `Priority 1, Force a decision on the negotiating book, is worth ₹3,16,800 and is already inside the projection.` Link `Allocation board` → `/strategy`.

### Pre-gate comparison (shown when asOf > 2025-04-11)

Kicker: `Pre-gate comparison`

> On 11 April the projection was ₹23,72,900, with ₹16,15,000 collected. On this date the projection is ₹23,72,900, with ₹16,15,000 collected. The shortfall was present before the gate. Open 11 April

Link: `/?asOf=2025-04-11`. Note: 11 April overdue is ₹94,000, not ₹3,85,000. The overview paragraph does not print overdue.

### Radar preview (first 3 alerts)

On 20 April, first three by radar sort:

1. `high · Riya Kapoor` / `CF25-020 is overdue` / action plus `Modelled impact ₹1,50,000.`
2. `high · Riya Kapoor` / `CF25-019 is overdue` / `Modelled impact ₹1,05,000.`
3. `high · Nisha Rao` / `CF25-017 is overdue` / `Modelled impact ₹50,000.`

Title links to `/radar`.

### Movement / Confirmed, invoiced, collected

Kicker `Movement`, title `Confirmed, invoiced, collected`. `Trend` of `view.weekly` (confirmed cash, invoiced, collected by week). Caption: `Collected and invoiced are simulated. Confirmed cash is the source book. The lines are not three names for the same money.`

### Bridge / From contract to collection

Waterfall list:

| Label | Tag | Value |
| --- | --- | --- |
| Confirmed cash value | Source value, not a receipt | ₹20,00,000 |
| Weighted open cash pipeline | Modelled | ₹6,10,500 |
| Expected cash-eligible | Modelled | ₹26,10,500 |
| Not expected to be collected | Assumption | ₹2,37,600 |
| Expected cash collected | Modelled | ₹23,72,900 |

### Funnel / Stage populations

Horizontal `CountBars` plus an ordered list. Each step prints its definition. Some steps also print a rate.

| Label | Count | Definition | Rate line |
| --- | --- | --- | --- |
| Brands researched | 180 | Brands that existed on the snapshot date, inside the brand filters. | (none) |
| Contacted brands | 180 | Distinct brands with an outreach, an introduction, or an inbound submission. Deliveries are not a second brand. | Contacted / researched: 100% · Both counts are brands. |
| Brands that responded | 109 | Distinct brands with a reply, a held meeting, an introduction, or an inbound submission. This is not the qualification status Engaged. | Responded / contacted: 61% · Both counts are brands. A response is not a qualification. |
| Qualified brands | 60 | Brands whose latest qualification version on this date is qualified. A positive reply is not enough. | Qualified / responded: 55% · Both counts are brands. |
| Opportunities created | 58 | Partner opportunities that existed on this date. One brand can hold more than one. | Opportunities / qualified brand: 97% · Crosses from brands to opportunities, so this is a ratio, not a conversion rate. One brand can have two opportunities. |
| Proposals reached | 46 | Opportunities whose history reached proposal sent or any later stage, including those later lost or withdrawn. | Proposal / opportunity: 79% · Both counts are opportunities. Cumulative reach, not the current stage. |
| Reached negotiation | 40 | Opportunities whose history reached negotiating, confirmed, lost or withdrawn. | (none; key is negotiating, rate map skips it) |
| Confirmed now | 24 | Opportunities whose latest stage is partner confirmed. A partnership that was later withdrawn is not counted. | Confirmed now / opportunities: 41% · Current confirmed partnerships divided by opportunities created. Lost and withdrawn stay in the denominator. |
| Deals with cash in | 18 | Confirmed cash deals with at least one completed payment on or before this date. In-kind and failed payments are excluded. Receipts are simulated. | (none) |

### Channels / Confirmed cash by campaign

Link `All campaigns`. `MoneyBars` of confirmed cash (names shortened: drop `Brand ` and `Network `). Table:

| Campaign | Channel | Reached | Qualified | Cash |
| --- | --- | --- | --- | --- |
| Creator Network Referrals | introduction | 19 | 15 | ₹7.25 L |
| Warm Partner Introductions | introduction | 8 | 8 | ₹6.40 L |
| Partner Interest Form | web_inbound | 17 | 13 | ₹6.35 L |
| Brand Leader LinkedIn | linkedin | 37 | 10 | ₹0 |
| Brand Discovery Email | email | 91 | 7 | ₹0 |
| Past Conversation Revival | email | 20 | 7 | ₹0 |

Campaign name links to `/campaigns/{id}`. Sorted by confirmed cash.

### Open cash / Stage distribution

`MoneyBars` of proposed value by stage, then list `count · compact proposed`:

| Stage | Count | Proposed | Weighted (not shown on this list) |
| --- | --- | --- | --- |
| prospecting | 6 | ₹1,50,000 | ₹22,500 |
| contacted | 6 | ₹2,40,000 | ₹60,000 |
| proposal sent | 6 | ₹3,30,000 | ₹1,32,000 |
| negotiating | 8 | ₹7,20,000 | ₹3,96,000 |
| partner confirmed | 24 | ₹22,40,000 (cash+in-kind proposed) | 0 |
| lost | 7 | ₹7,80,000 | 0 |
| withdrawn | 1 | ₹80,000 | 0 |

Open cash proposed (open stages, cash only) is ₹14,40,000. Weighted open cash ₹6,10,500.

### Can the source still be trusted / Checkpoints

Chip `Holding`. Body: `Source rows against the 20 April checkpoints. User edits and the simulated ledger sit outside this test.`

First 8 checks, all `Matches` on the default book:

1. Brands 180
2. Qualified 60
3. Engaged 28
4. Dormant 63
5. Unqualified 21
6. Unreviewed 8
7. Partner confirmed 24
8. Negotiating 8

Footer: `Books now: collected ₹16,15,000, outstanding ₹3,85,000. Coverage of the planning gap is 1.2× against a 2× floor, which is an assumption.`

### Remaining brief lines (muted, under the page)

2. `Confirmed cash value is ₹20,00,000 across 20 deals. In-kind partnerships add ₹2,40,000 and are not cash.`
3. `The simulated ledger has collected ₹16,15,000. ₹3,85,000 is still outstanding, of which ₹3,85,000 is overdue. None of those receipts are in the source workbook.`
4. `Open cash proposals total ₹14,40,000. Weighted by the stage assumptions they are ₹6,10,500. That is 1.2× coverage of the ₹5,00,000 gap between contracted cash and the ₹25,00,000 planning target.`

---

## 3. Growth Radar `/radar`

File: `src/app/(desk)/radar/page.tsx`. Engine: `buildRadar()`.

Kicker `Growth Radar`. Title `Operating exceptions`. Lede: `Each item is computed from the current snapshot. Modelled impact is labelled. Dismissal hides the item; it does not change the underlying deal.`

If empty: `Nothing on the radar for this snapshot.`

Charts: `Severity` CountBars high/medium/low. `Modelled impact` MoneyBars of alerts that have `impactInr`.

Each alert card: severity chip, `{confidence} confidence` chip, optional impact chip, title, `what`, `why`, `action`, optional `impactNote`, `confidenceReason`, evidence links, then `RadarActions`: `Resolve`, `Dismiss`, `Snooze 7 days`. Those write `radar_state`. They hide the row. They do not change the deal. Disabled when read-only.

20 April produces 20 alerts. Order is severity then the builder's push order (overdue invoices and stale negotiations interleave with groups).

| Severity | Title | Impact | Owner |
| --- | --- | --- | --- |
| high | CF25-020 is overdue | ₹1,50,000 | Riya Kapoor |
| high | CF25-019 is overdue | ₹1,05,000 | Riya Kapoor |
| high | CF25-017 is overdue | ₹50,000 | Nisha Rao |
| high | Cedar Pantry has been negotiating for 33 days | ₹48,400 | Riya Kapoor |
| high | CF25-016 is overdue | ₹44,000 | Riya Kapoor |
| high | CF25-018 is overdue | ₹36,000 | Meera Iyer |
| high | 9 tasks are past their due date | none | Unassigned |
| high | Brand Discovery Email is behind its qualified-brand target | none | Kabir Shah |
| high | Pipeline covers 1.2× the gap to the cash target | 0 | Riya Kapoor |
| medium | 12 early-stage deals have gone quiet | ₹3,90,000 |  |
| medium | 6 proposal deals have gone quiet | ₹3,30,000 |  |
| medium | 18 qualified brands have no opportunity | ₹2,70,000 (labelled illustrative) | Riya Kapoor |
| high | Cedar Living has been negotiating for 30 days | ₹39,600 | Riya Kapoor |
| high | Daybreak Living has been negotiating for 21 days | ₹39,600 | Meera Iyer |
| high | Daybreak Pantry has been negotiating for 56 days | ₹39,600 | Nisha Rao |
| high | Evergreen Living has been negotiating for 73 days | ₹39,600 | Nisha Rao |
| high | Evergreen Pantry has been negotiating for 47 days | ₹39,600 | Riya Kapoor |
| high | Fable Pantry has been negotiating for 38 days | ₹39,600 | Meera Iyer |
| high | Bramble Works has been negotiating for 41 days | ₹30,800 | Riya Kapoor |
| medium | Past Conversation Revival is converting fewer of the brands it reaches |  |  |

Exact copy examples:

Overdue invoice what: `₹1,50,000 of Mosaic Mobility was due on 2025-04-18. ₹0 has been marked received.`

Why: `This is simulated receivable, not a bank feed. It still has to be chased or written off, or the cash target is a fiction.`

Action: `Ask Riya Kapoor for a collection date, or record the payment if it has arrived.`

Stale negotiation what: `Cedar Pantry festival partnership moved to negotiating on 2025-03-18 and has not changed since. Proposed value ₹1,10,000.`

Action: `Ask for a decision date this week. If there isn't one, mark it lost.`

Idle qualified impact note: `Illustrative only: count times 15% times the average confirmed cash deal. There is no evidence these brands would close at that rate.`

Coverage action: `Do not fill this with more unqualified outreach. Convert the negotiations, collect what is invoiced, and put new effort into channels that have confirmed cash.`

Channel-decline needs both window halves ≥10 brands and a late rate ≥15 points worse.

---

## 4. Pipeline `/pipeline`

File: `src/app/(desk)/pipeline/page.tsx`. Board: `src/components/pipeline-board.tsx`.

Kicker `Pipeline`. Title `Opportunity book`. Lede: `Lost and withdrawn records remain visible and sit outside the open pipeline. Confirmed value is shown only at partner confirmed. Stage changes require confirmation before they are written.`

Aside: `Table` (default) and `Board` (`?view=kanban`).

Charts: `Proposed value by stage` MoneyBars using `STAGE_LABEL`. `Deal count by stage` CountBars.

58 opportunities on 20 April.

### Table mode

Controls: search `Search brand, owner, id`. Button `CSV` downloads `festra-pipeline-{asOf}.csv`. `Columns` checkboxes stored in `localStorage` key `festra-columns`: brand, stage, proposed, confirmed, weighted, owner, campaign, days, next. Default sort proposed descending. Pagination 12 rows. Footer `{n} opportunities`, `Previous` / `Next`.

Checkbox select plus `Assign {n} to...` owner dropdown (local only).

Confirmed column shows `-` unless stage is partner confirmed. Weighted shows `-` for in-kind. Next shows `No next step` if empty.

Brand cell: name, then `{id} · cash` or `in-kind`.

### Kanban mode

Seven columns: prospecting, contacted, proposal sent, negotiating, partner confirmed, lost, withdrawn. Header `{stage} · {count}`. Card: brand link, rupee (proposed if cash else confirmed), `{owner} · {days}d · stale`. Drag-and-drop. Confirm modal: `Move {name} to {stage}?` Body: `This appends a new stage version. The source row stays where it is.` Buttons `Move` / `Cancel`. Disabled when read-only.

### Eight negotiating cash deals (20 April)

All stale. All next action `Follow up with a dated close plan`.

| Id | Brand | Proposed | Weighted | Days | Owner | Campaign |
| --- | --- | --- | --- | --- | --- | --- |
| O028 | Cedar Pantry | ₹1,10,000 | ₹60,500 | 33 | Riya Kapoor | Brand Leader LinkedIn |
| O033 | Cedar Living | ₹90,000 | ₹49,500 | 30 | Riya Kapoor | Brand Discovery Email |
| O043 | Daybreak Living | ₹90,000 | ₹49,500 | 21 | Meera Iyer | Brand Leader LinkedIn |
| O038 | Daybreak Pantry | ₹90,000 | ₹49,500 | 56 | Nisha Rao | Past Conversation Revival |
| O053 | Evergreen Living | ₹90,000 | ₹49,500 | 73 | Nisha Rao | Past Conversation Revival |
| O048 | Evergreen Pantry | ₹90,000 | ₹49,500 | 47 | Riya Kapoor | Brand Discovery Email |
| O058 | Fable Pantry | ₹90,000 | ₹49,500 | 38 | Meera Iyer | Brand Leader LinkedIn |
| O027 | Bramble Works | ₹70,000 | ₹38,500 | 41 | Riya Kapoor | Brand Discovery Email |

Cedar Pantry also has risk `high_value` (≥ ₹1,00,000). Sum proposed ₹7,20,000. Negotiating expected collection ₹3,16,800.

---

## 5. Opportunity detail `/pipeline/[id]`

File: `src/app/(desk)/pipeline/[id]/page.tsx`. Unknown id → 404.

Kicker: opportunity id. Title: brand name. Lede: `{deal name}. {Stage}. Cash|In-kind. Originating campaign {name|not recorded}.` Aside link `Brand`.

Chips: history source class, `StageMove` dropdown, risk chips (`stale`, `high_value`, `no_next_step`, `no_owner`).

Left: kicker `Value`, big rupee (confirmed if partner confirmed else proposed). If open: `Proposed. Weighted cash contribution {inr|none}. Confirmed value is held at zero until the stage is partner confirmed.` If confirmed: `Confirmed value. In-kind is not cash and is not invoiced.` Then `DealEditor`: Proposed value (₹), Owner, Next action, Next action due, Expected close, `Save deal`.

Right: kicker `Cash ledger`, Mix of collected/outstanding/overdue, rows Invoiced / Collected / Outstanding / Overdue, caption `State: {paid|overdue|in_kind|...}. Every invoice on this deal is simulated or entered here. The source workbook has no receipt.`

Stage history: `Versions, not edits`. Each version: stage, SOURCE/USER chip, datetime, proposed, confirmed, optional note.

Tasks and notes: list, or `No task on this deal.` Then `TaskForm`. Then notes. Then `NoteForm` placeholder `Add a note`.

Example Beardo O001 on 20 April: partner confirmed, cash, Warm Partner Introductions, confirmed ₹2,00,000, ledger paid, collected ₹2,00,000. A failed full-amount payment exists and is excluded.

---

## 6. Campaigns `/campaigns`

File: `src/app/(desk)/campaigns/page.tsx`.

Kicker `Campaigns`. Title `Channel performance`. Lede: `Reach, response, qualification and confirmed cash are separate series. Campaign attribution is observational. Budgets and spend are simulated management figures.`

Four charts: Confirmed cash; Cash and in-kind stacked (cash `#172033`, in-kind `#B7791F`); Brands reached; Qualified brands. Names shortened by dropping `Brand `, `Network `, `Partner `.

Table columns: Campaign, Reached, Responded, Qualified, Opps, Cash, In-kind, Spend, ₹ per qualified.

20 April rows (sorted by confirmed cash):

| Campaign | Channel · owner | Reached (events) | Responded (rate) | Qualified | Opps | Cash | In-kind | Spend | ₹/qualified | Caveat |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Creator Network Referrals | introduction · Nisha Rao | 19 (72) | 19 (100%) | 15 | 9 | ₹7.25 L | ₹60,000 | ₹25,000 | ₹1,667 |  |
| Warm Partner Introductions | introduction · Riya Kapoor | 8 (34) | 8 (100%) | 8 | 9 | ₹6.40 L | ₹1.45 L | ₹18,000 | ₹2,250 | 8 brands reached. Rates on a base this small are directional, not a stable conversion. |
| Partner Interest Form | web_inbound · Kabir Shah | 17 (62) | 17 (100%) | 13 | 7 | ₹6.35 L | ₹35,000 | ₹8,000 | ₹615 |  |
| Brand Leader LinkedIn | linkedin · Riya Kapoor | 37 (161) | 30 (81%) | 10 | 12 | ₹0 | ₹0 | ₹30,000 | ₹3,000 | Few confirmed partnerships. Do not read the cash per rupee as a cost curve. |
| Brand Discovery Email | email · Kabir Shah | 91 (507) | 34 (37%) | 7 | 11 | ₹0 | ₹0 | ₹45,000 | ₹6,429 | Few confirmed partnerships. Do not read the cash per rupee as a cost curve. |
| Past Conversation Revival | email · Kabir Shah | 20 (114) | 10 (50%) | 7 | 10 | ₹0 | ₹0 | ₹12,000 | ₹1,714 | Few confirmed partnerships. Do not read the cash per rupee as a cost curve. |

Caveat rule: <15 brands reached → directional sample. Else <3 confirmed partnerships → do not read cash per rupee as a cost curve.

Positive replies (not shown on this table, used internally): SC05 17, SC02 8, SC04 17, SC03 13, SC01 14, SC06 8. Email positive ≠ qualified (14 vs 7).

### New campaign panel

Heading `New campaign`. `Creates a USER campaign with no source history. Confirmed cash remains zero until a deal is attributed to it.`

Form: Campaign name, Channel (`email`, `linkedin`, `introduction`, `web_inbound`, `other`), Owner, Budget (₹) default 0, What this motion is for, `Create campaign`.

Simulated budgets (not in the source workbook): SC01 ₹60,000, SC02 ₹40,000, SC03 ₹45,000, SC04 ₹20,000, SC05 ₹50,000, SC06 ₹20,000. Sum ₹2,35,000.

---

## 7. Campaign detail `/campaigns/[id]`

Kicker `{id} · {channel}`. Title campaign name. Lede: `{objective} Audience: {audience}. Owner {name}. Planned dates are plans, not completed work.`

Amber caveat banner if present.

Charts: reached / responded / qualified / opportunities. Money: confirmed cash, in-kind, spend, budget.

Four stats:

- Brands reached. Note: `{n} interaction events. Not the same count.`
- Responding brands. Note: `{pct} of brands reached.` or `No brands reached.`
- Qualified. Note: `Latest qualification attributed to this campaign. A positive reply is not included.`
- Confirmed cash. Note: `{in-kind} in-kind is separate. Association, not causation.`

Budget panel chip `SIMULATED`: `Budget {x} · spend {y} · cost per qualified brand {z} · cost per confirmed partnership {w}`. Notes from seed plus `Target qualified brands: {n}. The source campaign has no cost.` Form `Workspace budget (₹)` + `Update`.

Opportunity table: brand, stage, value (confirmed if partner confirmed else proposed). Empty: `No opportunity is attributed to this campaign on this date.`

---

## 8. Brands `/brands`

Kicker `Brands`. Title `Prioritisation model`. Lede: `The score is a weighted model with published inputs. It is not a probability. Unqualified brands are capped at 20. Dormant brands are scaled by 0.55. Industry fit is an assumption.`

Donut: Qualification mix. 20 April: Qualified 60, Engaged 28, Unreviewed 8, Dormant 63, Unqualified 21. Total 180.

CountBars: Industry mix of the 180 brands (Consumer products, Education, Food and beverage, Media, Mobility, Personal care).

Table of first 80 by score descending: Brand (name, `{id} · {industry}`), Status, Score (plus score.note if any), Contacts, Opportunities, Owner. If more than 80: `Showing the first 80 of {n} by score. Search finds the rest.`

Score weights (normalised to 100): industry 20, audience 15, seniority 10, engagement 20, capacity 15, maturity 20.

Industry fit assumption: Personal care 90, Food and beverage 85, Consumer products 80, Media 70, Mobility 45, Education 35, else 40.

### Eighteen qualified brands with no opportunity

| Id | Name | Industry | Owner |
| --- | --- | --- | --- |
| A060 | Fable Active | Food and beverage | Kabir Shah |
| A138 | Nimble Studio | Media | Riya Kapoor |
| A144 | Nimble Wellness | Mobility | Riya Kapoor |
| A150 | Olive Active | Food and beverage | Riya Kapoor |
| A153 | Olive Collective | Media | Kabir Shah |
| A151 | Olive Learning | Education | Kabir Shah |
| A154 | Olive Wellness | Mobility | Kabir Shah |
| A163 | Pebble Collective | Media | Nisha Rao |
| A159 | Pebble Devices | Mobility | Kabir Shah |
| A161 | Pebble Learning | Education | Nisha Rao |
| A162 | Pebble Living | Consumer products | Nisha Rao |
| A157 | Pebble Pantry | Consumer products | Kabir Shah |
| A158 | Pebble Studio | Media | Kabir Shah |
| A166 | Pebble Works | Education | Nisha Rao |
| A169 | Ripple Devices | Mobility | Nisha Rao |
| A172 | Ripple Living | Consumer products | Kabir Shah |
| A167 | Ripple Pantry | Consumer products | Nisha Rao |
| A177 | Willow Pantry | Consumer products | Kabir Shah |

---

## 9. Brand detail `/brands/[id]`

Kicker `{id} · {industry}`. Title brand name. Lede: `Owner {name}. {n} contact(s). Latest status {status}. A second contact is not a second brand.`

Score panel chip `Model`: total 0–100, CountBars of part raw scores, then each part `{label}` `{raw} × {weight}` and the part note (industry fit is called out as a workspace assumption).

Qualification history versions, then `QualificationForm`: Status, Why, `Append version`.

Contacts: `{name} · {title} · {id}`.

Recent interactions: last 12, `{datetime} · {event type} · {outcome|no outcome}`.

Opportunities: links to pipeline, or `No opportunity.`

Note form.

Beardo A001 is the path-tested brand: unreviewed 3 Mar, qualified 4 Mar, O001 prospecting → proposal 5 Mar → partner confirmed ₹2,00,000 on 8 Mar. Beardo also holds a second opportunity in the source pack, which is why brand→opportunity is a ratio.

---

## 10. Cash Control `/cash`

Kicker `Cash control`. Title `Contract, invoice and collection`. Lede: `Contracted cash is a source figure. In-kind is recorded separately and is not cash. Invoiced, collected, outstanding and overdue are taken from the simulated ledger. The source workbook contains no bank receipts.`

Six KPIs:

| Label | Value | Tag | Note |
| --- | --- | --- | --- |
| Contracted cash | ₹20,00,000 | SOURCE | 20 deals. |
| Contracted in-kind | ₹2,40,000 | SOURCE | 4 deals. Not invoiced. |
| Invoiced | ₹20,00,000 | SIMULATED | Issued invoices. Drafts and cancellations are out. |
| Collected | ₹16,15,000 | SIMULATED | Completed payments only. Failed attempts are excluded. |
| Outstanding | ₹3,85,000 | SIMULATED | Invoiced minus valid payments. |
| Overdue | ₹3,85,000 | SIMULATED | Outstanding past the due date, on this snapshot. Tone bad. |

Charts: Cash stocks bars (Contracted, Invoiced, Collected, Outstanding, Overdue, In-kind). Mix: Collected, Outstanding, In-kind.

Ledger heading `Invoices`, chip `Not a bank export`. Columns: Invoice, Deal, Amount, Collected, Outstanding, Class, actions.

20 simulated invoices, numbers CF25-001 to CF25-020. Class chip `SIMULATED`. Issued invoices with outstanding show `Record receipt` (`PaymentForm`: Receipt (₹), Date). Non-SOURCE rows show `Remove`. Outstanding overdue prints `overdue` in bad colour.

| Number | Opp | Brand (via deal) | Amount | Collected 20 Apr | Outstanding | Due |
| --- | --- | --- | --- | --- | --- | --- |
| CF25-001 | O003 | Juniper Foods | ₹1,20,000 | ₹1,20,000 | 0 | 2025-02-28 |
| CF25-002 | O008 | Aster Pantry | ₹50,000 | ₹50,000 | 0 | 2025-03-02 |
| CF25-003 | O009 | Aster Studio | ₹65,000 | ₹65,000 | 0 | 2025-03-05 |
| CF25-004 | O010 | Aster Devices | ₹80,000 | ₹80,000 | 0 | 2025-03-08 |
| CF25-005 | O011 | Aster Active | ₹95,000 | ₹95,000 | 0 | 2025-03-11 |
| CF25-006 | O012 | Aster Learning | ₹1,10,000 | ₹1,10,000 | 0 | 2025-03-14 |
| CF25-007 | O007 | Maple Devices | ₹90,000 | ₹90,000 | 0 | 2025-03-17 |
| CF25-008 | O013 | Aster Living | ₹1,25,000 | ₹1,25,000 | 0 | 2025-03-17 |
| CF25-009 | O014 | Aster Collective | ₹90,000 | ₹90,000 | 0 | 2025-03-20 |
| CF25-010 | O015 | Aster Wellness | ₹1,05,000 | ₹1,05,000 | 0 | 2025-03-23 |
| CF25-011 | O001 | Beardo | ₹2,00,000 | ₹2,00,000 | 0 | 2025-03-24 |
| CF25-012 | O016 | Aster Threads | ₹50,000 | ₹50,000 | 0 | 2025-03-26 |
| CF25-013 | O017 | Aster Works | ₹65,000 | ₹65,000 | 0 | 2025-03-29 |
| CF25-014 | O018 | Bramble Pantry | ₹80,000 | ₹80,000 | 0 | 2025-04-01 |
| CF25-015 | O019 | Bramble Studio | ₹95,000 | ₹95,000 | 0 | 2025-04-04 |
| CF25-016 | O020 | Bramble Devices | ₹1,10,000 | ₹66,000 | ₹44,000 overdue | 2025-04-07 |
| CF25-017 | O021 | Bramble Active | ₹1,25,000 | ₹75,000 | ₹50,000 overdue | 2025-04-10 |
| CF25-018 | O022 | Bramble Learning | ₹90,000 | ₹54,000 | ₹36,000 overdue | 2025-04-13 |
| CF25-019 | O023 | Bramble Living | ₹1,05,000 | ₹0 | ₹1,05,000 overdue | 2025-04-16 |
| CF25-020 | O004 | Mosaic Mobility | ₹1,50,000 | ₹0 | ₹1,50,000 overdue | 2025-04-18 |

Beardo also has `PAY-SIM-O001-FAIL` ₹2,00,000 failed on 2025-03-12, which does not count. Completed Beardo receipt is 2025-03-19.

Ledger rule (seeded, labelled SIMULATED): one invoice per confirmed cash deal, issued day after confirmation, due in 15 days. Confirmed before 20 Mar: paid in full 10 days after issue. 20–28 Mar: 60% paid 12 days after issue. On or after 29 Mar: invoiced, unpaid. In-kind is not invoiced.

### Add an invoice

`Only a confirmed cash partnership can be invoiced. In-kind is rejected. The row is marked USER.`

Form: Confirmed cash deal, Amount (₹), Issue, Due, Note default `Entered in the workspace. Not a source receipt.`, `Create invoice`.

A receipt cannot exceed outstanding, cannot land on draft/cancelled, cannot be dated before the invoice.

---

## 11. Confirmed partnerships (20 April)

20 cash + 4 in-kind = 24.

Cash:

| Id | Brand | Confirmed | Ledger | Campaign | Owner |
| --- | --- | --- | --- | --- | --- |
| O001 | Beardo | ₹2,00,000 | paid | Warm Partner Introductions | Riya Kapoor |
| O004 | Mosaic Mobility | ₹1,50,000 | overdue ₹1,50,000 | Partner Interest Form | Riya Kapoor |
| O013 | Aster Living | ₹1,25,000 | paid | Warm Partner Introductions | Meera Iyer |
| O021 | Bramble Active | ₹1,25,000 | overdue ₹50,000 | Partner Interest Form | Nisha Rao |
| O003 | Juniper Foods | ₹1,20,000 | paid | Creator Network Referrals | Riya Kapoor |
| O012 | Aster Learning | ₹1,10,000 | paid | Partner Interest Form | Nisha Rao |
| O020 | Bramble Devices | ₹1,10,000 | overdue ₹44,000 | Creator Network Referrals | Riya Kapoor |
| O015 | Aster Wellness | ₹1,05,000 | paid | Partner Interest Form | Nisha Rao |
| O023 | Bramble Living | ₹1,05,000 | overdue ₹1,05,000 | Creator Network Referrals | Riya Kapoor |
| O011 | Aster Active | ₹95,000 | paid | Creator Network Referrals | Riya Kapoor |
| O019 | Bramble Studio | ₹95,000 | paid | Warm Partner Introductions | Meera Iyer |
| O014 | Aster Collective | ₹90,000 | paid | Creator Network Referrals | Riya Kapoor |
| O022 | Bramble Learning | ₹90,000 | overdue ₹36,000 | Warm Partner Introductions | Meera Iyer |
| O007 | Maple Devices | ₹90,000 | paid | Creator Network Referrals | Riya Kapoor |
| O010 | Aster Devices | ₹80,000 | paid | Warm Partner Introductions | Meera Iyer |
| O018 | Bramble Pantry | ₹80,000 | paid | Partner Interest Form | Nisha Rao |
| O009 | Aster Studio | ₹65,000 | paid | Partner Interest Form | Nisha Rao |
| O017 | Aster Works | ₹65,000 | paid | Creator Network Referrals | Riya Kapoor |
| O008 | Aster Pantry | ₹50,000 | paid | Creator Network Referrals | Riya Kapoor |
| O016 | Aster Threads | ₹50,000 | paid | Warm Partner Introductions | Meera Iyer |

In-kind (not invoiced):

| Id | Brand | Confirmed | Campaign | Owner |
| --- | --- | --- | --- | --- |
| O005 | Harbor Beverages | ₹1,00,000 | Warm Partner Introductions | Nisha Rao |
| O026 | Bramble Threads | ₹60,000 | Creator Network Referrals | Nisha Rao |
| O025 | Bramble Wellness | ₹45,000 | Warm Partner Introductions | Nisha Rao |
| O024 | Bramble Collective | ₹35,000 | Partner Interest Form | Nisha Rao |

---

## 12. Experiments `/experiments` and `/experiments/[id]`

Kicker `Experiments`. Title `Test design and decisions`. Lede: `Each test states a hypothesis, a minimum sample, and a rule to scale, iterate or stop. Intervals use Wilson's method. An observational baseline is not treated as a controlled result. The recommended decision and any recorded human decision are stored separately.`

Chart: `Observed rate, percentage points` (0 if not started).

Cards: `{id} · {status}`, name link, hypothesis, `{recommendation} · {pct} on {n} · interval {low} to {high}`, reason.

| Id | Name | Status | n | Rate | Interval | Recommendation |
| --- | --- | --- | --- | --- | --- | --- |
| EXP-01 | Warm introduction engine | observing | 8/8 | 100% | 68%–100% | inconclusive |
| EXP-02 | Creator network referrals | observing | 15/19 | 79% | 57%–91% | inconclusive |
| EXP-03 | Verticalised outbound | planned | 0 |  |  | not started |
| EXP-04 | Partner interest form | observing | 13/17 | 76% | 53%–90% | inconclusive |
| EXP-05 | Dormant opportunity revival | observing | 6/20 | 30% | 15%–52% | iterate |

Detail page left column: Problem, Audience, Intervention, Primary metric, Success, Failure, Limitation. Right: Recommended decision, bars Observed / Success bar / Failure bar, reason, `Wilson interval {low} to {high} at the usual 95% width. This describes the sample. It is not a test against a control.`, limitations, observations (`{date}: {conv}/{exp}. {note}` or `None recorded.`), human decision if any, then a one-click action: scale adds ₹20,000 to the campaign, stop sets budget to 0, iterate creates a rewrite task. Confirm: `{label}? Confirmed cash will not change.`

Bottom: Record observation (Observed on, Exposures, Conversions, What was actually done) and Human decision (`scale` / `iterate` / `stop` / `hold`) + Why, in your words.

Hypotheses and thresholds are in `docs/HANDOFF.md` section 14 and in `src/lib/domain/build.ts` `experimentSeed()`.

Observation notes (SIMULATED baselines, dated 2025-04-20):

- EXP-01: `Observational baseline from source records: brands reached and brands whose latest qualification source is this campaign and whose status is qualified. Not a randomised test.`
- EXP-02: `Observational baseline from source records. One brand short of the 20-brand sample rule if the book is unchanged.`
- EXP-04: `Baseline of the current form, before any rewrite. Observational, and short of the sample rule.`
- EXP-05: `Blanket revival, not the qualified-only list in the hypothesis. Conversions count brands reached whose opportunity reached a proposal. Observational.`

---

## 13. Tasks `/tasks`

Kicker `Work`. Title `Task register`. Lede: `A task is an assigned next action. Completing it does not collect cash. Overdue means the due date is before the snapshot and the task remains open.`

Aside: `kanban` (default) / `table` / `calendar` via `?view=`.

CountBars of not_started / in_progress / blocked / completed.

12 seeded SIMULATED tasks. Counts: 8 not started, 2 in progress, 1 blocked, 1 completed.

| Id | Title | Status | Owner | Due | Priority |
| --- | --- | --- | --- | --- | --- |
| TSK-0001 | Restart the Evergreen Living negotiation | not_started | Nisha Rao | 2025-04-05 | high |
| TSK-0002 | Restart the Daybreak Pantry negotiation | not_started | Nisha Rao | 2025-04-05 | high |
| TSK-0003 | Restart the Evergreen Pantry negotiation | not_started | Riya Kapoor | 2025-04-05 | high |
| TSK-0004 | Restart the Bramble Works negotiation | not_started | Riya Kapoor | 2025-04-05 | high |
| TSK-0005 | Restart the Fable Pantry negotiation | in_progress | Meera Iyer | 2025-04-18 | medium |
| TSK-0006 | Restart the Cedar Pantry negotiation | in_progress | Riya Kapoor | 2025-04-18 | high |
| TSK-0007 | Restart the Cedar Living negotiation | not_started | Riya Kapoor | 2025-04-22 | medium |
| TSK-0008 | Restart the Daybreak Living negotiation | not_started | Meera Iyer | 2025-04-22 | medium |
| TSK-0009 | Collect invoice CF25-016 | not_started | Riya Kapoor | 2025-04-15 | high |
| TSK-0010 | Collect invoice CF25-017 | not_started | Nisha Rao | 2025-04-15 | high |
| TSK-0011 | Collect invoice CF25-018 | blocked | Meera Iyer | 2025-04-15 | high |
| TSK-0012 | Review qualified brands with no opportunity | completed | Riya Kapoor | 2025-04-04 | medium |

Kanban: four columns, drag asks before write. Table: Task (with `overdue` if due < asOf and not completed), Owner, Status, Due, Priority. Calendar: Mon–Sun, tasks on due date.

Right panel `Status, comments, history` lists every task with origin · sourceClass, status select, comments, comment box placeholder `Comment`.

Left `New task`: Task, Detail, Owner (Unassigned or team), Due, `Create task`.

---

## 14. Scenarios `/scenarios`

Kicker `Scenarios`. Title `Forward model`. Lede: `Open deals are counted once in the operating book. Incremental brands come from budget, observed rates and capacity. This page uses the selected date and ignores other filters, so a campaign filter cannot shrink the plan.`

If asOf ≥ 2025-04-12: amber `The gate on 12 April has opened on this snapshot. A {n}-week plan is a forward model. It is not cash that can still arrive before the gate.`

Presets: Base, Conservative, Thesis, Stretch (`?preset=`). Weeks chips 0, 2, 4, 8 (`?weeks=`). Default base, 4 weeks.

Four figures:

- Book, unchanged: existing projected ₹23,72,900. Note: `With zero weeks the incremental is ₹0. The book does not get counted again.`
- Incremental collected
- Total projected, with gap to ₹25,00,000
- Budget in the plan

Default 4-week results from the engine:

| Preset | Mix | Budget | Incremental | Total | Gap to ₹25L |
| --- | --- | --- | --- | --- | --- |
| Base | status-quo of simulated budgets | ₹2,35,000 | ₹7,29,699 | ₹31,02,599 | above |
| Conservative | same mix, 30% less budget | ₹1,64,500 | ₹7,29,699 | ₹31,02,599 | (capacity already binds on base, so cutting budget does not change modelled collection) |
| Thesis | THESIS_ALLOCATION | ₹2,35,000 | ₹9,48,300 | ₹33,21,200 | ₹8,21,200 above |
| Stretch | thesis mix, 120% budget | ₹2,82,000 | ₹9,48,300 | ₹33,21,200 | same incremental as thesis (capacity) |
| Any, 0 weeks |  |  | ₹0 | ₹23,72,900 | ₹1,27,100 below |

Thesis mix: SC02 35%, SC05 30%, SC04 15%, SC06 10%, SC-VERTICAL 10%, SC01 0, SC03 0.

Thesis channel modelled collection: form ₹4,37,641, creator ₹2,87,195, warm ₹2,19,131, revival ₹0, vertical ₹4,333.

Warnings printed:

- `Qualified brands are capped at 16 new opportunities, the stated sales capacity.`
- `Warm Partner Introductions is observed on only 8 brands. The rate is directional.`
- `Creator Network Referrals is observed on only 19 brands. The rate is directional.`
- `Partner Interest Form is observed on only 17 brands. The rate is directional.`
- `Verticalised outbound (planned) uses assumed rates. Nothing in the source book measures this channel.`

Charts: Modelled collection by channel. Sensitivity of the total (±20% one lever). Table Channel / Brands / Wins / Collected. Unobserved rows print `Assumed rates. No history.`

---

## 15. Bets `/strategy`

Nav label is Bets. File still `strategy/page.tsx`.

Kicker `Allocation`. Title `Where the next rupee is placed`. Lede: `Five actions, ranked by supported rupees on the current book. The first two sit inside the operating projection. The remaining three share one budget and are not added on top of that projection.`

Aside: `Strategy PDF`.

Lead paragraph filled:

> The operating projection is ₹23,72,900 with no new acquisition: ₹1,27,100 below the base and ₹6,27,100 below the stretch. Reallocating the ₹2,35,000 workspace budget on the thesis mix models ₹9,48,300 of new collection over four weeks. The 12 April gate has passed, so that collection is not cash before the gate.

Charts: MoneyBars of the five invest bets. Mix of all bet expected values.

Five invest cards, in rank order. Each card header: `{rank}. Already in the book|Share of one new budget · {confidence} confidence · {weeks} week(s) · budget {inr}` then name, big expected rupee, concept+why, `Owner {x}. KPI: {y}`, `Stop rule: {kill}`, note.

### Rank 1. Force a decision on the negotiating book

₹3,16,800. Budget ₹0. 1 week. Already in the book. Medium confidence. Owner Riya Kapoor (largest deal).

Concept: `The unsigned cash is already in negotiation. The work is a decision date, not another list.`

Why: `8 cash deals are negotiating, the largest being Cedar Pantry. Their expected collection is already inside the book projection.`

KPI: `A yes, a no, or a dated next step on every negotiating deal.`

Stop: `If a deal has no decision date within 7 days, mark it lost so it leaves the weighted number.`

Note: `Already inside the book projection. Adding it on top of that projection would count the same deals twice. The stage probability and the collection rate are assumptions.`

### Rank 2. Collect the overdue invoices

₹2,69,500. Budget ₹0. 2 weeks. Already in the book.

Concept: `Cash collected is the target. A confirmed logo that has not paid is not the target.`

KPI: `Completed receipts against issued invoices. Failed payments do not count.`

Stop: `If an invoice is 30 days past due and the brand has gone quiet, stop applying the recovery assumption to it.`

### Rank 3. Partner Interest Form

₹4,37,641. Budget share ₹35,250. 4 weeks. Kabir Shah. Low confidence (n<20). After-gate note on the figure.

### Rank 4. Creator Network Referrals

₹2,87,195. Budget share ₹70,500. Nisha Rao.

### Rank 5. Warm Partner Introductions

₹2,19,131. Budget share ₹82,250. Riya Kapoor. Historically strongest cash, smallest remaining capacity, so fifth for new rupees.

Kill for 3–5: `Stop adding budget if the next cohort falls to the failure threshold after the minimum sample, or if confirmed cash is still zero.`

### Rejected

Heading `Rejected`. Intro: `A channel with no confirmed cash after 30 or more brands does not get the next rupee. The expected figure is what its own budget produces at the observed win rate.`

- Brand Discovery Email. 91 brands, modelled collection ₹0, budget ₹60,000.
- Brand Leader LinkedIn. 37 brands, modelled collection ₹0, budget ₹45,000.

Why copy: `A channel with no confirmed cash after 30 or more brands does not get the next rupee. The association is not a law, and it is enough to stop scaling this one.`

Kill: `Budget stays at zero unless a partner-confirmed cash deal is actually attributed to it.`

### Held, not scaled

- Past Conversation Revival. Modelled ₹0 on thesis share ₹23,500.
- Vertical outbound test. Modelled ₹4,333 on ₹23,500. `Assumed rates. Not a result.` Owner `Unassigned until the test is designed`. Stop at 30 sends if qualification ≤ failure threshold.

---

## 16. Time Machine `/time`

Kicker `Time machine`. Title `Historical reconstruction`. Lede: `Each date is the end of that calendar day in Asia/Kolkata. Later versions are not consulted. A change on a later date does not rewrite an earlier snapshot.`

Mark chips: 2025-01-15, 2025-02-15, 2025-02-28, 2025-03-15, 2025-03-31, 2025-04-11, 2025-04-20.

Default compare `2025-03-15` vs asOf (workspace 2025-04-20). Line: `Compare {compare} with {asOf}.` plus underline links to other compare dates.

Grouped bars: Collected, Confirmed cash, Invoiced, Outstanding. Keys: earlier colour `#3B6EA5`, later `#172033`.

15 March vs 20 April facts: 15 Mar has 55 qualified, 17 partnerships, ₹15,05,000 combined confirmed, collected ₹8,25,000. O004 (2 April confirmation) is absent on 15 March. 14 March still uses target 40/20.

Left list: `{n} stage or value changes`, kicker `{opened} opened · {gone} not yet in the later book`. First 40 rows `{name}` `{from} → {to} · {fromProposed} → {toProposed}`.

Right: `{n} qualification changes`, kicker `Latest status, not a sum of events`.

---

## 17. FESTRA Intelligence `/intelligence`

Kicker `FESTRA Intelligence`. Title `Analyst`. Lede: `Flash 3.5 is the default. The selected model is called first. If that call fails, the API response is shown and the workspace calculation follows from the snapshot on screen.`

Embeds Copilot with `page` true. Optional `?ask=` auto-sends once.

Workspace answers always use this heading order: Direct answer, Evidence, Calculation, What it means, Next action, Confidence, Sources.

Hard refusals: bank balance from the source pack; causal attendance from an activation; any series the book does not hold. If the user says "the eight negotiating deals" and the count moved, the answer says `The question says 8; the books have {n}`.

Tools must run before a live model states a number. Full tool list in `src/lib/ai/tools.ts` and `docs/HANDOFF.md` section 18.

---

## 18. Settings `/settings`

Kicker `Settings`. Title `Planning assumptions`. Lede: `Stage probabilities, collection rates and cash targets are workspace choices. Changing them updates the forecast and records that an assumption moved. Source rows are not rewritten.`

Chart: Stage probabilities, percentage points. Defaults: Prospecting 15, Contacted 25, Proposal sent 40, Negotiating 55.

`ForecastForm` fields: Collection rate (0-1) 0.8, Outstanding recovery (0-1) 0.7, Coverage floor 2, Weekly outreach capacity 80, Negotiating / Proposal / Contacted / Prospecting probabilities, `Save assumptions`. Then Cash planning target ₹25,00,000, Stretch ₹30,00,000, `Save targets`.

Caption: `Observed collection on the simulated invoices is 81%. The planning rate is not overwritten by that ratio.` (0.8075 rounded.)

Model panel kicker `Server side only`. Dropdown of CHAT_MODELS, `Save`, link `Test the live connection`. Caption: `The same choice sits in the conversation menu. The selected model is called first. Flash 3.5 is the default. If the call fails, the API response is shown and the workspace calculation follows. The key stays on the server.`

Checkpoints: `Source checkpoints hold` plus the full 19-row list (Overview only shows 8). All match on the default book, including Source receipts 0. `Reset demo data` confirms `This restores the source book and the simulated ledger. Workspace edits will be removed.` Disabled when read-only.

---

## 19. Walkthrough `/guide`

Kicker `Walkthrough`. Title `Reviewer sequence`. Lede: `Eight steps on the live operating book. A changed deal is reflected in the next answer. The cash path and the allocation board use the same engine.`

| Step | Title (link) | Body |
| --- | --- | --- |
| 1 | Open the command centre `/` | Read the diagnosis. Qualification and confirmation are not the same problem. |
| 2 | Open Growth Radar `/radar` | The stale negotiations are individual. The idle qualified brands are a group, and the impact is labelled as modelled. |
| 3 | Ask why the cash target is at risk | The answer uses the same snapshot as the page. |
| 4 | Ask which negotiating deals are blocking it | If the count is no longer eight, the answer says the count it found. |
| 5 | Ask what a ₹20,000 shift does | The open book is not counted a second time. |
| 6 | Ask for the follow-up tasks | A card appears. Nothing is created yet. |
| 7 | Approve the card `/tasks` | The task shows up on the board. The dashboard reads the new row. |
| 8 | Ask what reached the bank | The workbook has no receipts. The simulated total is labelled as simulated. |

On the published host, step 7 cannot write.

---

## 20. Strategy PDF and unlisted `/slides`

Nav and Overview link to `/FESTRA-slides.pdf` (copied from `docs/FESTRA-slides.pdf`). Not a desk page.

`/slides` is the print source. `robots: noindex`. Not in the sidebar. Header: `Operating desk` and `Print source for the strategy PDF. Not linked from the desk.`

Print: `@page { size: 13.333in 7.5in; margin: 0; }`. Three sheets, `h-[7.5in] overflow-hidden`. Chrome print pageRanges 1-3.

### Slide 1

Kicker footer: `Vinnay Gupta · Challenge B · Bengaluru · CampusFest 2025`

Headline exact: `₹30 LAKH BEFORE THE FIRST GATE OPENS.`

Body: `The ₹25 lakh base and ₹30 lakh stretch are planning choices for cash collected before the 12 April gate. They are not results, and they are not in the source workbook. The book underneath is a fictional operating history. The market around it is Bengaluru.`

Four facts: Qualified 60 / 55, Partnerships 24 / 28, Confirmed cash ₹20,00,000, Collected simulated ₹16,15,000.

Cash-path paragraph (dynamic from `assemble`). Bengaluru sources paragraph (AISHE, Census, Tracxn, Inc42). Ends: `The buyer exists. A logo on a flex does not make them pay.`

### Slide 2

Headline exact: `STOP BUYING ATTENTION. START BUYING CONVERSION.`

Channel association paragraph. Ranked invest list with kill rules. Rejected sentence. Belkins / Gong / Atradius context, labelled as not this festival.

### Slide 3

Headline exact: `EVERY BET EARNS ITS NEXT RUPEE.`

Wilson / inconclusive. Watch and stop for each invest bet. Box `What this desk will not say`:

- `That ₹30 lakh was collected. It was not.`
- `That a simulated receipt is a bank credit. The workbook has no ledger.`
- `That an activation link raised attendance. The source says it does not establish that.`
- `That a positive reply qualified a brand, or that an email sent is a brand reached.`
- `That festival rate cards from other campuses, in other years, are the price in Bengaluru.`

FICCI-EY and WPP as market context only.

---

## 21. APIs (not pages)

| Method | Path | Behaviour |
| --- | --- | --- |
| POST | `/api/chat` | SSE turn. Body `{ message, conversationId?, model?, filters? }`. |
| GET | `/api/conversations` | List for current actor. Also returns default model. |
| GET | `/api/conversations/[id]` | One thread if `owner_sub` matches. |
| GET | `/api/health` | `{ ok, database, workspace, model, geminiConfigured, sourceCheckpoints }`. |

Health `ok` is source-checkpoint pass, not HTTP liveness.

---

## 22. How numbers are made

Single function: `assemble(world, filters, opts?)`.

- Date = end of that calendar day Asia/Kolkata (`endOfDayMs`).
- Latest brand qualification and opportunity history version with `effective_at` ≤ cutoff.
- Later rows do not leak backward.
- `sourceOnly: true` drops simulated invoices/payments/spend so source checkpoints stay green after ledger/user edits.
- Filters: campaign, industry, owner, stage, support. Scenarios force `EMPTY_FILTERS(asOf)`.
- Joins: `brand_id`. Names are labels.
- Confirmed value is 0 unless latest stage is `partner_confirmed`.
- Open pipeline = prospecting, contacted, proposal_sent, negotiating.
- Weighted open cash = cash open proposed × stage probability.
- Cash path = collected + outstanding×0.70 + uninvoiced contracted×0.80 + weighted open×0.80.
- Attainment = collected / cashTarget. Not the projection.
- Coverage = weighted open / (cashTarget − contracted cash). Floor 2 is an assumption. Book is 1.221×.

Source classes: SOURCE (workbook, never updated), SIMULATED (seeded ledger/budgets/spend/tasks/observations), USER (typed in the desk), ASSUMPTION (probabilities, targets, industry fit, vertical rates).

Workbook ingest: `scripts/ingest-workbook.mjs` → `src/lib/workbook-file.ts`. Spreadsheet is not shipped. Import audit: 180 brands, 270 contacts, 953→950 interactions, 434→433 qualification rows, 58 opportunities, 230→228 history, 6 campaigns, 3 activations (each note says a link does not establish attendance).

Local DB: PGlite `.data/pglite`. Hosted: Postgres via `cursor-app.json`. Writes append USER history and bump `data_version`, which drops the in-memory world.

Published host: `requireWriter()` refuses every book mutation. Chat still runs.

---

## 23. Default assumptions (`src/lib/domain/defaults.ts`)

- Stage probabilities: prospecting 0.15, contacted 0.25, proposal_sent 0.40, negotiating 0.55, partner_confirmed 1, lost 0, withdrawn 0
- Collection 0.80, outstanding recovery 0.70
- Stall days: prospecting 45, contacted 30, proposal_sent 21, negotiating 14
- Coverage floor 2
- Weekly outreach capacity 80
- High-value deal ₹1,00,000
- Score weights as above
- Cash base ₹25,00,000, stretch ₹30,00,000, deadline 2025-04-12

---

## 24. What was built (for an agent that has to explain the work)

1. Ingest Challenge B workbook into a typed world; dedupe identical ids; keep conflicts as errors.
2. Simulate invoices/payments because the pack has no bank. Label every row.
3. `assemble()` as the only metric engine, Kolkata end-of-day, no future leak.
4. Command-centre pages: measure, diagnose, decide, execute. Charts on the same series as the tables. Formal presentation copy.
5. Five bets from the same snapshot as the cash path. Email and LinkedIn rejected (₹0 cash after ≥30 brands).
6. Scenarios that never replay existing open deals as new volume.
7. Five experiments, Wilson interval, human decision stored separately.
8. Gemini with tools on `assemble`, plus deterministic analyst. Approval required before writes.
9. Published book read-only.
10. Chat rebuilt: selected model once, show API error, then workspace answer. Default Flash 3.5 every new session.
11. Strategy slides removed from the nav; three-page PDF with exact headlines and the name Vinnay Gupta.
12. README, interview brief, handoff, this site inventory.

---

## 25. Limits an agent must not paper over

- ₹16,15,000 is simulated. The workbook has no receipts.
- ₹25L / ₹30L are planning assumptions.
- Stage probabilities, recovery, collection, coverage floor, industry fit, vertical rates are choices.
- Campaign attribution is observational.
- Several channels have n < 20. Warm intros n=8. Creator n=19.
- Brand score is not a probability.
- Live Gemini depends on Google. Workspace calculation is the fallback.
- Public unsigned visitors share actor `desk`, so chat history is shared.
- Coverage 1.2× is under the 2× floor.
- After 12 April, four-week acquisition is not pre-gate cash.
- Completing a task does not collect cash.
- Dismissing a radar item does not change the deal.
- Approving a proposal twice is a no-op.

If a page, label, or number in this file disagrees with a live render after a user edit, the live `assemble()` snapshot wins. This document is the default 20 April 2025 book plus the static copy of the UI.
