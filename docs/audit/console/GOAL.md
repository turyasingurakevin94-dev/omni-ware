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
restore, clearing data, bulk loading products. (The AI manager was on this list; Kevin dropped it from the console on 2 Jan 2027.)

## The rules Kevin set on the drawings (2 Jan 2027)

They overrule anything older in this file or in `INVENTORY.md` (its "Drop" verdicts on details no longer hold).

1. **Tidy it, keep the details.** *"I want things put in order without removing the details. I want professionalisation."* Before a page is
   drawn, list every field it shows today; each one has a place in the new drawing, or is named to Kevin as left out, with the reason.
   Order tracking stays very close to the board he knows: five columns, cards, an order sliding in over it.
2. **One home for each thing, and every thing opens.** *"The overall site should not have elements repeated on multiple pages, each should
   have its space once"*, then, the same morning: *"you took the idea of not repeating too far, one should still be able to click on a client
   and enter their account page. Avoid repetition but keep things meaningful."* So: the same block is not drawn on two pages, **but**
   - a client, an order, an item, a supplier and a staff member each have **their own full page** (an order slides in over the board), and
     their name opens it from anywhere it appears;
   - a list row and the page it opens may show the same figure: the row is how you find it, the page is the whole story;
   - Today may show a headline figure (in hand, owed to us) whose detail lives elsewhere.
   The test: would someone miss it here? If yes, it stays.
3. **Compact.** *"Free spaces should be minimised by consolidating related tabs and sections."* Related tabs become one page; a short section
   shares its column with the work that belongs to it. Draw it at 1440 wide and close any gap larger than a row or two.
4. **Professional software, not a poster and not a wall of words.** He turned down a table-only set ("text based") and a picture-first set
   ("excessive"). Small charts where a trend matters, chips for states, plain lists and tables for the rest.

His older rules stand: no bar or shape for a quantity of **goods**; no dots for days; buttons that change the books stay in the phone apps.

## The frame, once

- **Top bar** (navy): shop, the one search box, the day, print, who is signed in. No page repeats any of these.
- **Side bar**: six places, icon and word, 76 px. Nothing nested.
- **One row** on the page: its tabs (the open one is the title) and its filters.
- Empty, loading, no signal and error are drawn for each, as in the apps.

## One home for each thing

| Place | Tab | Home of |
|---|---|---|
| **Today** | (one page) | The day against yesterday (cash in, invoiced, gross profit, debt collected), What needs you with the morning meeting, sold against the goal, who is selling, who paid today |
| **Orders** | Order tracking | The board, one order, packers, delivery runs, what happens on its own, **the cash plan with what to buy** |
| | Invoices | Each sale beside the supplier bills it raised, what it left, bills missing |
| | What sells | By item, customer, seller or order; bought together; by day of the week |
| **Money** | Statements | Profit and loss, balance sheet, cash flow, break-even, ratios and the bank set: one page with a switch |
| | To pay | Creditors, wages, rent and loans in one list by day; rent agreements |
| | Assets and loans | What the shop owns; the loan, its payments left, paying early |
| | Day check | Each order and payment of a day against the WhatsApp group |
| **Stock** | Items | Products and the stock register as one list; an item opens with its prices, what it keeps, movements, photos and what goes with it |
| | Purchases | Spend by item and supplier, price changes, commission; **each supplier's page** |
| | Fastener guide | Bolt, spanner, drill and inch sizes, and what goes with a bolt |
| **People** | Customers | The list with health, **who owes and how old (today's Debtors)**, who has gone quiet; **each client's account page** (statement, orders and payments, what they buy, rhythm, notes) |
| | Messages | Who to write to, chats, templates |
| | Sales agents | What they bring and hold, their feed, pins and sponsored items |
| | Staff | The team, days missed, sign-ins |
| **Settings** | (one page) | Shop on paper, rules, words, mobile money, backup and restore |

Dropped by Kevin on 2 Jan 2027 ("drop manager and maps and design the rest"): the **Map**, and the **Manager** place: the morning meeting, advice,
asking the Manager, targets, playbook, findings, its record, and both What if tools. Sales analytics was under it and is not advice, so it moved to Orders as
"What sells". The Manager's role app on the phone is not touched.
A figure two places need (what customers owe, cash in hand) is worked out by one function and drawn in its home.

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
5. **One place at a time**: Today, Orders, People, Money, Stock, Settings. Each goes live when it is clearly better;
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

- Every page uses the one frame; side by side with the apps it reads as one family.
- No block is drawn on two pages without a reason (the table of homes), every name opens its page, and no detail of today's page is missing without Kevin knowing.
- Text sizes, colours and corners are the tokens only (a test counts them).
- For each page, a person new to it says within ten seconds what it is for and what stands out.
- Every figure agrees with the phone apps and the database.
- Keyboard, contrast and focus pass `design:accessibility-review`; nothing breaks from 1280 to 1920 wide.
- The old console's code is gone, with lines before and after listed here.

## Progress

| Step | State |
|---|---|
| Inventory of today's pages | done 2 Jan 2027: `INVENTORY.md`. 24 pages and 31 inner tabs; 8 figures that disagree |
| Three drawings for Kevin | sixth set drawn 2 Jan 2027 to the rules above, waiting for his yes: https://claude.ai/artifact/1SUXn7HurcWAoaCgDBY3pf (copy in `docs/canvas/console/`) |
| Drawings of every other page | drawn 2 Jan 2027, same canvas: 32 boards with one person, one agent, 20 windows, the empty, loading, no signal and error states, and Today, Orders and Customers at 1280. Waiting for his yes to build |
| Shell, table, details panel | not started |
| Today · Orders · People · Money · Stock · Settings | not started |
