# Buyer · Ruth's answers (the Manager handover, B-1 … B-5)   (asked 12 Nov 2026 by the Manager session; Kevin: "3" — draw all, then build)

Source: `docs/audit/manager/handover.md` §5 "Buyer" on branch `claude/manager-round2`, and its migration
`supabase/migrations/0184_manager_pushes.sql` (tested on Postgres, **not yet run live**: until it is, the new
pushes below never arrive; everything here still works on the data the Buyer reads).

Words: the Manager's §3 (one agreed word per hand-off) and `docs/audit/GLOSSARY.md`. People by display name
(the canvas cast: Ruth the Manager, Musa the Store, Denis the Buyer, Grace in Sales, Peter an agent).

## What each one is

| ID | Today | After | Data | Board |
|---|---|---|---|---|
| B-1 | A tapped Ruth push opens Today (or nothing) | `trip.difference.decided` → the trip; `agent.change.decided`, `order.cancelled` → the order (Orders when it is gone); `restock.held`, `restock.released`, `carton.refused` → **the trip plan**, where the carton's card is (the board's call: the Manager's note said the order; the answer is acted on in the plan) | push data | `R2Answers` (the routing key) |
| B-2 | A handed-in trip whose check-in differed says nothing more | The handed-in trip shows **Ruth took Musa's check-in** (with when) once `difference_accepted_at` is set | `collection_trips.difference_accepted_at`, `yard_checked_by` | `R2Answers` |
| B-3 | A carton far bigger than the order is never asked about (the new app only reads the answer, `buy.ts` `cartonWaits`) | On the trip plan, a line whose supplier sells only whole cartons, with the shelf part over 10 × the order, shows **A carton for the shelf? · Ruth decides** with the order part and the shelf part as one bar; **Ask Ruth** writes the `restock_buys` row 0151 reads (`status 'held'`, `for_line = orderId:lineId`, qty = the shelf part); then **Waiting · Ruth**; her answer: **Shelf part OK** (the carton joins the stop) or **Order only** (only the order's part is bought; if that supplier sells only whole cartons, the line is Not found → another supplier, as any line — **question for Kevin**: is that right, or should Order only mean something else?) | `restock_buys` (0151; its trigger sends `carton.ask` to the Manager) | `R2Answers` |
| B-4 | The Buyer cannot answer a check-in that differs (old app had it) | On a handed-in trip whose check-in differs: **Tell Ruth why** → a sheet: Musa's count ≠ yours per line, three reasons (**{Supplier} loaded {n} · I counted wrong** / **It fell off or broke on the road** / **I don't know**), Send → `passOn('yard_note', 'manager', …)`; then **Sent · Ruth decides** | `collection_trips.lines[].yardQty`; `buyer_handoffs` kind `yard_note` | `R2Answers` |
| B-5 | After Ruth cancels, the On hold order just disappears | The order leaves On hold and reads **Cancelled · Ruth** (stop buying: off To ask and the trip); after Ruth keeps it (`order.cancel.ask.decided`, no) it goes back to its stage | `saved_quotes.voided` / cancel_asks status | `R2Answers` |

States drawn for each: default, pressed, sending, success, error, offline (and for B-3: asking, waiting, Shelf part OK, Order only).

## Code changes planned

| ID | File / function | Change |
|---|---|---|
| B-1 | `src/apps/buyer/shell/native.ts` `pushRoute` | The routes above; a test for each kind |
| B-2 | `src/core/buyer/supabase/rows.ts` (+ types), `src/apps/buyer/trip/Done.tsx` | Read `difference_accepted_at` / `yard_checked_by`; show the line |
| B-3 | `src/core/buyer/rules.ts` (`cartonAsk(line)` from the run), `source.ts` + demo + `supabase/trip.ts` (`askCarton(orderId, lineId)` insert into `restock_buys`), `trip/PlanStop.tsx` | The card and its states; the stop's total adds the shelf part only after Shelf part OK |
| B-4 | `source.ts` + demo + `supabase/write.ts` (`yardNote(tripId, why)` = `passOn('yard_note', 'manager', …)`), new `trip/YardNote.tsx`, `trip/Done.tsx` | The sheet and Sent state |
| B-5 | `src/core/buyer/supabase/rows.ts` (`cancelled`), `orders/rules.ts` `holdOf`, `orders/Order.tsx` | Cancelled · Ruth; back to its stage when kept |

## Not changing

| What | Why |
|---|---|
| The Buyer's `shell/nav.ts` and `shell/Gate.tsx` onto the new shared `src/ui/stack.ts` / `src/ui/Gate.tsx` (the Manager session's note) | One rule, one place says yes, but nav.ts carries the BUY-01 fix that just shipped; moving it is its own careful step once the shared one has the same guard. Listed for the next Buyer round. |
| Running 0184 on live | The Manager session's migration; Kevin applies it. |

## Build result (24 Dec 2026, branch `claude/buyer-canvas-build`)

| ID | Done | Where | How verified |
|---|---|---|---|
| B-1 | yes | `shell/pushes.ts` (pure, out of `native.ts`) | `test/buyer-pushes.test.js` (every kind; a `restock_buys` ref's id is never read as an order); `test/buyer-r2-e2e.test.js` taps them through the demo (`?demo&push=kind&id=n`, the same map): `order.cancelled` → #0554, gone → Orders, `carton.refused` → the plan, `trip.difference.decided` → the handed-in trip |
| B-2 | yes | `supabase/rows.ts` `checkOf` / `handedInOf`, `types.ts` `StopCheck`, `trip/Check.tsx`, `trip/Done.tsx` | core: check-in read from `yard_checked_*`, `lines[].yardQty`, `difference_accepted_at` and the yard note; e2e at 360 × 780 (`?demo&state=in`, `&state=taken`): "Musa’s check-in differs 15:05 · 12 ≠ 11", then "Ruth took Musa’s check-in 15:20 · −45,000 at cost", 11 of 12 squares, the three steps |
| B-3 | yes | `rules.ts` `cartonOf` / `cartonAdds` (the one rule; `buy.ts` `cartonWaits` gone), `supabase/buy.ts` `runsToGo`, `supabase/trip.ts` `askCarton`, `trip/Carton.tsx`, `trip/PlanStop.tsx` | core: ask / waiting / ok / no from `restock_buys`; 541,500 → 840,000 only after Shelf part OK; the insert `{held, for_line, qty 199, unit, supplier, price, product, created_by}`, refused twice; e2e (`?demo&state=carton`, `&carton=waiting|ok|no`, `&offline=1`, a refused write): every drawn state |
| B-4 | yes | `supabase/write.ts` `yardNote` (= `passOn('yard_note', 'manager', …)`), `trip/YardNote.tsx` | core: the payload as buyer.html sent it, refused twice; e2e: the sheet, a reason picked, Sending…, the sheet closes to "Sent · Ruth decides 15:06", offline "Sends when back" |
| B-5 | yes | `supabase/read.ts` + `rows.ts` (`cancelled`, `kept`), `orders/rules.ts` `holdOf` / `answerOf`, `orders/Order.tsx` | core: cancelled today read and off To ask and the trip; kept → back on To ask; asked again → On hold; e2e: "Cancelled · Ruth 12:05", Stopped, "Brian sees: Cancelled", Not on To ask · Not on the trip; "Kept · Ruth 12:05" |

Also on this branch: a carton Ruth let go rides inside its order line on the trip, and its `restock_buys` row
goes `on_trip` when the round starts and `collected` at the hand-in (buyer.html:5945–5953). `LightSheet` takes a
`lead` (the face before the title), so Sales and Store were rebuilt (no change to them).

Open, for Kevin:
- **Order only** with a supplier who sells only cartons (the board's mono note): the app shows "Buy 1 box for
  #0553" and the note, but does not turn the line Not found by itself. Every carton ask is such a supplier
  (`outlay` forces a pack only when there is no single price), so the order part on the stop cannot really be
  bought there. Which should it be?
- **When Ruth answered** a carton: `restock_buys` keeps no answer time (`held_at` is cleared on a yes), so the
  real app shows "Shelf part OK · Ruth" with no time; the demo shows 11:32. A `decided_at` column would fix it.
- **"~14 months"** is worked out from what sold over the last 90 days (orders not voided); not in the spec yet.
- The plan's dock says "3 stops · 2 held" where the board draws "3 stops · 1 waits": not changed (not this row).
- With a Shelf part OK carton on the trip, the Hand in screen puts the whole carton's cost on its order (the
  order's share of what was paid); the shelf part is not split out there.

## After the build: the carton's cost at hand-in (Kevin: "Fix both then main", 24 Dec)

With Shelf part OK the whole carton was paid at the stop, and its shelf part rode inside the order's line, so
(1) Hand in put the whole carton on the order, (2) the saved price paid per unit of that line (which goes to the
supplier's price list at hand-in) carried the shelf money, and (3) the stop's "% off the plan" check left the shelf
part out of the plan and would refuse the payment. Fixed in one rule each: `rules.handIn` gives the shelf part its
own share of the stop's payment (`shelf`, from `cartonAdds`); `supabase/trip.ts` `shelfOf` (the restock row on this
trip) adds it to the plan and to `pricedLines`, which keeps the order line's own price. Hand in shows it apart:
**For the shelf · Wall plugs · 199 · Shelf part OK · Ruth · 298,500** (drawn on R2Answers, B-3 · Hand in · For the
shelf). Checked: core tests (the order 1,500 / the shelf 298,500 / the line's price paid stays 1,500; through the demo
#0553 541,500 + shelf 298,500, everything adds up to the 3,800,000 paid) and the screen at 360×780.

