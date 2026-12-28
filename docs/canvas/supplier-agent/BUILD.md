# Building the Supplier app from this canvas — brief for the three tab builders

Kevin approved the canvas "Supplier — Agent language" on 28 Dec 2026, Q1–Q7 as suggested. The new app is built at
`next/supplier.html`; the root's `supplier.html` and `supplier-sw.js` are the old app's and are not touched. Preact +
signals, TypeScript. **Only what is drawn is built.**

## Read first
1. Your board: `<Board>.png` (row 1 the phones, then the states, then the small faces) and `tools/<board>.py`, which has
   every size and colour by value. `tools/day.py` has every figure.
2. `docs/spec/04-screens-supplier-data.md` (the contract), `docs/audit/supplier/flow.md` (the taps each job may take),
   `handover.md` §2 (the words), `docs/audit/buyer/agent-design-language.md` with section 11.
3. `src/core/supplier/rules.ts`. **Never work out a figure, a word or who hears in a screen.**
4. `src/apps/supplier/shell/store.ts` and `routes.ts`, then `src/apps/supplier/parts/`.

## Your folder, ids and phones
Edit only your own folder. Its `index.tsx` exports `screens: Record<string, ScreenDef>`, one per id. Do not edit
`src/core`, `src/ui`, `shell/`, `parts/` or another folder: say what you need in your reply. An id not built yet draws a
placeholder by itself.

| Builder | Folder | Ids (params) | Phones: `?demo&state=…` | Small faces |
|---|---|---|---|---|
| **A** | `signin/` | `signin/open` · `signin/pin` | Today 1 `open` · 2 `pin` | `old` · `nolink` |
| **A** | `today/` | `today` · `today/ask` (`item?`, `price?`, `have?`) · `today/pickup` (`ready?`, `typing?`) | 3 `ask` · 4 `differs` · 5 `coming` · 6 `where` · 7 `clear` | `again` · `notneeded` · `answered` · `nottoday` · `goesback` · `empty` |
| **B** | `prices/` | `prices` · `prices/ask` (`priceId?`, `price?`) · `prices/item` (`ref`, `price?`) · `prices/price` (`priceId`, `from?`) · `prices/offer` | Prices 1 `prices` · 2 `changed` · 3 `item` · 4 `list` | `empty` |
| **C** | `money/` | `money` · `money/bill` (`id`) · `money/paid` (`id`) | Money 1 `money` · 2 `bill` · 3 `paid` · 4 `left` | `corrected` · `keptasitwas` · `taken` · `commission` · `late` · `zero` · `empty` |

With any state: `&offline=1` (No signal, Not sent yet), `&refuse=1` (Not sent, Try again), `&refuse=gone|changed|moved|decided`
(refused with a reason), `&push=supplier.ask&answer=yes` (a notification's button). In the demo the PIN is 1234.
A param like `price` is what is already typed when the page opens, so the phone can be compared.

## Saying something
```ts
const d = draftsOf(ask);                            // what they have set; Today's card and the opened ask share it
const s = answerSay(ask, d), go = askGo(ask, d);    // the write, and the slide's words
<Foot go={go} who={hears(day, s)} total={answerTotal(ask, d)} said={saidOn('ask')} onSend={() => say(s, go.words)} />
```
- `say(s, words)` holds it 10 s with Undo, sends it, or keeps it with no signal. The frame draws the toast: during the hold
  the words, the bell and the name; "Denis has it" only once the server has it. (The picture shows "has it" beside Undo;
  `parts.py` says "after the server has it, never before", and that is what is built.) **Never call `toast` for an answer.**
- `day.value` already has it in, so the page changes at once. After a refusal it is out again and the draft stays.
- Your tab draws its own trouble, from `saidOn(scope)`: `refused` → `<NotSent>` above and `said` on the Foot (Try again);
  `kept` → `<NotSentYet>` in the card's place. Scopes: `ask` · `prices` · `price:<id>` · `item:<ref>` · `offer:<name>` ·
  `pickup:<id>` · `not:<about>:<id>`. When `said.code` is set, asking again cannot help: show its reason and `drop(key)`.
- After a slide on a sheet, `nav.back()`: the toast is on the tab. No "done" page is drawn, so none is built.
- Out on the price list is one tap: `say({ kind: 'stock', priceId, out: true }, 'Out · ' + name)`.
- Sign in: `invite.value`, `phone.value`, `openInvite()`, `signIn(pin)`, `askNewPin()`. A wrong PIN is a `PinError`
  (`src/core/supplier/source.ts`): `code` wrong, old, locked or many, and `left` tries.

## Parts that exist (`src/apps/supplier/parts/`, already matched to the boards; styles `su-`)

| File | Parts |
|---|---|
| `hero.tsx` | `Hero` (the greeting or tab name, day, Live) · `Owes` · `SheetTop` (a sheet with a navy top) |
| `ask.tsx` | `AskCard` · `AskHead` (with `onClose`, the opened ask) · `Waited` · `LineBones` · `askTitle`, `askSub` |
| `line.tsx` | `Line` · `Switch` (wide, compact, off, busy, failed) · `Editor` (the line opened) |
| `foot.tsx` | `Foot` (in a card, or `dock`) · `Pad` (quick figures over the dark keys) · `type(value, key)` |
| `steps.tsx` | `Chain` · `Steps`, `pickupTimes` · `MoneyLine` · `StepsDone` |
| `say.tsx` | `Gets` · `WithWho` · `Band` · `NotSent` · `NotSentYet` · `NoSignal` · `NothingWaits` · `EmptyCard` |
| `NotRight.tsx` | `NotRight` with every state; reasons from `rules.ts` (`BILL_WHY`, `billWhy`, `paymentWhy`, `leftWhy` …) |
| `bits.tsx` | `Pill` · `Round` · `Call` (the shop's line only) · `Chip` · `Sec` · `Struck`, `WasNow` |
| `glyph.tsx` | `Mark` (every icon) · `Tile` · `itemIcon` · `Face` · `Me` |

Yours to build, because one tab uses each: the day leaf, the ready setter with its counts, the pickup's big status, the PIN
dots, the notices (A); the price rows, search and list card (B); the ring, months, paid rows, the bill's full sheet, goods
left (C). The PIN pad is `Pad` with `corner`.

A sheet is a page inside a scroller (`.su-over`): return `<main>`, put its body in `.su-body`, and its slide in
`<Foot dock>`; the space under the last row comes by itself. `nav.push('today/ask', { item })`, `nav.back()`.

## Rules
- 360 px, every state on your board: default, pressed, disabled, sending, success, error, offline, empty.
- Taps ≥ 44 px, text ≥ 12 px, one red thing per screen (the slide). A figure never wraps and is never cut.
- `was` on a Foot only where one name hears it (the pickup): two names leave no room.
- First names only. Only the canvas's people in code and tests: client details are real and never written down.
- Tokens from `src/ui/tokens.css`, no new colours. CSS beside the file, classes `ow-u-<folder>-…`. No file over 500 lines.
- No `any`, `enum` or `namespace`. Pure rules go in `<folder>/rules.ts`; say so in your reply.

**Not drawn, so do not build; say so if you need it:** the page behind "All" on Money, changing the number on the PIN
screen, and signing out (`signOut()` exists in `store.ts`, with nothing that calls it).

## Check your work (do not publish or commit)
```
npm run typecheck && npm run build:supplier
node test/supplier-core.test.js && node test/file-size.test.js
```
A page server from the repo root, then each of your phones at 360 × 780 beside its phone on the board:
```
npx http-server . -p 8090 -s &     # stop it when done
NODE_PATH=$(npm root -g) node -e "
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 780 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  for (const s of ['ask', 'differs']) {
    await p.goto('http://127.0.0.1:8090/next/supplier.html?demo&state=' + s); await p.waitForTimeout(900);
    if (await p.evaluate(() => document.documentElement.scrollWidth) > 360) console.log(s, 'is too wide');
    await p.screenshot({ path: '/tmp/' + s + '.png' }); }
  await b.close(); })()"
```
The board's phones and small faces as single pictures: `node docs/canvas/supplier-agent/tools/phones.cjs /tmp/board
docs/canvas/supplier-agent/<Board>.dc.html` (the same NODE_PATH). Put the two side by side and look: sizes, words, order, colours. Then slide it, undo it, and try `&offline=1` and
`&refuse=1`. Reply with your files, what you compared, and anything the canvas did not say.
