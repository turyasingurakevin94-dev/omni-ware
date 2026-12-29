# What reaches the owner's log (`decision_log`)

Read from the code only (migrations up to 0200, `src/`, the apps). The live database was not opened. No test was run.
`0197:397` = `supabase/migrations/0197_*.sql` line 397, always the last definition of that function. `M:` = `src/core/manager/supabase/`, `A:` = `src/core/accounts/supabase/`, `S:` = `src/core/sourcing/supabase/`.
Amt / Bef / Aft = does the line fill `amount` / `before` / `after`. `{x}` = a placeholder. "—" = no.

**The table.** `decision_log` 0119:188, columns widened 0123:626, `steps_in` 0127:107. A member adds only their own line, for a task they hold (0123:647). Admins read all; a role reads its own lines, or all with `finance.see` (0123:644). No update or delete policy.
**The writers.** Server: `ow_log` 0119:206, `manager_log_decision` 0122:139, `ow_money_log` 0197:160, `ow_accounts_log` 0141:26 (takes no before), `ow_sourcing_log` 0145:29 (takes no amount), `owner_log` 0127:112 (takes no amount). Phones: `logLine` M:write.ts:58, `logIt` S:write.ts:30, `log` A:write.ts:47, `logOwner` owner.html:3326: these write after the act, as a second request, so a lost signal loses the line and the act stands.
**Nothing is written by** `index.html` (console), `agent.html`, `next/*`, the Buyer and Store sources, or any edge function.

---

## 1. TABLE A: every kind of line written today

### Manager

| Task | Exact words | Written at | Amt | Bef | Aft | Ref | Push the same act sends |
|---|---|---|---|---|---|---|---|
| credit.set (limit, terms) | `Credit for {name}: limit {n\|none}, terms {d} days\|none` | trigger 0122:199; new customer 0122:183 | limit | yes | yes | customers/id | none from the database; the Manager app calls `tell_customer_change` (0158:114): `customer.changed` to the salesperson who last sold, `{customer} changed` / `{who}: {what}` |
| credit.set (asked, refused) | `Kept {customer} on cash: declined {asker}'s ask for {amt} — {note}` | 0184:1228 | yes | status | status, note | customer_asks/id | `credit.limit.ask.decided` to the asker, 0184:1258: `{who} kept {customer} on cash` / `{note\|Cash only.}`. A yes writes the row above and pushes `{who} set {customer}'s limit` / `Limit {x} · {d} days.` |
| credit.set (hold line) | `Credit hold line set to {d} days` | 0122:343 | — | yes | yes | app_settings/key creditHold | none |
| markup.set (shop) | `Shop's default markup changed` | 0122:342 | — | yes | yes | app_settings/key defaultMarkup | none |
| markup.set (product) | `Markup changed on {product}` | 0122:414 | — | yes | yes | products/id | none |
| team.limits | `Time limits for each order stage changed` | 0122:344 | — | yes | yes | app_settings/key orderStageLimits | none |
| price.approve (app) | `Approved\|Set {item} at {v} for {client}` | M:write.ts:143 | yes | yes | yes | saved_quotes/id | `price.decided` to the salesperson only when the price moved, 0184:593: `{who} set a new price` / `{client} — {item} is now {x} each. Tell them.` |
| price.approve (push button) | `Approved\|Set {item} at {price} for {client}` | 0184:437 | price × qty | yes | yes | saved_quotes/id + via push | same |
| price.approve (cost typed in) | `{item}: cost {c} (the Manager's), at {p} for {client}` | M:write.ts:158 | price × qty | yes | yes | saved_quotes/id | same |
| price.approve (given away) | `{client} #{id}: {n} given away ({why})` | M:write.ts:196 | cost of what was given | — | yes | saved_quotes/id | — |
| credit.release (app) | `On credit\|Cash first: {client}` | M:write.ts:123 | order total | — | yes | saved_quotes/id | `credit.decided` to the salesperson, 0184:1396: `On credit · #{id}` / `Cash first · #{id}` |
| credit.release (push button) | `Let {client} go on credit: would owe {x}` | 0184:449 | would owe | yes | yes | saved_quotes/id | same |
| pick.settle (app) | `Billed the full quantity\|what went on {client}` | M:write.ts:220 | yes | if settled before | yes | saved_quotes/id | `pick.settled` to the packer and the salesperson, 0183:502/505: `{who} settled #{id}'s short` / `{short} — bill what went\|bill the full quantity.` |
| pick.settle (push button) | `Billed what went on {client}` | 0184:459 | yes | short lines | yes | saved_quotes/id | same |
| invoice.make | `Invoiced INV-{id} for {client}` | 0119:1002 | total | yes | yes | saved_quotes/id | `order.invoiced`: Accounts 0197:2713 `Bill to send · #{id} · {client} {total}`; salesperson 0197:2716 `Your order is invoiced` |
| invoice.make (automatic) | `Invoiced INV-{id} for {client}, 24 hours after delivery` | 0184:961, role `auto`, name `The 24-hour run` | total | yes | yes | saved_quotes/id | same two |
| invoice.void (order) | `Voided order #{id} for {client}` | 0122:248 (patched 0177:80-103) | — | yes | yes | saved_quotes/id | `invoice.voided` to Accounts 0197:2771 and the salesperson 0197:2773: `Voided · #{id}` / `{client} · {total} — {who}: {why}. · refund {amt} due\|kept as a deposit` |
| invoice.void (money on it) | `Voided #{id} for {client} with {amt} paid: to refund\|kept as {name}'s deposit` | 0197:1304 | yes | paid, debt | voidMoney, debt | saved_quotes/id | also `refund.due` to payment.edit 0197:1171 `Refund {amt} · {customer} · #{id} voided` |
| invoice.void (supplier bills) | `Voided {n} supplier bill(s) raised by order #{id}; kept {k} with money paid` | 0169:533 | total | ids | ids | purchase_invoices/quote_id | — |
| invoice.void (goods back) | `Put back on the shelf from a void: {n × item} · Voided — INV-{id}` | 0122:543 | value | qty | qty | stock_log, **no id** | — |
| invoice.void / credit_note.raise (ask) | `Accepted\|Declined {asker}'s ask to void\|raise a credit note on order #{id}` | 0122:584 | asked | status | status | invoice_asks/id | `invoice.ask.decided` to the asker 0184:1505: `Voided ·\|Kept as billed ·\|Credit note raised ·\|Kept as sold · #{id}` / `{client} · {amt} · by {who}` |
| order.cancel (order) | `Cancelled order #{id} for {client}` | 0177:88-101 | — | yes | yes | saved_quotes/id | `order.cancelled`: yard 0197:1412 `Called off · stop packing`; salesperson 0197:1418 `Order cancelled` / `{client} #{id} — {who} cancelled it: {why}`; Buyer 0197:2755 `Cancelled · stop buying` |
| order.cancel (money on it) | `Cancelled #{id} for {client} with {amt} paid: to refund\|kept as a deposit` | 0197:1423 | yes | amountPaid | voidMoney | saved_quotes/id | same + `refund.due` |
| order.cancel (refused) | `Kept order #{id} for {client}: declined {asker}'s ask to cancel it — {note}` | 0181:193 | yes | yes | yes | cancel_asks/id | `order.cancel.ask.decided` to the asker 0184:1019 `Kept` |
| credit_note.raise | `Credit note CN-{no} · {amt} on INV-{id} for {client} · {x} to refund\|kept as a deposit` | 0197:1566 | yes | total | total | saved_quotes/id/creditNote | `credit_note.raised` to Accounts 0197:2794 and the salesperson 0197:2797: `{client}` / `{qty} {item} back · {x} off what they owe · …`; + `refund.due` |
| credit_note.raise (goods back) | `Took back on a return: {n × item} · Returned — CN-{no} on INV-{id}` | 0122:543 | value | qty | qty | stock_log, **no id** | — |
| agent.change (order closed) | `Closed an agent's cancelled order #{id} for {client}` | 0122:248; only for a login with agent.change and neither invoice.void nor order.cancel | — | yes | yes | saved_quotes/id | — |
| agent.change (answered) | `Answered {agent} on {client}` | M:write.ts:328 | total | — | yes | saved_quotes/id | `agent.change.decided` to trip.plan 0197:2813, only when something was bought |
| customer.edit | `{name}: {field} {was} → {now}; …` | M:jobs.ts:50 | — | yes | yes | customers/id | `customer.changed` to the salesperson |
| customer.edit (look-alikes) | `Not the same customer` | M:write.ts:335 | — | — | — | customers/apart | none; the line itself is the record |
| customer.merge | `Merged {name} ({id}) into {name} ({id})` | 0169:720 | debt moved | both rows | yes | customers/id/merged | none |
| debt.open | `Opening balance for {name}` | 0148:349 | yes | yes | yes | customers/id | none |
| promise.record (Manager, old Sales) | `Promise to pay {amt} on {date}`; `{name} promised {amt} by {day}` | M:write.ts:343; sales.html:7219 | yes | — | — | customers/id; payment_promises | `promise.made` to credit.set holders when the taker is not one, 0184:1118 |
| order.move | `Moved #{id} from {stage} to {stage}` | M:jobs.ts:75 | — | yes | yes | saved_quotes/id | not checked |
| goal.set | `Goal for {name}: {aim} in sales, {DD Mon} to {DD Mon YYYY}` | 0122:990 | aim | yes | yes | manager_notes/id | `goal.set` to that person 0184:1078: `Your goal for {Month}` / `{aim} · {who} set it` |
| goal.set (ended) | `Target ended {DD Mon}: {metric} · reached\|missed ({actual} of {aim})` | 0169:780, `The hourly run` | actual | status | result | manager_notes/id | — |
| team.nudge | `Nudged {name} about #{id}: {words}` | 0184:1059 | — | — | yes | saved_quotes/id | `team.nudge` 0184:1061 `{who} nudged you` / `{words}` |
| stock.writeoff | `Wrote off {n × item, …} · {reason}` | 0161:276 | value | qty | qty | stock_reports/ids | `stock.report.decided` to the reporter 0184:1469 `Written off · {n} {item}` / `Off the shelf and the books · by {who}` |
| stock.writeoff (dismissed) | `Dismissed a report of {n} × {item} {why} from {reporter}: nothing written off` | 0122:929 | — | yes | yes | stock_reports/id | same push `Kept on the shelf · …` |
| stock.correct | `Count taken: {aisle} · {item} {a} → {b}, …` | M:write.ts:260 | — | qty | qty | stock_counts/id | `stock.count.decided` to the counter 0184:1542 `Count taken…` / `{who} took your count. The shelf now matches it.` |
| stock.correct (push button) | `Asked for the count again` | 0184:475 | — | status | status | stock_counts/id | `stock.recount` to the counter 0184:1546 `Count it again…` / `{who} asks for a new count of {n} items.` |
| trip.difference | `Accepted the yard's count on trip {id}: {n} line(s) differ from the Buyer's` | 0122:751 | value | gotQty | yardQty | collection_trips/id | `trip.difference.decided` to who checked it in 0197:2921 `{who} decided the {qty}`; to bill.record 0197:2932 `{Supplier} owes us {amt} · {item}, {n} short` |
| trip.difference (extra) | `Kept\|Not kept: {qty} {name} not on the list` | M:write.ts:236 | — | — | yes | store ask | `store.ask.decided` to the Store 0197:3010 |
| restock.hold | `Held restock: \|Let restock go ahead: {qty} × {item}` | 0136:531 | price × qty | status | status | restock_buys/id | buy.restock holders 0184:911 `{who}: not yet · {item}`; 0184:914 `{who}: go ahead · {item}` |
| restock.hold (carton) | `Said no to a carton's shelf part: {qty} × {item}` | 0158:65 | yes | yes | yes | restock_buys/id | `carton.refused` 0184:920 `Order only · {item}` |
| chat.move / chat.take | `{me} moved {who} to {name}` / `{me} took {who}`, `{me} gave {who} to {name}` | 0170:138 (chat.take is Sales too) | — | — | — | wa_conversations/id | `chat.handed`: new person 0170:145 `{who} is yours now`; old one 0170:149 `{who} moved to {name}` |

### Accounts

| Task | Exact words | Written at | Amt | Bef | Aft | Ref | Push |
|---|---|---|---|---|---|---|---|
| payment.edit (ask closed) | `Kept as it was\|Still owed · {customer} {amt} · {why}` | 0197:397 | yes | — | — | the ask | `payment.ask.decided` to the asker |
| payment.edit (loose money) | `Corrected · {words}` | 0197:927 | yes | full row | yes | cash_txns/id | `payment.ask.decided` `Corrected · …` |
| payment.edit (on a bill) | `Corrected a payment on INV-{id}: taken off\|now a deposit\|moved to INV-{x}` | 0197:1040, **name and role null** | yes | payment | yes | saved_quotes/id | same |
| payment.edit (paid over) | `Settled {n} paid over on #{id} as a deposit\|as change given back` | 0197:1116, **name and role null** | yes | amountPaid | how | saved_quotes/id | — |
| payment.edit (refund) | `Refund given · {amt} {acct} · #{id} {why}` | 0197:1235 | yes | — | — | refund | `refund.given` to the salesperson 0197:1231 and the Manager 0197:1233: `Refund given · {amt} {acct}` |
| invoice.send | `Bill sent · #{id} · {client}` | 0197:1150 | — | — | — | saved_quotes/id | `bill.sent` (quiet) to the salesperson 0197:1148 |
| statement.send | `Statement sent · {name}` | 0197:1158 | debt | — | — | statements_sent/id | none |
| trip.cash (given) | `Gave {who} {amt} for a trip[, from {acct}]`; old fallback `Gave {n} for a trip` | 0197:1646; A:write.ts:122 | yes | asked | given | buyer_handoffs/id | `trip.cash.ready` to the Buyer 0197:1671 `Gave {amt} · {time}` |
| trip.cash (paid back) | `Paid {who} back {amt} for a trip` | 0197:1765 | yes | — | yes | collection_trips/id | — |
| trip.cash (counted) | `Counted a trip's cash · {who} · given …, paid …, back … — short\|over {x}, booked \|, agrees \|, {x} owed to them` | 0197:1845 | yes | — | yes | collection_trips/id | `trip.cash.counted` to the Buyer 0197:1841; to the Manager when it differs 0197:1843 |
| trip.cash (own money) | `Paid {buyer} back {amt} for {n} stop(s) on their own money, from {acct}` | 0154:169, role fixed `accounts`, no name | yes | — | yes | yes | not checked |
| trip.cash (unused) | `Cash handed to {buyer} that no round used: given …, back … — short\|over\|agrees` | 0154:234, same | yes | — | yes | yes | not checked |
| bill.record | `Bill recorded · {supplier} {amt} · no. {num}`; `{supplier} owes us {amt}: off their next bill` | 0197:2006 | yes | — | — | purchase_invoices/id | `bill.recorded` (quiet) to trip.plan 0197:2005 |
| bill.pay | `Paid {supplier} {amt} {acct}` | 0197:2193 | yes | — | — | purchase_invoices/id | none |
| consign.settle | `Settled {supplier} {amt} for what sold, {acct}` | 0197:2232 | yes | — | — | suppliers/id | none |
| payroll.run (paid) | `Paid wages\|rent: {name}, {Month YYYY} — {amt}` | 0141:130 | yes | — | — | dues/id | none |
| payroll.run (day off) | `{name} off on {day}, full pay\|half pay\|no pay · the month is {amt}` | 0197:2089 | month's pay | — | — | dues | none |
| agent.pay (bonus) | `Bonus paid · {agent} {amt} {acct}` | 0197:2244 | yes | — | — | agent_commission_claims/id | the agent 0197:2409 `Bonus paid · {amt}` |
| agent.pay (settled) | `Settled with {agent}: {x} in, {y} commission paid` | 0197:2391 | net | — | — | agent | the agent 0197:2369 `Paid · #{id}` / `{amt}` |
| cash.transfer | `Moved {amt}: {From} → {To} — {note}` | 0197:2477 | yes | — | — | cash_txns/id | none |
| cash.expense / cash.income | `{category} {amt} {acct} · {note}` (owner's drawings are `Capital Withdrawal` under cash.expense; money put in is `Owner Investment`) | 0197:2502 | yes | — | — | cash_txns/id | none |
| loan.edit | `Repaid {lender} {amt} from {acct}`; `Loan received from {lender}: {amt} over {n} months` | 0141:160; 0141:189 | yes | — | — | loans/id | none |
| asset.edit | `Bought {name} ({cat}) for {cost} from {acct}, over {y} years`; `{name}: sold for {x}\|stolen\|thrown away (on the books at {nbv})` | 0141:219; 0141:247 | yes | — | — | fixed_assets/id | none |
| day.close | `Closed · agrees\|{x} short\|{x} over [{acct}] · {day}` | 0197:2632 | net gap | — | counts, book, gaps | cash_days/day | none |
| day.open | `Opened {day} again` | 0197:2664 | — | the day | — | cash_days/day | none at the act; 08:00 `day.open` `{day} is not closed` to day.close if still open 0197:3104 |
| day.open (first money) | `Opening money · cash …, mobile …, bank …` | 0197:2685 | total | — | counts | cash_days/day | none |

### Sourcing and the Buyer

| Task | Exact words | Written at | Amt | Bef | Aft | Ref | Push |
|---|---|---|---|---|---|---|---|
| price.confirm (Sourcing) | `{item} at {supplier}: {a} → {b}`, only when the figure moved | S:write.ts:170 | new price | yes | yes | prices/id | `price.changed` to salespeople 0194:697 `Our cost went up\|We buy cheaper now` / `{client} · {item} · check your price`; `cost.up` to markup.set 0194:498 |
| price.confirm (Buyer, by phone) | `Price confirmed by phone ({side}): {was} → {now}` | 0138:284, role fixed `buyer`, no name | yes | yes | yes | prices/id | same two |
| price.confirm (paid on a trip) | `Price paid on trip {id} ({side}): {was} → {now}` | 0138:237, same | yes | yes | yes | prices/id | same two |
| price.confirm (how many a day) | `Prices Sourcing confirms a day set to {n}` | 0145:172 | — | yes | yes | app_settings/key priceReview | none |
| price.list | `Took\|Kept the old price, not {supplier}'s price: {item} {was} → {new}` | 0199:1403 | — | price | price, yes or no | supplier proposal | the supplier (not checked) |
| (the question's task) | `Supplier question: {words} · corrected\|kept as it was` | 0199:1346 | — | was | now | supplier_questions/id | the supplier |
| product.edit (listed) | `Listed “{name}” from {n} supplier(s) — sells at the shop's default; the Manager sets its own markup` | S:write.ts:220 | cost | — | yes | products/id | `markup.new` to the Manager 0194:283 `New item to price` |
| product.edit (a name) | `“{word}” [and n more spellings] now find {item} in search` | S:tidy.ts:27 | — | — | yes | products/id | none |
| product.edit (twins) | `“{a}” and “{b}” are one item\|are different items` | S:tidy.ts:85 | — | — | yes | products | none |
| product.edit (aisle) | `Edited “{name}”: aisle` | S:tidy.ts:110 | — | yes | yes | products/id | none |
| sourcing.lead (dropped) | `Dropped “{name}” — {why}` | S:write.ts:231 | — | — | — | sourcing_leads/id | `request.dropped` to who asked 0194:240 `Not found` / `{item} · {why}` |
| sourcing.lead (muted) | `Set aside “{word}”: not something we stock` | S:tidy.ts:54 | — | — | yes | **none** | none |
| supplier.edit (merge) | `Merged “{x}” into “{y}”: one supplier, two records` | 0145:140 | — | folded id, name | counts | suppliers/id | none |
| supplier.edit (apart) | `Kept apart: {a} and {b} are two suppliers` | S:tidy.ts:66 | — | — | — | suppliers/apart | none |
| supplier.edit (Buyer's fix) | `{name}: applied the Buyer's fix ({fields})` | S:tidy.ts:102 | — | yes | yes | suppliers/id | none |
| supplier.edit (app) | `Invited to the app · {name}`; `New way in sent · {name}` | 0199:1421 (called 0199:1443, :1456) | — | — | — | suppliers/id | the link itself |

### Sales and the owner

| Task | Exact words | Written at | Amt | Bef | Aft | Ref | Push |
|---|---|---|---|---|---|---|---|
| counter.sell | `Sold over the counter INV-{id} to {client} · {amt} {method}` | 0197:737 | yes | yes | yes | saved_quotes/id | none when paid (0197:2712) |
| role.tasks | `{Role}: {task} switched on\|off` | 0127:148 | — | yes | yes | shop_task_off/role/task | none |
| policy.set | `Prices Sourcing confirms a day set to {n}`; `The daily digest moved to {HH}:00` | 0127:239-241 | — | yes | yes | app_settings/key | none |
| setup.set | `The categories\|units\|places\|money-in words\|money-out words changed`; `Printing a receipt by itself switched on\|off`; `The receipt's {field} changed`; `MTN MoMo\|Airtel Money: live\|test keys saved` | 0127:239-251; owner.html:4203 | — | yes | yes | app_settings/key; shop_payment_providers/id | none |
| goal.shop | `The shop's goal for {Month} set to {n}` | owner.html:3495 | yes | aim | aim | manager_notes/id | none (no `who`: 0184:1074) |
| staff.hire / staff.edit | `Hired {name} as {Role}`; `{name}: {Role} → {Role}\|pay or status changed` | owner.html:3985 | pay | yes | yes | staff/id | none |

---

## 2. TABLE B: gaps

### No line at all

| # | What | Evidence |
|---|---|---|
| N1 | An owner or admin login changes a customer's limit or terms (console, or a yes through `answer_credit_limit`): the logging trigger leaves first for anyone but Sales and the Manager | 0122:170, 0116:60 |
| N2 | An owner or admin login voids or cancels an order with **no** money paid: same early exit, and the second line is written only when money was paid | 0122:223, 0197:1303, 0197:1422 |
| N3 | `variance.book` (Told: owner's log) has no line under its own task; the gap is only in the words and net amount of `day.close`, so 50,000 short in cash and 50,000 over in mobile reads as net 0 | 0197:2609-2633 |
| N4 | A yard "extra" kept or refused from the push button: `answer_store_ask` logs nothing, only the Manager app does | 0184:1285, 0184:471 |
| N5 | A stock take accepted (`accept_stock_count`) or sent back (`ask_recount`): neither function logs. The Manager app logs the accept, not the "count again" | 0143:48, 0115:195, M:write.ts:260 |
| N6 | A promise to pay recorded in the new Sales or Accounts app | `src/core/supabase/write.ts:168`, `src/core/supabase/index.ts:127`, A:write.ts:206 |
| N7 | `decide_payment_ask` (the older path for a payment correction) | 0130:123 |
| N8 | A price Sourcing confirms as still right; only a moved figure is logged. Deliberate, but the table says Told: owner's log | S:write.ts:155-170 |
| N9 | "Ask for it" on a search that found nothing | S:tidy.ts (`missAskFor`) |
| N10 | The Manager giving a job or trip to someone else (`order.assign`), sending a price back to be asked again (`priceAgain`) | M:jobs.ts (`giveTrip`), M:write.ts (`priceAgain`). Told column does not say owner's log |
| N11 | The 24-hour run skipping an order it cannot bill: the Manager is pushed, nothing is logged | 0184:970 |
| N12 | Every direct write from the console (`index.html`): no log call exists in the file. What the triggers catch is caught; the rest is silent, and N1/N2 apply | search of index.html |

### A line, but too thin for a second look

| # | Task | Missing |
|---|---|---|
| T1 | invoice.void, order.cancel (0122:248, 0177:88) | the amount, and **why** (the reason is only on the order) |
| T2 | markup.set, shop and product; team.limits (0122:342-344, :414) | from → to in the words. Before and after are filled, so the app can draw it |
| T3 | credit.release from the app (M:write.ts:123) | before. The push-button line has it (0184:449) |
| T4 | agent.change (M:write.ts:328) | before, and whether it was agreed or refused |
| T5 | trip.difference extras (M:write.ts:236) | amount, before |
| T6 | stock.correct (M:write.ts:260) | value of the correction |
| T7 | price.list, supplier.edit, questions (0145:29) | amount: the helper cannot take one |
| T8 | price.confirm by the Buyer (0138:237, :284) | item and supplier names in the words; who (no name) |
| T9 | payment.edit 0197:1040 and :1116 | who: name and role are null, so the log says nobody |
| T10 | 0154:169, 0154:234, 0138:237, 0138:284 | name; and the role is fixed, so the owner doing it reads as Accounts or the Buyer |
| T11 | payment.edit ask closed (0197:397) | before and after |
| T12 | bill.pay, bill.record, consign.settle, agent.pay, cash.*, loan.edit, asset.edit, payroll.run | before (what was still owed, or the balance) |
| T13 | day.close | before; and a gap per account in the amount |
| T14 | chat.move, chat.take (0170:138) | before: who had the chat (it is in `wa_conv_events` 0170:131) |
| T15 | stock lines of a void or return (0122:543) | an id in ref, so the line cannot open its order |
| T16 | sourcing.lead set aside (S:tidy.ts:54) | ref |

### One act, several lines

| Act | Lines |
|---|---|
| A void | up to 5: order, money, supplier bills, goods back, the ask |
| A credit note | up to 3: goods back, the ask, the note |
| A cancel with money | 2 |
| Credit released with a new limit | 2: credit.set and credit.release |
| A trip's prices | one per price row, even when the price did not change (0138:237) |

The digest counts lines, so one void can read as five decisions. Nothing links the lines to each other; `at` is the same only when they were written in one transaction.

---

## 3. TABLE C: stepping in

The owner's login passes every check: `is_shop_admin` (0001:44) and `has_task` (0127:71) are true for owner and admin on every task. So the owner **may** call every function below. Nothing here was run.

### Works today: `owner_step_in(p_log_id, p_value)` 0127:295

| Line | Calls | Refuses |
|---|---|---|
| markup.set on a product | `set_product_markup` | no before: `The log has no markup from before to put back.` |
| app_settings: defaultMarkup, creditHold, orderStageLimits | `set_shop_preset` | no before: `The log has no setting from before to put back.` |
| anything else | — | `Stepping in on "{task}" is not built yet. Call the person who decided it.` |

It writes the role function's own line, marked `steps_in`. The app offers it only on a line that has a before and is not the owner's own (owner.html:3321).

### Could be built on a function that exists

| Decision | Function | Refuses / limits |
|---|---|---|
| Prices a day | `owner_set_preset(shop,'priceReview',{perDay})` 0127:166, or `set_prices_per_day(shop, n)` 0145:151 | outside 1 to 200 |
| Salesperson's goal | `set_person_goal(shop, who, aim, from, to)` 0122:949 | an aim of 0 or less, so it cannot go back to "no goal"; a person with no login |
| Restock held or let go | `hold_restock_buy(id, hold)` 0136:507 | anything not planned or held (OWRST): bought already is too late. A refused carton cannot come back |
| Chat moved | `move_conversation(conv, to, note)` 0170:203 | the earlier person must be looked up (T14) |
| Payment corrected | `ow_correct_payment(…)` 0197:933, run again with the old values | closed day (0197:222); payment not on that order; no customer for a deposit. One taken off must be taken in again |
| Day closed | `open_day_again(shop, day, key)` 0197:2638 | a day that is not closed. Takes back the booked gap; Accounts must then count again |
| Money moved between accounts | `book_money(shop,'move',…)` 0197:2441, the other way | today closed. It is a second move, not an undo |
| Day off | `mark_day_off(shop, person, day, pay)` 0197:2054 | already paid more than the new month |
| Order invoiced, by hand or by the run | `void_invoice(shop, order, why, restock, choice, account, ask)` 0176:58 | voided or not invoiced; no why; money on it with no choice (OWVMN). Final |
| Cancel ask refused | `cancel_order(shop, order, why, choice, account)` 0197:1350 | invoiced, delivered, voided, goods received, or on a trip not yet confirmed. Final |
| Void or return ask refused | `void_invoice`, or `raise_credit_note(shop, order, lines, reason, cash_back, ask)` 0197:1431 | as above. Final |
| Stock report dismissed | `write_off_stock(shop, null, lines, reason)` 0161:214 | more than is on the shelf |
| Opening balance | `set_opening_balance(shop, customer, amount, since)` 0148:304 | once the customer has traded in these books |
| Supplier price, by phone or list | `buyer_confirm_price(shop, price, amount, qty)` 0138:254 with the old figure | orders already made keep their cost |

### Possible, but no function: needs a new one

| Decision | Why |
|---|---|
| **Credit limit and terms** | only a direct update of `customers`; for the owner it neither logs (N1) nor pushes. Needs a function that logs and calls `tell_customer_change` |
| Customer details edited | same; client details are real, so show before and after first |
| Price approved, credit released, short settled | only by patching the order, and only while it is not invoiced (price and credit: still in Checking). Never under cost (OWCST, 0171:96). Once billed: void or credit note. Until built: call |
| Aisle of an item | direct update of the product |

### Cannot be undone: say so, and offer the honest way

| Decision | Instead |
|---|---|
| Order voided or cancelled (`A voided order stays voided. Make a new order instead.` 0122:238) | a new order |
| Credit note | a new bill for the goods |
| Customers or suppliers merged (one record is deleted) | call |
| Stock written off; count accepted | ask for a fresh count |
| Trip difference accepted; extra answered (once only) | call the Manager |
| Supplier, consignor, agent, wages or rent paid; loan; asset; expense; income; refund; trip cash counted; supplier bill recorded | no reversing function in the database: call Accounts |
| Opening money (only before the book starts, 0197:2680) | call Accounts |
| Nudge, bill sent, statement sent | nothing to undo |

---

## 4. Who hears when the owner steps in

`ow_push` returns when the receiver is the caller (0120:157) and `ow_push_recipients` drops the sender (0127:89). So the owner's own act still reaches the role, **where the act pushes at all**. The person whose decision was changed hears only if they are also the receiver named.

| Step-in | Hears | Does not hear |
|---|---|---|
| **Markup, shop or product (live today)** | nobody. 0184's markup push is on INSERT of a product, and skips anyone who may set markups (0184:1093-1107) | the Manager |
| **Hold line, stage limits (live today)** | nobody: app_settings has no push trigger, only `keep_role_keys` 0127:283 | the Manager |
| Prices a day | nobody | Sourcing |
| Credit limit or terms | nobody, unless the caller adds `tell_customer_change`. 0184's credit push fires only when an **ask** is answered (0184:1258) | the Manager, the salesperson |
| Credit ask answered by the owner | the asker, 0184:1258 | the Manager |
| Goal | the salesperson, 0184:1078, `{aim} · {owner} set it` | the Manager |
| Restock | buy.restock holders, 0184:911/914 | the Manager |
| Chat moved | both salespeople, 0170:145/149 | the Manager |
| Void, cancel, credit note | Accounts, the salesperson, the yard and the Buyer as in Table A | the Manager |
| Payment corrected | the salesperson or the asker | Accounts |
| Day opened again | nobody at once; day.close holders at 08:00 if it is still open, 0197:3104 | Accounts, at the time |
| Money moved, day off, opening balance | nobody | Accounts; the Manager |
| Written off after a dismissal | nobody (no report on the call) | the Manager, the Store |
| Supplier price put back | salespeople with an order on it, 0194:697, **but only once a day per order and price**: put back the same day, they are not told again (key `pricechg:…:{day}`, 0194:700). markup.set if the cost rose, 0194:498 | Sourcing, the Buyer |

The Owner app's step-in sheet promises only `{who} sees it in the log` (`PAGE.stepin`, owner.html). The Manager can read only their own lines, not the owner's (0123:644): `finance.see` is granted to Accounts alone (0123:76). So for the Manager even that promise is not true.

---

## 5. The digest, and what else reaches the owner

`ow_owner_digest()` 0127:338, hourly job (0127:384), sent at `presets.digestHour`, 19 when unset (0127:361).

- Title: `Today: {n} decision(s), none waiting for you`
- Body: `{Name} {k}, {Name} {k}, …. The log has each one.` (at most four names, first word of the name only)
- To role `owner` exactly (0127:366), so an `admin` login gets none. Nothing logged by a role that day: no push.
- Leaves out lines by owner and admin, **but not lines with a null role**: the owner's own payment correction (T9) counts, as `Someone`.
- The automatic runs are named, so the first word is taken: they show as `The {k}`. The `The 24-hour run` wording is never reached.
- It counts lines, not acts, and gives no money, no size and nothing unusual.

It is the only push addressed to the role `owner`. **Side finding, not about the log:** `void_with_money` builds `voidMoney` before it makes the refund (0197:1282 then 1288), so the order's own record says `due: false` and no `refundId` even when a refund is due; the push words use `choice` and are right (0197:2769). The owner is not in `role_tasks`, so no push sent to a task reaches them. They hear otherwise only when a push names them: an order they took, a chat handed to them, an ask they made. `notify-stock-count` is separate: it tells every owner, admin and manager that a stock take is done (`supabase/functions/notify-stock-count/index.ts:104`).
