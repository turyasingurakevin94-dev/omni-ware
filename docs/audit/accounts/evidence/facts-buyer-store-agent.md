# Accounts ↔ Buyer, Store, agents, Owner, supplier, worker — hand-off facts

From reading code only; nothing was run and the live database was not read. Paths are relative to `/home/user/omni-ware`.
Short names: **A** = `accounts.html`, **trip.ts** = `src/core/buyer/supabase/trip.ts`, **B/** = `src/apps/buyer/`, **S/** = `src/apps/store/`, **0nnn** = `supabase/migrations/0nnn_*.sql`.
Names: Denis = Buyer, Musa = Store, Esther = Accounts, Ruth = Manager.
"Unrouted" = the push reaches the phone, but Accounts' `pushOpen` (A:2350-2377) has no case for it, so it opens nothing specific.
Accounts' reserved migration is **0197** (latest on disk: 0195).

Routed today: `trip.cash`, `trip.cash.ask`, `bill.due`, `payment.ask`, `order.invoiced`, `bill.paper`.
Sent to Accounts' tasks but unrouted: `trip.own_money`, `delivery.checked`, `store.ask.decided`, `invoice.voided`, `credit_note.raised`.

---

## 1. The hand-offs

### 1a. Buyer

| Hand-off | Sender does / what is written | Sender's words | Push (exact) → lands | Accounts' words and write | Answer back |
|---|---|---|---|---|---|
| **Cash asked** | `askCash` trip.ts:39-59: insert `buyer_handoffs` kind `trip_cash`, ref `round:<id>`, payload `{supplierIds, supplier, stops, amount, for, v:2}`. A changed sum withdraws the old ask (:54) | Slide "Send cash ask to Esther" (B/trip/Plan.tsx:98); then "Cash ask · Waiting", "Esther told → Esther gives → Go" (:157-161); toast "Sent to Esther" (:67). Offline: "Saved on this phone · Sends when online" | `trip.cash.ask` "A trip needs cash" / "Denis — 1,000 for {suppliers}" (0131:176-179) → its row on Today (A:2357) | "Denis needs cash · {suppliers}", button "Cash handed over" (A:2695) | — |
| **Ask taken back** | `takeBackCash` trip.ts:69-76: status `withdrawn`, only where `open` | "Take back the ask", "Esther's ask goes · she is told" (Plan.tsx:131); "Ask taken back · Esther told" (:115); refused: "Esther has given it" | **None.** 0131 pushes only on insert-open and open→done | Row goes on the next refresh | — |
| **Cash given** | — | — | — | `ACT.hocash` → `handoffDone` A:2711-2723: status `done`, matched on id only. **No cash_txns row** (0154:26-27 says so). Log written separately from the phone. Toast "Handed over · Denis is told". No amount field: gives exactly what was asked | `trip.cash.ready` "Cash for the trip is ready" / "{amt} for {sup} — collect it from Esther" (0131:182-184) → Buyer's trip (B/shell/pushes.ts:31). Buyer shows "Cash in hand", "Esther gave · 9:12" (B/trip/On.tsx:156-158) |
| **Topped up** | Does not exist. `askCash` refuses "The cash for this trip is already asked". Buyer may pay up to 30% off plan (trip.ts:186) | "left in hand" goes negative (B/trip/StopCard.tsx:139) | None | Nothing | — |
| **Counted back** | `handIn` trip.ts:235-265: trip `collected`, `pay {own:false, amount, receipt:'none'}` | "Cash back to Esther" = max(0, given − paid) (`src/core/buyer/rules.ts:297`); "Esther · 🔔 Cash back" (B/trip/Done.tsx:80-85) | `trip.cash` "A trip is back — settle its cash" or "A round is back — settle its cash" / "From {sup}…: the change and the receipts." (0183:699-701) → cash page (A:2353) | "Should come back", "You counted", "Agrees / Short / Over", slide "Slide to take in X". RPC `trip_cash_count` 0138:382-500: Stock Purchase per stop, bills marked paid, difference to Cash Shortage/Overage, `cash_count`, decision_log | **None.** Buyer app never reads `cash_count` |
| **Own money, pay-back** | **Nothing in the new Buyer app writes `own_money`** (0 hits in `src/`, `buyer.html`); trip.ts:233 says it is left out | None | `trip.own_money` "Pay Denis back" / "{amt} of Denis's own money…" (0151:166-174) — **unrouted** | Full page exists: "Pay Denis back" (A:2743-2798); RPC `buyer_payback` 0154:59-179 | None |
| **Cash no trip used** | No "give it back" action. `pendingCashAsk` finds today's ask only, so yesterday's unused cash leaves the Buyer's screen | None | None | "Cash no round used" (A:2802-2836); RPC `buyer_cash_back` 0154:184-243 books only the difference; `cash_back` stamped. Loads 30 days (A:1446) | None |
| **Paper bill / receipt** | **No app writes `paper_bill` any more**; `pay.receipt` is always `'none'` | None | `bill.paper` "A paper bill to record" (0151:131-137) → routed (A:2371), never fires | "Their paper · N to record" → bill form (A:2734) | — |
| **Bill recorded** | — | — | — | `brsave` A:6377-6487: direct insert, `quote_id null`, `noStock:true`, `amountPaid 0`; or paper put on an existing bill. Log is a second write | None |
| **Supplier credit** | No sender in Buyer or Store | — | None | "A credit from them", SC-0001 in `payload.credits[]` (A:6489-6504) | Supplier app subtracts it (supplier-portal/index.ts:191-201) |

### 1b. Store

| Hand-off | What is written | Store's words | Push (exact) → lands | Accounts |
|---|---|---|---|---|
| **Trip checked in** | `receive_trip` (0157:172; `src/core/store/supabase/yard.ts:73-83`) | — | `trip.checked` → Buyer (0183:728) | Not told; the cash count does not wait for it |
| **Difference at check-in** | Same call | — | `trip.difference` "Musa's check-in of Denis's trip · 2 pc differ" → Manager (0183:708-711); then `trip.difference.decided` → Musa (:715) | **Never told**, though its count uses the Buyer's quantities |
| **Rider's trip handed in** | yard.ts:112: trip `collected`; no `pay` written | "Denis pays X from his phone", "Denis paid X · Esther checks his receipt" (S/in/Ride.tsx:152, 196, 66) | As trip back | Cash is grouped under the rider (`assigned_worker_id`), not the Buyer who holds it (A:6632; 0138 `buyer_name`) |
| **Supplier's delivery** | Counts only. **The photo is never uploaded** (S/in/Delivery.tsx:77-89) | "Their delivery note · take a photo · Esther gets it" (:158); "Esther has the note" (:64); "Esther checks the note · against X's bill" (:71) | `delivery.checked` "Hima Cement · 100 bag came in" / "Checked in at the yard · the delivery note." → `bill.record` (0183:725) — **unrouted** | No row for "delivery to bill"; `tripsToCount` leaves out `__supplier__` |
| **Extra goods kept** | `answer_store_ask` 0184:1285: goods on the shelf at a cost; no bill | "Esther pays {supplier} for it" (S/in/CheckedIn.tsx:151) | `store.ask.decided` "Ruth: keep it" / "{what} · kept for the shelf: pay the supplier for it" (0183:797-799) — **unrouted**, no amount | No row, no bill |

### 1c. Agents

| Hand-off | What is written | Agent's words | Push | Accounts |
|---|---|---|---|---|
| **Claim** | Edge `agent-claim-commission` (index.ts:146-149): `agent_commission_claims` `requested`; after month end; server works out the sum | "August bonus · ready to claim" → "Claim it" → "Claim submitted" → "Claimed" → "Paid" (agent.html:15533) | **None** | "Commission claims", "bonus for August · asked 2 Sep", "to pay" (A:6595). No refuse or question state |
| **Cash brought** | **Nothing written** | "Cash at the counter · Hand it over at the shop"; "They mark it paid — this screen turns green" (agent.html:12352-12515) | None | "Cash an agent brought · count it in" = **every** confirmed, unpaid prepay order (A:6569-6573) |
| **Settled / paid** | `settle_agent` 0141:259-326: full balance of every such order into cash, and every requested claim paid | Order turns paid; claim "Paid", on refresh | **None**, though Accounts says "The agent sees it paid" (A:6603) | "Slide to settle with X": no counted amount, no choice of order |
| **Agent's mobile money** | `apply_momo_payment` 0109:206: cash_txns `momo` + the order | "Pay now…" | None found | Lands in the cash book; a prompt in flight is not shown |

### 1d. Owner, supplier app, worker

| App | Facts |
|---|---|
| **Owner** | Reads `decision_log`, 62 days (owner.html:1368, 3631). Logged inside the RPC (safe): trip count, pay-back, cash back, agent settle. Logged from the phone after the write (can be lost): cash handed over, bill recorded, supplier credit. |
| **Supplier** | Balance = bill total (after credits) − paid; same rule as Accounts (supplier-portal:191-201 = A:1807-1812). No push when a bill is paid. Copy says "When the shop counts your goods, the bill shows here" (supplier.html Money), but a bill is raised at invoicing or when recorded. |
| **Worker** | No Accounts hand-off found in `worker.html`. |
| **Console** | `markClaimPaid` (index.html:89773) is a second way to pay a claim, written in two steps. |

---

## 2. Where they disagree

### High

| # | Disagreement | Evidence | Fix | Who |
|---|---|---|---|---|
| 1 | **False shortage on a carton with a shelf part.** Buyer's "paid" includes the shelf part; Accounts' does not. "Should come back" is too big by that part, it is booked as Cash Shortage, and the shelf purchase is not booked | trip.ts:182-214 (`extra` "never the line's") vs 0138 `paid_t` = Σ line paid; A:6634 | Count from `pay.amount` per stop; book the shelf part as Stock Purchase | DB 0197, Accounts |
| 2 | **Buyer paid more than the cash given.** Buyer shows 0 back. Accounts expects a minus; counting 0 books a **Cash Overage**, and Denis is never repaid | rules.ts:297 `Math.max(0,…)`; 0138 `diff := counted - (given - paid)` | Same count shows "Pay Denis X"; Buyer shows "Esther owes you X" | DB, Accounts, Buyer |
| 3 | **Own money is built at one end only.** Page, RPC and push exist; the Buyer cannot send it | 0151:166; 0154:59; 0 hits in `src/` | Decision needed: use fix 2 as the only own-money path and retire the page (smaller), or add it to the Buyer | Kevin, then Accounts/Buyer |
| 4 | **Agent cash can be booked without being received.** The list is unpaid orders, not cash brought; one slide books them all | A:6569-6573; 0141:259-326 | Title "Agents' orders to pay"; pick orders; type the cash counted; pass both to the RPC | DB, Accounts |
| 5 | **Delivery note never reaches Esther.** Store says she has it | Delivery.tsx:64, 71, 158 vs :77-89 | Upload the photo and store its path; route the push; add a "Delivery to bill" row | Store, DB, Accounts |
| 6 | **Extra goods kept: stock with no debt.** Everyone is told Esther pays; Accounts has nothing to pay | 0184:1285; 0183:797; CheckedIn.tsx:151 | Put quantity, cost and supplier in a "Bill to record" row; route the push | DB, Accounts |
| 7 | **A supplier can be owed twice.** (a) A paper bill has no order, so invoicing raises the order's bill again if order goods were typed in. (b) A bill for shelf goods paid on a cash trip is not born paid | (a) A:6479 `quote_id: null`; 0139 `ow_invoice_core` looks for `quote_id` + supplier only. (b) 0154:250 returns when `quote_id is null`. Partly guarded: the pre-fill leaves order lines out (A:6371) | Save trip and order ids on the bill; the invoice and the born-paid trigger check them | DB, Accounts |
| 8 | **Cash with Denis is missing from the close.** Giving writes nothing, so the book still counts it in the drawer and the day looks short | 0154:26-27; `cashOnHandFor` A:4114 reads cash_txns only | Show "With Denis · X" at the close and take it off what the drawer should hold | Accounts (maybe DB) |
| 9 | **Withdrawn ask can still be paid.** Buyer says "Esther told"; no push goes. A stale screen turns withdrawn→done, and Denis gets no push | Plan.tsx:115, 131; A:2711 no status filter; 0151:81-113 does not stop it | One RPC to give cash: only if `open`, with the log inside; push on withdraw | DB, Accounts |
| 10 | **Claims are silent both ways** | No trigger on `agent_commission_claims`; A:6603 | Push the claim to `agent.pay`; push "paid" to the agent (needs `agent-nudge` to read the outbox, 0194 header) | DB, Agent |

### Medium

| # | Disagreement | Evidence | Fix | Who |
|---|---|---|---|---|
| 11 | Count result reaches nobody. Accounts says the Manager is told; no push exists. Buyer never sees agrees/short/over | A:6682; 0138 writes log only | Push to Buyer (always) and Manager (short/over); Buyer shows the result | DB, Buyer |
| 12 | Two trips in one day are one count in Accounts, two in the Buyer | A:6631 key worker+day; push is per trip | Group by trip (`ow_trip_round`) | Accounts |
| 13 | Receipts are promised but never sent | 0183:700 "and the receipts"; Ride.tsx:66, 196; trip.ts `receipt:'none'` | Drop the words, or bring the photo back (Kevin) | DB, Store |
| 14 | Check-in difference never reaches Accounts: goods paid for that did not arrive | 0183:708-715 | When Ruth takes the yard's count, tell Accounts "{supplier} owes X" | DB, Accounts |
| 15 | Cash just given looks unused while Denis is still out; the trip is stamped only at the first stop done | trip.ts:112-153; A:1444, 2694 | Call it "With Denis"; offer Count only next day or when he gives it back | Accounts |
| 16 | Unused cash leaves the Buyer's app next day; no way to give it back | `src/core/buyer/supabase/rows.ts:139-142` | Keep it on Today: "Give back to Esther · X" | Buyer |
| 17 | Rider's trip: cash counted against the rider | A:6632; 0138 `buyer_name` | Use the hand-off's asker | DB, Accounts |
| 18 | No top-up, and no giving a different amount | trip.ts:39; A:2716 | Amount field on give. Skip top-up: fix 2 covers it | Accounts, DB |
| 19 | Agent told to pay before Accounts lists the order: agent opens Pay when all suppliers said yes, Accounts waits for `shopConfirmedAt` | agent.html:7806-7812 vs A:6571 | One shared rule; which one is a question for Kevin | Agent or Accounts |
| 20 | Pay-on-delivery agents owe the shop ("Settle up · X owed") but are not on Accounts' Agents page | agent.html:7845 vs A:6571, 0141:286 | List them too | Accounts, DB |
| 21 | An order the agent cancelled still shows as cash to collect; mobile money in flight is not shown | 0 `agentCancel` checks in A; none in 0141 | Leave cancelled ones out; badge "MTN prompt out" | Accounts, DB |
| 22 | Supplier hears nothing when paid; its bill copy is wrong | supplier.html Money | Correct the copy now; push later | Supplier |
| 23 | Five pushes to Accounts open nothing | A:2350-2377 | Route all five | Accounts |

### Low

| # | Disagreement | Fix |
|---|---|---|
| 24 | "Round", "T-XXXX" (Accounts, 0183 push) vs "Trip" (glossary) | "Trip" everywhere |
| 25 | "Musa counts it in" (B/today/Cards.tsx:79, 86; Done.tsx:65, 73; HandIn.tsx:84; Told.tsx:31) vs "checks it in" | "checks it in" |
| 26 | "Cash back to Esther" vs "Should come back" vs "settle its cash" | "Cash back"; button "Count" |
| 27 | "Cash handed over" vs "Esther gave" | "Give cash" → "Gave" |
| 28 | "Bonus / Claimed" (agent) vs "Commission claim / to pay" (Accounts) | "Bonus": Asked → Paid; add to glossary |
| 29 | Unused cash over 30 days old, and unclaimed bonuses over 3 months old (agent.html:6193), drop out of sight | Keep listing until settled |
| 30 | Owner calls it "Count a trip's cash"; Accounts adds "pay the Buyer back" (A:5524) | One label |

---

## 3. Changes per app

| App | Changes (disagreement #) |
|---|---|
| **DB 0197** | `trip_cash_count` from `pay.amount`, paid-over → owed to Buyer (1, 2) · `give_trip_cash` RPC: open only, amount, log inside (9, 18) · push on withdraw (9), on count to Buyer/Manager (11), on claim and on paid (10) · `settle_agent` takes orders + counted amount, skips cancelled, includes pay-on-delivery (4, 20, 21) · trip/order ids on bills, checked by invoice and born-paid (7) · bill rows for deliveries and kept extras, note path (5, 6) · difference decided → Accounts (14) · Buyer from the hand-off, not the rider (17) · push words (13, 24) |
| **Accounts** | Route the five pushes (23) · "With Denis" on Today and at the close (8, 15) · count per trip, with "Pay Denis X" (2, 12) · amount on give (18) · "Bill to record" rows for deliveries and kept extras (5, 6) · agents: pick orders, count cash (4, 20, 21) · true "told" words (10, 11) · words (24, 26-28) |
| **Buyer** | "Esther owes you X" when paid over (2) · Esther's answer: Agrees / Short / Over (11) · unused cash stays, "Give back" (16) · "checks it in" (25) · own money only if Kevin keeps it (3) |
| **Store** | Upload the delivery note, or stop saying Esther gets it (5) · drop "checks his receipt" unless receipts return (13) |
| **Agent** | Claim asked/paid push (10) · same "ready to pay" rule as Accounts (19) · "Bonus" words (28) · old unclaimed months stay (29) |
| **Owner** | One label for trip cash (30). Otherwise none; safer logs come from 0197 |
| **Supplier** | "When the shop records your bill, it shows here" (22) |
| **Worker** | None found |
| **Console** | Retire `markClaimPaid`, or have it call `settle_agent` |

**Questions for Kevin:** own money, keep or retire (3) · receipt photos, bring back or stop promising (13) · which rule opens an agent's payment (19).

**Not checked:** live data (how often any of this has happened), whether deployed functions match the repo, and whether any phone still runs the old Buyer app and can still send own money or paper bills.
