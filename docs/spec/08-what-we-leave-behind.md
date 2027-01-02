# 08 — What we leave behind

Written 29 Dec 2026, for step 5 of the whole-project review (`docs/review-2026-12-29.md`). It is the check
before `old/` is deleted: what each old role app could do that its new app does not, and why that is fine,
or who must decide.

Kevin left the choices to this session ("choose for me", 29 Dec 2026). The rule used:

- A job the new app does another way is **covered**.
- A view or a nicety (a chart, a filter, a sound, a celebration) is **dropped**.
- A job that changes money, stock or the books and has no new home is **never dropped here**. It goes in
  the short list at the end, for Kevin.

## How each app was checked

| Old app | Lines | Checked how | Source |
|---|---|---|---|
| Manager | 6,483 | Every page, sheet and act, one by one, against the new code | `docs/audit/manager/OLD-APP-COVERAGE.md` (12 Nov, Kevin's decision 24 Dec) |
| Accounts | 7,039 | All 44 pages and sheets, and all 16 database functions and 21 direct table writes, against the new routes and writes | `docs/audit/accounts/flow.md` (39 jobs), `docs/spec/04-screens-accounts-data.md` §2, this session |
| Owner | 4,333 | All 12 pages and 30 acts against the new routes | `docs/spec/04-screens-owner-data.md` §9, `docs/audit/owner/flow.md`, this session |
| Sales | 11,252 | All 14 kinds of write against the new code; views from the approved boards | `docs/audit/sales/BUILD-2026-10-28.md` §5, three audit rounds, this session |
| Sourcing | 9,704 | The rules and the differences, from the redesign's own lists | `docs/spec/04-screens-sourcing-data.md` §4e, §6 |
| Supplier | 1,663 | The redesign's own list | `docs/audit/supplier/flow.md` |
| Buyer, Store | gone | Their old pages were deleted earlier; the Buyer's five known gaps are below | `docs/review-2026-12-29.md` BUY-3 to BUY-7 |

A list of database calls alone is not enough. The old Accounts calls `buy_asset`, `receive_loan`,
`repay_loan` and `dispose_asset`; the new one books the same money through `book_money` and `pay_bills`
(0197). So every row below was read as a job, not matched as a name.

## Accounts

**Covered** (the 39 jobs of `flow.md`, each with its one write): take a payment, match and correct one,
paid over, a balance being checked, send a bill and a statement, a cost, other income, a move between
accounts, pay a supplier, record a bill and a supplier credit, a bonus, an agent's cash, goods left with
us, wages and rent, a day off, a loan in and paid back, an asset bought and sold, a trip's cash counted
and given, a promise, asking the Manager to void or credit a bill, the close, a missed day, opening a day
again, the opening balance.

| Left behind | Old code | Why |
|---|---|---|
| The position page as a stop on the way to payroll, loans and assets | `PAGE.position` | `flow.md` "Taken away" |
| The Done page after a payment; "Doesn't match" beside "Due"; the preselected loan | `PAGE.paid` and others | `flow.md` "Taken away" |
| The own-money page and the paper-bill page from the Buyer | `PAGE.payback`, `hophoto` | Accounts Q2 and Q3, approved 28 Dec: the count says what to pay back; receipt photos are not promised |
| Reports (profit, what we own, cash flow) inside the app | `PAGE.reports`, `SHEET.reppick` | `flow.md`: they belong to the console; You keeps one link |
| The owner's picture of the day; "who we owe" as a picture | `PAGE.share`, `SHEET.pic` | `flow.md`: the close is in the owner's log. "Who owes" still goes to Sales |
| A statement for a hand-picked period | `PAGE.range` | The statement is sent as it stands; no source asks for a period |
| A backup file saved from the phone | `ACT.backup` | Owner spec §9: backup and restore run on the desk |
| Big text and sound, switch shop, task codes on You | `ACT.pref`, `ACT.switchshop` | Settings nobody changes (`flow.md`) |

## Owner

**Covered**: the log and one entry, step in, the team and a role, hiring, the shop's policy numbers
(markup, prices a day, the evening summary's hour), the receipt's lines and the aisles, each in `log/*`,
`team/*`, `today/*`.

| Left behind | Old code | Why |
|---|---|---|
| Units, places and money words | `PAGE.words` | Owner spec §9 (Kevin, 29 Dec): no role app reads them |
| Save a backup, restore, clear all data | `PAGE.backup` | Owner spec §9: on the desk |
| Charts and reports | — | `flow.md`: the console has them; Today has one link |
| Connecting MTN MoMo (the keys, the one-time set-up) | `PAGE.momo`, `ACT.mtnprovision` | A one-time job with secret keys: it stays on the console, which still has it (`mtn-provision-apiuser`). Not to be removed in review step 7 |
| The thermal printer's switches (print when money comes in) | `PAGE.receipt`, `ACT.autoprint` | The desk prints; the app sets the receipt's words only |

## Manager

Kevin decided on 24 Dec: "Keep decision jobs only". The five kept jobs are built (customer details,
markups, move an order on, give a trip to another buyer, an opening balance by hand). Dropped, with that
decision as the source: taking a payment, "ask Accounts to check a balance", searching a customer who owes
nothing, "Invoice now", the counter sale's second yes at cost, and views V1 to V9 (the team's day,
Delivered by day, No seller, Money's filters, ended goals, below-cost and given-away lists, ask the owner
for a login, big text, sound, switch shop, choose your staff card, the goal-reached screen).

Checked again this session: the refund account on a void (L6) now follows how the bill was paid, and since
0197 the refund itself is Accounts' to give, from the account it picks. Not a gap any more.

## Sales

**Covered**: every write the old page made has a home in the new code: a new order, a counter sale, a
payment, a promise, asks to correct a payment or a bill, an ask to cancel, a new customer, an ask to
Sourcing, the chats and their notes, a statement on WhatsApp.

Dropped, as the approved boards have it (`BUILD-2026-10-28.md` §5, "dropped unless Kevin says keep"):

- **Sell**: "due for their usual" rings, goes-with chips, the shelf and bought-in bar, the "+N" total
  change, the DRAFT stamp, confetti, the goal ring and stage tracker on Placed, "Next sale", aisle filters,
  "usually pays".
- **Counter**: the hour bars, "more from the shelf", the price ladder, SOLD › PAID › INVOICED, "Next counter sale".
- **Orders**: per-stage bars, Checking sub-groups, the Tell button on rows, the line-state strip, time-limit
  chips, who collects each line, the goods, charges and credit split, the photo shown large.
- **Customers**: the age bar, area chips, over-limit colouring, the rhythm chip.
- Matching a charge to an order by customer, amount and day (`ROUND-3.md`): not built on purpose; the
  balance is the truth (0165).

## Sourcing

Left in the old app only (`04-screens-sourcing-data.md` §4e): the go or no-go score, stage limits and
lateness, catalogue evidence and hunts from the catalogue, "a quote holds 7 days", the piece ladder, the
next-jobs scoring. The canvas decides with one tap and shows no margin. The seven places the new data
layer differs on purpose are in §6 of that file.

## Supplier

Dropped (`docs/audit/supplier/flow.md`): insights, partnership scores, quiet hours, the notification grid,
the Luganda switch that did nothing. Typing nine digits and a PIN became the invite link.

## Buyer

| # | What | Decision |
|---|---|---|
| BUY-3 | No own-money page | Left out: Accounts' count says what to pay back (Accounts Q2) |
| BUY-4 | No paper-bill hand-off to Accounts | Left out: receipt photos are not promised (Accounts Q3) |
| BUY-5 | A price answer that could not update the price list said nothing | **Fixed here**: "Price list not updated" in a toast, as the old app said it. The answer on the order still stands (`test/buyer-list-missed.test.js`) |
| BUY-6 | A stop is never voided as "Cancelled", so `trip.cancelled` never goes | Left out: nobody waits on it; the Store sees the trip as it stands |
| BUY-7 | An agent with no payment term counts as prepay in the app but not in one server check | **Not a gap**: `agents.payment_term` is `not null default 'prepay'` (0012), so no agent has no term, and both rules give the same answer |

## For Kevin: books jobs with no new home

Only one was found.

| # | What the old app did | Old code | What it would take | Suggested |
|---|---|---|---|---|
| K1 | **An asset thrown away or stolen**: off the books with no money in, the loss shown | `PAGE.assets`, `ACT.assethow` ('gone', 'stolen'), `dispose_asset` | The new "Asset sold" needs an amount above 0. A choice on that sheet ("Sold · Thrown away · Stolen"), drawn first; `book_money` takes `asset_sold` but refuses an amount of 0 (0197), so it needs a small database change too | Add it when the first asset is lost; until then the console's Assets screen can do it. That screen must stay until this is built (review step 7) |

| K2 | **Set up or change a rent agreement** (who the landlord is, how much, which day) | console, Payroll & rent | No phone app writes `rent_agreements`; Accounts reads it and pays what falls due | Keep the console's Payroll & rent screen until the Owner app's set-up takes it (it would be drawn first) |
| K3 | **See signed-in devices and sign one out** | console, Staff | Review Ask 9; no phone app has it | Keep the console's Staff screen until the Owner app takes it |

Nothing else that moves money or stock was found without a home. `old/` can go.

## The console (review step 7)

Switched off in the console on 29 Dec 2026, because a phone app fully covers each and writes through a
database function: New quote (Sales); Sourcing, Suppliers, Price registry (Sourcing); Cash book,
Consignment (Accounts); Worker view (Store). The sales desk mode went with them: a Sales login is sent to the
Sales app, a yard login to the Store app. The screens are hidden and refused, not yet deleted
(`RETIRED_TABS` in `index.html`; `test/console-retired-screens.test.js`).

**Deleting a staff member ends their sign-in** (Kevin, 30 Dec 2026): the console's Delete on the Staff screen took the person off the staff list and left their membership, so they could still open their app. It now removes their membership of this shop too (`endStaffLogin` in `index.html`): never an owner's or an admin's, never your own, never one another staff record still uses. No database change: an owner or admin may already remove a membership. `test/staff-delete-ends-login.test.js`.

**Products is back on** (Kevin, 30 Dec 2026): it was switched off with the others, then switched back on so a new shop's starting catalogue can be loaded in bulk at a desk. One item at a time is still the Sourcing app's job.

**Reports only** (review step 8; Kevin, 29 Dec 2026): Order tracking, Invoices, Customers, Debtors, Creditors
and Inventory. A save made from one of them that would change orders, money, debts, stock or prices is refused
whole, says which app does the job, and reads the books back (`REPORT_TABS`, `reportOnlyHolds` in `index.html`;
`test/console-report-screens.test.js`). What those screens send through a database function still goes
(`invoice_order`, `receive_payment`, `ow_correct_payment`, a customer's portal account). Their action buttons
are still drawn; taking them off the screens is a drawing for Kevin first.

Kevin, 29 Dec 2026: K1, K2 and K3 are **not now**, so Payroll & rent, Assets & loans and Staff keep saving as
they did. That is what is left of whole-row saving in the console.

**Paying left those two screens on 2 Jan 2027** (LINEUP Co-7): Accounts pays wages, rent and loans. What they still save is set-up: a rent
agreement, days missed, an asset bought or gone, a loan's terms, and a month or repayment from before the shop used the app.

Still in the console, on purpose: Payroll & rent (K2), Assets & loans (K1), Staff (K3), connecting MTN MoMo,
backup, restore and clear all data, and every report and forecast. **The AI manager and the chat assistant are gone** (Kevin, 2 Jan 2027: "i want to remove the ai manager"). The jobs the review's Asks
1 to 9 name (un-invoice, a customer's portal account, follow-ups and broadcasts, agents' invites and terms,
"what goes with what", the photo library, clearance prices, buy orders) also stay where they are: moving
any of them to a phone app is a new screen there, which waits for Kevin. The last AI button, the reply drafts on Messages, went the same day ("remove"), with its server function and its library: the app calls no AI at all.
