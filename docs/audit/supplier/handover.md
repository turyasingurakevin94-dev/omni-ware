# Supplier app: every hand-off with the shop

Made for the redesign (docs/audit/supplier/GOAL.md), 28 Dec 2026, from the code: `supplier.html`, `supplier-portal`,
`supplier-accounts`, migrations 0132, 0133, 0194 and 0197, and the source of the Buyer, Sourcing, Accounts and Store apps in `src/`.
Read from the repo; nothing was checked on the live database. The Main board of the canvas draws the same table: both come
from `docs/canvas/supplier-agent/tools/handoffs.py`.

## 1. The hand-offs

One word per hand-off, the same on both sides. **(new)** = nothing is sent today. *(new words)* = sent today, says it differently.

<!-- made:handoffs -->
| # | Who and what | One word | What the supplier gets | What they do | What the shop gets | Today |
|---|---|---|---|---|---|---|
| 1 | Denis, Buyer: asks for goods | **Asked** | `supplier.ask` **(new)** Denis asks · 2 items · 2,520,000 | slide · Yes | Denis: `supplier.answered` *(new words)* Namanve Sheets · Yes · all 2 | WhatsApp, no link; the app shows it only if they open it |
| 2 | Denis, Buyer: not all of it | **Short** | the same ask | tap · Short | Denis: `supplier.answered` *(new words)* Namanve Sheets · Short · 40 of 60 Iron sheet G28 | Denis sees Not found on every line, the 40 is lost |
| 3 | Denis, Buyer: none of it | **Out** | the same ask | tap · Out | Denis: `supplier.answered` *(new words)* Namanve Sheets · Out · Ridge cap 3 m | “has none of it”; the other lines go to Not found too |
| 4 | Denis, Buyer: at another price | **New price** | the same ask | tap · New price | Denis, Moses: `supplier.answered` *(new words)* Namanve Sheets · New price · Ridge cap 3 m 27,000 (24,000) | In a note no screen of Denis's shows |
| 5 | Denis, Buyer: no answer in 30 min | **Asked again** | `supplier.ask` **(new)** Denis asks again · 2 items | slide · Yes | Denis: `supplier.answered` *(new words)* Namanve Sheets · Yes · all 2 | Ask again books it, sends nothing |
| 6 | Denis, Buyer: changes it, drops it or buys elsewhere | **Not needed** | `supplier.ask.changed` **(new)** Not needed · Ridge cap 3 m | nothing | nothing waits | Nobody tells them; it just goes |
| 7 | Denis, Buyer: sets off | **Coming** | `supplier.pickup` **(new)** Denis is coming · Iron sheet G28 60 | slide · Ready | Denis: `supplier.ready` **(new)** Namanve Sheets · Ready · 56 of 60 | Nothing; the trip is written after the first stop |
| 8 | Denis, Buyer: puts the pickup off | **Not today** | `supplier.pickup` **(new)** Not today · Iron sheet G28 60 | nothing | nothing waits | A phone call, or nothing |
| 9 | Denis, Buyer: loads and pays at the stall | **Collected · Paid** | `supplier.collected` **(new)** Collected 56 · Paid 2,128,000 · Cash | nothing · Not right | Denis: `supplier.question` **(new)** Namanve Sheets · Not right · how much · paid 2,128,000 | Nothing |
| 10 | Musa, Store: counts it into the yard | **Checked in** | `supplier.checked_in` **(new)** Checked in · 56 · agrees | nothing · Not right | Denis: `supplier.question` **(new)** Namanve Sheets · Not right · how many · 56 checked in | The app shows Denis's count and calls it the shop's |
| 11 | Ruth, Manager: sends an extra back | **Goes back to you** | `supplier.goes_back` **(new)** Goes back to you · 2 pcs Ridge cap 3 m · next trip | nothing | nothing waits | A phone call |
| 12 | Moses, Sourcing: checks prices | **Asked** | `supplier.prices.ask` **(new)** Moses asks · 3 prices | slide · All same | Moses: `supplier.priced` *(new words)* Namanve Sheets · All same · 3 | WhatsApp; the app picks its own 3 and tells nobody “still” |
| 13 | Moses, Sourcing: one has changed | **New price** | the same ask | tap · New price | Moses: `supplier.priced` *(new words)* Namanve Sheets · New price · Valley gutter 2.4 m 43,000 (41,000) | Pushes Moses; his app has no screen for it |
| 27 | The supplier: is cheaper for many | **New price** | — | slide · New price | Moses: `supplier.priced` *(new words)* Namanve Sheets · New price · Flashing 2.4 m 17,500 from 20 | Pushes Moses; his app has no screen for it |
| 14 | Moses, Sourcing: decides a new price | **Price saved · Old price kept** | `supplier.price.decided` **(new)** Price saved · Valley gutter 2.4 m 43,000, or Old price kept · Valley gutter 2.4 m 41,000 | nothing | nothing waits | Only the old console decides; they hear nothing |
| 15 | Moses, Sourcing: asks for an item we don't have | **Asked** | `supplier.item.ask` **(new)** Moses asks · Valley flashing 3 m · 15 pcs | slide · New price / Out | Moses: `supplier.priced` *(new words)* Namanve Sheets · New price · Valley flashing 3 m 28,000 | WhatsApp; the answer is typed in by Moses |
| 16 | The supplier: runs out, or has it again | **Out** | — | tap · Out / Have it | Moses: `supplier.priced` *(new words)* Namanve Sheets · Out · Gutter 4 in | Changes the price list, tells nobody |
| 17 | The supplier: offers something they sell | **Offered** | — | slide · Offer | Moses: `supplier.priced` *(new words)* Namanve Sheets · Offers Flashing 3 m · 21,000 | Saved, tells nobody |
| 18 | Moses, Sourcing: answers an offer, or an item priced | **Listed · Not listed** | `supplier.price.decided` **(new)** Listed · Flashing 3 m 21,000, or Not listed | nothing | nothing waits | Only the old console decides |
| 19 | Esther, Accounts: records their bill | **Bill recorded** | `supplier.bill` **(new)** Bill 2207 · 2,660,000 · due Sat 24 Oct | nothing · Not right | Esther: `supplier.question` **(new)** Namanve Sheets · Not right · Bill 2207 · how many | Nothing; the app calls it PINV-0405 |
| 20 | Esther, Accounts: answers not right | **Corrected · Kept as it was** | `supplier.question.decided` **(new)** Corrected · Bill 2207 · 2,736,000 | nothing | nothing waits | A phone call |
| 21 | Esther, Accounts: pays | **Paid** | `supplier.paid` **(new)** Paid 2,660,000 · Bank · Bill 2207 | nothing · Not right | Esther: `supplier.question` **(new)** Namanve Sheets · Not right · not in the bank | Nothing; they phone to ask |
| 22 | Esther, Accounts: takes off what never came | **Taken off** | `supplier.bill` **(new)** 28,000 taken off your next bill · 1 PVC pipe never came | nothing · Not right | Esther: `supplier.question` **(new)** Owino Plumbing · Not right · taken off 28,000 | Shown as a bill of 0 |
| 23 | Esther, Accounts: sells goods left with us | **Goods left with us · with Mukasa** | `supplier.paid` **(new)** Paid 380,000 · Mobile · 4 Wheelbarrow sold | nothing · Not right | Esther: `supplier.question` **(new)** Katwe Fabricators · Not right · sold 4 | Sold is not in what they are owed |
| 24 | Esther, Accounts: commission, where a supplier pays one | **Commission** | — | nothing | nothing waits | Sent to the app, never drawn |
| 25 | Moses, Sourcing: invites them | **Open** | `WhatsApp link` *(new words)* Mukasa Hardware · open your app: link | tap · Open | Moses: `supplier.joined` **(new)** Namanve Sheets · In the app | Only the old console; a link and a PIN to type |
| 26 | The supplier: loses the pin | **New PIN** | — | tap · Ask for a new PIN | Moses: `supplier.pin.asked` **(new)** Namanve Sheets · New PIN asked | Shown in the old console, pushes nobody |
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
Price saved · Old price kept · Listed · Not listed · Bill 2207 (never PINV-0405) · due Sat 24 Oct · late 3 days · Paid · Cash / Mobile / Bank · Taken off · Goods left with Mukasa (the shop says Goods left with us).

Small words that sit beside those and name no new state: With Denis, With Esther (who has it now), Have it / Out (the switch on an item), Total, With Mukasa (what the shop still has to answer), How many / How much / Price / Pay day / Item / Not in the bank (the reasons behind Not right), Answer (what comes back), Fewer (sets how many
are Ready), On the shelf / Sold (goods left with us), Agrees (the counts are level), and Wrong PIN, PIN locked, This link is old (coming in).
A count is "Collected · 56" from Musa, and "Checked in · 56" from the yard; never "Counted at the shop" for Musa's figure.

On the order's line in the Buyer, Sales and the Manager nothing changes: Yes makes it **Found**, Out makes it **Not found**.
Those are the line's state in the shop; the supplier's answer is Yes, Short, Out or New price.

## 3. Where the two sides disagree today

| # | What | Where | Closed by |
|---|---|---|---|
| D1 | A supplier hears nothing, ever: no subscription table, the page never subscribes, the server sends no WhatsApp | supplier.html:1655; 0103 has it for agents only | 0199 a, b |
| D2 | **Short** reaches Denis as **Not found on every line** of that supplier; the "40" and the note are on no screen of his | core/buyer/supabase/write.ts:244-261 | Buyer 1 |
| D3 | A new price given with an order lives in a note Denis cannot see | same | Buyer 1, 0199 c |
| D4 | The supplier's app shows orders Denis has **not asked** about yet (any order in Checking that names them) | supplier-portal:413-423 | 0199 c |
| D5 | Asked again after "none" or "short", the supplier sees nothing | supplier-portal:434 | 0199 c |
| D6 | "Ask again" books the ask and sends nothing | apps/buyer/replies/Replies.tsx:141 | Buyer 2 |
| D7 | An order cancelled, changed, or bought elsewhere: the supplier is not told and may pack it | supplier-portal:676-695 | 0199 b |
| D8 | "Still right" pushes nobody, and never counts to Moses's day | 0194:514; core/sourcing/prices.ts:15 | 0199 d, Sourcing 1 |
| D9 | A new price pushes Moses, whose app has no screen for it; only the old console can answer | apps/sourcing/shell/pushes.ts:32 | Sourcing 1 |
| D10 | An accepted supplier price is stored as `supplier`, which does not count to the day's share | core/sourcing/prices.ts:15; 0194 | 0199 d |
| D11 | Moses asks for prices on WhatsApp and the app does not know; the app asks for its own three, older than 30 days whatever the shop set | core/sourcing/supabase/read.ts:33; supplier-portal:639 | 0199 d |
| D12 | Moses asks for an item the shop doesn't have: not in the supplier's app at all | core/sourcing/supabase/write.ts:113 | 0199 d |
| D13 | Offers (add, new) push nobody and no app lists them | 0194:514 | 0199 d, Sourcing 2 |
| D14 | The shop's reason for declining is typed "they see it in their app"; the app never gets it | supplier-portal products | 0199 d |
| D15 | Out marked by a supplier tells nobody, even with an order waiting on it | supplier-portal:762 | 0199 d |
| D16 | The supplier cannot see a trip until its **first stop is done**; at the first stall, never | core/buyer/supabase/trip.ts:119-169 | Buyer 3 |
| D17 | No "ready": Denis phones, or finds out at the stall | nowhere | 0199 e, Buyer 3 |
| D18 | "Counted at the shop" shows **Denis's** count, not the yard's | supplier-portal:466; supplier.html:935 | 0199 e |
| D19 | Cash paid at the stall is not shown to the person who took it | — | 0199 e |
| D20 | The yard's count, and goods sent back, reach the supplier by phone or not at all | apps/store/in | 0199 e |
| D21 | One bill, two names: Accounts "Bill 4471", supplier "PINV-0405" | supplier-portal money | 0199 f |
| D22 | No push when paid; the account (Cash, Mobile, Bank) and the transaction ID are not sent, and Accounts never asks for the ID on a supplier's payment | 0197:2285-2288 | 0199 f, Accounts 1 |
| D23 | "They owe us" is a bill of 0 marked paid to the supplier | 0197:1969; supplier-portal | 0199 f |
| D24 | "Not right? Tell the shop" opens WhatsApp to nobody in particular; no one owns the answer | supplier.html ROUTES.bill | 0199 g, Accounts 2 |
| D25 | Goods left with us that sold are not in "owes you" until a settlement bill exists | supplier-portal:887-919 | 0199 f |
| D26 | A new PIN asked for shows in the old console and pushes nobody | supplier-portal:599 | 0199 h, Sourcing 3 |
| D27 | Inviting a supplier is a shop admin's job in the old console; the decision file gives suppliers to Sourcing (`supplier.edit`) | supplier-accounts:117 | Q1 |
| D28 | An asked supplier is "Asked · 09:12" on Moses's rows but "Looking" on his tiles | apps/sourcing | none: the tile is the request's stage, not the supplier's |

## 4. The migration (number **0199**, reserved; approved 28 Dec 2026)

| | What | Notes |
|---|---|---|
| a | `supplier_push_subscriptions` | A copy of 0103/0110 for suppliers. Rows written by `supplier-portal` (`subscribe`, `unsubscribe`), as a supplier has no auth user. No policy grants a supplier anything |
| b | `ow_push_supplier(shop, supplier, kind, title, body, url)` and the triggers that call it | Kinds: `supplier.ask` · `supplier.ask.changed` · `supplier.prices.ask` · `supplier.item.ask` · `supplier.price.decided` · `supplier.pickup` · `supplier.collected` · `supplier.checked_in` · `supplier.goes_back` · `supplier.bill` · `supplier.paid` · `supplier.question.decided`. Sent by `notify-worker`. Never a customer, an order number, a selling price or another supplier |
| c | `supplier-portal` `home` / `answer` | One ask per supplier: only what Denis asked, an item once, who asked (first name). `answer` takes `lines[{item, have, price}]` for all the orders in the ask and splits it: the oldest order is filled first. Asked again shows again. `supplier.answered` names Yes, Short · n of m, Out, New price |
| d | `supplier-portal` `prices` / `item` / `stock` / `offer` | Reads Moses's asks (`prices.last_asked_at`, `sourcing_leads.candidates[].askedAt`). **All same** writes the date itself and counts to the share (decision-rights: suppliers confirm their own prices); a **New price** waits for Moses (`price.list`). A price answered on an order counts too. `supplier.proposal` becomes `supplier.priced`, for every kind |
| e | `collection_trips.ready` (`{at, lines}`) and `supplier-portal` `ready` | Pushes `supplier.ready` to the trip's rider. `trips` returns who comes, when they set off, `collected`, `paid`, `checkedIn` (the yard's count) |
| f | `money` | Bill number as on the paper (`Bill 2207`), account and transaction ID on a payment, taken-off as its own line, sold goods left with us counted in "owes you" |
| g | `supplier_questions` (what, which, why, answer) and `ask_shop` | Pushes `supplier.question` to the person who holds it: goods and cash at the stall → Denis; once the bill is recorded, and for every payment → Esther. `answer_supplier_question` (bill.record / supplier.confirm) pushes back |
| h | `ask_pin` pushes `supplier.pin.asked`; the first sign-in pushes `supplier.joined` | To `supplier.edit` (Moses), if Q1 is yes |
| i | The invite link carries the one-time code after `#` | Same message, same secrecy as the PIN sent today; used once, 7 days |

Every answer has 10 s of Undo in the app; its push leaves when the Undo runs out, so a stray tap reaches nobody.

Pushes to add: 16. Pushes that change their words: `supplier.answered`, `supplier.proposal` → `supplier.priced`, and the WhatsApp texts. Nothing reaches the supplier for 16, 17, 26 and 27 (they start it) or 24 (nothing waits).

## 5. Changes the other apps need (for their sessions)

**What the server gives them (0199, the contract in `docs/spec/04-screens-supplier-data.md`)**
- `supplier.proposal` is now `supplier.priced`; Sourcing's push route needs the new kind. `decide_supplier_price(id, yes)` answers a price or an offer; a Yes to a new item only answers, listing it is its own step.
- `suppliers_in_app(shop)` says who has the app and whether their phone takes pushes: push when it does, WhatsApp when not.
- A supplier's new price reaches the Buyer as `short` with the detail in `changes`. Stops become `collecting` at Set off. Cash written on the stop at the stall says Paid at once.
- `answer_supplier_question(id, corrected, now)` records the answer to a Not right (Buyer, Accounts; push kind `supplier.question`). It does not change the bill: correct the bill first.
- Accounts keeps the transaction number in `cash_txns.ref`, or the supplier sees none.
- Asking about many prices is one update of `prices.last_asked_at`: one push.

**Sales and Sourcing**: an item typed by hand reaches the supplier as typed ("Gate for …"). A customer's name must not go in an item's name: say so where an item is typed, or keep the note apart from the name.

**Buyer**
1. Replies: show the supplier's own answer (Yes · Short · 40 of 60 · Out · New price 27,000), per line, with "Their app · 09:17". Short and Out touch only their own lines; Short offers "Take 40" and "Find 20 more". The pill "Not found" on a reply becomes **Out**.
2. **Ask** and **Ask again** send the push when the supplier is in the app; WhatsApp with the link when not.
3. "Set off" writes every stop at once (`collecting`), so the supplier sees it. The stop card shows **Ready · 56 of 60**. Taking a stop off sends Not today.
4. Not right from a supplier: one row in Needs you, answered with Corrected or Kept as it was.

**Sourcing**
1. A supplier's answer lands on its own row under Waiting on others: **All same** clears it; **New price** opens the price sheet filled in, Save (they see Price saved) or Keep the old price (Old price kept). Both count to today's prices.
2. Offers: a row in Clean-up, "Namanve Sheets · Offers Flashing 3 m · 21,000", List (they see Listed) or No (Not listed).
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
