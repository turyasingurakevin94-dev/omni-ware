# Supplier app: every hand-off with the shop

Made for the redesign (docs/audit/supplier/GOAL.md), 28 Dec 2026, from the code: `supplier.html`, `supplier-portal`,
`supplier-accounts`, migrations 0132, 0133, 0194 and 0197, and the source of the Buyer, Sourcing, Accounts and Store apps in `src/`.
Read from the repo; nothing was checked on the live database. The Main board of the canvas draws the same table: both come
from `docs/canvas/supplier-agent/tools/handoffs.py`.

## 1. The hand-offs

One word per hand-off, the same on both sides. **(new)** = nothing is sent today. *(new words)* = sent today, says it differently.

<!-- made:handoffs -->
<!-- /made:handoffs -->

**How a push reaches a supplier.** In the app: a push to their phone. Not in the app, or pushes off: the WhatsApp message Denis and
Moses send today, with the link that opens the same ask. The shop's button is one: Ask. The app picks which.

**An answer can be changed** until Denis sets off (or Moses saves): 10 seconds of Undo first, then "Change" on the row.

## 2. The words

| The supplier taps | Then both sides see | Replaces |
|---|---|---|
| Yes · all 2 | Yes | Have it · Swipe to send · "has everything" · "Said have all" · Yes · same |
| 40 of 60 | Short · 40 of 60 | "is short on some lines" · Not found |
| Out | Out | ✕ · none · "has none of it" · Out of stock now · Not found · They don't have it |
| the new figure | New price · 27,000 (24,000) | Changed · Price up / down · Cost up · "sent a price" |
| All same | All same · Same | Still the same · Still right · Mark checked · "still" |
| Ready | Ready · 56 of 60 | Have it ready · get it ready |
| Not right + why | Not right → Corrected · Kept as it was | Tell the shop · query |

What the shop says to them: Asked · Asked again · Not needed · Coming · Not today · Collected · Checked in · Goes back to you ·
Price saved · Listed · Bill 2207 (never PINV-0405) · due Sat 24 Oct · late 3 days · Paid · Cash / Mobile / Bank · Taken off · Goods left with us.

On the order's line in the Buyer, Sales and the Manager nothing changes: Yes makes it **Found**, Out makes it **Not found**.
Those are the line's state in the shop; the supplier's answer is Yes, Short, Out or New price.

## 3. Where the two sides disagree today

| # | What | Where | Closed by |
|---|---|---|---|
| D1 | A supplier hears nothing, ever: no subscription table, the page never subscribes, the server sends no WhatsApp | supplier.html:1655; 0103 has it for agents only | 0198 a, b |
| D2 | **Short** reaches Denis as **Not found on every line** of that supplier; the "40" and the note are on no screen of his | core/buyer/supabase/write.ts:244-261 | Buyer 1 |
| D3 | A new price given with an order lives in a note Denis cannot see | same | Buyer 1, 0198 c |
| D4 | The supplier's app shows orders Denis has **not asked** about yet (any order in Checking that names them) | supplier-portal:413-423 | 0198 c |
| D5 | Asked again after "none" or "short", the supplier sees nothing | supplier-portal:434 | 0198 c |
| D6 | "Ask again" books the ask and sends nothing | apps/buyer/replies/Replies.tsx:141 | Buyer 2 |
| D7 | An order cancelled, changed, or bought elsewhere: the supplier is not told and may pack it | supplier-portal:676-695 | 0198 b |
| D8 | "Still right" pushes nobody, and never counts to Moses's day | 0194:514; core/sourcing/prices.ts:15 | 0198 d, Sourcing 1 |
| D9 | A new price pushes Moses, whose app has no screen for it; only the old console can answer | apps/sourcing/shell/pushes.ts:32 | Sourcing 1 |
| D10 | An accepted supplier price is stored as `supplier`, which does not count to the day's share | core/sourcing/prices.ts:15; 0194 | 0198 d |
| D11 | Moses asks for prices on WhatsApp and the app does not know; the app asks for its own three, older than 30 days whatever the shop set | core/sourcing/supabase/read.ts:33; supplier-portal:639 | 0198 d |
| D12 | Moses asks for an item the shop doesn't have: not in the supplier's app at all | core/sourcing/supabase/write.ts:113 | 0198 d |
| D13 | Offers (add, new) push nobody and no app lists them | 0194:514 | 0198 d, Sourcing 2 |
| D14 | The shop's reason for declining is typed "they see it in their app"; the app never gets it | supplier-portal products | 0198 d |
| D15 | Out marked by a supplier tells nobody, even with an order waiting on it | supplier-portal:762 | 0198 d |
| D16 | The supplier cannot see a trip until its **first stop is done**; at the first stall, never | core/buyer/supabase/trip.ts:119-169 | Buyer 3 |
| D17 | No "ready": Denis phones, or finds out at the stall | nowhere | 0198 e, Buyer 3 |
| D18 | "Counted at the shop" shows **Denis's** count, not the yard's | supplier-portal:466; supplier.html:935 | 0198 e |
| D19 | Cash paid at the stall is not shown to the person who took it | — | 0198 e |
| D20 | The yard's count, and goods sent back, reach the supplier by phone or not at all | apps/store/in | 0198 e |
| D21 | One bill, two names: Accounts "Bill 4471", supplier "PINV-0405" | supplier-portal money | 0198 f |
| D22 | No push when paid; the account (Cash, Mobile, Bank) and the transaction ID are not sent, and Accounts never asks for the ID on a supplier's payment | 0197:2285-2288 | 0198 f, Accounts 1 |
| D23 | "They owe us" is a bill of 0 marked paid to the supplier | 0197:1969; supplier-portal | 0198 f |
| D24 | "Not right? Tell the shop" opens WhatsApp to nobody in particular; no one owns the answer | supplier.html ROUTES.bill | 0198 g, Accounts 2 |
| D25 | Goods left with us that sold are not in "owes you" until a settlement bill exists | supplier-portal:887-919 | 0198 f |
| D26 | A new PIN asked for shows in the old console and pushes nobody | supplier-portal:599 | 0198 h, Sourcing 3 |
| D27 | Inviting a supplier is a shop admin's job in the old console; the decision file gives suppliers to Sourcing (`supplier.edit`) | supplier-accounts:117 | Q1 |
| D28 | An asked supplier is "Asked · 09:12" on Moses's rows but "Looking" on his tiles | apps/sourcing | none: the tile is the request's stage, not the supplier's |

## 4. The migration, ready to write after approval (number **0198**, to reserve in `docs/decision-rights.md` when the build starts)

| | What | Notes |
|---|---|---|
| a | `supplier_push_subscriptions` | A copy of 0103/0110 for suppliers. Rows written by `supplier-portal` (`subscribe`, `unsubscribe`), as a supplier has no auth user. No policy grants a supplier anything |
| b | `ow_push_supplier(shop, supplier, kind, title, body, url)` and the triggers that call it | Kinds: `supplier.ask` · `supplier.ask.changed` · `supplier.prices.ask` · `supplier.item.ask` · `supplier.price.decided` · `supplier.pickup` · `supplier.collected` · `supplier.checked_in` · `supplier.goes_back` · `supplier.bill` · `supplier.paid` · `supplier.question.decided`. Sent by `notify-worker`. Never a customer, an order number, a selling price or another supplier |
| c | `supplier-portal` `home` / `answer` | One ask per supplier: only what Denis asked, an item once, who asked (first name). `answer` takes `lines[{item, have, price}]` for all the orders in the ask and splits it: the oldest order is filled first. Asked again shows again. `supplier.answered` names Yes, Short · n of m, Out, New price |
| d | `supplier-portal` `prices` / `item` / `stock` / `offer` | Reads Moses's asks (`prices.last_asked_at`, `sourcing_leads.candidates[].askedAt`). **All same** writes the date itself and counts to the share (decision-rights: suppliers confirm their own prices); a **New price** waits for Moses (`price.list`). A price answered on an order counts too. `supplier.proposal` becomes `supplier.priced`, for every kind |
| e | `collection_trips.ready` (`{at, lines}`) and `supplier-portal` `ready` | Pushes `supplier.ready` to the trip's rider. `trips` returns who comes, when they set off, `collected`, `paid`, `checkedIn` (the yard's count) |
| f | `money` | Bill number as on the paper (`Bill 2207`), account and transaction ID on a payment, taken-off as its own line, sold goods left with us counted in "owes you" |
| g | `supplier_questions` (what, which, why, answer) and `ask_shop` | Pushes `supplier.question` to the person who holds it: goods and cash at the stall → Denis, bills and payments → Esther. `answer_supplier_question` (bill.record / supplier.confirm) pushes back |
| h | `ask_pin` pushes `supplier.pin.asked`; the first sign-in pushes `supplier.joined` | To `supplier.edit` (Moses), if Q1 is yes |
| i | The invite link carries the one-time code after `#` | Same message, same secrecy as the PIN sent today; used once, 7 days |

Pushes to add: 16. Pushes that change their words: `supplier.answered`, `supplier.proposal` → `supplier.priced`, and the WhatsApp texts. No push for 16, 17 (they start it), 24 (nothing waits).

## 5. Changes the other apps need (for their sessions)

**Buyer**
1. Replies: show the supplier's own answer (Yes · Short · 40 of 60 · Out · New price 27,000), per line, with "Their app · 09:17". Short and Out touch only their own lines; Short offers "Take 40" and "Find 20 more". The pill "Not found" on a reply becomes **Out**.
2. **Ask** and **Ask again** send the push when the supplier is in the app; WhatsApp with the link when not.
3. "Set off" writes every stop at once (`collecting`), so the supplier sees it. The stop card shows **Ready · 56 of 60**. Taking a stop off sends Not today.
4. Not right from a supplier: one row in Needs you, answered with Corrected or Kept as it was.

**Sourcing**
1. A supplier's answer lands on its own row under Waiting on others: **All same** clears it; **New price** opens the price sheet filled in, Save or Keep the old price. Both count to today's prices.
2. Offers: a row in Clean-up, "Namanve Sheets · Offers Flashing 3 m · 21,000", List or No.
3. Suppliers → one: **Invite to the app**, **Send a new PIN** (if Q1 is yes). "They don't have it" becomes **Out**.
4. **Ask on WhatsApp** becomes **Ask**, sent as a push when the supplier is in the app.

**Accounts**
1. Pay: an optional transaction ID on Mobile and Bank; the supplier sees it.
2. Not right from a supplier: a row in Needs you, with the bill open. Corrected or Kept as it was.
3. "Their app · Paid" becomes a bell line: it is a real push now.

**Store**
1. The check-in's count goes to the supplier as **Checked in** (trip and supplier's delivery). "Never came" and "Bent or broken" go with it. No new tap.
2. "Send it back" and the Manager's "It goes back" both tell the supplier **Goes back to you**.

**Old console (index.html)**: its "From suppliers" queue and "Supplier app" panel go when Sourcing has them.

## 6. Questions for Kevin (built with the suggested answer unless changed)

| # | Question | Suggested |
|---|---|---|
| Q1 | Who invites a supplier and sends a new PIN? Today only a shop admin, in the old console | **Moses** (Sourcing): he already holds `supplier.edit` |
| Q2 | Does a supplier's **All same** count by itself, or wait for Moses? | By itself: nothing changed. A new price still waits for him |
| Q3 | Can Yes be answered from the notification, without opening the app? | Yes, with Undo, and Change until Denis sets off |
| Q4 | A supplier who is short: which order gets the goods first? | The oldest; Denis can move them |
| Q5 | Does the supplier see the order number? | No. They answer per item, for everything Denis asked |
| Q6 | The Wanted board, scorecard, language switch, inbox, staff logins (supplier-platform.md, Part D) | Not now. No one has asked, and none makes an answer faster |
| Q7 | Commission: no shop app holds it, only the old console | One line in Money when a supplier has one. Nothing else |
