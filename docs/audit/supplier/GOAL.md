# Supplier app goal — redesign in the Agent app's language, in step with the shop apps on the other side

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

- [ ] every Supplier page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens;
- [ ] the hand-off board names a push or message and one agreed word for every hand-off, and the Supplier pages use only those words;
- [ ] no Supplier page shows a customer, a selling price or a margin;
- [ ] every push or server function that doesn't exist yet is listed, ready for one migration after approval;
- [ ] every change the shop apps need to reach the same words is listed for their sessions;
- [ ] each answer takes fewer taps than the phone call or WhatsApp it replaces (counted before and after);
- [ ] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/supplier.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | started |
| 2. Hand-off map | — |
| 3. The supplier's day from first principles | — |
| 4–5. Pages on the new canvas | — |
| 6. Scores | — |
| 7. Build (after approval) | — |
