# The Owner app and the role apps: every flow, one word each

Read from code on 29 Dec 2026; nothing was run against the live books. The evidence, with file and line for every claim, is in `evidence/log.md` and `evidence/apps.md`. The tables are made from `docs/canvas/owner-agent/tools/flows.py`.

## 1. Into the log, and stepping in
The rule for words: the app that decides owns the word; the log says the same one.
<!-- made:kinds -->
| # | From | Task | One word | The log says today | Stands out when | Step in | Who hears, in their words | Missing today |
|---|---|---|---|---|---|---|---|---|
| 1 | Manager | `price.approve` | **Price approved · Price set** | “Approve a price below the shop’s” | under half the shop’s markup | **Call** · Ruth sets it again while it is in Checking | nobody: nothing changed | Words agree; the price is spent once goods leave Checking |
| 2 | Manager | `markup.set` | **Markup** | “Markup changed on X”: no figures | always, a policy number | **Put back** · owner_step_in → set_product_markup | Ruth: Markup · Cement 50 kg · 25% again | Works today, tells nobody |
| 3 | Manager | `markup.set` | **Shop’s markup** | “Shop’s default markup changed” | always, a policy number | **Put back** · owner_step_in → set_shop_preset | Ruth: Shop’s markup · 25% again | Works today, tells nobody |
| 4 | Manager | `credit.set` | **Limit** | “limit …, terms …” | first credit, a late customer, or the largest in 30 days | **Put back** · owner_step_in, new branch · logs, then tell_customer_change | Ruth, the salesperson: Limit · Ggaba Stores · 2,000,000 again | No step-in; an owner’s own change isn’t logged (N1) |
| 5 | Manager | `credit.set · team.limits` | **Hold credit after · Stage limits** | “Credit hold line”, “Time limits … changed” | always, a policy number | **Put back** · owner_step_in → set_shop_preset | Ruth: Hold credit after · 21 days again | Works today, tells nobody |
| 6 | Manager | `credit.release` | **On credit · Cash first** | “Release a credit hold” | a cash customer’s first credit | **Put back** · the limit, as 4 · this order stays on credit | Ruth, the salesperson: Limit · Nansana Hardware · cash only again | One act, two lines; before is missing (T3) |
| 7 | Manager | `debt.open` | **Opening balance** | raw code debt.open | over the customer’s limit | **Call** · Ruth sets it again before they trade | nobody: nothing changed | No name for the task (D8) |
| 8 | Manager | `customer.edit · customer.merge` | **Edited · Merged** | raw code customer.merge | a merge that moves money | **Call** · a merge can’t be split | nobody: nothing changed | No name for the task (D8) |
| 9 | Manager | `invoice.void` | **Voided** | “Void an invoice”, up to 5 lines | money goes back, or the largest in 30 days | **Call** · a new order | nobody: nothing changed | No amount, no why (T1); not logged when the owner does it (N2) |
| 10 | Manager | `order.cancel · cancel.ask` | **Cancelled · Kept** | raw code order.cancel | money goes back | **Call** · a new order | nobody: nothing changed | No amount, no why (T1); N2 |
| 11 | Manager | `credit_note.raise` | **Credit note** | the same, up to 3 lines | the largest in 30 days | **Call** · a new bill for the goods | nobody: nothing changed | Goods-back line opens nothing (T15) |
| 12 | Manager | `pick.settle` | **Packed short** | “Settle a short pick” | billed in full, though short | **Call** · Ruth changes it before the bill | nobody: nothing changed | Words differ (D10) |
| 13 | Manager | `invoice.make` | **Billed** | “Invoiced INV-…” | never | **Call** · Ruth can void it | nobody: nothing changed | Bill or invoice (D12); an order the run skips isn’t logged (N11) |
| 14 | Manager | `agent.change` | **Agreed · Not yet** | “Answered {agent} on …” | never | **Call** · the agent was told | nobody: nothing changed | Doesn’t say yes or no (T4) |
| 15 | Manager | `stock.writeoff` | **Written off · Kept on the shelf** | “Wrote off …” | the largest in 30 days | **Call** · a fresh count | nobody: nothing changed | — |
| 16 | Manager | `stock.correct` | **Count taken · Count it again** | “Accept a stock take” | the largest in 30 days | **Call** · a fresh count | nobody: nothing changed | No value (T6); asking again isn’t logged (N5) |
| 17 | Manager | `trip.difference` | **Took the check-in** | “Accepted the yard’s count” | never | **Call** · answered once only | nobody: nothing changed | An extra answered from a push isn’t logged (N4) |
| 18 | Manager | `restock.hold` | **Not yet · Go ahead** | “Held restock” | over six months of selling | **Put back** · owner_step_in → hold_restock_buy, until bought | Ruth, Denis: Restock · Wall plugs · Not yet | No step-in today |
| 19 | Manager | `goal.set` | **Goal** | “Goal for X: N in sales” | never | **Put back** · owner_step_in → set_person_goal | Ruth, the salesperson: Goal · Brian · 30,000,000 again | No step-in today; the first goal can only be changed |
| 20 | Manager | `order.move · order.assign · team.nudge` | **Moved on · Job given · Nudged** | “Moved #… from … to …” | never | **Call** · — | nobody: nothing changed | A job given isn’t logged (N10) |
| 21 | Manager | `chat.move · chat.take` | **Chat moved** | raw codes | never | **Call** · Ruth moves it back | nobody: nothing changed | Who had it is missing (T14) |
| 22 | Accounts | `day.close · variance.book` | **Closed · Short · Over** | one net figure | any short or over; not closed by 08:00 | **Call** · Esther opens the day again | nobody: nothing changed | Net hides cash short with Mobile over (N3, T13) |
| 23 | Accounts | `day.open` | **Opened again** | “reopen a day” | always | **Call** · Esther closes it | nobody: nothing changed | Words differ (D11) |
| 24 | Accounts | `payment.edit` | **Corrected · Kept as it was** | two lines with no name | after the day was closed | **Call** · Esther corrects it again | nobody: nothing changed | Two lines say nobody (T9) |
| 25 | Accounts | `payment.edit` | **Refund given** | “Correct a payment” | never, its void stands out | **Call** · the money is gone | nobody: nothing changed | Wrong name (D13) |
| 26 | Accounts | `bill.record · bill.pay · consign.settle` | **Bill recorded · Bill paid · Goods left with us, paid** | “paper bill”, “consignor” | never | **Call** · the money is gone | nobody: nothing changed | Words banned by the glossary (D11) |
| 27 | Accounts | `cash.expense · cash.income · cash.transfer` | **Money out · Money in · Moved** | “{category} N {account}” | the largest money out in 30 days | **Call** · Esther corrects it, or moves it back | nobody: nothing changed | — |
| 28 | Accounts | `payroll.run · agent.pay` | **Wages paid · Rent paid · Bonus paid** | “commission paid” | never | **Call** · the money is gone | nobody: nothing changed | One line says commission (D11) |
| 29 | Accounts | `loan.edit · asset.edit` | **Loan · Asset bought · Asset sold** | “Bought … over y years” | always, it is rare | **Call** · — | nobody: nothing changed | — |
| 30 | Accounts | `trip.cash` | **Gave · Counted** | “Count a trip’s cash” for both | a trip’s cash short or over | **Call** · — | nobody: nothing changed | Give and count share a name (D13); older lines have no name (T10) |
| 31 | Sourcing | `price.confirm · price.list` | **New price** | a line only when a price moves | a cost up by a fifth | **Call** · Moses changes it | nobody: nothing changed | Confirmed the same shows as 0 (D4) |
| 32 | Sourcing | `price.confirm` | **Prices a day** | “Prices Sourcing confirms a day” | always, a policy number | **Put back** · owner_step_in → set_prices_per_day | Moses: Prices a day · 6 again | No step-in today |
| 33 | Sourcing | `product.edit · sourcing.lead` | **Listed · Edited · Same item · Dropped** | “Listed … from n suppliers” | never | **Call** · Moses changes it | nobody: nothing changed | — |
| 34 | Sourcing | `supplier.edit` | **Merged · Edited** | “Add and edit suppliers” | a merge | **Call** · a merge can’t be split | nobody: nothing changed | — |
| 35 | Buyer | `price.confirm` | **New price** | “Price paid on trip …”: no item, no name | a cost up by a fifth | **Call** · Moses changes it | nobody: nothing changed | One line per price, even unchanged (T8) |
| 36 | Sales | `counter.sell` | **Sold at the counter** | “Sold over the counter INV-…” | never: a sale, not a decision | **Call** · Ruth can void it | nobody: nothing changed | Counted as a decision today; it leaves the count |
| 37 | Sales | `promise.record` | **Promise recorded** | “Promise to pay …” | never | **Call** · — | nobody: nothing changed | The new Sales and Accounts apps don’t log it (N6) |
<!-- /made:kinds -->

## 2. Out: settings, and the permanent things
<!-- made:out -->
| # | The owner | One word | Through | Apps that change | Who hears, in their words | Today |
|---|---|---|---|---|---|---|
| A | Switches a job off or on | **Off · On** | `owner_set_task` | Manager, Accounts, Sourcing, Buyer, Sales, Store | Ruth: Void · off for you | Buttons stay, then fail; nobody told (D2) |
| B | Hires someone | **Hired** | `staff row + invite-worker` | Manager, Accounts, Store | the new person: their link to sign in, on WhatsApp | Accounts isn’t told, though it pays them |
| C | Changes pay | **Pay** | `staff.edit` | Accounts | Esther: Pay · Joy · 650,000 a month | Nobody told (D18) |
| D | Changes a role, or marks someone off | **Role · Off today** | `staff.edit` | Manager, Store | Ruth, that person: Off today · Hassan | Finds their app shut; three words for off (D17, D18) |
| E | Sets the shop’s goal | **Shop’s goal** | `goal.shop` | Manager | Ruth: Shop’s goal · November · 110,000,000 | The Manager’s app ignores it once a seller has a goal (D3) |
| F | Sets prices a day | **Prices a day** | `owner_set_preset` | Sourcing | Moses: Prices a day · 8 | Nobody told; two different limits (D15) |
| G | Sets the shop’s markup | **Shop’s markup** | `set_shop_preset` | Manager, Sales | Ruth: Shop’s markup · 27% | Prices move and Ruth isn’t told |
| H | Moves the evening summary | **Evening summary** | `owner_set_preset` | — | only the owner | Reaches only role owner |
| I | Edits the receipt | **Receipt** | `owner_set_preset` | Sales | nobody needs to | Only the desk prints it (D16) |
| J | Sets up mobile payments | **Mobile payments** | `shop_payment_providers` | Agent | nobody needs to | — |
| K | Edits aisles | **Aisles** | `owner_set_preset` | Store, Sourcing | nobody needs to | Called categories; Sourcing doesn’t read them (D7) |

| # | For good | Named in full | Through | Where | Note |
|---|---|---|---|---|---|
| P1 | Delete for good | the customer, supplier or item, by its full name | new delete_for_good · the desk’s own refusals | phone | Refused while money is owed or an order is open |
| P2 | Restore a copy | the copy’s day and time, and what is lost since | the desk’s own restore · a copy is saved first | the desk, same guard | A phone’s copy can’t be restored today (D5) |
| P3 | Clear all data | the shop’s name | the desk’s own clear · a copy is saved first | the desk, same guard | The desk asks to type ERASE |
<!-- /made:out -->

## 3. Where the apps disagree
D1–D21, with file and line, are in `evidence/apps.md` §6. The ones that matter most:
- **D1** Stepping in promises "{name} sees it in the log". The Manager and Sourcing can't read that line, and nobody is pushed.
- **D2** A job switched off stays on the person's screen and fails after they tap it.
- **D3** The shop's goal is ignored by the Manager's app once a salesperson has a goal.
- **D4** A full day of prices confirmed the same shows as 0.
- **D5** A copy saved on the phone can't be restored: the two backup files have different shapes.
- **D8** Six tasks show as raw code words.
- **D18** Pay or role changes tell nobody.

## 4. Migration 0202 (reserved; canvas approved 29 Dec 2026)
**One push kind, `owner.changed`**, never to the owner, quiet at night like the others:
1. from `owner_step_in`, to the person who made the decision (and the salesperson for a limit or a goal, the Buyer for a restock): `Joseph put it back` / `Markup · Cement 50 kg · 25% again`; with another value, `Joseph changed it` / `Markup · Cement 50 kg · 22%`. Undo within 10 seconds sends nothing: the phone waits before it sends.
2. from `owner_set_task`, to everyone in the role: `Joseph changed your jobs` / `Void · off for you`.
3. from `owner_set_preset`, `set_shop_preset` by an owner, and a shop goal, to the holders of the task that uses it.
4. from a staff change: pay to Accounts (`payroll.run`), role or day off to that person and the Manager.

**Stepping in, more kinds** (`owner_step_in`, each through the role's own function): limit and terms (new branch: writes, logs, calls `tell_customer_change`), goal (`set_person_goal`), restock (`hold_restock_buy`), prices a day (`set_prices_per_day`).

**Who may read the answer:** a person reads the line that answers their own (`steps_in`), so "Joseph put it back" can show in their app.

**The log, complete**
- One act, one entry: a shared `act_id` on every line one act writes (void, credit note, paid cancel, credit with a new limit, a trip's prices).
- Logged from now on: an owner's or admin's limit change (N1), void or cancel (N2); each account's short or over (N3); a yard extra answered from a push (N4); a count taken or asked again, by the function itself (N5); promises from the new apps (N6); the old payment ask (N7); a job given (N10); an order the 24-hour run skipped (N11).
- Filled in: amount and why on a void or cancel (T1); from → to in the words of markups and limits (T2); before on a credit release (T3); yes or no on an agent's ask (T4); the value of a count (T6); item, supplier and person on the Buyer's price lines (T8); name and role on two payment corrections (T9); per account gaps on a close (T13); who had the chat (T14); the order on goods-back lines (T15).
- Words: "Billed" for "Invoiced", "Took the check-in" for "Accepted the yard's count", "Bonus paid" for "commission paid".
- `stands_out` is worked out when the log is read (`owner_log_day`), not stored, so a rule can change without touching the books.

**The evening summary** (`ow_owner_digest`) counts acts, not lines, and leads with what matters: `Closed · 5,000 short · Orders moving` / `7 stand out` / `Markup · Cement 50 kg · 25% → 20%`. On a plain day: `All as usual · 24 decided`.

**Hiring**: `invite-worker` also makes a sign-in link the owner sends on WhatsApp (as a supplier's invite does, 0199); today it can only email one.

`delete_for_good` refuses what is still in use: a customer or supplier with money owed either way or an open order, an item on the shelf, on an open order or on its way. Past orders keep the name.

**For good**: one function, `delete_for_good` (owner only, takes the full name and a key). Restore and Clear stay on the desk (question 1), where a copy is saved first.

Not in the migration, on purpose: N8 (a price confirmed the same is not a decision), N9, N12 (the console is being retired as each job moves to a phone).

## 5. What each role app changes (for their own sessions, after approval)
| App | Change |
|---|---|
| **All role apps** | Read the jobs switched off at sign-in and hide those buttons (D2). Open `owner.changed` on the thing it names. |
| **Manager** | "Joseph put it back" on Today's answers. "Billed" for its done word "Invoiced" (D12). The team ring shows the shop's own goal, with the sellers' sum against it (D3). A fixed markup shows its amount, not 0 (D19). |
| **Accounts** | Show a pay change in Wages. Log a promise (N6). Each account's gap on the close (N3). |
| **Sourcing** | Prices a day up to 200 (D15). List it reads the aisles list (D7). Mark prices a day the owner changed. |
| **Sales** | Log a promise (N6). A goal or limit the owner changed shows with their name. |
| **Buyer** | Item and supplier in the words of a price paid (T8). |
| **Store** | Nothing but the hidden buttons. "Off today" is the one word for off (D17). |
| **The console** | Restore reads the phone's copy (D5) and asks for the shop's name typed (D20). |

## 6. Kevin's answers (29 Dec 2026: canvas approved with every suggestion)
1. **Restore and Clear on the phone?** Suggested: not now. Build Delete for good on the phone; keep the other two on the desk with the same guard, because the phone would replace the whole books over a weak signal. Both are drawn, so either answer is ready.
2. **Does Accounts hear a pay change?** Suggested: yes, by push, because Accounts pays from it. The person hears it from you.
3. **Drop the units, places and money word lists?** Suggested: yes, no role app reads them.
