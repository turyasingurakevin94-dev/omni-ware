# Accounts app goal — redesign in the Agent app's language, in step with every app that moves money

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

- [ ] every Accounts page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens;
- [ ] the hand-off board names a push and one agreed word for every hand-off, and the Accounts pages use only those words;
- [ ] every money hand-off names the one write that books it, and none books money in two places;
- [ ] every push that doesn't exist yet is listed, ready for one migration after approval (Accounts' reserved number: **0196**, in `docs/decision-rights.md`);
- [ ] every change the other apps need to reach the same words and figures is listed for their sessions;
- [ ] each job takes fewer taps than it does today (counted before and after), and the daily close is counted too;
- [ ] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/accounts.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | reuse `docs/audit/buyer/agent-design-language.md` |
| 2. Hand-off map | not started · `handover.md` |
| 3. The treasurer's day from first principles | not started · `flow.md` |
| 4–5. Pages on the new canvas | not started |
| 6. Scores | not started |
| 7. Build (after approval) | not started |

## Waiting on Kevin

- Approve the canvas before any code.
