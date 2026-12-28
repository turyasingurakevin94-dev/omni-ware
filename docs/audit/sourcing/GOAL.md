# Sourcing app goal — redesign in the Agent app's language, in step with the apps around it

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

- [ ] every Sourcing page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens;
- [ ] the hand-off board names a push and one agreed word for every hand-off, and the Sourcing pages use only those words;
- [ ] every push that doesn't exist yet is listed, ready for one migration after approval (Sourcing's reserved number: **0194**, in `docs/decision-rights.md`);
- [ ] every change the other apps need to reach the same words is listed for their sessions;
- [ ] each job takes fewer taps than it does today (counted before and after);
- [ ] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/sourcing.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | reuse `docs/audit/buyer/agent-design-language.md` |
| 2. Hand-off map | not started · `handover.md` |
| 3. The Sourcing day from first principles | not started · `flow.md` |
| 4–5. Pages on the new canvas | not started |
| 6. Scores | not started |
| 7. Build (after approval) | not started |

## Waiting on Kevin

- Approve the canvas before any code.
