# Accounts hand-off map (28 Dec 2026)

Every place money or work crosses between Accounts and another app: who sends it, the push, what Accounts books in **one write**, and the answer. Read from the code; nothing was run against the live books. Each finding's file and line is in [`evidence/`](evidence/): [accounts](evidence/facts-accounts.md) · [database](evidence/facts-db.md) · [Sales and the Manager](evidence/facts-sales-manager.md) · [the Buyer, the Store and agents](evidence/facts-buyer-store-agent.md).

The two tables marked *made* come from `docs/canvas/accounts-agent/tools/handoffs.py`, which the canvas is drawn from too, so this file and the canvas can't disagree. Change that file, run it, and both follow.

## 1. The hand-offs as they will be

One word per hand-off, the same on both phones. **NEW**: no push exists today.

<!-- made:handoffs -->
| # | From | What they send | One word | Push to Accounts | Esther | The one write | Push back |
|---|---|---|---|---|---|---|---|
| 1 | Grace, Sales | Takes a payment | **Paid** | `payment.taken` **NEW** "Kato paid · 1,200,000 cash · Grace" | nothing | `receive_payment` | — |
| 2 | Faith, Sales | Counter sale | **Counter sale** | `payment.taken` **NEW** "Counter sales · 420,000 cash · Faith" | nothing | `counter_sale` | — |
| 3 | Brian, Sales | A payment with no bill | **Being checked** | `payment.taken` **NEW** "Lubowa paid · 276,000 mobile · no bill" | Matches | `ow_correct_payment` | Brian · `payment.ask.decided` *(new words)* "Corrected · 276,000 on Tue 22 Sep" |
| 4 | Faith, Sales | Asks to correct a payment | **Being checked** | `payment.ask` *(new words)* "Faith · Correct · Ggaba 600,000 was for Fri 9 Oct" | Correct · Leave it | `ow_correct_payment` | Faith · `payment.ask.decided` *(new words)* "Corrected · Kept as it was" |
| 5 | Brian, Sales | Says a bill is already paid | **Being checked** | `payment.ask` *(new words)* "Brian · Already paid · Ggaba, Fri 9 Oct" | Move it · Still owed | `ow_correct_payment` | Brian · `payment.ask.decided` *(new words)* "Corrected · Still owed" |
| 6 | Grace, Sales | Paid over: change or deposit | **Paid over** | `payment.ask` *(new words)* "Grace · Paid over 90,000 · Give change" | Give change · Deposit | `ow_settle_over` | Grace · `payment.ask.decided` *(new words)* "Change given · Deposit" |
| 7 | Ruth, Manager | Balance and bills disagree | **Being checked** | `payment.ask` *(new words)* "Being checked · Ggaba · 25,000 apart" | Put it right | `ow_correct_payment` | Ruth, Grace · `payment.ask.decided` *(new words)* "Corrected · Kept as it was" |
| 8 | Ruth, Manager | Bills an order (or it bills itself after 24 h) | **Bill to send** | `order.invoiced` *(new words)* "Bill to send · #0548 · Kato 430,000" | Send | `invoice_order` | Grace · `bill.sent` **NEW** "Bill sent · #0548" |
| 9 | Ruth, Manager | Voids a bill that has money on it | **Refund** | `refund.due` **NEW** "Refund 200,000 · Kato · #0545 voided" | Give refund | `pay_refund` | Grace, Ruth · `refund.given` **NEW** "Refund given · 200,000 cash" |
| 10 | Ruth, Manager | Cancels an order that has money on it | **Refund** | `refund.due` **NEW** "Refund 150,000 · Mukono · #0523 cancelled" | Give refund | `pay_refund` | Grace, Ruth · `refund.given` **NEW** "Refund given · 150,000 cash" |
| 11 | Ruth, Manager | Credit note | **Credit note raised** | `credit_note.raised` "Lubowa · 5 Timber back · 56,250 off what they owe" | nothing, or Give refund | `raise_credit_note` | Grace, Ruth · `refund.given` **NEW** "Refund given, when it was cash back" |
| 12 | Esther, Accounts | Esther takes a payment | **Paid** | `payment.taken` **NEW** "to Grace: Kyaligonza paid · 860,000 mobile · owes 1,450,000" | slide | `receive_payment` | — |
| 27 | Esther, Accounts | Esther corrects a payment | **Corrected** | `payment.ask.decided` *(new words)* "to Faith: Corrected · Ggaba 600,000 · Bank" | Correct | `ow_correct_payment` | — |
| 13 | Esther, Accounts | Asks Ruth for a limit | **Credit asked** | `credit.limit.ask` "to Ruth: Credit asked · Ggaba · 3,000,000 · 14 days" | Ask Ruth | `ask_credit_limit` | Esther · `credit.limit.ask.decided` "Limit 3,000,000 · 14 days · Cash only" |
| 14 | Esther, Accounts | Asks Ruth to void or credit a bill | **Void asked · Return asked** | `invoice.ask` "to Ruth: Void asked · #0545 · entered twice" | Ask Ruth | `ask_invoice` | Esther · `invoice.ask.decided` "Voided · Kept as billed · Credit note raised · Kept as sold" |
| 15 | Esther, Accounts | Records a promise | **Promise recorded** | `promise.made` "to Ruth: Lubowa promised · Mon 19 Oct" | the day | `record_promise` | — |
| 16 | Denis, Buyer | Asks for trip cash | **Cash asked** | `trip.cash.ask` "Denis needs 3,500,000 · 3 stops" | Give cash | `give_trip_cash` | Denis · `trip.cash.ready` *(new words)* "Gave 3,500,000 · 11:45" |
| 17 | Denis, Buyer | Takes the ask back | **Taken back** | `trip.cash.withdrawn` **NEW** "Denis took the cash ask back" | nothing | none: no money moves | — |
| 18 | Denis, Buyer | Hands in: cash back, or paid over | **Cash back** | `trip.cash` *(new words)* "Denis is back · 182,000 cash back" | slide · 182,000 counted | `trip_cash_count` | Denis (Ruth if short) · `trip.cash.counted` **NEW** "Counted · agrees, or 5,000 short" |
| 19 | Denis, Buyer | Cash no trip used | **Cash back** | `trip.cash` *(new words)* "Denis · 500,000 cash back · not used" | slide · 500,000 counted | `trip_cash_count` | Denis · `trip.cash.counted` **NEW** "Counted · agrees" |
| 20 | Musa, Store | Checks in a supplier's delivery | **Bill to record** | `delivery.checked` *(new words)* "Bill to record · Nakawa · Cement 20 bags" | Record | `record_bill` | Denis · `bill.recorded` **NEW** "Bill recorded · Nakawa 680,000" |
| 21 | Ruth, Manager | Keeps goods that were extra | **Bill to record** | `store.ask.decided` *(new words)* "Bill to record · Kiseka · 2 Y12 rebar kept" | Record | `record_bill` | Denis · `bill.recorded` **NEW** "Bill recorded · Kiseka 62,000" |
| 22 | Ruth, Manager | Says goods we paid for never came | **Supplier owes us** | `trip.difference.decided` **NEW** "Owino owes us 28,000 · PVC pipe, 1 short" | Take it off | `record_bill` | Denis · `bill.recorded` **NEW** "Taken off Owino's next bill" |
| 23 | Peter, agent | Asks for a bonus | **Bonus asked** | `agent.bonus.asked` **NEW** "Peter · Bonus asked · September · 84,000" | slide · with the day's bills | `pay_bills` | Peter · `agent.paid` **NEW** "Bonus paid · 84,000" |
| 24 | Peter, agent | Brings an order's cash | **Cash at the counter** | `agent.cash.coming` **NEW** "Peter brings 210,000 · #0560" | slide · 210,000 counted | `settle_agent` | Peter · `agent.paid` **NEW** "Paid · #0560" |
| 25 | The app | The calendar: bills, rent, wages, loan | **To pay** | `pay.due` **NEW** "3 to pay today · 2,344,000" | slide · Pay 2,344,000 | `pay_bills` | — |
| 26 | The app | A day left open | **Not closed** | `day.open` **NEW** "Fri 16 Oct is not closed" | Count, then slide | `close_day` | Joseph · `owner.digest` *(day's digest)* "in the log: Closed · 5,000 short" |
<!-- end:handoffs -->

Bills and statements go to the customer on WhatsApp; that message is their push. Statements show in Sales as "Statement sent · Sat 17 Oct" with no push. The owner gets no push for any one entry: every write leaves its line in the log, and the day's digest already goes out.

## 2. The one write that books each

No shilling is booked in two places. A function marked NEW, wider or mended is part of 0197.

<!-- made:writes -->
| Function | State | Books | Why never twice |
|---|---|---|---|
| `receive_payment` | now + key | Money in, on the bills it pays, what they owe | a key per slide: a retry finds the first one; a transaction ID can be used once |
| `counter_sale` | now + key | Money in and the sale | a key per sale |
| `ow_correct_payment` | now, wider | Moves or changes one payment; takes payments with no bill, a new transaction ID, and closes the ask in the same write | the payment is one row; a closed day refuses |
| `ow_settle_over` | now, wider | Change out, or a deposit; closes the ask in the same write | only while it is paid over |
| `invoice_order` | now, Ruth's | What they owe, stock out, the suppliers' bills | billed once |
| `pay_refund` | NEW | Refund out, when the cash leaves the drawer. Void, cancel and credit note only mark it due | clears the due mark; a second slide finds nothing |
| `raise_credit_note` | now, Ruth's; one split | Off what they owe first; only the rest is a refund due | quantity left on the line |
| `give_trip_cash` | NEW | Moves cash from the drawer to With Denis. It is not spent yet, so no money out | only an ask that is still open |
| `trip_cash_count` | now, mended | Money out per stop from what Denis paid, the change back in the drawer, any gap, or what we owe Denis | a trip is counted once |
| `record_bill` | NEW | A supplier's bill (or what they owe us), from the goods the yard counted | one bill per supplier bill number and per delivery |
| `pay_bills` | NEW | Money out for every ticked line: suppliers, goods left with us, bonus, rent, wages, loan | all or nothing; a paid line is refused |
| `settle_agent` | now, by order | Money in for the orders ticked, at the sum counted | an order is paid once |
| `book_money` | NEW | A cost, other income, a loan, an asset, or a move between accounts, with its line in the log | a key per slide |
| `close_day` | NEW | The three counts, any gap, and the close, together. The server checks count = book | a day is closed once |
<!-- end:writes -->

**The rule that removes most double booking: cash is booked when it moves.** A void, a cancel or a credit note only marks a refund as due; `pay_refund` books it when Esther hands it over. `pay_bills` takes each line from its own account, so a bonus in cash and a supplier from the bank go in one slide. Giving Denis cash moves it from the drawer to "With Denis"; the count books what he spent.

## 3. Where the apps disagree today

**High: money is lost, doubled or hidden**

| # | What goes wrong | Now in | Fixed by |
|---|---|---|---|
| D1 | Sales' "Paid already?" names the bill as `want.orderId`; Accounts reads `want.quoteId`, finds nothing, and offers to take the payment **off** its bill and make it a deposit | src/apps/sales/customers/BillCheck.tsx:61 · accounts.html:2865, 2873 | Accounts reads both; one shape for every ask |
| D2 | A credit note's cash back is stored as due and nothing ever reads it: the customer is not paid, or it leaves as an ordinary expense. Ruth's screen also splits it differently from the server | 0184 `raise_credit_note` · no reader in accounts.html | `pay_refund`; one split, on the server |
| D3 | A return on a fully paid bill gives the customer no credit (inferred from the code, not reproduced) | 0169 balance floors at 0 | The rest becomes a refund due |
| D4 | A void's refund leaves the book when Ruth slides. Accounts' push opens nothing, and a cancelled order sends Accounts no push at all. The drawer counts over, or the refund is booked again by hand | 0169, 0177 · accounts.html:2350 | `refund.due` → `pay_refund` |
| D5 | Paid over: what the customer chose is never shown to Esther, and the push says "correct **the day**" for a paid-over or a balance ask | PaidOver.tsx:45 · 0130 `payment_asks_push` | The choice is the button; new words |
| D6 | "Accounts checks it", says the Manager, but no ask is sent, and Sales has no way to send one | src/apps/manager/money/Debtor.tsx:98 | The app raises it itself from `ow_balance_check` |
| D7 | Correcting the method: Sales sends `method` and the ID, Accounts reads `account`, so nothing is filled in and the new ID can't be kept | Wrong.tsx:263 · accounts.html:2863, 2870 | Read both; `ow_correct_payment` takes the ID |
| D8 | Denis's trip cash is still "in the drawer" for the books. Close that day and it is booked as short; count the trip next day and it is booked again as spent | accounts.html:2711 · 0154 | `give_trip_cash`; "With Denis" on the close |
| D9 | A carton whose extra went to the shelf: Denis's paid includes it, the count leaves it out, so he looks short by that much | src/core/buyer/supabase/trip.ts:182–214 · 0138 | The count uses what he paid per stop |
| D10 | Denis pays more than he was given: his phone shows 0 back, Accounts books it as money **over**, and he is never repaid | src/core/buyer/rules.ts:297 · 0138 | The same count says "Pay Denis 20,000" |
| D11 | A supplier's bill is two writes from the phone. If the second is lost, the cash is out and the bill still says owed, so it can be paid twice. Goods left with us use the same path | accounts.html:1850 | `pay_bills` |
| D12 | A payment with no bill is corrected in up to five writes; if one fails the screen says "nothing was changed" | accounts.html:6225–6249 | `ow_correct_payment` |
| D13 | A lost reply and a second try book it twice: payments, costs, income, moves, loans, assets, bills | evidence, database R9 | A key per slide on every money write |
| D14 | Agents' cash: one slide books **every** unpaid order as received; nobody types what was counted | 0141 `settle_agent` · accounts.html:6569 | Tick the order, count the cash |
| D15 | One delivery can become two bills: the paper one, and the one made when the order is billed | 0139, 0154:250 | `record_bill` by delivery |
| D16 | Ruth keeps extra goods and everyone is told Esther pays; there is no bill to pay | 0184:1285 · 0183:797 | "Bill to record" |
| D17 | The Store says Esther has the delivery note's photo. It is never uploaded | src/apps/store/in/Delivery.tsx:64, 77–89 | The Store uploads it (their list) |
| D18 | Denis takes a cash ask back, "Esther told", but no push goes, and a stale screen can still give the cash | Plan.tsx:115 · accounts.html:2711 | `trip.cash.withdrawn`; only an open ask can be given |
| D19 | A closed day is closed only for Accounts. Sales, the Manager and mobile money can still add to it. A past day with a gap can't be closed at all | 0143:142 · accounts.html:3116 | `close_day`; the guard covers everyone |

**Middle: a figure or word that differs**

| # | What | Rule from now on |
|---|---|---|
| D20 | "In today" counts moves between accounts, loans and gaps in Accounts and the Manager | Customers' money only |
| D21 | "Owed to us" takes deposits off in one place, not another | What people owe; deposits are their own line |
| D22 | "We owe" has three sums | To pay: bills, goods left with us, bonus, rent, wages and loan, by the day they fall due |
| D23 | Late is counted three ways (30/60/90, 21 days, the bill's terms) | Chase by the 21-day hold; 30/60/90 only in the report |
| D24 | "Not sent" lists only bills dated today, so one that billed itself last night is never listed | Every bill not sent |
| D25 | A statement or bill sent by one app is unseen by the other | One record; both show it |
| D26 | Only 150 days of cash load, with no word of it | The server gives the totals |
| D27 | The count's result reaches nobody, though the screen says Ruth is told | `trip.cash.counted` |
| D28 | Bonus asked and paid are silent both ways | `agent.bonus.asked` · `agent.paid` |
| D29 | Seven pushes reach Esther and open nothing | Each opens its row, ready to act |
| D30 | Every paid counter sale seems to ask Esther to "send it" (inferred) | No push for a paid counter sale |
| D31 | Limit and terms: the button promises to ask, the page can't | Ask Ruth, from the customer |

**Words**

| Not | But | Note |
|---|---|---|
| Record a payment | **Take payment** | glossary |
| on account · paid no invoice | **Deposit** · **no bill** | |
| round · T-1042 | **Trip** · Denis's trip | |
| doesn't add up · doesn't match | **Being checked** · **Needs you** | |
| Change given back | **Give change** → **Change given** | |
| Cash handed over | **Give cash** → **Gave** | |
| Should come back · settle its cash | **Cash back** → **Counted** | |
| Commission claim | **Bonus asked** → **Bonus paid** | |
| Keep the promise · Promise kept | **Promise recorded** | "kept" means paid |
| Invoiced — send it · INV-0548 | **Bill to send** → **Bill sent** · #0548 | |
| Consignor | **Goods left with us** | |
| MoMo · Mobile money · mobile | **Mobile** | Sales' word; Kevin to confirm |
| your void/credit ask was decided | **Voided** · **Kept as billed** · **Credit note raised** · **Kept as sold** | the Manager's words |

## 4. Migration 0197: everything Accounts needs from the database

**Pushes that are missing** (all through `ow_push`; each ref opens its row)

| Kind | To | When |
|---|---|---|
| `payment.taken` | Accounts, when Sales or mobile money took it; the salesperson, when Accounts did | a receipt from a customer |
| `refund.due` | Accounts | a void, cancel or credit note leaves money to give back |
| `refund.given` | the salesperson and the Manager | `pay_refund` |
| `bill.sent` | the salesperson | Accounts shares the bill |
| `trip.cash.withdrawn` | Accounts | the Buyer takes the ask back |
| `trip.cash.counted` ("Counted · agrees", "5,000 short", "3,000 over", or "Paid back 20,000") | the Buyer always; the Manager when it differs | `trip_cash_count` |
| `trip.difference.decided` | Accounts as well | goods paid for never came |
| `bill.recorded` | the Buyer | `record_bill` |
| `agent.bonus.asked` · `agent.cash.coming` | Accounts | the agent asks, or picks "Cash at the counter" |
| `agent.paid` | the agent | bonus paid, or their order's cash counted. Pushes can't reach agents today: `agent-nudge` must read the outbox |
| `pay.due` | Accounts, 07:00, one push | something is late or due today. Replaces `bill.due`, which came once per bill, the day before |
| `day.open` | Accounts, 08:00 | an earlier day is not closed |

**Quiet:** `payment.taken`, `bill.sent`, `bill.recorded` and `trip.cash.withdrawn` arrive without a sound, and a counter sale only updates that seller's one line. `push-send` has no quiet or replace setting today, so it needs both; until it has them, counter sales send nothing.

**New words:** `payment.ask`, `payment.ask.decided` (with a reason, and the customer and order in the ref), `order.invoiced`, `trip.cash`, `trip.cash.ready`, `delivery.checked`, `store.ask.decided`: exactly as in §1. **Stop:** `order.invoiced` for a paid counter sale; `trip.cash` for a trip that carried no shop cash.

**Functions:** those §2 marks NEW, wider, mended, one split or by order, plus a key column on every money write, `cash_txns.ref` (unique per account, so a transaction ID books once), delivery and order ids on bills, and the closed-day guard for everyone.

## 5. What each other app changes (for their own sessions; approved 28 Dec 2026)

| App | Change |
|---|---|
| **Sales** | 1 one ask per payment, with every change in it · 2 paid over = paid − bill · 3 don't ask again for an ID it already has · 4 save a statement it sends · 5 show Esther's answer on the payment (Corrected · Kept as it was · why) · 6 show "Bill sent" · 7 open `payment.taken`, `bill.sent`, `refund.given`, `credit_note.raised`, `invoice.voided` · 8 "Return asked", not "Credit asked", for a return |
| **Manager** | 1 "In today" is customers' money only · 2 the server's split on a credit note · 3 void and cancel say "Esther gives the refund" · 4 "Being checked · Esther" instead of "Accounts checks it" · 5 refund or deposit when a cancelled twin has money · 6 open `payment.ask.decided`, `refund.given`, `trip.cash.counted` |
| **Buyer** | 1 "Esther owes you 20,000" when he paid over · 2 Counted · agrees or short, on the trip · 3 unused cash stays on Today until counted · 4 "Musa checks it in" |
| **Store** | 1 upload the delivery note photo, or stop saying Esther has it · 2 drop "Esther checks his receipt" |
| **Agent** | 1 send `agent.bonus.asked` and `agent.cash.coming` · 2 take `agent.paid` · 3 "Bonus asked → Bonus paid" · 4 bonuses older than three months stay listed |
| **Owner** | one name in the log: "Counted a trip's cash" |
| **Supplier** | "When the shop records your bill, it shows here" |
| **Console** | retire its own way of paying a claim (index.html:89773) |

## 6. Kevin's answers

**Approved 28 Dec 2026** with the canvas: every suggested answer below is now the rule.

| # | Question | Suggested |
|---|---|---|
| Q1 | Refunds: book when Ruth decides (today) or when the cash leaves the drawer? | **When it leaves.** The drawer then matches the book all day |
| Q2 | Denis's own-money trips: a separate page? | **No.** The count says "Pay Denis"; the old page goes |
| Q3 | Receipt photos from the Buyer: bring back, or stop promising? | **Stop promising** |
| Q4 | Days worked: does Ruth propose them? No screen does | **Esther marks days off**; drop the proposal |
| Q5 | The Manager may take payments but has no screen for it | **Remove the right** |
| Q6 | The word for mobile money | **Mobile** |
| Q7 | When can an agent pay for an order: when suppliers said yes, or when the shop confirmed it? | **When the shop confirmed it** |
| Q8 | How much cash stays in the drawer overnight? The + suggests banking the rest | **200,000**, banking whole 100,000s |
| Q9 | Joseph's end-of-day picture: the close is already in their log | **Drop it**; only the "who owes" picture goes out, to Sales |

**Also to know.** A day off is priced on a 30-day month, the rule every app uses today; the canvas keeps it. Order #0553 is Ggaba on the Buyer canvas and here, and Kato on the Sales canvas; #0546 is Mukono here and on the Manager's, and Lubowa on the Store's. The sample shop needs one answer for each; `docs/canvas-cast.md` is the place.
