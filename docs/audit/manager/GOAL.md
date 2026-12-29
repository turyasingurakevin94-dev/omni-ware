# Manager app goal — redesign in the Agent app's language, in step with the apps it decides for

> **Goal met.** The new app replaced the old one on 28 Dec 2026 (`docs/rebuild.md`, Retire list). This file is now its history. What is still open for Kevin is in one list: `docs/review-2026-12-29.md`, Appendix H.

Set by Kevin on 12 Nov 2026. Every session that works on the Manager app (manager.html) reads this first and works toward it.

## Goal

Redesign the Manager app (manager.html) in the Agent app's design language (agent.html), rethink the Manager's decisions from first principles, and keep it in step with the apps that send it work: Sales, the Buyer, the Store and Accounts.

## Why

Someone who already knows the Agent app should be able to pick up the Manager app with no training. The Agent app shows rather than tells, gets each job done in the fewest steps, and looks polished and premium. The Manager app should feel like the same product. The Manager is where the other apps' questions land (a price under the shop's, credit, a void, a return, a short pick, a write-off). Every one of those is someone waiting, so each decision must be quick to make, and its answer must reach the person who asked, in the same words they used.

## How

1. **Start from the Agent app's design language.** It is already written down in `docs/audit/buyer/agent-design-language.md`. Use that one reference and don't write a second copy. If the Manager app needs something it doesn't cover, add it to that file.
2. **Map every hand-off into and out of the Manager.** Read docs/decision-rights.md and the apps on the other side of each decision (sales.html, buyer.html, store.html, accounts.html). For each decision, write down:
   - who asks, and what they send;
   - what the Manager decides, and the choices they have;
   - who is told, by which push, in which words.

   Then list every place the apps disagree: a different word for the same thing, a state one app shows and the other doesn't, a hand-off with no push, a decision asked twice. The redesign must close those gaps. Every app uses the same words (docs/audit/GLOSSARY.md), and every hand-off that waits on someone sends that person a push. Build on `docs/audit/cross-app/ROUND-1.md` (Sales → Manager → Buyer) rather than redoing it.
3. **Rethink the Manager's day before the screens.** The Manager's day is a queue of decisions plus watching the shop: debtors, goals, stuck orders, the team. For every step, ask whether it needs to exist, whether it can merge with another, and whether the app can do it for the Manager (for example, the automatic invoice 24 hours after delivery). Aim for the fewest taps per decision: see what is asked, see the evidence, then answer. Keep docs/decision-rights.md as it is: nothing waits on the owner.
4. **One design agent per Manager tab: Today, Orders, Money and Team.** Each agent:
   - redesigns every element that has an Agent app equivalent the way the Agent app would build it;
   - designs anything only the Manager app has with /design, in the same language;
   - shows on each decision who asked and what they get back;
   - draws every screen at 360px with all its states (default, pressed, disabled, sending, success, error, offline, empty).
5. **Work page by page and put the designs on ONE new canvas.** Add a board that maps every decision as one flow: who asks, the push, the Manager's choices, and the answer's push and words.
6. **Score every page** against the matching Agent app screen on five measures: visual consistency, taps per decision, glanceability, polish, and how well it stays in step with the asking app. Keep revising until each page scores as good as the Agent app or better, and show the scores beside each page.

## Focus

Decisions, from the ask arriving to the answer reaching the person who asked: the fewest taps, and nothing lost or said differently between the apps.

## Done when

- [x] every Manager page is on the canvas, and an independent reviewer scores it at or above the Agent app, from the rendered screens (round 4: 36 pages, 8.66 vs 8.37, 0 below on average or on any measure);
- [x] the decisions board names a push and one agreed word for every hand-off (33 of 33, `Main`), and the Manager pages use only those words (handover.md §3, checked by the reviewer and by script: `docs/canvas/manager/review/words-check.md`);
- [x] every push that doesn't exist yet is listed, ready for one migration after approval (handover.md §4: 14 kinds + push actions; **0184**, reserved);
- [x] every change the other apps need to reach the same words is listed for their sessions (handover.md §5: Sales 10 · Buyer 5 · Store 3 · Accounts 3; §6 the Android shell);
- [x] each decision takes fewer taps than it does today (counted before and after, day.md): from the app all 30 drop, 145 → 68; from the push 59 → 24 (write-off, credit note and void stay a 2-tap slide from the push, as money moves that can't be undone; they drop from the app); the next decision 2 → 1; the 3 not possible today become possible;
- [x] this progress table is up to date.

Then stop and ask Kevin to approve the canvas. No code, migrations or changes to the other apps until then. The build then follows docs/rebuild.md (spec first, `next/manager.html`, small files).

## Progress

| Step | State |
| --- | --- |
| 1. Agent app design language | reuse `docs/audit/buyer/agent-design-language.md` |
| 2. Decision hand-off map | done · `handover.md`: 33 decisions, 38 mismatches, 14 new push kinds + push actions (migration 0184, reserved), other apps: Sales 10 · Buyer 5 · Store 3 · Accounts 3, native shell §6 |
| 3. The Manager's day from first principles | done · `day.md`: from the app 145 → 68 taps (all 30 drop), from the push 59 → 24 (17 of 20 drop; write-off, credit note, void stay a slide at 2), next decision 2 → 1 |
| 4–5. Pages on the new canvas | done · [canvas "Manager — Agent language"](https://claude.ai/artifact/TgJSJfvHJskZw293Vzd2qW): 11 boards — decisions board (Main), the day (Flow), Scores, the tabs Today · Orders · Money · Team, the Decide sheets (prices, after the order, stock, credit); every screen at 360 px with all 8 states; sources `docs/canvas/manager/` (generators in `tools/`) |
| 6. Scores | done · independent review, 4 rounds from the rendered screens (`docs/canvas/manager/review/`): 7.94 → 8.44 → 8.62 → **8.66** vs the Agent app's 8.37; 28 → 8 → 0 → 0 pages below; Scores board |

## Build (Kevin's build goal, 12 Nov 2026)

| Step | State |
| --- | --- |
| B1. Spec | written · `docs/spec/04-screens-manager.md` (routes, the queue, the one Decide sheet, D-1…D-33, rules, Q1–Q7 for Kevin) and `04-screens-manager-data.md` (30 reads, 45 writes, §5 Q1–Q16) |
| B2. Core | `src/core/manager/`: types, words, queue, price, credit, watch, errors, source; the demo of BRIEF.md (09:40 and the later cards by moment) |
| B3. Pages not drawn | AD01–AD05 drawn (`Added`, `Added2`), reviewed at or above the Agent app (`review/added-1.md`, round 2); the five kept old-app jobs drawn (`Added3`: Details, Markups, Move it on, Give a trip, Opening balance) and reviewed at or above (`review/added-3.md`, round 2); built (B5b) |
| B4. Shell | `src/apps/manager/shell/` on the shared stack (`src/ui/stack.ts`), Undo (`src/core/held.ts`), error words (`src/core/notdone.ts`), sign-in (`src/ui/Gate.tsx`); `next/manager.html` builds |
| B5. Tabs and Decide kinds | built: Today · Orders (+ Denis's restock list) · Money (+ limit, look alike, old books) · Team · the Decide sheet with all 19 kinds · All decided · sign in, could not reach, You; e2e 15 of 15 flows (`test/manager-e2e.test.js`, 24 Dec) |
| B6. Real books | built: `src/core/manager/supabase/` (every read, R30 store_asks included; every write as data §2's new-app column); `test/manager-supabase.test.js` on a fake client; driven on a **test shop** (`tools/test-shop/`: every migration on a local Postgres, PostgREST, a sign-in stand-in; Supabase branching needs the Pro plan): 20 decisions on Today as Ruth, a write went through; it found 3 bugs the demo hid (decision_log's `at`, the bill's dates, a loss of two items), fixed 24 Dec. Then an independent tester answered all 20 decisions there and diffed every table (`review/test-shop-1.md`): every write right, nothing else moved, Undo, Someone else and no signal all work; its 4 findings (Bill what went without the charge, the carton's Lasts, a non-manager told "wrong password", two answers with no owner's line) fixed 24 Dec |
| B7. Migration 0184 | written and tested on Postgres (`test/manager-pushes-db.test.js` with OW_PG; `test/live-apply-0184.test.js`): §1–11 the agreed words on every push, the new pushes, push actions + `answer_from_push`; §12 the credit-limit ask (0184b, Kevin's yes 24 Dec); §13 Keep it puts the goods on the shelf; §14 the agreed words on the decided pushes; §15 a credit note gives back its share of the charge. Live script `docs/live/apply-0184.sql`. The other apps' lists sent to the Sales, Buyer, Store and Accounts sessions (12 Nov and 24 Dec) |
| B7b. 0184 on production | the earlier 0184 (pushes, push actions) was **applied to production on 24 Dec** (by the Buyer session; checked: `answer_from_push`, `nudge_person`, `push_outbox.actions` are there). Its later parts, §12 the credit-limit ask, §13 Keep it on the shelf and §14 the agreed words on the decided pushes (On credit, Count taken, Credit note raised, Written off, Return asked …) and §15 a credit note with its share of the charge, were **applied to production on 28 Dec** (`docs/live/apply-0184.sql`, Kevin's "you run it": one transaction, STEP 4 33 of 33 ok). The Sales (S-8, CL-S1…S5, net of credit notes) and Accounts (A-2, CL-A1…A4) changes sent to their sessions on 24 Dec |
| B7c. Android shell build | **built with Gradle** on 24 Dec (`./gradlew assembleDebug`, the CI's steps, Android SDK 36): no code changes needed; the merged manifest has DecideMessagingService (wins over Capacitor's), DecideActionReceiver and WorkManager; all seven classes in the dex. Not run on a phone (no emulator here). **Rebuilt on 28 Dec with the new app** (B9): `scripts/build-www.js` packages the built `manager.html` (refuses one not `GENERATED from src/`, with no `owManagerBuild` or no `data-ow-native`) and `manager-demo.js`; `src/transform.js` matched to its head; versionCode 3, "2.0"; the workflow builds on `src/**`; the APK's `assets/public/index.html` is the built page (build 82bc19e0e464) |
| B8. Proof | done. e2e on the demo: 15 of 15 flows (every decision, offline, double tap, refusal, Someone else, Undo, taps, the five kept jobs). On real books: `test/manager-testshop.test.js`, 143 checks, 0 failed, 0 known (24 Dec): all 21 decisions end to end (the row, the push to the asker in its words, the owner's log, nothing else moved), taps at or below day.md, Undo, two phones, no signal, non-manager logins, the five jobs, asker apps on screen. Independent review of the built app: Decide 22 of 22 and tabs 24 of 24 pages at or above their boards, every state set met (`review/build-1-decide.md` round 5, `build-1-tabs.md` round 7). file-size and decision-rights green |
| B5b. The kept jobs (Kevin, 24 Dec) | built to Added3 (reviewed round 2): Details · Markups · Move it on yourself · Give a trip · another amount or day (OLD-APP-COVERAGE L4, L5, L7, L8, L12); data §2i W46–W49, no migration; e2e `details markups move-on give-trip opening` |
| B9. Switch | **done, 28 Dec 2026** (Kevin: switch once 0184 is live; 0184 applied to production that day, 33 of 33 checks ok). `manager.html` at the root is the built new app (`npm run build:manager` writes `manager.html` and `manager-demo.js` there; `next/manager*` gone); the old page is `old/manager.html`, gone by 2027-01-27 (retire list). The old app's tests read `old/manager.html`; `manager-native-app` reads the built page; the e2e and the test-shop test open `manager.html`. `apps/manager` ships the new app (B7c); installed old Manager apps take it by their own live update |
| B10. After the switch | 28 Dec: the Manager's full-screen layers start below the phone's status bar like the other apps' (`sales-bars` green, commit 190247e); the APK needs one more build from the branch for it. **Waiting on Kevin: merge `claude/manager-round2` into main** (the live site deploys from main). Not this goal's, failing on the commit before too: old/buyer.html and old/store.html past their removal dates, next/sales* to rebuild, docs/live/which-migrations.sql to regenerate |

## Waiting on Kevin

- ~~The old app's lost jobs~~ **Answered 24 Dec 2026, Kevin: keep the Manager's own decisions** (edit a customer, markups, move an order on, give a trip, an opening balance with another amount), drop the rest (`OLD-APP-COVERAGE.md`).
- ~~Where the real books are tried~~ **Answered 24 Dec 2026, Kevin: a Supabase branch of production** (no real books touched; Supabase charges for branch hours). Branching was refused (it needs the Pro plan), so the test shop runs on this machine instead (`tools/test-shop/README.md`), with the same migrations.
- **Answered 24 Dec 2026, Kevin:** Give it to Sourcing on a Checking order **stays off**; **only the Manager** (and admin) opens the Manager app, the owner keeps the log; **0184b approved** (the credit-limit ask, folded into 0184); a kept extra (**Keep it**) **puts the goods on the shelf at the supplier's cost** (in 0184).
- **Answered 24 Dec 2026, Kevin (second set):** Statement **stays off** (Sales sends it from the chat); Old books for a customer who owes nothing opens **from its push only**; **Sales invoiced is net of credit notes** (built in the Manager; Sales' own goal figure to follow, sent to its session); the spec's other open questions (04-screens-manager §7 Q1–Q8, data §5 Q1–Q16) **keep their defaults**, and on Q-C and Q-D, asked after: **the limit chips cover the customer's other unbilled orders too**, and **a credit note gives back its share of the credit charge** (0184 §15).
- **Open, from building and the test shop (24 Dec 2026)** — none of these blocks the switch, but each is Kevin's to answer (`review/test-shop-1.md`, `review/added-3.md`):
  - **Give it to Moses on a stuck Checking order** (Orders → Stuck, drawn on the approved Orders board): the write has no step for an order in Checking, so it can only be refused, and Sourcing has no right to take an order. **Off since 24 Dec** (a button that can only fail is worse than none): Stuck in Checking or Buying offers Nudge only. Say if giving it to Sourcing should do something, and it comes back.
  - **Q-A: the owner opens the Manager app** and gets the whole queue with answers (`MANAGER_ROLES`); decision-rights says the owner gets a log, never a queue. Let in the Manager (and admin) only?
  - **Q-B: Sales invoiced counts credit notes?** Today it is gross (a 212,500 note still counts).
  - **Q-C: the limit chips** cover what the customer owes plus this order; a second order then lands straight in a new hold. Count their other open orders too?
  - **Q-D: a credit note on a bill with the 2% credit charge** takes back the goods and leaves the charge on them. Intended?
  - **Statement on the debtor's page** (drawn on the Money board next to Call): a statement goes into the customer's WhatsApp chat, which only Sales reads, so here it says "not in this app yet", a dead end. **Off since 24 Dec**: Call stays. Keep it off (Sales sends it from the chat), or have the Manager read chats to send it.
  - **Old books for a customer who owes nothing** (Nansana, Added3): no board draws a way to reach a customer who owes 0, since the Money list shows debtors and search was dropped. It opens only from its push. Draw a way in (a "No bill yet" row on Money?), or leave it to the push.

- ~~Approve the canvas before any code, migration or change to another app.~~ **Approved** by Kevin on 12 Nov 2026: "implement this design as it is" (he asked for the build goal; a page not drawn is drawn on the canvas first, in the Agent language, then built). Confirmed in plain words the same day: "Yes, I approve it".
- ~~P-12: a credit-limit ask needs a new `customer_asks` table (handover.md §4).~~ Approved 24 Dec 2026; in 0184 §12.
- Three decisions stay 2 taps from the push (write-off, credit note, void): a money move that can't be undone is always a slide, and a notification can't hold one. They drop from the app.
- Push answers from the notification need a new Android shell build (handover.md §6).
- After approval: migration 0184, then the build per docs/rebuild.md (spec first, `next/manager.html`, small files); the other apps' lists (handover.md §5) go to their sessions.
