# Sourcing hand-off map (28 Dec 2026)

Every hand-off into and out of `sourcing.html`: what each side writes, who is
pushed, and the words each side shows. Read from the code at main `9e104ff7`
and the migrations up to 0183. Line numbers are the files at that commit.

**Which app is on the other side.** Sales phones run the new app
(`next/sales.html`, built from `src/apps/sales/`; phones update from it,
`docs/rebuild.md` 264). The root `sales.html` is the frozen fallback and is
cited only where it differs. `buyer.html` is built from `src/apps/buyer/` and
`src/core/buyer/`. `agent.html`, `manager.html`, `catalogue.html` and
`index.html` (the console) are single files.

## 0. Every push that touches Sourcing today

`ow_push(shop, kind, title, body, to_user, to_task, to_role, ref, dedupe)` (0120:157). The sender is never pushed.

| # | Kind (migration) | Fires when | To | Title · body | Receiver routes it? |
|---|---|---|---|---|---|
| P1 | `sourcing.request` (0131:208) | a new `sourcing_leads.requests[]` entry with `source:'sourcing.ask'` | task `sourcing.lead` | "A new request" · "Grace asks for {item} · {qty} for {customer}" | yes: Asks → Hunt (sourcing.html:2287) |
| P2 | `sourcing.request` (0146:145) | `agent_requests` insert, kind `stock` | task `sourcing.lead` | "A new request" · "{Agent} (agent) asks for {words} · {qty} for {client}" | half: the ref is `agent_requests`, so `d.id` finds no lead; opens Asks only |
| P3 | `sourcing.dropped` (0131:215) | a new request with `source:'dropped'`: a line dropped at Checking (0126:286) **or** a line the client waits for (0139:321) | task `sourcing.lead` | "A line was dropped at Checking" · "{reason}: {item} · {customer}" | yes: Asks → AsksDropped → HuntDropped (2289) |
| P4 | `prices.confirm` (0131:363) | 08:00 Kampala, while any of the day's share is left | role `sourcing` | "{N} prices to confirm today" · "Oldest first — {supplier} has {k}" | yes: Prices (2290) |
| P5 | `sourcing.fix` (0134:50, again 0151:141) | `buyer_handoffs` insert, kind `sourcing_fix` | task `price.list` | "A supplier’s details to fix" · "{sup} — {n} fixes from {buyer}. Check each one." | yes: Main → Supplier (2293) |
| P6 | `store.new_item` (0159:342, 0183:768) | the Store checks in an extra marked new | task `product.edit` (only Sourcing has it, 0126:73) | "A new item at the yard" · "{who} checked in {what} · not on file yet. Add it to what we sell?" | **no**: not in `pushOpen`, and Sourcing never reads `store_asks` |
| P7 | `delivery.checked` (0183:723) | a supplier's own delivery checked in | task `supplier.edit` | "{sup} · {qty} came in" · "Checked in at the yard." | **no**: not in `pushOpen` |
| P8 | `sourcing.found` (0144:47) | a lead leaves asked/looking for sourced/priced/listed, once per `source:'dropped'` request | the `droppedBy` Buyer, else task `supplier.confirm` | "{Moses} found a supplier" · "{item} for {customer} · ask them, the client waits" | Buyer: yes, the order (src/apps/buyer/shell/pushes.ts:20) |
| P9 | `request.listed` (0120:367) | a lead goes to `listed` | every `by` of a `sourcing.ask` request, and `takenBy` of each order a request came from | "We sell it now" · "{item} is on the list. Tell them." | Sales: yes (src/apps/sales/shell/pushes.ts:76; old sales.html:4954). Buyer: **no** (falls to Today, pushes.ts:32) |

No push exists for: a request dropped, a request moving to Looking or Found
for Sales or an agent, a listing for an agent, a new item's markup for the
Manager, the console's chat and quote asks, an agent's "teach a word", a
supplier's price proposal (0132), or Sourcing asking the Buyer to phone a slow supplier.

## 1. Sales forwards an item we don't sell (sourcing.ask)

| | |
|---|---|
| Sales writes | `sourcing_leads` row (new `SRC-…`, `status:'asked'`) or one more entry on the matching lead: `{source:'sourcing.ask', by, salesName, customerId, qty, conversationId}` (src/core/supabase/write.ts:196) |
| Where Sales asks | Sell: "Ask {Moses} to stock it", "Send to {Moses}" (src/apps/sales/sell/AskCard.tsx:3, 83); Counter: "Nothing called “{w}”" (counter/FindNone.tsx:108); Today: `Ask {Moses} for something` (today/Asks.tsx:55) |
| Push | P1 "A new request" |
| Sourcing shows | Today badge "asks" (sourcing.html:1996); Asks row "Sales: “we don’t sell it” · {who} · 3 pc" (3203) in the group "Clients asked for these" (3511) |
| Sourcing does | Hunt → AskSuppliers → Quote → PriceIt → AddItem → TellAsked (the steps at 1859–1862) |
| Sales then shows | "Asked of Sourcing" list (today/Asks.tsx:54): "With {Moses}" and "Ready to tell"; the steps Asked · Looking · Found · Priced · Listed (Asks.tsx:27, AskCard.tsx:22) |

## 2. A line dropped at Checking

| | |
|---|---|
| Buyer writes | `saved_quotes.payload.droppedLines[]` + reason (src/core/buyer/supabase/write.ts:169) |
| Server | `saved_quotes_dropped_to_sourcing` makes a request `{source:'dropped', droppedBy, orderId, reason}` (0126:265, 286, 297); 'Client said no' is not a request (0126:37) |
| Pushes | `line.dropped` → salesperson (0136); P3 → Sourcing |
| Sourcing shows | "Orders that lost a line" (3512); row "Dropped at Checking · {who} · Q-{id}" (3206); hint "{reason} at Checking · {tried} said no" (3456) |
| Sales shows | the struck line on the order. The request is **not** in "Asked of Sourcing": `myAsks` keeps only requests with `by === me` (today/Asks.tsx:36), and a dropped request has `droppedBy` |
| Answer | P8 to the Buyer at Found (meant for client waits, fires here too); P9 to the salesperson (`takenBy`) at Listed |

## 3. The Buyer asks for a supplier (Client waits / Needs a supplier)

| | |
|---|---|
| Buyer writes | (a) on an order line: `items[].clientWaits = {at, by, via:'sourcing'}` (src/core/buyer/supabase/write.ts:162); (b) no order: the Sales ask, `source:'sourcing.ask'`, `qty:1`, `salesName` = the Buyer (src/core/buyer/supabase/index.ts:113) |
| Buyer says | "Client waits · {Moses} is told" (orders/NotFound.tsx:90); "Client waits · {Moses} finds it" (replies/rules.ts:78); "Ask {Moses} to find it", "{Moses} is told and gets it in his Asked list" (suppliers/NoMatch.tsx:73, 75) |
| Server | (a) `sourcing_take_waiting_lines` writes `source:'dropped'`, `reason:'Nobody has it'`, `note:'The client waits for it'` (0139:316–332) |
| Push to Sourcing | (a) P3 **"A line was dropped at Checking"**; (b) P1 "{Denis} asks for {item} · 1" |
| Sourcing shows | (a) "Dropped at Checking · …" (3206), never "Client waits"; (b) "Sales: “we don’t sell it” · {Denis}" (3203) |
| Answer | (a) P8 "{Moses} found a supplier" at Found, to the Buyer; opens the order, where the line still reads "Client waits · {Moses} finds it": the Buyer reads no `sourcing_leads` and the found supplier is not on the price list until Listed ("Not on their price list: Sourcing adds it", write.ts:223). (b) P9 at Listed, "Tell them", lands on the Buyer's Today |
| Sales shows | "Client waits" (src/core/lineword.ts:45); no push (Buyer handover M5) |

## 4. The Buyer flags two items that may be one, and a supplier's details

| | |
|---|---|
| Buyer writes | `buyer_handoffs` kind `sourcing_fix`, `for_role:'sourcing'`, `fixes:[{field:'phone', …}]` (write.ts:237); a price confirmed by phone goes straight in (`buyer_confirm_price`, write.ts:226) |
| Buyer says | "Send to {Moses}" → "Sent · {Moses} checks it, then the list changes" (suppliers/Fix.tsx:192, 142); "Saved straight to the price list; {Moses} sees it, nothing waits" (Fix.tsx:172) |
| Push | P5 "A supplier’s details to fix" |
| Sourcing does | Today job "Check {Denis}'s 2 fixes" → Supplier (1922); closes it (`status:'done'`, 1340). No push back (nobody waits) |
| Twins | Sourcing reads a `fixes[].field === 'same'` fix (3699) and also finds pairs itself (`itPairs`, 1915): ItemTwins / ItemSame, "One item: “{other}” now finds {kept}" (3876), written to `item_twins` + `item_names` (0152). **The live Buyer sends no `same` fix** (no `'same'` anywhere in src/apps/buyer or src/core/buyer), and does not read `item_twins`, though 0152 says "the Buyer sees the shelf twin before buying" |

## 5. Prices confirmed (today's share)

| | |
|---|---|
| Rule | `todaysShare()` (sourcing.html:1292) and the 08:00 job (0131:325–365): the same rule written twice (JS and SQL) |
| Counts | a row dated today with `price_source` 'confirmed' or 'purchase' (1291): Sourcing's own, the Buyer's phone confirm (0125:176) and prices paid on a trip |
| Push | P4 to Sourcing only; the Buyer also has `price.confirm` (0125:55) and is never asked |
| Sourcing shows | Prices tab badge; Today job "Confirm {n} more prices" (1911), button "Check today's prices" (3323); "one of today’s share confirmed" (8716); who confirmed, with a phone mark for the Buyer (1301) |
| Buyer shows | nothing about the share; a confirm says "nothing waits" (Fix.tsx:172) |

## 6. Agents ask the shop to stock something

| | |
|---|---|
| Agent writes | `agent_requests {kind:'stock', words, qty, wanted:'week'|'any', client_name}` (agent.html:14775) |
| Agent says | "Ask the shop to stock it" → "Send to the shop" → "Asked the shop · they’ll tell you when it’s in" (agent.html:14652–14656); toast "Sent to the shop" (14784). Held only in `findAskSent`: gone on reload; the agent has no list of its asks |
| Push | P2 "A new request" |
| Sourcing shows | in "Clients asked for these": "Agent {name}’s stock ask · for {client}" (3204); taking it into a hunt marks the row `done` (1727, 3486) |
| Answer | **none to the agent.** At Listed, Announce can pin the item on *every* agent's Feed for 14 days ("pinned on their Feed 14 days, with a push", 9641; agent-nudge kind `pin`, "From the shop: {item}", agent-nudge/index.ts:213), not "the thing you asked for". A declined or dropped ask tells nobody |
| Teach a word | the agent's `kind:'name'` ask (agent.html:14816, "Once the shop says yes, every agent finds it by this word") is not readable by Sourcing (policy `kind = 'stock'`, 0126:245) and has no push; only the console answers it (index.html:86854) |

## 7. Searches that found nothing

| | |
|---|---|
| Who logs | Sales `log_search_miss` source `sales` (src/core/supabase/write.ts:223); agents source `agent` (agent.html:14766); the console; the website `ow_record_search_miss` source `web` (catalogue-public/index.ts:104) |
| Push | none (nothing waits: right by the push rule) |
| Sourcing shows | "Searched for, but we don’t sell" (3513), row "Searched {n} times this week · by Sales 2×, agents 1×" with "Closest we sell: {item}" (3506–3507), button "Hunt it"; SearchMiss: "Searched, not found" (3601), teach a name → "Search now finds it" (3660) |
| What teaching reaches | "find {item} in the agent app and the console" (3661). Sales (old and new) and the website never read `item_names` (only index.html and agent-catalog do), so a Sales miss taught to an item still misses in Sales |
| Others show | Sales "Found nothing this week · your searches" (today/Asks.tsx:125); website "Nothing matches “{q}”. Ask for it below and {agent} will find out." (catalogue.html:323): that ask goes to the agent (`catalogue_inquiries`), not Sourcing |

## 8. A new item goes to the Manager for its markup

| | |
|---|---|
| Sourcing writes | `products` row with markups 0 (listLead, 1672–1678); sells at the shop's default until the Manager sets one; log line "Listed “{item}” … {Ruth} sets its own markup" (1705) |
| Suggestion | PriceIt slider keeps `candidates[meta].markupSuggestion {pct, kind, by}` (7070); words "{Ruth} sets the markup", "Slide to suggest one to {Ruth}" (7158, 7162) |
| Push to the Manager | **none.** No trigger on `products`; manager.html `pushOpen` routes no Sourcing kind |
| Manager shows | nothing: the markup editor lists only items sold this month (`monthLines`, manager.html:5854); `markupSuggestion` is read nowhere but sourcing.html |
| Sales says meanwhile | at Found: "{Ruth} prices it next" (AskCard.tsx:100), "{Ruth} sets the price" (today/Ask.tsx:84); at Priced: "{Ruth} priced it" (Ask.tsx:85). Sourcing does the Price it step; the Manager is not in the path |

## 9. Found, priced, listed: back to whoever asked

| Step | Sourcing does | Told | Words |
|---|---|---|---|
| Listed | AddItem "Put it on the shelf" (2669) | P9 to Sales `by` + `takenBy` | push "We sell it now · … Tell them."; Sales "Ready to tell", "Listed by {Moses} · 10:40" (Asks.tsx:142, 188), "Tell {Kato}", "Start their order" |
| Tell the clients | TellAsked "Tell the {n} who asked", WhatsApp each one, writes `follow_ups.contacts` (1862, 1455) | the client, by WhatsApp | "Hello {Kato}, good news — the {item} you asked us for is now in at {shop}." |
| Tell the team | Announce: Sales desk on WhatsApp, agents pinned (9645–9656) | salesperson by WhatsApp (again), every agent by pin | "Hello {Grace}, your request was listed — {item} is in at {shop}" |
| Sales tells too | Sales "Tell {Kato}" sends in the chat and marks told **on this phone only** (`markTold`, today/Ask.tsx:60); writes no `follow_ups` | the client (a second time) | "Hello {Kato}, {item} is in: {price} a {unit}…" (Ask.tsx:39) |
| Dropped | Dropped: `voided`, `dropped_reason` (1626); WhatsApp to clients "we couldn’t find the {item} you asked for" | **nobody pushed**; Sales reads only `voided = false` (src/core/supabase/read.ts:94), so the ask just disappears | — |

## 10. Anything else

| Hand-off | What happens | Note |
|---|---|---|
| Console asks (WhatsApp chat, quote search, assistant) | `captureSourcingLead` with `source` 'whatsapp' / 'quote' / 'assistant' (index.html:53326, 168224, 179646) | **no push** (0131 pushes only 'sourcing.ask' and 'dropped'); no P9 at Listed. Sourcing shows "From a chat" / "Quote search" (3205) |
| Console lists a lead | `graduateSourcingLead` (index.html:168687) | a second way to list; Sourcing's `listLead` copies it (1656) |
| Store new item at the yard | P6 | dead push in Sourcing (S12) |
| Supplier's delivery checked in | P7 | dead push in Sourcing (S12) |
| Supplier app proposals | `supplier_proposals` still / price / add / new (0132:110); "the owner approves a price" (0132:10) | Sourcing's job (`price.list`) waits on the **owner**, no push, not in Sourcing |
| Supplier app answers | `supplier.answered` → Buyer (0133:31) | not Sourcing's; fine |
| Rival prices | `rival_prices` (1731); the Manager's pricing card reads them (manager.html:4854) | no push; nothing waits: fine |

## Mismatches

| # | Kind | What | Sev |
|---|---|---|---|
| S1 | broken state | New Sales maps statuses `['asked','looking','found','priced','listed','dropped']` (src/core/supabase/rows.ts:269); the database says **`sourced`** (sourcing.html:1046). Every Found ask shows as **Asked** in Sales. Old sales.html:10513 had it right | high |
| S2 | wrong push | A line the client waits for reaches Sourcing as "A line was dropped at Checking · Nobody has it" (P3; 0139:321) and shows "Dropped at Checking" (3206). The line was **not** dropped; the client waits. Buyer says "CLIENT WAITS" / "Client waits" | high |
| S3 | no push | A request **dropped** by Sourcing tells nobody in Sales, the Buyer or the agent; Sales filters `voided` out, so the ask vanishes from "Asked of Sourcing" | high |
| S4 | no push | A new item reaches the Manager by no push, and on no screen (markup editor shows only items sold); `markupSuggestion` is read nowhere. decision-rights:175 says "Told: Manager (to set the markup)" | high |
| S5 | step twice | Clients are told twice: Sourcing's TellAsked (follow_ups) and Sales' "Tell {Kato}" (chat, phone-only mark). Neither sees the other's, so Sourcing's "Tell {n} it's on the shelf" job (1906) stays open after Sales told them, and vice versa | high |
| S6 | step twice | The salesperson is told twice at Listed: P9 push, then Announce opens WhatsApp to the same person (9647) | med |
| S7 | no push | An agent's stock ask gets no answer: no push at Listed (P9 skips agents), none at Dropped; the agent was promised "they’ll tell you when it’s in" (agent.html:14652) and has no list of its asks | high |
| S8 | push too early | P8 "found a supplier · ask them" fires at Found, before the supplier is on the price list; the Buyer cannot pick them (write.ts:223) and the line still says "Client waits · {Moses} finds it" | high |
| S9 | wrong push | P8 also fires for a line **dropped** at Checking (both are `source:'dropped'`), telling the Buyer "the client waits" for a line already off the bill | med |
| S10 | wrong person | Sales says "{Ruth} prices it next" / "{Ruth} priced it" (AskCard.tsx:100, Ask.tsx:84–85); Sourcing prices it and lists at the shop's default; the Manager only sets the markup later | med |
| S11 | word | One stage, many words. Asked: Sourcing "Asked" (1047) and "Requested" (3232, 2796). Listed: "Listed" (1047), "On the shelf" (2800, 3232, 1861, 1906), "Shelf" (5226), "Put it on the shelf" (2669); push "We sell it now · on the list"; Sales "Listed" / "puts it on the shelf" (Ask.tsx:85). GLOSSARY: **On the shelf** means stock; a listed item has none | high |
| S12 | dead push | `store.new_item` (P6) and `delivery.checked` (P7) are sent to Sourcing's tasks; sourcing.html `pushOpen` (2282) routes neither, and Sourcing never reads `store_asks` | med |
| S13 | dead push | `request.listed` to the Buyer (their no-order ask, §3b) falls to Today and says "Tell them" to someone with no client | med |
| S14 | word | The thing itself: Sales "ask" / "Asked of Sourcing"; push "A new request"; Sourcing "hunt" ("Open the hunt", "Hunt it", "new hunt", 3323, 3507, 8782), tab "Pipeline", screen "Asks"; agent "Ask the shop" | med |
| S15 | word | "Found" means two things: Sourcing's stage (a supplier has it) and a supplier's yes on an order line (src/core/lineword.ts:45) | low |
| S16 | word | Order numbers as "Q-1234" (3206 and 3 more); GLOSSARY says `#0550` | low |
| S17 | wrong sender | The Buyer's no-order ask is labelled "Sales: “we don’t sell it” · {Denis}" (3203) and pushed as "{Denis} asks for {item} · 1" with a made-up quantity of 1 (index.ts:113) | low |
| S18 | missing state | Sales never sees a dropped-at-Checking line as an ask (`myAsks` keys on `by`, Asks.tsx:36), though P9 tells them at Listed and the tap opens a page their list lacks | med |
| S19 | no push | The console's chat, quote and assistant asks (index.html:53326, 168224, 179646) push no one, and nobody is told at Listed | med |
| S20 | not built | The live Buyer sends no "same item" flag and reads no `item_twins` (0152's promise) | med |
| S21 | no reach | A taught name reaches agents and the console, not Sales or the website (`item_names` read only by index.html, agent-catalog); Sourcing says "in the agent app and the console" (3661) | med |
| S22 | no reach | An agent's "teach a word" never reaches Sourcing (policy 0126:245), though decision-rights:174 makes `item_names` Sourcing's | med |
| S23 | owner queue | Supplier proposals (0132) wait for the owner; decision-rights gives the price list to Sourcing and nothing day-to-day to the owner | high |
| S24 | promise | Buyer "{Moses} is told" (NotFound.tsx:90, NoMatch.tsx:77) is true (P1/P3), but for client waits Moses is told the wrong thing (S2) | low |
| S25 | one rule twice | Today's share is computed in JS (1292) and SQL (0131:325); the morning count and the app's can differ | low |
| S26 | dead ref | P2 carries `agent_requests` id; `pushOpen` looks it up as a lead and opens the Asks list, not the ask | low |
| S27 | word | "Confirm {n} more prices" (1911) vs button "Check today's prices" (3323) vs push "{n} prices to confirm today" | low |
| S28 | copy | "gets it in **his** Asked list" (NoMatch.tsx:75): a pronoun guessed from a name; and Sourcing's list is "Asks", not "Asked" | low |

By severity: **high 9** (S1–S5, S7, S8, S11, S23), **med 11**, **low 8**.

## Pushes that don't exist yet (one migration, 0194, after approval)

### 0194 · the final list (matches the Main board on the canvas; the tables below give the detail)

**New kinds (7 on the board, plus 3 with no board row):**
| Kind | To | Words (agreed) |
|---|---|---|
| `request.found` (quiet) | each asker (Grace, an agent) | "Found · {item} · {supplier}" |
| `request.dropped` | each asker (none if nobody asked) | "Not found · {item} · {reason}" |
| `request.listed` for agents (extend) | Peter or Aisha | "Listed · {item} · {client}" |
| `markup.new` | Ruth (task `markup.set`) | "New item to price · {item} · cost {cost} · a rival shop {rival}" |
| `client.wants` (D1) | the client's own salesperson | "{client} wants {item} · {n} on the shelf" |
| `cost.up` (quiet, D3) | Ruth (task `markup.set`) | "Cost up · {item} · {old} → {new}" |
| `supplier.proposal` | Moses (task `price.list`) | "{supplier} sent a price · {item} {new} (was {old})" |
| `name.ask` | task `product.edit` | "Teach a word? · {agent} says “{words}” is {item}" (no board row) |
| `sourcing.request` from chats (extend 0131) | task `sourcing.lead` | "A new ask · from a chat · {customer} asks for {item}" (no board row) |
| `prices.help` (optional, open question) | the Buyer | "Ask {supplier}'s prices" (no board row) |

**Changed kinds (5 on the board):** `sourcing.waits` words ("{Denis}: the client waits · {item} · find a supplier"); the line removed at Checking ("Removed at Checking · {item} · {customer}"); `sourcing.found` **moved** to the first saved price, to the Buyer who flagged ("Found · {item} · {supplier} · {price} a {unit}"); `request.listed` words ("Listed · {item}"); the 08:00 check ("Confirm today's prices · {n} to confirm").

**Kept (exist):** a new ask from Grace or an agent; a supplier's details to fix from Denis; a new item at the yard (route it to Sourcing).


`sourcing.waits` (to the salesperson, Client waits) is already proposed in
`docs/audit/buyer/handover.md` §6; it is listed here so 0194 carries it once.

| Kind | To | Title · body (proposed) | Trigger | Closes |
|---|---|---|---|---|
| `sourcing.waits` (rename P3 for client waits) | task `sourcing.lead` | "{Denis}: the client waits" · "{item} · {qty} for {customer} · find a supplier" | a `source:'dropped'` request carrying `note` client waits (better: a new `source:'waits'` from 0139) | S2 |
| `sourcing.waits` | the order's salesperson (`takenBy`) | "{Moses} is finding it" · "{item} for {customer} · the client waits" | the same request is made | Buyer M5 |
| `sourcing.found` (move, not new) | the `droppedBy` Buyer | "Found · {supplier}" · "{item} · {price} a {unit} · for {customer} #0556 · on their list" | **settled in the design round:** on a client-waits ask, saving the first price also writes that supplier's price-list row (`price.list`, Sourcing's), and the push goes then, with the supplier and the price; never for a line removed at Checking | S8, S9 |
| `request.dropped` | each asker: `by`, `takenBy`, the agent | "Not found · {item}" · "{Moses}: {reason}. Tell {customer}." | lead goes `voided` with a reason (not "Joined …") | S3 |
| `request.found` (quiet) | each asker | "{Moses} found {item}" · "the price comes next" | lead to `sourced` | S1 visible to Sales |
| `request.listed` (extend) | add agents who asked (`agentId` on the request) and the console chat's salesperson | agent: "{item} is in" · "the shop now sells what you asked for {client}" | lead to `listed` | S7, S19 |
| `markup.new` | task `markup.set` (the Manager) | "A new item to price" · "{item} sells at {25%} · {Moses} suggests {30%}" | `products` insert by `product.edit`, or a lead to `listed` | S4 |
| `sourcing.request` (extend 0131) | task `sourcing.lead` | "A new request" · "From a chat · {customer} asks for {item}" | `source` whatsapp / quote / assistant | S19 |
| `name.ask` | task `product.edit` | "Teach a word?" · "{Agent} says “{words}” is {item}" | `agent_requests` kind `name` (with a read policy for Sourcing) | S22 |
| `supplier.proposal` | task `price.list` | "{supplier} sent a price" · "{item}: {new} (was {old}) · check it" | `supplier_proposals` insert (with Sourcing allowed to decide) | S23 |
| `prices.help` (optional) | task `supplier.confirm` (the Buyer) | "Ask {supplier}'s prices" · "{n} of today's share · they don't answer us" | Sourcing marks a supplier slow | §5 gap |

Not needed by the push rule: a miss search (nothing waits), a fix closed (nothing waits), rival prices.

## Added by the design round (28 Dec 2026, from the tab boards)

Hand-offs and pushes the boards draw that the map above did not have. All go in 0194 with the rest.

| # | What | Who sends · to whom | Push (proposed) | Board |
|---|---|---|---|---|
| D1 | **Send to Sales** — Capture finds we already sell it: Sourcing never sells, the client is handed to Sales instead of starting an ask | Sourcing → the client's own salesperson (Grace for Kato; the salesperson on duty for a walk-in) (task `quote.make`) | new `client.wants` "{Kato} wants {item}" · "{n} on the shelf · from {Moses}" | Capture |
| D2 | **Ask for it** from a missed search carries the searchers as the ask's askers (`by` = each salesperson; the website as one asker), so they are pushed at Found and Listed | Sourcing | none new (P9 and `request.found` reach them) | Capture |
| D3 | **Price up** on a confirmed price: Ruth's markup may now sit on a stale margin | Sourcing → task `markup.set` | new, quiet: `cost.up` "{item} costs more" · "{supplier} {old} → {new} · margin {m}%" | Prices |
| D4 | **The Buyer's fix applied / one item** — Denis sees "Applied" and "One item" | Sourcing → the Buyer who flagged | none (nothing waits on Denis): the Buyer reads the hand-off's `status` and `item_twins` (Buyer change) | Clean |
| D5 | **Looking** for an agent's ask ("Peter sees: Looking") | — | none: the agent's asks list reads the stage (Agent change); only Found and Listed push | Today |
| D6 | **Prices a day** changed on You: one owner's-log line once the stepper settles | Sourcing | none (the log, `set_prices_per_day`) | Suppliers |
| D7 | **Merge** needs signal: it never waits on the phone (it cannot be undone) | — | — | Clean |
| D8 | **A check is not a change**: a confirmed price writes no owner's-log line; only a moved figure does | — | — (Owner app reads only moved figures) | Prices |

## Changes the other apps need

**Sales** (`src/apps/sales`, `src/core`)
- Map `sourced` → Found in `askOf` (src/core/supabase/rows.ts:269) and the `SourcingAsk` type (S1).
- Read dropped asks (`voided` with a reason) and show **Not found · {reason}** for a day, then drop them (S3).
- Count `droppedBy`/`takenBy` requests on my orders as my asks (Asks.tsx:36) (S18).
- Say "{Moses} prices it" at Found and Priced; name the Manager only as "{Ruth} sets the markup" if at all (AskCard.tsx:100, Ask.tsx:84–85) (S10).
- "Tell {Kato}" writes the told mark to `follow_ups` (shared), not the phone (S5).
- Use **Listed** for the last step; never "on the shelf" for it (Ask.tsx:85) (S11).
- Search uses `item_names` so a taught word finds the item (S21).
- Route `request.dropped`, `request.found`, `sourcing.waits`, `client.wants` in `shell/pushes.ts`; a `client.wants` opens a new order with the client and item (D1). Grace's asks list also shows asks she joined through a missed search (D2), at Asked.

**Buyer** (`src/apps/buyer`, `src/core/buyer`)
- Read the lead for a client-waits line: show **Found · {supplier}** when Sourcing lists it, and let the line be given to that supplier (S8).
- A no-order ask is the Buyer's own: route `request.listed` to the supplier or Orders, not Today, with "We sell it now" (no "Tell them") (S13).
- Bring back "Same item?" as a `sourcing_fix` with `field:'same'`, and show the shelf twin from `item_twins` (S20).
- Send the real quantity with a no-order ask, or none (S17); drop "his" (S28).
- Show "Applied" on a fix Sourcing applied, and "One item" from `item_twins` (D4).

**Agent** (`agent.html`)
- Keep the agent's asks in a list from `agent_requests` (Asked · Looking · Found · Listed · Not found) instead of `findAskSent` (S7); the stage is read, not pushed (D5).
- Route `request.listed` / `request.dropped` to that list; agent-nudge sends them.

**Manager** (`manager.html`)
- A quiet "Costs more" line when a confirmed cost goes up (D3); route `cost.up`.
- A "New items" state on the markup editor: listed items with no markup of their own, Sourcing's suggestion beside each, one tap to keep or change (S4); route `markup.new`.

**Website** (`catalogue.html`, `catalogue-public`)
- Use `item_names` in its search (S21); an "Ask for it" for a missed search also adds a Sourcing request for the agent's client (optional).

**Console** (`index.html`, brief)
- Its chat, quote and assistant asks carry `by` (the chat's salesperson) so `request.listed` finds them (S19); agent "teach a word" moves to Sourcing (S22); supplier proposals move to Sourcing (S23); `graduateSourcingLead` and `listLead` are one rule in two files (flag for Kevin).

## Proposed agreed words

One word per state of a request, used by Sourcing, Sales, the Buyer, agents and pushes.

| State (`status`) | Word | Who sees it | Replaces |
|---|---|---|---|
| a request | **Ask** ("3 asks", "Asked of {Moses}") | all | request, hunt, stock ask, Pipeline's "Hunts" |
| `asked` | **Asked** | all | Requested |
| `looking` | **Looking** | all | — |
| `sourced` | **Found** ("Found · {supplier}") | all | — (S15: a supplier's yes on a line is also Found; same meaning, "someone has it", keep) |
| `priced` | **Priced** ({Moses} priced it) | all | "{Ruth} priced it" |
| `listed` | **Listed** ("Listed · {time}") | all | On the shelf, Shelf, We sell it now, on the list |
| `voided` with a reason | **Not found · {reason}** | all | Dropped (keep "Drop" as Sourcing's button only) |
| a client-waits request | **Client waits** | all | "A line was dropped at Checking" |
| a dropped-at-Checking request | **Removed at Checking** | Sourcing | Dropped at Checking (GLOSSARY/Buyer use Removed) |
| telling the client | **Tell {Kato}** · **Told** | Sales, Sourcing | Everyone told; Tell the team |
| a new item's markup | **{Ruth} sets the markup** | Sourcing, Manager | {Ruth} prices it |
| a missed search | **Found nothing** ("Found nothing · 4×") | Sourcing, Sales | Searched, not found; Searched for, but we don’t sell |
| today's prices | **Confirm today's prices** ("3 to confirm") | Sourcing, push | Check today's prices |
| order numbers | `#0550` | all | Q-0550 |

GLOSSARY rows to add or change:
- Change **Asked of Sourcing** to add "Not found · {reason}" as the end of a dropped ask, and "{Moses} sets the price · {Ruth} sets the markup".
- Add **Ask** (a request to Sourcing; never "hunt" or "request" on screen).
- Add **Listed** (the item is on the price list and can be sold; not "on the shelf", which is stock).
- Add **Not found · {reason}** (an ask Sourcing dropped).
- Add **Found nothing** (a search with no result, as Sourcing and Sales list it).
- Add to "Not the same across apps yet": push `request.listed` "We sell it now · is on the list" → "Listed · {item}"; push `sourcing.dropped` for client waits → "Client waits"; Sourcing "Q-" → "#".

## Counts

Hand-offs mapped: 10 groups, 18 hand-offs (P1–P9 plus console asks, console
listing, teach a word, supplier proposals, supplier answers, rival prices,
search misses, tell the clients, tell the team). Mismatches: 28 (high 9, med
11, low 8). Pushes missing or to move: 11 rows for 0194.
