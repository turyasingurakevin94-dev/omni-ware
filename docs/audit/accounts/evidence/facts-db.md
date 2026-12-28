# Accounts redesign — database facts (read from supabase/migrations up to 0195; nothing was run against the live DB)
Cites are `migration:line` of the LAST definition; `acc:N` = accounts.html line, `idx:N` = index.html line. "Not found" = grepped, absent.

## 0. How a push travels
- `ow_push(shop, kind, title≤120, body≤400, to_user, to_task, to_role, ref, dedupe)` 0120:157 is the ONLY writer of `push_outbox` (table 0120:88). Never fails the write; dedupes on (shop, dedupe).
- Recipients `ow_push_recipients` 0127:89: task → every role in `role_tasks` holding it, minus tasks switched off (`shop_task_off`, 0127:71), never the login that wrote it, **never the owner by task**. Shop members only: **agents and customers cannot be reached**.
- Delivery: edge fn `push-send` (FCM). Actions set by `ow_push_actions` 0184:293. **No push to Accounts has an action; none is quiet** (`ref.quiet` exists only on 0194's request.found / cost.up).
- Accounts' tasks. 0117:54-60: payment.receive*, statement.send*, invoice.send, day.count, day.close, variance.book, bill.pay. 0123:64-77: day.open, cash.expense, cash.income, cash.transfer, payment.edit, bill.record, consign.settle, payroll.run, loan.edit, asset.edit, agent.pay, trip.cash, finance.see, promise.record*. (* shared with Sales + Manager.)
- No push at all is addressed to: day.*, variance.book, payroll.run, loan.edit, asset.edit, agent.pay, consign.settle, cash.*, finance.see, payment.receive, statement.send, promise.record.

## 1. Pushes TO Accounts
| kind | fires | to | title | body | ref | dedupe | cite |
|---|---|---|---|---|---|---|---|
| order.invoiced | invoiced false→true (Manager, 24h run, counter sale, **fully paid counter sales too**) | invoice.send | Invoiced — send it | "INV-0550 for {client} — {total} due" · "…{total}, paid" · "…{total} · {paid} paid, {rest} due" | saved_quotes | invoiced:acc:{id} | 0138:551 |
| invoice.voided | an INVOICED order voided | invoice.send | Voided · #0550 | "{client} · {total} — {who}: {why}." + " · refund {amt} {account}" or " · {amt} kept as a deposit" | saved_quotes | voided:{id}:accounts | 0184:734 |
| credit_note.raised | a credit note added | invoice.send | Credit note raised · #0550 | "{client} — {qty} {name} +N more back · {amt} to pay back." or "… off what they owe." | saved_quotes, creditNote | cn:{id}:{n}:accounts | 0184:753 |
| trip.cash | trip → collected, once a round. **Not checked for shop cash**: fires for every collected trip | trip.cash | A trip / A round is back — settle its cash | "From {sup} +N" · "one round of N stops: the change and the receipts." | collection_trips, round | tripback:{round}:cash | 0183:699 |
| trip.cash.ask | hand-off `trip_cash` opened | trip.cash | A trip needs cash | "{Buyer} — {amt} for {sup}" | buyer_handoffs | tripcash:{id} | 0131:176 |
| trip.own_money | hand-off `own_money` opened | trip.cash | Pay {buyer} back | "{amt} of {buyer}'s own money · N stops: a round paid from their pocket." | buyer_handoffs, round | ownmoney:{id} | 0151:169 |
| bill.paper | hand-off `paper_bill` opened | bill.record | A paper bill to record | "{sup} — bill {no} · {total} · from {buyer}" | buyer_handoffs, supplierId | paperbill:{id} | 0151:132 |
| delivery.checked | a supplier's own delivery → confirmed | bill.record | {sup} · 100 bag came in | Checked in at the yard · the delivery note. | collection_trips | delivered:{id}:accounts | 0183:725 |
| store.ask.decided | Manager keeps an extra | bill.record | {Ruth}: keep it | "{qty unit name} · kept for the shelf: pay the supplier for it" | store_asks | storeaskdone:{id}:accounts | 0183:798 |
| payment.ask | payment_asks INSERT | payment.edit | A payment to correct | "{who} asks you to correct {the method/amount/bill/day} on a payment of {amt}." | payment_asks | payask:{id} | 0130:158 |
| bill.due | cron 07:00, bill due TOMORROW with a balance | bill.pay | A supplier bill is due tomorrow | "{sup} — {due}" | purchase_invoices | billdue:{id}:{date} | 0131:285 |
| credit.limit.ask.decided | Manager answers the limit ask | the asker | "{Ruth} set {customer}'s limit" / "{Ruth} kept {customer} on cash" | "Limit 3,000,000 · 14 days." / the note, or "Cash only." | customer_asks | creditaskdone:{id} | 0184:1258 |
| invoice.ask.decided | Manager answers a void/return ask | the asker | Voided / Kept as billed / Credit note raised / Kept as sold · #… | "{client} · {amt} · by {who}" | invoice_asks | invaskdone:{id} | 0184:1505 |
| team.nudge | nudge_person | that person | {who} nudged you | their words | order or member | — | 0184:1061 |

**Wrong words:** `payment_asks_push` (0130:150) was not updated when 0165:656 added what = `over` and `balance`: both read "correct **the day** on a payment of …", in the ask and in the answer.

**Nothing pushes Accounts for:** an agent's commission claim (edge fn agent-claim-commission writes the row only) · an agent holding prepaid cash · a bill due today or overdue (only the eve, once) · wages/rent due · a loan instalment due · a day not counted or closed · a trip's cash still uncounted · a refund or deposit on a CANCELLED un-invoiced order (`cancel_order` 0177:149 pushes yard and Sales only) · mobile money landing (`apply_momo_payment`) · a payment taken by Sales · a promise falling due/broken.

## 2. Pushes caused BY Accounts
| Accounts does | kind | to | words | cite |
|---|---|---|---|---|
| Answers a payment ask | payment.ask.decided | asker | "Payment corrected" / "{Esther} corrected the {what} on the payment of {amt}." · "Payment left as it is" / "{Esther} kept the …" | 0130:162 |
| Hands trip cash over (hand-off done) | trip.cash.ready | the Buyer who asked | "Cash for the trip is ready" / "{amt} for {sup} — collect it from {Esther}" | 0131:182 |
| Asks a credit limit (`ask_credit_limit` 0184:1161) | credit.limit.ask | credit.set (Manager) | "Credit asked · {customer}" / "{Esther} asks 3,000,000 · 14 days — {why}" | 0184:1252 |
| Asks a void or credit note (acc:6347) | invoice.ask | invoice.void / credit_note.raise (Manager) | "{Esther} · Void asked · #0548" (or Return asked) / evidence from `ow_invoice_ask_words` 0184:1427. Actions "Kept as billed/sold" | 0184:1500 |
| …the credit ask names lines | return.coming | order.pick (yard) | "#0548 coming back · 2 bag" | 0184:1560 |
| Records a promise | promise.made | credit.set (Manager) | "{Kato} promised {amt} · Tue 05 Jan" / "{Esther} took the promise · they owe {debt}." | 0184:1111 |

### Accounts actions that push NOBODY (decision_log at most → owner's daily digest `owner.digest` 0127:338)
| Action | Who is left untold |
|---|---|
| Payment taken (`receive_payment`; not even a decision_log line) | the salesperson; the yard/Sales when it clears "cash first" or an unpaid order at the gate; the Manager who watches the debt |
| Payment corrected / moved / removed / over-paid settled, when no ask was open | the salesperson who took it |
| Invoice sent, statement sent | salesperson |
| Agent settled, commission paid | the agent (decision-rights wants them told; push cannot reach agents) |
| Trip cash counted, with or without a difference | the Buyer; the Manager on a difference (decision-rights expects it) |
| Buyer paid back; Buyer's change taken back; paper bill recorded | the Buyer |
| Supplier bill recorded / credited / paid; consignor settled | Sourcing / Buyer |
| Expense, income, transfer; day counted / closed / reopened / opened; variance booked; payroll; absences; loans; assets | nobody (owner's digest) |

## 3. Money writers
Every RPC below is one transaction, SECURITY DEFINER. "Key" = an idempotency key against a retried call.
| Function (cite) | Who | Cash lines (category) | Also writes | Guard / once? |
|---|---|---|---|---|
| `receive_payment(shop, customer, amount, method, picks, order, ref, over, date, label)` 0169:103 | payment.receive | receipt per bill 'Debt Payment'; before invoice 'Invoice Payment'; rest/deposit 'Debt Payment', no quote_id (`ow_deposit_in` 0165:439) | saved_quotes.amount_paid + payload.payments[]; customers.debt; customer_debt_log | Over-owed refused unless p_over 'change'/'deposit' (OWOVR, OWDEP); no future date. **No key** |
| `counter_sale` 0155:30 | counter.sell / invoice.make | 'Sales Revenue' receipt | order + invoice core | Once for an existing quote; **no key** for a new sale |
| `apply_momo_payment(payment_id)` 0109:206 + 0165:738 | service_role | 'Mobile Money' receipt, momo | order paid, agentPaymentStatus | Once (`applied_at`, row lock). No cap at what is due; UTC date, not Kampala |
| `use_agent_credit` 0109:82 | service_role | none | payments[] creditFrom | Row locks |
| `ow_correct_payment(shop, order, payment, amount, date, account, move_to, to_deposit, remove)` 0165:492 | payment.edit | EDITS or DELETES the receipt | payments, amount_paid, debt, log | Closed-day guard is INSERT/UPDATE only → **a remove on a closed day is not refused by it** |
| `ow_settle_over(shop, order, deposit/change)` 0165:587 | payment.edit | deposit: receipt split, 'Debt Payment'; change: 'Customer Payment' in + 'Change given back' out | debt | Only while over-paid |
| `decide_payment_ask(id, done/declined)` 0130:123 | payment.edit | **none** — status only | payment_asks | A separate call after the correction: the fix can land and the ask stay open |
| `trip_cash_count(shop, trips[], counted)` 0138:382 | trip.cash | per stop 'Stock Purchase' out (always `cash`) = Σ got×price; gap 'Cash Shortage'/'Cash Overage' | purchase_invoices.payments/amountPaid; trips.cash_count; log | Once per trip. Needs cash_given and collected/confirmed (0138:367). **Does not look at pay.own**; adds to a bill with no cap |
| `buyer_payback(shop, handoff, account)` 0154:59 | trip.cash | per stop 'Stock Purchase' out | bills paid; cash_count {own:true}; hand-off done; log | Once |
| `buyer_cash_back(shop, handoff, counted)` 0154:184 | trip.cash | only the gap: 'Cash Shortage'/'Cash Overage' | handoff.cash_back; log | Once; needs payload v≥2, status done, no round |
| `purchase_invoices_born_paid` trigger 0154:250 | on insert of an order's bill | none | bill starts paid by a collected cash trip, **even before the trip is counted** (cashTxnId null) | Order bills only (quote_id) |
| `ow_invoice_core` 0139:85 + 0165:688; callers `invoice_order` 0119:967, `ow_invoice_due_orders` 0184:933 (hourly, 24h after delivery), counter_sale | invoice.make / cron | none | stock, one supplier bill per supplier, debt; a held deposit is used first | Once (invoiced + row lock) |
| `void_invoice` 0176:58 → `void_with_money` 0169:556 | invoice.void (Manager) | refund: **'Refund'** out | or deposit → debt; unpaid supplier bills voided, part-paid ones kept (`void_sale_bills` 0169:491) | Once; OWVMN if money and no choice |
| `cancel_order` 0177:149 → `ow_settle_void_money` 0177:106 | order.cancel (Manager) | refund: **'Refund'** out | or deposit | Once |
| `raise_credit_note` 0184:1631 | credit_note.raise (Manager) | **NONE.** With cash back it stores refund {amount, due:true, account:null} | creditNotes[], stock back, debt | Qty left on the line. See R1 |
| `settle_agent(shop, agent, account)` 0141:259 | agent.pay | 'Agent Payment' in, always `cash`, per prepaid order; 'Agent Commission' out per claim | orders paid; claims paid + cash_txn_id; log | State-guarded; all or nothing; no part payment |
| `pay_dues(shop, dues, account)` 0141:69 | payroll.run | 'Salaries & Wages' / 'Rent' out | dues.paid, payments | Capped at the balance |
| `repay_loan` 0141:139 · `receive_loan` 0141:166 | loan.edit | 'Loan Repayment' out · 'Loan Received' in, net of fees | loans | **No key** |
| `buy_asset` 0141:196 · `dispose_asset` 0141:225 | asset.edit | 'Equipment purchase' out · 'Asset Sale' in | fixed_assets | buy: **no key**; dispose once |
| `set_opening_balance` 0148:304 | debt.open (Manager) | none | debt + log | Before they trade |

### NO server function — the phone writes the tables itself
| Action | Where | Lines / rows |
|---|---|---|
| **Pay a supplier bill** | `payBills` acc:1852 | per bill: insert 'Stock Purchase' out, THEN update purchase_invoices payload (two writes, read-modify-write). Same category as a trip's line; 'Supplier Payment' is allowed but not used here |
| Settle a consignor | acc:6543 | insert a consignSettlement bill, then payBills (three writes) |
| Record a paper bill / their paper on ours / supplier credit | acc:6455-6505 | purchase_invoices only. The credit's `refund` is always null here |
| Hand cash to the Buyer | acc:2712 | hand-off → done. **No cash line, no trip change** |
| Expense · other income | acc:6031, 6047 (`addCash` 5547) | one line, then the log separately |
| Move money | acc:6139 | two 'Account Transfer' rows in one insert, linked by transfer_id |
| Count / close / reopen / opening | acc:1692, 5877 | cash_days. That all three agree is checked **only on the phone** (acc:1716) |
| Book a difference | acc:1722 | 'Cash Shortage' / 'Cash Overage' |
| Correct a payment on no invoice | acc:6228-6249 | up to four separate writes |
| Invoice sent · statement sent · days absent | acc:1893 (`ow_patch_order`) · 1342 · 6868 | no money |

### Guards
| Guard | Cite | Holds |
|---|---|---|
| cash_txns insert policy (category by task) | 0123:97-132 | cash.expense may use ANY payment category except transfer, shortage/overage and customer categories incl. 'Customer Refund' |
| cash_txns update policy | 0123:141 | payment.edit: customer receipts and 'Agent Payment' only |
| **Closed day** `cash_txns_accounts_guard` | 0143:142 | **Only an Accounts login.** Sales, the Manager (incl. refunds), the owner and mobile money can put a line on a closed day |
| A receipt moves with its payment (OWPAY) | 0165:247 | order payments |
| Whole shillings | 0169:858 | cash_txns |
| cash_days_accounts_guard | 0123:286 | who may open/close; counted figures frozen once closed. Does not check count = book |
| purchase_invoices_accounts_guard | 0123:344 | Accounts' own bill: no quote_id, starts unpaid, noStock or consignSettlement; amountPaid only rises |
| saved_quotes money check · Accounts' keys | 0169:337 · 0138:594 | paid = Σ payments |
| dues · claims · trips · hand-offs | 0123:426 · 0123:477 · 0123:517 · 0151:92, 0154:42 | per-row rules |

## 4. Same shilling twice, or never
**Never booked**
- **R1 Credit note cash back.** The Manager's note says "{amt} to pay back", but no RPC pays it, accounts.html has no screen for it (no reader of `refund.due` found), and Accounts may not write 'Customer Refund' (0123 policy). The cash leaves with no line, or goes in as an ordinary expense. (The old console's raiseCreditNote did book it: idx:75177.)
- **R2 Trip never counted.** The order's bill is already "born paid" (0154:250) while the cash line waits for the count: bill closed, cash never out.
- **R3 Cash out with the Buyer.** Handing over writes no line and the day's position has no term for it (acc:1654). Until the count, cash reads short by that amount.
- **R4 Kept extra / shelf goods on credit.** "Pay the supplier for it" creates no bill; bills are born only from orders. It is owed only if someone records a paper bill.

**Booked twice**
- **R5** From R3: the day is closed with the gap booked 'Cash Shortage', then the trip count books 'Stock Purchase' for the same money.
- **R6 Bill paid in Bills, then by the trip.** If the order was invoiced before the trip came back, its bill shows unpaid and payable; trip_cash_count / buyer_payback then adds a second payment, uncapped.
- **R7 Paper bill beside the order's own bill.** Two payables for one delivery; only the phone's "match" choice prevents it. No unique supplier bill number.
- **R8 Void/cancel refund.** Manager's void already writes 'Refund', and Accounts' push says only "· refund {amt} cash": reads like something to pay. Risk of a second line as an expense.
- **R9 Retry on bad signal.** receive_payment, new counter_sale, repay_loan, receive_loan, buy_asset, expense, income, transfer have no key. A repeated payment goes to the next open bill, so only a fully-paid customer is protected.
- **R10 Mobile money.** An agent prompt can land after settle_agent or a typed payment covered the order → over-paid. A typed MoMo reference can be entered twice.
- **R11 Expense form.** The policy also lets an expense be 'Salaries & Wages', 'Rent', 'Loan Repayment', 'Equipment purchase', 'Stock Purchase', 'Supplier Payment', 'Agent Commission', 'Refund'; 'Loan Received' by hand creates no loan. Today only the phone steers away (Rent, for one, is redirected acc:6018).
- **R12 Own-money stop counted as shop cash.** If a trip has both cash_given and pay.own, trip_cash_count accepts it server-side (only the phone filters, acc:6631); buyer_payback then refuses.
- **R13 Bill payment torn in half.** Cash line lands, bill update fails → the bill still shows due and is paid again. Two phones: the later payload overwrites the earlier one.
- **R14 Variance, then the missing line is found** and booked: twice, unless the shortage is reversed by hand (Accounts cannot edit or delete that line).

**Amounts that can disagree:** hand-off amount vs collection_trips.cash_given (two fields; count uses cash_given). v1 hand-offs have no count-back at all.

## 5. Table shapes
| Table | Columns that matter | Cite |
|---|---|---|
| cash_txns | id, date, account ('cash','momo','bank' as text, **no CHECK seen**), type receipt/payment, category (free text), amount, description, time; quote_id; entered_by, photo; transfer_id; covers_from/to; qa | 0001:143, 0047:30, 0105:22, 0076:17, 0095:22, 0167:96 |
| accounts | **No table.** Three fixed text values | — |
| cash_days | PK (shop, date); opening, actual jsonb {cash, momo, bank}; opening_set; closed_at, closed_by | 0001:136, 0105:26 |
| purchase_invoices | id, quote_id, date, payload {supplierId, supplierName, items[], amountPaid, payments[{date, amount, note, via, tripId, cashTxnId}], dueDate, transport, credits[], supplierRef, photo, noStock, consignSettlement, voided, docLog} | 0001:162 |
| suppliers.terms_days | 0–365 | 0106 |
| payment_asks | cash_txn_id, customer_id, quote_id, amount, what (method/amount/bill/day/over/balance), want, note, asked_by*, status sent/done/declined/withdrawn, decided_* | 0130:62, 0165:656 |
| buyer_handoffs | kind (paper_bill, sourcing_fix, trip_cash, item_switch, yard_note, own_money), for_role, ref, payload, status open/done/withdrawn, created_by, done_by/at, cash_back | 0125:87, 0151:68, 0154:38 |
| collection_trips | supplier_id, status, lines[]; cash_given; cash_count {given, paid, expected, counted, diff, cashTxnId, paidTxns[], own, by, at}; pay {own, amount, receipt photo/none, photoPath, at} | 0070:27, 0114:54, 0123:513, 0151:42 |
| agent_commission_claims | agent_id, month, bonus_amount, status requested/paid, paid_at, cash_txn_id; unique (shop, agent, month) | 0014:14, 0038:13 |
| agent withdrawals | **No table** | — |
| supplier_commissions | supplier_id, period, amount; no cash link | 0020:6 |
| dues | kind wage/rent, ref_id, period, due_date, amount (null = not known), days, rate, paid, payload.payments[], absences; unique (shop, kind, ref, period) | 0046:82 |
| rent_agreements · staff pay | premises, landlord, amount, due_day 1–28, start/end_month · pay_basis, pay_rate | 0046:51 · 0046:37 |
| loans | lender, principal, rate_pct, method, term_months, started_on, closed_on, fees, cash_txn_id, payload.repayments[] | 0043:27, 0044:20 |
| fixed_assets | name, category, cost, acquired_on, method, life_months/rate_pct, salvage, disposed_on, loan_id, disposal_cash_txn_id | 0042:17, 0044:35, 0045:16 |
| Consignors | **No table**: stock_lots.consign = supplier id; settled by a consignSettlement bill | 0080 |
| payment_promises | customer_id, promised_on, made_on, amount, note; no kept/broken state | 0089:43 |
| customer_debt_log | customer_id, date, type charge/payment, amount, note, quote_id, cash_txn_id | 0001:79, 0107:66 |
| customer_asks (limit) · statements_sent · decision_log | one open ask per customer · sent_on, due · task, what, amount, ref, before, after | 0184:1137 · 0101:21 · 0119:188 |

## 6. Mobile money
| Question | Answer |
|---|---|
| Typed payment's transaction ID | Optional `p_ref`, ≤40 chars, kept only in cash_txns.description ("· ref X") and payments[].ref (0155, 0169). No column, not unique, never checked. A deposit keeps it in the description only |
| Does the Accounts app send it? | **No**: `recordPayment` passes no p_ref (acc:1910) |
| Agent prompts | agent_mobile_payments (0022:37): external_reference unique; provider_transaction_id nullable, **not unique**; one pending per order (0109:272); banked once (applied_at) |
| airtel_transactions | reference unique (0023:20); airtel_money_id not unique |
| Statement import / matching | **None** for MoMo or bank in the migrations. The momo figure is typed at the day's count |
