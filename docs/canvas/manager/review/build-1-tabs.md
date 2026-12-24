# Manager build: independent review 1, the tabs and the added pages (12 Nov 2026)

I drove the built app (`node tools/build-app.js manager` → `next/manager.html`) on `?demo` at 360×780. I reached every page by taps from Today and the tab bar, then compared it with its approved board PNG (`png/Orders.png`, `Money.png`, `Team.png`, `Added.png`, `Added2.png`). I scored it with the round-4 method: the five measures C · T · G · P · S (Consistency with the Agent app · Taps per decision · Glanceability · Polish · In step with the asker). The board score comes from `round-4.md` (Orders, Money, Team) and `added-1.md` (Added, Added2). For AD01 "Could not reach" I took the score after its fix, since the PNG now draws the fixed page. I used the switches `&at=1005`, `&at=1140`, `&state=twins|signed-out|no-reach|empty`, `&offline`, `&fail=<write>` and `&slow=1`. The screenshots are in the session scratchpad (`review-tabs/`).

I did not mark down the decided differences:
- the pace figures (+3.53M ahead, Faith −1.54M, Brian −0.28M, Faith "0.88M a day");
- Taken twice is not in the + count;
- "Statement · not in this app yet".

Checks run on every page: buttons under 44 px (counting the `::after` hit-area pads, so the 36 px row pills with a −4 px pad pass), text under 11 px (none anywhere), text clipped with an ellipsis, and the `--accent` red count. The red count passes everywhere: one per screen, either the + or one slide knob, and sheets with a slide have no +.

## Result

**6 of 19 pages are at or above their board on every measure. 13 are below.** One page (AD05, Denis's restock list) cannot be reached at all.

| # | Board page | How reached | Board C·T·G·P·S | Built C·T·G·P·S | At or above? |
|---|---|---|---|---|---|
| 1 | Orders p1 by stage | Today → `nav a[href='#orders']` | 9·8·8·8·9 | 9·8·8·**7**·**8** | no |
| 2 | Orders p2 one order #0552 | Orders → #0552 row | 9·9·8·8·9 | 9·9·8·8·9 | **yes** |
| 3 | Orders p3 Stuck | Orders → "Stuck 1" chip, or the #0554 row | 9·8·8·8·9 | 9·8·**7**·8·9 | no |
| 4 | Orders p4 To bill 10:05 | `&at=1005` Orders → Delivered column | 9·8·8·8·9 | 9·8·8·**7**·**8** | no |
| 5 | Money p1 | tab Money | 9·9·9·9·9 | 9·9·9·**8**·9 | no (minor) |
| 6 | Money p2 Kyaligonza | Money → lead card | 9·9·8·9·9 | 9·9·8·**8**·**8** | no |
| 7 | Money p3 promise sheet | p2 → Promise | 9·8·8·9·9 | 9·8·8·**8**·9 | no |
| 8 | Money p4 Ggaba 11:40 | `&at=1140` Money → Ggaba row → "OWES ›" | 9·8·8·9·9 | 9·**7**·8·**8**·**8** | no |
| 9 | Team p1 | tab Team | 9·8·9·8·9 | 9·8·9·8·9 | **yes** |
| 10 | Team p2 Faith's sheet | Team → Faith row | 9·9·8·8·9 | 9·9·8·8·9 | **yes** |
| 11 | Team p3 Goals and limits | Team → "SALES INVOICED ›" | 9·8·8·8·9 | 9·8·8·8·9 | **yes** |
| 12 | Team p4 Nudge Denis | Team → Denis tile | 9·8·8·8·9 | 9·8·8·**7**·**8** | no |
| 13 | Added AD01 Sign in | `&state=signed-out` | 9·9·9·9·9 | 9·9·9·9·9 | **yes** |
| 14 | Added AD01 Could not reach | `&state=no-reach` | 9·9·8·9·8 | 9·9·8·9·8 | **yes** |
| 15 | Added AD02 You | Today → RN disc | 9·9·8·9·9 | 9·9·8·**7**·9 | no |
| 16 | Added AD05 Denis's restock list | **no tap reaches it** (not by `#orders/stock` either) | 9·8·8·8·9 | not reachable, not scored | no |
| 17 | Added2 AD03 Change the limit | p4 → Change | 9·9·9·8·9 | 9·9·9·8·**8** | no |
| 18 | Added2 AD04 Look alike | p4 → Look alike Open | 9·9·8·8·8 | 9·9·8·8·**7** | no |
| 19 | Added2 AD04 Old books | p4 → Old books Open | 9·9·8·8·8 | 9·9·**7**·8·**7** | no |

What matched well:
- Orders p2: the Waits-on-Ruth card, the price track and "Faith · Denis see".
- Money p1: the bands sum to 6,679,000 and each figure is right.
- Money p4: the credit card, Limit now, Look alike and Old books are all as drawn.
- Team p1–p3.
- Sign in.
- The Nudge states on Orders p1: pressed, Nudging, "Nudged Denis · 09:40" with Undo, and offline "Waits".
- The Limit sheet: the pressed state with the now 2M and 3M ticks and "Left 1,385,000", plus its sending and error states.
- The error words on the merge slide ("Not merged · Try again").

## GAPS

### Blocking

1. **AD05 Denis's restock list cannot be reached.** `orders/stock` is registered in `src/apps/manager/orders/index.tsx`, but no `nav.push('orders/stock')` exists anywhere. A deep link (`#orders/stock`) also falls back to Today. On the board the page has a back button from Orders. Result: a dead page, and its "Not yet" and "Go ahead" answers cannot be given.
2. **Orders p1, Ggaba #0556 age.** The board says "0 h 50 m / 2 h". The app says "1 h 20 m / 2 h", because the demo order has `stageAt 08:20` while the cancel ask is at 08:50. Kyaligonza agrees (1 h 05 m), so either the demo stage time or the bar's meaning is wrong. Wrong figure.
3. **Orders p1, hero "1 stuck" link.** It is a 35×24 button with no hit-area pad. Under 44 px.
4. **Orders p1, #0551 row.** The name is clipped to "Nansana Hardwa…" at 360.
5. **Orders p1, error state.** The sub line is clipped: "Nudge Denis · #0…". The board reads "Nudge Denis · #0554".
6. **Orders p4, success word.** After Bill it, the strip reads "**Bill it** · 567 · #0561". The board reads "**Invoiced** · 567 · #0561 · Undo 10 s", the result word and not the verb. The board's "Grace sees: Invoiced" line is also missing.
7. **The Undo strip covers the page title** on pushed pages: To bill, Kyaligonza and Ggaba. During the slide-in it also overlaps the title text ("Merged · Ggaba Stores" over "Ggaba Stores"). For 10 s it hides the title and half the back button. The board draws the success state inline in the row or card, or as a push card, never over the head.
8. **Orders p4, Taken twice.** The board's default (twin card with Open / Both are real, 5 bills, 1,493,567, Bills itself 748,000) cannot be reproduced:
   - by default, #0545 is invoiced, so the page shows the disabled slide;
   - with `&state=twins`, the head reads **To bill 6 · 1,813,567 · Bills itself 1,068,000**, because #0545 joins Bills itself.

   Board or app: pick one.
9. **Orders p4, disabled "Billed first · ask for a void".** It is drawn as a full navy slide with a knob, so it looks live. The board draws it greyed (#F1EEE8 track, grey lock).
10. **Money p2, offline.** The amber "No signal · it sends when back · 1 waiting" banner is in the DOM but sits under the navy dock, so it cannot be seen. The board shows the banner and a "Waits" row. Missing state on the debtor page.
11. **Money p2 and p4, "OWES ›".** It is 320×22 on p2 and 320×14 on p4, and it is the **only** way from a debtor to the customer page (Money p4: limit, look alike, old books). Under 44 px, and a hidden route. Taps from the app to Ggaba's credit card become Money → row → OWES ›, against "1 tap on the card" on the board.
12. **Money p3, after "Promised".** The new open promise is drawn at the right end of the track, on top of the word "today", and the two overlap. It should sit at Mon 19, after today.
13. **Money p3, day chips.** Sun to Fri are each 43×64 (under 44 wide). "Pick a day later" is 328×39.
14. **Money p4 / AD03, the credit ask stays after a Save.** After Save · Limit 3,000,000 from the Change sheet, Esther's ask card is still there and now reads "3,000,000 › 3,000,000 · 14 days", with its answers still live. The answer is broken: setting the limit should answer D-32, or the card should say it is done.
15. **AD04 Look alike, success.** The toast "Merged · Ggaba Stores" has no Undo. The board's success state is "Merged · Ggaba Stores · 7 orders · 1,615,000 · Undo 10".
16. **AD04 Old books, the figures disagree.**
    - The sheet says Owes 1,615,000 → **1,905,000** and "95,000 left".
    - The demo already counts the 290,000 inside 1,615,000. The debtor page lists "Thu 1 Oct · old books · 290,000" plus 1,325,000.
    - After the slide, owes stays 1,615,000, and the card reads "Old books · **0 left**", a phrase that is in neither the board nor the glossary.

    Wrong figure and wrong word.
17. **Team p4, Nudge Denis error.** The dock's "Try again" button is squashed to **328×19** at the bottom edge (it is clipped). On the board it is a full 44 px "Try again" pill.
18. **AD02 You.**
    - The RN avatar is stretched into a 128×56 navy pill. It should be a 56 px disc.
    - "Manager · Mukasa Hardware" wraps to two lines.
    - The push toggle is 52×32 and the row is not the button. Under 44 px.

### Minor

19. Orders p1 and p3 have no search button in the hero (the board has one at the top right).
20. Orders p2 shows the age chip as "2 h 10". The board has "2 h 10 m".
21. Orders p3:
    - "Denis holds it · **3 orders**", where the board has "**trip at 11:30**". This loses the one fact that says when he can act.
    - "Give it to Moses · Sourcing", where the board has "Sourcing · finds items".
22. Orders p4: the Bills itself rings use a clock glyph. The board uses the lightning bolt ("bills itself").
23. Orders and To bill, offline: the amber banner sits at the bottom above the bar. The board draws it at the top of the list.
24. Money p1: the active Money tab icon renders as a solid navy block, and the note detail is lost. The other active icons keep their shape.
25. Money p3, error: the board makes the dock an error card ("Promised · Mon 19 / Not saved · no signal / Try again"). The app keeps the "Promised …" button with a red "Not saved · Try again" line above it. It is readable but not as drawn.
26. AD03, disabled: "Grace sees **Limit 2,000,000 · 14 days**" shows over "Nothing to save". She would see nothing.
27. Team p4:
    - "Buyer · 3 orders", where the board has "Buyer · trip from 11:30".
    - The push preview breaks "2 / h 40 m" across lines.
28. AD01 Could not reach: a wifi-off glyph, where the board has cloud-off.
29. Empty states that cannot be shown on demo: "Nothing stuck · nothing to bill", "Nobody owes" and Team "Nothing in hand" exist in code, but `&state=empty` only empties the queue, so I did not check them against the board.

The page and state with nothing to report:
- Sign in;
- every Team p3 state: default, Sending…, "November · set" with Undo 10 s, and Nothing to save.

## Round 2 (12 Nov 2026, after the fixes)

I rebuilt the app (`node tools/build-app.js manager`) and drove every page and state again at 360 px on `?demo`, by taps. Screenshots are in the scratchpad (`review-tabs/r2/`). The restock list is now reached from Orders → "Denis's list" chip → Denis's restock list card. That is the new "THE WAY IN" card on the Added board.

**Result: 11 of 19 pages are at or above their board on every measure (round 1: 6). 8 are below. 7 blocking gaps are left.**

### Round 1 gaps now fixed (checked in the app)

| Round 1 gap | Fixed |
|---|---|
| 1 | Restock list reached |
| 3 | "1 stuck" has a 44 px pad |
| 4 | "Nansana Hardware" wraps instead of being clipped |
| 5 | Error line wraps to "Nudge Denis · #0554" |
| 6 | "Invoiced · 567 · #0561" inline, with "Grace sees: Invoiced" |
| 8 | Twins: 5 · 1,493,567 · Bills itself 748,000, as on the board |
| 9 | Locked void slide is grey |
| 10 | Debtor offline banner shows above the dock, with a "Waits" row |
| 11 | "OWES ›" is padded |
| 12 | The promise mark sits right of today, labelled "19 Oct" |
| 13 | Day chips are 44 px |
| 14 | Saving the limit answers Esther's ask, and the card goes |
| 16 | Old books: owes 1,905,000, 95% of 2M |
| 17 | Team "Try again" is full size |
| 18 | You: round avatar, toggle 44 px |

On Orders p1, the inline Undo strip in the row also no longer covers anything.

### Scores, round 2 (board → built)

| # | Page | Board | Built | At or above? |
|---|---|---|---|---|
| 1 | Orders p1 | 9·8·8·8·9 | 9·8·8·**7**·**8** | no |
| 2 | Orders p2 #0552 | 9·9·8·8·9 | 9·9·8·8·9 | yes |
| 3 | Orders p3 Stuck | 9·8·8·8·9 | 9·8·**7**·8·9 | no (minor only) |
| 4 | Orders p4 To bill | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 5 | Money p1 | 9·9·9·9·9 | 9·9·9·**8**·9 | no (minor only) |
| 6 | Money p2 Kyaligonza | 9·9·8·9·9 | 9·9·8·**8**·9 | no |
| 7 | Money p3 Promise | 9·8·8·9·9 | 9·8·8·9·9 | yes |
| 8 | Money p4 Ggaba | 9·8·8·9·9 | 9·8·8·**8**·9 | no |
| 9 | Team p1 | 9·8·9·8·9 | 9·8·9·8·9 | yes |
| 10 | Team p2 Faith | 9·9·8·8·9 | 9·9·8·8·9 | yes |
| 11 | Team p3 Goals | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 12 | Team p4 Nudge Denis | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 13 | AD01 Sign in | 9·9·9·9·9 | 9·9·9·9·9 | yes |
| 14 | AD01 Could not reach | 9·9·8·9·8 | 9·9·8·9·8 | yes |
| 15 | AD02 You | 9·9·8·9·9 | 9·9·8·9·9 | yes |
| 16 | AD05 Restock list | 9·8·8·8·9 | 9·8·8·**7**·**8** | no |
| 17 | AD03 Change the limit | 9·9·9·8·9 | 9·9·9·8·9 | yes |
| 18 | AD04 Look alike | 9·9·8·8·8 | 9·9·8·8·**7** | no |
| 19 | AD04 Old books | 9·9·8·8·8 | 9·9·8·**7**·8 | no |

### Gaps left

#### Blocking

R2-1. **The success toast still covers the head on pushed pages.** "Nudged Grace · Undo", "Limit set · 3,000,000 · Undo", "Merged · Ggaba Stores", "Opening balance · 290,000" and "Not yet · Cement 50 kg · Undo" each sit over the back button and the page title for 10 s. The places are the debtor, the customer and the restock list. The inline strips on Orders and To bill are fixed; this toast is not. (Pages 6, 8, 16, 17, 19.)

R2-2. **AD04 Look alike, success has no Undo.** The toast reads only "Merged · Ggaba Stores". The board reads "Merged · Ggaba Stores · 7 orders · 1,615,000 · Undo 10".

R2-3. **AD05 restock list has two reds.** The weeks-left bar on Iron sheet uses `--accent` #C93A30 (`.mg-stk-weeks.bad i.on`, `src/apps/manager/orders/stock.css:33`), on top of the +. The board uses `--bad` #8E2A22.

R2-4. **AD05 error words.** `&fail=restock` shows "Not sent · tell Kevin · code MG-502". The added-1 review already ruled codes off the phone (NET-TIMEOUT). The house error is "Not sent · Try again".

R2-5. **Orders p1, the Denis's list chip is clipped.** Once selected, the chip stays cut to "Den…" at the right edge, because the chip row does not scroll to it. The board draws the row swiped, with "Denis's list 3" in full.

R2-6. **Orders p1, Ggaba #0556 age is still wrong.** The app says "1 h 20 m / 2 h"; the board says "0 h 50 m / 2 h" (demo `stageAt 08:20`, ask at 08:50). This was not in the fix list.

R2-7. **AD04 Old books, the finished card reads "Old books · 0 left".** That is a new phrase, it is not in the glossary, and nothing on the board matches it. The board's success state moves the dock on to the next thing.

#### Minor

R2-8. Orders p3 and Team p4 say "Denis holds it · 3 orders" and "Buyer · 3 orders". The board says "trip at 11:30" and "trip from 11:30". The restock head also lacks "next trip 11:30".

R2-9. The restock card on Orders wraps to "…4,450,000 · 1 / not yet". The board has one line, "this trip · 3 lines · 4,450,000".

R2-10. The restock rows use product photo tiles. The board uses line icons in a neutral tile.

R2-11. The active Money tab icon is still a solid navy block.

R2-12. Round 1 minors 19–29 that are not listed above are unchanged.

## Round 3 (24 Dec 2026, after the round 2 fixes)

I rebuilt the app (`node tools/build-app.js manager`) and drove every page and state again at 360×780 on `?demo`, by taps from Today and the tab bar. I used the same switches as before. Writes with an Undo send after their 10 s window, so I waited 11.5 s before I read the sending, error and offline states. The screenshots are in the session scratchpad (`review3-tabs/`). On every page I checked targets under 44 px (none), text under 11 px (none), text clipped with an ellipsis, and the `--accent` count.

I did not mark down the decided differences:
- spec Q6 (pace, day 17 of 31) and Q7;
- the §6 rules: #0556 reads 1 h 20 m because a stage's clock runs from the stage's own time; a slide has no Undo, the merge included; a refund goes back the way it was paid;
- the Statement button, which says it is not in this app;
- "Not sent · Try again" with no code;
- the Old books card, which leaves once the opening balance is set.

This closes R2-2, R2-6 and R2-7.

**Result: 13 of 19 pages are at or above their board on every measure (round 1: 6, round 2: 11). 6 are below. 4 of them have blocking gaps (To bill, Kyaligonza, Ggaba, the restock list). Stuck and Money p1 are below on minor gaps only. AD03 drops to below because of a clipped error line.**

### Round 2 gaps now fixed (checked in the app)

| Round 2 gap | Fixed |
|---|---|
| R2-1 (in part) | On the debtor and the customer page the toast now sits under the hero, so the head and back button stay clear. It still covers the head on To bill and on the restock list: see R3-1. |
| R2-2 | Decided: the merge is a slide, so it has no Undo |
| R2-3 | The restock weeks bar uses `--bad` #8E2A22. One red per screen. |
| R2-4 | `&fail=restock` reads "Not sent · Try again", with no code |
| R2-5 | Tapping "Denis's list 3" scrolls the chip row, so the chip shows in full |
| R2-6 | Decided (§6): 1 h 20 m is #0556's stage clock |
| R2-7 | Decided: the Old books card leaves once the opening balance is set. The figures are right: owes 1,905,000, 95 % of 2M, "95,000 left". |
| r1-25 | Money p3 error: the dock is now the error card ("Promised · Mon 19 / Not saved / Try again"), as drawn |
| r1-26 | AD03 disabled: no "Grace sees" over "Nothing to save" |
| r1-27b | The Team p4 push preview keeps "2 h 40 m" on one line |

### Scores, round 3 (board → built)

| # | Page | Board | Built | At or above? |
|---|---|---|---|---|
| 1 | Orders p1 | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 2 | Orders p2 #0552 | 9·9·8·8·9 | 9·9·8·8·9 | yes |
| 3 | Orders p3 Stuck | 9·8·8·8·9 | 9·8·**7**·8·9 | no (minor only, R3-8) |
| 4 | Orders p4 To bill | 9·8·8·8·9 | **8**·8·8·**7**·9 | **no** (R3-1, R3-2) |
| 5 | Money p1 | 9·9·9·9·9 | 9·9·9·**8**·9 | no (minor only, R3-12) |
| 6 | Money p2 Kyaligonza | 9·9·8·9·9 | 9·9·8·**8**·**8** | **no** (R3-3) |
| 7 | Money p3 Promise | 9·8·8·9·9 | 9·8·8·9·9 | yes |
| 8 | Money p4 Ggaba | 9·8·8·9·9 | 9·8·8·**8**·**8** | **no** (R3-4) |
| 9 | Team p1 | 9·8·9·8·9 | 9·8·9·8·9 | yes |
| 10 | Team p2 Faith | 9·9·8·8·9 | 9·9·8·8·9 | yes |
| 11 | Team p3 Goals | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 12 | Team p4 Nudge Denis | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 13 | AD01 Sign in | 9·9·9·9·9 | 9·9·9·9·9 | yes |
| 14 | AD01 Could not reach | 9·9·8·9·8 | 9·9·8·9·8 | yes |
| 15 | AD02 You | 9·9·8·9·9 | 9·9·8·9·9 | yes |
| 16 | AD05 Restock list | 9·8·8·8·9 | 9·8·8·**7**·**8** | **no** (R3-1, R3-3) |
| 17 | AD03 Change the limit | 9·9·9·8·9 | 9·9·9·**7**·9 | **no** (R3-5) |
| 18 | AD04 Look alike | 9·9·8·8·8 | 9·9·8·8·8 | yes |
| 19 | AD04 Old books | 9·9·8·8·8 | 9·9·8·8·8 | yes |

Each page's verdict:
- **Orders p1.** It now matches its board: the chip row, the Nudge states (pressed, Nudging, "Nudged Denis · 09:40" + Undo, the error card, "Waits") and Give it to Moses. The minors are R3-9 and r1-19.
- **To bill.** The default, Bill it ("Invoiced · 567 · #0561", "Grace sees: Invoiced"), its error card and the disabled void slide match. The twin's open state fails: see R3-1 and R3-2.
- **Money p3.** Every state matches, including the "19 Oct" mark right of today.
- **Team.** All four pages and their states match: Nudged with Undo 10 s, Given · 09:40, November · set, Waits, and Try again at full size.
- **AD04.** Merging, the error dock and the offline "Waits for signal" match. The figures after the merge and after the opening balance are right.

### Gaps left

#### Blocking

R3-1. **The success toast still covers the head on two pages.**
- **To bill, after the twin slide.** "Cancelled · #0545 · keep #0544" sits over the back button and "To bill 4".
- **Denis's restock list.** "Not yet · Cement 50 kg · Undo" and "Go ahead · Ridge cap 3 m · Undo" sit over the back button and the title.

The toast keeps its place until the next tap, not only for 10 s. The debtor and the customer page now place it under the hero, so these two pages are the ones left behind.

R3-2. **To bill, the twin's open state (`&state=twins` → Taken twice → Open).**
- The slide's label is clipped under the knob: it reads "Cancel #0… keep #0544" (`.ow-slide`, 302 px wide).
- The page then shows two `--accent` reds, the slide knob and the +.

Every other page keeps one red, and sheets with a slide have no +.

R3-3. **A failed write leaves its success toast up, and the toast contradicts the error.**
- **Kyaligonza, `&fail=nudge`.** "Nudged Grace · Undo" stays on screen above the red "Not sent · Try again" banner.
- **Restock list, `&fail=restock`.** "Not yet · Cement 50 kg · Undo" stays at the top while the row moves back and the banner reads "Not sent".

Ruth sees "Nudged" and "Not sent" at the same time.

R3-4. **Ggaba, Esther's credit ask answered on the card fails silently (`&at=1140&fail=limitAsk` → "Limit 3,000,000 · 14 days").**
- After the 10 s window, the ask card comes back and the limit stays at 2,000,000.
- There is no "Not sent · Try again" anywhere on the page (no `role=alert` element).
- The toast "Limit 3,000,000 · 14 days · Undo" stays up.

The same write from the Change sheet does show its error, so only the card path is broken. This is a write that looks done but is not.

R3-5. **AD03 error, the dock's error card is clipped.** It reads "Limit 3,000,000 · 1…" over "Not saved". The board has "Limit 3,000,000" on one line and "Not saved · no signal" on the next.

#### Minor

R3-6. On the debtor and the customer page, the toast sits under the hero but covers the first card for as long as it stays:
- Kyaligonza: the first bill;
- Kyaligonza offline: the "Promised · 2,310,000 · Waits" row, which is the state's one proof;
- Ggaba: the "Limit now" card and Esther's ask head.

The board draws these successes in place.

R3-7. Two error messages for one failure:
- **Orders p1 nudge.** The inline "Not sent / Nudge Denis · #0554" card also gets a bottom banner, "Not sent · Try again".
- **AD04 merge.** The dock reads "Not merged · Try again" and a banner above it reads "Not sent · Try again". These are two words for one failure, and the board draws only the dock.

Also, the inline error's sub line wraps to "Nudge Denis · / #0554".

R3-8. These still name an order count where the board names Denis's trip time:
- Stuck reads "Denis holds it · 3 orders" (board: "trip at 11:30");
- Team p4 reads "Buyer · 3 orders" (board: "trip from 11:30");
- the restock head has no "next trip 11:30".

Stuck also reads "Give it to Moses · Sourcing" (board: "Sourcing · finds items").

R3-9. The offline banner sits at the bottom, above the bar, on Orders, To bill, Money and the debtor. The board draws it at the top of the list. Money offline also lacks the board's "1 waiting to send" pill in the head; it reads "Updating · saved 09:38".

R3-10. Ggaba offline, after Save from the Change sheet:
- the toast reads "Limit set · 3,000,000", where the board reads "Limit 3,000,000 · 14 days · Waits";
- Esther's ask card stays live, so it can be answered a second time while the first answer waits.

R3-11. AD04 merge:
- the toast has no sub line (the board: "7 orders · 1,615,000");
- while Merging, the track fills with `--accent` at 35 % (`.ow-sslide-f`), where the board keeps the track navy with the red spinner knob.

R3-12. The active Money tab icon is still a solid navy block.

R3-13. These are unchanged:
- **Restock list.** Photo tiles instead of line icons. The Orders way-in card wraps to "· 1 / not yet".
- **Orders p2.** The age chip reads "2 h 10" (board: "2 h 10 m").
- **Orders.** No search button in the hero.
- **To bill.** The Bills itself rings use a clock glyph, not the bolt.
- **AD01 Could not reach.** A wifi-off glyph, where the board has cloud-off.
- **Empty states.** `&state=empty` still only empties the queue, so "Nothing stuck · nothing to bill", "Nobody owes" and "Nothing in hand" could not be checked.

## Round 4 (24 Dec 2026, after the round 3 fixes, with the five Added3 pages)

I rebuilt the app (`node tools/build-app.js manager`) and drove every page and state at 360×780 on `?demo`, by taps from Today and the tab bar, with `&at=`, `&state=twins|gate|markup|empty|signed-out|no-reach`, `&offline`, `&fail=<write>`, `&clash=<write>` and `&slow=1`. Slides were real drags. I waited 11.5 s after a tap with Undo before I read sending, error and offline. Screenshots: the session scratchpad, `review4-tabs/`. On every page I checked targets under 44 px (counting `::after` pads), text under 11 px, text cut with an ellipsis, and the `#C93A30` red count (one per screen everywhere; sheets with a slide grey the +).

The five new pages are scored against `Added3.png` and the round-2 board scores in `added-3.md`. Not marked down, as decided: Markups steps 1 % (spec 04 §2h, from the old app); Wall plugs 1,500 → 1,875 (BRIEF); an Undo toast stays after its 10 s until the next tap (`ui/toast.tsx`); everything round 3 listed as decided.

**Verdict: not yet. 14 of 24 pages are at or above their board on every measure (round 3: 13 of 19). Every round-3 blocking gap is fixed. Six new blocking gaps, all on the new pages and the restock list. None of the five Added3 pages is at its board yet; Details is below on minor gaps only.**

### Round 3 gaps, checked again

| Gap | Now |
|---|---|
| R3-1 toast over the head | **Fixed.** To bill after the twin slide and the restock list put "Cancelled · #0545 · keep #0544" and "Not yet · Cement 50 kg · Undo" under the hero; back button and title clear. |
| R3-2 twin slide | **Fixed.** The label reads "Cancel #0545 · keep #0544" in full; the + greys while the slide is open, so one red. |
| R3-3 success toast after a failed write | **Fixed.** Kyaligonza `&fail=nudge` and the restock list `&fail=restock` show only "Not sent · Try again"; the restock row moves back. |
| R3-4 Ggaba credit ask on the card, `&fail=limitAsk` | **Fixed.** After 10 s the ask card comes back, the limit stays 2,000,000, and "Not sent · Try again" shows. No toast left. |
| R3-5 AD03 error card clipped | **Fixed** (no ellipsis). It now wraps "Limit 3,000,000 · 14 / days" over "Not saved" (minor R4-13). |
| R3-7 two error messages | **Fixed on Orders p1 and the merge**, not on the Old books slide, and a clash still says it twice: see R4-7. |
| R3-6, R3-8 … R3-13 (minor) | R3-11a fixed (the merge toast has "7 orders · 1,615,000"). R3-6, R3-8, R3-9, R3-10, R3-11b, R3-12, R3-13 unchanged. |

### Scores, round 4 (board → built)

| # | Page | How reached | Board | Built | At or above? |
|---|---|---|---|---|---|
| 1 | Orders p1 | tab Orders | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 2 | Orders p2 #0552 | Orders → #0552 | 9·9·8·8·9 | 9·9·8·8·9 | yes |
| 3 | Orders p3 Stuck | Orders → "1 stuck" | 9·8·8·8·9 | 9·8·**7**·8·9 | no (minor only, R3-8) |
| 4 | Orders p4 To bill | `&at=1005` → Delivered | 9·8·8·8·9 | 9·8·8·8·9 | **yes** (was no) |
| 5 | Money p1 | tab Money | 9·9·9·9·9 | 9·9·9·**8**·9 | no (minor only, R3-12) |
| 6 | Money p2 Kyaligonza | Money → lead card | 9·9·8·9·9 | 9·9·8·**8**·9 | no (minor only, R4-8) |
| 7 | Money p3 Promise | p2 → Promise | 9·8·8·9·9 | 9·8·8·9·9 | yes |
| 8 | Money p4 Ggaba | `&at=1140` → Ggaba → OWES › | 9·8·8·9·9 | 9·8·8·**8**·9 | no (minor only, R4-8, R4-9, R4-13) |
| 9 | Team p1 | tab Team | 9·8·9·8·9 | 9·8·9·8·9 | yes |
| 10 | Team p2 Faith | Team → Faith | 9·9·8·8·9 | 9·9·8·8·9 | yes |
| 11 | Team p3 Goals | Team → SALES INVOICED › | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 12 | Team p4 Nudge Denis | Team → Denis | 9·8·8·8·9 | 9·8·8·8·9 | yes |
| 13 | AD01 Sign in | `&state=signed-out` | 9·9·9·9·9 | 9·9·9·9·9 | yes |
| 14 | AD01 Could not reach | `&state=no-reach` | 9·9·8·9·8 | 9·9·8·9·8 | yes |
| 15 | AD02 You | Today → RN | 9·9·8·9·9 | 9·9·8·9·9 | yes |
| 16 | AD05 Restock list | Orders → Denis's list 3 → card | 9·8·8·8·9 | 9·8·8·**7**·9 | **no** (R4-6) |
| 17 | AD03 Change the limit | p4 → Limit now · Change | 9·9·9·8·9 | 9·9·9·8·9 | **yes** (was no) |
| 18 | AD04 Look alike | p4 → Look alike · Open | 9·9·8·8·8 | 9·9·8·8·8 | yes |
| 19 | AD04 Old books (Ggaba) | p4 → Old books · Open | 9·9·8·8·8 | 9·9·8·8·8 | yes (minor R4-7) |
| 20 | Added3 Details | p4 → Details · Change | 9·9·9·8·9 | 9·9·**8**·8·9 | no (minor only, R4-9) |
| 21 | Added3 Markups | Money's last row | 9·9·9·8·8 | 9·9·**8**·8·8 | **no** (R4-4) |
| 22 | Added3 Move it on #0549 | Orders → #0549 | 9·9·9·8·8 | 9·9·**8**·8·8 | **no** (R4-1) |
| 23 | Added3 Give a trip | Team → Denis → Give it to | 9·9·8·9·8 | 9·9·8·**7**·**7** | **no** (R4-5) |
| 24 | Added3 Old books · Nansana | **no tap reaches it**; scored by `&push=payment.ask.decided:customerId=nansana` | 9·9·9·8·8 | 9·**8**·**8**·8·8 | **no** (R4-2, R4-3) |

What matches well on the new pages:
- **Details.** The sheet over Ggaba, the three 52 px fields, "was ~~0772 418 330~~ · changed", "Save · new phone", "Nothing to save" greyed, and the error dock "New phone · Ggaba / Not sent · Try again" with the typing kept, exactly as drawn.
- **Markups.** The navy hero with −/+ and the item bar, the 20 / 25 / 30 % rungs at 33,600 / 35,000 / 36,400, the rivals track, "Markup 25% · 35,000" with Undo, the "its own" chip, "Save · 1 markup" with a spinner, "Saved · 1 markup · Goes in the owner's log · Undo", "Every item has a markup", and the "1 markup · Not saved · Try again" dock.
- **Move it on (#0549).** "Ssali drives it · On the road · not marked delivered", Yourself On the road › Delivered, "Bills itself 24 h after delivery", one navy "Move it on · Delivered", "Brian sees: Delivered", Moving, "#0549 · Delivered · Brian sees it · Undo", Waits offline, and the error card. On #0554's page (by push) the disabled "Waits on Ndeeba's yes" with the lock, and with `&state=gate` "Kept in Checking · Checking › Buying · Ndeeba's yes · asked 07:00 · no reply · Nudge Denis · Close", both as drawn.
- **Give a trip.** "Buyer · trip from 11:30", the navy-outline segment, Trip · 11:30 with the three stops and orders, "Who rides it · 1 free" with Joy Namata (Store · may ride a trip · free) and Denis (has it now), the `trip.sent` lock card, "Joy · Denis see · Given to Joy", Waits offline, the error dock.
- **Old books · Nansana.** 180,000 / Another amount / Another day, the keypad with "since 1 Oct · owes 0 → 150,000", the slide "Opening balance · 150,000", the day strip, "Waits for signal" offline; after the slide Nansana owes 150,000 and the card leaves.

### Gaps left

#### Blocking

R4-1. **Move it on: #0554's page cannot be reached by a tap, so the disabled state and "Kept in Checking" only show from a push.**
- The #0554 card on Orders opens Stuck (`OrderCard.tsx:77`); only the Enter key opens the order (`:78`), so tap and key disagree.
- Stuck has no "Yourself · Waits on Ndeeba's yes" row and no way to the order. Today's "#0554 stuck" watch row does nothing on tap.
- The board draws #0554 as a dashed row on #0549's page ("#0554 · Checking · Waits on Ndeeba's yes"); the built #0549 page has no such row.

Put the disabled row where the board has it (or on Stuck), so a tap reaches it.

R4-2. **Old books · Nansana cannot be reached by a tap.** Nansana owes 0, so it is not in Money's list, and the customer page opens only from a debtor's "OWES ›". Only the `payment.ask.decided` push opens it. Its Details card is also clipped: "0782 119 450 · Nansa…".

R4-3. **Old books · Nansana shows two figures for one balance.**
- After Another amount 150,000, the big card still reads "Old books · from the fresh start · 1 Oct · **180,000**", over "Owes 0 → 150,000" and the slide "Opening balance · 150,000".
- After Another day → Thu 15, the head reads "since 15 Oct" and the bill row "since 15 Oct", but the card still says "1 Oct".

The largest figure on the sheet is not the one the slide saves. The card should follow the amount and the day.

R4-4. **Markups offline: a saved step disappears.** With `&offline`, Timber + → Save puts the row back to 25 % · 11,250, the bar back to "Shop's 25% · 6", and the dock goes. The only sign is a toast "Saved · 1 markup · Waits for signal" that leaves on the next tap. The board's offline state has the rows read "Waits". Ruth would think it was lost and step it again. (The To set card does show Waits.)

R4-5. **Give a trip: the success is clipped, and after it the sheet gives the wrong reason.**
- The held strip reads "Given to Joy · 09:…" (ellipsis). The board reads "Given to Joy · trip 11:30 · Joy · Denis see it · Undo 10".
- After the 10 s the sheet flips to Nudge. The disabled "Give it to" is drawn as the white selected segment, struck through, with "only Denis buys" under it. Denis has just given his trip away, so the reason is wrong. Nothing on the sheet says Joy has the trip now.

R4-6. **Restock list: after Not yet on Cement, its row clips to "1,360,000 · 6 weeks l…"** (the Go ahead pill takes the width).

#### Minor

R4-7. One failure is still said twice in two places:
- **Old books slide** (Ggaba and Nansana, `&fail=opening`): the dock reads "Not sent · Try again" and a bottom banner "Not sent / Try again" also appears, as the merge did in round 3.
- **A clash** (`&clash=moveOn`, `&clash=markup`, `&clash=giveTrip`): the inline card or dock reads "Not sent · Try again" and the band reads "Someone else just did this · Refreshed". `shell/store.ts` says a clash is said once, by the band. "Try again" is also the wrong answer to "someone else did it".

R4-8. R3-6 is unchanged, and the new pages do the same. The under-hero toast covers the first card while it stays:
- Kyaligonza: the first bill;
- Ggaba: Limit now;
- To bill: the "Can't bill itself" head;
- the restock list: the first row;
- Markups: the To set head;
- Details offline: the "Waits" row, the state's one proof;
- Nansana: Limit now.

R4-9. Details:
- About 75 px of empty band sits between Area and the dock. The board's round-2 fix pulled the dock up.
- After the phone changes to 0701 266 914, Look alike still reads "**Same phone**" over two different numbers.

R4-10. Markups:
- "Moses listed it" draws an 8 px "ML" avatar, text under 11 px (the board has a ring glyph).
- The stepper reads "25 %" with a space.
- After Markup 25% on PVC, the bar counts "its own · 2" but PVC's row has no "its own" chip, because it equals the shop's.

R4-11. Move it on:
- The note uses a spark glyph and the button a chevron; the board has the bolt and an arrow.
- The line reads "Shelf" with no "Packed" chip and no "price approved 07:55 · Ruth".
- The error card wraps "#0549 · Move it / on".
- An order opened from a push shows "Someone else just did this" (the `gone` route) with the Today tab lit.

R4-12. Give a trip:
- Sending reads "Sending…" (the board: a spinner on "Give it to Joy").
- The empty words are still "only Denis buys". Spec 04 line 23 and `added-3.md` say "Nobody else free to ride".

R4-13. Limit:
- The AD03 error card wraps "Limit 3,000,000 · 14 / days". The board reads "Limit 3,000,000" over "Not saved · no signal".
- R3-10 is unchanged: offline, after Save, Esther's ask card stays live.
- Offline, answering on the card hides the card, but Limit now still reads 2,000,000 and no row says "Waits".

R4-14. An open question for Kevin, not a canvas gap: Orders p1 and Stuck still offer "Give it to Moses · Sourcing" for #0554, and Brian sees "Given to Moses". `added-3.md` found that handing a Checking order to Sourcing is none of D-31's Give writes. Page 3 dropped it, but the Orders board still draws it.

R4-15. These are unchanged:
- R3-8: "3 orders" where the board names the trip time. Team p4's Nudge head and Stuck both have it; the Give it to head now reads "trip from 11:30".
- R3-9: the offline banner sits at the bottom.
- R3-11b: the Merging track tints red.
- R3-12: the Money tab icon.
- R3-13: photo tiles, "2 h 10", no search, the clock rings, wifi-off. `&state=empty` still leaves Money and Orders full.

## Round 5 (24 Dec 2026, after b955cc1)

I rebuilt the app (`node tools/build-app.js manager`) and tested the 10 pages that were below their board in round 4, by the same method: 360×780, `?demo`, real drags, and an 11.5 s wait after each tap with Undo. Each page went through default, pressed, sending (`&slow=1`), success, error (`&fail=`), clash (`&clash=`), offline and, where the board has one, the disabled state. Screenshots are in the session scratchpad, `review5-tabs/`. As agreed, Old books · Nansana is opened by its push (`&push=payment.ask.decided:customerId=nansana`). Whether a tap should reach it (R4-2) is a question for Kevin, so I did not mark it down. On every page I checked: one red only, every target at least 44 px, no text under 11 px, and no text clipped with an ellipsis.

**Verdict: no blocking gaps left. 20 of 24 pages are at or above their board on every measure (round 4: 14). The 4 still below are Stuck, Money p1, Kyaligonza and Ggaba. Each is below on unchanged minor gaps only (R3-6/R4-8, R3-8, R3-12).**

### Round 4 claims, checked

| Gap | Now |
|---|---|
| R4-1 Move it on | **Fixed.** #0549's page ends with the dashed "#0554 · Checking · 🔒 Waits on Ndeeba's yes" row, as drawn. A tap on it opens #0554, where "Yourself · #0554 · Checking › Buying" shows with the button off. With `&state=gate`, the row reads "#0554 · Checking · › Move it on". The taps go #0554 → Move it on · Buying → Undo. After 10 s the result is "Kept in Checking · Ndeeba's yes · asked 07:00 · no reply · Nudge Denis · Close". |
| R4-2 Nansana by a tap | Kept as Kevin's question; not marked down. |
| R4-3 two figures on Old books | **Fixed.** Pick Another amount 150,000 and Thu 15: the card reads "Opening balance · old books ~~180,000~~ · since 15 Oct · **150,000**". The head, the bill row and the slide say the same. After the slide, the hero shows "150,000 · oldest 2 d". |
| R4-4 Markups offline | **Fixed.** After Save with no signal, Timber stays at 26 % · 11,340 with "its own" and a "Waits" chip. The bar keeps "its own · 1". The To set card reads Waits. |
| R4-5 Give a trip | **Fixed.** The strip shows "Given to Joy · trip 11:30 · Joy · Denis see it · Undo 10" in full. After the 10 s the sheet stays on the trip. Joy is ticked with "has it now", "1 free" goes, and the strip stays. Offline it reads Waits. |
| R4-6 restock row | **Fixed.** No ellipsis: the row wraps "1,360,000 · 6 weeks / left". |
| R4-9 Details | **Fixed.** The band is gone: Area sits just above the dock. After the phone changes, the Look alike card goes, because the two no longer share a phone. |
| R4-10 Markups avatar | **Fixed.** The "ML" initials are 11 px. |

### Scores, round 5 (board → built), the 10 pages below in round 4

| # | Page | Board | Built | At or above? |
|---|---|---|---|---|
| 3 | Orders p3 Stuck | 9·8·8·8·9 | 9·8·**7**·8·9 | no (minor only: R3-8 "Denis holds it · 3 orders") |
| 5 | Money p1 | 9·9·9·9·9 | 9·9·9·**8**·9 | no (minor only: R3-12 the Money tab icon) |
| 6 | Money p2 Kyaligonza | 9·9·8·9·9 | 9·9·8·**8**·9 | no (minor only: R4-8 "Nudged Grace" covers the first bill) |
| 8 | Money p4 Ggaba | 9·8·8·9·9 | 9·8·8·**8**·9 | no (minor only: R4-8 the toast covers Limit now; R4-13) |
| 16 | AD05 Restock list | 9·8·8·8·9 | 9·8·8·8·9 | **yes** |
| 20 | Added3 Details | 9·9·9·8·9 | 9·9·9·8·9 | **yes** |
| 21 | Added3 Markups | 9·9·9·8·8 | 9·9·9·8·8 | **yes** |
| 22 | Added3 Move it on | 9·9·9·8·8 | 9·9·9·8·8 | **yes** |
| 23 | Added3 Give a trip | 9·9·8·9·8 | 9·9·8·9·8 | **yes** |
| 24 | Added3 Old books · Nansana (by push) | 9·9·9·8·8 | 9·9·9·8·8 | **yes** |

The 14 pages that were at or above their board in round 4 were not re-run.

### Gaps left

#### Blocking

None.

#### Minor

R5-1. R4-7 is still open. One failure is said twice:
- On the Old books slide with `&fail=opening`, the dock says "Not sent · Try again" and a bottom banner says "Not sent / Try again" too. Ggaba and Nansana both do it.
- A clash (`&clash=markup`, `&clash=giveTrip`, `&clash=moveOn`) shows "Not saved/Not sent · Try again" and the band "Someone else just did this · Refreshed".

R5-2. R4-8 / R3-6 is unchanged. While the toast is up, the under-hero toast covers the first card: Kyaligonza, Ggaba, To bill, the restock list, Markups' To set head, and Details' offline "Waits" row.

R5-3. On Give a trip, after the give, Denis's head still reads "Buyer · trip from 11:30", though Joy has it now.

R5-4. On Move it on, the locked "Waits on Ndeeba's yes" pill in the dashed row looks disabled, yet tapping it opens #0554. That works, but the dashed row reads as off. Consider a › on the row.

R5-5. Old books · Nansana:
- "since 15 / Oct" wraps in the card's sub line.
- R4-2, whether a tap should reach it, is still Kevin's question.

R5-6. These are unchanged:
- R3-8, R3-9, R3-11b, R3-12 and R3-13;
- R4-11 (glyphs, "Shelf" with no "Packed", the push band);
- R4-12 ("Sending…", "only Denis buys");
- R4-13 (the AD03 error card wraps; offline, Esther's ask card stays live);
- R4-14 ("Give it to Moses" on Orders and Stuck, Kevin's question).

## Round 6 (24 Dec 2026, after 31bba52 and a360932)

This is a short round on five pages only: Stuck, Money p1, Kyaligonza, Ggaba, and Today p4 "All decided". I rebuilt the app and drove each page by taps at 360×780 in every state the board draws: default, success (in its 10 s Undo and after it), error (`&fail=`), clash (`&clash=`) and offline. Screenshots are in the session scratchpad, `review6-tabs/`. Today p4 belongs to the table in `build-1-decide.md`; it is scored here only because the R2-5 fix was in this batch.

**Verdict: not yet. Three of the five pages now match their board: Stuck, Money p1 and Kyaligonza. Two have a new blocking gap, because a fix now cuts text: Ggaba's credit-ask strip, and Today p4's rows.**

### Claims checked

| Gap | Now |
|---|---|
| R3-8 Stuck | **Fixed.** Stuck reads "Denis holds it · trip at 11:30". |
| R5-3 Give a trip head | Not re-run (the page is not in this round). |
| R3-12 Money tab icon | **Fixed.** The active tab shows its coin note, the same at 09:38 offline. |
| R3-6 / R4-8 Kyaligonza | **Fixed.** "Nudged Grace · Grace sees it · Undo 10" now takes the dock's place. The bills stay clear. After the 10 s the dock is back to "Nudge Grace · Promise". The states: `&fail=nudge` gives one error card in the dock ("Nudged Grace / Not sent / Try again"); `&clash=nudge` gives the same card and no band; offline gives the "Nudge Grace · Waits" row with the banner. |
| R3-6 / R4-8 Ggaba credit ask | **In place, but clipped** (R6-1). The answer replaces the ask card with a navy strip "Limit 3,000,000 · 14 … · Grace sees it · Undo 10", so Limit now stays clear. `&fail=limitAsk` puts a red card in the same place ("Limit 3,000,000 · 14 / days · Not sent · Try again"), and the limit stays 2,000,000. |
| R2-5 Today p4 rows | **One line a row, 51 px** (the board's rows are about 43 px). Nine of the ten answers now show. But each figure is cut off: see R6-2. |

### Scores, round 6 (board → built)

| Page | Board | Built | At or above? |
|---|---|---|---|
| Orders p3 Stuck | 9·8·8·8·9 | 9·8·8·8·9 | **yes** |
| Money p1 | 9·9·9·9·9 | 9·9·9·9·9 | **yes** |
| Money p2 Kyaligonza | 9·9·8·9·9 | 9·9·8·9·9 | **yes** |
| Money p4 Ggaba | 9·8·8·9·9 | 9·8·8·**8**·9 | **no** (R6-1) |
| Today p4 All decided (the `build-1-decide.md` table) | 9·9·9·9·8 | 9·9·**8**·**7**·8 | **no** (R6-2) |

Across this file's 24 pages, **23 are now at or above their board**; Ggaba is the one left.

### Gaps left

#### Blocking

R6-1. **Ggaba, the credit-ask strip is clipped.** In place of the ask card, the success strip reads "Limit 3,000,000 · 14 …" with an ellipsis. The 10 s ring and Undo take the width. The figure is the answer itself, so all of it must show. Wrap it, or drop "· 14 days" to the sub line next to "Grace sees it".

R6-2. **Today p4, each answer's figure is cut off.** The rows went to one line by putting the sub beside the word, so it cuts:
- "Wall plugs · …"
- "#0550 · …"
- "#0556 · …"
- "3 Cement 50 kg…"
- "#0552 · 3…"
- "#05…" (both #0547 and #0551)
- "#0546 · 24 h a…"

That is 8 of the 10 rows, and several are money figures (1,710,000, 33,750, 56,250). The board keeps two lines in a 43 px row: the word over the mono sub (9 px gaps, smaller avatars). The fix should keep the board's two lines and cut the padding, not the figure. Round 1 decide gap 5 ruled the same cut ("#0556 · Nothing p…") blocking.

#### Minor

R6-3. Ggaba offline: answering the ask on the card makes the card go. Limit now still reads 2,000,000 and no row says "Waits" (R4-13).

R6-4. A clash still shows its error twice on Ggaba. `&clash=limitAsk` gives the red card *and* the band "Someone else just did this · Refreshed" (R5-1). Kyaligonza's nudge clash shows only the card.

R6-5. Today p4 against its board:
- The legend runs "Denis 2 · Musa 3 · Grace 2 · Brian 1"; the board starts with Musa 3, the most.
- The slide answers (Written off, Credit note raised) use a tick; the board uses the » knob.
- "14 told" against the board's "15 told": the round-1 decide question, still open.

R6-6. **The Statement tile on the debtor page is a dead end.** It is a live, full-size button ("Statement for Kyaligonza & Sons"). A tap shows only the warning toast "Statement · not in this app yet". Nothing opens and nothing is sent. It is listed as a question for Kevin: drop the tile, grey it with its reason as the board's disabled rule asks, or build the statement. Until then it is one of two answers under Chase that does nothing.

## Round 7 (24 Dec 2026, after 9eaf0ff and 710fa78)

This round re-checks the two pages with blocking gaps from round 6: Ggaba (Money p4) and Today p4 "All decided". Today p4 belongs to the table in `build-1-decide.md`. I rebuilt the app and drove both at 360×780 by taps. I checked:
- Ggaba at `&at=1140`, in default, success, `&fail=limitAsk`, `&clash=limitAsk` and `&offline`;
- Today p4 at `&at=0959` → +.

Screenshots are in the session scratchpad, `review7-tabs/`.

**Verdict: both blocking gaps are fixed. Both pages are now at or above their board, so this file's 24 pages are all at or above it. No blocking gap is left.**

| Gap | Now |
|---|---|
| R6-1 Ggaba strip | **Fixed.** The strip in the ask card's place now reads "Limit 3,000,000 · 14 / days · Grace sees it", with the 10 s ring and Undo. It wraps to two lines and has no ellipsis. The `&fail=limitAsk` red card wraps the same way. |
| R6-2 Today p4 rows | **Fixed.** Each answer is two lines again: the word over its mono sub. All ten answers and every figure show whole, 07:55 included, above Back to Today: 298,500 · 1,710,000 · 46,000 · 102,000 · 33,750 · 56,250 · 1.5M · 14 d. Rows are 47 px; the board's are about 43 px. |

| Page | Board | Built | At or above? |
|---|---|---|---|
| Money p4 Ggaba | 9·8·8·9·9 | 9·8·8·9·9 | **yes** |
| Today p4 All decided (the `build-1-decide.md` table) | 9·9·9·9·8 | 9·9·9·9·8 | **yes** |

### Minor gaps left

R7-1. On Today p4, the Cancelled row wraps to three lines ("#0556 · Nothing / paid"), because the three avatars squeeze its sub.

R7-2. R6-3 is unchanged. On Ggaba, offline, the answered ask card goes. Limit now still reads 2,000,000, and no row says "Waits"; only the bottom banner counts "1 waiting".

R7-3. R6-4 is unchanged. `&clash=limitAsk` still shows the red "Not sent · Try again" card *and* the band "Someone else just did this · Refreshed".

R7-4. These are unchanged:
- R6-5: the legend order, the tick instead of the » on the slide answers, and "14 told";
- R6-6: the Statement dead end, Kevin's question.
