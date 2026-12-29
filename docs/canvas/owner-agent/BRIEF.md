# Brief for every Owner design agent

You draw ONE board of the Owner app in the **Agent app's** design language. Design only: touch no app code, no migration, no other board, no shared tool. Joseph Mukasa owns the shop. He opens this once or twice a day to look, not to work. **He gets a log, never a queue**: nothing on any screen waits for him, and no word may suggest it does (no "pending", "approve", "waiting for you", "needs you", no badge, no count on a tab).

## Read first
1. `docs/audit/buyer/agent-design-language.md`: THE language. Follow it exactly.
2. `docs/audit/owner/flow.md` (the owner's part, what stands out, taps) and `handover.md` (the words, what stepping in does, who hears).
3. `docs/canvas/owner-agent/tools/kit.py` (every part; it loads `../accounts-agent/tools/kit.py`, read that too), `tools/day.py` (every figure), `tools/flows.py` (kinds, taps).
4. The Agent screens, rendered, in `/tmp/claude-0/s/001556830768/scratchpad/ref/*.png`. **Open the ones named for your board** and match their spacing, hierarchy and calm.
5. A finished sibling: `docs/canvas/supplier-agent/Today.png` and `docs/canvas/accounts-agent/Today.png`.

## How to build
- Write `docs/canvas/owner-agent/tools/<name>.py`: `import kit as k, day, flows`, compose, end with `k.board("<Name>", …)`. Under 400 lines; put extra parts for a long board in `tools/<name>_parts.py`.
- **Never type a total.** Compute it from `day.py`; assert every total equals the rows drawn. A part the kit lacks goes at the top of your file, in the kit's style: name it in your report. Don't edit kit.py, day.py or flows.py; report what is wrong in them.
- Render: `cd /home/user/omni-ware/docs/canvas/owner-agent && NODE_PATH=$(npm root -g) node ../store-agent/tools/shot.cjs /tmp/claude-0/s/001556830768/scratchpad/out <Name>.dc.html`, then **open the PNG and look**, cropping each phone at full size. Repeat until nothing clips, overlaps, wraps badly or hides under a dock or the tab bar.

## The board
2040 wide; set `h` so nothing is cut and no large empty foot is left.
1. Title, one-line sub, and `k.ids(label, [(id, word)…], tone)` strips: decision kinds that arrive here (navy, numbers from flows.K) and what goes back out (red-soft: step-ins, or settings A–K).
2. Phones 360 × 780 with `k.page(num, title, time, screen, note)`, four to a row, in the order given. Number them 1, 2, 3… across the whole board. The note is the taps: `Put a markup back · 4 → 1`.
3. Beside the first row, a 360-wide white card holding only `<!--SCORES-->`. If a row has four phones, that is 4 × 360 + 360 + gaps, which fits.
4. `k.states({...})`: all eight states (default, pressed, disabled, sending, success, error, offline, empty) of each MAIN action on the board, each a real piece of the screen. Every phone's main action must be covered; up to 3 blocks, each with a title saying which phones it covers.
5. `k.taps([...])` with your jobs from `flows.T`.

## Look
- **Today** has the navy hero of Agent Today. Log has a navy hero with the day strip. Team & rules has the paper head of Agent Clients. Three tabs (`k.tabbar`), no +, never a badge.
- **Putting back is a tap** (`k.pill("Put back", "navy", "undo")` on a row, `k.stepdock` in an opened decision), with a toast "Put back · 25%", **Undo** for 10 seconds, and who hears it (`k.told("Ruth", "Markup · 25% again")`). It is never a slide and never red.
- **Red appears only as the knob of a slide on a permanent action** (delete for good, restore, clear), with the thing named in full.
- What can't be put back shows **Call Ruth** and the honest reason in two to five words ("The money is gone", "A new order", from `e["instead"]`). Never a button that would fail.
- Show, don't say: ring, bar, ticks, struck was → now, faces, one amber `k.why(...)` chip per row that stands out. No sentence longer than eight words. No instructions, no explanations.
- At most five blocks on a tab's first screen. Fold the rest.
- Tap targets ≥ 44 px, text ≥ 12 px, nothing clipped at 360, nothing under the 72 px tab bar or a dock.
- Offline: amber, "Not sent yet", kept on this phone and sent by itself; the figures say when they were read ("As of 18:40"). Error: red, plain words, **Try again**, nothing lost. Sending: spinner, never a green tick. Success: green, who was told, in the agreed words.

## Words
From `flows.K[i][3]`, exactly: Price approved · Price set · Markup · Shop's markup · Limit · Hold after 21 days · Stage limits · On credit · Cash first · Voided · Cancelled · Credit note · Packed short · Billed · Agreed · Written off · Count taken · Took the check-in · Not yet · Go ahead · Goal · Chat moved · Closed · Short · Over · Opened again · Corrected · Refund given · Bill paid · Bill recorded · Money out · Money in · Moved · Wages paid · Bonus paid · Loan · Asset bought · Gave · Counted · Prices a day · New price · Listed · Merged · Given away · Off today · Put back · Set · Call · Worth a look · Undo · Try again · Not sent yet · Not closed.
Accounts are Cash · Mobile · Bank. Stages: Checking · Buying · Packing · On the road · Delivered today. People by first name. "By itself" for the run that bills. Never: approve (as a button), pending, waiting, invoice, ledger, override, revert, MoMo, digest (say Evening summary), consignor, task codes.

## The day
Sat 17 Oct 2026, Mukasa Hardware. `python3 tools/day.py` prints each moment. A screen's clock and its figures must be the same moment. Main moment **19:05**: closed 18:12, 5,000 short, 12,249,000 in hand; sold 61,563,750 of 105,000,000; 32 decided, 6 stand out; nothing stuck. Morning **09:40**: 2 decided, none stands out, #0554 stuck in Checking with Denis. **08:02**: Fri 16 Oct not closed. The worked example everywhere: Ruth changed **Cement 50 kg markup 25% → 20%** at 15:20 (42,500 → 40,800, cost 34,000).

## The three boards
| Board | Phones | Agent screens to match |
|---|---|---|
| **Today** (`tools/today.py`) | 1 evening 19:05: hero (hello, ring of the goal with the pace tick, three `k.verdict` tiles), Worth a look with the top 3 (put back on the row where it can be, Call where not), On the move, who decided how many · 2 right after Put back on the cement row: the row settled, toast with Undo, Ruth told · 3 morning 09:40: Orders amber, #0554 stuck, who has it, Call Denis; Decided "All as usual" · 4 a calm day (use Sun-to-Fri style figures only if day.py gives them; otherwise 09:40 with nothing stuck is not allowed: draw 08:02 with Friday not closed, Call Esther) · 5 Money opened from its tile: in hand by account, in and out today, owed to us, to pay, the close; read-only, "On the desk" link · 6 Orders opened from its tile: stages, delivered today, the oldest in each; read-only · 7 the evening summary on a lock screen, opening Today | Today, TodayBusy, TodayGoalHit, TodayEmpty, Money, Track, Standing |
| **Log** (`tools/log.py`) | 1 Sat 17 Oct 19:05: hero with the week strip (decisions a day; amber mark where some stood out; other days' counts only as bars, unlabelled), chips All · Ruth · Esther · Moses, Worth a look (6), then the routine folded by person · 2 Ruth's 17 opened, one line each · 3 one decision, Cement markup: who, when, was → now drawn (cost, price then, price now on one track), which orders it touched only if day.py gives it, dock Put back 25% + Another value · 4 another value: 22% picked, price it makes (41,480), who hears, Set · 5 put back: the entry now shows both lines, Ruth's and Joseph's · 6 one that can't be put back: Voided #0545, what happened as a short trail (asked by Esther → voided by Ruth → refund given 200,000), Call Ruth, "A new order" · 7 a limit, On credit for Nansana: No limit → 1,500,000 · 14 days, Put back · 8 search, "Kato": every decision about Kato that day | Clients, ClientsPro, Client, ChangeOpen, ChangeCancel, Receipt, Find |
| **Team** (`tools/team.py`, board name `Team`) | 1 Team & rules: people by role with faces, pay a month 9,100,000 for 11; the numbers (shop's goal, prices a day 6, shop's markup 25%, hold after 21 days, evening summary 19:00) each with who set it last; set-up and For good folded · 2 Ruth opened: her jobs as switches, pay, Off today, Call · 3 switching off a job nobody else holds ("Void": warns "Nobody else can"), who hears · 4 Hire: name, phone, role tiles, pay, Send link (WhatsApp) · 5 November's goal 110,000,000 set, with October's result beside it and who hears · 6 Set-up: receipt preview edited in place, mobile payments, aisles · 7 For good: the hub (Save a copy, Restore, Delete for good, Clear) with what each keeps safe · 8 Delete for good: one customer that owes nothing (invent none: use "Nansana Hardware"? it owes; use the item "Wall plugs"), named in full, slide; a small second card shows Restore and Clear with the same guard | Profile, Standing, SignIn, Goal, GoalDone, ShopContact, DelSetup, ChangeCancel |

## The bar
An independent reviewer scores each phone out of 10 beside its Agent screen on: **consistency · five seconds (does he know the shop's state) · taps to step in · polish · in step with the role apps**. Every page must be at or above the Agent's. Score your own first, harshly, from the PNG; fix what is under 9.

## Report back (short)
Files, parts you added, anything in the docs or tools that is wrong, and your five scores per phone.
