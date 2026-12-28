# Accounts ↔ Sales / Manager: hand-offs, disagreements, changes
Read at bcaa9c84. Code read only: nothing run, live data not queried. "Inferred" marks a conclusion from code paths, not a reproduced bug.
Names: Grace = Sales, Ruth = Manager, Esther = Accounts. Paths: S/ = src/apps/sales/ · M/ = src/apps/manager/ · C/ = src/core/ · CM/ = src/core/manager/ · acc = accounts.html · migrations by number.
Sales phones run next/sales.html (docs/rebuild.md:272, S/shell/native.ts). manager.html is built from M/ + CM/. Accounts' reserved migration: 0196 (latest is 0195).

## 1. Hand-offs

### 1a. Money in
| Hand-off | Sender does | Written | Sender's words before → after | Push out | Lands / answer seen |
|---|---|---|---|---|---|
| Payment taken by Sales | S/customers/Pay.tsx: Cash·Mobile·Bank; Mobile needs a Transaction ID | `receive_payment` (C/supabase/write.ts:105; 0169:103). One cash_txns receipt PER BILL ('Debt Payment'), order before invoice 'Invoice Payment', rest via `ow_deposit_in`. Ref goes in the payment JSON + description only (cash_txns has no ref column, 0001:143). A held order is a separate call per order (S/customers/pay-held.ts:41) | "Take payment", "owes X", "They gave", "Give change"/"Deposit", "Slide to record X" (pay-dock.tsx:86) → "Paid" / "Not sent yet" / "Not recorded"; "Owes now"; "Deposit · next bill uses it" (Paid.tsx) | **none** | Accounts sees it only in Money in; on-account ones as "{c} · paid no invoice · lowered their debt only" (acc:2559) |
| Payment taken by Manager | **Not in the new app** (no receive_payment in M/ or CM/), though decision-rights.md:115 gives payment.receive to Sales, Manager, Accounts | — | — | — | — |
| Counter sale | S/counter | `counter_sale` (0155:30): receipt 'Sales Revenue' "Counter sale — order #…" (0155:130), then `ow_invoice_core` (0155:144) | → "Sold", "Give change", "Transaction ID" (Sold.tsx:72-94) | The row is inserted un-invoiced, then `ow_invoice_core` updates it, so `order.invoiced` should fire on every counter sale (0155:122-144, 0138:558). Inferred; not run | Accounts' invoices list, "Invoiced — send it" even for a walk-in paid at the counter |
| Paid over | S/orders/PaidOver.tsx: Give change (default) / Deposit | `payment_asks` what 'over', want `{over, how}` (:45) | "Paid over", "What {who} wants", "{Esther} settles it", "Send to {Esther}" → "Sent to {Esther}" "Waiting", "Tell {who} by SMS" | payment.ask — **says "the day"** (D4) | Accounts "{Grace} asks: settle X paid over" [Settle] (acc:2565) → page BILL/PAID/OVER, "Keep as a deposit" / "Change given back" (acc:2882) → `ow_settle_over` (0165:587) |

### 1b. Asks to correct / check
| Hand-off | Sales writes | Sales' words | Push out | Accounts reads | Push back → where |
|---|---|---|---|---|---|
| Correct method | what 'method', want `{method, ref}` (S/orders/Wrong.tsx:263) | "Payment recorded wrong · {Esther} corrects it" (:62); "Recorded / Should be"; "They will owe … after {an}'s correction"; "Ask {an} to correct it" → "Asked {an} to correct it" + Undo, row "Waiting" (:216-233) | `payment.ask` → task payment.edit: "A payment to correct" / "{Grace} asks you to correct the method on a payment of X." (0130:158) | "{Grace} asks: correct the method" [Fix] (acc:2567) → "Correct a payment" → `ow_correct_payment` (0165:492) → `decide_payment_ask` | `payment.ask.decided`: "Payment corrected" / "Payment left as it is"; "{Esther} corrected\|kept the method on the payment of X." (0130:162). Sales → order, customer or day (S/shell/pushes.ts:75). In-app the ask just disappears; no answer state |
| Correct amount | what 'amount', want `{amount}` (:264), a **second ask** if both changed | same | as above, "the amount" | works (acc:2871) | same |
| Move to a bill / paid already | what 'bill', want `{orderId, paidAlready}` (S/customers/BillCheck.tsx:61) | "Paid already?"; "Already paid that day" / "Still owed"; "Send to {Esther}" → "Sent to {Esther}" | "the bill" | reads `want.quoteId` (acc:2865, 2873) — D1 | same |
| Correct the day | never sent by Sales | — | — | supported (acc:2872) | — |
| Balance doesn't add up | **No screen in new Sales sends what 'balance'**; not even in the write's type (C/datasource.ts:166). Only the demo seed has one | "Being checked", "asked … · you get a push" (Customer.tsx:120) | (would say "the day") | "Doesn't add up · {Grace} asks", "Corrected" / "It adds up" (acc:2913) | — |
| Being checked | open ask 'bill' or 'balance' only (C/owing.ts:66) | "Being checked · Esther", hatched; that bill is left out of Take | — | Accounts never says "being checked" | Manager: nothing shown |
| Manager's own ask to correct | not in the new app (DB allows the role, 0130) | Debtor.tsx:98 "Doesn't add up · the bills say X more. Accounts checks it." — no ask, no push | none | nothing arrives | pushes.ts:18 wants data.customerId; ref is only {table,id} (0130:160) → always Money home |

### 1c. Bills
| Hand-off | Sender / written | Words | Push to Accounts | Push to Sales | Accounts' side |
|---|---|---|---|---|---|
| Invoice by Manager | `invoice_order` (CM/supabase/write.ts:184) | "To bill", "Can't bill itself", "Bills itself · 24 h after delivery" (M/orders/ToBill.tsx) | `order.invoiced` "Invoiced — send it" / "INV-0548 for Kato — 430,000 due" (0138:568) | "Your order is invoiced" / "INV-0548 for Kato — 430,000 to collect" (0138:572) | opens the **list**, not the invoice (acc:2370) |
| Automatic invoice | `ow_invoice_due_orders` 24 h after delivery (0184:~946); can't → `invoice.held` to the Manager only (0184:970) | — | same push | same | same |
| Invoice sent | Accounts writes payload.invoiceSends via `ow_patch_order` (acc:1889-1895) | acc tile "of today's invoices not sent" (:2610) | — | **none** | **neither Sales nor Manager reads invoiceSends** |
| Void (no money) | Manager answers an ask: `void_invoice` (0176:58) | ask "Void asked" → "Voided" / "Kept as billed" | `invoice.voided` "Voided · #0545" / "Kato · 320,000 — Ruth: entered twice." (0184:724-733) | same push to the seller unless they asked; the asker gets `invoice.ask.decided` | **not routed** in acc pushOpen (:2350) |
| Void with money | same + p_choice; `void_with_money` (0169:556). Refund writes a 'payment'/'Refund' row **at once**, from the account most was paid by; deposit lowers customers.debt + log line | chips "Refund X" / "Deposit X", "Pick refund or deposit" | adds "· refund 200,000 cash" or "· 200,000 kept as a deposit" | same | acc has no 'refund to hand over' state |
| Credit note | `raise_credit_note` (0184:1631); amount = goods + credit-charge share | "Return asked" → "Credit note raised" / "Kept as sold"; "off what they owe" / "Cash back X" (M/decide/kinds/return.tsx) | `credit_note.raised` "Lubowa — 5 Timber back · 56,250 off what they owe." or "… to pay back." (0184:752) | same unless they asked | not routed; **`refund.due` read by nothing** (D2) |
| Accounts asks for void / credit note | acc PAGE.propose:6300 → invoice_asks | "Ask Ruth · void/credit note X"; reasons Returned·Damaged·Wrong price·Entered twice | `invoice.ask` → Ruth "{Esther} · Void asked · #0548" (0184:1500) | — | answer `invoice.ask.decided` → Esther; **not routed** |
| Cancelled order with money | `cancel_order` (0177:149) / `answer_cancel_ask` (0181:164); refund/deposit as above, payload.voidMoney | "Cancel asked" → "Cancelled" / "Kept" | **none** (yard, buyer, seller only: 0177:210-219, 0184:712) | "Order cancelled" / "{c} #… — Ruth cancelled it: why" | silent cash-out row in the till |

### 1d. Credit, promises, statement, others
| Hand-off | Facts |
|---|---|
| Credit limit asked | DB ready: `ask_credit_limit` (0184 §12; needs quote.make or finance.see), one open per customer. Push to Ruth "Credit asked · {c}" / "Esther asks 3,000,000 · 14 days — why". **Sales: not built** (cust-head.tsx:128 "No limit set · Ruth decides"; CL-S1…S5). **Accounts: not built**: acc:3254 says "Void, credit note, limit, terms … ask" but the page offers only void / credit note (CL-A1…A4). Answer push "Ruth set {c}'s limit" / "Limit 3,000,000 · 14 days." or "Ruth kept {c} on cash"; neither app routes it |
| Limit set by Manager | customers.credit_limit/terms_days; `customer.changed` to the last seller only (CM/supabase/write.ts:66). Accounts: no push; shows "limit X · the Manager sets it" (acc:3248) and "N-day terms" |
| Credit released / cash first | `creditCheck.decision`; push `credit.decided` to Sales "On credit · #0554" / "Cash first · #0554" (0184:1396). Sales' order screen never reads creditCheck (0 hits in S/), so only the push tells Grace. Accounts isn't told and doesn't need to be |
| Promise to pay | All three write payment_promises. Sales: "Record the promise" → "Promise recorded · {day}". Manager: "Promised · 2,310,000 · Mon 19", whose dock says "{Grace} sees it". Accounts: "Keep the promise" → "Promise kept: {day}" (acc:6273, 6287). Push `promise.made` to credit.set only when recorded by someone without it (0184:1110) → Ruth; falls to Today "gone" (M/shell/pushes.ts:23-29, no promise route). **Manager's promise: no push to anyone** |
| Days worked | decision-rights.md:134: Manager proposes days. Accounts reads `payload.proposed` on the due (acc:1437, 6822, 6857). **No writer found** in manager.html, M/ or CM/. Accounts marks Worked/Half/Sick/Absent itself |
| Paid over (deposit) | "Deposit" lowers customers.debt below 0; used first on the next invoice (0165 §6). Sales/Accounts show it (acc "Deposit · paid ahead"); Manager `owes` goes negative |
| Statement | Sales sends text on WhatsApp (S/customers/statement.ts) and **records nothing**. Accounts sends PDF/picture and writes statements_sent (acc:1336). Manager: off ("until Kevin says how", M/money/Debtor.tsx:106) |
| Debtors watch | Manager "To collect", bands, "Held", "Nudge {Grace}" → `nudge_person`. Accounts "Owed". Sales "To collect" |
| Goal | Manager → `goal.set` to the seller "Your goal for {month}" / "X · Ruth set it" (0184:1078). Not routed in Sales. No Accounts part |
| Transfer, day close | Accounts only; no hand-off |

## 2. Disagreements
| # | Sev | What | Side A | Side B | Fix → which app |
|---|---|---|---|---|---|
| D1 | **HIGH** | "Paid already?" opens the wrong correction. Accounts reads a missing key as "no bill": shows "→ on account" and presets the payment to a deposit. Saving **as offered** takes the payment off its bill (that bill reopens) and leaves the asked one open. "Still owed" looks identical | BillCheck.tsx:61 `want.orderId, paidAlready` | acc:2865, 2873 `want.quoteId` | Accounts reads `orderId ?? quoteId` and shows Already paid / Still owed; a missing bill presets nothing. Agree one key for all asks |
| D2 | **HIGH** | Credit note "cash back" is never paid, and is worked out differently. Server: whole note comes off the bill AND refund.amount = whole note, `due:true`, no cash row. Manager shows cash = min(note, paid), rest off. E.g. bill 100k, paid 40k, back 50k: screen says cash 40k, owes 60→50k; books say owes 60→10k and refund due 50k. No app reads `refund.due` | 0184:1718; push "… to pay back" | decide-orders.ts:82-86; no refund read in accounts.html | One server rule for the split; Accounts gets a "Pay back" item that writes the cash row and clears `due` (0196) |
| D3 | **HIGH** | Return on a fully paid bill, "off what they owe": the bill drops below what was paid, but the balance sync floors at 0, so the customer gets no credit. Manager shows owes falling. (Inferred) | returnMoney → owesAfter = owes − note | 0169:~300 `greatest(0, total − paid)` | 0196: the excess becomes a deposit (or cash back) in the same write |
| D4 | **HIGH** | "Paid over" means two different things. Sales: receipt > what its lines cleared. Server: order amount_paid > bill total. An order whose payment is recorded in full past its total shows nothing in Sales; one Sales does flag can be refused ("Nothing is paid over on this order"). A payment with no order sends order 0 → refused | C/money.ts:193-199 | 0165:~612; acc:2908 `Number(x.quoteId)` | One rule: paid − total per order. Sales core changes; Accounts handles an ask with no order |
| D5 | **HIGH** | Paid-over choice ignored; push wrong. Sales sends what the customer wants; Accounts never shows it. 'over' and 'balance' pushes say "asks you to correct **the day**" | PaidOver.tsx:45 `want.how` | acc:2882-2907; 0130:153 `else 'the day'` (never redefined) | Accounts preselects `how`; 0196 rewrites payment_asks_push words |
| D6 | **HIGH** | "Accounts checks it" but nobody was asked. Manager says so with no ask sent; Sales can't send a balance ask; no app raises `ow_balance_check` | M/money/Debtor.tsx:98-100 | S/ has no 'balance' ask; C/owing.ts:101 shows a gap only when an ask is open | Accounts lists every customer whose bills and balance differ by itself (view exists, 0165 §10). Manager then says "Being checked" |
| D7 | **HIGH** | Correcting the method: Accounts reads `want.account`, Sales sends `want.method` → "it → ?", nothing preset. New transaction ID is not shown and cannot be saved (`ow_correct_payment` has no ref) | Wrong.tsx:263 | acc:2863, 2870; 0165:492 | Accounts reads `method`; 0196 adds p_ref |
| D8 | **HIGH** | A refund leaves the book the moment Ruth slides, but nobody is told to hand it over. Void: Accounts is pushed, tap opens nothing. Cancel: no push at all. Risk: till counts over (cash not handed), or Esther books a second refund | 0169:~596, 0177 `ow_settle_void_money` | acc:2350 no route; void.tsx:58 names asker + seller, not Accounts | Push cancel-with-money to Accounts; Accounts shows "Refund X · hand it over" for void/cancel; Manager docks name Esther |
| D9 | MED | Money in today counts transfers. Manager and Accounts sum every 'receipt' of the day, incl. 'Account Transfer', loans, other income, and a deposit moved today. Sales counts only its own receipts | rows.ts:254; acc:1785, 2548 | S/today/data.ts:229 (by = me) | One rule "customer money in": exclude transfers and non-customer categories. Manager + Accounts |
| D10 | MED | What they owe has two sources. Stored `customers.debt`: Manager figure, Accounts, Sales' order sheets (data.ts:203). From the lines: Sales Pay / Customers / Today, and the Manager's *bills*. They differ whenever a book doesn't add up | rows.ts:162 vs :164; acc:1764 | C/owing.ts:80-101 | One rule (spec 02 Q9: the books balance) in core; show both only as "Being checked" |
| D11 | MED | Late, three ways. Sales past/under 21 d hold; Manager under 7 · 8–21 · 22–30 · over 30; Accounts 30/60/90 plus "N d past terms" (7 d default) | CM watch.ts:117-122 | acc:1182, 1752, 1777 | Accounts leads chasing with the hold (21 d); keep 30/60/90 for the aging report only |
| D12 | MED | One fix makes two asks. Method + amount = two rows, two pushes, two answers. Also, since a stored ref is never read back (no cash_txns.ref; C/supabase/rows.ts:276 reads it), an **amount-only** fix on a Mobile/Bank payment must retype an ID and also sends a pointless method ask | Wrong.tsx:251, 254, 263-264 | acc:2566 one row each | Sales sends one ask with all changes; core reads ref from the order's payment |
| D13 | MED | Statement sent by Sales isn't recorded, so Accounts still says "never had one" and sends another. Accounts' send isn't shown to Sales | statement.ts:22 (no statements_sent write in src/) | acc:1780, 3516 | Sales writes statements_sent; both show "statement N d ago" |
| D14 | MED | Invoice sent is invisible outside Accounts | acc:1883-1895 | 0 reads in S/, M/ | Sales order shows "Bill sent · {day}" |
| D15 | MED | Accounts' answer is only a push. Done/declined asks vanish; no reason can be given on a decline; Accounts' decline words "Kept as it is · they are told" | S/orders/data.ts:194, 216 read 'sent' only | decide_payment_ask(p_id, p_status), no note | 0196 adds a note; Sales shows Corrected / Kept for a day |
| D16 | MED | Pushes that open nothing. Accounts: invoice.voided, credit_note.raised, invoice.ask.decided, credit.limit.ask.decided. Sales: invoice.voided, credit_note.raised, credit.limit.ask.decided, goal.set. Manager: payment.ask.decided → Money home; promise.made → Today "gone" | acc:2350-2382 | S/shell/pushes.ts:64-83; M/shell/pushes.ts:14-30 | Each app adds its routes; 0196 adds customer + order to the payment_asks ref |
| D17 | MED | Limit ask promised but missing in both senders | acc:3254 | cust-head.tsx:128 | Build CL-A1…A4, CL-S1…S5 |
| D18 | MED | Days worked: rights say Ruth proposes; no app writes them | decision-rights.md:134 | acc:6822 reads `proposed` | Ask Kevin: drop it (Accounts marks days) or a small Manager job. Smallest: drop |
| D19 | MED | Taking a payment: Manager holds the right, new app has no way | decision-rights.md:115 | CM/supabase/write.ts | Ask Kevin: remove the right, or add it. Smallest: remove |
| D20 | MED | "Cancel the twin" with money paid sends no choice → server refuses (OWVMN) | write.ts:294 p_choice null | 0177 `ow_settle_void_money` | Manager: refund/deposit chips when the twin has money |
| D21 | MED | False "Doesn't add up" on the Manager: the live refresh takes orders but keeps the old debt log and promises | read.ts:156-166 | — | Manager refreshes the debt log with customers |
| D22 | MED | Every counter sale seems to ask Esther to "send it" though paid and handed over (inferred, see 1a) | 0138:558-570 | S/counter gives the receipt | 0196: no invoice.send push for a paid counter sale |
| D23 | LOW | "Credit asked" = a return in Sales (view.ts:109), a limit in Manager/DB | | | Sales: "Return asked" |
| D24 | LOW | "Keep the promise" / "Promise kept" in Accounts = *recorded*; in Manager and the rule, "Kept" = *paid* | acc:6273, 6287 | C/money.ts:245 | Accounts: "Record the promise" / "Promise recorded" |
| D25 | LOW | "Doesn't add up" (Manager, Accounts) vs glossary "Being checked" (GLOSSARY.md:93) | | | Manager, Accounts |
| D26 | LOW | "Change given back" (Accounts) vs "Give change" (Sales, glossary); "Keep as a deposit" vs "Deposit"; "paid no invoice" / "on account" / "Their debt only" vs "Opening balance"/"Deposit" | acc:2882, 2559, 6172 | | Accounts |
| D27 | LOW | Mobile (Sales) / Mobile money (Manager, Accounts) / mobile, "momo" | | | One word: pick with Kevin |
| D28 | LOW | INV-0548 (Accounts, order.invoiced push, logs) vs #0548 (rest) | 0138:565 | CLAUDE.md "#0550" | Accounts + 0196 push words |
| D29 | LOW | Reasons differ: Accounts Returned·Damaged·Wrong price·Entered twice; Sales Wrong size·Damaged·Not needed, empty void = "Raised twice"; Manager's six (words.ts:144) | acc:6322 | Wrong.tsx:89; C/supabase/write.ts:137 | Shared list (M-21) |
| D30 | LOW | "old books" (Manager) vs "Opening balance" (glossary) | Debtor.tsx:84 | | Manager |

**Booked twice or never.** Never: D2 (cash back), D3 (credit on a paid bill). Possibly twice: D8 (refund re-booked by hand). Wrongly moved: D1. Ordinary payments: no double booking found; `receive_payment` is the only writer in new Sales.

## 3. Changes needed
**Sales** (src/apps/sales, src/core)
1. One ask per correction, carrying every changed field; drop the forced ID on an amount-only fix (Wrong.tsx:254-264).
2. Read the payment ref from the order's payment JSON (C/supabase/rows.ts:276).
3. Paid over = order paid − bill total (C/money.ts:193). Shared rule: tests and Customers use it too.
4. Record a sent statement in statements_sent; show the last one, whoever sent it.
5. Show Accounts' answer on the payment row (Corrected / Kept + why), not only the push.
6. Order: "Bill sent · {day}"; "On credit" / "Cash first" from creditCheck.
7. Routes: invoice.voided, credit_note.raised → order; credit.limit.ask.decided → customer; goal.set → goal.
8. Credit ask sheet CL-S1…S5. "Return asked" at view.ts:109.
9. If D6 is fixed in Accounts, Sales needs no balance-ask button.

**Manager** (src/apps/manager, src/core/manager)
1. returnMoney follows the server's split (after 0196).
2. inTodayOf leaves out transfers and non-customer receipts.
3. Debtor: "Being checked · {Esther}" only when Accounts really has it; drop the "Accounts checks it" promise.
4. Void and cancel docks name Esther when money was paid.
5. cancelTwin asks refund or deposit when the twin has money.
6. readLive refreshes the debt log and promises.
7. Routes: payment.ask.decided → the customer; promise.made → the debtor.
8. "Opening balance", not "old books"; `owes` from the shared rule.

**Database, one migration (0196)**
1. payment_asks_push: words for over and balance; ref carries customer and order; decline note.
2. ow_correct_payment: p_ref.
3. Credit note: one split (cash up to what was paid, rest off the bill); excess on a paid bill to a deposit; a function that pays the cash back and clears `due`.
4. Cancelled order with money → push to Accounts.
5. No "send it" push for a paid counter sale; "#0548" in the push words.

**Accounts must read (new app)**: want.orderId/paidAlready, want.method/ref, want.how; asks with no order; voidMoney; creditNotes[].refund.due; ow_balance_check; the four missing push routes.

**For Kevin**: D18 days worked · D19 Manager taking payments · D27 the word for mobile money · Manager's statement (already open in Debtor.tsx:106).

**Not checked**: live data (how many bills or credit notes are affected), D3 and D22 on a database, the old sales.html / old Manager page, whether receipts reach Accounts by live refresh.
