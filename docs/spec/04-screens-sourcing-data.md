# 04 · Screens — Sourcing: the data contract

What this covers: every read, write and rule in the old `sourcing.html` (9,704 lines) that the new Sourcing app keeps, plus what the approved canvas ("Sourcing — Agent language", `docs/canvas/sourcing-agent/`, approved by Kevin 28 Dec 2026) needs, so the new front end (`src/apps/sourcing`, `src/core/sourcing`) reads and writes the same database the same way.
Date: 2026-12-28
Status: **read from the code; the design answers are the canvas's and GOAL.md's last table.** Every item gives its `sourcing.html` line. A rule found in the old code that the canvas changes says so (§6). What the database cannot do yet is marked **needs 0194** (§6b; migration `0194_sourcing_pushes.sql`, written beside this from `handover.md` "0194 · the final list").

Read with: [`05-data.md`](05-data.md), [`06-offline-sync-push.md`](06-offline-sync-push.md), [`07-stack.md`](07-stack.md), [`04-screens-buyer-data.md`](04-screens-buyer-data.md) (the twin), `docs/decision-rights.md` (Sourcing rows; "Sourcing and prices"), `docs/audit/sourcing/handover.md`, `flow.md`, `GOAL.md`, `docs/canvas/sourcing-agent/BRIEF.md`.

---

## 0. How sourcing.html talks to the database

| What | How | Line |
|---|---|---|
| Client | `supabase.createClient` as every app; production on the live hosts, staging elsewhere | head |
| Sign in | `shop_members` → roles let in: **sourcing, owner, admin** (not the Manager), then `role_tasks` for the role's tasks | 2201–2214 |
| Paged read | `selectAll(table, keyCol='id', filter)`: `select('*', {count:'exact'})`, keyset paging 1,000 a page (the same rule as `src/core/supabase/read.ts selectAll`) | 913–928 |
| Row → object | `rowToSupplier`, `rowToProduct`, `rowToPrice`, `rowToLead` 942, `rowToFollowUp`, `rowToRival`, `rowToQuote`; `cleanName` 931 un-escapes `4\"` | 931–951 |
| Lead writes | `saveLead` 1396: re-read the lead's `requests`, merge (`mergeRequests` 1390: the server's list is the base; this phone's entries replace their match or join), then upsert the whole row | 1390–1406 |
| Ids | `next_row_id_blocks` (`row:price`, `row:follow_up`, `row:product_link`) 1364; `next_entity_id` (`product` P, `supplier` S) 1372 | |
| Owner's log | `decision_log` insert per decision, never blocking the work (a failed line is said in a toast) | 1440 |
| Snapshot | `localStorage['ow-sourcing-snap:<uid>']` = `{shopId, shopName, role, tasks, at, data}`; opened offline at boot | 1008–1009 |
| Refresh | every 90 s while visible and not saving; on visible after 30 s away | 2302–2306 |
| Realtime | none | — |

### 0a. Phone-only state

| Key | What | Line | New app |
|---|---|---|---|
| `ow-sourcing-snap:<uid>` | the whole books | 1008 | not kept: the shell re-reads (the Buyer's copy pattern can come later) |
| `ow-sourcing-day:<shop>:<day>` | the day bar's first count | 1932 `dayTotal` | gone (no day bar on the canvas) |
| market run plan | `mrItemsFor` (the stops of a visit) | 6003 | gone: the market run is dropped (GOAL Q9) |
| — | **which suppliers were asked for their prices today** | — | **new**: `ow-sourcing-asked:<uid>:<shop>:<day>` = `{supplierId: ms}` (GOAL Q8: kept on the phone, no migration; a second phone does not see it) — `src/core/sourcing/supabase/read.ts` |

---

## 1. Reads (`loadAll` 953)

| # | Table | Filter | Kept as | New app |
|---|---|---|---|---|
| 1 | `sourcing_leads` | all | `leads` | `asks` (`Ask`) |
| 2 | `suppliers` | all | `suppliers` | `Supplier` (phone2, shop_no, terms not drawn) |
| 3 | `products` | all | `products` | `Item` (name, aisle = category, stock) |
| 4 | `prices` | all | `prices` | `PriceRow` |
| 5 | `saved_quotes` | all | `quotes` (demand, who sells a client, catalogue evidence) | read for demand (§4b) and each client's salesperson |
| 6 | `follow_ups` | all, soft | telling clients | **not read** (GOAL Q1: whoever asked tells their client; Sourcing's own captures later) |
| 7 | `rival_prices` | soft | rivals | not read (the canvas draws the lead's own rival price) |
| 8 | `customers` | soft | names | `Client` |
| 9 | `staff` | soft | names, `myStaff` | names through `shop_members.display_name` (0164) as Sales reads them |
| 10 | `agents` | soft | names | `agents` |
| 11 | `agent_requests` | `kind='stock'`, soft | `agentRequests` | open ones become an `Ask` with id `agent:<id>` |
| 12 | `product_links` | soft | goes-with | not read |
| 13 | `stock` | key `key` | `{key: qty}` | `Item.stock`, demand |
| 14 | `app_settings.presets` | `priceReview`, `defaultMarkup`, `sourcingStageLimits` | presets | `perDay`, `staleDays` only (no markup is shown: Ruth's) |
| 15 | `decision_log` | 31 days, 500 | `log` | `price.confirm` of today (who confirmed) |
| 16 | `buyer_handoffs` | `kind='sourcing_fix'`, `status='open'` | `handoffs` | `Fix` |
| 17 | `decision_log` | `task='supplier.edit'` and `'price.list'`, no window, 2000 | kept-apart pairs | `supplier.edit` only (`after.keptApart`) |
| 18 | `search_misses` | 31 days | `searchMisses` | `Miss` |
| 19 | `search_mutes`, `item_names`, `item_twins` | all | | `mutes`, `names`, `twins` |
| 20 | `suppliers_in_app` (0199, a function) | shop | — | `apps` by supplier; **null while the server has no such function**: then §8 is off and the app is as before |
| 21 | `supplier_proposals` (0132, 0199) | `status='pending'`, soft | — | `said` (`Said`); left empty while `apps` is null |

---

## 2. The fields Sourcing uses

### 2a. A lead (`sourcing_leads`)

| Field | Meaning | Line |
|---|---|---|
| `status` | `asked · looking · sourced · priced · listed` — **`sourced` is Found** | 1046–1047 |
| `stage_entered_at` | ms when it came into its stage | 944 |
| `voided`, `dropped_reason`, `dropped_at` | dropped; a reason `Joined {name} ({id})` is a merge of two asks, not a Not found | 1624, 1633 |
| `product_id`, `graduated_at` | the product it became, when listed | 1663 |
| `image` | a photo in `product-images` (0074) | 1504 |
| `requests[]` | one per asker: `{at, source, by, salesName, customerId, customerName, phone, qty, orderId, conversationId, note, agentRequestId, withdrawn}` | 1536 |
| `candidates[]` | suppliers: `{id, supplierId, supplierName, askedAt, askedQty, quotedAt, tiers[{minQty,price}], unit, packUnit, packQty, piecesPerUnit, noStock, validDays, role}`; `kind:'rival'` rows `{price, unit, packUnit, packQty, forPack, said}` (`price` is for one `unit`, `said` the figure seen; no price is kept without what it is for, Kevin 30 Dec 2026: `core/sourcing/packing.ts`; a price seen at a named shop is that supplier's quote instead, the supplier added when new); sizes: `variant_attrs` with `variantOverrides[]` and `packOverrides[]` by place, a price never lent between sizes (Kevin 30 Dec 2026: `core/sourcing/sizes.ts`); one `kind:'meta'` row: `hold {kind}`, `markupSuggestion {pct,kind,by}`, `aisle`, `sample` | 1643, 1055–1063 |

`requests[].source` (`SOURCE_KIND` 1219): `sourcing.ask` Sales (and the Buyer's no-order ask, handover §3b) · `agent`, `agent_request` · `whatsapp`, `chat`, `assistant`, `quote` (console) · `dropped` (0126 a line removed at Checking; 0139 a client-waits line, `note: 'The client waits for it'`) · `sourcing`, `spotted` (Sourcing's own). A request is a client unless it is `spotted` with no client (`reqIsClient` 1070).

### 2b. A price row (`prices`)

`tiers` (else `retail`, then `wholesale` at `pack_qty`: `priceRowTiers` 1316), `date`, `price_source` (`confirmed`, `purchase`, `manual`), `last_asked_at` (0075), `confirmed_by`, `confirmed_via` (0125), `out_of_stock`.

---

## 3. Writes, in the day's order

| # | Write | Tables | Task | Line | New (`src/core/sourcing/source.ts`) |
|---|---|---|---|---|---|
| W1 | A new ask heard (capture) — joins an open ask of the same words, else a new `SRC-…` lead | `sourcing_leads` (+ `follow_ups` for a customer) | sourcing.lead | 1536 | `capture` (no follow_up) |
| W2 | Ask a supplier ("Yes, sent"): `candidates[].askedAt`; an Asked lead moves to Looking | `sourcing_leads` | sourcing.lead | 3032, 1570 | `ask(supplierId, askIds)` — one message per supplier; an agent's ask becomes a lead first and its `agent_requests` row goes `done` (1726, 3486) |
| W3 | Log a price: unit, pack, `tiers`, `quotedAt`, `validDays 7`; then forward through the gates | `sourcing_leads` | sourcing.lead | 7818 | `pricesIn` — the stage is §4a's |
| W4 | No stock | `sourcing_leads` (`noStock`) | sourcing.lead | 7820 | `notFound` |
| W5 | Confirm a price: tiers, wholesale/retail (`deriveWholesaleRetail` 1310), `date` today, `price_source 'confirmed'`, `last_asked_at null`; a log line **every time** | `prices`, `decision_log` | price.confirm | 1742 | `pricesSame` / `pricesChecked`; `confirmed_by`, `confirmed_via 'sourcing'` on the row; a log line **only when the figure moved** (§6) |
| W6 | List: the product (markups 0, the shop's default until Ruth sets one), a price row per supplier with a price, the lead `listed`; log | `products`, `prices`, `sourcing_leads`, `decision_log` | product.edit | 1663 | `list(askId, {name, aisle, hold, idea})` |
| W7 | Drop with a reason; log | `sourcing_leads` | sourcing.lead | 1624 | `drop` (by slide) |
| W8 | Teach a name to an item (a missed search) | `item_names`, `decision_log` | product.edit | 3615 | `missSame` |
| W9 | Set words aside | `search_mutes` | sourcing.lead | 3652 | `missNotOurs` |
| W10 | Hunt a missed search: a lead with Moses as asker | `sourcing_leads` | sourcing.lead | 3508 | `missAskFor`: the **searchers** are the askers (D2) |
| W11 | Merge two suppliers | `merge_suppliers` (0145) | supplier.edit | 9456 | `merge` (slide, never kept) |
| W12 | Keep two suppliers apart | `decision_log` `after.keptApart` | supplier.edit | 9465 | `keepApart` |
| W13 | Two items one / different; the other name taught; the Buyer's flag closed | `item_twins`, `item_names`, `buyer_handoffs`, `decision_log` | product.edit | 3736 | `sameItem` / `differentItems` |
| W14 | Move an item's aisle | `products.category` | product.edit | 3731, 1949 | `moveAisle` |
| W15 | The Buyer's fix: Moses opened the supplier, retyped, saved, then marked done | `suppliers`, `buyer_handoffs` | supplier.edit | 1338 | `applyFix`: was → now written as sent, the hand-off done, one log line |
| W16 | New supplier (a name already on file is that one) | `suppliers` (S-id) | supplier.edit | 1416 | `addSupplier`, `editSupplier` |
| W17 | Prices a day | `set_prices_per_day` (0145) | price.confirm | 7259 | `setPerDay` (on You, GOAL Q7) |
| W18 | Tell the clients, announce to Sales and agents | `follow_ups`, WhatsApp, `agent_feed_pins` | — | 1453, 1721, 9645 | **not built** (GOAL Q1; S5, S6) |
| W18b | A price seen for an item on the list (Seen at a shop, an item we sell): that supplier's row for the size moves as a checked price does (a rise pushes Cost up); a new supplier is a new `prices` row; a size the item did not have is appended to `products.variants` (one list only; never reordered) | `prices`, `products`, `suppliers` | price.confirm, product.edit | Kevin 30 Dec 2026 | `priceFor` |
| W19 | Rival price, product links, samples, photos | `rival_prices`, `product_links`, storage | — | 1732, 1716 | not built (not drawn) |
| W20 | Hunts linked to the catalogue move themselves (`huntsFromCatalogue`, after every load) | `sourcing_leads`, log | sourcing.lead | 1586 | **not built** (a background write on every load; open question §7 Q5) |
| — | Send to Sales: we already sell it | — | — | — | `sendToSales` → **needs 0194** `send_to_sales` |

Push sign-up: `push_subscriptions` upsert of the phone's token (2238), as every app (`src/core/supabase/push.ts`).

---

## 4. Rules (one place each: `src/core/sourcing/`)

### 4a. The stage (`rules.ts stageOf`) — changed by the canvas

BRIEF "Stage meanings": **Asked** = no supplier asked · **Looking** = a supplier asked, no price in · **Found** = a price in, still waiting on a supplier asked · **Priced** = every supplier asked has answered · **Listed** · **Not found · {reason}** (voided) · a **client-waits** ask ends at its first price ("Found · handed to Denis") and leaves On the move. `bookStatus` writes it back (`sourced` for Found).

**Every supplier asked said no** (`allSaidNo`; the demo test, 28 Dec 2026): the ask stays Looking and waits on Moses: the next supplier who sells like it, else Who to ask (any supplier, a new one, or Drop). **Joining an ask** (`sameAsk`): 60% of its words, a word inside another from 3 letters, never another size; Moses's choice on the + (`Heard.join`) wins over the words.
Old rule: the gates (`stageGateBlock` 1130) let a stage claim only what the data shows, and a saved price moved a hunt as far as the gates allow (7824–7830) — one price went straight to **Priced**.

### 4b. Today's share of prices (`prices.ts share`)

`todaysShare` 1292 (and the 08:00 job, 0131:325 in SQL): rows with a known item and supplier; **in demand** (`demandKeys` 1283: on an order in 90 days, or on the shelf); older than `staleDays` (`priceReview.staleDays`, 30) or never dated; strictly oldest first, ties by id; the share is `perDay` (`priceReview.perDay`, else `targetPerPeriod/26`, else **6**, `priceReviewPerDay` 1279) less what was confirmed today (`confirmedToday` 1291: dated today, `confirmed` or `purchase` — the Buyer's phone confirm and trip prices count). The count shown is out of what there is to do, `min(perDay, done + due)`: 3 due is "0 of 3", none is "None due". A check ("Same") writes the day only, never `tiers`, `wholesale` or `retail`; a new figure keeps the row's side and quantity (test shop, 28 Dec 2026). The one message (`prices.ts message`, from 7275): new asks first ("Do you have …? We need … Your price?"), then "Are these prices still right?" with each price, signed with the person's first name and the shop's name without a bracketed note (`publicShopName` 1025).

### 4c. Matching (`match.ts`)

`tokens` 3343 · `near` 3347 (one letter off, words of 4+, no digits) · `sameWords` 3358 · `missGroups` 3373 · `missShown` 3392 (not muted, not taught, not sold; 3+ searches or 2+ people in 7 days; a muted group returns after 10 more) · `closestItem` 3394 · `itemPairs` 3686 (the Buyer's flags first) · `wrongAisle` 3713 (4+ like it with an aisle, 60% in one, this one elsewhere) · `supplierPairs` 6615 (`dSupKey` 6582 with `dStem` 6522, `dPhones` 6583; the busier kept, `dKeepOrder` 6610) · `sameAsk` 1138 (60% of the words) · `sellsLike` (the core of `askSupDefaults` 2780: who prices items with its words, then its aisle).

### 4d. Today (`rules.ts`)

- **Needs you**, in order (BRIEF round 8): Client waits → one row per supplier to ask (its new asks and its due prices, not asked today) → an ask nobody sells like → searches that found nothing → decisions (Found with a price, or Priced; **Per client** navy, Stock it outline; 0 clients: **Drop**). A search already asked for (an open ask of the same words) leaves Needs you.
- **Clean-up**: merge, same item, the Buyer's fix, wrong aisle.
- **Waiting on others**: suppliers asked who owe an answer; pills **Price** (an ask with no price yet), else **All same / Some changed** (prices asked today), else "No reply".
- **Where each is drawn** (Kevin, 30 Dec 2026; section "Today is a filter" below): an ask's rows are inside its card on its stage page; a supplier's prices to ask, to enter, and the new ones they sent are on Today's prices; searches that found nothing and Clean-up are on `today/clean`.
- **On the move** tiles Asked · Looking · Found · Priced, faces of who asked; the red badge counts asks in the tile that have a Needs-you row.
- **Listed this week** (Monday 00:00 Kampala) is the hero's one figure; **Done today** lists listed, Not found and handed, newest first.
- The words are `rules.ts WORD` (handover "Proposed agreed words"; Main.dc.html).

### 4d-2. A price says its size and what it is for (Kevin, 30 Dec 2026)
A price is not known before its size and its packing, so no screen takes a price without both:
- **One set of rows** (`src/ui/SizeRows.tsx`, `PriceFor.tsx`; the supplier app uses them too, 0207): the size and its price on one row, "For 1 [Ctn] of [24] [Pcs]" under it. Any word may be typed (`packing.ts unitWord`); nothing inside it leaves the last two empty. Used by **Seen at a shop** (the red +) and by the **Price sheet** (a supplier's answer, `decide/Price.tsx`). Save waits until every price says what it is for.
- **A client asked** (the red +) has a "Size, colour…" box with no price (`parts/SizeChips.tsx`): a comma or Enter ends one. Optional. The sizes go on the ask (`variant_attrs`), `capture` as before.
- **The Price sheet** lists the sizes the ask came with (their names are not typed again); a size left with no price is one that supplier does not have. A size the ask did not have is typed there ("+ Another size") and joins the ask. An ask with no sizes takes one row, its size left empty when the item has one kind. Written by `pricesIn` with `PriceIn.sizes`: each size in its own place (`candidates[].variantOverrides`, `packOverrides`), as Seen at a shop writes them. No migration.
- The packing line starts filled only from what a supplier already said for that size (`decide/rules.ts knownPacking`), theirs first; never guessed from the ask's unit. The fixed "a pc" chip and the "a tin | a carton" switch are gone.
- **An ask from Sales says its sizes** (Kevin, 30 Dec 2026): Ask Moses, an item not found while selling, and the counter carry the same size box (`src/ui/SizeChips.tsx`); `askSourcing` puts them on the ask (`variant_attrs`, new ones after those it has; one size is also `requests[].variant`) with `requests[].sizes` and, from Ask Moses, `requests[].unit` (the word typed beside How many; no "pieces" is assumed). Looking shows the sizes under the ask's name, and the message to the supplier names them (`prices.ts message`). No migration.
- Asks from the Buyer and agents still arrive without sizes: typed at the price step.

### 4e. Rules kept in the old app only (not ported; listed so nothing is lost)

`leadVerdict` 1228 (go/no-go score from demand, margin, rivals, supply, cash) — the canvas decides with one tap (Per client / Stock it) and never shows a margin; stage limits and lateness (`stageLimits` 1049, `presets.sourcingStageLimits`); `leadCatalogueEvidence` 1190 and `huntsFromCatalogue` 1586; `quoteLeft` (a quote holds 7 days); the piece ladder (`candidatePieceTiers` 1113); `nextJobs` 1869 scoring.

---

## 5. Tasks Sourcing holds (`docs/decision-rights.md` §Sourcing)

`sourcing.lead` (asks, misses, drops) · `product.edit` (list, names, twins, aisles; never a markup) · `supplier.edit` (suppliers, merge, the Buyer's fixes) · `price.list` (supplier price list) · `price.confirm` (today's share, prices a day; the Buyer too). Ruth (`markup.set`) sets every markup and selling price; nothing waits on the owner.

---

## 6. Where the new data layer differs from sourcing.html

| # | What | Old | New | Source |
|---|---|---|---|---|
| 1 | Stage rule | gates; one price → Priced | §4a | BRIEF Stage meanings |
| 2 | A confirmed price that did not move | a log line | no log line; who confirmed on the row (`confirmed_by`, `confirmed_via`) | handover D8 |
| 3 | Asking | one supplier at a time + "Did it go?" | one message per supplier; back from WhatsApp = sent | flow.md Job 1 |
| 4 | A missed search, "sold" | one letter off counts (`smNear`): "rawl plug 6" counted as Wall plug 6 mm and was hidden | word for word | flow.md Job 3 ("word for word"); §7 Q6 |
| 5 | Hunt a missed search | Moses is the asker | the searchers are the askers | D2 |
| 6 | The Buyer's fix | retyped | Apply writes was → now | flow.md Job 4 |
| 7 | Telling clients, announcing | Sourcing on WhatsApp | the asker's own app, by push | GOAL Q1; S5, S6 |
| 8 | Roles | sourcing, owner, admin | the same | 2210 |

### 6b. What the design needs that the database cannot do yet — **needs 0194**

| Need | Why | 0194 |
|---|---|---|
| Found, Not found, Listed reach every asker (Sales, the Buyer, agents) | S1, S3, S7 | `request.found` (quiet), `request.dropped`, `request.listed` for agents |
| Ruth hears of a new item to price, with Moses's markup idea | S4, GOAL Q6 | `markup.new` — **gap: it reads the rival from `rival_prices` and carries no idea; a listed ask's rival and idea are in the lead (`candidates` kind `rival`, meta `markupSuggestion`)** |
| Cost up reaches Ruth | D3 | `cost.up` — **gap: the trigger reads `wholesale`; a row with no pack keeps its price in `retail` (`deriveWholesaleRetail` 1310), so its rise is missed** |
| Send to Sales | D1 | `send_to_sales(p_shop, p_product_id, p_variant_idx, p_customer_id, p_customer_name)`; the app falls back to "comes with the next update (0194)" while it is missing |
| Client waits pushes the Buyer the supplier and price at the first price | S2, S8, S9 | `sourcing.waits` words, `sourcing.found` moved; recognises the request by `note = 'The client waits for it'` exactly (0139's words) |
| Supplier proposals answered by Sourcing, never the owner | S23 | `supplier.proposal` + the price.list policy; read and answered since 29 Dec 2026 (§8) |
| An agent's "teach a word" | S22 | `name.ask` + the product.edit policy; not read by the app yet |
| Words of `prices.confirm`, `sourcing.dropped`, `request.listed` | S11, S27 | changed |
| Quiet pushes (no sound) | `request.found`, `cost.up` | carried as `ref.quiet`; push-send does not honour it yet |

Not needing a migration: which prices were asked today (phone, Q8); listing per client vs stock (`meta.hold`); the markup idea (`meta.markupSuggestion`).

---

## 7. Open questions (built as shown; change any)

| # | Question | Built as |
|---|---|---|
| 1 | Who tells the client (GOAL Q1) | the asker's app; Sourcing's own captures: not built yet |
| 2 | `markup.new` carries no idea and reads the wrong rival (§6b) | flagged for 0194 |
| 3 | `cost.up` misses retail-only rows (§6b) | flagged for 0194 |
| 4 | Today's share is one rule written twice (JS 1292, SQL 0131:325; S25) | one TS rule here; the SQL stays for the 08:00 push |
| 5 | `huntsFromCatalogue` moved asks on every load, and the console's `graduateSourcingLead` lists a second way | not built; ask Kevin whether an ask for something we sell should move itself |
| 6 | "Sold" for a missed search: one letter off or word for word | word for word (§6 #4) |
| 7 | "The closest we sell" needs one shared word (pvc glue → PVC pipe 4 in); Sales' `src/core/find.ts closest` is a second rule for the same thing | Sourcing's rule kept here; **two copies disagree — for Kevin** |
| 8 | A client-waits line whose item is not on the list has no product, so the first price cannot be written as a price-list row | the price stays on the ask; 0194's push carries supplier and price; the Buyer reads it (Buyer change) |
| 9 | `waLink` lives in `src/core/buyer/rules.ts` and Sourcing imports it | move it to `src/core/names.ts` when the Buyer is next touched |

---

## 8. The supplier's own app (0199; board `docs/canvas/supplier-shop-side/` Sourcing, approved 29 Dec 2026)

Everything here is off until `suppliers_in_app` answers.

**Reads.** `src/core/sourcing/supabase/said.ts`. The figure of a proposal is the server's rule (`ow_sup_said`): `payload.said.price`, else `unitPrice`, else its first line; `said.from` is the quantity it starts at. Only the steps Save would change are drawn.

**Writes** (`src/core/sourcing/supabase/app.ts`)

| # | Write | How | Rule |
|---|---|---|---|
| W21 | Save · Keep old · No · All same | `decide_supplier_price(p_id, p_yes)` | held 10 s on the phone with Undo, then sent: **the server cannot take it back** (the supplier is told at once). Answered the other way on another phone: "Someone answered it already" |
| W22 | List an offer (slide; "from 10 · 140,000" shows under each cost and is listed as a further tier, 0222) | `products`, `prices`, `sourcing_leads` `SRC-O<proposal id>`, then `decide_supplier_price(…, true)` | the item of that name if we sell it, else a new one, with the offer's photo and a price for each size (0220). The supplier goes on the ask **after** it is Listed, or 0199 tells them twice. A second try finishes the first |
| W23 | Ask for prices, one in the app | `prices.last_asked_at` for all their due rows in **one** update | 0199 sends one push per update; not again within 30 minutes. An ask for an item is W2 as before (`askedAt`), which 0199 also pushes |
| W24 | Invite · New link | `invite_supplier` (not joined) · `new_supplier_pin` (joined) | never in the outbox; the code stays in the open card only, never stored or logged |

**Rules**
- **Needs you**: Client waits → new prices suppliers sent → suppliers to ask → as before. **Clean-up**: items suppliers offer come first.
- A price a supplier confirmed in their app (`confirmed_via 'supplier'`) counts in today's share by itself (D10). One they sent a new figure for is not asked for again.
- **Ask**: a supplier in the app **whose phone takes pushes** is asked there (Ask, a bell; WhatsApp does not open). Anyone else: WhatsApp, as before.
- A price for an item in sizes (`add`) has no Save: the server refuses it. The row says to add it on the price list.
- **The Invite and New link buttons are drawn only when the supplier page now live can open a link** (it carries `owSupplierBuild`; the old page does not), so no dead link is sent.
- Pushes: `supplier.priced`, `supplier.answered`, `supplier.proposal` open the row; `supplier.joined`, `supplier.pin.asked` the supplier.

**Go-live order**: 0199 → `supplier.html` switched to the new page → the Invite button then appears by itself.

### The List sheet's aisle (Kevin, 30 Dec 2026)

An item is never listed without an aisle when the shop has any: the slide is locked "Pick an aisle" until one is picked (it comes filled in when the ask or a like item has one). Picking is one line, never a wall of buttons: with none picked the Aisle line is open as a box ("Type the aisle") over one row of the shop's aisles that slides sideways and narrows as letters are typed; a tap picks and folds the line. The slide says "List it" only (the line "A markup idea for {Manager}" above it says who sets the markup; the long label was cut off at 360px). Source: `src/apps/sourcing/decide/List.tsx`.

### A pen on each supplier line (board "A pen on each supplier line", Kevin "implement", 30 Dec 2026)

On an item's card (Looking, Found, Priced; Today and the stage pages) each supplier is one line that ends in a pen. A tap opens the price sheet for that supplier and that item. No price yet: the line says "No price yet" and its pen is navy. A price already typed: the sheet opens with it filled in as it was said (a carton's price for a carton, each size in its row) and Save writes over it (`pricesIn`, unchanged); the compare card says "was 46,000" and the bar after says "Saved · {supplier} {price}". "Does not have it" keeps its line and pen. On a stage page, the supplier's own row under the card is not drawn when the card is there (one place for the job); it stays on Today's "Waiting on others" and on the supplier's page. A listed item's prices change on the Prices tab, as before. Source: `today/Rows.tsx`, `today/rules.ts quoteBars`, `decide/Price.tsx`, `decide/Against.tsx`.

### Today is a filter; one card an ask (canvas "Sourcing app · all pages", Kevin "implement these", 30 Dec 2026)

- **Today**: the hero, Today's prices (a red count when suppliers' new prices wait for an answer), the four On the move tiles, and under them one 60 px line for each ask in the ringed tile: who asked, the name, how many, the one fact that says where it is. A tap on a tile changes the list; a tap on a line opens that ask's card on its stage page. It opens on the first tile that needs him. Needs you, Waiting on others and Clean-up are no longer drawn here: they said the same things a second time.
- **A stage page**: each ask is one card. Its head (name, how many, who asked) folds it; the first is open, the rest closed, or the one it was opened for. Inside: the supplier to ask, the suppliers asked with Price, or the prices with Per client / Stock it. The item's name is not repeated inside. "Listed this week" is opened from the hero's figure only.
- **Clean-up** (`today/clean`): opened from You. Searches that found nothing, offers, merges, the Buyer's fix, wrong aisle; one line and one button each. A push for an offer or a fix opens it; a push for a new price opens Today's prices at its row.
- **Sections fold** at their head: Today's prices, a supplier's page, a search that found nothing (`parts/FoldHead.tsx`).
- **A supplier's page**: an ask opens at its stage; Due today and a price due open their prices to confirm (`decide/price`, `due: 1`).
- **Confirm today's prices, on a popup** (`decide/ConfirmDue.tsx`): with an ask's price open and two or more old prices of that supplier due, the sheet shows one line for them. The popup sets each to Same or New price and saves them by itself. They are **no longer sent as "same" by the ask's own Save**: nothing is confirmed that was not opened. One old price stays on the sheet, as before.
- **A new ask in the message** is a green dot on its icon, not words.
- **Photo** (`parts/Photo.tsx`): Take a photo or Choose a photo, seen large, then Change · Remove · Use this photo. On Seen at a shop (from the first screen) and on the List sheet. Writes: `capture` with `photo` uploads first, then puts the link in `sourcing_leads.image` (an ask joined keeps the photo it has); `setPhoto(ask, photo | null)` changes or clears it; `list` already gives it to the item. Bucket `product-images`, folder of the shop, as Sales. No migration.
