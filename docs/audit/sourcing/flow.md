# The Sourcing day, rethought (28 Dec 2026)

From the moment someone asks for an item we don't sell to the moment they
hear it is listed, plus the day's prices, the searches that found nothing and
keeping suppliers and items clean. Counted from sourcing.html at main
`9e104ff7`. Step 3 of `GOAL.md`; the hand-off map (`handover.md`, step 2)
is not written yet, so the push words here are proposals for it.

**How I counted.** Every tap, every screen change and every WhatsApp
"send" counts as 1 (the Buyer's flow.md counted them the same way). A typed
figure is listed apart as "+ typed". I assumed the app is already open on
Today, a push lands you there, and nothing fails. Optional steps
(Compare, the markup slider) are counted, because the app's next-move card
leads you through them.

**Baseline request.** Sam (Sales) asks for "Crane filler 20 L" for one
client. Sourcing asks 3 suppliers. A answers with a price and packing we
already have on file, B answers with new packing, C says no. Sourcing stocks
it, lists it and tells the asker.

---

## Job 1 · A request → the asker is told it is listed

### Today: 53 taps, 11 screens, 4 typed

| # | Step | Screen | Taps |
|---|---|---|---|
| 1 | A new request with no supplier is a "chance", not a job: Today → the purple "chances" banner → **Hunt it** | Main → Asks → Hunt | 2 |
| 2 | Hunt: the next-move card **Ask suppliers** | Hunt → AskSuppliers | 1 |
| 3 | **Ask the 3 who sell it** (pre-picked by `askSupDefaults`) → WhatsApp opens → send → back → "Did it go?" **Yes, sent** (opens the next) × 3 | AskSuppliers + sheet | 1 + 3×2 = 7 |
| 4 | Close back to the hunt | Hunt | 1 |
| 5 | A answers: Today row → **Log a price** → pick who → packing **Use it** → price field → type → Done → **Save** → **Back to the hunt** | Quote | 7 + typed |
| 6 | B answers, new packing: open → who → outer unit (tap + chip) → how many (tap, type, Done) → inside unit (tap + chip) → how many (tap, type, Done) → price (tap, type, Done) → "per" → Save → back | Quote + unit sheets + pad | 16 + 3 typed |
| 7 | C says no: hunt → their row → **No stock** (assumed: the candidate's own menu) | Hunt | 3 |
| 8 | Compare the two prices → back | Quotes | 2 |
| 9 | **See the verdict** → How we hold it: **Stock it** → **Next** | Decide | 3 |
| 10 | **Price it** → Suggest → slide a markup idea → Done → **Into the catalogue** | PriceIt | 5 |
| 11 | Aisle (open + pick) → **Put it on the shelf** (name and photo pre-filled) | AddItem | 3 |
| 12 | **Tell** Sam's client on WhatsApp → send → **Told ✓** | TellAsked | 3 |
| | **Total** | | **≈ 53 + 4 typed** |

Nobody tells the Manager there is a new item to price: listing puts it in at
the shop's default markup and the toast says "Ruth sets its own", but no push
goes to Ruth, and `markupSuggestion` is read only by sourcing.html (the
Manager never sees the idea from step 10).

### Each step, asked three questions

| Step | Needed? | Merge? | Can the app do it? | Result |
|---|---|---|---|---|
| Chance → Hunt it | no. A request *is* the job | — | every new request lands on Today as a row with its Ask already on it | cut |
| Open the hunt | not on the main path | — | the row carries the next move; the hunt page is a tap on the row for detail | cut |
| Ask each supplier | yes | **one message per supplier** for everything they owe us: new asks, today's prices, quotes about to lapse | pre-picks who sells it or something like it (`askSupDefaults`, the price list, items in the same aisle) | **1 tap per supplier** + the WhatsApp send |
| "Did it go?" | no | — | coming back from WhatsApp counts as sent; **Undo** for 10 s (glossary) | cut |
| Close back | no | — | the row moves to *Asked* by itself | cut |
| Log a price | yes, the figure | packing + price on one sheet | packing pre-filled: this supplier's last, else another's for this item, else the closest item in the same aisle; who answered is the row you tapped | **Price → type → Save = 2** (new packing +3) |
| No stock | yes | — | a **No** pill on the same reply row | **1** |
| Compare | not as a page | merge into Decide | the Decide row draws the prices as bars, best one marked | cut |
| Decide | yes, one choice | — | the verdict pre-selects *Stock it* or *Per client* | **1 tap** ("Stock it") |
| Price it | **not Sourcing's** (the Manager sets markups) | merge into List | the List sheet shows what Sales will see at the shop's markup and an optional "my idea" chip that rides the push to the Manager | 0 (optional idea +1) |
| Into the catalogue | yes, irreversible | one List sheet | name from the request's words, aisle from the closest item, photo from the quote | **1 slide** |
| Tell the asker | yes | — | push to whoever asked: Sales (`request.listed`, exists), the agent (new), the Buyer (`sourcing.found`, exists); the salesperson or agent tells their own client | **0** |

### Target: 16 (13 taps + 3 WhatsApp sends), 1 page and 2 sheets

| # | Step | Taps |
|---|---|---|
| 1 | Today · Needs you · **Ask** on A's row (A's message also carries A's prices due today) + send | 2 |
| 2 | Ask B + send | 2 |
| 3 | Ask C + send | 2 |
| 4 | Replies · A: **Price** → type → **Save** | 2 + typed |
| 5 | Replies · B: Price → change the packing (3) → type → Save | 5 + typed |
| 6 | Replies · C: **No** | 1 |
| 7 | Decide row: **Stock it** (opens the List sheet) | 1 |
| 8 | List sheet · slide **List it · Ruth sets the markup** | slide |
| 9 | Sam is pushed; Ruth is pushed | 0 |
| | **Total** | **16 + 2 typed** (from 53 + 4) |

**53 taps → 16 taps** (13 of them in the app).

---

## Job 2 · The day's share of prices (20 across 5 suppliers, 3 changed)

### Today: 34 taps + 3 typed

| # | Step | Screen | Taps |
|---|---|---|---|
| 1 | Prices tab | Prices | 1 |
| 2 | Per supplier: "how will you check?" **WhatsApp** (opens one message for all their rows) + send × 5 | Prices | 10 |
| 3 | **Same** on each unchanged row × 17 | Prices | 17 |
| 4 | **New** → type → **Save** × 3 | Prices sheet | 6 + 3 typed |
| | **Total** | | **34 + 3 typed** |

### Asked three questions

- *Pick how you check*: not needed every time. The app already remembers the
  last way for each supplier; the row's pill is that way's verb (**Ask** for
  WhatsApp, **Call** for a phone).
- *Ask*: merge with Job 1. A supplier with a new ask and prices due gets
  **one** message (the Supplier page already writes "Are these prices still
  right? … Please send me your price for …"; make it the only message).
- *Same × 17*: one answer per supplier, not per row. Most replies are "all the
  same". **All same** confirms every row of that supplier
  (`confirmPrice` unchanged, `how` kept). **Some changed** opens their rows:
  tap the one that moved (**New price**), type, Save; the rest are saved as
  still right (**Same**). A supplier whose message also carried a new ask has
  one **Price** pill that opens the same sheet. The app cannot see WhatsApp:
  nothing shows as answered until Moses enters it.
- A supplier on the supplier app (0132) answers by themselves: 0 taps.

### Target: 21 taps + 3 typed

| # | Step | Taps |
|---|---|---|
| 1 | Today · **Ask** on each supplier's row + send × 5 (shared with Job 1 when that supplier also has an ask) | 10 |
| 2 | Replies · 2 suppliers: **All same** | 2 |
| 3 | Replies · 3 suppliers: **Some changed** (or **Price** when the message also carried a new ask) → **New price** on the row that moved → type → Save | 9 + 3 typed |
| | **Total** | **21 + 3 typed** |

**34 taps → 21 taps.**

---

## Job 3 · A search that found nothing (one of each)

### Today: 12 taps

| Way | Steps | Taps |
|---|---|---|
| Hunt it | Today → chances banner → **Hunt it** → Capture (pre-filled) → **Save** → **Open the hunt** | 4 |
| Set it aside | chances banner → the search row → **Not ours** → **Set aside** | 4 |
| Teach a name | chances banner → the search row → pick the closest item → **This one** (+ typing if it isn't among the closest) | 4 |
| | **Total** | **12** |

The app already hides a search that matches an item we sell word for word
(`smWants` · `sold`) and already finds the closest (`smClosest`).

### Target: 4 taps

| Way | Steps | Taps |
|---|---|---|
| Teach a name | Needs-you row "**wall plug 6** · 5 searches · Rawl plug 6mm?" → **Same** (undo 10 s) | 1 |
| Hunt it | the same row's **Hunt it** (shown when nothing comes close): the hunt starts with the searches as its askers, and the Ask pills are already on the row | 1 |
| Set it aside | tap the row → **Not ours** | 2 |
| | **Total** | **4** |

Two pills at most on a row (the design language allows no more): **Same**
when a close item exists, otherwise **Hunt it**. Everything else is one tap
into the row.

**12 taps → 4 taps.**

---

## Job 4 · Keeping suppliers and items clean

### Today: 18 taps + typing

| Job | Steps | Taps |
|---|---|---|
| Merge two suppliers | Suppliers tab → look-alikes → which to keep → **Merge** | 4 |
| Two items that may be one | Today row → the pair → which name to keep → **Same** | 4 |
| Fix an item's aisle | Search → type → the item → **Edit** → aisle → **Save** | 5 + typed |
| Fix a supplier's details from the Buyer | Today row → Supplier → **Edit** → retype what the Buyer already typed → **Save** → back → **Mark done** | 5 + typed |
| | **Total** | **18 + typing** |

### Target: 8 taps

| Job | Steps | Taps |
|---|---|---|
| Merge | Needs-you row "Musa = Musa Hardware? · same phone" → **Merge** → slide (the one with more prices kept by default; it can't be undone) | 1 + slide |
| Twin items | row with both photos → **Same** (the name with more sales kept) or **Different** | 1 |
| Aisle | Search → type → the item → the aisle chip → pick (saves, with undo). When the app spots one in the wrong aisle (it already does, "In the wrong aisle?"), a row's **Move** = 1 | 4 (1 when spotted) |
| Buyer's fix | row "Denis: Musa's phone 0772… → 0701…" → **Apply** (writes was → now and closes the fix) | 1 |
| | **Total** | **8** |

**18 taps → 8 taps**, and nothing typed twice.

---

## Job 5 · The Buyer's "Needs a supplier" (client waits) → found → the Buyer told

### Today: 16 taps + 1 typed

| # | Step | Taps |
|---|---|---|
| 1 | It arrives as a dropped-line request (0139, pushed by 0131): chances banner → Hunt it → Ask suppliers | 3 |
| 2 | Ask 2 suppliers (send all, WhatsApp send + "Yes, sent" × 2, close) | 6 |
| 3 | First answer: open → who → packing → price → Done → Save → back | 7 + typed |
| 4 | The first price moves the hunt to Found, which pushes Denis `sourcing.found` ("… · ask them, the client waits") | 0 |
| | **Total** | **16 + 1 typed** |

The push doesn't say **who** has it or at **what price**, and the order line
stays "Needs a supplier" in the Buyer app, so Denis has to look it up.

### Target: 6 taps (4 in the app + 2 sends)

| # | Step | Taps |
|---|---|---|
| 1 | Needs-you row, red: "**Needs a supplier** · Denis · client waits" → **Ask** × 2 + send | 4 |
| 2 | Reply row → **Price** → type → Save | 2 + typed |
| 3 | Denis is pushed "Musa has it · 45,000 a tin", and Musa is put on the line, so his Ask pill is already there | 0 |
| | **Total** | **6 + 1 typed** |

No Decide and no List: a client-waits line is *per client* unless Sourcing
taps **Stock it** later. **16 taps → 6 taps.**

---

## The new shape: Today · red + · Suppliers (two tabs, as the Agent and the Buyer have)

Five tabs today (Today, Pipeline, +, Prices, Suppliers). The Agent's rule is
two tabs and one red move, and the work above all happens on Today's rows.

- **Today.** A navy hero with one figure, **Listed this week** (what Sourcing
  is for). Its bar shows today's prices: "12 of 20 prices · 8 to go".
  **On the move**: four tiles in the glossary's stage words: **Asked**
  (dashed, nobody asked yet) · **Looking** · **Found** · **Priced**. Each has
  face dots for who waits and a red badge when it waits on you. A tile opens
  the old Pipeline as a filtered list, a view rather than a tab.
  **Needs you**: one row per supplier to ask (items and prices together), one
  per reply in, then Decide rows, searches, twins and fixes. Each row has its
  action on it.
- **red + (Capture)**: what Sourcing hears outside the app: a client on
  WhatsApp or at the counter, a find at the market, a rival's price. Kept
  as it is. The market run is reached from the Ask group ("Going to the
  market? Ask in person").
- **Suppliers**: the people, each with their own price list and its health,
  and the whole list's health. The **prices a day** number moves to You.

**Removed:** the Pipeline tab (now the tiles) and the Prices tab (now the
rows by supplier plus each supplier's list).

## What the app does for Sourcing

| Automatic step | Needs | Migration |
|---|---|---|
| A new request is a Today row with its Ask on it (no chance step) | `askSupDefaults`, the price list, the closest items | no |
| One WhatsApp message per supplier: new asks, today's prices, quotes about to lapse | `mrItemsFor` already gathers these per supplier; which prices were asked today is kept on the phone, as the market-run plan is | no (open question 8) |
| Back from WhatsApp = sent, undo 10 s | candidate `askedAt` (exists) | no |
| Packing pre-filled (this supplier → another → the closest item in the aisle) | prices, candidates, aisles | no |
| A reply's supplier is known (the row you tap) | candidates | no |
| The stage moves itself on the first price (exists, Quote save) | — | no |
| Compare drawn on the Decide row; verdict pre-picks Stock it / Per client | `leadVerdict` | no |
| List sheet pre-filled: name, aisle (closest item), photo (the quote's) | `itPairs`/aisle logic | no |
| **Push the Manager: a new item to price**, with Sourcing's markup idea (`markup.set`) | `sourcing_leads` → listed, or the new product | **0194** |
| **Push the agent** whose stock ask is listed (agent_requests → that agent) | agent's login | **0194** |
| **`sourcing.found` names who and the price** ("Musa has it · 45,000 a tin") and the order line gets the supplier | the best candidate on the lead; a write to the line (or the Buyer reads the lead) | **0194** |
| **Push the asker when a request is dropped** ("We won't stock it"); today nobody is told | `sourcing_leads` voided/pass | **0194** |
| `request.listed` (Sales, exists, 0120): words to agree in `handover.md` ("We sell it now … Tell them") | — | words only, 0194 if changed |
| All same / Some changed per supplier | `confirmPrice` (exists) | no |
| Search row offers the closest as **Same** | `smClosest` (exists) | no |
| Buyer's fix **Apply** writes was → now | supplier and price writes (exist), `closeFix` | no |
| Merge keeps the record with more prices | `merge_suppliers` (0145) | no |

Every new push goes in **one** migration, **0194**, after Kevin approves the
canvas. Sourcing still never sets a markup: the idea rides the push and the
Manager decides (`docs/decision-rights.md`, Sourcing rows).

## What is removed or merged

- **Removed:** the Pipeline and Prices tabs (now tiles and rows); the
  "chance" step and the Chances page (new requests are rows); the "Did it
  go?" sheet; "close back to the hunt"; the hunt's seven-step card from the
  main path (the Hunt page stays as the detail); the "how will you check"
  picker each time; retyping the Buyer's fix; Sourcing telling clients of
  people who asked through Sales or an agent.
- **Merged:** asks + prices + lapsing quotes → one message per supplier;
  Log a price + packing → one sheet; Compare + Decide → one row; Price it +
  Into the catalogue → one List sheet with a slide; Landed → TellAsked
  (already) → a push; look-alike suppliers, twin items and wrong aisles →
  Needs-you rows.
- **Count of the five jobs:** 53 + 34 + 12 + 18 + 16 = **133 taps → 16 + 21 +
  4 + 8 + 6 = 55 taps**.

## Things the apps disagree on (for `handover.md`)

- Stage words: the app says **Requested … On the shelf** (`B_STAGE`) and
  "Shelf" (Hunt), the glossary says **Asked → Looking → Found → Priced →
  Listed**, and the push says "We sell it now".
- The markup idea (`markupSuggestion`) is written by Sourcing and read by
  no other app.
- A listed agent's ask and a dropped request tell nobody.
- Clients can be told twice: by Sales after `request.listed` ("Tell them"),
  and by Sourcing in TellAsked.

## Open questions for Kevin

1. **Who tells the client?** I suggest whoever asked (Sales, the agent, the
   Buyer), by push. Sourcing tells only the clients it captured itself
   (1 tap on the listed row). Today both can.
2. **Teach a name without a tap** when the search and the item differ only by
   spacing, units or one letter? I suggest keeping 1 tap with undo, because a
   wrong name sends Sales the wrong item.
3. **Hero figure:** *Listed this week* (suggested) or *Clients waiting*?
4. **Stage words:** pick one set (the glossary's, I suggest) for every app
   and every push.
5. **Client-waits lines:** per client by default (no Decide, no List), as
   above?
6. **The markup idea:** keep it as an optional chip that rides the Manager's
   push, or remove it? (Today it reaches nobody.)
7. **Prices a day** moves to You. Agreed?
8. **Which prices were asked today:** keep it on the phone (no migration; a
   second phone wouldn't see it) or store it (adds to 0194)?
9. **Market run:** keep it as a view off the Ask group, or drop it until the
   shop asks for it?
10. **Stock it on a client's ask:** when Moses lists a client's ask as Stock it
    (Crane filler 20 L for Kato, #0550), does the Buyer get a buy task for the
    stock, or only the order's own line once Grace sells it? I suggest only the
    order line (one way to buy), and stock buys stay the Buyer's own call.
