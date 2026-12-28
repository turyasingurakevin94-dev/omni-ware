# 04 · Screens — Accounts: the data contract

What this covers: every read, write and rule the new Accounts app (`src/apps/accounts`, `src/core/accounts`) uses, on the same database as the old `accounts.html`.
Date: 2026-12-28
Status: §1 is fixed: migration 0196 and the app are both built to it. Change a name here first, then in both. The rest is read from the code.

Read with: [`02-money.md`](02-money.md), [`05-data.md`](05-data.md), [`06-offline-sync-push.md`](06-offline-sync-push.md), `docs/decision-rights.md`, `docs/audit/accounts/handover.md` (the hand-offs, §4 the list for 0196, §6 Kevin's answers), `docs/audit/accounts/flow.md`, `docs/canvas/accounts-agent/`.

## 1. The money writes (migration 0196)

Every function: first argument `p_shop_id uuid`; last argument `p_key text default null`, one per slide, made on the phone. The same key again returns the first answer with `"again": true` and books nothing. Returns `jsonb`. Errors are plain English sentences a person can read. A closed day refuses every write dated on it, whoever makes it. Every write leaves its line with `ow_log`. Accounts are `cash`, `momo`, `bank`.

| App's name | Function | Arguments after the shop | Books |
|---|---|---|---|
| `takePayment` | `receive_payment` | as 0169 | money in, on the bills it pays |
| (Sales) | `counter_sale` | as 0155 | money in and the sale |
| `correct` | `ow_correct_payment` | as 0165, then `p_ref text default null`, `p_ask uuid default null`. With `p_order_id` null, `p_payment_id` is a receipt that has no bill yet | one payment moved or changed; the ask closed "Corrected" |
| `keepAsk` | `keep_payment_ask` | `p_ask uuid`, `p_why text default null` | nothing: the ask closed "Kept as it was" ("Still owed" for already paid) |
| `settleOver` | `ow_settle_over` | as 0165, then `p_ask uuid default null` | change out, or a deposit; the ask closed |
| `billSent` | `mark_sent` | `p_kind text` ('bill', 'statement'), `p_id text` (order id, or customer id) | no money: the one record that it went, seen by Sales too |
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
