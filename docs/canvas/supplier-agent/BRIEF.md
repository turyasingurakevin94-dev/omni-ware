# Brief for every Supplier design agent

> The first brief to the designers, kept as a record. Where it differs from the boards or `tools/`, the boards are right.

You draw ONE board of the Supplier app in the **Agent app's** design language. Design only: touch no app code, no migration, no other
board, no shared tool (`kit.py`, `day.py`, `handoffs.py`). The user is a trader at a market stall, on a cheap phone, who may read little.
They will use this only if it is quicker than a phone call.

## Read first
1. `docs/audit/buyer/agent-design-language.md`: THE language.
2. `docs/audit/supplier/flow.md` and `handover.md` §1–2: the day, the taps, the words. Use those words and no others.
3. `docs/canvas/accounts-agent/tools/kit.py` (every shared part) and `docs/canvas/supplier-agent/tools/kit.py` (what a supplier's app adds). `day.py`: every figure and time. `handoffs.py`: hand-offs and taps.
4. Agent screens, rendered: `/tmp/claude-0/s/938314178843/scratchpad/ref/*.png`. Open the ones named for your phones and match their polish: hierarchy, spacing, how much is shown rather than said.
5. A finished board in this format: `docs/canvas/accounts-agent/Today.png` and its `tools/today.py`.
6. Today's Supplier app: `/tmp/claude-0/s/938314178843/scratchpad/old/*.png` (what you replace).

## How to build
- Write `docs/canvas/supplier-agent/tools/<name>.py`: `import kit as k, day, handoffs`, compose, `k.board("<Name>", …)`. Under 400 lines. Run it from that folder.
- Never type a total: compute it from `day.py`, and assert that a total equals the lines you draw.
- A part the kit lacks goes at the top of your file in the kit's style; name it in your report.
- Render: `cd docs/canvas/supplier-agent && NODE_PATH=$(npm root -g) node ../store-agent/tools/shot.cjs /tmp/claude-0/s/938314178843/scratchpad/out <Name>.dc.html`, then **open the PNG, crop each phone at full size and look**. Repeat until nothing clips, overlaps, wraps badly, or hides under a dock or the tab bar.

## The board
2040 wide, height as needed (no big empty foot).
1. Title, one-line sub, `k.ids()` strips: hand-offs coming in (navy) and answers going out (red-soft), by number from `handoffs.py`.
2. Phones 360 × 780 with `k.page(num, title, time, screen, note)`, five columns of 360 with gap 40; the note is the taps line ("7 → 1").
3. One 360-wide white card, reserved: put `<!--SCORES-->` inside it. The lead fills it.
4. `k.states({...})`: all eight states (default, pressed, disabled, sending, success, error, offline, empty) for the main action of **every** phone. Phones that share an action share a block; the block's title says which phones. Each state is a real piece of the screen.
5. `k.taps([...])` with your jobs, before = `handoffs.cheapest(t)`, after = `sum(t[5])`: both sides' taps.

## Look
- Navy hero, warm paper body, white cards. **One red thing per screen: the slide's knob.** No + button. A row's action is a navy pill. No radial glow, no gradient card, no stamp, no torn paper.
- Every line of an ask starts at **Yes** (green tick). They touch only what is different.
- **Who waits**: every ask shows the person's face and name and how long ("Denis · 12 min"). **What they get back**: `k.told("Denis", "Yes · all 2")` only where `handoffs.py` has that push; `k.sees` where there is none.
- **What the shop does next** after an answer, shown as steps, not said.
- Show, don't say: ticks, counts, faces, bars, was → now. No sentence over six words. No instructions. Big figures, big targets.
- At most 4 blocks on a tab's first screen. Tap targets ≥ 44px. Text ≥ 12px. Contrast ≥ 4.5:1. Nothing clipped at 360. Leave the body ending above the tab bar (72px) or dock.
- Sending: spinner, never a green tick. Success: green, who was told, 10 s Undo. Error: red, what happened in plain words, Try again, the answer kept. Offline: amber, "Not sent yet", kept on this phone, sends itself.

## Never on a supplier's screen
A customer, an order number, a selling price, a margin, a markup, the shop's stock, another supplier, or that there is one ("stop 3 of 3", "buying elsewhere"). Task codes, PINV numbers, "rider", "portal", "proposal", "consignment", "approve". The shop is **Mukasa Hardware**; its people by first name with their job once ("Denis · Buyer").

## The bar
An independent reviewer scores each phone out of 10 beside its Agent screen: **consistency · taps to answer · at a glance · polish · in step with the shop's app**. Each must be at or above the Agent's. Score yourself first, harshly, from the PNG; fix whatever is under 9.

## The boards
| Board | Phones, in order | Agent screens |
|---|---|---|
| **Today** (`today.py`, 7 phones: 5 then 2 + scores) | 1 **Open** 08:40: from the invite link; Mukasa Hardware, Namanve Sheets, one red Open; the hero shows what comes (Yes → Denis, Ready, Paid) · 2 **PIN** 08:41: another phone; number kept, four digits, no button, Ask for a new PIN · 3 **An ask waits** 09:06: hero = Mukasa owes you 2,660,000, Sat 24 Oct; the ask answered on the card itself, two lines at Yes, the slide "Yes · all 2" on it · 4 **One line differs** 09:16: the ask open, Ridge cap at a new price 27,000 typed in place (pad in the dock), Out and how many on the same line, slide "Send · Yes, 1 new price" · 5 **Denis is coming** 11:50: Iron sheet G28 60, set to 56, what he pays in cash was → now, slide "Ready · 56 of 60" · 6 **Where it is** 14:56: Yes 09:17 → Ready 12:05 → Collected 13:40 → Paid 2,128,000 Cash → Checked in 14:55 agrees; Not right; and Ridge cap's new price still with Denis · 7 **Nothing waits** 17:10. Also draw the lock-screen notification with its own Yes (one 360 panel beside the scores) and the state "Not needed" | SignIn · SignIn · TodayBusy · Order, FindQty · OkelloOut, MukasaPay · Track · TodayEmpty, TodayGoalHit |
| **Prices** (`prices.py`, 4 phones + scores) | 1 **Moses asks 3** Mon 19 Oct 09:15: three lines at Same, slide "All same · 3", then the price list with age and Out · 2 **One changed**: Valley gutter 41,000 → 43,000 typed in place, slide "Send · 1 new, 2 same" · 3 **An item Moses wants** Sat 17 Oct 10:20: Valley flashing 3 m, 15 pcs, type the price, or Out · 4 **Your prices** later: the list, one item's sheet with Out / Have it, New price, cheaper for many, and Offer an item; Price saved from Moses shown | TodayBusy, ClientsPro · FindQty · ChangeAsk · Find, FindVariants |
| **Money** (`money.py`, 4 phones + scores) | 1 **Money** Sat 17 Oct 15:00: 2,660,000 owed, the day it comes, paid by month, today's 2,128,000 Cash from Denis, on time 11 of 12 · 2 **Bill 2207**: 70 × 38,000, came Sat 10 Oct, checked in, due Sat 24 Oct; Not right with its reasons as buttons that send in one tap to Esther · 3 **Paid** Sat 24 Oct 10:20: 2,660,000 Bank, transaction ID, from Esther, 0 owed · 4 **Goods left with Mukasa** in Katwe Fabricators' app: 10 left, 4 sold, 380,000 due Mon 19 Oct, 6 on the shelf. Also a small panel for Taken off 28,000 and Commission as lines | MoneyPro · Receipt, Track · GoalDone, MukasaPay · Client |

## Report back (short)
Files, parts you added, asserts, anything in the docs that is wrong, the words you needed that were missing, and your five scores per phone.
