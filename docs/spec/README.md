# Omni-ware — the spec

What the system does, pulled from the system itself (migrations, server
functions, app code, tests, audit logs, canvases), so the new front end
can be built cleanly without losing a rule the shop depends on.

**How to use it**
- Building anything new: read the chapter first; build to it, not to the old app.
- A chapter says what IS, with a source for every rule. Where the old apps
  disagree, the chapter lists it under *Open questions*; Kevin answers, and the
  answer replaces the question.
- Found a rule in old code that is not here? Add it, with its source. The spec
  grows; the old apps do not.

## Chapters

| # | Chapter | What it answers | Status |
|---|---|---|---|
| 01 | [The order's journey](01-order-journey.md) | The stages an order goes through, who moves it, what each step writes and who gets a push | decided 2026-10-28 |
| 02 | [Money](02-money.md) | Every money rule: totals, prices, cost, debt, payments, the treasurer's books | decided 2026-10-28 |
| 03 | Roles | Who does what. **[`docs/decision-rights.md`](../decision-rights.md) is that chapter** and stays binding; this one only adds each role's daily jobs | to do |
| 04 | Screens | Every screen per role, from the approved canvases. [Sales](04-screens-sales.md) · Buyer ([data](04-screens-buyer-data.md)) · Store ([screens](04-screens-store.md), [routes](04-screens-store-routes.md), [data](04-screens-store-data.md)) · Manager ([screens](04-screens-manager.md), [data](04-screens-manager-data.md)) · Sourcing ([data](04-screens-sourcing-data.md)) · Accounts ([data](04-screens-accounts-data.md)) · Supplier ([data](04-screens-supplier-data.md)) · Owner ([data](04-screens-owner-data.md)) | Sales: screens decided 2026-10-29, 19 questions open (counted 29 Dec 2026) · Store: screens decided 2026-11-11 (the approved canvas), 19 questions open · Sourcing: data read 2026-12-28 (canvas approved that day), 9 questions open · Accounts: data read 2026-12-28 (canvas approved that day), 7 questions open |
| 05 | [Data](05-data.md) | Tables, what is in an order's `payload`, who can read and write what | decided 2026-10-28 |
| 06 | [Offline, sync and pushes](06-offline-sync-push.md) | Bad signal, the queue, the phone's copy of the books, every push | decided 2026-10-28 |
| 07 | [The stack](07-stack.md) | Tools for the new front end — **Kevin approves** | decided 2026-10-28 |
| 08 | [What we leave behind](08-what-we-leave-behind.md) | What each old app did that its new app does not, and why. Kevin left the choices to the review (29 Dec 2026); one books job waits for him (K1) | written 29 Dec 2026 |

Words: [`docs/audit/GLOSSARY.md`](../audit/GLOSSARY.md) — one word per idea, shared by every app.

## Rules for the spec itself

- Plain short words. Tables and diagrams before paragraphs.
- Every rule names its source (`file:line` or a function / migration) and the test that proves it, or says *no test*.
- No chapter over ~500 lines. Split a chapter before it gets long.
- Describe the shop as it is (one business, two shops in the picker, a few dozen staff). Do not plan for scale nobody has.
