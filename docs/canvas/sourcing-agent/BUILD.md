# Building the Sourcing app from this canvas — brief for every tab builder

Kevin approved the canvas "Sourcing — Agent language" on 28 Dec 2026 ("Approve the canvas"). It is built the
way the Buyer and the Manager were built (docs/rebuild.md, docs/spec/07-stack.md): Preact + signals,
TypeScript, on the shared parts in `src/ui/` and the Sourcing core in `src/core/sourcing/`. The old
`sourcing.html` at the root stays as it is (frozen); the new app is `next/sourcing.html`.

## Read first
1. This folder: your board(s) `<Board>.dc.html` (the design, as code) and `<Board>.png` (how it renders:
   row 1 = the phones, row 2 = the states). `BRIEF.md` = the shared day — **the sections from "Round 2" on win**
   over anything above them. `Main.dc.html` = the agreed words and every push (bell = a real push, eye = what
   another app only shows).
2. `docs/audit/sourcing/flow.md` (the taps each job must allow: the "Target" tables), `handover.md` (who is told,
   in which words), `GOAL.md` (the open questions, built with the answers in its last table),
   `docs/audit/buyer/agent-design-language.md` (§9 is Sourcing's own parts: Waiting on others, Clean-up, folded
   section, ask dock, end screen, eye vs bell line), `docs/decision-rights.md` (Sourcing never sets a markup or a
   selling price — "Ruth sets the markup"; nothing waits on the owner).
3. `src/ui/README.md` — the shared parts. **Compose screens from them; never hand-roll a variant.** The Buyer's
   tabs (`src/apps/buyer/today/`, `replies/`, `suppliers/`) are the nearest finished screens in this language.
4. `src/core/sourcing/` — `types.ts` (the shapes), `rules.ts` (the stage, the tiles, Needs you, Clean-up,
   Waiting on others, Listed this week, Done today, the From chip and the eye line, the words `WORD` and
   `STAGE_WORD`), `prices.ts` (today's share, the one WhatsApp message, Price up/down), `match.ts` (searches,
   twins, aisles, who sells like it), `source.ts` (every write). **Use the rules; never work one out again in a
   screen.** `src/core/sourcing/demo/` — the sample day (below).
5. `src/apps/sourcing/shell/` — `routes.ts` (every id, its area, kind and boards), `nav.ts` (`nav.push(id,
   params)`, `nav.back()`, `nav.replace()`, `nav.home()`, `nav.tab()`), `store.ts` (signals `books`, `now`,
   `online`, `kept`, `held`, `session`; writes below), `App.tsx` (the bar: Today · red + (opens `capture`) ·
   Suppliers; the amber band; the toast with Undo), `pushes.ts` (a push → a route).
6. `docs/spec/04-screens-sourcing-data.md` — what the real books do (for words and rules; the data layer is not yours).

## Your folder and screen ids
Only edit your own folder `src/apps/sourcing/<area>/` (its `index.tsx` exports `screens: Record<string, ScreenDef>`,
one per id below). Do not edit `src/core/sourcing/*`, `src/ui/*`, the shell or another area. If you need a new
pure rule, put it in your folder (`<area>/rules.ts`) and say so in your reply; if you need a write the source does
not have, say so — do not fake it. An id you have not built yet draws a placeholder by itself.

| Area | Ids (params) | Boards |
|---|---|---|
| **today** | `today` (`section?: 'clean'`) · `today/stage` (`stage`, `ask?`) · `today/prices` | Today p1, p3, p4 · Clean p1–p4 (Today scrolled to Clean-up; Merge opens `decide/merge`) · Pipeline p1 · Prices p1, p2 |
| **decide** (the sheets and the end screen) | `decide/ask` (`supplier`) · `decide/price` (`supplier`, `ask?`) · `decide/list` (`ask`, `hold`) · `decide/drop` (`ask`) · `decide/merge` (`keep`, `fold`) · `decide/end` (`kind`: listed · handed · prices · dropped, `id?`) | Today p2 (the ask sheet; Suppliers p2's dock is the same dock) · Pipeline p2, Prices p3 (price sheets) · Decide p2 = Pipeline p3 (the List sheet) · Decide p3 = Pipeline p4 (Listed) · Decide p4 (Found · handed to Denis) · Prices p4 (Done for today) · Clean p1 (Merge) |
| **capture** (the red +) | `capture` (`words?`) · `capture/miss` (`key`: a `MissGroup.key`) | Capture p1 (we sell it: Send to Sales), p2 (seen at a shop: Start the ask), p3 (Found nothing · rawl plug 6), p4 (pvc glue) |
| **suppliers** | `suppliers` (`filter?`) · `suppliers/one` (`id`) · `suppliers/new` (`words?`) · `suppliers/you` | Suppliers p1–p4 (p4 is You: Prices a day, sign out) |

Today opens the others by id: a tile → `nav.push('today/stage', { stage })`; Today's prices line →
`today/prices`; a supplier row's body → `decide/ask`; Price / Some changed → `decide/price`; Per client or Stock it
→ `decide/list` with `hold`; Drop → `decide/drop`; Merge → `decide/merge`; a search row's body → `capture/miss`;
the face on the hero → `suppliers/you`. A finished flow ends with `nav.replace('decide/end', { kind, id })`.

Kinds (routes.ts): `tab` and `pushed` pages are the navy hero (a pushed page has the back arrow); a `sheet` route
is drawn over the dimmed page under it — draw your own scrim and use `LightSheet` (src/ui/sheet.tsx) inside a
fixed container, as the Manager's `decide` does (`src/apps/manager/decide/Decide.tsx`), and give it
`tabBar: false`. `decide/end` is a page with `tabBar: false`.

## What the shell and the core give you
- **Reads**: `books.value` (`SourcingBooks`), `now.value`. Today's figures: `needsYou(b, now)`, `cleanUp(b)`,
  `waitingOn(b, now)`, `tiles(b, now)`, `listedThisWeek(b, now)`, `doneToday(b, now)`, `share(b, now)`; one ask's
  stage `stageOf(a)`, its prices `pricesIn(a)`, its clients `clients(a)`, its chip `fromWord(asker)`, its eye line
  `seesWord(asker, stage)`; a supplier's message `message(s, asks, prices, me.name, session.shopName)` and its due
  prices `dueFor(b, now, sid)`; the asks in a supplier's message `asksFor(b, now, sid)`.
- **Writes** (`store.ts`; the names are `source.ts WriteName`):
  - `await act(kind, …args)` — a Save or a button (Ask on WhatsApp, Save a price, Start the ask, Send to Sales,
    Save a supplier). With no signal it is kept on the phone and sent once (`{ kept: true }`); a refusal is said
    in a toast and rejects.
  - `tap(label, kind, args, undo?)` — the one-tap moves with a **10 s Undo** (All same, Same, Same item, Apply,
    Move to Fixings): the toast with Undo shows by itself; leaving the screen sends it at once.
  - `await slideNow(kind, …args)` — the slides (**List it**, **Merge**, **Drop**): sent now, never kept; with no
    signal it throws offline ("… needs signal") and the knob comes back.
  - WhatsApp: open it **inside the tap, before any await** (`window.open(waLink(phone, text))`; `waLink` is in
    `src/core/buyer/rules.ts` until it moves to `src/core/names.ts`), then `act('ask', sid, askIds)` books it.
  - `sendToSales` needs migration 0194 on the real books (refused "comes with the next update (0194)" until then);
    the demo does it.
- **The demo** (`?demo`): the shared day of BRIEF.md, Moses signed in. `&state=0930` (default) · `0940` ·
  `1005` · `1045` · `1049` · `1142` · `1310` · `1420` · `1730` · `1740` (any HHMM from 09:00: every event up to
  then) · `&state=empty` · `&offline=1` (writes are kept, the band shows) · `&push=prices.confirm`,
  `&push=sourcing.request&id=SRC-HINGE`. Checked figures: 09:30 = 2 listed · prices 2 of 6 · tiles 1·2·0·2,
  badges Asked 1, Priced 2 · Needs you 5 · Clean-up 4 · Waiting on others 3; 13:10 = 3 listed · 6 of 6 · tiles
  0·1·1·1 · Needs you 2; 17:30 = 4 listed · Nothing waits on you. The ask ids are `SRC-CRANE`, `SRC-HINGE`,
  `SRC-CLOSER`, `SRC-VALLEY`, `SRC-CUTTER`; suppliers `s-namanve`, `s-nakawa`, `s-kiseka`, `s-kiseka2`,
  `s-owino`, `s-katwe`, `s-ndeeba`.

## Rules
- At 360 px wide, every state on your board: default, pressed, disabled, sending (the write's promise), success
  (the toast with Undo, or the end screen with one **Back to Today**), error (the refused reason, Try again),
  offline (`online` false or `kept`: the shell's band), empty. One red thing per screen (the + and red badges
  only; errors are amber). One primary navy button per screen. Tap targets ≥ 44 px. No text under 11 px.
  Nothing under the tab bar (96 px below the last row). Money via `Money`/`fig` (IBM Plex Mono, "UGX" small).
- Words exactly the agreed ones (`WORD`, Main.dc.html): Ask · Asked · Looking · Found · Priced · Listed ·
  Not found · {reason} · Client waits · Removed at Checking · All same · Some changed · New price · Price up ·
  Same item · Different · Merge · Apply · Send to Sales · Waiting on others · No reply · Back to Today ·
  Ruth sets the markup. Never: hunt, request, chance, Requested, On the shelf (for an ask), We sell it now,
  Q-0550, Ruth prices it, a margin. People by display name (`books.team`, `books.agents`); order numbers
  `orderNo(id)` → #0550; times as "Asked · 09:12".
- Every ask shows who asked (`fromWord`, the chip with its avatar) and what they get back (a bell line only where
  Main has that push; else an eye line, `seesWord`). The app cannot see WhatsApp: nothing is answered until
  Moses enters it.
- Files 200–500 lines, never over 1,000. CSS beside the file, classes `ow-s-<area>-…` (no clash with other apps).
- No `any`. Plain annotations only (no `enum`, no `namespace`).

## Check your work (you may render; do not publish anything, do not commit)
```
npm run build:sourcing                       # writes next/sourcing.html and next/sourcing-demo.js
npx tsc -p tsconfig.json --noEmit
node test/file-size.test.js
```
To see a screen at 360 × 780 and catch page errors (add `page.click(…)` lines to reach deeper screens):
```
NODE_PATH=$(npm root -g) node -e "
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 780 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('file://' + process.cwd() + '/next/sourcing.html?demo&state=0930'); await p.waitForTimeout(1200);
  await p.screenshot({ path: '/tmp/out.png' }); await b.close(); })();"
```
Compare with your board's PNG; fix until it matches. Then drive each action on the demo and see the books
change. Reply (under 200 words) with the files you wrote, what works, any rule or write you needed, and anything
you could not match.

## Only what is drawn
No page, sheet or state of the old sourcing.html comes back unless it is drawn on this canvas (the Pipeline and
Prices tabs, the hunt's seven steps, Compare, the verdict score, the market run, Tell the clients and Announce
are gone by design: flow.md "What is removed or merged"). A page the new app needs that was never drawn is drawn
here first, in the same language, then built.
