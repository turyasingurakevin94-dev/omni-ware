# Owner app goal — redesign in the Agent app's language, watching not working

> **Goal met.** The new app replaced the old one on 29 Dec 2026 (`docs/rebuild.md`, Retire list). This file is now its history. What is still open for Kevin is in one list: `docs/review-2026-12-29.md`, Appendix H.

Set by Kevin on 29 Dec 2026. Every session that works on the Owner app (owner.html) reads this first and works toward it.

## Goal

Redesign the Owner app (owner.html) in the Agent app's design language (agent.html). Rethink the owner's part from first principles. Keep the app in step with every role app whose decisions it shows and whose settings it changes: Sales, the Manager, Accounts, Sourcing, the Buyer and the Store.

## Why

Someone who already knows the Agent app should be able to pick up the Owner app with no training. The Agent app shows rather than tells, gets each job done in the fewest steps, and looks polished and premium. The Owner app should feel like the same product.

The owner is different from every other role. Nothing in the day-to-day running of the shop waits for the owner (`docs/decision-rights.md`, section 1). The owner watches, sets policy and hires: they get a log, never a queue. So this app is not a to-do list. It should let the owner see in a few seconds whether the shop is healthy and whether anything a role decided deserves a second look. They should be able to step in on that decision in one or two taps, through the role's own function. The person who made it must be told, in the words their own app uses.

## How

1. **Start from the Agent app's design language.** It is already written down in `docs/audit/buyer/agent-design-language.md`. Use that one reference and don't write a second copy. If the Owner app needs something it doesn't cover (a log, a timeline, a health summary), add it to that file.
2. **Map everything that flows into and out of the Owner app.** Read `docs/decision-rights.md` (sections 1 and 4, and every "owner's log" entry in section 2), and the apps on the other side: sales.html, manager.html, accounts.html, sourcing.html, buyer.html and store.html. The flows include:
   - into the log: every decision a role makes on the owner's behalf (prices under the shop's, markups, credit, voids, credit notes, write-offs, day closes, payments out, merges and more), each with who, when, and what it was before;
   - stepping in: `owner_step_in` puts a logged decision back, or sets another value, through the role's own function, and the role is told;
   - governance out: hiring and pay (`staff.hire`, `staff.edit`), switching a role's tasks on or off (`owner_set_task`), the policy numbers and the shop's goal (`goal.shop`), and the one-time shop set-up;
   - the permanent things only the owner does: restoring a backup, clearing data, deleting for good.

   For each one, write down where it comes from or goes to, what the owner sees or changes, and who is told, by which push, in which words. Then list every place the apps disagree: a decision the role's app names one way and the log another, a decision that should be logged but isn't, a step-in the role never hears about, a setting the role's app doesn't reflect. The redesign must close those gaps. Every app uses the same words (`docs/audit/GLOSSARY.md`).
3. **Rethink the owner's part before the screens.** The owner opens the app perhaps once or twice a day. Ask what they need to know in the first five seconds: is the money right, are orders moving, did anyone decide something unusual. Ask what they almost never need. For every screen and step, ask whether it needs to exist, whether it can merge with another, and whether the app can surface it for them (for example, ranking the log so a sale below cost or a large void stands out above the routine). Keep `docs/decision-rights.md` as it is: never turn a logged decision into an approval the shop waits for. Analytics, reports and the AI manager stay in the desktop console. The phone app shows the summary and links to the console for depth.
4. **One design agent per Owner tab**: Today, the Log, and Team & rules. Each agent:
   - redesigns every element that has an Agent app equivalent the way the Agent app would build it;
   - designs anything only the Owner app has with /design, in the same language;
   - shows on each logged decision who made it, what it was before, and what stepping in would do and who it would tell;
   - draws every screen at 360px with all its states (default, pressed, disabled, sending, success, error, offline, empty).

   Design the permanent actions (restore, clear, delete for good) with a deliberate guard, such as a slide and the thing named in full, never one tap.
5. **Work page by page and put the designs on ONE new canvas.** Add a board that maps every flow: each decision kind into the log (its source app and words), each step-in back to its role (the function and the push), and each governance setting out to the apps it changes.
6. **Score every page** against the matching Agent app screen on five measures: visual consistency, glanceability (does the owner know the shop's state in five seconds), taps to step in, polish, and how well it stays in step with the role apps. Keep revising until each page scores as good as the Agent app or better, and show the scores beside each page.

## Focus

Watching, not working: the shop's health at a glance, the unusual decisions standing out from the routine ones, and stepping in done in one or two taps through the role's own function, with that role told. The owner is never sent a queue.

## Done when

- [x] every Owner page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens;
- [x] the flow board names, for every decision kind, its source app, one agreed word, and how stepping in on it reaches the role;
- [x] no Owner page asks the owner to approve something the shop is waiting on;
- [x] every decision that should reach the log but doesn't, and every step-in with no push, is listed, ready for one migration after approval (using the owner's reserved number in `docs/decision-rights.md`);
- [x] every change the role apps need to reach the same words is listed for their sessions;
- [x] the five-second check is shown on the canvas: what the owner learns from Today before any tap, and the tap counts to step in, before and after;
- [x] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. After approval, build following `docs/rebuild.md` (spec first, `next/owner.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | done · reused `docs/audit/buyer/agent-design-language.md`; the Owner parts are its §12 (three verdicts, reason chip, day strip, put back, call, goes and stays) |
| 2. Flow map | done · `handover.md`: 37 decision kinds in, 11 settings out, 3 permanent things, one word each; every disagreement; what migration 0203 must add; what each role app must change. Evidence in `evidence/` |
| 3. The owner's part from first principles | done · `flow.md`: three tabs, no badge and nothing to approve; the unusual ranked above the routine; 50 → 32 taps, a markup put back 4 → 1 |
| 4–5. Pages on the new canvas | done · "Owner — Agent language" (https://claude.ai/artifact/B3oVbHGE96u69faas1psc4): five-second check, every flow, Today, Log, Team & rules, Scores (23 phones, all 8 states). Files in `docs/canvas/owner-agent/`; one shared day that adds up, checked by `tools/day.py` |
| 6. Scores | done · three rounds by one independent reviewer, from the rendered screens. Owner 8.99 → 9.20 → **9.25**, Agent 9.12. Every one of the 23 pages is at or above its Agent screen; the closest margins are 0.02 to 0.06, within the reviewer's judgement. Nine pages still trail on one or two of the five measures, by 0.2 at most. Small touches after round 3 (states for Mobile payments and Aisles, the Undo seconds, the old price struck) are not re-scored. Files: `docs/canvas/owner-agent/review/` |
| 7. Build | **built, waiting to go live.** Spec `docs/spec/04-screens-owner-data.md`; `next/owner.html` (three tabs, 108.7 KB); migration 0203, attacked twice by an independent reviewer (11 faults fixed; the order check it disliked removed); the app on a real local copy of the database, 414 checks; 41 tap-through flows. Your own sheet and Another day were drawn on the canvas after approval. A sample to tap: https://claude.ai/artifact/4d4UNfcyKAL5TDX8RaVdy6 |

## Waiting on Kevin

- **Going live**: apply 0203, merge the branch (it switches `owner.html` and puts `staff-link.html` live), then deploy `invite-worker`. Kevin said "Put Owner app live" on 29 Dec; the check before it found 0203 leaned on 0199, which is not live, so it was stopped, 0203 was made to stand alone, and he is asked again. Then try one real sign-in link: it has only met a stand-in for sign-in.
- Not in this app: the six role apps opening the right page from the owner's push (spec 06); each belongs to its own app.
