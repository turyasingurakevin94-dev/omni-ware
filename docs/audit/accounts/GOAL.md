# Accounts app goal — redesign in the Agent app's language, in step with every app that moves money

> **Goal met.** The new app replaced the old one on 28 Dec 2026 (`docs/rebuild.md`, Retire list). This file is now its history. What is still open for Kevin is in one list: `docs/review-2026-12-29.md`, Appendix H.

Set by Kevin on 28 Dec 2026. Every session that works on the Accounts app (accounts.html) reads this first and works toward it.

## Goal

Redesign the Accounts app (accounts.html) in the Agent app's design language (agent.html). Rethink the treasurer's work from first principles. Keep the app in step with every app that moves money or sends Accounts work: Sales, the Manager, the Buyer, the Store and the agents.

## Why

Someone who already knows the Agent app should be able to pick up the Accounts app with no training. The Agent app shows rather than tells, gets each job done in the fewest steps, and looks polished and premium. The Accounts app should feel like the same product.

Accounts is where every shilling the other apps take, owe or hand over ends up. A payment booked wrong, a trip's cash not counted back, or a day closed that doesn't agree is real money lost or hidden. So every figure must add up on every screen, each hand-off must arrive with what Accounts needs to book it in one go, and the person on the other side must hear back in the same words they used.

## How

1. **Start from the Agent app's design language.** It is already written down in `docs/audit/buyer/agent-design-language.md`. Use that one reference and don't write a second copy. If the Accounts app needs something it doesn't cover (a cash book, a ledger, a count against an expected figure), add it to that file.
2. **Map every hand-off into and out of Accounts.** Read `docs/decision-rights.md` (the Accounts rows) and `docs/spec/02-money.md`, then the apps on the other side of each one: sales.html, manager.html, buyer.html, store.html and agent.html. The hand-offs include:
   - payments taken by Sales, the Manager or Accounts, and Sales' asks to correct a payment or move it to the right invoice;
   - the Manager's invoices (and the automatic one 24 hours after delivery), voids, credit notes, credit limits, promises to pay, and days worked for payroll;
   - the Buyer's trip cash: what was given, what came back, own money to pay back, and supplier paper bills to record;
   - the Store's trip hand-in;
   - agents' commission claims and the cash they bring in;
   - what Accounts sends back: an invoice sent, a statement, a payment corrected, a bill paid, an agent paid.

   For each one, write down who sends it and what they send, what Accounts books and in which one write, and who is told, by which push, in which words. Then list every place the apps disagree: a different word for the same thing, a figure one app shows differently from another, a state one app shows and the other doesn't, a hand-off with no push, money booked twice or not at all. The redesign must close those gaps. Every app uses the same words (`docs/audit/GLOSSARY.md`), and every hand-off that waits on someone sends that person a push.
3. **Rethink the treasurer's day before the screens.** The day is money in and out (receipts, expenses, other income, transfers), what the shop is owed and what it owes (debtors, supplier bills, agents, consignors, payroll, loans), trips' cash, the asks from other apps, and the daily close (count each account, book any gap, close a day that agrees). For every step, ask whether it needs to exist, whether it can merge with another, and whether the app can do it for Accounts (for example, matching a mobile money payment to its invoice by its transaction ID). Aim for the fewest taps per job, and a close that takes minutes. Keep `docs/decision-rights.md` as it is: the Manager decides prices, credit, voids and credit notes, Accounts books the money, and nothing waits on the owner (the owner gets the log).
4. **One design agent per Accounts tab:** Today, Owed, the + (money in, money out, move money), Bills and the Cash book (with the daily close). Each agent:
   - redesigns every element that has an Agent app equivalent the way the Agent app would build it;
   - designs anything only the Accounts app has with /design, in the same language;
   - shows on each item where the money came from and who is told;
   - makes every total add up from the lines it shows (`docs/canvas-cast.md`, "Keep the figures true");
   - draws every screen at 360px with all its states (default, pressed, disabled, sending, success, error, offline, empty).
5. **Work page by page and put the designs on ONE new canvas.** Add a board that maps every hand-off as one flow: who sends it, the push, what Accounts books, and the answer's push and words. Add a second board that follows one shilling end to end: a sale taken, invoiced, paid, banked, counted at the close.
6. **Score every page** against the matching Agent app screen on six measures: visual consistency, taps to finish the job, glanceability, polish, how well it stays in step with the app on the other side, and whether the figures add up. Keep revising until each page scores as good as the Agent app or better, and show the scores beside each page.

## Focus

Correct books first, then speed: every hand-off booked once and right, every figure the same on every screen, and a daily close that agrees. Do it in the fewest taps, with nothing lost or said differently between the apps.

## Done when

- [x] every Accounts page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens;
- [x] the hand-off board names a push and one agreed word for every hand-off, and the Accounts pages use only those words;
- [x] every money hand-off names the one write that books it, and none books money in two places;
- [x] every push that doesn't exist yet is listed, ready for one migration after approval (Accounts' reserved number: **0197**, in `docs/decision-rights.md`);
- [x] every change the other apps need to reach the same words and figures is listed for their sessions;
- [x] each job takes fewer taps than it does today (counted before and after), and the daily close is counted too (one exception: Give trip cash is already 1 tap and stays 1);
- [x] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/accounts.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | done · reused `docs/audit/buyer/agent-design-language.md`; the Accounts parts are its §10 (in-hand split, With Denis, count card, book row, age ring, pay group, kind tiles) |
| 2. Hand-off map | done · `handover.md`: 27 hand-offs with one word, one write and one push each; 31 places the apps disagree (D1–D31); migration 0197 listed (13 new pushes, 7 reworded, the money functions); what each other app must change |
| 3. The treasurer's day from first principles | done · `flow.md`: four tabs and the +; 39 jobs, 158 → 109 taps; the whole close 11 → 7. Give trip cash stays at 1 |
| 4–5. Pages on the new canvas | done · canvas "Accounts — Agent language" (https://claude.ai/artifact/EKDQdJQheBtx3HXTboreFf): hand-offs, one shilling end to end, the day, Today, Owed, the +, Bills, Cash book, Scores (20 phones, all 8 states per main action). One shared day that adds up, checked by `tools/day.py`. Files in `docs/canvas/accounts-agent/` |
| 6. Scores | done · four rounds by one independent reviewer, from the rendered screens. Accounts 9.10 → 9.32 → 9.36 → **9.37**, Agent 9.16. Pages at or above their Agent screen: 8 → 17 → 19 → **20 of 20** (Asset bought ties, 9.30). Eleven single measures are still 0.1–0.7 under; the largest is Asset bought's six taps, a rare job. Files: `docs/canvas/accounts-agent/review/` |
| 7. Build | **live since 28 Dec 2026** (Kevin: "Go live with Accounts"): 0197 and the switch, together. `accounts.html` (124 KB of 200): Today, Owed, the +, Bills, Cash book. 0197 written and tested on a local database (348 checks); a whole day through the real source on it (`test/accounts-day-db.test.js`, 241 checks); every screen compared with the canvas at 360 and 320. The live page and database answer; not yet proven with a real login: a payment, a photo upload, a push. Small differences left: slides show » after an error, photos open nowhere yet |
| 8. A supplier says "Not right" | **built, not live** (29 Dec 2026): the row under Needs you and the bill put right, as approved in `docs/canvas/supplier-shop-side/` (Accounts board). Try it: `accounts.html?demo&state=notright`. Needs migrations 0199 and 0202; without them the app is as before. Rules: `docs/spec/04-screens-accounts-data.md` §5.12. Open: Accounts still cannot correct a payment to a supplier |
| 9. A closed day, 1 Jan 2027 | Kevin: the middle "is not looking nice". Of three looks he chose 2 · Three tiles ([canvas](https://claude.ai/artifact/6qHxd8WqVz8n33ckfKjiRz)). The total and "Agrees" once, three tiles, what is still out in amber, and Cash book · The sums · Open again as one row. `test/accounts-closed-day.test.js` |
| 10. Close the day, 1 Jan 2027 | Same canvas, A · Close the day (Kevin: "build a"). The figure being counted is the big one, Mobile and Bank beside each other with Same, then the three tiles; how the cash came to the book shows only when it is apart. A day left open is the same sheet. Taps as before |

## Waiting on Kevin

- Nothing on the design: the canvas and Q1–Q9 are approved (28 Dec 2026).
- One real look: sign in as Accounts, take one payment with a photo, and see the push arrive.
- To know: once the day is closed, Sales takes no payment until Accounts opens it again (D19).
