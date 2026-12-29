# Sourcing app goal — redesign in the Agent app's language, in step with the apps around it

> **Goal met.** The new app replaced the old one on 28 Dec 2026 (`docs/rebuild.md`, Retire list). This file is now its history. What is still open for Kevin is in one list: `docs/review-2026-12-29.md`, Appendix H.

Set by Kevin on 28 Dec 2026. Every session that works on the Sourcing app (sourcing.html) reads this first and works toward it.

## Goal

Redesign the Sourcing app (sourcing.html) in the Agent app's design language (agent.html). Rethink the sourcing work from first principles. Keep the app in step with the apps that send it work or get its answers: Sales, the Buyer, the agents, the Manager and the website.

## Why

Someone who already knows the Agent app should be able to pick up the Sourcing app with no training. The Agent app shows rather than tells, gets each job done in the fewest steps, and looks polished and premium. The Sourcing app should feel like the same product.

Sourcing is where the shop learns what it doesn't sell yet and keeps its prices true. A request from Sales or an agent is a customer waiting. A search that found nothing is a sale missed. A wrong price is money lost on every order. So each request must move quickly from asked to listed, and the person who asked must hear back in the same words they used.

## How

1. **Start from the Agent app's design language.** It is already written down in `docs/audit/buyer/agent-design-language.md`. Use that one reference and don't write a second copy. If the Sourcing app needs something it doesn't cover, add it to that file.
2. **Map every hand-off into and out of Sourcing.** Read `docs/decision-rights.md` (the Sourcing rows and "Sourcing and prices") and the apps on the other side of each one: sales.html, buyer.html, agent.html, manager.html, and the website's search. The hand-offs include:
   - Sales forwards an item we don't sell while taking an order;
   - the Buyer asks for a supplier for a line nobody sells, flags two items that may be one, and confirms prices by phone;
   - agents ask the shop to stock something;
   - searches that found nothing, from Sales, agents and the website;
   - a new item goes to the Manager to set its markup;
   - a request found, priced and listed goes back to the person who asked.

   For each one, write down who sends it and what they send, what Sourcing does with it, and who is told, by which push, in which words. Then list every place the apps disagree: a different word for the same thing, a state one app shows and the other doesn't, a hand-off with no push, a step done twice. The redesign must close those gaps. Every app uses the same words (`docs/audit/GLOSSARY.md`), and every hand-off that waits on someone sends that person a push.
3. **Rethink the Sourcing day before the screens.** The day is a pipeline of requests (asked → looking → found → priced → listed), the day's share of prices to confirm, the searches that found nothing, and keeping suppliers and items clean (merges, twins, aisles). For every step, ask whether it needs to exist, whether it can merge with another, and whether the app can do it for Sourcing (for example, matching a missed search to an item we already sell). Aim for the fewest taps from a request arriving to the asker being told it is listed. Keep `docs/decision-rights.md` as it is: Sourcing never sets markups (the Manager does), and nothing waits on the owner.
4. **One design agent per Sourcing tab:** Today, Pipeline, the + capture, Prices and Suppliers. Each agent:
   - redesigns every element that has an Agent app equivalent the way the Agent app would build it;
   - designs anything only the Sourcing app has with /design, in the same language;
   - shows on each request who asked and what they get back;
   - draws every screen at 360px with all its states (default, pressed, disabled, sending, success, error, offline, empty).
5. **Work page by page and put the designs on ONE new canvas.** Add a board that maps every hand-off as one flow: who sends it, the push, what Sourcing does, and the answer's push and words.
6. **Score every page** against the matching Agent app screen on five measures: visual consistency, taps to finish the job, glanceability, polish, and how well it stays in step with the app on the other side. Keep revising until each page scores as good as the Agent app or better, and show the scores beside each page.

## Focus

A request, from the moment someone asks to the moment they are told it is listed, and the day's prices: the fewest taps, and nothing lost or said differently between the apps.

## Done when

- [~] every Sourcing page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens; — **partly**: all 28 pages are on the canvas; round 8 (independent, from the renders): New 8.47 · Agent 8.24 · today 4.39; **15 of 28** pages at or above their Agent screen on all five measures, the other 13 one point short (12 on polish). Averages flat at about 8.5 for five rounds; each new reviewer finds new one-point polish items. Scores board on the canvas.
- [x] the hand-off board names a push and one agreed word for every hand-off (14 rows), and the Sourcing pages use only those words — except a few the last review found ("In Fixings", offline worded three ways), listed for the build;
- [x] every push that doesn't exist yet is listed, ready for one migration after approval (Sourcing's reserved number: **0194**, in `docs/decision-rights.md`) — `handover.md` "0194 · the final list";
- [x] every change the other apps need to reach the same words is listed for their sessions — `handover.md` "Changes the other apps need" (Sales 9, Buyer 4, Agent 2, Manager 2, Website 1);
- [x] each job takes fewer taps than it does today (counted before and after) — `flow.md`: 53→16, 34→21, 12→4, 18→8, 16→6 = **133 → 55**;
- [x] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/sourcing.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | done · reused `docs/audit/buyer/agent-design-language.md`; six Sourcing parts added as its §9 (Waiting on others, Clean-up, folded section, ask dock, end screen, eye vs bell line) |
| 2. Hand-off map | done · `handover.md`: pushes P1–P9, 28 mismatches (9 high), design-round needs D1–D8; Main board on the canvas (14 hand-offs: 5 pushes exist, 7 new, 5 change in 0194) |
| 3. The Sourcing day from first principles | done · `flow.md`: Today · red + · Suppliers (Pipeline and Prices become views); taps 133 → 55 over five jobs; 10 open questions |
| 4–5. Pages on the new canvas | done · canvas "Sourcing — Agent language" (https://claude.ai/artifact/DQKdydNEMCd4JiaajwrBZb): Main (hand-offs), Flow (taps), Today, Pipeline, Decide, Capture, Prices, Suppliers, Clean (28 phones, 8 states each), Scores; files and PNGs in `docs/canvas/sourcing-agent/`; one shared day in `BRIEF.md` |
| 6. Scores | 8 independent rounds (a fresh reviewer each time, `docs/canvas/sourcing-agent/review/round1–8.json`). New: 7.6 → 7.5 → 8.0 → 8.46 → 8.58 → 8.54 → 8.50 → **8.47**; Agent 8.2–8.5; today 3.9–4.4. Pages at or above the Agent on all five: 0 → 0 → 0 → 3 → 12 → 12 → 9 → **15 of 28**. Stopped here for Kevin: the gap left is one point of polish on 13 pages and moves from reviewer to reviewer |
| 7. Build (after approval) | **on main, 28 Dec 2026** (Kevin: "Merge to main"): the new app (demo `?demo`), migration 0194 in the repo with `docs/live/apply-0194.sql`. **Switched 28 Dec 2026** (Kevin: "Switch Sourcing on main"): `sourcing.html` is the new app, the old one is `old/sourcing.html` until 2027-01-27. **Tested on real books** the same day (`test/sourcing-testshop.test.js`, 19 checks; docs/rebuild.md). **0194 applied to live the same day** (Kevin: "Run 0194 on live"; every check ok): Send to Sales and the new pushes work |
| 8. The supplier's own app | built 29 Dec 2026 as drawn (`docs/canvas/supplier-shop-side/` Sourcing board; rules in `docs/spec/04-screens-sourcing-data.md` §8): new prices in Needs you, offers in Clean-up, Invite and In the app on the supplier's page, Ask by push. Demo `?demo&state=monday`. Off until 0199 is live; the Invite button also waits for the new `supplier.html`. Tests: `test/sourcing-supplier-app.test.js`, `test/sourcing-supplier-app-db.test.js` |

## Waiting on Kevin

- **Canvas approved (Kevin, 28 Dec 2026: "Approve the canvas").** The open questions are built with the suggested answer below; each can be changed later.

- The open questions in `flow.md` (10) and `handover.md`.

## Open questions — built with the suggested answer (change any)

| # | Question (flow.md) | Built as |
|---|---|---|
| 1 | Who tells the client | Whoever asked (Sales, the agent, the Buyer), from their own app; Sourcing tells only clients it captured itself |
| 2 | Teach a name without a tap | No: one tap (Same) with Undo |
| 3 | Hero figure | Listed this week |
| 4 | Stage words | The glossary's: Asked · Looking · Found · Priced · Listed |
| 5 | Client-waits lines | Per client by default: no Decide, no List; the first price hands it to the Buyer |
| 6 | Markup idea | An optional "My idea" chip that rides Ruth's "New item to price" push; Ruth sets the markup |
| 7 | Prices a day | On You |
| 8 | Which prices were asked today | Kept on the phone (no migration) |
| 9 | Market run | Dropped until the shop asks for it (not drawn) |
| 10 | Stock it on a client's ask | No buy task: the Buyer buys the order's line once Sales sells it |
