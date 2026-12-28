# Manager build 1: independent review of the decide pages (12 Nov 2026)

I drove the **built** app (`node tools/build-app.js manager` → `next/manager.html`) on `?demo` at 360 × 780 and put each screen next to its approved board PNG (`png/Today.png`, `DecidePrice.png`, `DecideOrders.png`, `DecideStock.png`, `MoneyCredit.png`). The method is the same as `round-4.md`, and the five measures are the ones in `BRIEF.md` "Scores": Consistency · Taps · Glance · Polish · In step (C · T · G · P · S). The *Board* column is that page's round-4 score. The *Built* column scores the running app only. Wherever I could, I reached each page by taps from Today. Otherwise I used `&push=x:<key>` with `&at=` as listed in `src/core/manager/demo/asks.ts`.

Every screen I took a score from also got a DOM check: tap targets under 44 px, clipped leaf text, anything past 360 px, text under 11 px, and how many elements are `#C93A30`. The screenshots are in the session scratchpad under `review-decide/`.

I did not mark down the decided differences: the pace figures (+3.53M ahead, Faith −1.54M, Q6), D-6's chips 3M · 5M · 10M (Q4), and Taken twice (Q7).

## Checks that pass everywhere

- **One red:** each screen has exactly one accent red, either the + FAB or the one slide knob. There is never a FAB on a sheet with a slide.
- **Tap targets:** every visible control is 44 px or more on every screen I shot.
- **Text size:** no text is under 11 px.
- **Width:** nothing runs past 360 px.
- **Queue order:** it matches the boards. D-7 is 1, D-18 2, D-3 3, D-16 4, D-1 5, D-20 6, D-12 7, D-24 8. The + opens the oldest in one tap.
- **Figures:** these all match their boards.
  - D-1: 1,380,000 · gain 240,000 · −45,000
  - D-4: 400,000 · gain 60,000
  - D-3: 337,500 · gain 67,500 · +77,500
  - D-2: 775,000 · gain 155,000
  - D-12: 1,710,000 / 1,900,000
  - D-18: 662,000 → 605,750
  - D-19: 878,000 → 558,000
  - D-16: 102,000
  - D-24: 298,500
  - D-13: −28,000
  - D-15: 68,000
  - D-17: −12,000
  - D-5: 3,690,000
  - D-6: 2,501,500
  - D-7: 1,240,000
  - D-32: 2,390,000 · 390,000 over · 610,000 left
- **Today's row states:** the Today row's default, pressed, disabled, sending, success (Undo 10 → row leaves, + 8 → 7), error (Not sent · Try again · Grace still sees Ruth decides), clash (Someone else just did this) and empty (Nothing waits on you, + is a tick) all work as drawn.

## Scores (C · T · G · P · S)

| Board · page | Reached by | Board | Built | At or above? |
|---|---|---|---|---|
| Today 1 · Today 09:40 | `?demo` | 9 · 9 · 9 · 9 · 9 | 9 · 9 · 9 · 9 · 9 | yes |
| Today 2 · Decide next 1 of 8 (D-7) | Today → + | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| Today 3 · Answered, next slides in (D-18) | + → On credit · load it | 9 · 9 · 8 · 8 · 9 | 9 · 9 · **7 · 7** · 9 | **no** (gaps 1, 2) |
| Today 4 · All decided 09:59 | `&at=0959` → + (and by answering all 8) | 9 · 9 · 9 · 9 · 8 | 9 · 9 · **7 · 7** · 8 | **no** (gaps 3, 4, 5) |
| Today · 8 state cards | taps on Today's row; `&slow=1 &fail=price &clash=price &offline &state=empty` | (states) | offline header clipped | **no** (gap 6) |
| DecidePrice 1 · D-1 Under the shop's price, 5 of 8 | Today → tap the row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecidePrice 2 · D-4 At the counter, 1 of 1 | `&at=1120&push=x:counter:570:0` | 9 · 9 · 9 · 8 · 9 | **8** · 9 · 9 · 8 · 9 | **no** (gap 7) |
| DecidePrice 3 · D-3 Price up, 3 of 8 | Today → tap the row | 9 · 9 · 8 · 8 · 9 | 9 · 9 · **7** · 8 · 9 | **no** (gap 8) |
| DecidePrice 4 · D-2 Price coming, 1 of 2 | `&at=1015&push=x:price:553:0` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecidePrice · states (D-33, pressed, no cost, sending, success, error, offline, empty) | `&state=markup` → row; Price set → keypad; `&slow &fail &offline` | (states) | sending never seen; error has wrong word; no-cost unreachable | **no** (gaps 9, 10, 11) |
| DecideOrders 1 · D-12 Packed short, 7 of 8 | Today → tap the row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideOrders 2 · D-20 Cancel asked, 6 of 8 | Today → … → next | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · **7** | **no** (gap 12) |
| DecideOrders 3 · D-18 Return asked, 2 of 8 | `&push=x:return:ia-547` / Today p3 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 4 · D-19 Void asked, 1 of 1 | `&at=1420&push=x:void:ia-545` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideOrders 5 · D-10 A line at 0, 1 of 1 | `&at=1610&push=x:given:563` | 9 · 9 · 8 · 8 · 9 | 9 · **6** · 8 · 8 · **7** | **no** (gap 13) |
| DecideOrders 6 · D-22 Peter asks for fewer | `&at=1125&push=x:agent:560` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · **7** · 8 · 9 | **no** (gap 14) |
| DecideOrders · states (push, pressed, disabled D-19, sending, success, error, offline, empty) | `&slow &fail=settlePick &fail=creditNote &offline`, slide drags | (states) | error has wrong word; slide offline goes through | **no** (gaps 10, 15) |
| DecideStock 1 · D-16 Damaged, 4 of 8 | Today → tap the row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · **7** · 9 | **no** (gaps 16, 17) |
| DecideStock 2 · D-24 A carton for the shelf, 8 of 8 | Today → tap the row | 9 · 9 · 9 · 9 · 9 | 9 · 9 · **8** · 9 · 9 | **no** (gap 17) |
| DecideStock 3 · D-13 + D-14 Check-in differs, 2 of 2 | `&at=1015&push=x:checkin:trip-1009` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideStock 4 · D-15 Not on the list, 1 of 1 | `&at=1020&push=x:extra:sa-9` | 9 · 9 · 9 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | yes |
| DecideStock · states (D-17, D-23, disabled, sending, success, error, offline, empty) | `&at=1620` D-17; switch off; `&slow &fail=extra &offline` | (states) | the error shows "All decided · 0 waiting" | **no** (gaps 10, 18, 19) |
| MoneyCredit 1 · D-5 Credit hold | `&at=1220&push=x:credit:555` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 2 · D-6 No limit set | `&at=1310&push=x:credit:552` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 3 · D-7 The Store asks | Today → + | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 4 · D-32 Credit asked | `&at=1140&push=x:limit:cq-4` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| MoneyCredit · states (push, pressed, disabled, sending, success, error, offline, empty) | tap the 1.5M chip to clear it; `&slow &fail &offline` | (states) | the dock never spins | **no** (gap 9) |

## Verdict

- **Pages:** 13 of 22 board pages are at or above their board on every measure. 9 are below: Today p3 and p4, D-4, D-3, D-20, D-10, D-22, D-16 and D-24.
- **State sets:** all 5 boards' state sets have at least one gap, so 0 of 5 meet their board.
- **What is fine:** nothing fails on tap size, the red count, text size or width.
- **Where the gaps are:** wrong figures and words on the in-between screens (the next card's counter, All decided's header), one answer that is not built (D-10 "Bill it"), and the failure and no-signal states on the sheets.

## Gaps

### Blocking

1. **Today p3: the counter reads `1 of 7`; the board draws `2 of 8`.** `Decide.tsx` counts `n of q.length` over the queue that is still waiting, so the answered card drops out at once. The board keeps the day's total and moves the bar on. The same thing happens on every next card after an answer (`5 of 7` after D-1 and so on).
2. **Today p3: the answer strip is clipped.** It reads `On credit · load it · 1,24…`. The board draws `On credit · load it` with `#0551 · Musa · Grace see it`. The strip uses the label with the amount; it should use the answer word, or let the line wrap.
3. **Today p4: wrong header figures.** The board has `8 ANSWERED · 09:41–09:59` and the legend `Musa 3 · Denis 2 · Grace 2 · Brian 1`. The app shows `9 ANSWERED · 07:55–09:59` and `Brian 2`, because it counts the 07:55 approval of #0549 from before the queue. The same header shows on `&state=empty` (`1 ANSWERED · 07:55–07:55`) and after the later cards (`9 ANSWERED` at 10:20).
4. **Today p4: wrong "told" figure.** The board has `15 told`; the app shows `6 told`, which is the number of different people. Note that the board's own sum of the people told for the eight is 14 (16 with the two from before 09:40). Decide which meaning is right, then match both.
5. **Today p4: clipped text.** The Cancelled row sub reads `#0556 · Nothing p…` because the three avatars squeeze it. The board shows `#0556 · Nothing paid` in full.
6. **Today OFFLINE: the greeting is clipped.** It reads `Good mornin…` or `Good morning, …` next to the `1 waiting to send` and `Saved 09:38` chips. The board shows `Good morning, Ruth` and the chip on one line.
7. **D-4: wrong word.** The app shows `Cement 50 kg · 10 bag` and `On 10 bag`; the board has `10 bags` and `On 10 bags`. D-2 at 10:05 (#0562) has the same fault: `10 bag`.
8. **D-3: a figure is missing from the head.** The board's head has two chips: `Cost 24,000 → 27,000` and `−1,000 under cost`. The app shows only `−1,000 under cost`, so Ruth cannot see that the cost moved, which is the reason for the ask.
9. **The sending state on the sheets never shows.** This is the dock spinner on DecidePrice "SENDING · from the push" and MoneyCredit "SENDING". A tap answer moves on to the next card at once and is written after the 10 s Undo, off screen. Only Today's row and the slides ever show Sending. Either draw where the sending answer shows (the strip) or change the boards.
10. **The error state on a sheet uses the wrong word, and its card is missing.** I tried `&fail=price` on D-1, `&fail=settlePick` on D-12 and `&fail=extra` on D-15.
    - **Board:** a red `Not saved` / `Not sent · Keep it` card, and the dock reads `Musa still sees · Ruth decides` with Try again as the answer.
    - **App:** a bottom toast `Not sent · tell Kevin code MG-502`, while the dock still reads `Grace sees · Approved` for an answer that was not sent. "tell Kevin code MG-502" is not in the shop's words.
    - **Today's row:** after a sheet answer fails, the row comes back plain, without the red `Not sent` row that Today's own pill answer gets.
11. **DecidePrice DISABLED · no known cost cannot be reached.** It is built (`price.tsx`: `Cost ?` · Ask Denis), but no demo ask lacks a cost, so it cannot be checked. Add one to the demo or mark it untested.
12. **D-20: wrong people in "who stops" and "who sees".** The board has two rows, `Denis · off To ask` and `Musa · nothing to unpack`, and the dock reads `Grace · Denis · Musa see`. The app shows only Musa and `Grace · Musa see`. `whoStops` leaves out the buyer while the order is still at Checking. Today p4's answer log does list GA, DO and MK for the same answer, so the dock disagrees with the log.
13. **D-10: an answer is broken.** The outline answer `Bill it` is greyed: `given.tsx:51` has `disabled: 'not built yet'`. The board draws `Bill it` as a live answer ("Bill it 6 → 2").
14. **D-22: wrong figure.** The board has `300,000 paid stays on it · 510,000 is more`; the app shows `· 897,500 is more`, which is the whole order's new total, not Cement on #0560. The board and the app disagree on which figure this line means. Settle it in the spec, then match both.
15. **A slide goes through with no signal.** Return (D-18), Void (D-19) and paid Cancel slides do this. The DecideStock board rule is "a slide waits for signal", and `loss.tsx` and `count.tsx` do lock it (`Write off needs signal`). But `return.tsx`, `void.tsx` and `cancel.tsx` accept the slide offline, move on, and show a green-tick strip `Credit note raised · Brian · Esther see it` while nothing has been sent. The rule should be the same for every slide.
16. **D-16: clipped text.** The NEXT card reads `Grace · Under the shop's price…` with an ellipsis. The board's NEXT lines do not clip.
17. **The head's second line has lost its context on the stock sheets.**
    - **Board:** `Asked 08:10 · Cement 50 kg · 3 bags` (D-16), `Asked 09:25 · Wall plugs · 200 packs` (D-24), `Denis's trip · Owino` (D-13) and `Denis's trip · Nakawa` (D-15).
    - **App:** only `Asked hh:mm`.
    - **Worst case:** on D-24, "Wall plugs" now appears nowhere on the sheet.
18. **DecideStock ERROR shows the wrong figures.** I tried D-15 at 10:20 with `&fail=extra`. Once the 10 s Undo has passed, the sheet shows `All decided · 0 waiting` while the ask is still open and the + shows 1. The board says "nothing sent · the ask stays open".
19. **DecideStock SUCCESS (D-14 closes, then `THEN 10:20 · Not on the list`) cannot be reached.** `&at=1020` replaces the 10:15 cards rather than adding to them, so the check-in and the extra never wait together.

### Minor

20. The NEXT cards have one line where the board draws two. D-1 is missing `430,000 · Nothing paid`, D-12 `Wall plugs · 199 packs · 298,500`, and D-2 `PVC pipe 4 in · 11 of 12`. D-2 also writes `check-in differs` in lower case where the board has `Check-in differs`.
21. **Today p4:** the rows are about 65 px tall against about 42 px on the board, so only 7 of the 10 answers show above Back to Today.
22. **D-20:** the stage track has 5 stops (it adds Delivered); the board draws 4.
23. **D-4:** the head reads `Walk-in`; the board has `Walk-in · at the counter`. **D-32:** the head is missing `limit now 2M`, though the gauge shows `now 2M`.
24. **D-19:** the disabled knob shows a lock where the board draws a grey chevron. The sheet opens with neither Refund nor Deposit picked, which the board counts in its taps.
25. **Offline and error:** the message is a bottom toast with Try again, where the board has a band under the hero. On Today it covers the Watch tiles, and on the sheets the NEXT card.
26. **Pictures:** the Orders tab icon is a box, where the board draws a clipboard. The D-10 icon is a tag, where the board draws a gift.
27. **Not checked:** the lock-screen push cards cannot be driven in a browser.

---

# Round 2 (12 Nov 2026)

I rebuilt at `f05efd3a` (`node tools/build-app.js manager`) and drove every page and state again, the same way as in round 1. The screenshots are in the session scratchpad under `review-decide/r2/`. Every screen still passes the checks for tap size, one red, text under 11 px and width.

## Fixed (checked on screen)

| Gap | Now |
|---|---|
| 1 | The next card keeps the round's count (`2 of 8`, `5 of 8`, `6 of 8`). The strip wraps (`On credit · load it · 1,240,000`) and spins while it sends (Approved · 46,000). |
| 2 | Fixed with gap 1. |
| 3 | All decided reads `8 ANSWERED · 09:41–09:59 · Denis 2 · Musa 3 · Grace 2 · Brian 1`. |
| 4 | It reads `14 told`, which is the true sum of the people told for the eight. I accept 14; the board's 15 is the board's own arithmetic slip. |
| 5 | `#0556 · Nothing paid` wraps in full. |
| 6 | The offline greeting wraps to two lines and is no longer clipped. |
| 7 (partly) | The item line reads `10 bags`. |
| 8 | D-3 shows both chips: `Cost 24,000 → 27,000` and `−1,000 under cost`. |
| 9 | The sending state shows as a spinner on the strip. |
| 10 (partly) | A failed answer brings its card back as a red card: `Not sent · Grace still sees Under the shop's price · Ruth decides · Try again`. Checked on D-1, and on D-15 with `&fail=extra`. |
| 12 | D-20 shows `Denis · off To ask` and `Musa`, and the dock reads `Grace · Denis · Musa see`. |
| 13 | D-10's `Bill it` works. It leaves the strip `To price · #0563 · Brian sees it`. |
| 14 | D-22 reads `510,000 is more`. |
| 15 (partly) | Slides wait for signal: `Voided needs signal`, `Write off needs signal`. |
| 16 | D-16's NEXT card wraps to two lines. |
| 17 (partly) | The asked line now names the item and trip: D-16 `Cement 50 kg · 3 bags`, D-24 `Wall plugs · 200 packs`, D-15 `Nakawa Cement Depot`. |
| 18 | The ask stays open after a failure. |

## Scores, round 2 (only the rows that changed)

| Board · page | Board | Built r1 | Built r2 | At or above? |
|---|---|---|---|---|
| Today 3 · Answered, next slides in | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 7 · 7 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| Today 4 · All decided | 9 · 9 · 9 · 9 · 8 | 9 · 9 · 7 · 7 · 8 | 9 · 9 · 9 · **8** · 8 | **no** (R2-5, minor) |
| DecidePrice 2 · D-4 | 9 · 9 · 9 · 8 · 9 | 8 · 9 · 9 · 8 · 9 | **8** · 9 · 9 · 8 · 9 | **no** (R2-1) |
| DecidePrice 3 · D-3 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 7 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 2 · D-20 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 7 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 5 · D-10 | 9 · 9 · 8 · 8 · 9 | 9 · 6 · 8 · 8 · 7 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 6 · D-22 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 7 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideStock 1 · D-16 | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 7 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideStock 2 · D-24 | 9 · 9 · 9 · 9 · 9 | 9 · 9 · 8 · 9 · 9 | 9 · 9 · 9 · 9 · 9 | yes |
| DecideStock 3 · D-13 + D-14 | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · **7** · 9 | **no** (R2-2, new) |

**Pages: 19 of 22 are at or above their board on every measure.** The 3 below are Today p4 (minor gap only), D-4 and D-13.

**State sets:** none of the five is clean yet. The failure toast (R2-4) shows on every board's error state. Leave that toast aside and Today, DecideStock and MoneyCredit meet their state sets. DecidePrice still has R2-1 and R2-6 open, and DecideOrders has R2-3.

## Gaps left

### Blocking

- **R2-1 (from gap 7): wrong word.** The facts row still reads `On 10 bag`, on D-4 (#0570) and on D-2 at 10:05 (#0562). The board has `On 10 bags`.
- **R2-2 (new): clipped text.** D-13's asked line reads `Asked 10:10 · Denis's trip · Owino Plumbi…`. The board has `Denis's trip · Owino`. Use the place's short name, or wrap the line.
- **R2-3 (from gap 15): clipped text.** The Return slide's offline label reads `Credit note raised needs sig…`. `DockView.tsx:33` builds the label from the first part of the answer, so a long answer overflows. `Voided needs signal` fits. Use a short fixed label, such as `Needs signal`, or the board's verb.
- **R2-4 (from gap 10): wrong word, twice over.** On a failed answer, a bottom toast `Not sent · tell Kevin code MG-502 · Try again` still shows on top of the new red card. This happens on the sheets and on Today's row.
  - It is a second Try again for the same answer.
  - "tell Kevin code MG-502" is not in the shop's words.
  - The dock under the red card still reads `Grace sees · Approved`; the board's dock reads `Ruth decides`.

### Still not reachable in the demo (for the board's states)

- **R2-6 (gap 11):** DecidePrice "no known cost" (`Cost ?` · Ask Denis). Every demo price ask has a cost.
- **R2-7 (gap 19):** DecideStock success, where D-14 closes and then D-15 follows. `&at=1020` replaces the 10:15 cards.

### Minor

- **R2-5:** Today p4's rows are still about 65 px tall, against about 42 px on the board, so only 7 of the 10 answers show.
- **Round-1 minors not re-checked:** gaps 20 and 22–27 are listed under round 1's Minor; I did not change their status this round.
- **The header after later cards:** All decided at 16:10, after D-10, still reads `8 ANSWERED · 09:41–09:59`, the morning round. The board only draws 09:59, so check that this is the intended reading.

---

# Round 3 (24 Dec 2026)

I rebuilt at `6e3b34e` (`node tools/build-app.js manager`; `2df535a` after it changes no app source) and drove every page and state of Today, DecidePrice, DecideOrders, DecideStock and MoneyCredit again on `?demo` at 360 × 780, by taps from Today where possible, otherwise `&push=x:<key>` with `&at=`. Every shot also got the DOM check (targets under 44 px, clipped leaf text, past 360 px, text under 11 px, count of `#C93A30`). The screenshots are in the session scratchpad under `review3-decide/`. Decided differences (Q4, Q6, Q7, Q8, the §6 stage-clock and no-Undo-on-a-slide rules, "Not sent · Try again" with no code) were not marked down.

**Checks that pass everywhere:** one red on every screen (the + or the one slide knob, never both), no target under 44 px, no text under 11 px, nothing past 360 px, no clipped text. Queue order and every figure listed in round 1 still match.

## Fixed since round 2 (checked on screen)

| Gap | Now |
|---|---|
| R2-1 | D-4 reads `On 10 bags`; D-2 at 10:05 likewise. |
| R2-2 | D-13's asked line is no longer clipped: it wraps to `Asked 10:10 · Denis's trip · Owino` / `Plumbing` (see minor R3-4). |
| R2-3 | The Return slide offline reads `Needs signal`; Write off keeps `Write off needs signal`. |
| R2-4 | A failed tap answer shows only its red card (`Not sent · Grace still sees Under the shop's price · Ruth decides · Try again`); the MG-502 toast is gone and the dock reads `Ruth decides`. Checked on D-1, D-7, D-12, D-15, D-5 and Today's row. |
| R2-6 | `&at=1015&state=nocost` reaches DecidePrice "no known cost": `Cost ?` · `Ask Denis`, the answer greyed `Cost ? · Ask Denis`. |

## Scores, round 3 (C · T · G · P · S)

| Board · page | Reached by | Board | Built r3 | At or above? |
|---|---|---|---|---|
| Today 1 · Today 09:40 | `?demo` | 9 · 9 · 9 · 9 · 9 | 9 · 9 · 9 · 9 · 9 | yes |
| Today 2 · Decide next 1 of 8 (D-7) | Today → + | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| Today 3 · Answered, next slides in (D-18) | + → On credit · load it | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| Today 4 · All decided 09:59 | `&at=0959` → + | 9 · 9 · 9 · 9 · 8 | 9 · 9 · 9 · **8** · 8 | **no** (R2-5, minor) |
| Today · states | row taps; `&slow=1 &fail=price &clash=price &offline &state=empty` | (states) | all as drawn | yes |
| DecidePrice 1 · D-1 | Today → row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecidePrice 2 · D-4 | `&at=1120&push=x:counter:570:0` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecidePrice 3 · D-3 | Today → row | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecidePrice 4 · D-2 | `&at=1015&push=x:price:553:0` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecidePrice · states (D-33, pressed, no cost, sending, success, error, offline, empty) | `&state=markup`, `&state=nocost`, `&slow &fail=price &clash=price &offline` | (states) | the clash on a sheet says two things | **no** (R3-1) |
| DecideOrders 1 · D-12 | Today → row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideOrders 2 · D-20 | Today → row | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 3 · D-18 | Today → row / Today p3 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 4 · D-19 | `&at=1420&push=x:void:ia-545` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideOrders 5 · D-10 | `&at=1610&push=x:given:563` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 6 · D-22 | `&at=1125&push=x:agent:560` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders · states (push, pressed, disabled D-19, sending, success, error, offline, empty) | `&slow`, `&fail=settlePick`, `&fail=creditNote`, `&offline`, slide drags | (states) | a failed slide keeps the answer's word | **no** (R3-2) |
| DecideStock 1 · D-16 | Today → row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideStock 2 · D-24 | Today → row | 9 · 9 · 9 · 9 · 9 | 9 · 9 · 9 · 9 · 9 | yes |
| DecideStock 3 · D-13 + D-14 | `&at=1015&push=x:checkin:trip-1009` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideStock 4 · D-15 | `&at=1020&push=x:extra:sa-9` | 9 · 9 · 9 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | yes |
| DecideStock · states (D-17, D-23, disabled, sending, success, error, offline, empty) | `&at=1620` D-17; switch off; `&slow &fail=extra &fail=writeOff &offline` | (states) | a failed slide keeps the answer's word; success still unreachable | **no** (R3-2, R2-7) |
| MoneyCredit 1 · D-5 | `&at=1220&push=x:credit:555` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 2 · D-6 | `&at=1310&push=x:credit:552` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 3 · D-7 | Today → + | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 4 · D-32 | `&at=1140&push=x:limit:cq-4` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| MoneyCredit · states (push, pressed, disabled, sending, success, error, offline, empty) | clear the 1.5M chip; `&slow &fail=storeCredit &fail=credit &offline` | (states) | all as drawn | yes |

## Verdict

- **Pages: 21 of 22 are at or above their board on every measure.** The one below is Today p4 (Polish 8 against 9), on a minor gap only (R2-5).
- **State sets: 2 of 5 meet their board** (Today, MoneyCredit). DecidePrice has R3-1; DecideOrders and DecideStock have R3-2 (DecideStock also R2-7, a demo reach gap, not an app fault).
- What is left is all in the failure states: a clash on a sheet, and a failed slide.

## Gaps left

### Blocking

- **R3-1 (new): a clash on a sheet says "Not sent · Try again" and "Someone else just did this" at once.** `&clash=price` on D-1, tap Approved, wait out the Undo. The sheet comes back with the red card `Not sent · Grace still sees Under the shop's price · Ruth decides · Try again`, and a blue band `Someone else just did this · Refreshed` above the dock. Try again would resend an answer someone else already gave. Today's row gets it right (only `Someone else just did this`). Cause: `store.ts:212` sets `failed` for every error that is not offline, clash included, while `send1` (line 186) lets the `someone` tone through to the band. A clash should give only the "Someone else just did this" word, with no Try again, on every tap sheet.
- **R3-2 (new; the slide half of gap 10): a failed slide keeps the answer's word.** `&fail=creditNote&push=x:return:ia-547` (D-18) and `&fail=writeOff` (D-16), slide across. The sheet shows a bottom band `Not sent · Try again` over the NEXT card, no red card, and the dock still reads `Brian · Esther see · Credit note raised` (`Musa sees · Written off`) while nothing was sent; the slide is live again, so there are two ways to retry. The board (DecideOrders ERROR, DecideStock ERROR) has the red card and `… still sees · Ruth decides` in the dock, as tap answers now do. Back on Today the row is plain `Return asked · Open`. The same path serves Void, the paid Cancel and Count taken.

### Still not reachable in the demo

- **R2-7:** DecideStock SUCCESS (D-14 closes, then `THEN 10:20 · Not on the list`). `&at=1020&push=x:checkin:trip-1009` opens D-15; the 10:15 cards are gone.
- Lock-screen pushes cannot be driven in a browser.

### Minor

- **R2-5:** Today p4 rows are 64–65 px against about 42 on the board; 7 of the 10 answers show above Back to Today.
- **R3-3 (from gap 10):** after a sheet answer fails (`&fail=price` on D-1, then close), Today's row comes back plain `Approved`, without the red `Not sent` row its own pill answer gets.
- **R3-4 (from R2-2, gap 17):** D-13's asked line wraps to two lines (`… Owino` / `Plumbing`); the board has `Denis's trip · Owino` on one. D-15 reads `Asked 10:17 · Nakawa Cement Depot`; the board has `Denis's trip · Nakawa`.
- **Gap 25:** the offline band floats over the NEXT card (sheets) and the Watch tiles (Today), and carries a `Try again` while there is no signal; the board draws a band with no button.
- **Gap 20:** NEXT cards are one line (D-1 lacks `430,000 · Nothing paid`, D-12 `Wall plugs · 199 packs · 298,500`, D-2 `PVC pipe 4 in · 11 of 12`); D-2's NEXT still reads `check-in differs` in lower case.
- **Gap 22:** D-20's stage track has 5 stops (adds Delivered); the board draws 4.
- **Gap 23:** D-4's item line reads `Walk-in · paying now · cash` but the head reads `#0570 Walk-in` (board `Walk-in · at the counter`); D-32's head lacks `limit now 2M`.
- **Gap 24:** D-19's disabled knob is a lock (board: grey chevron), and the sheet opens with neither Refund nor Deposit picked.
- **Gap 26:** D-10's icon is a tag (board: gift); the Orders tab icon is a box (board: clipboard).

---

# Round 4 (24 Dec 2026)

I rebuilt at `5106d95` (`node tools/build-app.js manager`) and drove Today (p1–p4), every Decide page of every kind and the five state sets again on `?demo` at 360 × 780, the same way as round 3: by taps from Today where possible, otherwise `&push=x:<key>` with `&at=`, and real mouse drags for the slides. Every shot got the DOM check (targets under 44 px, clipped leaf text, past 360 px, text under 11 px, count of `#C93A30`). The screenshots are in the session scratchpad under `review4-decide/`. Decided differences (Q4, Q6, Q7, Q8, the §6 rules, "Not sent · Try again" with no code, 14 told) were not marked down.

**Checks that pass everywhere:** one red on every screen (the + or the one slide knob, never both), no target under 44 px, no text under 11 px, nothing past 360 px. Queue order and every figure listed in round 1 still match. The one clipped text is on a two-item loss row, which only a patched demo shows (R4-2).

## Fixed since round 3 (checked on screen)

| Gap | Now |
|---|---|
| R3-1 | A clash on a sheet says it once. `&clash=price` on D-1, Approved, wait out the Undo: the sheet comes back with only the blue band `Someone else just did this · Refreshed`. There is no red card and no Try again, and the dock reads `Grace sees · Approved`. Checked on D-1, D-7 (`&clash=storeCredit`) and D-5 (`&clash=credit`). |
| R3-2 | A failed slide shows its red card, and the dock says who decides. Checked on four slides: `&fail=creditNote` on D-18, `&fail=writeOff` on D-16, `&fail=voidBill` on D-19 (Deposit picked) and `&fail=countTaken` on D-17. Each sheet shows `Not sent · {asker} still sees {ask} · Ruth decides · Try again`, and its dock reads `… see · Ruth decides`. There is no bottom band. |

## Test-shop fixes, where the demo shows them

| Fix | On screen |
|---|---|
| F1 · Bill what went | The stock demo has no credit charge on #0550, so the figures read `Bill what went · 1,710,000` and `Bill it all · 1,900,000`, as on the board. I added a books total (`wentTotal 1,744,200`) in a scratch copy of the demo bundle, with no app change. The Today pill (`Bill what went · 1,744,200`), the dock and the sheet's total then all take the books' figure. The sheet's working line still reads `36 × 47,500` beside it (R4-1). |
| F2 · the carton's Lasts | D-24 reads `Lasts ~14 months of selling · Oct 2026 → Dec 2027`, as on the board, and 199 ÷ 14.2 a month is right. With `perMonth 0` (a scratch patch) it reads `Lasts · None sold this month` and drops the bar. That is right. |
| A loss with two items | This needs a scratch patch: I added a Padlock · 1 to sr-31. Today's row reads `Damaged · 2 items`, which is right, but the row's sub-line is clipped and the sheet still says `4 bags` (R4-2). Unit check `Damaged · 2 items` passes. |
| `Peter asks: fewer` · `Musa's check-in differs` | Today's rows read `Peter asks: fewer` (`&at=1125`) and `Musa's check-in differs` (`&at=1015`), matching the sheet heads and the boards. The NEXT card on D-2 still says `Musa · check-in differs` (R4-4). |

## Scores, round 4 (C · T · G · P · S)

| Board · page | Reached by | Board | Built r4 | At or above? |
|---|---|---|---|---|
| Today 1 · Today 09:40 | `?demo` | 9 · 9 · 9 · 9 · 9 | 9 · 9 · 9 · 9 · 9 | yes |
| Today 2 · Decide next 1 of 8 (D-7) | Today → + | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| Today 3 · Answered, next slides in (D-18) | + → On credit · load it | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| Today 4 · All decided 09:59 | `&at=0959` → + | 9 · 9 · 9 · 9 · 8 | 9 · 9 · 9 · **8** · 8 | **no** (R2-5, minor) |
| Today · states | row taps; `&slow=1 &fail=price &clash=price &offline &state=empty` | (states) | as drawn (clash said twice, R4-3) | yes |
| DecidePrice 1 · D-1 | Today → row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecidePrice 2 · D-4 | `&at=1120&push=x:counter:570:0` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecidePrice 3 · D-3 | Today → row | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecidePrice 4 · D-2 | `&at=1015&push=x:price:553:0` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecidePrice · states (D-33, pressed, no cost, sending, success, error, offline, empty) | `&state=markup`, `&at=1015&state=nocost`, `&slow &fail=price &clash=price &offline`, `&state=empty` | (states) | as drawn | yes |
| DecideOrders 1 · D-12 | Today → row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideOrders 2 · D-20 | Today → row | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 3 · D-18 | Today → row / Today p3 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 4 · D-19 | `&at=1420&push=x:void:ia-545` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideOrders 5 · D-10 | `&at=1610&push=x:given:563` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders 6 · D-22 | `&at=1125&push=x:agent:560` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| DecideOrders · states (push, pressed, disabled D-19, sending, success, error, offline, empty) | `&slow` slide (`Sending…`), `&fail=creditNote`, `&fail=voidBill`, `&offline` (`Needs signal`), slide drags | (states) | as drawn | yes |
| DecideStock 1 · D-16 | Today → row | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideStock 2 · D-24 | Today → row | 9 · 9 · 9 · 9 · 9 | 9 · 9 · 9 · 9 · 9 | yes |
| DecideStock 3 · D-13 + D-14 | `&at=1015&push=x:checkin:trip-1009` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| DecideStock 4 · D-15 | `&at=1020&push=x:extra:sa-9` | 9 · 9 · 9 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | yes |
| DecideStock · states (D-17, D-23, disabled, sending, success, error, offline, empty) | `&at=1620` D-17; switch off (`Pick what to write off`); `&fail=writeOff &fail=countTaken &offline` (`Write off needs signal`) | (states) | as drawn; success still unreachable | **not checked** (R2-7, demo reach) |
| MoneyCredit 1 · D-5 | `&at=1220&push=x:credit:555` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 2 · D-6 | `&at=1310&push=x:credit:552` | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 3 · D-7 | Today → + | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 8 · 8 · 9 | yes |
| MoneyCredit 4 · D-32 | `&at=1140&push=x:limit:cq-4` | 9 · 9 · 9 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | yes |
| MoneyCredit · states (push, pressed, disabled, sending, success, error, offline, empty) | clear the 1.5M chip (`Pick a limit to load it`); `&fail=storeCredit &fail=credit &clash=credit &offline` | (states) | as drawn | yes |

## Verdict

- **Pages: 21 of 22 are at or above their board on every measure.** The one below is still Today p4: it scores Polish 8 against the board's 9, and the only cause is the minor gap R2-5.
- **State sets: 4 of 5 meet their board:** Today, DecidePrice, DecideOrders and MoneyCredit. DecideStock meets every state I could reach. Its success state (R2-7) still cannot be reached in the demo. That is a gap in how the demo is set up, not a fault in the app.
- **No blocking gaps are left.** R3-1 and R3-2 are fixed. What is left is minor: words and working lines on cases the boards do not draw (two items in one loss, a credit charge on a short bill), plus the old minors.

## Gaps left

### Blocking

None.

### Still not reachable in the demo

- **R2-7:** DecideStock SUCCESS (D-14 closes, then `THEN 10:20 · Not on the list`). `&at=1020` still replaces the 10:15 cards.
- Lock-screen pushes cannot be driven in a browser.
- A two-item loss, a short bill with a credit charge, and a carton with no sales are not in the demo. I checked them by patching a scratch copy of `next/manager-demo.js` through Playwright routing (the repo is untouched). Worth adding to the demo as `&state=` cases.

### Minor

- **R4-1 (new; F1): the packed-short working line does not add up when there is a charge.** With a books total (`wentTotal 1,744,200` on #0550), the D-12 card reads `Bill what went 36 × 47,500 · 1,744,200`, but 36 × 47,500 is 1,710,000. `Bill it all 40 × 47,500` beside `o.total` has the same fault once the total includes the charge. The figure itself is the books' figure and is right; the working shown beside it is not. Either show the charge (`+ 2% credit 34,200`) or drop the `n × price` when there is one. Code: `src/apps/manager/decide/kinds/short.tsx:37-40`.
- **R4-2 (new; F10): a loss with two items.**
  - **Today's row:** the sub-line is clipped to `Musa · 3 Cement · 1 Padlock · 1…`, so the age is lost.
  - **On the sheet:** the chip reads `Broken in the yard · 4 bags`, and the dock total reads `114,000 · 4 bags at cost`, though the loss is 3 bags plus 1 padlock (`loss.tsx:64` sums the quantities under the first item's unit).
  - **More on the sheet:** the head says `Padlock · 1 pcs`, the padlock gets the cracked-bag picture, and the head title drops to the bare `Damaged`.
  - The 114,000 is right.
- **R4-3 (new): the clash word.**
  - **Twice on Today:** a clash on Today's row is said in two places, the red row `Someone else just did this` and the band `Someone else just did this · Refreshed`. The board draws one.
  - **On a last card:** after a clash on a last card (D-5 at 12:20, 1 of 1), the sheet shows `All decided · 0 waiting`, while the + reads 1 and Today still lists the ask as a live row. On D-1 (5 of 8) the sheet comes back to the ask instead. The demo's clash leaves the ask open after "Refreshed", so check that a live refresh drops it.
  - **The band:** it never names the other answer. The MoneyCredit ERROR board draws `Someone else just did this · #0551 · On credit · load it · 09:40`.
- **R4-4 (gap 20): two names for one ask.** D-2's NEXT card still reads `Musa · check-in differs` in lower case, while Today's row and the sheet head now say `Musa's check-in differs`, and the board says `Check-in differs`.
- **R3-3 (open):** after a failed sheet answer, tap or slide, Today's row comes back plain. Checked with `&fail=price` on D-1 and `&fail=countTaken` on D-17. Today's own pill answer gets the red `Not sent` row.
- **Error dock (open, as round 3):** after a failure, the dock keeps the live answer, or the live slide, beside the red card's Try again, so there are two ways to resend. The boards put Try again in the dock.
- **R2-5 (open):** Today p4's rows are still 64–65 px, against about 42 px on the board, so 7 of the 10 answers show above Back to Today.
- **R3-4 (open):** D-13's asked line wraps to `… Owino` / `Plumbing`. D-15 reads `Nakawa Cement Depot`, where the board has `Denis's trip · Nakawa`.
- **Gap 25 (open):** the offline band floats over the NEXT card on the sheets and over the Watch tiles on Today. It also carries a Try again while there is no signal. A tap answer given offline shows the green strip with Undo rather than the board's `Waits`.
- **Gaps 20, 22, 23, 24 and 26 (open, unchanged):**
  - **Gap 20:** the NEXT cards are one line.
  - **Gap 22:** D-20's stage track has 5 stops.
  - **Gap 23:** D-4's head reads `#0570 Walk-in`, and D-32's head lacks `limit now 2M`.
  - **Gap 24:** D-19's knob shows a lock, and no refund or deposit is picked when the sheet opens.
  - **Gap 26:** the D-10 icon is a tag, and the Orders tab icon is a box.

---

# Round 5 (24 Dec 2026)

I rebuilt at `cb6b813` (`node tools/build-app.js manager`) and scored two things: DecideStock's SUCCESS state, which can now be reached, and D-18's new credit-charge row. Both were checked at 360 × 780, with the same DOM check as before. The screenshots are in the scratchpad under `review4-decide/r5-*`.

## 1 · DecideStock SUCCESS (R2-7): D-14 closes, then D-15

**How I reached it:** `?demo&at=1020&state=trip&push=x:checkin:trip-1009`, wait 700 ms, tap `.mg-dock .mg-ans`.

**Before the tap:** the check-in sheet reads `1 of 2`, and its NEXT card reads `Musa · Not on the list · keep it?` (3 m). The 10:15 check-in and the 10:20 extra now wait together, so R2-7 is reachable.

**After the tap:**
- The next card slides in at `2 of 2 · Not on the list · keep it?`.
- Above it is a navy strip with a green tick: `Take the check-in · −28,000` / `Musa · Denis see it` / `10 Undo`.
- The Undo counts down, then the strip leaves.
- DOM check: nothing under 44 px, no clipped text, nothing past 360 px, no text under 11 px. There is no red on screen, as the board draws for a tap answer.

**The two differences the builder named, compared with the board:**

| Board | Built | Below the board? |
|---|---|---|
| The strip reads `Ruth took Musa's check-in · Musa · Denis see it · Undo 6 s` | `Take the check-in · −28,000 · Musa · Denis see it · Undo 10` | **No.** The app's strip says the answer word on every sheet, which is the rule Today p3's board draws (`On credit · load it · #0551 · Musa · Grace see it`). The board's SUCCESS cell uses the push words instead, so the board disagrees with itself. The built strip also carries the amount. Redraw the cell, or settle in the spec which words the strip uses; don't change the app. |
| A line under the strip: `Denis's note → the trip's history` | missing | **Minor.** Nothing to decide is lost, but Ruth is not told that Denis's note is kept, which the board drew to answer "what happens to the note?". It costs a little on Glance. |
| `THEN 10:20 · 1 of 1 · Not on the list · keep it?` as a card under the strip | The whole D-15 sheet slides in, at `2 of 2` | No. This is the round's count, kept as fixed in round 2, and the same slide-in that Today p3 draws. |

**Score:** the closest page is DecideStock p3, scored on the board at 9 · 9 · 9 · 8 · 9. The success state scores 9 · 9 · **8** · 8 · 9.
- The Glance 8 is the missing note line, a minor gap.
- I treat the strip's words as the board's own inconsistency, so they cost nothing.

**DecideStock's state set now meets its board, so all 5 state sets meet theirs.**

## 2 · D-18 on a bill on credit: the credit-charge row

**What I compared:** the board's new strip ("ON A BILL ON CREDIT · D-18 · #0547 AT 2%", under phones 5–6) against the builder's built reference (`scratchpad/shots/d18-charge-built.png`). The demo has no return with a charge, so I could judge the look only, not drive it.

| Element | Board | Built | Match |
|---|---|---|---|
| The line | `5 × 11,250` · `−56,250` (green, large) | same | yes |
| The charge row | `Credit charge 2%` · `−1,125`, bold, between the line and Back on the shelf | same place, same weight, same right-aligned mono figure | yes |
| What they owe | `662,000 → 604,625` (crossed-out old figure), bar | same | yes |
| The slide | `Credit note raised · 57,375`, red knob, `Brian · Esther see` | same | yes |
| The arithmetic | 56,250 + 1,125 = 57,375; 662,000 − 57,375 = 604,625 | adds up | yes |

The reference also passes the visual checks: one red (the knob), nothing clipped, and the NEXT card wraps to two lines (`Denis · Price up · Ridge cap · #0552`).

**Score:** the board for this page is DecideOrders p3, at 9 · 9 · 8 · 8 · 9. The built row scores 9 · 9 · 8 · 8 · 9, so it is at the board. This rests on the look only: no charged return was driven on screen, so the figures through the write are not checked here.

## Round 5 verdict

- **Pages:** 21 of 22 are at or above their board. Today p4 is still the one below, on the minor gap R2-5.
- **State sets:** 5 of 5 now meet their board.
- **Blocking gaps:** none.
- **New minor gaps:**
  - **R5-1:** the DecideStock success strip doesn't say that Denis's note goes to the trip's history.
  - **R5-2:** the board's SUCCESS strip words (`Ruth took Musa's check-in`) disagree with the board's own rule that the strip says the answer word. Fix the board, not the app.
  - **R5-3:** add a `&state=` demo case with a charged return, so that D-18's charge row can be driven, not only looked at.
- The round-4 minors are unchanged.

> Note (24 Dec, after round 5): Today p4's R2-5 was fixed after round 4 (two-line rows at 47 px, every figure whole) and re-scored **at its board (9·9·9·9·8)** in `build-1-tabs.md` round 7, so all 22 pages here are at or above their boards.
