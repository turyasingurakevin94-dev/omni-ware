# Manager app on the test shop · review 1

**Date:** 24 Dec 2026. **Tester:** an independent agent, driving `next/manager.html` (rebuilt with `node tools/build-app.js manager` from the working tree at the start, with another agent's edits to `src/apps/manager/money/*`, `orders/*` and `shell/routes.ts` uncommitted) on the test shop (`bash tools/test-shop/setup.sh`, fresh; Postgres `host=/var/tmp/owshop port=5498 dbname=shop`).
**How:** signed in as Ruth through `tools/test-shop/open.cjs` at 360 × 780. Each decision was answered with its primary answer: a real tap on the Today row's pill, or the sheet's primary, or a real mouse drag of the red knob across the track. Tap answers were left to run out their 10 s Undo. Before each answer every `public` table was copied into a scratch schema. Afterwards every changed row was listed (insert, update, delete, by primary key and by column; jsonb by top-level key). So "nothing else moved" below means the diff held only the rows named.

**Verdict:** all 20 morning decisions wrote what the data chapter's W-numbers say, to the right rows, with no stray writes, no HTTP ≥ 400 and no page errors. Undo, the refusal ("Someone else just did this") and the offline keep-and-send all worked. Today's figures after a reload agree with SQL. Four findings should be fixed before the switch:
1. **F1:** the packed-short dock shows two totals on different bases.
2. **F2:** the carton card's "Lasts" is computed wrongly.
3. **F3:** a non-manager is told "Wrong email or password".
4. **F4:** a count taken and an extra kept leave no line in the owner's log.

A few spec questions are listed at the end.

---

## 1. The twenty decisions

The queue at sign-in: 20 rows, and the + badge reads 20. In queue order: counter, on credit? from the yard, Only 567, damaged, Peter, under, credit (age), price coming, credit (limit), a line at 0, credit (no limit), price up, cancel, carton, short, check-in, extra, count, return, void.

| D | Answer given (how) | Expected write (spec) | What SQL shows | Verdict |
|---|---|---|---|---|
| D-4 counter #0580 | **Approved** (row pill, Undo ran out) | W6 → W1: `ow_patch_order` items, `priceReview {state: approved}`; no push (price did not move) | #0580 line 0 `priceReview.state approved, price 13,000`; the gate released it `draft → preparing` (`gateHeldMove` dropped, stageLog `gate:true`). Push 82 `order.pick` "New to pack" to the yard. Log `price.approve` "Approved Padlock at 13,000 for Walk-in" | ✅ |
| D-7 Not paid yet #0574 Ggaba | **On credit · load it** (row; chip 500k · 14 d by default) | W8: `customers` limit and terms, then patch `creditCheck` + `creditAsk.answer`; W33 tell | C005 `credit_limit null → 500,000`, `terms_days → 14`; #0574 `creditCheck {release, limit 500k, withIt 41,250, ask, terms 14}`, `creditAsk.answer {credit}`. Pushes: 84 Musa "On credit · load it", 83 Faith "Credit released", 85 Faith `customer.changed`. Log: `credit.set` (guard) + `credit.release` | ✅ (see F5) |
| D-9 Can't bill itself · Only 567 #0568 | **Bill it** (row) | W12 → `invoice_order` | #0568 `invoiced`, `invoiced_at 2026-12-24`, `invoicedBy`; stock P-WSH 500 → 498, lot 9, stock_log 14. Pushes 86 (`invoice.send`) and 87 (Brian) `order.invoiced`. Log `invoice.make` | ✅ |
| D-16 Damaged · 2 items | Open → **slide** "Written off · 114,000" | W18 `write_off_stock` (2 reports, one call) | Both reports `written_off`; stock P-CEM 90 → 87, P-PAD 16 → 15, lots 1 and 8, stock_log 15–16; pushes 88–89 to Musa; log `stock.writeoff` 114,000. Sent at once, no Undo | ✅ |
| D-22 Peter asks: fewer #0560 | **Agreed** (row) | W28 patch `items`, `agentChange` | #0560 line qty 20 → 12, `agentChange.state agreed`, line `decision agreed`. Log `agent.change` 510,000. No push: P-8 sends only when a supplier line is on it, and this is shelf stock | ✅ (row says "Peter sees", but no push reaches Peter) |
| D-1 Under the shop's price #0552 | **Approved** (row) | W1 | #0552 `priceReview approved 40,000`; gate `draft → preparing`; push 90 `order.pick`; log `price.approve` 800,000 | ✅ |
| D-5 On credit? #0554 Nansana (age) | **On credit** (row) | W7 patch `creditCheck release` | #0554 `creditCheck {release, limit 3M, withIt 2,103,750}`; `draft → preparing`; push 92 Grace `credit.decided`, 91 `order.pick`; log `credit.release` 433,500 | ✅ |
| D-2 Price coming #0562 (no cost) | Open → **Ask Denis** | W5 patch `costAsked` (§5 Q12: no push) | #0562 `costAsked {at, by Ruth}` only. Nothing pushed to Denis; no log line | ✅ by the spec's default (see F7) |
| D-5 On credit? #0564 Kyaligonza (over the limit) | sheet **On credit · 969,000** | W7 | #0564 `creditCheck {release, limit 2.5M, withIt 2,707,000}`; `draft → preparing`; push 95 Brian, 94 yard; log `credit.release` 969,000 | ✅ |
| D-10 a line at 0 #0566 | sheet **Goodwill**, then **Given away · Goodwill** | W13 patch `items[1].givenAway {why}` (then W11 only if delivered) | #0566 line 1 `givenAway {why: Goodwill, by Ruth}`; not billed (still `preparing`, correct); log `price.approve` 3,500. No push | ✅ |
| D-6 On credit? #0570 Mukono (no limit) | sheet, chip **500k · 14 d** (picked), **On credit · 229,500** | W8 + W33 | C003 limit 500,000 / 14 d; #0570 `creditCheck release`; `draft → preparing`; pushes 96 yard, 97 Faith, 98 Faith `customer.changed`; logs `credit.set`, `credit.release` | ✅ |
| D-3 Price up #0572 PVC | sheet **Shop's price · 45,000** | W1 `priceReview changed`, `sellPrice` 45,000 (36,000 × 1.25) | #0572 line `sellPrice 35,000 → 45,000`, `priceReview {changed, was 35,000}`; push 99 Faith "Ruth set a new price". The new total, 540,000, is over the 500k limit D-7 gave Ggaba, so **a new credit hold appeared** (push 100 `credit.hold`, queue 13 → 14). Log `price.approve` 540,000 | ✅ (the hold is the books working; its cause is F5) |
| D-20 Cancel asked #0558 | sheet **Cancelled · #0558** (tap, Undo ran out) | W25 `answer_cancel_ask(yes)` | cancel_asks `accepted`; #0558 `voided`, `status cancelled`, `voidMoney {amount 0, choice none}`; push 101 yard "Cancelled · put it back · #0558", push 102 Grace; log `order.cancel` | ✅ (the log says "#558", see F9) |
| D-24 A carton for the shelf? | sheet **Shelf part OK · 285,000** | W30 `hold_restock_buy(false)` | restock_buys `held → planned`; push 105 `buy.restock` "Shelf part OK · Wall plugs"; log `restock.hold` 285,000 | ✅ write; ❌ evidence (F2) |
| D-12 Packed short #0556 | sheet **Bill what went · 1,552,500** | W14 patch `items` (qty = picked), `pickSettle {went}` | #0556 line 1 qty 10 → 6, `pickSettle {went, lines [{idx 1, ordered 10, picked 6}]}`; pushes 106 Musa, 107 Grace `pick.settled`; log `pick.settle` **amount 1,583,550** | ✅ write; ❌ figure (F1) |
| D-13 Musa's check-in differs | sheet **Take the check-in · −28,000** | W15 `accept_trip_difference` + W16 the note `done` | TR-1009 accepted; buyer_handoffs note `open → done`; pushes 108 Musa, 109 Denis "Ruth took Musa's check-in"; log `trip.difference` −28,000 | ✅ |
| D-15 Not on the list · keep it? | sheet **Keep it · 7,500** | W17 `answer_store_ask(accepted)`, no stock (§5 Q4) | store_asks `accepted`; pushes 111 Musa, 112 `trip.plan`, 113 `bill.record` ("pay the supplier"). **No stock moves** and **no log line** | ✅ to the spec; ❌ log (F4); card wording (F6) |
| D-17 A count to check · Aisle B | sheet **slide** "Count taken" | W20 `accept_stock_count` | stock_counts `accepted`; P-NL4 35 → 34, P-HNG 40 → 43 (the count's deltas −1, +3), lot 12 new, lot 6; push 114 Musa "Ruth accepted your count". **No log line** | ✅ write; ❌ log (F4); card figures (F8) |
| D-18 Return asked #0540 Kato | sheet **slide** "Credit note raised · 212,500" | W22 `raise_credit_note` (one write) | #0540 `creditNotes [CN 1 212,500, restocked]`, `debtCharged 1,269,500 → 1,057,000`; C001 debt 1,269,500 → 1,057,000; customer_debt_log 6 (+212,500); stock P-CEM 87 → 92; invoice_asks `accepted`; pushes 115 accounts, 116 Grace `credit_note.raised`, 117 Musa, 118 Grace `invoice.ask.decided`; 3 log lines | ✅ (F9 for the debt-log type) |
| D-19 Void asked #0548 Ggaba (paid 103,750) | sheet chip **Refund 103,750**, then **slide** "Voided · 103,750" | W24 `void_invoice(refund, account)` | #0548 `voided`, `voidMoney {refund, momo, cashTxnId 7}`; cash_txns 7 `payment · Refund · momo · 103,750` (the money came in by momo: "back the way it was paid" ✅); stock P-PAD +4, P-HNG +10 (lots 14–15); invoice_asks `accepted`; pushes 120 accounts, 121 Faith `invoice.voided`, 122 Esther; 4 log lines | ✅ |

**Extra (the hold D-3 made, #0572 Ggaba):** used for the Undo and the race below. It ended as **Cash first**, answered from the second browser.

### Undo
#0572, sheet **On credit · 540,000**. The strip read "On credit · 540,000 · #0572 · Faith sees it · 8 · Undo". Undo was tapped at 3 s and the next 12 s were watched. **No request was sent and the diff was empty.** The card came back. ✅

### A refusal: two phones, one ask
- **Order patch (W7).** A second browser, also signed in as Ruth, tapped **Cash first** on #0572. The first tapped **On credit** 2.5 s later. The second's write landed at 10 s (`creditCheck.decision cash`, push 124 "Cash first", log). At 12.5 s the first re-read the row (`write.ts:76 change`), found it decided, and **sent nothing**. Its band read "**Someone else just did this · Refreshed**", and the row left the queue. ✅
- **Function (W18).** A fresh `stock_reports` row was put in by SQL, and the app was reloaded and opened on it. `dismiss_stock_report` was then run by SQL as Ruth, and the knob was dragged. `POST /rpc/write_off_stock` came back **400** `P0001 "One of those reports is decided already, or is not this shop's."`. The app said "**Someone else just did this · Refreshed**", and no stock moved. ✅ (The spec's push variant names who and the answer; the band does not. That is minor.)

### Offline
`context.setOffline(true)` **does not stop this harness's writes**: `open.cjs` answers every staging request from Node through `context.route`. The first offline tap (Ask Denis) therefore **reached the database** (`costAsked.at 06:54:52`) while the app showed "Saved 09:54". For a true no-signal test, a second route was added that aborts with `internetdisconnected`. With that:
- The slide read "**Write off needs signal**" (grey lock) and could not go. ✅
- The tap (Ask Denis) was kept in IndexedDB (`ow-outbox/kept`: `askCost [562, 0]`). The bar read "No signal · it sends when back · **1 waiting**". ✅
- Back online, it sent **once** (`ow_patch_order` #0562 `costAsked`) and the outbox emptied. ✅
- **The harness itself:** `open.cjs` should abort its routed requests when the test asks for no signal, or `setOffline` proves nothing. That is a fix to `tools/test-shop/open.cjs:56` (`forward`), not to the app.

### A non-manager signs in
- **Grace** (sales), correct password. Auth succeeds, then `readSession` refuses with "This login is not in the Manager" (`src/core/supabase/read.ts:62`). But the screen says "**Wrong email or password**" (F3). Musa (store) gets the same.
- **Joseph** (owner) gets the **whole Manager app**: Needs you with answer pills, the + with its badge, everything (`MANAGER_ROLES = ['manager', 'owner', 'admin']`, `src/core/manager/supabase/read.ts:22`, kept from manager.html R2). CLAUDE.md and decision-rights say the owner "gets a log and never a queue". This is a question for Kevin (Q-A), not a bug in this build.

---

## 2. HTTP ≥ 400 and page errors

| When | Request | Status · body | Expected? |
|---|---|---|---|
| Every load | `https://fonts.googleapis.com/css2?family=Figtree…` | `net::ERR_FAILED` (console "Failed to load resource") | yes: `open.cjs` aborts the fonts |
| The race on W18 | `POST /rest/v1/rpc/write_off_stock` | 400 `{"code":"P0001","message":"One of those reports is decided already, or is not this shop's."}` | yes: the refusal under test |
| The offline test | `GET /saved_quotes…`, `GET /decision_log…` | `net::ERR_INTERNET_DISCONNECTED` | yes: the route that cut the line |

None from the 20 decisions, the Undo or the reloads. No `pageerror` at all.

## 3. Figures after a reload, against SQL

| Figure | App | SQL | Agree |
|---|---|---|---|
| Sales invoiced · December (before) | 5,348,750 | Σ non-voided bills invoiced in Dec. (with the 2% credit charge): 2,269,500 + 1,938,000 + 150,000 + 887,500 + 103,750 | ✅ |
| Same, after | 5,245,750 | the same, −103,750 (#0548 voided) +750 (#0568) | ✅, but gross of the 212,500 credit note (Q-B) |
| Behind | −68.3M | 95M × 24/31 − 5,245,750 = 68,302,637 | ✅ |
| Grace behind | −24.83M | 35M × 24/31 − 2,269,500 = 24,827,016 | ✅ |
| Stages (before) | Checking 7 · Buying 0 · Packing 7 · On the road 0 | `draft` 7, `preparing` 7 | ✅ |
| Stages (after) | 2 · 0 · 11 · 0 | `draft` 2 (#0562, #0572), `preparing` 11 | ✅ |
| + badge, Needs you | 20 → 2 | the asks left open: #0562 price coming + the test report | ✅ |
| Money · In today | 1,200,000 (cash 200,000 · momo 0 · bank 1,000,000) | today's receipts: bank 1,000,000 + cash 200,000 (the momo refund is a payment out) | ✅ |
| To collect | 4,465,250 · 3 | `customers.debt`: 1,738,000 + 1,670,250 + 1,057,000 | ✅ |
| Age bands | 8–21 d 2,795,000 · over 30 d 1,670,250 | Kato 12 d + Kyaligonza 9 d; Nansana 33 d | ✅ |
| Kato owes after the credit note | 1,057,000 | C001 debt 1,057,000 | ✅ |
| Damaged card "On the shelf 90 → 87" | 90 | stock P-CEM 90 | ✅ |
| Count card "Nails 37 → 36 · Hinges 49 → 52" | 37 / 49 | stock 35 / 40; after Count taken **34 / 43** | ❌ F8 |
| Packed short "Bill what went 1,552,500" | 1,552,500 | the order's total after the write: 1,583,550 (log amount) | ❌ F1 |
| Carton "Lasts ~0 months · Dec 2026 → Dec 2026" | 0 | no wall plugs invoiced this month | ❌ F2 |

---

## 4. Findings

| # | Severity | Finding | Where |
|---|---|---|---|
| F1 | **blocking** (money on screen) | The packed-short dock shows **Bill what went · 1,552,500** without the 2% credit charge, beside **Bill it all · 1,670,250** with it. The bill and the log say 1,583,550. The Today row's amount has the same fault | `src/apps/manager/decide/kinds/short.tsx:26` (`went` sums lines; `all = o.total`); `src/core/manager/today.ts:135` |
| F2 | **blocking** (wrong evidence) | Carton "Lasts": `perMonth` holds the *months the shelf part lasts* (`weeks / 4.35`), and `carton()` then divides the packs by it (`forShelf / perMonth`). With any sales the answer is wrong: 30 sold by the 24th gives 38 where 5 is true. With none it says "~0 months · Dec 2026 → Dec 2026", which reads as "it won't last" when it means "no sales yet" | `src/core/manager/supabase/asks.ts:201`; `src/core/manager/decide-stock.ts:59` |
| F3 | **blocking** (sign-in) | A login with no manager role is told "Wrong email or password". The refusal "This login is not in the Manager" is swallowed: every non-offline error becomes that sentence | `src/ui/Gate.tsx:44` (shared: Sales and the Store gate do the same) |
| F4 | **blocking** (decision rights: the owner gets a log) | **Count taken** (`accept_stock_count`) and **Keep it** (`answer_store_ask`) write no `decision_log` line, and the app adds none. A stock correction by count moves stock with nothing in the owner's log | db functions 0143 / 0157 (no `decision_log` in either); `src/core/manager/supabase/write.ts` `countTaken`, `extra` |
| F5 | question | D-7's limit chips cover "owes + this order" (41,250 for Ggaba) and ignore the customer's other live, unbilled orders (#0560 510,000, #0572 540,000). The picked 500k put the next decision straight into a new hold. The spec rule (§6 "Would owe") is followed, so this goes to Kevin | `src/core/manager/credit.ts` (Would owe); spec 04 §6 |
| F6 | minor (says what does not happen) | Keep it reads "+5 · 7,500 · **on the shelf, at cost**", but nothing goes on the shelf or into the books (§5 Q4 open) | `src/apps/manager/decide/kinds/` extra card |
| F7 | minor | After **Ask Denis** the decision leaves the queue for the session, though it still waits a price. `answered` keeps a key while its ask is still in the books, and it is back only after a reload. Denis gets no push, yet the strip says "Brian sees it" | `src/apps/manager/shell/store.ts:96`; spec data §5 Q12 |
| F8 | minor | The count card draws the count's own `system` (37, 49), not the shelf now (35, 40). Count taken applies the difference, so the shelf ends at 34 / 43, not the 36 / 52 the card implies. (The seed's `system` disagrees with its own stock; on real books the gap is sales made after the count) | count card in `src/apps/manager/decide/kinds/`; `tools/test-shop/seed-asks.sql` count lines |
| F9 | minor (server words) | Log text: "Cancelled order **#558**", "void order #548", "Wrote off **3.000000** × Cement"; a credit note's `customer_debt_log` row is `type payment`, "Auto-sync — INV-0540"; push "Ruth took it back · 5 **bag**" | 0177 / 0176 / 0161 log lines; 0176 debt-log type |
| F10 | minor (words) | "Broken in the rain · **4 bags**" for 3 bags + 1 padlock (one unit for mixed reports); a Lost padlock shows the cracked-bag picture; "Oldest bill **0 d**" when they owe nothing (Mukono's card says "none"); owes "0 → **-103,750**" with a hyphen, where the app uses "−" elsewhere | `src/apps/manager/decide/kinds/loss.tsx:64`; `credit.tsx:32`; `after.tsx:15` |
| F11 | minor (pushes) | `credit.decided` still reads "Credit released / Ruth said yes; the order moves on." (handover word: "On credit"); D-3 tells Faith but not Denis (spec "Faith · Denis see"); D-10 and D-22 send no push though the row says "{X} sees" | 0120 / 0184 words |
| F12 | harness | `context.setOffline` does not cut `open.cjs`'s routed requests: writes still land "offline" | `tools/test-shop/open.cjs:56` |

## 5. Questions for Kevin
- **Q-A:** The owner signs into the Manager app and gets the full decision queue (read.ts:22). Should it let in only `manager` (and admin)?
- **Q-B:** Should "Sales invoiced" and the pace count credit notes off? Today it is gross: #0540's 212,500 note still counts.
- **Q-C (F5):** Should the limit chips cover the customer's live unbilled orders too?
- **Q-D:** A credit note on a bill with the 2% credit charge takes back 212,500 and leaves the 4,250 charge on those goods. Is that intended? **Kevin, 24 Dec 2026: the charge comes back** (216,750 off; 0184 §15, `returnSplit`).
