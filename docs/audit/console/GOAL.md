# Console goal: rebuilt to the standard of the phone apps

Set by Kevin on 2 Jan 2027: *"It was designed amateurly … I would like it to also match the level of professional design
of the mobile apps. Someone shouldn't find the console worse when the apps are exceptional … Elements are scattered,
excessive illustrations, some useless, some useful; things don't look like standard software."* Every session that works
on the console reads this first. It is the one exception to "the console stays as it is" in `docs/rebuild.md`.

## The goal

The owner or manager sits at a desk, opens the console, and in ten seconds knows how the shop stands and where to look
next. It reads as the same product as the phone apps, made for a wide screen and a mouse. Someone who uses good business
software feels at home at once.

## What is wrong today (measured, 2 Jan 2027, `index.html`)

| | Console | All eight new phone apps | of which shared (`src/ui`) |
|---|---|---|---|
| Lines of styling | 38,626 | 11,784 | 1,554 |
| Text sizes | 51 | 46 | 17 |
| Colours | 290 | 190 | 72 |
| Corner shapes | 40 | 56 | 24 |
| Lines in one file | 180,531 | under 1,000 each | |

The apps' counts are not a model either: they look right because each screen was drawn and checked as one family, not because
the numbers are low. The console starts clean: the sizes, colours and corners in `docs/phone-design-language.md`, and no others.

Each page was drawn alone. Restyling in place leaves all of that underneath, and its rules fight. **So: a new console
beside the old one, page by page, never a repaint.**

## The console's job

Watch and understand (`docs/decision-rights.md` §1). Daily work is in the phone apps. A page here never books money, never
moves an order and never repeats a phone app's action; it says which app does it. Kept because only the console does them
(`docs/spec/08-what-we-leave-behind.md`): rent agreements, an asset gone, signed-in devices, connecting MTN MoMo, backup,
restore, clearing data, bulk loading products, the AI manager.

## One layout, every page

1. **Side bar**: seven places, icon and word. Nothing nested.
2. **Page head**: the title, the dates it covers, search, at most one main button.
3. **Three or four figures** that answer the page's question, each with what it was before. A figure opens its list.
4. **One table.** Columns line up; numbers right-aligned in the mono face; sort by a column head; filters as plain chips
   above; 40 px rows; the head stays on scroll.
5. **Details on the right.** A row opens a panel beside the table, with the record whole. No pop-ups over pop-ups.
6. Empty, loading, no signal and error drawn for each, as in the apps.

**A chart earns its place** only if it answers the page's question faster than the number and the table do: a trend over
time, mostly. One per page at most. No rings, dials, dot grids, runways, mascots or bars sized by a quantity (Kevin, 31
Dec 2026). If removing something loses nobody a fact or an action, it goes.

## Seven places (to confirm with Kevin on the first drawing)

| Place | Takes in today's pages |
|---|---|
| **Today** | Dashboard, the morning meeting |
| **Orders** | Order tracking, Invoices |
| **Money** | Statements, Debtors, Creditors, Payroll & rent, Assets & loans |
| **Stock** | Products, Inventory, Pricing, Media, What goes with what, Fastener guide |
| **People** | Customers, Messages and follow-ups, Sales agents, Staff |
| **Manager** | the AI manager, Forecasts, Analysis, Sales and Purchase analytics, Map |
| **Settings** | Presets, connections, backup and restore |

Pages already retired (New quote, Cash book, Sourcing, Suppliers, Price registry, Consignment, Worker view) do not return.

## How

1. **Look first.** Open all pages of the old console in Kevin's Chrome (shop **Telagon** only, never "Omni-ware (old
   records)": those are real customers) and list, for each block: the question it answers, who asks it, keep, merge or
   drop. Write it in `docs/audit/console/INVENTORY.md`. Most blocks should drop.
2. **Draw three pages with /design**: Today, Orders, and Customers with its details open, at 1440 and 1280 wide, with
   real-looking data from `docs/canvas-cast.md`. Show Kevin. **Build nothing until he says yes to these three**: they set
   the look of everything after.
3. **Build in `src/apps/console/`**, TypeScript and Preact like the apps, on `src/core` and `src/ui`, served as
   `console.html` beside `index.html`. Tokens, icons, avatars, words and states come from the apps. New shared pieces a
   desk needs (side bar, table, details panel, figure tile) are drawn once and live in `src/ui/desk/`.
4. **Figures come from one rule.** If a phone app already works a figure out, use its function. If only the old console
   does, move the rule into `src/core` with its test; never copy it. Two copies that disagree: list for Kevin, never pick.
   Check every figure against the phone apps and the database before a page replaces the old one.
5. **One place at a time**: Today, Orders, People, Money, Stock, Manager, Settings. Each goes live when it is clearly better;
   its old page and styles are deleted in the same step. Count the lines removed.
6. `index.html` becomes the new console only when the last old page has gone.

## Limits

- CLAUDE.md, decision-rights.md and the rebuild rules bind here too: no file over 1,000 lines, all tests green before a
  merge, database changes only through numbered migrations (ask the line-up session for the next number).
- Client names, phones and places are real: never in code, tests, pictures, commits or docs. Draw with the sample cast.
- **The phone apps belong to the line-up session** (`docs/audit/cross-app/LINEUP.md`). Do not change `src/apps/*` other
  than `console`. A change to `src/core` or `src/ui` must leave every app's tests green and all eight apps rebuilt.
- `index.html` is shared: pull `main` first, touch it only to delete a page you have replaced, and merge the same day.

## Done

- Every page uses the one layout; side by side with the apps it reads as one family.
- Text sizes, colours and corners are the tokens only (a test counts them).
- For each page, a person new to it says within ten seconds what it is for and what stands out.
- Every figure agrees with the phone apps and the database.
- Keyboard, contrast and focus pass `design:accessibility-review`; nothing breaks from 1280 to 1920 wide.
- The old console's code is gone, with lines before and after listed here.

## Progress

| Step | State |
|---|---|
| Inventory of today's pages | done 2 Jan 2027: `INVENTORY.md`. 24 pages and 31 inner tabs; 8 figures that disagree |
| Three drawings for Kevin | drawn 2 Jan 2027, waiting for his yes: https://claude.ai/artifact/1SUXn7HurcWAoaCgDBY3pf (copy in `docs/canvas/console/`) |
| Shell, table, details panel | not started |
| Today · Orders · People · Money · Stock · Manager · Settings | not started |
