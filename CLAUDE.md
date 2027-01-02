# Who decides what — read first

Before changing any role app (sales, buyer, store, manager, accounts, the console) or any migration that touches `role_tasks`, read **`docs/decision-rights.md`**. It is binding and it overrides older comments that say "stays the owner's". **Nothing day-to-day waits for the owner**: the owner watches and sets policy, gets a log and never a queue. In short:
- the **Manager** decides prices (anything at or above cost), markups, credit, invoicing (plus an automatic invoice 24 hours after delivery), returns, voids, credit notes, short picks and stock write-offs, edits customers, watches debtors and sets goals;
- **Accounts** is the treasurer and runs everything finance (expenses, income, transfers, payroll, loans, assets, supplier and agent payments, the daily close);
- **Sourcing** finds items and suppliers and keeps the price list right.

Actions live in the phone apps. The Owner app holds only the owner's governance and the decision log. The desktop console is the intelligence centre (analytics, the AI manager, reports). Every handoff that waits on someone sends that person a push. Each build has a reserved migration number in that file; use yours. Role canvases draw the sample shop in `docs/canvas-cast.md`.

If a day-to-day job has no role in that file, ask the owner which role takes it; never default it to the owner. `test/decision-rights.test.js` fails if the migrations and that file disagree.

# What we are building

One wholesale hardware shop in Uganda, run from phones. An order's journey is **receive → buy → yard → deliver → get paid**, and each role app is one view of that journey (Sales takes it, Sourcing and the Buyer find and buy it, the Store packs and sends it, Accounts books the money, the Manager decides, the Owner watches). The people are in a yard in daylight, often on bad signal, some read little; every figure is real money. Great means **correct books, fast, obvious, and calm** — not more features.

# The shop's data is test data — except client details

Kevin's rule, 28 Dec 2026. Until he says the shop has gone live:
- **Every record is test data**: orders, bills, payments, debts, stock, prices, cash, asks. Do not correct, repair or reconcile records in the live database, and do not ask Kevin which figure is right. A wrong figure matters only as a sign of a bug: fix the code, leave the record.
- **Client details are real** (names, phone numbers, places): never change or delete them, never message a client while testing, and never put them in code, tests, commits or docs.

# When Vercel is blocked: use the Cloudflare copy

Vercel stops publishing after 100 publishes in a day ("Deployment rate limited"). **Do not wait, and do not look for another host.** Cloudflare publishes its own copy of `main` after every merge, to the **same live database**:

`https://omni-ware-preview.turyasingurakevin94.workers.dev/<app>.html` (sales, buyer, store, manager, accounts, sourcing, owner, supplier, agent; the console is `index.html`)

1. **Merge as usual.** A failed Vercel status with "rate limited" is not a fault in the code.
2. **See that Cloudflare took it** (1 to 3 minutes): `gh api repos/turyasingurakevin94-dev/omni-ware/commits/<sha>/check-runs --jq '.check_runs[]|select(.name=="Workers Builds: omni-ware-preview")|[.status,.conclusion]|@tsv'` must say `completed success`.
3. **Check it in Kevin's Chrome**, not from the shell: the shell cannot reach that address. Fetch the page with `cache: 'no-store'` and look for a word only the new version has.
4. **Sign in again**: it is another address, so no login carries over. Kevin types his own PIN or password. For a test supplier with no PIN: Sourcing > Suppliers > the supplier > New link, then open `supplier.html#<code>` on the Cloudflare address. Each link opens once. Never send it on WhatsApp.
5. **Tell Kevin which address he is looking at.** The phone apps update from the Cloudflare address since 1 Jan 2027 (`src/native/update.ts` `LIVE`), so **never rename or delete that Cloudflare project**. A phone not opened since then still asks `omni-ware.vercel.app`, which catches up on the first publish after the limit lifts.

Not on the copy: the AI assistant and WhatsApp drafts (`api/` runs only on Vercel). It is the real shop's data, so every rule about real client details holds there too. Use less of the limit: put small fixes into one merge where you can.

# The rebuild (standing goal) — read `docs/rebuild.md`

A new front end is being built from a written spec (`docs/spec/`) on the **same database**, one role at a time; each new app replaces its old one only when it is clearly better. Before touching app code, read `docs/rebuild.md` and follow it:
- **Spec first.** Build to `docs/spec/`, not to the old app. A rule found in old code that is not in the spec goes into the spec first, with its source.
- **One database.** Never copy the backend. Database changes go through `supabase/migrations/` as now.
- **Small files.** No source file over 1,000 lines (aim 200–500). `test/file-size.test.js` guards this; its ceilings only go down.
- **One rule, one place.** Never copy a function between apps. If two copies disagree, list it as an open question for Kevin; never pick silently.
- **The old app is frozen while its new one is built**: urgent fixes only. Update the Log in `docs/rebuild.md` with each step.

# Keep it reasonable — coach Kevin

Kevin wants a great app, not a big one. Before building anything, and in plain words:
- **Say the smallest version** that solves the real problem, and build that unless Kevin picks bigger.
- **Name the cost**: how many screens, files, migrations and tests it adds, and what it makes harder later.
- **Push back, with one sentence of why**, when a request adds a second way to do something that already exists, a new screen where a state on an existing one would do, a setting nobody will change, or work for a role or case the shop does not have yet.
- **Prefer removing to adding.** When something can be deleted or merged, say so.
- **Finish before starting.** Point out open work (blocked sessions, red tests, unanswered decisions) before taking on new work.

# Permanent UI/UX Design Preference — Visual-First Communication

Remember and apply the following design preference across all my projects, interfaces, dashboards, pages, and future UI/UX work.

## Core Design Philosophy

I strongly prefer visual-first interfaces over text-heavy layouts.

I believe great interface design should communicate information visually rather than relying on paragraphs, excessive labels, explanations, or blocks of plain text.

Whenever you design, redesign, or improve an interface for me, prioritize communicating information through visual tools, thoughtful layouts, and intuitive interactions.

The goal is to make information immediately understandable at a glance.

## Design Principles to Always Follow

1. **Show, don't explain.** Whenever information can be communicated through a visual element instead of a paragraph, prefer the visual approach.
2. **Use visual communication tools.** Consider charts, graphs, progress indicators, timelines, status badges, relationship diagrams, icons, illustrations, interactive cards, visual comparisons, and other appropriate visual components.
3. **Design information, not just containers.** Don't simply place text inside cards and call it a dashboard. Think deeply about how the information itself can be represented visually.
4. **Prioritize glanceability.** A user should understand the state of a page, its important information, and available actions within seconds of opening it.
5. **Make layouts self-explanatory.** The interface should communicate its purpose through structure, hierarchy, visual relationships, and intuitive controls rather than instructional text.
6. **Use visual hierarchy intelligently.** Important information should naturally attract attention. Secondary information should remain accessible without competing with primary content.
7. **Make insights visible.** Whenever the system contains useful data, identify opportunities to transform that data into meaningful visual insights rather than simply displaying raw numbers or text.
8. **Keep designs professional and clean.** Visual-first does not mean adding unnecessary graphics, excessive colors, decorative icons, or clutter. Every visual element should serve a functional communication purpose.
9. **Reduce cognitive load.** Use visual grouping, spacing, alignment, progressive disclosure, and intuitive interactions to make complex information feel simple.
10. **Use text intentionally.** Text is still important for precision, accessibility, and clarity. However, avoid using lengthy explanations as a substitute for thoughtful interface design.

## Important Instruction

Whenever I ask you to improve a page, do not limit yourself to rearranging existing text or making cosmetic changes.

Think from first principles:

- What is the user trying to understand?
- What information matters most?
- What relationships exist between the information?
- What visual representation would communicate this information most effectively?
- How can the user understand and act on this information with the least possible effort?

Be creative in finding visual solutions, but always prioritize usability, functionality, simplicity, and professional execution.

My ideal interface is visually rich in meaningful information, yet visually simple in presentation.

Treat this as a persistent design requirement, not a one-time instruction. Apply it proactively to all future UI/UX decisions unless I explicitly request otherwise.

## Mockups

Always make mockups with **/design**. Do not hand-build design canvases.

## Buyer app goal

Before any work on the Buyer app (`buyer.html`), read **`docs/audit/buyer/GOAL.md`**: the standing goal is to redesign it in the Agent app's design language, with the fewest steps, in step with the Sales app. Update its Progress table as steps are done.

## Manager app goal

Before any work on the Manager app (`manager.html`), read **`docs/audit/manager/GOAL.md`**: the standing goal is to redesign it in the Agent app's design language, with the fewest taps per decision, in step with the apps that send it work (Sales, Buyer, Store, Accounts). Update its Progress table as steps are done.

## Sourcing app goal

Before any work on the Sourcing app (`sourcing.html`), read **`docs/audit/sourcing/GOAL.md`**: the standing goal is to redesign it in the Agent app's design language, rethought from first principles, in step with the apps that send it work or get its answers (Sales, the Buyer, the agents, the Manager and the website). Update its Progress table as steps are done.

## Accounts app goal

Before any work on the Accounts app (`accounts.html`), read **`docs/audit/accounts/GOAL.md`**: the standing goal is to redesign it in the Agent app's design language, the treasurer's work rethought from first principles, in step with every app that moves money or sends it work (Sales, the Manager, the Buyer, the Store and the agents). Update its Progress table as steps are done.

## Supplier app goal

Before any work on the Supplier app (`supplier.html`), read **`docs/audit/supplier/GOAL.md`**: the standing goal is to redesign it in the Agent app's design language, the supplier's side rethought from first principles so an answer is quicker than a phone call, in step with the shop apps on the other side (the Buyer, Sourcing, Accounts and the Store). Update its Progress table as steps are done.

## Owner app goal

Before any work on the Owner app (`owner.html`), read **`docs/audit/owner/GOAL.md`**: the standing goal is to redesign it in the Agent app's design language, the owner's part rethought from first principles (watching, not working: a log, never a queue), in step with every role app whose decisions it shows and whose settings it changes (Sales, the Manager, Accounts, Sourcing, the Buyer and the Store). Update its Progress table as steps are done.

## Console goal

Before any design work on the desktop console (`index.html`, `console.html`), read **`docs/audit/console/GOAL.md`**: the console is rebuilt page by page to the standard of the phone apps, never repainted in place. Update its Progress table as steps are done.

## Audit loop (Store app)

The Store app (`store.html`) is improved in rounds, one aspect per round:
1. Data integrity
2. Core workflows
3. Reliability
4. Search and navigation
5. Roles and privacy
6. Wording
7. Premium UI at 360px
8. Accessibility
9. Speed
10. Final regression

Cowork tests the live site and sends a "Round N fix brief". When one arrives, use the `omni-ware-round` skill:
- **Phase A**: design the changes on the canvas and write `docs/audit/<app>/ROUND-<N>.md`, then stop.
- **Phase B**: implement only after Kevin says "go ahead".

The Store history lives in `docs/audit/store/LOG.md`; each app gets its own folder. The words every app shares are in `docs/audit/GLOSSARY.md`.

## Design language (do not drift)

- **Canvas first.** The design canvas is the source of truth. Every UI change is drawn there before it is coded, at 360px, with all states (default, pressed, disabled, sending, success, error, offline, empty).
- **Reuse before inventing.** Use the existing tokens, components and icon set (24 box, round ends). A new component is added to the canvas first, with a reason.
- **Navy hero, warm light body.** One primary action per screen. A slide is used for irreversible yard actions. End-of-flow screens use one button with one label, the same on every screen.
- **Copy.** Short plain words for low-literacy users. One word per concept. The person's display name, never the email handle. Order numbers as #0550.
- **No quantity drawn as shapes** (Kevin, 31 Dec 2026). A count of goods is a number with its unit: "1 of 2 rolls". Never a horizontal bar sized by the quantity, and never one box, tile, square, bar piece or dot per unit, item, order or supplier: say it in words, "4 Found · 2 Not found" (2 Jan 2027). This narrows "show, don't explain" above; it does not undo it.
- **No on-screen number pads** (Kevin, 1 Jan 2027), in any app, whatever an older canvas draws. A figure is typed in its own field with the phone's keyboard: `src/ui/TypeOver.tsx`. Quick figures (+1,000) and − / + stay.
- **Layout.** Tap targets at least 44px. Nothing clipped at 360px. Nothing hidden under the floating play button. Consistent spacing between list rows.
