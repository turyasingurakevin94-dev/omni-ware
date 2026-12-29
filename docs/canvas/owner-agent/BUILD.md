# Building the Owner app from this canvas — brief for the three tab builders

Kevin approved the canvas "Owner — Agent language" on 29 Dec 2026, with the three answers in `handover.md` §6. The new app is
built at `next/owner.html`; the root's `owner.html` is the old app and is not touched. Preact + signals, TypeScript.
**Only what is drawn is built.** The owner watches: a log, never a queue. No badge, no +, no count of work waiting.

## Read first
1. Your board: `<Board>.png` and `tools/<board>.py` with `<board>_parts.py` (every size and colour by value);
   `tools/day.py` (every figure); `ROUND2.md` (the states of a put back, the short words).
2. `docs/spec/04-screens-owner-data.md` (the contract), `docs/audit/owner/flow.md` (the taps each job may take),
   `docs/audit/buyer/agent-design-language.md` with §12, `docs/audit/GLOSSARY.md`.
3. `src/core/owner/rules.ts` and `words.ts`. **Never work out a figure, a word or who hears in a screen.**
4. `src/apps/owner/shell/store.ts` and `routes.ts`, then `src/apps/owner/parts/`.

## Your folder, ids and phones
Edit only your own folder. Its `index.tsx` exports `screens: Record<string, ScreenDef>`, one per id. Do not edit `src/core`,
`src/ui`, `shell/`, `parts/` or another folder: say what you need in your reply. An id not built yet draws a placeholder.
Each tab's root (and `log/act`) is **started** from the parts, to show them in use: finish or replace it.

| Builder | Folder | Ids (params) | Phones: `?demo&state=…` (1905 when left out) |
|---|---|---|---|
| **A** | `today/` | `today` · `today/money` · `today/orders` | Today 1, 2 (just put back) `1905` · 3 `0940` · 4 `0802` · 5 Money · 6 Orders · 7 `empty` · 8 `&offline=1` |
| **B** | `log/` | `log` (`day?`) · `log/person` (`who`, `day?`, `kind?`) · `log/act` (`id`) · `log/value` (`id`, `value?`) · `log/search` (`q?`) · `log/days` | Log 1 The day · 2 Ruth's 17 · 3 One decision (act 28) · 4 Another value · 5 Put back · 6 Can't be put back (25) · 7 A limit (3) · 8 Search "Kato" |
| **C** | `team/` | `team` (`open?`) · `team/person` (`id`) · `team/hire` · `team/goal` (`month?`) · `team/setup` · `team/keep` · `team/delete` (`kind`, `id`) | Team 1 · 2 Ruth · 3 Void switched off · 4 Hire · 5 November's goal · 6 Set-up · 7 Delete or restore · 8 Delete for good |

With any state: `&offline=1` (No signal, As of 18:40, Not sent yet), `&refuse=1` (Not saved, Try again),
`&push=owner.digest` (the evening summary opens Today). A param like `value` is what is already picked when the page opens.
`team/setup` and `team/keep` keep the tab bar. "Another day" (`log/days`) is not drawn: a plain month of day buttons, 31 days read
at a time with `loadDays(from, to)`, then `nav.tab('log')` on that day.

## Saying something
```ts
say({ do: 'stepIn', actId, value: null }, doneWord(a, null));   // putBack(a) in parts/row.tsx is this
say({ do: 'stepIn', actId, value: valueFor(a, 22) }, doneWord(a, valueFor(a, 22)));
say({ do: 'setTask', role: 'manager', task: 'invoice.void', on: false }, 'Void off');
```
- `say` holds it 10 s with Undo, then sends it, or keeps it with no signal. The goal, a hire, a role and pay go at once (`waits` in `hold.ts` says which).
  Every write is one `Say` (`src/core/owner/types.ts`); `savePerson` sends **only what changed**, and `id`.
- `books.value` already has it in, so the page changes at once. After a refusal it is out again.
- Who hears, and their words: `tells(b, say)` → `<Tell>`. Never write the line yourself. During the hold it is a clock ("Ruth hears
  in 9 s"), after it a bell; an eye when they only see it; nothing when nobody does.
- The frame draws Undo, what went and what failed over the bar, on any page. If your page shows it itself, call
  `useClaim(scope)` and draw `saidOn(scope)` (`held` `sending` `kept` `refused`) and `wentOn(scope)`. Scopes are `scopeOf(say)`:
  `act:<id>` · `task:<role>:<task>` · `set:<number>` · `goal:<month>` · `person:<id>:<fields>`. `Looks` and `log/act` do this already.
- **Delete is never held or kept.** `deleteCheck(kind, id)`, then `deleteForGood(kind, id, fullName)`: both reject with the
  sentence to show ("Needs signal" with none). An admin is refused by the server: only the owner deletes.
- `signInLink(personId)` gives the WhatsApp link, `saveCopy()` the file; both reject with the sentence to show.

## Rules to use (`src/core/owner/`)

| For | Use |
|---|---|
| Today | `moneySays` `ordersSay` `decidedSays` · `worthALook` (a day not closed, a stuck order, then acts), `TOP` 3 · `stages`, `openOrders`, `stuckOrders`, `deliveredToday` · `ring`, `shares` · `lastClose`, `dayCash` · Accounts' own `src/core/accounts/` rules over `b.money` for in hand and owed |
| Log | `dayActs(day)`, `dayCount(day)`, `loadDays` · `strip` · `byPerson`, `byKind`, `actsBy` · `looksWith(acts, justNow())`, `asUsual`, `decided` · `figuresOf`, `shortTitle`, `inRow`, `hm` · `sameThing`, `askBehind` · `numberIn`, `numberNow`, `valueFor`, `priceAt` · `find` (from 2 letters) |
| Team | `teamCards`, `staffOf`, `wages` · `jobsOf(b, person, now)` · `onlyYou`, `askers` (what a switch does) · `goalOf`, `takesADay`, `shares` · `tasks.ts` (a job's words) |

An act of kind 0, 36 or 37 is listed, never counted (`COUNTED`). A kind 6 (On credit) may have no limit in `after`: use `numberNow`.

## Parts that exist (`src/apps/owner/parts/`, matched to the boards; styles `own-`)

| File | Parts |
|---|---|
| `hero.tsx` | `Hero` · `Goal`, `Ring` (the pace tick) · `Verdicts` · `Big` · `SheetTop`, `PersonTop` (navy-headed sheets) · `Strip` (cross or arrow, title, sub, call) |
| `row.tsx` | `Looks` (rows with Put back / Call, the Undo bar, who heard, not sent, not saved; `compact` for the Log) · `Thin` (one line) · `StuckCard` · `OpenDayCard` · `putBack`, `justNow` |
| `strip.tsx` | `DayStrip` · `Counts` (who decided, what kind) |
| `step.tsx` | `Paper` (a sheet on paper) · `Sides` · `PriceTrack` · `Earns` · `PickTiles` · `Thread` · `StepDock` |
| `rule.tsx` | `NumberRow` · `PickNumber` (opened in its row) · `TeamCard` · `Switch` · `Goes` (Goes / Stays) · `Field` |
| `say.tsx` | `Tell`, `Later` · `SaidBar`, `UndoRing` · `Band` · `ShopBands` (No signal, can't read) · `Empty` |
| `bits.tsx` | `Pill`, `CallPill` · `Round`, `CallRound` · `Chip`, `Why` · `Sec` · `Card`, `Rows`, `More` · `WasNow` · `Bar`, `EvenPace` · `Segment` · `Wide` |
| `glyph.tsx` | `Mark` (every icon) · `Tile` · `Face` (null: the clock, "By itself") |

Yours to build, because one tab uses each: Decided's faces, the stage tiles, Money's accounts (A); As usual's faces, the search
field, the month of days (B); the job rows, the goal's keypad, Save a copy, aisles and words, the name typed to delete (C).

Navigation: `nav.push(id, params)`, `nav.back()`, `nav.tab('log')`, `nav.replace(id, params)`. A sheet returns `<Paper>` or
`<main>` with a `SheetTop`; the space under the last row comes from the dock by itself.

## Rules
- 360 px, every state on your board: default, pressed, disabled, sending, success, error, offline, empty.
- Taps ≥ 44 px, text ≥ 12 px. A figure never wraps, is never cut, and is exact wherever it is acted on (1.5M only in a Log row).
- One white or navy button a screen. Red is only for deleting for good, which is a slide; everything with Undo is a tap.
- The names on the canvas only. **Client details are real: never in code, tests or commits.**
- Tokens from `src/ui/tokens.css`, no new colours. CSS beside the file, classes `ow-u-<folder>-…`. No file over 500 lines.
- No `any`, `enum` or `namespace`. A pure rule you need goes in `<folder>/rules.ts`; say so in your reply.
- If the canvas and the contract disagree, build the contract and say so.

## Check your work (do not publish or commit)
```
npm run typecheck && npm run build:owner
node test/owner-core.test.js && node test/file-size.test.js
```
Serve the repo root (`npx http-server . -p 8091 -s`, stopped by its own process id), open
`http://127.0.0.1:8091/next/owner.html?demo&state=1905` in Playwright's Chromium at 360 × 780 (`NODE_PATH=$(npm root -g)`), log
`pageerror`, and check `document.documentElement.scrollWidth` is 360. The board's phones as single pictures:
`node docs/canvas/supplier-agent/tools/phones.cjs /tmp/board docs/canvas/owner-agent/<Board>.dc.html`. Put the two side by side
and look: sizes, words, order, colours. Then put one back, undo it, and try `&offline=1` and `&refuse=1`. Two builders building at
once write the same `next/owner.html`: build again before you look. Reply with your files, what you compared, and what the canvas
did not say.
