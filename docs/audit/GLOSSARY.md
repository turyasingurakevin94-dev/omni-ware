# Omni-ware glossary

One word per concept, shared by every app (store, owner, sales, buyer, manager, accounts, sourcing). Read it before a round. Add to it; never fork it. When a round changes a word, update the row here and give the round in **Decided**.

Most rows come from the Store audit rounds (`docs/audit/store/`, mainly round 6, WORD-01..10). The Sales rows come from the Sales app reviews (`test/sales-app.test.js` pins them).

## Copy rules

- **Short plain words** for low-literacy users. One word per concept, everywhere.
- **People by name.** The display name the person chose, never a login or email handle.
- **Order numbers** as `#0550`.
- **No system words on screen.** Never SQL, function, migration or error-class words. A failure says what happened in plain words; a code may follow for Kevin.
- **Counted words through one helper** (`nOf()` in the Store): "1 item", "2 items", never "1 items". *(Store R2 · FLOW-07)*

## People

| Word | Means | Never | Decided |
|---|---|---|---|
| A person's name | The name they chose (`members`, Store R5 · PRIV-04). Otherwise their staff record's name, unless it looks like a login. Otherwise their role: "The owner", "The manager", "The store" (`members[].role`, Store R10 · 0168), with a person mark in place of initials. Otherwise "A colleague". One resolver: `personName()` in the Store. | the login handle; "Someone"; a role word cut to "The" | Store R10 · WORD-11 |
| You | The person holding the phone, in their own lists ("2 yours") | their own name in their own list | Store R6 · WORD-05 |
| A colleague | A person with no name and no role the apps can show (someone who has left) | "Someone"; a handle | Store R10 · WORD-11 |
| Someone else just did this | The one sentence that keeps "someone": another phone changed this first, and the screen refreshed | a person's name guessed | Store R3 · REL-07, kept in R10 |
| Customer | Who an order is for | client | Sales UX audit |
| Ruth (the Manager) | The person who decides: prices under the shop's price, credit, voids, returns. Named by their display name, not their role, on screen. | the owner, for day-to-day decisions | `docs/decision-rights.md` |

## Orders and goods

| Word | Means | Never | Decided |
|---|---|---|---|
| Order | Anything a customer buys, written down. Shown as `#0548`. | quote (on screen); "Quote for …" in stock history ("Order #0548 · Walk-in") | Store R6 · WORD-09 |
| Line | One item on an order | — | Round skill |
| Checking · Buying · Packing · Going out · Delivered | The order's stages, in that order. Going out holds both the orders on a truck ("On the road · Ssali") and the pickups at the gate ("Ready to collect") | On the road as the stage's name; On road | Sales UX audit |
| To pack | Ready to pack now | counting "waiting on goods" in it | Store R6 · WORD-04 |
| Waiting on goods | Bought in for the order, not here yet ("+1 waiting" beside To pack) | to pack | Store R6 · WORD-04 |
| Delivered | Left the yard for good: at the door, or collected at the gate. "3 delivered today · 1 of them collected". | delivered and gone out counted differently | Store R6 · WORD-04 |
| Delivered (the button) | On the road, beside each stop: the camera, then "Delivered". It opens the photo proof. | Mark delivered | Store R10 |
| Coming in | Goods coming **into** the yard from suppliers: trips still buying ("Buying · 1 of 2") and trips heading back ("Coming"). A section of the In page. | On the way; on the road (that is orders going out) | Store R10 |
| On the road | Orders going **out** to customers on a truck. Its pills: "out now · delivered · collected" (collected is part of delivered). | coming in | Store R10 |
| Ready to collect | A packed pickup waiting at the gate for its collector (the order's stage is Going out). Sales: "Ready to collect · at the gate"; agent: "Ready to collect"; client: "Ready to collect at the shop" | It has left the shop; Packing for a packed pickup; "at the gate" for a trip | Store redesign, 11 Nov 2026 |
| Back at the yard | A buying trip that has come back and waits for its check-in ("Denis's trip is back at the yard · 3 lines"). "At the gate" is only for orders waiting to be collected and returns at the gate | At the gate (for a trip); a round is back | Store redesign, 11 Nov 2026 |
| Coming back | Goods on their way back to the yard: a delivery that could not be delivered ("Coming back · Ggaba closed"), or a return asked by Sales ("Coming back · #0548 · 2 bag") | On road; On the way | Store redesign, 11 Nov 2026 |
| Cancelled · put it back / Cancelled · bring it back | A cancelled order the yard still holds: on the bay or To pack, "put it back" (to the shelf); on a truck, "bring it back". The Manager's button stays "Cancel" | called off | Store redesign, 11 Nov 2026 |
| Counter sale · out | How the yard sees a counter sale: stock out of the shelf in the item's history, never a collection ("Counter sale" in every app; Accounts "Counter sale · income") | delivered · collected; Delivered today | Store redesign, 11 Nov 2026 |
| Delivered today | The day's Delivered count and the owner's and console's word for an order delivered today ("1 delivered today") | Done today; Completed | Store redesign, 11 Nov 2026 |
| Packing now | To pack's orders another person has started; each row names them | Someone's on it | Store R10 · WORD-11 |
| Remove (Waiting to send) | Drop something that was never sent from this phone, after "Remove it from this phone?" · Keep it / Remove. The books never had it. | delete; cancel (an order's word) | Store R10 · NAV-09 |
| Packed | The order is packed and checked | — | Round skill |
| Pack short | Pack fewer than the line asks (an amber choice) | a red button for a short pack | Store R4 · NAV-04 |
| Waits for the goods | A line that can't be packed yet (a grey, disabled button) | — | Store R4 |
| Hand over | Goods given to a collector at the gate | the shift change | Store R6 · WORD-02 |
| Pass the yard | The shift passed to a colleague; "End my shift" on You | hand over, handover | Store R6 · WORD-02 |
| Trip | A buying pickup; "trip · 3 suppliers" when it has several | round | Store R6 · WORD-08 |
| Delivery (supplier) | A supplier brings the goods to the yard | trip | Store R6 |
| Check-in | Counting a trip's goods into the yard. A difference is "Your check-in of Denis's trip". | a count (a count is of an aisle or an item) | Store R6 · WORD-06 |
| Counter sale | Pay and go, from our own shelf | — | Sales |
| Walk-in order | An order with no customer name; the shop packs it | — | Sales |
| {Buyer} asks the suppliers | What Checking is, said the same in Sales and the Manager; the Manager only when a price or credit waits | "Warren checks it"; "Checking is the buyer's · no buyer on the staff list" | Cross-app R1 · X-3 |
| Cancel asked · {Manager} decides | Sales asked the Manager to cancel; payment and changes wait; the Buyer holds it ("On hold") until the answer | Take payment on it; buying for it | Cross-app R1 · X-1 |
| Needs a supplier | A line with nothing on the shelf and nobody selling it yet; the Buyer picks one, or Sourcing finds it (Client waits). Never a tick | "found", "To ask" with nothing to tap, "unsourced" on screen | Cross-app R1 · X-2 |
| Taken | An order placed, not invoiced yet ("Taken today · 4 orders"); never called sold | "Sold today" for orders in Checking | Cross-app R1 · X-4 |
| Sell again | Start a new order from an old one | — | Sales UX audit |

## Stock

| Word | Means | Never | Decided |
|---|---|---|---|
| On the shelf / the shelf | The books less what has left for orders not invoiced yet | "books" next to a shelf figure ("The shelf has 3 kg", not "The books hold 3 kg") | Store R1 · DATA-04 |
| 12 on shelf · Order in · Out | Sales' three stock words on an item (on an aisle's card, over its picture, "12 left"): how many can be sold now; not on the shelf but the shop buys it for the order; can't be had | bought in; shop checks for supplier; waiting for a supplier; held; free | Sales design review, 28 Oct |
| Books | Only where the real books are meant | — | Store R1 · DATA-04 |
| Left the shelf · not invoiced yet | The orders between the shelf and the books, listed on the item page | — | Store, before the loop |
| No aisle yet | A product with no category. It takes no aisle letter. | a letter, "Other" | Store R1 · DATA-05 |
| Count it again | Start a new count of a place that already has one waiting; it replaces the old one when it is sent | a second count beside the first | Store R1 · DATA-01 |
| Count it now | What an empty shelf offers instead of a loss report | a loss report off an empty shelf | Store R1 · DATA-03 |
| I miscounted | Fix the number typed at check-in | — | Store R2 · FLOW-06 |
| Units | Lower case, through one formatter (`unitSay()`): "1 ctn · 6 pcs" | "1 Ctn" and "1 ctn" on one screen | Store R6 · WORD-09 |
| Count in the unit you can see | A packed line is counted in the pack or the loose unit; the books keep the line's own unit | — | Store R2 · FLOW-01 |

## Money

| Word | Means | Never | Decided |
|---|---|---|---|
| Client pays | What the client pays for an order or a line (`sellPrice`); only Sales or the Manager change it. The Buyer shows it as the order's figure. | the order's total worked out from the cost | Buyer R1 · BUY-02 |
| Cost | What the shop pays the supplier for a line (the buyer's price, stored in `items[].price`); shown beside Client pays, never as the order | "price" for the supplier's price on an order line | Buyer R1 · BUY-02 |
| Far from the list | A typed cost more than 50% above or below the list price: "Far from the list (24,000) · check it", then "Save anyway" | a silent save of a slip | Buyer R1 · BUY-07 |
| Not paid yet | An order that can't leave until it is paid. One label on the bay, Today, Load and the slip. The one reason, only on the order: "Sales take the money before it leaves, or Ruth lets it go on credit." | waits on money; holds; cash customer | Store R6 · WORD-03 |
| Can go | The Store's word for an order the money does not hold, when it does not know it was paid (a customer with a limit, a deposit, or paid): the yard sees no money. "Paid" only with the time it was paid; "On credit" when the Manager let it go | "Paid" for every order not held | The line-up · C5-2 |
| Owes | What a customer owes the shop (one customer: "Owes"; the list: "Owe") | — | Sales UX audit |
| To collect | Money owed that Sales should collect | — | Sales UX audit |
| Take payment | Record money a customer paid | — | Sales |
| Deposit | Money a customer paid ahead and confirmed keeping; their next bill uses it first. "Deposit 50,000", green; a balance below 0. | on account; credit (credit is the Manager's pay-later); "-50,000" | Sales R1 · SAL-005 |
| Give change | The default when someone pays more than they owe: the extra goes back | keeping it quietly | Sales R1 · SAL-005 |
| Paid over | Paid more than the bill, before anyone settled it (change, or a deposit if the customer confirms); Accounts settles it | — | Sales R1 · SAL-005 |
| Price coming | A line with no selling price yet; nothing is owed on it until the Manager prices it ("1 price coming", "Priced so far"). It still goes on the order. | to price; price to confirm; to be confirmed; billing it at cost | Sales R1 · SAL-007; renamed by the Sales design review, 28 Oct |
| Being checked | Money Accounts is checking: a bill that may already be paid, or a balance and bills that disagree ("349,000 apart · Esther is checking") | in question; doesn't add up; which is it; two figures with no word | Sales R1 · SAL-011; one word by the Sales design review, 28 Oct |
| Opening balance | What a customer owed before these books; its own striped line, never a bill | an unlabelled debt | Manager R1 · DATA-02 |
| Below cost | A line sold for less than it cost; red, with the loss | — | Manager R1 · DATA-04 |
| Given away | A line billed at 0 on purpose, with a reason; counted at cost in Margins | a silent 0 | Manager R1 · DATA-09 |
| Cancelled · Void | **Cancelled**: an order called off before any bill ("Order #0638 · Cancelled · Ruth cancelled it"). **Void**: a bill voided after it was raised. Never one for the other. | "Bill #0638 · Void" for an order that never had a bill | Line-up, 31 Dec 2026 (E-6-6) |
| UGX 41,450 | The currency word comes before a big figure, small, in every app (the Agent app's way). A small price in a line may trail it ("9,400 UGX / kg"). | "41,450 UGX" as a hero figure | Line-up, 31 Dec 2026 (X-5) |
| Refund | Money given back to a customer out of the cash book (a void with money) | — | Manager R1 · DATA-07 |
| No seller | Sales on invoices that name no salesperson (old records) | "not linked" | Manager R1 · DATA-06 |
| Sales invoiced | The one sales figure: invoiced goods in the period, no delivery fees, no test records; Today and Margins show the same | "sold" for a different sum | Manager R1 · DATA-08 |
| Sold (Sales' hero) | The person's own Sales invoiced this month; the bar's mint part is what is on the move and not invoiced yet, hatched while nothing is sold | Sold counting orders not invoiced | Cross-app R1 · X-4, SAL-6 |
| In hand | Shop money in Cash, Mobile and Bank, and any with the Buyer | cash position; balance | Accounts redesign, 28 Dec 2026 |
| Cash · Mobile · Bank | The three places money is | MoMo; Mobile money; momo | Accounts redesign, 28 Dec 2026 |
| With Denis | Trip cash given and not counted back; not in the drawer, not spent | in the drawer; short | Accounts redesign, 28 Dec 2026 |
| Give cash → Gave | Accounts hands over trip cash | Cash handed over; Cash for the trip is ready | Accounts redesign, 28 Dec 2026 |
| Cash back → Counted | What a trip brings back, then counted by Accounts | Should come back; settle its cash; the change and the receipts | Accounts redesign, 28 Dec 2026 |
| Agrees · Short · Over | A count against the book | variance; shortage; overage | Accounts redesign, 28 Dec 2026 |
| Closed · Not closed | A day whose three counts are in, or not | never closed; balanced | Accounts redesign, 28 Dec 2026 |
| Bill to send → Bill sent | A customer's bill waiting to go out, then shared | Invoiced — send it; INV-0548 | Accounts redesign, 28 Dec 2026 |
| Bill to record → Bill recorded | Goods the yard counted from a supplier, then on the books | a paper bill to record | Accounts redesign, 28 Dec 2026 |
| Goods left with us | A supplier's goods paid for only when they sell. On the supplier's own screen: Goods left with Mukasa | consignor; consignment | Accounts redesign, 28 Dec 2026 |
| Refund → Refund given | Due when Ruth voids or cancels; booked when the cash leaves | paid back; to pay back | Accounts redesign, 28 Dec 2026 |
| Correct → Corrected · Kept as it was | Accounts' two answers to an ask about a payment | Payment left as it is; the fix | Accounts redesign, 28 Dec 2026 |
| Change given | The answer to Give change | Change given back | Accounts redesign, 28 Dec 2026 |
| Bonus asked → Bonus paid | An agent's month bonus | commission claim; claimed; settled | Accounts redesign, 28 Dec 2026 |
| Promise recorded | A customer's day to pay is written down. Kept means they paid | Keep the promise; Promise kept | Accounts redesign, 28 Dec 2026 |
| To pay | Everything the shop must pay, by the day it falls due | we owe (three sums); payables | Accounts redesign, 28 Dec 2026 |
| Money on a phone | Shown only to the roles allowed to see it, enforced in SQL by role. The yard's phone gets no money at all. | hidden in the browser only | Store, before the loop (0159, 0160) |

## Suppliers (both sides say the same)

| Word | Means | Never | Decided |
|---|---|---|---|
| Yes | A supplier has everything asked, at the price asked. The order's line becomes Found | Have it; has everything; Said have all; Yes · same | Supplier redesign, 28 Dec 2026 |
| Short · 40 of 60 | A supplier has some of it. Also the count at the stall | is short on some lines; Not found for a part | Supplier redesign, 28 Dec 2026 |
| Out | A supplier doesn't have it, on an ask or on their price list. The order's line becomes Not found | none; ✕; Out of stock now; They don't have it | Supplier redesign, 28 Dec 2026 |
| New price · 27,000 (24,000) | A supplier's price is not the listed one: up, down, or the first price for an item | Changed; Price up / down; Cost up; sent a price | Supplier redesign, 28 Dec 2026 |
| All same · Same | A supplier says the listed price still holds | Still the same; Still right; Mark checked | Supplier redesign, 28 Dec 2026 |
| Asked · Asked again · Not needed | What the shop tells a supplier about goods it wants, or no longer wants | — | Supplier redesign, 28 Dec 2026 |
| Coming → Ready → Collected → Checked in | A pickup as the supplier sees it: the buyer set off, the goods are ready, the buyer took them, the yard counted them | Rider; Counted at the shop (for the buyer's count); Have it ready | Supplier redesign, 28 Dec 2026 |
| Not right | A supplier disputes a count, a bill or a payment; the one who holds it answers Corrected or Kept as it was | query; Tell the shop | Supplier redesign, 28 Dec 2026 |
| Taken off | Money the shop holds back from a supplier's next bill | a bill of 0; credit (to a supplier) | Supplier redesign, 28 Dec 2026 |
| Listed · Not listed | Sourcing's answer to an item a supplier offers | accepted; declined | Supplier redesign, 28 Dec 2026 |
| Price saved | Sourcing took a supplier's new price; “Old price kept” when not | accepted; approved; declined | Supplier redesign, 28 Dec 2026 |
| Bill 2207 | A supplier's bill, by the number on the paper | PINV-0405 to a supplier | Supplier redesign, 28 Dec 2026 |

## Time

| Word | Means | Never | Decided |
|---|---|---|---|
| How long | A duration: "just now" under a minute, "41 m", "9 h 41 m", "2 days" (`howLong()`) | a clock time for a duration ("oldest 9:41") | Store R6 · WORD-07 |
| When | A moment: "15:20" today, "Thu 23:28" otherwise (`whenAt()`) | a clock time with no day when it isn't today | Store R6 · WORD-07 |
| Undo | 10 seconds, or until the screen changes, everywhere | 5 s in one place, 10 s in another | Store R2 · FLOW-02 |

## Sending and loading

| Word | Means | Never | Decided |
|---|---|---|---|
| Sending… | The write is on its way (a neutral spinner) | a green tick before the server says yes | Store R3 · REL-05 |
| Not sent yet / Kept on this phone | Kept in the outbox; it sends itself when there is signal (amber) | "Sent" | Store R3 · REL-05 |
| Which shop? | The question when one sign-in opens more than one shop; the choice is kept on this phone until sign-out | opening the first shop without asking | Sales R3 · SAL-019 |
| Sent | Only after the server's yes (green) | — | Store R3 · REL-05 |
| Waiting to send | The one list of what isn't on the books yet ("Not sent · N") | "Nothing is waiting" while something is | Store R3 · REL-04 |
| Not sent | A write the books refused, with why and how many tries; it stays until Remove or Try again and never holds up another | a silent jam; "Discard" (the word is Remove) | Cross-app R1 · SAL-3 |
| N waiting to send | The head's word while anything waits on this phone; Live only when nothing does | "Live" with writes stuck | Cross-app R1 · SAL-3 |
| Not done | The bar that stays until the work is done: amber "no signal", red for a save that failed ("tell Kevin · code"), blue "Someone else just did this · Refreshed" | a 5 s toast; losing the work | Store R3 · REL-07 |
| Could not load the yard | A failed load, with Try again and a code | an empty yard, 0s, "No products" | Store R5 · PRIV-03 |
| Checking your shop… | Signed in; the phone is asking which shop this person works in | a blank screen; "This login has no shop" too early | Store R8 · REL-11 |
| Could not reach the shop | The shop could not be asked just now, with Try again, a code and Sign out | "This login has no shop" after a failed read | Store R8 · REL-11 |
| Updating… | Showing the copy saved on this phone while the fresh one comes; "Updating · saved 7:52" when that copy is more than 10 minutes old | "Live" before anything fresh has arrived | Store R9 · SPD-04 |
| Live | This session has loaded fresh data and the phone is online | — | Store R9 · SPD-04 |
| Update ready · Reload | A newer app has been downloaded; one tap switches to it. The next open uses it anyway | a silent change in the middle of a job | Store R9 · SPD-01 |
| Try again | Retry after a failure; the work is kept | — | Store R3 |
| Back online to sell | A slide that writes waits for the connection | — | Sales review 5 |

## Screens and navigation

| Word | Means | Never | Decided |
|---|---|---|---|
| Back | The app's one Back: a sheet, then the screen, then the tab | the browser leaving the app | Store R4 · NAV-02 |
| Leave Omni-ware? | Asked by Back on Today | leaving without asking | Store R4 · NAV-02 |
| Look only | An order this person can't act on, opened read-only, saying what it waits on | Pack on an order that isn't theirs to pack | Store R4 · NAV-04/05 |
| Did you mean | Nothing found offers the nearest shop words | a dead end | Store R4 · NAV-06/07 |
| Show 30 more | A long list draws 30 rows, then adds 30 a tap; the chips still count every match | a cap that hides rows | Store R9 · SPD-02 |
| Needs you | Today's list of jobs for this person | — | Sales, Store |
| For you · In the yard today | Alerts: only today's "for you" alerts are unread; opening Alerts reads them | counting others' routine check-ins as unread | Store R6 · WORD-10 |
| No limit set · {Manager} decides | A customer with no credit limit can buy on credit only with the Manager's yes; the order waits in Checking | "★ no limit" | Sales R2 · SAL-016 |
| Test · not counted | A QA record (a "TEST …" name, a TESTQA ref): kept and listed, in no figure | — | Sales R2 · SAL-018 |
| At least 1 — use the bin to remove it | What a count under 1 says; the box goes back to the line's count | "At least 1 · or remove the line" (Sales R1) | Sales R2 · SAL-015 |
| Signed in as someone else | Another login is under this app; nothing is saved until the app's own person signs in again | carrying on as the other login | Sales R1 · SAL-002 |
| Big text | You → Big text: every size one step up, at least 1.2×; controls 52 px; nothing clipped at 360 | a zoom that squeezes the layout | Store R8 · A11Y-01 |
| Asked of Sourcing | Requests for items the shop doesn't sell: Asked → Looking → Found → Priced → Listed | — | Sales |

## Buttons say what they do (Manager, 28 Dec 2026)

A button says the act; the answer word is what the asker, the push, the strip and the log say once it is done
(`doWord`, `src/core/manager/words.ts`). "Cancelled" on a button read as a status, and one tap cancelled the order.

| The button | Then everyone sees |
|---|---|
| Cancel order · Keep order | Cancelled · Kept |
| Approve 46,000 · Use 33,750 · Set price | Approved · Shop's price · Price set |
| Allow credit · Load it · Save promise | On credit · On credit · load it · Promised |
| Write off · Keep on the shelf · Take the count | Written off · Kept on the shelf · Count taken |
| Raise credit note · Keep as sold · Void the bill · Keep as billed | Credit note raised · Kept as sold · Voided · Kept as billed |

## The Manager's kept jobs (Added3)

The words of the five jobs Kevin kept from the old Manager app on 24 Dec 2026 (`docs/canvas/manager/Added3.dc.html`, reviewed `docs/canvas/manager/review/added-3.md` round 2; built in `src/core/manager/words.ts` `JOB`).

| Word | Means | Never | Decided |
|---|---|---|---|
| Details | A customer's name, phone and area, on their page ("Details · Change"); Save names what changed ("Save · new phone") | edit customer; profile | Added3 p1 (D-25) |
| {customer} changed | What the salesperson gets when the Manager changes a customer (the `customer.changed` push, 0158:136): "Ggaba Stores changed · Ruth: New phone 0701 266 914" | — | Added3 p1; 0158 |
| was ~~…~~ · changed | The old value struck under a field that changed | — | Added3 p1 |
| Nothing to save | A Save with nothing changed (off) | an empty Save that does nothing | Added3 disabled card |
| Markups | The page of markups: the shop's, each item's, and the new items to set | Margins (the old page's name) | Added3 p2 (D-33) |
| Shop's 25% | The shop's markup, for every item with none of its own | default markup (on screen) | Added3 p2, review round 1 ("Use it" → "Shop's 25%") |
| its own | An item's own markup, not the shop's ("Timber 2×4 · its own · 30%") | own (alone) | Added3 pressed card, review round 1 |
| To set | New items waiting for their markup (the markup asks); empty: "Every item has a markup" | to price | Added3 p2 |
| Each item | The list of items with their cost → what they sell at | — | Added3 p2 |
| Move it on | Moving an order on to its next stage yourself ("Yourself · On the road → Delivered", "Move it on · Delivered"); sending: "Moving" | Mark done; next stage | Added3 p3 (D-31); handover D-31 |
| Yourself | The Manager doing a job herself, beside who holds it ("Ssali drives it" · "Yourself") | Ruth (her own name in her own list) | Added3 p3 |
| Waits on {supplier}'s yes | Move it on off: the Checking gate waits for a supplier to say yes (0174) | a move offered that the gate must refuse | Added3 disabled card; review blocking 2 |
| Kept in Checking | The server's no to a move out of Checking (the gate changed after the tap) | Not sent (it was sent; the gate said no) | Added3 "Checking gate · refused"; manager.html ACT.oanext |
| Bills itself 24 h after delivery | Said before Delivered: the order bills itself a day after it is delivered (glossary "bills itself", D-8) | Invoice now | Added3 p3 |
| Given to {name} | The past tense of "Give it to {name}" (a trip or a job given on) | Assigned | Added3 p4; review round 1 |
| Who rides it · may ride a trip · free · has it now | A trip's riders: Buyer or Store, in and free (decision-rights `trip.collect`); the one who has it now, off | Sourcing as a rider; "buys too" | Added3 p4; review blocking 1 |
| not out yet | A trip given but not set off (every stop open or assigned) | — | Added3 p4 |
| A trip is yours now | The rider's push (`trip.sent`, 0183:677): "A round, starting at Namanve Sheets: open it to set off." | — | Added3 p4; 0183 |
| Nobody else free to ride | Give it to off: nobody else may ride the trip now | Nobody else buys (riding is open to the Store) | Added3 empty card; review round 2 |
| Another amount · Another day | An opening balance other than the old books' figure, or owed since another day; only before the customer trades (0148) | — | Added3 "Old books · Nansana" (D-27) |

## The Owner's app (29 Dec 2026, waits for the canvas's approval)

The owner's log uses the word of the app that decided (`docs/audit/owner/handover.md` §1). These are the owner's own.

| Word | Means | Never |
|---|---|---|
| Worth a look | Decisions that stand out from the usual. They are done; nothing waits | Needs you, Waiting, To approve |
| All as usual | Nothing stands out | All clear |
| Put back | The owner returns a decision to what it was, with Undo for 10 seconds; the role hears "{Owner} put it back" | Revert, Override, Undo (that is the 10 seconds) |
| Joseph changed it | What the role reads when the owner sets another value (the owner's own name) | The owner, Admin |
| By itself | What the shop's own runs did (an order billed 24 h after delivery) | System, Auto, The 24-hour run |
| Evening summary | The one push the owner gets each day | Digest |
| Off for you | A job the owner switched off for a role | Permission, Access, Disabled |
| Shop's goal | The month's goal the owner sets; a salesperson's is their Goal | Target |
| Save a copy · Restore a copy | The shop's books saved, and brought back | Backup, Export, Import |
| Delete or restore · Delete for good | The page, and the slide that removes one thing whose past orders keep its name | Permanent, Hard delete |
| Hold credit after | The Manager's hold: no more credit once a bill is this many days old | Credit hold line |
| Only you can now | A job switched off that nobody on the team still holds | Nobody can |
| Aisles | The list the Store and Sourcing pick from | Categories |

## Not the same across apps yet

Fix these in the next round that touches each app.

| Where | Says now | Should say |
|---|---|---|
| Sales: the order stamp | "NOT PAID" / "PART PAID" | "Not paid yet" (Store R6 · WORD-03); "Part paid" when some is still owed (decided 2 Jan 2027, LINEUP Sa-39) |
| Database push `store.handover` (0157/0159) | "… handed you the yard" | "… passed you the yard" (needs a migration) |
| Buyer (R1 · BUY-11, `whenShort`) vs Store (`whenAt`) | Buyer: "Yesterday 15:41", "Tue 10 Nov"; Store: "Thu 23:28" | one rule for a moment not today, in `core/time.ts`, every app (Kevin to pick) |
