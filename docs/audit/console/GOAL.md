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
restore, clearing data, bulk loading products. The AI manager and the chat assistant were removed on 2 Jan 2027 (Kevin), and the AI reply drafts on Messages with them; never draw them.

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

- **Every list can be used, not only read** (Kevin, 2 Jan 2027: "if i want to search or sort or print a range where do i do that from"). Above every
  long list, in one row and always in this order: find, dates, sort, filter, columns, print, export. Rows are picked with a tick, and the picked ones
  get their own actions. Print asks which rows, which dates, which columns and which paper, and shows the page first. The reference is `UseSearch` and `UsePrint`.
- **Order tracking keeps the layout of today's page** (Kevin, 2 Jan 2027): one slim row with search and the counts, five tall columns, and Cash plan, Pickup run,
  Delivery runs and Happening on its own standing at the right.
- **No summary cards above the Items list** (Kevin, 2 Jan 2027: "these are useless", of Where the stock money sits and To fill two weeks). The list comes first.
  The side panel shows a larger product picture, and its parts must not look alike ("someone might think all these are the same things").
- **One full-width list, and a name opens its own page** (Kevin, 2 Jan 2027: "not this tinny panel on the right, clicking the supplier should take me to a proper
  statement", "do the same for items as well"). No summary cards above a list and no details panel beside it. The opened page is a formal statement: opening
  balance, what was added, what was paid, closing balance, every line, print. References: `SupplierStatement`, `CustomerStatement`. Still to follow it: Invoices,
  What sells, Messages, Sales agents, Staff.
- **Design each page again from its question, never from another drawing** (Kevin, 2 Jan 2027: "why are you just copying the designs of the other session"). Open today's real page first, write down the one question it answers, and compose around that answer. An older drawing is only a checklist at the end, so no detail is lost.

- **Statements look like professional financial statements** (Kevin, 2 Jan 2027, turning down "one sum across the head": "thats not how professional statements look"). Standard names and order, a title block with the period and currency, note numbers, a comparison column, brackets for negatives, a line above a subtotal and a double line under the result. Pressing a line opens its note beside the statement.

- **Full, rich, professional pages** (Kevin, 2 Jan 2027, on the canvas: "redesign all these, better", "the design is still poor", "still basic and lacking the professional touch"). A page of one plain table and empty paper is turned down. What he let stand: a wide table with tinted group bands and a navy total row, the chart that answers the page above it, and the pressed line's detail beside it, with little empty space. Waiting for his yes: small bars and charts for **money** (the goal said none); a count of goods is still never a shape.

- **Keep what is already good** (Kevin, 2 Jan 2027, on the canvas): the Fastener guide keeps "the same 3d illustration like that on the current omniware site", and Photos "should look like the media page on omniware". Before redrawing a page, ask whether today's is already better; then only its frame changes, and the build reuses its code.

## The design standard (Kevin, 2 Jan 2027, later the same day)

*Beautiful, calm and obvious.* On any page the owner feels "this is beautifully made" and "I know exactly what is going on", within ten
seconds, without reading a sentence or decoding a picture. Clear but dull is not done; attractive but makes me search is not done.
**For the console this overrules** "every figure is a shape before it is a number" and "if a sentence describes a quantity, draw it"
(`docs/phone-design-language.md`) and CLAUDE.md's push towards charts.

**Between two failures he has turned down:** the wall (grey tables edge to edge) and the poster (rings, bars, maps, illustrations).

- **One focal point**: the page's answer is clearly the strongest thing, the rest quieter in steps. One eye path: answer, support, detail.
- **Composition**: block sizes follow importance, never a grid of identical cards. Tight inside a group, wider between groups.
- **Contrast**: navy against warm paper and white, big figures against small quiet labels. Mostly neutral, so one red action or amber
  state is seen at once. Tints identify people and categories. Faces and product photos, never illustrations.
- **Form**: how much = a figure with a short label; what state = a chip of one or two words; which ones = a table or list, most important
  on top; who = a face and a name; where in the journey = its column or step; which way over time = one small chart with its question
  written down, at most one a view. Never a ring, gauge, score, map or bar for what a figure says faster.
- **Words**: labels of one to three words. A short line only where a person must decide or something went wrong.
- **Every element has a job** (informs, takes me somewhere, does something, groups). No job, remove it. A field that goes is named to Kevin.
- **Pixels** (change only in the tokens): space 4 8 12 16 24 32 · type 12 labels, 13 tables, 14 section titles, 16 emphasis, 20 page title,
  28 to 32 focal · weights 500 600 700 · rows 48 with a face, 40 without · controls 36 · corners 12 blocks, 9 controls, round for faces and
  filters · space before a line, a line before a box, no box in a box, shadow only on what floats · figures right-aligned · contrast 4.5:1.

**The loop for each page:** look at today's page beside the Agent app and list every field; decide its question, focal point and eye path;
compose in grey; draw with /design at 1440 and 1280 with every state; judge as a stranger and have a separate agent that sees only the picture
score it (the lower score counts) until each is 9; take away; show Kevin both side by side; after his yes build it, compare, check the
figures, delete the old page. Build nothing until he says yes to Today, Orders and Customers.

**How the standard is drawn** (`docs/canvas/console/standard/`): the top bar, the side bar and the page's head are one navy ground, and the
head carries the page's answer, as in the phone apps; the work sits on warm paper below it.

| Page | Its question | Focal point | Its one chart |
|---|---|---|---|
| Today | How does the shop stand, where do I look next? | Sold this month, against the even pace | Are we on course for the goal? |
| Order tracking | Is anything stuck, and who has it? | How many orders wait, with the person and the reason | Will the cash last to the month's end? |
| One order | Where is it? | Its stage and the time left | none |
| Customers | Who owes us, who is slipping? | Owed to us, split by age; oldest debt first | none |
| One customer | What do they owe? | What they owe and how late | Are they buying more? |

Money rules the drawings fixed: even pace is days gone over days in the month (17/31), and the sellers' paces add up to the shop's.

## The frame, once

- **Top bar** (navy): shop, the one search box, the day, print, who is signed in. No page repeats any of these.
- **Side bar**: seven places, icon and word, 76 px. Nothing nested.
- **One row** on the page: its tabs (the open one is the title) and its filters.
- Empty, loading, no signal and error are drawn for each, as in the apps.

## One home for each thing

| Place | Tab | Home of |
|---|---|---|
| **Today** | (one page) | The day against yesterday (cash in, invoiced, gross profit, debt collected), What needs you with the morning meeting, sold against the goal, who is selling, who paid today |
| **Orders** | Order tracking | The board, one order, packers, delivery runs, what happens on its own, **the cash plan with what to buy** |
| | Invoices | Each sale beside the supplier bills it raised, what it left, bills missing |
| **Money** | Statements | Profit and loss, balance sheet, cash flow, break-even, ratios and the bank set: one page with a switch |
| | To pay | Creditors, wages, rent and loans in one list by day; rent agreements |
| | Assets | What the shop owns |
| **Stock** | Items | Products and the stock register as one list; an item opens with its prices, what it keeps, movements, photos and what goes with it |
| | Purchases | Spend by item and supplier, price changes, commission |
| **People** | Customers | The list with health, **who owes and how old (today's Debtors)**, who has gone quiet; **each client's account page** (statement, orders and payments, what they buy, rhythm, notes) |
| | Messages | Who to write to, chats, templates |
| | Sales agents | What they bring and hold, their feed, pins and sponsored items |
| | Staff | The team, days missed, sign-ins |
| **Manager** | Advice | The meeting's moves, findings, targets, plays and the record, in one list |
| | What if | The simulator and Statements' What if, as one tool |
| | Sales | What sells, to whom, bought together, by day |
| **Settings** | (one page) | Shop on paper, rules, words, mobile money, backup and restore |

Waiting for Kevin: the Map, the Fastener guide and the day check against the WhatsApp group (keep or drop, and where).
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
| Three drawings for Kevin | seventh set, to the design standard, waiting for his yes: https://claude.ai/artifact/H63Avrg7L7fnbMxpCTrYim (copy and tools in `docs/canvas/console/standard/`). Scored by separate judges who saw only the pictures: 4.8 to 6.6 before, 8 to 9 on nearly every line now, not yet 9 on all. The sixth set, all 20 pages, was scored 4.8 to 6.6 and stays only as the list of fields for the other pages: https://claude.ai/artifact/1SUXn7HurcWAoaCgDBY3pf |
| Statements, as professional statements | On the same canvas, top rows, waiting for Kevin: profit and loss (two periods, or 12 months), balance sheet, cash flow, ratios (the same 13 and limits as today). Left out, to name to him: "Where more would come from", the What if and break-even sliders, "Of every 100 sold", and the "can these figures be believed" check |
| Money: Statements, To pay, Assets and loans, Day check | Redrawn on the canvas itself in answer to his comments. Copied here at 1440 on 2 Jan 2027; the canvas is the newest. Waiting for his yes |
| Stock: Items, Purchases, Fastener guide | Drawn, on the canvas, waiting. Left out: A-class marks, GMROI, set-up bars and ring, commission tab, the notes on what figures rest on |
| Orders: Invoices, What sells | Drawn, on the canvas, waiting. Left out: "Bills to review" and "To act on" (Accounts pays bills), the margin dots |
| Fastener guide, Photos | As today's pages, in the new frame. The live 3D Fastener guide is on the canvas only |
| People: Customers, Messages, Sales agents, Staff; Settings; Today; Order tracking | Drawn, on the canvas, waiting (`TodayC`, `OrdersC`, `CustomersC` replace the earlier ones if he says yes). Left out: Messages' odds, window and 14-day strips, the staff dots, the "15 of 16 set" ring, health scores |
| List tools | Drawn on every list, 2 Jan 2027: search, dates, sort, filter, columns, print a range, export, picked rows (`UseSearch`, `UsePrint`; made by `tools/intools.py`). Waiting for his yes |
| Scores | 2 Jan 2027, a separate judge on pictures only: Today 7.5, Order tracking 6, Customers 6.5. After fixing its main faults: 7.8, 7.6 and 7.0. Target 9 |
| Still to draw | Nothing but the pop-ups and the states (loading, empty, error, no signal) in the newest look, once he says yes |
| Shell, table, details panel | not started |
| Today · Orders · People · Money · Stock · Manager · Settings | not started |
