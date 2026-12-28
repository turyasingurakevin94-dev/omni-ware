# Brief for every Accounts design agent

You draw ONE board of the Accounts app in the **Agent app's** design language. Design only: touch no app code, no migration, no other board, no shared tool. Accounts is where every shilling is booked, so a figure that doesn't add up fails the board whatever it looks like.

## Read first
1. `docs/audit/buyer/agent-design-language.md`: THE language. Follow it exactly.
2. `docs/audit/accounts/flow.md` and `handover.md`: the new day, the taps your screens must allow, the hand-offs and the words. Your screens use those words and no others.
3. `docs/canvas/accounts-agent/tools/kit.py`: every part you draw with. `tools/day.py`: every figure. `tools/handoffs.py`: hand-offs, taps.
4. Reference screens (Agent app, rendered): `/tmp/claude-0/s/569099087792/scratchpad/ref/png/*.png`. Open the ones named for your board and match their polish: spacing, hierarchy, how much is shown rather than said.
5. A finished board in this format: render or view `docs/canvas/sourcing-agent/Today.dc.html`.

## How to build
- Write `docs/canvas/accounts-agent/tools/<name>.py`: `import kit as k, day, handoffs`, compose, call `k.board("<Name>", …)`. Under 400 lines.
- **Never type a total or a sum.** Compute it from `day.py` (`book`, `drawer`, `with_denis`, `money_in`, `money_out`, `owes`, `owed`, `to_pay`, `BILLS_OF`, `LINES`, `PAY`, `WAGES`, `TRIP`, `SEND`, `ASK`, `COUNT`). A line's own amount comes from there too. Add asserts for each total you show: it equals the lines you drew (count any folded "+ 3 more" with its sum).
- Need a part the kit lacks (Accounts only: a count pad, a ledger row, a gap bar)? Write it at the top of your file in the kit's style, and name it in your report so it goes in the language file. Don't edit kit.py or day.py; if one is wrong, report it.
- Render: `cd docs/canvas/accounts-agent && NODE_PATH=$(npm root -g) node ../store-agent/tools/shot.cjs /tmp/claude-0/s/569099087792/scratchpad/out <Name>.dc.html`, then **open the PNG and look**. Crop and zoom each phone. Repeat until nothing clips, overlaps, wraps badly or hides under the dock.

## The board
2040 wide, height as needed (about 1720; set `h` so nothing is cut and there is no large empty foot).
1. Title, one-line sub, and `ids()` strips: which hand-offs come in (navy) and which answers go out (red-soft), by number from handoffs.py.
2. Four phones, 360 × 780, `k.page(...)`, in the order of the job. Under each, its note: `taps 5 → 3`.
3. To their right a panel 360 wide, reserved for scores: put `<!--SCORES-->` inside an empty 360-wide div with a white card's look. The lead fills it.
4. `k.states({...})`: all eight states of your board's MAIN action component: default, pressed, disabled, sending, success, error, offline, empty. Each a real piece of the screen (row, sheet or dock), not a label. **Every one of your four phones must have its eight states covered**: if two phones have different main actions, add a second `k.states` block for the other (max 3 blocks; say in the block's title which phones it covers).
5. `k.taps([...])` with the jobs your board does, numbers from `handoffs.B("job")`.

## Look
- Navy hero (first level tabs) or paper sheet; warm paper body; one red thing per screen (the FAB on a tab, the slide's knob in a sheet). On a tab the row's action is a navy pill.
- **Slide** for money leaving, a count, or the close. A tap with a 10-second Undo for the rest.
- Show, don't say: bars, chips, ticks, was → now, account tiles. No sentence longer than eight words on any screen. No explanations. No instructions.
- At most 5 blocks on a tab's first screen. If it feels full, fold.
- Tap targets ≥ 44px. Text ≥ 12px. Nothing clipped at 360. Nothing under the tab bar (72px) or dock: leave the body ending above it.
- Offline: the write is kept on this phone, "Not sent yet", and sends itself; amber. Error: red, what happened in plain words, Try again, the work kept. Sending: spinner, never a green tick. Success: green, who was told in the agreed words.
- Where it came from: `k.frm("GA", "#0550")`. Who hears: `k.told("Grace", "Corrected")` only when handoffs.py has that push; `k.sees(...)` when the other app only shows it.

## Words
Take payment · Paid · Deposit · Give change → Change given · Paid over · Being checked · Matches · Correct → Corrected · Kept as it was · Bill to send → Bill sent · Statement sent · Give cash → Gave · Cash back → Counted · With Denis · Agrees · Short · Over · Bill to record → Bill recorded · Goods left with us · Bonus asked → Bonus paid · Refund → Refund given · Void asked · Return asked · Credit asked · Promised · Promise recorded · To pay · Late · Not closed · Closed · Opening balance · Needs you · Same · Undo · Try again · Not sent yet.
Accounts are **Cash · Mobile · Bank**. A customer's bill is a **Bill**; a supplier's is a **bill** under the supplier's name. Order numbers `#0550`; a bill with no order in the data is named by its day ("Mon 14 Sep"). People by name, never "the Manager" or "the owner". Never: MoMo, round, invoice, ledger, consignor, variance, transfer, receipt (for money in), migration, task codes.

## The day
Sat 17 Oct 2026, Esther Auma (EA), Mukasa Hardware. Moments: 09:40 morning · 10:20 pays suppliers · 11:32 Denis asks · 11:46 given · 12:10 Nakawa's delivery recorded · 14:20 #0545 voided · 14:46 Denis counted · 15:05 refund · 15:40 Kyaligonza pays · 16:20 Peter brings an order's cash (his bonus went at 10:20) · 18:05 the close · 18:12 closed. Run `python3 tools/day.py` for what every figure is then. A screen's clock and its figures must be the same moment.

## The five areas
| Board | File | Phones | Agent screens to match |
|---|---|---|---|
| **Today** | `Today` | 1 morning 09:40: hero with in hand and Cash · Mobile · Bank; Needs you: Lubowa **Matches**, Faith's ask was → now **Correct**; To send 3 · 2 afternoon 14:30: Refund Kato, Denis is back 182,000, With Denis shown in the hero · 3 the count sheet for Denis's trip (three stops, given − paid = back; differs → type; paid over → "Pay Denis") · 4 all done, 16:45: nothing waits, what the day did | Today, TodayBusy, TodayEmpty, NextMove, Sent |
| **Owed** | `Owed` | 1 the list 09:40: total, age bar with the 21-day mark, five customers, Take on the row, promise and limit shown · 2 Kyaligonza's account: bills with their age, what was paid, statement, promise · 3 Take payment sheet: 860,000 Mobile, which bill it clears, transaction ID, slide · 4 Ask Ruth: a limit for Ggaba (now 2,000,000, asks 3,000,000, 14 days), and void / return reasons that send in one tap | Clients, ClientsPro, Client, MukasaPay, Standing |
| **+** | `Plus` | 1 the sheet as it opens: money out, amount pad, kinds, last kind chosen, from Cash, slide · 2 money in from a customer, who · 3 Bank the cash 800,000 (before → after of both accounts, 16:40) · 4 loan or asset in/out | Find, FindQty, FindCats, Order, MoveBasket |
| **Bills** | `Bills` | 1 to pay 09:40: total, a 14-day strip by due day against what is in hand, two due today ticked, slide in the dock · 2 one supplier: Nakawa, bills, the delivery at 12:10 to record, They owe us · 3 wages: 11 people, days off, total, last month's unpaid · 4 after paying 10:20: what was paid, from where, who is told, what is left | Money, MoneyPro, Goal, Receipt, OrderNew |
| **Cash book** | `Cash` | 1 the book 16:45: three accounts, the day's lines in and out by hour, with who took each, With Denis when he has cash · 2 the close 18:05: cash counted 273,000 against 278,000, Mobile and Bank **Same**, the 5,000 short explained by the slide · 3 closed 18:12: opening + in − out = counted, per account, Send pictures · 4 the days strip with a day Not closed, opened to close it with its own gap, and one closed day | GoalDone, Money, Track, Receipt, DelDone |

## The bar
An independent reviewer scores each phone out of 10 beside its Agent screen on six things: **consistency · taps · at a glance · polish · in step with the other side · figures add up**. Each must be at or above the Agent's. Score your own first, harshly, from the PNG; fix what is under 9.

## Report back (short)
Files, parts you added, asserts, anything in the docs that is wrong or missing, and your own six scores per phone.
