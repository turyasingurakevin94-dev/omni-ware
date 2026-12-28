# accounts.html — facts for the redesign (7,039 lines, read whole except the CSS, 225-720)

Read from code, not run on a phone. `:N` = accounts.html line. SQL refs = supabase/migrations. ⚠ = problem (all collected in §6).
Contents: 0 frame · 1 screens and figures · 2 taps · 3 writes · 4 pushes · 5 words · 6 problems.

## 0. Frame

| Thing | Fact |
|---|---|
| Opens for | roles accounts, owner, admin, manager (:2305). Gates: `can(task)` from role_tasks (owner/admin: all) |
| Nav (:2433) | Today · Owed · **+** (sheet `money`) · Bills (badge = suppliers whose worst bill is late or due this week) · Cash book |
| Sign-in (:2152-2208) | "The books", EMAIL, PASSWORD, "Sign in", "Forgot password?", "This login has no accounts desk", "Choose a password", "Save and start"; "Which shop?" (:2224) |
| Boot (:2277) | "Opening the books…" · "Could not open the books" + Try again · "Offline — showing what you last saw" · "Could not refresh: …" |
| Load (:1480) | customers, customer_debt_log, products, prices, saved_quotes, suppliers, staff, **cash_txns last 150 days**, cash_days, purchase_invoices, statements_sent, payment_promises, stock_log (400 d, bills only), app_settings, role_tasks, shop_members, dues, loans, fixed_assets, rent_agreements, stock, stock_lots, collection_trips (60 d), agents, agent_commission_claims, invoice_asks (120 d), payment_asks (60 d), buyer_handoffs (open + done trip_cash 30 d) |
| Refresh | every 90 s `refreshLive` (:1462): changeable quotes, 2 days' cash, asks, payment asks, hand-offs. NOT customers, debt log, bills, dues, claims, trips. Whole reload when back after 30 s (:2408) and on `online` (:7035) |
| Offline | snapshot in localStorage `ow-accounts-snap:<uid>` (:1562) is readable; **no outbox, every write fails**: "No connection — nothing was changed. Try again with signal." (failWord :905). Other errors: "Nothing was changed: …" |
| Dates | phone clock (`todayISO` :808); CONSOLE_BOOKS uses its own UTC date (:4092); server functions use `ow_today()` (shop time zone) |
| CONSOLE_BOOKS (:4091-5505) | sealed copy of the console's report formulas; feeds position, reports, payroll, loans, assets, consignors |

## 1. Screens and figures

### Shared formulas
| Figure | Rule | Ref |
|---|---|---|
| Order total / due | Σ priced lines (each rounded, unpriced skipped) + charges − discount − credit notes, ≥0; due = max(0, total − amountPaid) | :1130-1165 |
| Account today | opening (set by hand, else carried: last day's count, else its book) + in − out = book; variance = count − book; states count / agrees (<1) / short / over | :1609-1674 |
| In hand (`inHandBy`) | Σ per account: counted if counted, else book | :1674 |
| Debtor | stored `customers.debt` > 0.5; total = Σ those | :1764 |
| Aging | open charges by age: 0-29, 30-59, 60-89, 90+, "no date" = debt − known | :1745 |
| Invoice due | invoiced + quote terms, else the shop's chaseAfterDays (not the customer's own terms) | :1776 |
| Statement due | owes and none sent in 30 days | :1780 |
| Promise | next promise dated today or later; broken ones disappear | :1773 |
| Bill total / due | Σ qty×price + transport − credits − paid | :1807 |

### Today (`viewToday` :2547-2615)
| Block | Shows / computed | States |
|---|---|---|
| Hero | greeting, day · time, search → Invoices, initials → You. "Money in today · N receipts", "by N people"; total = Σ of ALL receipt lines today (also transfers in, Cash Overage, loans, owner's money ⚠) | — |
| 3 account tiles | today's in, chip "agrees"/"short N"/"over N"/"to count"; tap → account lines or the short | — |
| Close button | "Count and close the day · N of 3 agree" → Cash book; else "{Day} is closed" | — |
| Money strip (:7022) | In hand / Owed to us / We owe (= bills + consignors + loans) / NET, all from the console's balance sheet; → Where the money stands | hidden if it throws |
| "Doesn’t match" (max 5) | order: Sales' asks (Fix / Settle / Check), short/over, "Cash not counted yet" + "Mobile not counted yet" + "Bank not checked yet" (Count/Check), "{cust} · paid no invoice", "Today didn’t open where yesterday ended", "{day} was never closed" (Days; 1 only, of last 13 days) | empty: "Everything matches", "Every count agrees and every payment found its invoice."; >5: "+ N more on the Cash book" ⚠ |
| Due (4 tiles) | "invoices past their terms" → Owed oldest first; "statements ready to send"; "of today’s invoices not sent"; "supplier bills due this week" (dated bills ≤ today+6, late ones included) + sum | 0 shown |
| From {Buyer} (:2663) | "COMES BACK TO US" = Σ trips' (given − paid) + unused cash; "WE PAY {NAME} BACK" = Σ own money; rows; "Their paper · N to record" tiles | hidden when nothing |

### Where the money stands (`position` :5647)
WHAT WE HAVE = in hand + owed to us; WHAT WE OWE = supplier bills (with consignors) + loans; net "to the good / short, if everyone paid today". Wages, rent and costs building up are left out ⚠. Tiles: In hand, Owed to us ("N customers · X over 90 d"), We owe suppliers ("X due this week"), Loans ("next N on D"). "{Month} so far": Sales, Cost of goods, Expenses (opex + depreciation + interest + fees), Profit = console `incomeStatement`. "Your jobs · soonest first" (really a fixed order ⚠): Payroll and rent · Agents · Consignors · Trips’ cash · Loans and assets · Days and openings.

### Reports (:5720, finance.see) — tabs Profit · What we own · Cash flow
Ranges: This week, this month, last month, Pick. Profit: P&L by line, top 4 expenses + "Everything else", weekly bars (max 6). What we own: assets (stock, money, owed, assets NBV, paid ahead) − (loans, bills, wages and rent, costs building up) = "the shop is worth". Cash flow: waterfall; opening from `cashOnHandFor` the day before. Share: Picture / "PDF for the owner". Locked: "Reports need “Every report”". ⚠ cash older than 150 days is not loaded.

### Owed (:3161) and customer account (:3225)
"Owed to the shop, everyone"; band bars filter; chips Oldest first / Invoices / Biggest / Promised / Over limit; search all customers; 40 rows then "Show N more". Row: oldest N days, promised, over their limit, no statement yet. Empty: "Nobody owes in this list".
Account: "Owes, N invoices" or "Deposit · paid ahead"; last statement or promise; limit bar ("the Manager sets it"); open invoices with payment chips; SETTLED (last 2); "N of it has no date"; "Void, credit note, limit, terms — {manager} · ask"; foot: statement, promise flag, "Record a payment".

### Payments
| Screen | Shows |
|---|---|
| Who paid? + take payment (:3347-3459) | debtors by biggest or search. Amount prefilled with the whole debt, bills ticked oldest first ("WHAT IT PAYS"), "On account · no invoice", over: "Give N change" / "Keep N as a deposit", method Cash / Mobile money / Bank. Then "PAYMENT IN", "Outstanding balance", "Send receipt", "Done". No day, no reference box |
| One payment (:3261) | CASH BOOK / DEBT LEDGER / INVOICE; "paid no invoice · tap where it belongs", up to 2 suggestions + "N more open invoices" (find) |
| Correct a payment (:6156) | NOW → AFTER; Invoice, Amount, Account (tap cycles), Day. Blocks: "More than is left on INV…", "That day is closed — reopen it from Days first" |

### Sending
Statements (:3461): queue "To send N", ▲▼, NEXT, Skip, "Share {X}’s", "Shared today"; bands 0-30/31-60/61-90/91+ ⚠; if lines and debt differ: "The lines come to X but their account says Y — check before sending." Invoices (:3653): list, "sent h:mm"/"not sent"; "Send the N not sent" covers invoices dated today only ⚠. Day's pictures (:3760): "Who owes us" → Sales group; "Who we owe" → owner; sent marks not saved.

### Bills (:3810-4021)
"we owe" Σ bill dues (consignors left out); "due by {day}" vs "in hand": "covered N×"/"short by N"/"nothing due this week"; week bubbles; "Pay the late one/next one · {X}"; "Who we owe · soonest first". Empty "We owe nobody". Supplier: "Tick the bills to pay". Bill: "MATCHES"/"SHORT", "CHECK BEFORE PAYING", All/Part. Paid: "PAYMENT CONFIRMED", "Tell {X}".

### Cash book and days
Close (:2945): per account "Book says" + "You counted"/"Phone says"/"Statement says", chip, "Find the N", slide. Account lines (:3029): IN/OUT, today only; tapping an OUT line does nothing. Short (:3063): "Book the shortage/overage". Closed (:3122): "THE BOOKS BALANCE", BALANCED stamp. Days (:5897): 14-day strip, last 7 active days: "Closed, balanced"/"Never closed"/"Today"; Count / Close it / Reopen; late-close dock; opening sheet (:5962).

### The + (:5979)
COMES IN: A customer pays · Other money in. GOES OUT: An expense · Pay a supplier · Wages and rent · Pay an agent. MOVES OR IS WRITTEN DOWN: Move money · A supplier’s bill. Not there: consignor, loan repayment, asset, trip cash, days.

| Form | Defaults and figures |
|---|---|
| Expense (:6020) | cash, Fuel. Fuel·Transport·Rent (redirects)·Power·Water·Airtime (all three = Utilities)·Casual·Other. "this month" = category sum |
| Other money in (:6053) | bank, **A loan** preselected at 20 % a year, 12 months; monthly = first instalment |
| Move money (:6108) | cash → bank; presets "Banked the cash", "MoMo to bank", "Float" |
| Supplier's bill (:6377) | preselects newest bill without paper (60 days); else trip lines or typed lines; due "On delivery" or terms |
| Consignor (:6513) | sold × price − already settled; owed = max(0, …); from cash |
| Agents (:6576) | claims `requested`; cash = due on confirmed orders of prepay agents; net = cash − claims |
| Trip's cash (:6643) | groups by buyer + day; expected = given − Σ got × price; own-money stops excluded with a Pay back row |
| Wages and rent (:6743) | current month only ⚠; owed = Σ max(0, amount − paid); everyone preticked; from bank |
| One person's days (:6818) | calendar, Worked/Half/Sick (paid)/Absent (unpaid); shows the Manager's proposed day |
| Loans (:6886), Assets (:6930, :6973) | left = principal + charges − repaid; next instalment prefilled; NBV straight line; sale gain = price − NBV |
| Ask the Manager (:6299) | Void it all / Credit note, reason, note, before → after |
| You (:4023) | tasks as keys, raw task codes and "migration 0123" on screen (:4057) ⚠ |

## 2. Counted taps today (from Today)
Rules: each tap 1, each typed field 1, slide 1, scan/share 1. "Min" = the shortest honest path with the defaults right; Real = with the usual extras.

| # | Job | Steps | Min | Real |
|---|---|---|---|---|
| 1 | Payment, from a debtor | Owed · row · Record a payment · slide · Done (+amount, +method) | 5 | 7 |
| 2 | Payment, from + | + · A customer pays · who · slide · Done (+search, amount, method) | 5 | 8 |
| 3 | Match a mobile payment that paid no invoice | issue row · Move it to INV · Save the correction (+pick, or find + pick) | 3 | 5 |
| 4 | Correct a payment (account) | account tile · line · Correct it · Account · Save (move invoice: +2) | 5 | 7 |
| 5 | Sales asks: method/amount/bill/day | Fix · Save the correction | 2 | 2 |
| 6 | Sales asks: paid over | Settle · choice | 2 | 2 |
| 7 | Sales asks: balance | Check · "It adds up"/"Corrected" (the correction itself is extra) | 2 | 8 |
| 8 | Send an invoice | tile · Send the N not sent · Share (next: 1 each) | 3 | 3 |
| 9 | Send a statement | tile · Share X’s · Share picture | 3 | 4 |
| 10 | Expense | + · An expense · amount · slide (+kind, note, photo) | 4 | 7 |
| 11 | Other income | + · Other money in · Other · amount · slide (+note, account) | 5 | 7 |
| 12 | Transfer | + · Move money · amount · slide (+slip photo) | 4 | 5 |
| 13 | Pay a supplier bill | Bills · Pay the late one · slide · Done (part pay 7-8) | 4 | 8 |
| 14 | Paper bill, from the Buyer | Record tile · Record the bill | 2 | 3 |
| 15 | Paper bill, by hand | + · A supplier’s bill · supplier · their no. · photo · Keep (new bill: +4 per line) | 6 | 10+ |
| 16 | Supplier credit | + · tile · supplier · A credit from them · + once per unit · Record (10 units = 15) | 6 | 16 |
| 17 | Pay an agent's claim | + · Pay an agent · slide (+pick agent) | 3 | 4 |
| 18 | Cash an agent brings | same door, "Pay an agent" | 3 | 4 |
| 19 | Settle a consignor | money strip · Consignors · slide | 3 | 5 |
| 20 | Pay all wages and rent | + · Wages and rent · slide | 3 | 4 |
| 21 | One person's day | + · Wages and rent · name · day · kind · slide | 6 | 6 |
| 22 | Rent alone | + · Wages and rent · untick each person · slide (5 staff, one hidden) | 9 | 3+N |
| 23 | Loan received | + · Other money in · amount · lender · slide (+rate, fees, 1 per month changed) | 5 | 8+ |
| 24 | Loan repaid | money strip · Loans · slide | 3 | 5 |
| 25 | Asset bought | strip · Loans and assets · Assets · Record an asset bought · cost · name · slide | 7 | 10 |
| 26 | Asset sold | strip · Loans and assets · Assets · Sell or write off · price · slide | 6 | 7 |
| 27 | Count a trip's cash | Count · type · slide | 3 | 3 |
| 28 | Pay the Buyer back | Pay back · slide | 2 | 3 |
| 29 | Take unused cash back | Count · type · slide | 3 | 3 |
| 30 | Hand over trip cash | Cash handed over (no confirm) | 1 | 1 |
| 31 | Promise to pay | Owed · customer · flag · Keep the promise (+day, amount) | 4 | 6 |
| 32 | Ask for a void | Owed · customer · ask link · Void it all · Ask (+invoice, reason) | 5 | 7 |
| 33 | Ask for a credit note | Owed · customer · ask link · + per unit · Ask | 5 | 5+N |
| 34 | Daily close, all agree | Cash book · 3 counts · slide · Done for today | 6 | 6 |
| 35 | Find and book a gap | Find the N · Book the shortage | 2 | 2 |
| 36 | Send the day's pictures | Send pictures · 2 shares | 3 | 3 |
| 37 | Close a missed day | issue row · Close it · 3 counts · slide | 6 | 6 |
| 38 | Reopen a day | strip · Days and openings · Reopen · OK | 4 | 4 |
| 39 | Opening balance | strip · Days and openings · Set today’s opening · field · Set the opening | 5 | 7 |
| | **39 jobs, sum of Min** | | **158** | |

Whole close with one gap and the pictures: 6 + 2 + 3 = 11.
**No path at all**: ask for a credit limit or terms (the link names them, the screen only voids or credits, :6315) · pay a daily-paid worker · pay last month's wages · part-pay or advance a wage · correct an expense, transfer or other income · owner takes money out (Capital Withdrawal is filtered out, :6023) · book a gap on a past day · date an expense or payment on another day · payment on an order not yet invoiced, or by a walk-in.

## 3. Writes
Offline: all fail, nothing queued. "Id then insert" = `next_row_id_blocks` then insert; a retry gets a new id, so **a lost reply can double-book**.

| Job | Call | Tables | One write? | Retry safe? |
|---|---|---|---|---|
| Take payment :1910 | rpc `receive_payment(p_shop_id,p_customer_id,p_amount,p_method,p_picks,p_order_id:null,p_over)`; never sends p_ref, p_date | cash_txns, saved_quotes, debt log/customers (by trigger) | yes | **no key** |
| Correct, on an invoice :6222 | rpc `ow_correct_payment(p_order_id,p_payment_id,p_amount,p_date,p_account,p_move_to,p_to_deposit,p_remove:false)` | cash_txns, saved_quotes, customer_debt_log, customers, log | yes | yes |
| Correct, paid no invoice :6225-6249 | update cash_txns → read+update saved_quotes → update/insert customer_debt_log → read+update customers.debt → log | those 5 | **NO, up to 5** ⚠ | no |
| Close Sales' ask :6253, :2908 | rpc `decide_payment_ask(p_id,p_status)` after the fix | payment_asks | **second call; failure only console.warn** ⚠ | yes |
| Paid over :2907 | rpc `ow_settle_over(p_order_id,p_how)` then the above | cash_txns, saved_quotes, log | 2 calls ⚠ | settles once |
| Send invoice :1893 | rpc `ow_patch_order(p_id,p_patch:{invoiceSends})` after share | saved_quotes | yes (reads first) | yes |
| Statement :1342 | id, insert statements_sent, after share | statements_sent | yes; failure: "Sent — but it was not noted" | may duplicate |
| Expense, other income :5547 | id, insert cash_txns, then decision_log | 2 | money 1, log separate | no |
| Transfer :6139 | two ids, ONE insert of 2 rows, then log | cash_txns, decision_log | money 1 | no |
| Pay bills :1850 | **per bill**: read bill → id → insert cash_txns → update whole purchase_invoices.payload | 2 per bill | **NO** ⚠ cash out but bill open; overwrites others' changes | no |
| Consignor :6546 | id → insert settlement bill → payBills → log | purchase_invoices, cash_txns | **NO** ⚠ | no |
| Paper on a bill :6464, credit :6489 | read, update whole payload, log | purchase_invoices | read-modify-write ⚠ | credit: no |
| New bill :6479 | id, insert, log; then buyer_handoffs → done | purchase_invoices, buyer_handoffs | **2** (told if the second fails) | no |
| Trip cash :6695 | rpc `trip_cash_count(p_trip_ids,p_counted)` | cash_txns, collection_trips, purchase_invoices, log | yes | yes ("counted already") |
| Pay Buyer back :2788 | rpc `buyer_payback(p_handoff_id,p_account)` | cash_txns, purchase_invoices, collection_trips, buyer_handoffs, log | yes | yes |
| Cash back :2845 | rpc `buyer_cash_back(p_handoff_id,p_counted)` | cash_txns (difference), buyer_handoffs, log | yes | yes |
| Hand over cash :2716 | update buyer_handoffs done, log. **No cash line** ⚠ | buyer_handoffs | yes | yes |
| Agent :6615 | rpc `settle_agent(p_agent_id,p_account)` — all their claims and cash at once | cash_txns, saved_quotes, agent_commission_claims, log | yes | yes ("Nothing is due") |
| Wages, rent :6807 | rpc `pay_dues(p_dues,p_account)` | dues, cash_txns, log | yes | yes (capped at what is due) |
| Days :6862 | make the due if missing → update dues → log | dues | 2-3, whole payload | yes |
| Loan in / repay :6091, :6922 | rpc `receive_loan(p_row,p_account)`, `repay_loan(p_loan_id,p_amount,p_account)` | loans, cash_txns, log | yes | **no key** |
| Asset buy / sell :7007, :6963 | rpc `buy_asset(p_row,p_account,p_photo)`, `dispose_asset(p_asset_id,p_how,p_proceeds,p_account,p_nbv)` | fixed_assets, cash_txns, log | yes | buy no, sell yes |
| Count, close, reopen, opening :1688, :5875 | read, then update/insert cash_days; close reloads the books first | cash_days, log | read-modify-write, no version check | yes |
| Book a gap :1722 | id, insert cash_txns (Cash Shortage / Cash Overage) | cash_txns | yes | no |
| Promise :6278 | id, insert, log | payment_promises | yes | no |
| Ask the Manager :6347, take back :6353 | insert invoice_asks; rpc `withdraw_invoice_ask(p_id)` | invoice_asks | yes | no |
| Photo :6008 | upload to bucket bill-photos before the slide | storage | orphan if abandoned | — |

decision_log inserts from the phone (:5562) can fail alone: "Done — but the line for the owner’s log did not save".

## 4. Pushes that reach Accounts
`pushOpen` :2350; runs only after a full reload succeeds; does nothing offline.

| Kind (title) | Sent to task | Opens |
|---|---|---|
| trip.cash ("A trip/round is back — settle its cash") | trip.cash | Today + the trip's cash |
| trip.cash.ask ("A trip needs cash") | trip.cash | Today; the scroll to its row never works: no element has id `ho_…` (:2349) ⚠ |
| bill.due ("A supplier bill is due tomorrow") | bill.pay | Bills + the bill |
| payment.ask ("A payment to correct") | payment.edit | Today + its screen; nothing if the payment is older than 150 days |
| order.invoiced ("Invoiced — send it") | invoice.send | the Invoices list, not that invoice ⚠ |
| bill.paper ("A paper bill to record") | bill.record | Today + the bill filled in; Bills if recorded |
| **Not routed** ⚠ | | |
| trip.own_money ("Pay {Buyer} back", 0151) | trip.cash | app only |
| invoice.ask.decided ("Your void/credit ask was decided", 0131) | the asker | app only |
| invoice.voided, credit_note.raised (0184) | invoice.send | app only |
| delivery.checked ("… came in", the delivery note, 0183) | bill.record | app only |
| store.ask.decided (extra goods kept: pay the supplier, 0183) | bill.record | app only |

Not found as a push to Accounts: an agent's commission claim, cash an agent brings, wages or rent due, a loan instalment due, a day not closed. A promise pushes the Manager (promise.made), not Accounts.

## 5. Words on screen
| Where | Exact words |
|---|---|
| States | agrees · short · over · to count · Agrees · Short · Over · changed · to pay · count in · paid · part paid · on credit · sent h:mm · not sent · late · covered · not enough · days not set · full month · N behind |
| Sales' asks | "{X} asks: correct the method/the amount/the bill/the day" Fix · "asks: settle N paid over" Settle · "’s balance doesn’t add up" Check · "Keep it" · "Keep as a deposit · N" · "Change given back · N" · "Not paid over · keep it as it is" · "It adds up" · "Corrected" · "Kept as it is · they are told" · "Closed · Sales is told" |
| Buyer | "Pay {X} back · own money" Pay back · "T-xxxx is back · count its cash" Count · "N no round used" Count · "{X} needs cash · {supplier}" Cash handed over · "Handed over · {X} is told" · Record · Noted · "no receipt: nothing to record" · "Paid back" · "Counted back" · "Taken in · …" |
| Slides | Slide to record N · pay {X} N · settle N · settle with {X} · pay wages and rent · save {X}’s days · repay N · record the sale · write it off · move N · take in N · close {Day} |
| Red/navy buttons | Record a payment · Save the correction · Move it to INV-… · Record the bill · N · Keep their paper on … · Record the credit · N · Ask {X} · void/credit note N · Take the ask back · Keep the promise · Set the opening · Done for today · Send pictures · Reopen it from Days |
| Agents | "We pay them" · "They bring us" · "Commission claims" · "Cash an agent brought · count it in" · "claim less the cash they hold" · "{X} hands over N" · "you pay {X} N" · "Nothing with the agents" |
| Consignor | "Consignor · their goods on our shelf" · "We owe them for what sold" · "last settled … / never" · "No consignment" |
| Payroll | "Who is due" · worked/absent/half/sick, paid · "the Manager proposes days · you set them" · "Rates are the owner’s · each pay is its own line in the log" |
| Manager ask | "Asked {X} · … waiting for {X}" · "{X} decides / nothing changes until she does" ⚠ · "You are told what is decided" |
| Owner | "the owner sees it in the log" (nearly every dock) |
| Dead ends | "Every trip is counted" · "No trip is waiting to be counted" · "That payment is not in the last five months of the cash book" · "No customer on this payment — the owner corrects it" |

## 6. Problems
### A. Books can go wrong
1. **Paying a supplier is 2 writes per bill** (:1850-1878). If the second fails, the cash is out and the bill still says owed: it can be paid twice. The consignor uses the same path after its own insert.
2. **Correcting a payment that paid no invoice is up to 5 writes** (:6225-6249). If a later one fails, the toast still says "nothing was changed" though the cash line has moved (that path never sets `S.landed`).
3. **No idempotency key** on take payment, expense, income, transfer, loans, buying an asset, bill, credit. On a bad signal a lost reply plus a retry books it twice.
4. **"Cash handed over" books nothing and has no confirm** (:2716): the drawer reads short until the trip is counted, so a same-day close fails or gets a false shortage.
5. An answered ask can stay open: `decide_payment_ask` failure is only a console warning.
6. "Corrected" on a balance ask closes it without checking the two figures now agree.
7. Agent cash is booked at the full amount due; nobody types what was counted (:6608), unlike a trip.

### B. Same figure, two rules
1. Owed to us: Owed sums debts above 0.5; the strip, position and balance sheet sum all balances **including deposits as negatives** (:5499). They differ by the deposits.
2. We owe: Bills = bills; strip/position = bills + consignors + loans; balance sheet also adds wages, rent, costs building up. So "NET" is not "the shop is worth".
3. In hand: Bills, forms and closes use the count when counted; strip, position and balance sheet use the console's `cashOnHandFor` with the raw account name.
4. "Money in today" includes transfers, overages, loans and owner's money: moving 1M from cash to bank shows as 1M in.
5. Statement bands (0-30/31-60…) and Owed bands (0-29/30-59…) disagree.
6. Terms: late invoices use the order's or shop's terms; the account header shows the customer's.
7. Invoice preview hides charges and discounts, so its lines need not add up to its Total (:3694); the shared picture shows them.
8. Creditors picture counts suppliers paid to zero today; Bills does not.
9. Only 150 days of cash are loaded: longer cash flow, opening cash and owner totals are cut short with no warning.
10. The day: phone clock, UTC (reports) and shop time (server) can be three dates between 00:00 and 03:00.
11. Test (qa) cash is dropped at boot but comes back with the 90 s refresh (:1473); test orders are not filtered from the counts read here.

### C. Dead ends
1. **A past day with a gap cannot be closed**: closing needs all three to agree, and booking a gap works on today only (:3116); the dock says to book it "from the cash book of that day", which has no screen.
2. **A daily-paid worker cannot be paid from here**: this app only displays `days` and never sets it, so unless the row already has days (set elsewhere) the pay stays "—", "days not set".
3. **Wages show the current month only** (:6713): on the 1st, last month's unpaid wages vanish.
4. "+ N more on the Cash book": the Cash book lists none of them. Three "not counted yet" rows every morning fill the five places first.
5. Expense, transfer and income lines cannot be corrected (OUT lines are inert, :3058), though a failure message says "correct that line in the cash book".
6. "limit, terms · ask" has no way to ask for either.
7. "Today reminds you on the day" (promise, :6272): Today has no promise row; a broken promise disappears everywhere.
8. Invoices made overnight or earlier are never in "not sent": that includes the automatic one 24 hours after delivery.
9. A payment ask on cash older than 150 days is hidden (:2567).

### D. Too many taps
Rent alone (untick every person; preticked, some hidden behind "show them") · credits, credit notes and loan months one tap per unit · asset bought 7-10, buried under the strip · consignor, loans, days not in the + · agent's cash sits under "Pay an agent" · the most common income choice is behind a preselected loan · Pick account by cycling · 3 taps to send one invoice after its own push.

### E. Words against docs/audit/GLOSSARY.md
| On screen | Glossary |
|---|---|
| "Record a payment" | Take payment |
| "On account · no invoice", "on account" | Deposit (never "on account") |
| "round", "no round used", "T-xxxx is back" | Trip; "back at the yard" |
| "balance doesn’t add up" | Being checked |
| raw task codes, "migration 0123" on You | no system words |
| "nothing changes until she does" (:6331) | people by name; no guessed pronoun |
| "Keep the promise", "Promise kept" (= saved, reads as fulfilled) | not in the glossary; needs a word |
| "Doesn’t match · N to look at" | Needs you |
| "the Buyer", "the Manager" when a name exists | the person's name |
| no "Live/Updating/Not sent" states | Sending and loading table |
