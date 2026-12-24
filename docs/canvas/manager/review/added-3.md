# Manager canvas: independent review, Added board 3 (24 Dec 2026)

I scored this board only from the rendered PNG. Before scoring I re-rendered it from the current `Added3.dc.html` (`png/Added3.png`, 2040×1720, fonts 6). I compared it with the approved boards (Money p4 and Old books on Added2, Orders, Team) and the Agent baselines from `added-1.md`. I ignored the board's own score panel. The *Manager today* column is the grey number from that panel.

Baselines (C · T · G · P · S):
- Details, Give a trip, Old books · another amount use the decision sheet: 9 9 8 8 8.
- Markups and Move it on (Stuck) use Agent Clients rows: 9 8 8 8 8.

## Result

**Not yet. Four of the five pages meet the baseline on every measure. Give a trip is below on In step (7 vs 8), because Moses as a rider breaks the decision rights. Move it on also has a blocking correctness gap: its drawn example is a move the Checking gate must refuse.**

| Page | Manager today | Baseline | New | Avg | Every measure? |
|---|---|---|---|---|---|
| 1 Details (D-25, sheet over Money p4) | 3.0 | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 8 · 8 · 9 | 8.6 | yes |
| 2 Markups (D-33, shop and each item) | 3.4 | 9 · 8 · 8 · 8 · 8 | 9 · 9 · 8 · 8 · 8 | 8.4 | yes |
| 3 Move it on (Stuck #0554, D-31) | 3.8 | 9 · 8 · 8 · 8 · 8 | 9 · 8 · 9 · 8 · 8 | 8.4 | yes (but see blocking 2) |
| 4 Give a trip (Denis → Moses, D-31) | 3.8 | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 8 · 8 · **7** | 8.2 | **no (In step)** |
| Old books · another amount / day (D-27) | 3.0 | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | 8.6 | yes |

## Notes per page

- **1 Details.**
  - Consistency: it is the same sheet over Money p4 (Ggaba hero dimmed), with field rows, the white Save pill in the navy dock, and "Grace sees · Ggaba Stores changed" with the bell.
  - Words and push: "was ~~0772 418 330~~ · changed" makes the edit obvious. The lock card matches the real push (`customer.changed`: "Ggaba Stores changed").
  - Taps: 8 → 4.
  - Glance (8): there is an empty band of about 100 px between the lock card and the dock, as on the round-4 sheets. The "Grace gets" card and the dock line say the same thing twice. Drop one, or pull the dock up.
  - Polish (8).
- **2 Markups.**
  - The navy hero has the shop's 25% with −/+ and a segmented bar ("Use it 5 · To set 1").
  - The To set card has 20 / 25 / 30% rungs with selling prices: 33,600 / 35,000 / 36,400, all correct on 28,000. The rivals track runs 34,000–36,000, and "Markup 25% · 35,000" is the handover answer word.
  - Each item steps on the row. Costs and prices agree with BRIEF and the other boards: Iron sheet 38,000→47,500, Cement 34,000→42,500, Y12 31,000→38,750, Ridge cap 27,000→33,750 (after D-3), Timber 9,000→11,250 (= the credit-note price).
  - Glance (8): the cast has seven items, but the bar counts 6. **Wall plugs** are not in "Use it 5" and not in the list. Either count them (Use it 6) or say why they are left out.
  - Polish (8): the − glyph renders as a short hyphen. The last row sits flush on the frame's bottom edge.
- **3 Move it on.**
  - The Orders head with stage chips (Checking 3 / 2, Buying 2 / 1, Packing 2 / 2, On the road 1, Delivered 2) agrees with BRIEF and Orders p1. The 2 h 40 m bar (07:00 placed · 09:00 limit · 40 m over) is the best picture on the board.
  - Three answers sit on one card: Nudge Denis (filled navy), Give it to Moses (row ›) and Yourself · Move it on (outline pill). There is one primary, but it is Nudge, not the page's job.
  - The dashed footer "Brian sees: Given to Moses" describes the Give answer on a page whose job is Move it on. It reads as if Moses were already chosen.
  - See blocking 2 on the gate.
- **4 Give a trip.**
  - The sheet over Team: Denis hero with a Nudge | Give it to segment, the trip card (11:30 · 3 suppliers · #0552 #0553 #0554 · Namanve Sheets, Katwe, Ndeeba, consistent with BRIEF), the "Who rides it" radio list, the lock card with the real `trip.sent` words ("A trip is yours now / A round, starting at Namanve Sheets: open it to set off."), and the white dock "Give it to Moses" with "Moses · Denis see". The visual language is right.
  - Polish (8): "His trip" puts a gendered pronoun in the copy; use "Trip" or "Denis's trip". The white selected segment and the white dock pill compete as two white primaries.
  - In step (7): see blocking 1.
- **Old books · another amount / day.**
  - The 290,000 / Another amount / Another day chips and the keypad reuse Promise's day strip and the same slide.
  - "250,000 · since 1 Oct · owes → 1,865,000" is right: 1,615,000 + 250,000.
  - Glance (9): the live "owes →" is a clear gain on Added2.

## States (row 2)

All eight are drawn, plus a gate refusal:
- default (the ways in);
- pressed (the + darkens, 25 → 30%, 11,250 → 11,700, "own");
- disabled ("Nothing to save");
- sending (a spinner on the one tapped);
- success (two navy ring toasts with Undo 10; this closes added-1 optional 9);
- error ("Not sent · Try again", the typing stays);
- offline (amber bar, rows read Waits);
- empty ("Every item has a markup", "Nobody else buys").

They are drawn, not described.

## Checks

- **One red.** Only p3 has `--accent`, the + FAB. The stuck bar's over-limit segment and the error/refusal borders are `--bad`, which is allowed. Pass.
- **44 px.** Steppers, rungs, Change, Nudge, Move it on, the segment, the radio rows, Try again, Waits, Undo and Close all render at 44 px or more. Pass.
- **11 px.** The smallest text in the source is 11 px (133 uses). Pass.
- **Clipping at 360.** Nothing is clipped. The Markups list runs off the bottom of the frame as a scroll, which is acceptable.
- **Figures.**
  - These agree with BRIEF and the boards: #0554 Lubowa 450,000 · Timber 2×4 40 pcs · Ndeeba 07:00; trip 11:30; the Ggaba phone 0772 418 330 (Money's look-alike); 1,615,000 owed.
  - The one gap is Wall plugs, missing from the markup count.
- **Decision rights.**
  - These belong to the Manager: `customer.edit` (edit any customer's details), `markup.set`, `order.move` (Sales, Manager), and `debt.open` (opening balance, Manager, owner's log).
  - Giving a trip on: the Manager may give it, but **the rider must be someone who may ride**. See blocking 1.

## The open question: Moses as a second buyer

**Not sound.** `docs/decision-rights.md` line 165 says riding a trip (`trip.collect`) is for **Buyer, Store**, and adds "Store staff may ride one too". Sourcing (Moses) has no `trip.collect`. His jobs are finding items and suppliers and keeping the price list right. Labelling him "Sourcing · buys too" invents a right the file does not give, and the Buyer app would not open the trip for his login.

The cast already has the right person:
- **Joy Namata**, Store, free at 09:40 (BRIEF: "Joy free"), may ride by rule.
- Musa is busy packing #0550.

Redraw "Who rides it" with Joy (free) and Denis (has it now). Make the words "Given to Joy" and "Joy · Denis see", and keep "Nobody else buys" for the empty state.

If Kevin wants Sourcing to ride trips, that is a decision-rights change. It is the owner's question, not a canvas choice.

The same applies to page 3's "Give it to Moses · Sourcing · finds items" for #0554. Under handover D-31 the Give writes are `handToPacker`, `handToDriver` and `giveTrip`. Handing a Checking order to Sourcing is none of them. A Sourcing request exists only for a line nobody has (glossary "Needs a supplier"). #0554's Ndeeba has been asked and simply has not replied. Either draw Give as giving Denis's trip on (to Joy), or list "give a Checking line to Sourcing" as an open question.

## Words (handover §3 + GLOSSARY)

| Word on board | In handover/glossary? | Verdict |
|---|---|---|
| Markup 25% · 35,000, Move it on (yourself), Give it to {name}, Nudge {name}, Not sent · Try again, No signal · it sends when back, Waits, Undo 10, Nothing to save, Goes in the owner's log, Old books, {name} sees | yes | OK |
| Ggaba Stores changed | the real `customer.changed` push | OK |
| A trip is yours now / A round, starting at … | the real `trip.sent` push | OK |
| Ruth nudged you | no. The real `team.nudge` push reads "Nudged Denis about #0554: …" | Use the push's words. |
| Given to Moses / #0554 moved to Buying | no, but they are the past tense of the answers, like Approve → Approved | Acceptable. Add them to the glossary with the answers. |
| Details, Markups, Each item, To set, Use it, own | new | "Use it" is unclear: say **Shop's 25% · 5**. Add "own" (an item's own markup) to the glossary or say **own 30%**. |
| changed, was | new | Acceptable. |
| Who rides it, free, has it now, not out yet, buys too, His trip | new | Drop "buys too" (see above) and "His". The others are acceptable; add them. |
| Kept in Checking, Ndeeba's yes | new. The glossary says Checking = "{Buyer} asks the suppliers" | Acceptable. Add "Kept in Checking" as the gate's no. |
| Every item has a markup, Nobody else buys, Another amount, Another day, Moving | new | Acceptable. |

## Fixes

### Required (blocking)

1. **Give a trip: the rider.** Replace Moses with Joy Namata (Store, free). Decision rights `trip.collect` is Buyer, Store, and Sourcing may not ride. Update the dock ("Give it to Joy"), the push line ("Joy · Denis see"), the success toast and the sending card. Do the same on page 3's "Give it to Moses" row, or record the Checking-to-Sourcing hand-off as an open question for Kevin. This lifts In step to 8 or more.
2. **Move it on: do not offer a move the gate must refuse.**
   - The problem: #0554 waits on Ndeeba's yes, and decision-rights §"The order leaves Checking" says the gate refuses that move. The app can ask the gate first (`orderCheckingGate`).
   - On the default page, show "Move it on" disabled with the reason in the button's words, for example "Waits on Ndeeba's yes", per BUILD's disabled rule. Or draw the default page on a move the gate lets through (#0549 On the road → Delivered, already in "the ways in").
   - Keep "Kept in Checking" as the server's refusal for the race.
   - Remove the "Brian sees: Given to Moses" footer from this page. It describes another answer.

### Optional

3. Markups: count Wall plugs (the cast has 7 items), and change "Use it 5" to "Shop's 25% · 6" or explain the gap.
4. Details: drop either the "Grace gets" card or the dock's "Grace sees" line, and pull the dock up. This removes the empty band of about 100 px.
5. "Denis sees: Ruth nudged you" → use the `team.nudge` push's words.
6. "His trip" → "Trip" or "Denis's trip".
7. Give a trip: make the selected segment navy-outline, so the dock's white pill is the only white primary.
8. Draw the − sign as a true minus, the same as the round-4 steppers.
9. Old books: decision-rights line 113 says an opening balance is set "only before they trade", and Ggaba already owes 1,615,000. This was carried over from Added2. Ask Kevin whether a balance may be changed after trading, or note that this card is for a customer who has not traded yet.
10. Add the new words above to `docs/audit/GLOSSARY.md` (or handover §3) once they are kept.

## Round 2 (re-rendered `Added3.dc.html`, 24 Dec 2026)

I re-rendered the board (`png/Added3.png`, 2040×1720, fonts 6) and scored it from the PNG again, by the same method.

**Blocking fixes 1–2: both done.**
1. **The rider.** "Who rides it" now lists **Joy Namata · Store · may ride a trip · free** and Denis · has it now. This is `trip.collect` (Buyer, Store), so the decision rights now hold. All of these now name Joy:
   - the lock card: Store · "A trip is yours now", the real `trip.sent` words;
   - the dock: "Joy · Denis see · Given to Joy" and "Give it to Joy";
   - the sending card and the success toast;
   - the strip: "Give it to Joy".
   "Give it to Moses" is gone from page 3, so the Checking-to-Sourcing question no longer arises.
2. **The gate.** Page 3 is now drawn on **#0549 Kyaligonza & Sons, On the road → Delivered**:
   - the 1,425,000 hero with the stage track;
   - "Ssali drives it · not marked delivered", then Yourself and the one navy "Move it on · Delivered";
   - "Bills itself 24 h after delivery" and "Brian sees: Delivered";
   - the line 30 sht × 47,500 = 1,425,000, which agrees with BRIEF.
   #0554 shows only as a dashed row with a disabled "Waits on Ndeeba's yes" (lock icon). The Disabled card draws the same thing. "Kept in Checking" stays, captioned as the race. The stray "Brian sees: Given to Moses" footer is gone.

**Optional fixes done:**
- 3: Markups lists 7 items, with Wall plugs 3,000 → 3,750, which agrees with D-10's cost of 3,000. The hero reads "Shop's 25% · 6 · To set · 1".
- 4: Details lost the "Grace gets" card and the empty band. The fields now run down to the dock.
- 6: "His trip" → "The trip".
- 7: the selected segment is now a navy outline, so the dock's white pill is the only white primary.
- 9: the opening balance moved to **Nansana Hardware**: 180,000 → another amount 150,000, "owes 0 → 150,000", captioned "no bill yet, so it may open". This matches `set_opening_balance` (0148:329), which refuses only once a customer has a bill or payment in the debt log. Nansana's #0551 is not billed.
- "Use it" → "Shop's 25%"; "own" → "its own".

**Point withdrawn (5, the nudge words).** The drawer is right. In `0184_manager_pushes.sql`, line 978 is the owner's-log line ("Nudged {name} about …"). Line 980 sends the `team.nudge` push with the title `{sender} nudged you`. So "Denis sees: Ruth nudged you" on the gate card is the real push word.

| Page | Baseline | Round 1 | **Round 2** | Avg | Every measure? |
|---|---|---|---|---|---|
| 1 Details | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 8 · 8 · 9 | 9 · 9 · 9 · 8 · 9 | 8.8 | yes |
| 2 Markups | 9 · 8 · 8 · 8 · 8 | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | 8.6 | yes |
| 3 Move it on (#0549) | 9 · 8 · 8 · 8 · 8 | 9 · 8 · 9 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | 8.6 | yes |
| 4 Give a trip (to Joy) | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 8 · 8 · 7 | 9 · 9 · 8 · 9 · 8 | 8.6 | **yes** |
| Old books · Nansana | 9 · 9 · 8 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | 9 · 9 · 9 · 8 · 8 | 8.6 | yes |

**Checks after the fixes:**
- One red per phone: only page 3's + FAB.
- 44 px or more on every tap target.
- No text under 11 px.
- Nothing clipped at 360.
- All eight states plus the gate refusal are still drawn.

**Still open (minor, not blocking):**
- **A new figure: Nansana's old books, 180,000 since 1 Oct.** It is not in BRIEF's Reconciled list. Add it, and note that it is only proposed at 09:40. D-7's evidence ("owes 0") stays true until it is saved. Once saved, D-7 would read owes 150,000 + 1,240,000.
- **The empty card's words.** It still reads "Nobody else buys" and "only Denis buys", but riding is now open to the Store. Say **Nobody else free to ride** to match "Who rides it".
- The −/+ steppers still draw the minus as a short hyphen.
- The new words from round 1 still need adding to `docs/audit/GLOSSARY.md` once kept, plus "may ride a trip", "Bills itself 24 h after delivery" (glossary: "bills itself") and "Waits on {supplier}'s yes".

**Verdict: every page is at or above its baseline on every measure. No blocking fix is left.**
