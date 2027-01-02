# 04 · Screens — Accounts: the data contract

What this covers: every read, write and rule the new Accounts app (`src/apps/accounts`, `src/core/accounts`) uses, on the same database as the old `accounts.html`.
Date: 2026-12-28
Status: §1 is fixed: migration 0197 and the app are both built to it. Change a name here first, then in both. The rest is read from the code.

Read with: [`02-money.md`](02-money.md), [`05-data.md`](05-data.md), [`06-offline-sync-push.md`](06-offline-sync-push.md), `docs/decision-rights.md`, `docs/audit/accounts/handover.md` (the hand-offs, §4 the list for 0197, §6 Kevin's answers), `docs/audit/accounts/flow.md`, `docs/canvas/accounts-agent/`.

## 1. The money writes (migration 0197)

Every function: first argument `p_shop_id uuid`; last argument `p_key text default null`, one per slide, made on the phone. The same key again returns the first answer with `"again": true` and books nothing. Returns `jsonb`. Errors are plain English sentences a person can read. A closed day refuses every write dated on it, whoever makes it. Every write leaves its line with `ow_log`. Accounts are `cash`, `momo`, `bank`.

| App's name | Function | Arguments after the shop | Books |
|---|---|---|---|
| `takePayment` | `receive_payment` | as 0169, and `p_over` may be 'change_picks': what the ticked bills do not take is handed back, and an older balance is left alone unless it was ticked (0). The app sends it for change on ticked bills; plain 'change' stays as the old Sales app uses it (the rest goes on the older balance first) | money in, on the bills it pays |
| (Sales) | `counter_sale` | as 0155 | money in and the sale |
| `correct` | `ow_correct_payment` | as 0165, then `p_ref text default null`, `p_ask uuid default null`. With `p_order_id` null, `p_payment_id` is a receipt that has no bill yet; with `p_to_deposit` it goes on the account of the customer the ask names | one payment moved or changed; the ask closed "Corrected" |
| `keepAsk` | `keep_payment_ask` | `p_ask uuid`, `p_why text default null` | nothing: the ask closed "Kept as it was" ("Still owed" for already paid) |
| `settleOver` | `ow_settle_over` | as 0165, then `p_ask uuid default null` | change out, or a deposit; the ask closed |
| `billSent` | `mark_sent` | `p_kind text` ('bill', 'statement'), `p_id text` (order id, or customer id) | no money: the one record that it went, seen by Sales too |
| (Sales) `statementSent` | `mark_sent` | `p_kind` 'statement', `p_id` the customer, with a key | the same record, when Sales sends a statement on WhatsApp (review step 9: one job, one write). Recorded only once the message has gone; a record that fails says "not recorded" and does not unsend it |
| `giveRefund` | `pay_refund` | `p_refund uuid`, `p_account text` | money out when it leaves; the due mark cleared |
| `giveCash` | `give_trip_cash` | `p_ask uuid`, `p_amount numeric`, `p_account text default 'cash'` | drawer to With Denis. Not spent, so no money out |
| `countTrip` | `trip_cash_count` | `p_trip_ids text[]`, `p_counted numeric`, `p_pay_back boolean default false` | what he paid per stop; the change back; any gap; with `p_pay_back`, what we owe him, paid from Cash |
| `recordBill` | `record_bill` | `p_bill jsonb` {supplierId, deliveryId?, differenceId?, number?, lines [{productId, name, qty, unit, price}], total, due, owesUs} | the bill (or what they owe us). No money moves |
| `payBills` | `pay_bills` | `p_lines jsonb` [{kind: supplier·consignor·bonus·rent·wages·loan, id, amount, account}] | money out for every line, all or none |
| `settleAgent` | `settle_agent` | `p_agent_id text`, `p_orders bigint[]`, `p_account text`, `p_counted numeric` | money in for the orders ticked |
| `book` | `book_money` | `p_kind text` ('cost', 'income', 'owner_in', 'owner_out', 'loan_in', 'asset_bought', 'asset_sold', 'move'), `p_amount numeric`, `p_account text`, `p_to text default null` (a move), `p_row jsonb default '{}'` (category, note, lender, months, rate, asset name, years, asset id, photo) | that line, both lines, or none |
| `dayOff` | `mark_day_off` | `p_person text`, `p_day date`, `p_pay text` ('full', 'half', 'none') | no money: the month's wage, on a 30-day month |
| `closeDay` | `close_day` | `p_day date`, `p_counts jsonb` {cash, momo, bank} | the counts, any gap, and the close, together. The server works out the gap |
| `openDay` | `open_day_again` | `p_day date` | the close undone; the gap line it booked reversed |
| `openingBalance` | `set_opening_money` | `p_day date`, `p_counts jsonb` | the first day's opening figures, before any line exists |

A refund that is due is a row in `refunds_due` (id, shop_id, customer_id, order_id, amount, why 'voided'·'cancelled'·'credit note', due_at, paid_at, paid_by, account). `void_invoice`, the cancel and `raise_credit_note` write it and book no money out.

Asks to Ruth (`ask_credit_limit`, the void and return asks, a promise) keep today's writes (§3).

## 2. What is read

Built in `src/core/accounts/supabase/read.ts` (the rows) and `rows.ts`, `trips.ts` (the app's shapes, `types.ts AccountsBooks`). As accounts.html `loadAll` :1480: keyset pages of 1,000 (`selectAll` :1385). A table this database never got reads as empty; no signal keeps the last books on screen.

**Let in**: accounts, owner, admin, manager (:2305). **Read again**: every 90 s while the app is on screen (:1462), after every write, and when signal comes back.

| Table | How much | For |
|---|---|---|
| `customers`, `customer_debt_log` | all | who owes, the limit, last paid, opening balance |
| `products`, `prices`, `suppliers`, `staff`, `shop_members`, `agents` | all | names, a delivery's cost, terms, wages, who did it |
| `saved_quotes` | all | orders and bills (the shared `Order`, `src/core/supabase/rows.ts`) |
| `cash_txns` | dated in the last 150 days (:1487); test payments left out (:1567) | the book |
| `cash_days` | all, by `date` | counts and closes |
| `purchase_invoices` | all | bills to pay, bills paid, what suppliers owe us |
| `statements_sent`, `payment_promises` | all | what was sent, promises |
| `app_settings.presets` | one | hold days, shop settings |
| `dues`, `loans`, `fixed_assets`, `rent_agreements` | all | wages, rent, loans, assets |
| `agent_commission_claims` | all | bonuses asked |
| `collection_trips` | 60 days | the stops paid on a trip, yard counts |
| `buyer_handoffs`, `for_role = 'accounts'` | open, and trip cash done in 30 days (:1441) | cash asked, given, handed in; a supplier's paper |
| `store_asks`, extra and accepted | 30 days | an extra Ruth took: a bill to record |
| `invoice_asks` / `payment_asks`, `customer_asks` | 120 days / 60 days | asks to Ruth, asks from Sales |
| `refunds_due` | all | refunds to give. **Not there: 0197 is not in**, and `books.keyed` is false |
| `supplier_questions`, `task = 'bill.record'` | open, or answered today | what a supplier says is not right (0199). Not there yet: none, and nothing on screen changes |

**Not read**: anything of the old app's reports (the console's work), quotes for prices, stock.

## 3. What each write does before 0197 is live

After 0197 every write calls its §1 function with the slide's key. Until then (the function answers "not found"), the present function does it **only where it books the same thing**; anything else is refused with the code `needs-0197` and "*Moving money* comes with the next update (0197). Use the old app until then". Nothing in the app writes a money row itself. Built in `supabase/write.ts` and `paying.ts`.

| Write | Before 0197 | Source |
|---|---|---|
| `takePayment` | `receive_payment` (0169), no key | :1906 |
| `correct` | on a bill: `ow_correct_payment` (0165), then the ask decided `done`. On no bill: refused | :6222 |
| `keepAsk` | `decide_payment_ask` `declined` | 0165 |
| `settleOver` | `ow_settle_over`, then the ask decided | 0165 |
| `billSent` | a bill: `invoiceSends` on the order (:1888); a statement: a `statements_sent` row (:1335) | |
| `giveCash` | the sum asked, from Cash: the hand-off marked done. Another sum or account: refused | :2710 |
| `countTrip` | `trip_cash_count`. With paying back: refused. No trip behind the cash: `buyer_cash_back`; own money: `buyer_payback` (0154), **both before and after 0197** | :6631 |
| `payBills` | only wages and rent, all from one account: `pay_dues` (0141). Else refused | :6807 |
| `giveRefund`, `recordBill`, `settleAgent`, `book`, `dayOff`, `closeDay`, `openDay`, `openingBalance` | refused | |
| `askLimit` · `askBill` · `promise` | `ask_credit_limit` · an `invoice_asks` row · a `payment_promises` row. **Same after 0197**: no money moves | shared `src/core/supabase/write.ts` |
| `correctBill` | `correct_bill` (**0202**, not 0197), with a key. Not there: refused, "Correcting a bill comes with the next update" | `supabase/questions.ts` |
| `keepQuestion` | `answer_supplier_question(id, false)` (0199). No key: said again it changes nothing; if someone answered Corrected, it is refused | same |

**No answer.** Today's functions take no key, so a slide with no answer may have booked. The app never sends it again by itself: it is refused `OWUNSURE`, "No answer came back. Look in the Cash book before you try again". With 0197 the same key is sent again and books once.

**With no signal.** A write is kept on the phone ("Not sent yet · Kept on this phone") and sent once when signal is back, slides too. Only while `books.keyed` is true: before 0197 a slide with no signal is refused ("needs signal"). The close is never kept behind a refused write (`OWKEPT`).

**A key** belongs to one slide and what it holds (`keys.ts scopeOf`): the same figures slid again within ten minutes use the same key, other figures a new one.

## 4. Pushes and where they open

`src/apps/accounts/shell/pushes.ts`. An item that is already done opens the page under it.

| Push | Opens |
|---|---|
| `trip.cash.ask` | `today/give` |
| `trip.cash`, `trip.own_money` | `today/trip` (the count) |
| `refund.due` | `today/refund` |
| `credit_note.raised`, `credit.limit.ask.decided`, `invoice.ask.decided`, `invoice.voided` | `owed/one`, that customer |
| `delivery.checked`, `store.ask.decided`, `trip.difference.decided` | `bills/supplier`, the bill to record |
| `supplier.question` | the bill, open to be put right (`bills/supplier`, `question`); what can't be put right here: `today` |
| `bill.paper` | `bills/new` |
| `agent.bonus.asked`, `pay.due`, `bill.due` | `bills` |
| `day.open` | `cash/close`, that day |
| `payment.taken`, `payment.ask`, `order.invoiced`, `agent.cash.coming`, `trip.cash.withdrawn`, `team.nudge`, any other | `today` |

## 5. The rules, one place each

All in `src/core/accounts/`. "Old" is the accounts.html line; **Changed** says what the canvas or `handover.md` changes.

**5.1 In hand** (`hand.ts handOn`). Cash + Mobile + Bank + shop cash with the Buyer. Money given for a trip has not left the shop; it is "With Denis" until counted. Old :1654 took it out of cash. **Changed** (D9).

**5.2 A day's money** (`hand.ts`). Opening = set by hand, else the last count plus the cash that was out then, else the book carried on (:1620–1645). **In** = customers' money: counter sales, payments, an agent's cash (D20). Loans, assets sold, other income and the owner's money have their own row in the day's sums; the head, You and the Cash book say all money in as one "in" (`allIn`), so in, out and In hand agree (2 Jan 2027, LINEUP G2-1). **Out** = everything that leaves, without moves between accounts and without the count's gap. Old :1609 counted all money in as In. **Changed.**

**5.3 The count and the close** (`count.ts`). Count − book, for each account; the book for Cash is the drawer, never short for cash with the Buyer. The server books the gap line (:1722) and the close (:1712) together. Words: Agrees · 5,000 short · 3,000 over; two gaps that cancel read "10,000 apart". Behind the gap: a line, a refund or an ask for exactly that sum, else "None found". A day that is not closed waits on Today first. To bank: leave 200,000, take whole 100,000s (Q8).

**5.4 The book** (`book.ts`). Newest first; a move is one row, not two; a trip is one row. A transaction ID is used once in an account ("Already in: Ggaba, 08:55").

**5.5 Who owes** (`owed.ts`, on the shared `src/core/owing.ts`). Oldest bill first; past the hold (21 days, or the shop's own) is late. Bands 0–7 · 8–21 · 22–30 · 30+. Old bands :1745 were 0–30 · 31–60 · 61–90 · 90+. **Changed.** Limits to ask for: the next 500,000, the next million, a million more.

**5.6 A payment to its bill** (`match.ts`). The bill the ask names; else the only bill for exactly that sum; else the only one it fits; else Esther picks. Sales writes `orderId` and `method`, the old apps `quoteId` and `account`: both are read (D1, D7).

**5.7 To pay** (`pay.ts`). Suppliers' bills, goods left with us, bonuses asked, rent, loans and wages, due up to the end of the month. Due day: the bill's own, else its day plus the supplier's terms (:4409). Ticked: due today or before. From: the account it was last paid from, else Bank; a bonus, Cash. Short = to pay − in hand. A bill with no due day shows "No date", last, never ticked. Goods left with us: what sold less what was paid (:4985–5069). What a supplier owes us comes off their next bill.

**5.8 Wages** (`wages.ts`). A month is 30 days (:4434). Half pay takes half a day off the wage, no pay a whole one. Once a month's figure was set by hand, that figure holds.

**5.9 Needs you** (`needs.ts`). In this order: a day not closed · cash asked · cash back · what a supplier says is not right · a refund · receipts with no bill · asks from Sales · an agent's cash · a bill to record · bills, then statements, to send. A bill not sent stays for 14 days, **while it still owes**: a bill paid in full or emptied by a credit note is not a job (the line-up, Ac-10, 1 Jan 2027, Kevin: less bureaucracy); a statement is due when they owe and had none in 30 (:1780).

**5.10 The + kinds** (`kinds.ts`). A tile books under the old app's category, so the owner's report still adds up: Fuel · Transport · Casual Labour · Airtime · Utilities (Power, water) · Other Expense · Equipment purchase · Capital Withdrawal · Loan Received · Asset Sale · Other Income · Owner Investment · Account Transfer.

**5.11 A loan** (`loan.ts`, :4745–4880). The next instalment and what is left, from the loan's own terms.

**5.12 Not right** (`question.ts`; Kevin approved the drawings 29 Dec 2026, `docs/canvas/supplier-shop-side/`). The row says who, the bill's total, "Bill 2207 · How many?" and "Their app · 15:01". Two answers, the ones Sales' asks have: **Correct** and **Leave it** (they read "Corrected", "Kept as it was"), each with the 10 s Undo every tap has.
- **Correct** opens the bill: the counts for *how many*, the price each for *price* and *how much*, the day for *pay day*. Every line of the bill can be changed. "We owe" follows. The button is "Leave it" until something changes, then "Correct to 72"; two lines changed, the new total. Only what changed is sent, and the supplier is answered in the same write.
- **Only a bill recorded by hand.** One an order raised says "Follows order #0550": it is put right on the order. A bill never comes to less than is paid on it.
- **Leave it, or call them**, for the rest: an item, what was taken off, goods left with us, and a payment. Accounts has no write that corrects or takes back a payment to a supplier (`correct` is for customers' money).

## 6. Where the sources disagree, and what was built

None was picked silently; each is Kevin's to change.

| # | Disagreement | Built |
|---|---|---|
| 1 | Ageing: old 0–30, 31–60, 61–90, 90+; canvas bands around the 21-day hold | the canvas |
| 2 | "In": old, every shilling in; canvas, customers' money | the canvas; the rest in its own row |
| 3 | What a customer owes: the stored `customers.debt`, or their open bills (`owing.ts`) | `owing.ts`, as Sales and the Manager |
| 4 | "Out" at 18:12: `day.py` counts the 5,000 gap, the Cash board does not | not in Out; its own line |
| 5 | "Short": Bills measures against all in hand, Wages against Bank alone | each as drawn |
| 6 | The account a bill is paid from: old, Cash; canvas, a different one each | the one last used, else Bank (a bonus, Cash) |
| 7 | Old categories Power and Water, and Utilities | one tile, "Utilities"; old lines keep their word |
| 8 | Closing with cash still with the Buyer: old, short; canvas, shown and not short | the canvas |
| 9 | Slides with no signal: Sourcing never keeps one; the Accounts canvas keeps them | kept, once 0197's keys are in |
| 10 | A bill's name: a number (#0533) or a day (Mon 14 Sep) | a day once it is over 2 days old, as drawn; the number under it |
| 11 | An ask that names a bill: `owing.ts` shows that bill "being checked"; the board shows it on Lubowa and not on Ggaba | `owing.ts` |
| 12 | Bills with no due day: not drawn | last in Later, "No date" |

## 7. Open questions

| # | Question | Built as |
|---|---|---|
| 1 | The sample shop: #0553 is Ggaba here and on the Buyer's, Kato on Sales'; #0546 is Mukono here and on the Manager's, Lubowa on the Store's | as this canvas; `docs/canvas-cast.md` should settle it |
| 2 | Figures older than 150 days need totals from the server (D26) | not shown |
| 3 | `buyer_cash_back` and `buyer_payback` (0154) take no key | kept: each closes its hand-off, so a second one is refused |
| 4 | `record_bill` closes the Buyer's paper only when it names a trip | the app closes any other paper after the bill is recorded |
| 5 | A day opened again keeps its old count, and the next day opens on it until it is closed again | as 0197 does it |
| 6 | Closes from before 0197 kept the drawer only: cash that was with the Buyer then is in no later figure | as 0197 does it |
| 7 | A payment with no bill ticked, from a customer who also has an opening balance: `core/money.ts splitPayment` walks the opening balance by its day, `receive_payment` pays the bills first and the opening balance last | the server's rule, as written in [02](02-money.md) (`owed.ts payOrder`), on the screen too |
