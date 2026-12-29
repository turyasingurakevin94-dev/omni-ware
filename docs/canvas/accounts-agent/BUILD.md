# Building the Accounts app from this canvas — brief for every tab builder

Kevin approved the canvas "Accounts — Agent language" on 28 Dec 2026, with the suggested answers Q1–Q9
(`docs/audit/accounts/handover.md` §6). It is built the way Sourcing was (docs/rebuild.md, docs/spec/07-stack.md):
Preact + signals, TypeScript, on the shared parts in `src/ui/`, the Accounts parts in `src/apps/accounts/parts/`
and the core in `src/core/accounts/`. The old `accounts.html` stays as it is (frozen); the new app is
`accounts.html`.

## Read first
1. This folder: your board(s) `<Board>.dc.html` (the design, as code) and `<Board>.png` (row 1 the phones, row 2 the
   states, then the small ones: an opened row, a sheet's other face). `BRIEF.md` = the shared day.
   `Main.dc.html` = the agreed words and every push. `tools/<board>.py` = every size and colour, by value.
2. `docs/audit/accounts/flow.md` (the taps each job may take), `handover.md` (who is told, in which words),
   `docs/audit/buyer/agent-design-language.md`, `docs/decision-rights.md` (Accounts is the treasurer; Ruth decides
   limits, voids and returns; nothing waits on the owner).
3. `src/ui/README.md` — the shared parts. **Compose screens from them; never hand-roll a variant.** The nearest
   finished screens: `src/apps/sourcing/today/`, `src/apps/manager/decide/`.
4. `src/core/accounts/` — the rules (below). **Never work a figure out again in a screen.**
5. `src/apps/accounts/shell/` — `routes.ts` (every id, its kind, params, boards), `nav.ts`, `store.ts`, `App.tsx`,
   `pushes.ts`.
6. `docs/spec/04-screens-accounts-data.md` — §5 the rules, §6 where the sources disagree and what was built.

## Your folder and screen ids
Only edit your own folder `src/apps/accounts/<area>/` (its `index.tsx` exports `screens: Record<string, ScreenDef>`,
one per id). Do not edit `src/core/*`, `src/ui/*`, the shell, `parts/` or another area. A new pure rule goes in
`<area>/rules.ts`; say so in your reply. A write the source does not have: say so, do not fake it. An id not built
yet draws a placeholder by itself.

| Area | Ids (params) | Boards |
|---|---|---|
| **today** | `today` · `today/trip` (`trip`) · `today/give` (`trip`) · `today/refund` (`id`) · `today/done` · `today/you` | Today p1 (09:40), p2 (14:42), p4 (16:45) · p3 (Count, 14:45), Differs, paid over · Denis asks for cash (11:30) · Give refund (15:05) · Done today, all of it · the board You |
| **owed** | `owed` (`filter?`: all·late·promised) · `owed/one` (`customer`, `bill?`) · `owed/take` (`customer`, `bill?`) · `owed/limit` (`customer`) | Owed p1 · p2, and a bill opened (void, return) · p3 · p4 |
| **plus** (the red +) | `plus` (`kind?`, `more?`) · `plus/customer` (`customer?`, `bill?`) · `plus/move` (`from`, `to`) · `plus/asset` · `plus/sold` · `plus/loan` | Plus p1, More, Other in · p2 · p3 and the two other moves · p4 · Asset sold · Loan |
| **bills** | `bills` · `bills/supplier` (`id`, `delivery?`) · `bills/new` (`supplier?`, `owesUs?`) · `bills/wages` (`month?`, `person?`) · `bills/later` | Bills p1 (09:40), p4 (10:20) · p2 (12:10) · New bill, They owe us · p3 (12:20) · Later opened |
| **cash** | `cash` (`day?`, `account?`, `line?`) · `cash/close` (`day?`) · `cash/closed` (`day?`, `just?`, `again?`) · `cash/opening` | Cash p1 (16:45), a line put right · p2 (18:05), p4 (08:02) · p3 (18:12), open again · the first day |

Between areas: a bill's Take, and `owed/one`'s button → `owed/take`; Today's cash asked → `today/give`, cash back →
`today/trip`, bill to record → `bills/supplier` with `delivery`; a day not closed → `cash/close` with `day`; the
close done → `nav.replace('cash/closed', { day, just: true })`. `nav.tab(id)` takes no params; to land on a tab with some, use
`nav.replace('cash', { day })`. From 18:00 the Cash book tab opens on the count by itself (the shell).

Kinds: `tab` and `pushed` pages are the navy hero (a pushed one has the back arrow). A `sheet` rises over the dimmed
page: draw your own scrim, use `LightSheet` in a fixed container, `tabBar: false`. Bills sets `quietPlus.value`
(App.tsx) while its own slide shows, so the + turns navy and the knob is the one red thing; set it back on leaving.

## The rules, by area
| Area | Use |
|---|---|
| all | `handOn(b, day)` → `split`, `out`, `trips`, `total` · `KINDS`, `kindOf` · `refUsed(b, account, ref)` + `alreadyIn(line)` · `gapWord` · `billName` |
| today | `needsYou(b, now)` (the count and the order) · `checking(b, id, now)` (the ask, the receipt, `fix`, `match`) · `matchFor`, `fixOf` · `tripBack(trip)` · `agentCash(b)` · `toSend(b, now)` · `doneToday(b, now)` · `dayMoney(b, day)` · `lastClosed(b)` |
| owed | `owers`, `owedTotal`, `filterOwers`, `bands`, `owerOf` · `ageTone`, `ageWord`, `daysLate`, `lastPaid`, `promisesOf` · `takePlan(w, amount, picks)` · `limitPlan`, `LIMIT_DAYS` · `lastWay(b, customerId)` |
| plus | `lastCost(b)` (what it opens on) · `toBank(drawer)` · `yearly(cost, years)` · the owed ones for a customer |
| bills | `toPay`, `dueStrip`, `payPlan(items, accounts)`, `payAll`, `payee` · `supplierView`, `billFrom(b, deliveryId, today)` · `wageMonth(b, month, bank)`, `dayPays`, `wageMonths`, `thisMonth` · `loanNext` |
| cash | `bookRows(b, day, account)`, `rowsSum` · `dayPage`, `pageOf` (the strip), `hours`, `dayMoney`, `openingOf`, `isClosed`, `notClosed` · `countOf(b, day, typed)`, `behind`, `sumsOf`, `toBank` · `kindOfCategory` |

`now` is `now.value`; `day`/`today` is `dayOf(now.value)`. `b` is `books.value`.

## The writes
Names and arguments: `src/core/accounts/source.ts`. The shell adds the key; never make one.

- `tap(label, kind, args, undo?)` — a button that keeps **Undo for 10 s**; the toast shows by itself. Matches and
  Correct (`correct`), Leave it (`keepAsk`), Change given or Deposit on an ask (`settleOver`), Send (`billSent`),
  Give cash (`giveCash`), Record (`recordBill`), a day off (`dayOff`), a promise (`promise`), the asks to Ruth
  (`askLimit`, `askBill`).
- `await slideNow(slot, kind, ...args)` — a slide. Take (`takePayment`), Give refund (`giveRefund`), Count
  (`countTrip`), an agent's cash (`settleAgent`), Pay (`payBills`), everything on the + (`book`), Close (`closeDay`),
  Open again (`openDay`), the opening balance (`openingBalance`). `slot` names the slide (`'pay'`, `'take:c-kato'`):
  its key is kept, so **Try again** never books twice. `{ kept: true }`: no signal, on this phone, sent once later.
  A refusal rejects with a sentence to show; keep everything typed.
- `await act(kind, ...args)` — a write with neither.
- `waitingFor(kind, is)` — the write still on this phone for a row: draw "Not sent yet". `retry(id)`, `discard(id)`.
- WhatsApp opens **inside the tap, before any await** (`waLink`, `src/core/buyer/rules.ts`); then `billSent`.
- Before 0197 is live the real books refuse what needs it, in a plain sentence. The demo does everything.

## Shared parts that exist
**`src/ui/`**: `Dock`, `Slide`, `Keypad` (light, 56 px), `LightSheet`, `Notice`, `toast`, `Button`, `Pill`, `Avatar`,
`Money`/`fig`, `SectionHead`, `Empty`, `Tap`, `Icon`.

**`src/apps/accounts/parts/`** (matched to the boards; import, do not copy; styles in `accounts.css`, `ax-`):

| File | Parts |
|---|---|
| `hand.tsx` | `InHand` (the bar, three tiles, With Denis) · `WithBuyer` · `HandBar` · `AccountTiles` (Cash p1) · `ThenNow` (before, struck → after) · `AccountLine` (the same on one line, in the Pay dock) |
| `count.tsx` | `CountCard` (counted, typing, with cash out) · `SameRow` · `CountField` (in a dock; `hot`, `square`) · `GapChip` · `GapBar` |
| `book.tsx` | `BookRow` · `Days` · `HourBars` (already the shorter chart) |
| `owe.tsx` | `AgeRing`, `AgeWord` (give `hold={b.settings.holdDays}`) · `DueStrip` · `BillRow` |
| `plus.tsx` | `KindTile` (4 across; Move and More 3 across, `tall`) · `AccountPicker` · `DockTotal` · `Keys` (44 px, on navy; `paper` on the page) |
| `glyph.tsx` | `Mark` (a shared icon, or fuel, bolt, coins, book, scale, wallet, move, home, chart) · `Tile` · `Told` (bell = a push, eye = only shown) · `ACCOUNT_ICON`, `LINE_ICON`, `KIND_ICON` |

Not shared, so yours to build: Today's checking card, the bands and the promise days (Owed), the wage rows (Bills),
the fall chart and The sums (Cash).

## The sample day
`?demo&state=HHMM`: every event up to then has happened. Also `&state=empty`, `&offline=1`, `&push=trip.cash&id=trip-denis`.

| State | In hand | Cash / Mobile / Bank | With Denis | In | Owed | To pay | Needs · Done |
|---|---|---|---|---|---|---|---|
| **0940** (default) | 16,086,000 | 4,110,000 / 2,716,000 / 9,260,000 | – | 2,836,000 | 6,679,000 | 16,819,500 (due 2,344,000, late 1,240,000, short 733,500) | 5 · 0 |
| 1020 | 13,702,000 | 3,986,000 / 2,716,000 / 7,000,000 | – | 2,836,000 | 6,346,750 | 14,475,500 (short 773,500) | 0 · 7 |
| 1146 | 14,102,000 | 886,000 / 2,716,000 / 7,000,000 | 3,500,000 | 3,236,000 | 6,346,750 | 14,475,500 (short 373,500) | 0 · 8 |
| 1442 | 14,102,000 | 886,000 / 2,716,000 / 7,000,000 | 3,500,000 | 3,236,000 | 6,226,750 | 15,155,500 | 2 · 9 |
| 1446 | 10,784,000 | 1,068,000 / 2,716,000 / 7,000,000 | – | 3,236,000 | 6,226,750 | 15,155,500 | 1 · 10 |
| 1505 | 10,584,000 | 868,000 / 2,716,000 / 7,000,000 | – | 3,236,000 | 6,226,750 | 15,155,500 | 0 · 11 |
| 1540 | 12,044,000 | 868,000 / 3,576,000 / 7,600,000 | – | 4,696,000 | 4,766,750 | 15,155,500 | 0 · 13 |
| 1645 | 12,254,000 | 278,000 / 3,576,000 / 8,400,000 | – | 4,906,000 | 4,766,750 | 15,155,500 | 0 · 15 |
| 1812 | 12,249,000 | 273,000 / 3,576,000 / 8,400,000 | – | 4,906,000 | 5,196,750 | 15,155,500 | 1 · 15, closed 5,000 short |

Also: 0802 (Fri 16 Oct not closed: book 2,147,000, count 2,150,000) · 1130 (Denis asks for 3,500,000) · 1207
(Nakawa's delivery to record; recorded at 1210) · 1430 (cash out, not handed in) · 1805 (the count). Owed at 0940 by band:
878,000 · 2,829,000 · 662,000 · 2,310,000.

Ids: customers `c-kyaligonza` `c-ggaba` `c-mukono` `c-kato` `c-lubowa` · `trip-denis` · `refund-545` · `del-nakawa` ·
asks `ask-ggaba` `ask-lubowa` · agent `ag-peter`, `bonus-peter-09` · bills `b-4471` `b-0932` `b-118` `b-2207` ·
suppliers `s-kiseka` `s-nakawa` `s-katwe` `s-owino` `s-namanve` · `rent-shop` · `loan-centenary` · `asset-truck`
`asset-barrow`.

## Rules
- At 360 px, every state on your board: default, pressed, disabled, sending, success, error, offline, empty.
- **Tap targets ≥ 44 px**, also where the drawing is smaller (a tick is 26 px inside 44). No text under 12 px. 96 px
  free below the last row: nothing under the bar or the +. One red thing per screen; one primary action.
- Figures through `fig`/`Money`, IBM Plex Mono. A figure never wraps and is never cut.
- Words (Main.dc.html): Take payment · Paid · Deposit · Change given · Paid over · Being checked · Matches · Correct →
  Corrected · Leave it → Kept as it was · Bill to send → Bill sent · Statement sent · Give cash → Gave · Cash back →
  Counted · With Denis · Agrees · Short · Over · Bill to record → Bill recorded · Goods left with us · Bonus asked →
  Bonus paid · Refund → Refund given · Void asked · Return asked · Credit asked · Promised · Promise recorded · To pay ·
  Late · Not closed · Closed · Opening balance · Needs you · Same · Undo · Try again · Not sent yet.
  Never: MoMo, round, invoice, ledger, consignor, variance, transfer, receipt, migration, task codes.
- People by display name, orders `#0550`, times 24-hour.
- Only the sample shop's names in code and tests. Client details are real.
- No file over 500 lines (aim 200–500). CSS beside the file, `ow-a-<area>-…`. No `any`, `enum` or `namespace`.

**Small things from the last review, to do as you build**
- Cash book: the chart short enough that three lines show (`HourBars` is; keep the head as tight).
- Owed: calm Lubowa's row, which holds an amount, days, a promise and "being checked".
- Every slide says **Try again** after an error, and nothing else.
- The + sheet: more air under the X.
- Closed: "Who owes" once.

## Check your work (you may render; do not publish or commit)
```
npm run build:accounts                       # accounts.html and accounts-demo.js
npx tsc -p tsconfig.json --noEmit
node test/file-size.test.js
node test/accounts-core.test.js && node test/accounts-books.test.js
```
```
NODE_PATH=$(npm root -g) node -e "
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 780 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto('file://' + process.cwd() + '/accounts.html?demo&state=0940'); await p.waitForTimeout(1200);
  await p.screenshot({ path: '/tmp/out.png' }); await b.close(); })();"
```
Compare with your board's PNG and fix until it matches. Then do each action on the demo and see the figures of the
next state come out. Reply in under 200 words: the files, what works, any rule or write you needed, what you could
not match.

## Only what is drawn
No page, sheet or state of the old accounts.html comes back unless it is on this canvas. A page the new app needs
that was never drawn is drawn here first, then built.
