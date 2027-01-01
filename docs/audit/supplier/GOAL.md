# Supplier app goal — redesign in the Agent app's language, in step with the shop apps on the other side

> **Goal met.** The new app replaced the old one on 29 Dec 2026 (`docs/rebuild.md`, Retire list). This file is now its history. What is still open for Kevin is in one list: `docs/review-2026-12-29.md`, Appendix H.

Set by Kevin on 28 Dec 2026. Every session that works on the Supplier app (supplier.html) reads this first and works toward it.

## Goal

Redesign the Supplier app (supplier.html) in the Agent app's design language (agent.html). Rethink the supplier's side of the work from first principles. Keep the app in step with the shop apps on the other side: the Buyer, Sourcing, Accounts and the Store.

## Why

Suppliers are outside the shop, like agents. They are busy traders at a stall in Kikuubo, on a cheap phone and bad signal, and some read little. They will only use the app if it is quicker than a phone call. The Agent app shows rather than tells, gets each job done in the fewest steps, and looks polished and premium; the Supplier app should feel like the same product. Every answer a supplier gives in the app is one the shop no longer has to chase by phone: a yes or an "out" on an order, a price still right or changed, goods ready for pickup. Each one moves an order on. So each answer must take seconds, and must reach the right person in the shop in the same words they use.

## How

1. **Start from the Agent app's design language.** It is already written down in `docs/audit/buyer/agent-design-language.md`. Use that one reference and don't write a second copy. If the Supplier app needs something it doesn't cover, add it to that file.
2. **Map every hand-off between the supplier and the shop.** Read `docs/supplier-platform.md`, `docs/decision-rights.md` ("Sourcing and prices", and migrations 0132 and 0133), and the apps on the other side: buyer.html, sourcing.html, accounts.html and store.html. The hand-offs include:
   - the Buyer asks the supplier about an order's lines, and the supplier answers yes or out (this pushes the Buyer, `supplier.confirm`);
   - the day's prices to confirm or change, and price proposals, which go to Sourcing and count toward the day's share;
   - a pickup: what the Buyer's trip will collect, and when;
   - getting paid: bills, terms, what is due and when, what was paid (Accounts);
   - consignment and commission, where they apply.

   For each one, write down who sends it and what they send, what the supplier does with it, and who is told, by which push or message, in which words. Then list every place the two sides disagree: a different word for the same thing, a state one side shows and the other doesn't, an answer with no push, a step the shop still does by phone. The redesign must close those gaps. Both sides use the same words (`docs/audit/GLOSSARY.md`), and every hand-off that waits on someone tells that person.
3. **Rethink the supplier's day before the screens.** The day is answering the shop's asks, keeping prices true, readying pickups and seeing what they are owed. For every step, ask whether it needs to exist, whether it can merge with another, and whether the app can do it for the supplier (for example, "same as yesterday" for every price at once). Aim for the fewest taps from an ask arriving to the answer reaching the Buyer. Keep the platform in the middle: suppliers never see the shop's customers, their prices or its margins. Their answers go through server functions, the way agent orders do. Keep `docs/decision-rights.md` as it is.
4. **One design agent per Supplier tab:** Today, Prices and Money. Each agent:
   - redesigns every element that has an Agent app equivalent the way the Agent app would build it;
   - designs anything only the Supplier app has with /design, in the same language;
   - shows on each ask who in the shop is waiting on it and what they get back;
   - draws every screen at 360px with all its states (default, pressed, disabled, sending, success, error, offline, empty).

   Signing in (the first screen a new supplier sees) goes on the Today board.
5. **Work page by page and put the designs on ONE new canvas.** Add a board that maps every hand-off as one flow: who sends it, the push or message, what the supplier does, and the answer's push and words in the shop's apps.
6. **Score every page** against the matching Agent app screen on five measures: visual consistency, taps to answer, glanceability, polish, and how well it stays in step with the shop app on the other side. Keep revising until each page scores as good as the Agent app or better, and show the scores beside each page.

## Focus

An ask from the shop, from the moment it reaches the supplier to the moment the answer reaches the Buyer or Sourcing: answered in seconds, with nothing lost or said differently, and nothing about the shop's customers or margins shown.

## Done when

- [x] every Supplier page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens;
- [x] the hand-off board names a push or message and one agreed word for every hand-off, and the Supplier pages use only those words;
- [x] no Supplier page shows a customer, a selling price or a margin;
- [x] every push or server function that doesn't exist yet is listed, ready for one migration after approval;
- [x] every change the shop apps need to reach the same words is listed for their sessions;
- [x] each answer takes fewer taps than the phone call or WhatsApp it replaces (counted before and after);
- [x] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/supplier.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | **Done.** `docs/audit/buyer/agent-design-language.md`, section 11 adds the parts this app needed |
| 2. Hand-off map | **Done.** 27 hand-offs in [handover.md](handover.md): one word each, 16 pushes to add, 2 to reword, the migration's parts, and the changes each shop app needs |
| 3. The supplier's day from first principles | **Done.** [flow.md](flow.md): 73 taps → 41 for 12 jobs, both sides, against the cheaper of WhatsApp and a call. First time in stays at 3, with nothing to type |
| 4–5. Pages on the new canvas | **Done.** [Supplier — Agent language](https://claude.ai/artifact/AEMFzUe5Ps19ekXQebKXZo): hand-offs, the day, Today (7 phones), Prices (4), Money (4), scores. Source: `docs/canvas/supplier-agent/` |
| 6. Scores | **Done.** Nine rounds with an independent reviewer, from the rendered screens. Last: 9.35 against the Agent app's 8.94; no phone under its Agent screen on any measure. Every round is in `docs/canvas/supplier-agent/review/` |
| **Kevin's approval** | **Approved** 28 Dec 2026 ("Approve the canvas"), Q1–Q7 as suggested |
| The shop's side | **Approved** (Kevin, 29 Dec 2026: "Approve the drawings"), built 29 Dec, live with 0199 and 0202 the same day: [Supplier answers in the shop apps](https://claude.ai/artifact/TKWJccTgztFJN2Bqxb4pRs), the Buyer (6 phones), Sourcing (4), Accounts (3). Source: `docs/canvas/supplier-shop-side/`. 
| 7. Build | **Built and approved** (Kevin, 29 Dec 2026: "The app is right"), on main as a try-out page ("Put it on the site"): `next/supplier.html?demo`. `supplier.html`, the database and the functions are untouched. All 15 phones and the three small pages (approved 28 Dec 2026), checked beside the canvas at 360px. The page, the real `supplier-portal` and the real 0199 run together on a local database: `test/e2e/supplier-join.cjs`. Left: the shop side first (the Buyer's answers, Sourcing's answers and invite, Accounts' Not right); then 0199, the two functions and the switch, each on his word; the shop apps' side is in [handover.md](handover.md) §5; the phone app needs Firebase for pushes |
| 8. Test round, 29 Dec 2026 | All 15 phones match the canvas. Fixed on `claude/supplier-answer-fixes`: the same answer is not sent twice, what is set survives a reload, signing in lands on Today, a price already with Moses opens at it, "cheaper" is from 2 up. The board "Three answers put right" (`tools/fixes.py`: everything Out, none ready, fewer at a new price) **approved** by Kevin 29 Dec 2026 and built |
| 9. Live, 29 Dec 2026 | **Switched** (Kevin: "do so", then "yes" to the database, the functions and the page). 0199 and 0202 were run on live through the SQL editor after a practice run that undid itself: orders, answers and pending prices counted the same before and after (they are not in `schema_migrations`; the undo is in 0199's header). `push-send` and `supplier-portal` deployed; `supplier.html` is the new app, the old one is `old/supplier.html` until 2027-01-28. The live `VAPID_SUBJECT` was a bare email, which web push refuses: `push-send` and `agent-nudge` now take it, both deployed 29 Dec. The phone app is build 3 (2.0): in Firebase project `telagon-b20bd` with the push plugin, plain pushes, a tap opens the ask (`test/supplier-native-app.test.js`). **Left:** no real supplier has signed in to it yet |
| 10. One rhythm, 30 Dec 2026 | Kevin, looking at a real supplier's account: "check the proportions, spacing". Board "Supplier app · one rhythm" (canvas "Sourcing — Looking: price with packing"); Kevin: "do so". Step 1 built on `claude/supplier-one-rhythm`: one top height on every tab with one figure in it (Prices: "On your list", with the Out count as its filter; the search is under it), 12 under the top and 12 between cards, one empty card (Nothing waits is it), Sourcing's ask on Today as one row that opens Prices, the price list marks only Out (one quiet button; no "Have it" on every row; a price over 30 days old is amber), Price is navy where nothing is answered yet, Offer is solid, "No goods left" is not said when there are none, a supplier with nothing yet sees three steps. `test/supplier-one-rhythm.test.js`. **Step 2 built** on `claude/supplier-price-sizes` (Kevin: "yes"): the item asked for is priced with the shop's own size rows (`src/ui/SizeRows.tsx`, moved from Sourcing): the sizes the shop named are listed, new ones typed, "For 1 … of … …" under each price, the phone's keyboard in place of the number pad, a navy top with Back. Migration **0207** lets the answer carry them and fixes a price kept size by size being asked again. `test/supplier-day-db.test.js` (0207 cases), `test/supplier-one-rhythm.test.js`. This replaces parts of the Prices and Today boards approved on 28 Dec. |
| An order's page, 1 Jan 2027 | Kevin did not like the ask card on Today; from five looks he chose "1 · Order page" ([canvas](https://claude.ai/artifact/Ntniwad6RWcZRF6oLpUwFx)) and refined it by comments. Built in `today/`: one red-lined row, the order's page, Change price / Remove item, who is coming, Paid as a full page. No migration. `test/supplier-order-page.test.js` |
| Today, 1 Jan 2027 | Kevin: "done today list is endless, also its hard to tell orders from offers". Canvas boards Today-new, Today-sold, Today-quiet on the same canvas; built the same day. In the Buyer app, items for one supplier are one row with one Ask |
