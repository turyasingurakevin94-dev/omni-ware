# Who decides what: decision rights for the Omni-Ware team

**Status: binding.** Agreed with the owner on 18 Oct 2026, revised the same
day, and completed with the owner's answers on the open questions (trips,
restock, trip cash, sourcing intake, supplier confirmations, delivery
directions, push, and where the owner works). This file is the authority on who may decide what in every
Omni-Ware app and in every migration that writes `role_tasks`. The apps are
index.html, sales.html, buyer.html, store.html, manager.html, accounts.html,
sourcing.html, owner.html and supplier.html.

If code, a comment, a migration header or a line of UI text says "the owner"
for a decision this file gives to a role, **this file wins**. Correct the
other place in the same change. `test/decision-rights.test.js` holds the table
below against the migrations, so the two cannot drift apart silently.

---

## 1. The principle: the owner watches the machine, and is not part of it

> **Nothing in the day-to-day running of the shop waits for the owner.**
> Every operational decision belongs to a role. The owner reviews, watches
> and sets policy. The owner can step in on anything, but no order, payment
> or job may ever sit waiting for an owner who may not reply.

| | Role | Job |
|---|---|---|
| 1 | **Owner** | Hires, sets policy numbers, and watches. **Gets a log, never a queue.** Keeps only the governance listed in section 4. |
| 2 | **Manager** | Runs the team on the ground. Decides prices (anything at or above cost) and markups. Decides credit and invoicing, returns, voids and credit notes, short picks and stock write-offs. Edits customers, watches debtors, and sets each salesperson's goal. |
| 3 | **Accounts** | The treasurer, chosen by the owner with trust. Runs **everything finance**: payments in and out, expenses and other income, transfers, payroll and rent, loans and assets, supplier and agent payments, and the daily close. Sees every financial figure and report. |
| 4 | **Sourcing** | Finds new items and new suppliers and negotiates. Keeps the supplier price list right, confirming the share of prices the owner sets for each day. |
| 5 | **Sales, Buyer, Store** | Do the work and propose exceptions. Nobody decides their own exception. |

### Where each kind of work lives

- **Actions live in the phone apps.** Every operational action has a home in
  the role's phone app. That includes everything that today can only be done on
  the desktop console.
- **The Owner app** holds only what needs the owner: hiring, roles and task
  switches, the policy numbers, the log of every decision, stepping in, and the
  governance in section 4.
- **The desktop console becomes the intelligence centre**: analytics, the AI
  manager, forecasts and reports. It informs and advises, and it is not where
  the day's work is done. Until each action exists in a phone app, the console
  keeps it working. Once the phone app has it, the console's copy is retired.

Three rules hold for every role:

- **Nobody sells below cost** in a role app. Cost is the only price floor.
- **Every decision a role makes for the owner is logged**: who, when, and what
  it was before. The owner sees it without approving it.
- **A day-to-day job with no row in section 2 is a gap, not the owner's.** Ask
  the owner which role takes it; never default it to the owner.

The old wording, "stays the owner's" (migrations 0083, 0113 to 0117),
described the first build, not the policy. Where it covers a row in section
2, it is out of date.

---

## 2. The decision table

`Who decides` lists the roles that hold the task. The owner and admins hold every
task through `has_task()` (0113) and are not listed: they *can*, but are never
*needed*. `Built` says which of those roles a migration grants the task to
today:

- **yes**: every role listed holds it
- **no**: none holds it yet (it is planned, see section 5)
- **yes: Buyer**: only the roles named hold it so far

A session that builds a row grants the task in a migration and updates the
row in the same commit. The test fails on any mismatch, in either direction.

### Selling and pricing

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| Make an order at or above the shop's price | `quote.make` | Sales | — | — | yes |
| **Sell over the counter: pay and go, for goods on the shelf** | `counter.sell` | Sales | — | — (the Manager's log; no push, it waits on nobody) | yes |
| **Forward an item we don't sell to Sourcing, while taking the order** | `sourcing.ask` | Sales | — | Sourcing | yes |
| **Sell below the shop's price (at or above cost)** | `price.approve` | Manager | Sales | Sales, owner's log | yes |
| **Price a line that has no selling price or no known cost, when the shop's markup cannot** (0198) | `price.approve` | Manager | Sales, Buyer | Sales, owner's log | yes |
| **Change a product's markups or the shop's default markup** | `markup.set` | Manager | Manager | owner's log | yes |
| **See costs and margins** | `margin.see` | Manager | — | — | yes |
| Take a supplier's new price on an order line | `line.reprice` | Buyer | — | Manager (margin) | yes |
| Move an order along the board | `order.move` | Sales, Manager | — | — | yes |
| Add a customer (Sales); **edit any customer's details (Manager)** | `customer.edit` | Sales, Manager | — | — | yes |
| **Merge two records of one customer** (bills, balance and history move to the one kept) | `customer.merge` | Manager | Sales | owner's log | yes |
| Reply in WhatsApp chats, **a teammate's customer too, so no customer waits; each reply carries the sender's name and pushes the chat's salesperson** (Kevin, 28 Oct 2026) | `msg.reply` | Sales | — | the chat's salesperson | yes |
| **Take a new WhatsApp number as your customer (first to take it has it), or hand your own customer to a teammate with a note** (Kevin, 28 Oct 2026) | `chat.take` | Sales, Manager | — | the teammate | yes |
| **Move any customer's chat from one salesperson to another** (Kevin, 28 Oct 2026) | `chat.move` | Manager | Sales | both salespeople | yes |

### Invoicing, returns and voids

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| **Invoice a delivered order** (the nightly job invoices the rest, see section 3) | `invoice.make` | Manager | — | Accounts, Sales | yes |
| **Settle a short pick: bill what went, or the full quantity** | `pick.settle` | Manager | Store | Sales | yes |
| **Accept a customer return, raise a credit note** | `credit_note.raise` | Manager | Sales, Accounts, Store | Accounts, owner's log | yes |
| **Void an invoice** | `invoice.void` | Manager | Sales, Accounts | Accounts, owner's log | yes |
| **Cancel your own order while nothing is paid and nothing is bought** (Checking, Buying or Packing; past that, ask) | `cancel.ask` | Sales | the Manager | Store, the owner's log | yes |
| **Cancel an order before it is invoiced** (the Store puts back what was packed) | `order.cancel` | Manager | Sales | Store, Sales | yes |
| **Ask the Manager to cancel an order before it is invoiced** (your own order; take the ask back while it waits) | `cancel.ask` | Sales | — | Manager | yes |
| Send an invoice | `invoice.send` | Accounts | — | — | yes |

### Credit, debtors and agents

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| Release an order held for credit; **let a packed order a cash customer has not paid go on credit (the Store asks, 0156)** | `credit.release` | Manager | Sales, Store | Sales, Store | yes |
| **Set a customer's credit limit, payment terms, and the shop's hold days** | `credit.set` | Manager | Sales, Accounts | owner's log | yes |
| **Record a customer's promise to pay** | `promise.record` | Sales, Manager, Accounts | — | Manager | yes |
| **Give a customer an opening balance: what they owed before these books, once confirmed with them** (`set_opening_balance`, 0148; only before they trade) | `debt.open` | Manager | — | owner's log | yes |
| **Decide an agent's change or cancel request** | `agent.change` | Manager | the agent | Buyer, the agent | yes |
| Take a customer's payment | `payment.receive` | Sales, Manager, Accounts | — | — | yes |
| &nbsp;&nbsp;…as one write (`receive_payment`, 0139): the money spread oldest first or over the bills ticked, a receipt per bill, the bill's payments and share of the debt, the debt lowered and logged, the rest on account; nothing lands part-way | | | | | yes |
| Send a statement | `statement.send` | Sales, Manager, Accounts | — | — | yes |

### Money: the treasurer

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| Count each account at close | `day.count` | Accounts | — | — | yes |
| Close a day that agrees | `day.close` | Accounts | — | owner's log | yes |
| Book an untraced shortage or overage | `variance.book` | Accounts | — | owner's log | yes |
| Pay a supplier's bill | `bill.pay` | Accounts | — | owner's log | yes |
| **Set an opening balance; reopen a closed day** | `day.open` | Accounts | — | owner's log | yes |
| **Record an expense: rent, fuel, transport, utilities, anything paid out** | `cash.expense` | Accounts | — | owner's log | yes |
| **Record other income: a loan received, owner investment, other** | `cash.income` | Accounts | — | owner's log | yes |
| **Move money between Cash, Mobile Money and Bank** | `cash.transfer` | Accounts | — | owner's log | yes |
| **Correct a recorded payment, or move it to the right invoice** | `payment.edit` | Accounts | Sales, Manager | owner's log | yes |
| **Record a supplier's paper bill or a supplier credit** | `bill.record` | Accounts | Buyer | owner's log | yes |
| **Settle with a consignor** | `consign.settle` | Accounts | — | owner's log | yes |
| **Run payroll and rent: dues, days worked, absences, paying them** | `payroll.run` | Accounts | Manager (days) | owner's log | yes |
| **Record and repay loans** | `loan.edit` | Accounts | — | owner's log | yes |
| **Record assets, and their sale or disposal** | `asset.edit` | Accounts | — | owner's log | yes |
| **Pay agents: commission claims, cash an agent brings in** | `agent.pay` | Accounts | — | the agent, owner's log | yes |
| **Count a buying trip's cash back against the cash given; pay the Buyer back for stops paid on their own money (`buyer_payback`, 0154); take back cash handed over that no round used (`buyer_cash_back`, 0154)** | `trip.cash` | Accounts | Buyer | Manager, owner's log | yes |
| **See every financial figure: P&L, balance sheet, cash flow, debtors, creditors** | `finance.see` | Accounts | — | — | yes |

### Stock and the yard

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| Count a trip off the truck at the yard | `trip.checkin` | Store | — | — | yes |
| **Put a trip's goods on the shelf, from the yard's count** | `stock.receive` | Store | Buyer | Manager when it differs | yes |
| **Accept a difference between the buyer's and the yard's count** | `trip.difference` | Manager | Store | Buyer | yes |
| Count the shelf (blind stock take) | `stock.count` | Store | — | Manager | yes |
| Accept a stock take, which corrects the stock | `stock.correct` | Manager | Store | owner's log | yes |
| **Report damaged, lost or stolen stock** | `stock.report` | Store | — | Manager | yes |
| **Write off damaged, lost or stolen stock** | `stock.writeoff` | Manager | Store | owner's log | yes |
| Pick and pack an order | `order.pick` | Store, Staff | — | — | yes |
| Load the truck, choose the driver | `order.load` | Store, Staff | — | — | yes |
| Deliver, with proof | `order.deliver` | Store, Staff | — | — | yes |
| Lock a road route to a place; **name the delivery directions on the load map** | `route.lock` | Store | — | — | yes |

### Buying

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| Record a supplier's yes or out on an order | `supplier.confirm` | Buyer | — | Sales | yes |
| Switch a line to another supplier or our shelf, **or to another item (make or size)** | `line.switch` | Buyer | — | Sales | yes |
| Drop a line nobody has | `line.drop` | Buyer | — | Sales | yes |
| Plan a buying trip, with the cash for it | `trip.plan` | Buyer | — | — | yes |
| Ride a trip and hand it in (**Store staff may ride one too**) | `trip.collect` | Buyer, Store | — | Store | yes |
| **Buy to refill the shelf when no order needs it (what to buy)** | `buy.restock` | Buyer | Store | Manager | yes |
| **Hold a restock line ("not yet")** | `restock.hold` | Manager | — | Buyer | yes |

### Sourcing

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| **Work a request: asked, looking, found, priced, listed** | `sourcing.lead` | Sourcing | Sales | Sales (who asked) | yes |
| **Act on searches that found nothing: hunt them, set the words aside, or teach a name to an item we sell** (`search_misses`, `search_mutes`, `item_names`, 0146) | `sourcing.lead`, `product.edit` (a name) | Sourcing | Sales, agents, the website (by searching) | owner's log | yes |
| **Add a new item to what we sell, or edit a product's details (not its markup)** | `product.edit` | Sourcing | — | Manager (to set the markup) | yes |
| **Add or edit suppliers, and merge two records that are one supplier** (`merge_suppliers`, 0145) | `supplier.edit` | Sourcing | Buyer | — | yes |
| **Keep the supplier price list and rival prices right** | `price.list` | Sourcing | Buyer | — | yes |
| **Say two items are one item (or not), and put an item in its right aisle** (`item_twins`, 0152; the Buyer flags pairs as a sourcing_fix) | `product.edit` | Sourcing | Buyer | owner's log | yes |
| **Confirm today's share of prices, and set how many a day** (`set_prices_per_day`, 0145; the owner can still change it); the Buyer confirms by phone for a supplier who is slow or can't | `price.confirm` | Sourcing, Buyer | — | owner's log | yes: Sourcing, Buyer |

### The team

| Decision | Task | Who decides | Proposes | Told | Built |
|---|---|---|---|---|---|
| **Set each salesperson's goal** | `goal.set` | Manager | — | the salesperson, owner's log | yes |
| **Set how long an order may sit in each stage** | `team.limits` | Manager | — | — | yes |
| Hand a job to another person | `order.assign` | Manager | — | both people | yes |
| Nudge someone | `team.nudge` | Manager | — | the person | yes |

---

## 3. How the key flows must work

### Invoicing: the Manager, or automatic after 24 hours

- The **Manager** invoices delivered orders from the Manager app.
- **Automatically**, 24 hours after `deliveredAt`, every delivered order that is
  still not invoiced gets invoiced by a server job. This must not depend on
  anybody having an app open.
- The job skips an order only when something is still undecided: an unsettled
  short pick, or a price waiting for a decision. That order goes to the
  Manager's Needs a yes. It never waits for the owner.
- Invoicing does three things at once:
  - takes the stock off the shelf, oldest lots first;
  - raises the customer's debt;
  - creates one bill per supplier.

  It lives in **one** database function, `invoice_order(shop, order)` (0119),
  used by the Manager's button, a salesperson's counter sale and the hourly
  run (`ow_invoice_due_orders`, on pg_cron). Never write a second copy in
  JavaScript. The console's Invoice button calls the same function (it
  saves the order first, then reads the shop back), so an order is never
  invoiced twice; the console invoices for itself only on a database
  without 0119. Taking an invoice back stays in the console: the server
  leaves on the order what that needs, and a copy that never saw the
  server's invoice cannot take it back.

**Cancelling an order** that is not invoiced yet is the Manager's
(`order.cancel`), except that the salesperson who took it cancels it alone while
nothing is paid and nothing is bought (0218, Kevin, 1 Jan 2027). Past that the
salesperson asks, the Manager decides, and the Store
gets a push to stop and put back whatever was packed. Once invoiced, it is a
void (`invoice.void`). The owner chose the Manager on 22 Oct 2026.
The ask is built (0181, `cancel_asks`): Sales asks on its own order
(`ask_cancel`, `cancel.ask`) with why, and may take the ask back while it
waits (`withdraw_cancel_ask`); the Manager is pushed (`order.cancel.ask`)
and answers with `answer_cancel_ask`. Yes is `cancel_order` itself, with all
its refusals; no is logged and pushed to the asker
(`order.cancel.ask.decided`). An order called off another way, or invoiced
first, closes its open ask.

### The price decision

```
  below cost      │  cost ──────────── Manager decides ──────────── shop's price  │  above the shop's price
  refused, always │  Sales proposes, the order waits in Checking for the Manager  │  Sales decides, no wait
```

- **The shop's price** is cost plus the product's markup (`products.*_markup_*`,
  else `presets.defaultMarkup`). It is what sales.html calls `shopSellPrice`.
- **Cost** is what sales.html calls `lineCost`.

```mermaid
flowchart LR
  S[Sales sets 200,000<br/>shop's price 210,000] --> C{Order in Checking}
  C --> B[Buyer asks suppliers<br/>at the same time]
  C --> M[Manager: Prices to approve]
  M -->|Approve| OK[Line approved at 200,000]
  M -->|Set price| NP[Manager sets 205,000<br/>Sales tells the client]
  M -->|Back to shop's price| SP[210,000<br/>Sales tells the client]
  B --> G{Every supplier yes<br/>AND every price decided<br/>AND credit not held?}
  OK --> G
  NP --> G
  SP --> G
  G -->|yes| NX[Order moves to Buying or Packing]
```

1. **Sales** sets a price below the shop's price. The line is tagged
   `priceNote: 'under'`, `priceBy`, `priceShop`, `priceAt` (already written
   today). The tag reads **"waiting for <Manager's name>"**.
2. **The Buyer** checks suppliers in parallel. No time is lost.
3. **The Manager** sees the line in **Prices to approve**, on Needs a yes beside
   the credit holds. They see it as a ladder: cost, the salesperson's price, the
   shop's price, and what this customer usually pays, each with its margin.
   Three actions:
   - **Approve**
   - **Set price**: any figure at or above cost
   - **Back to the shop's price**
4. **Sales** gets "Tell them" on Today when the Manager's price differs from
   what the client was told.
5. **The order leaves Checking** only when every supplier has said yes, every
   price that needed a decision has one, and the credit check is not holding it.
   Whoever clears the last gate moves the order.
6. A decision **goes stale** if the price or quantity changes afterwards.

The same gate covers `nomargin` and `nocost` lines. A `nocost` line waits for
the Buyer's cost first.

**The shop's markup prices a `nocost` line by itself when its cost comes in**
(Kevin, 28 Dec 2026; 0198). The shop's price never needed a yes, so the line
waits for nobody and Sales gets "Tell them". It waits for the Manager only when
the shop's price cannot be known: no markup, or a wholesale markup in shillings
(a carton's) with no carton size. The line keeps `shopPriced: { price, cost, at }`;
`priceReview` stays the Manager's own word.

**Data.** The decision is kept on the order line, in `saved_quotes.payload.items[]`:

```
priceReview: { state: 'approved' | 'changed', price, was, qty, by, byName, at }   // qty: the decision goes stale when the qty changes
```

**Enforced in the database.** A guard on `saved_quotes` has two rules:

- only `has_task('price.approve')` may write or clear `priceReview` (0175); a new cost past the price decided clears it by itself;
- an order cannot leave `draft` while a price waits, or while `creditCheck`
  holds it.

The same rule is enforced in every app that can move an order out of Checking.

### Orders that need nothing from a supplier

An order filled entirely from our own shelf **skips Checking** and goes straight
to Packing. It stops in Checking only when the Manager has a price or credit
decision to make on it.

A **counter sale** at or above the shop's price is sold, paid and invoiced in
one slide, and in **one database write** (`counter_sale`, 0136): the money, the
order and the invoice land together or not at all, so a phone that loses
signal half-way leaves no ghost order and no unmatched cash. A counter sale
below the shop's price needs the Manager's yes first, by push to the Manager's
phone; the same function places it and waits.

### Goods from a trip onto the shelf

The Store's yard count (`yardQty`) is what puts the goods on the shelf, and it
moves the orders on from Buying to Packing. If the yard's count differs from
the Buyer's, the shelf takes the yard's count. The Manager sees the
difference and accepts it (`trip.difference`). The Buyer's prices paid update
the supplier price list automatically.

### Sourcing and prices

- **Sales** forwards an item we don't sell while taking the order: what the
  customer asked for, how many, and who asked.
- It lands in the **Sourcing** app as a request. Sourcing takes it through
  asked, looking, found, priced and listed.
- Listing it creates the product. The Manager sets its markup.
- Everyone who asked is told.
- **A line dropped at Checking** because nobody has it becomes a Sourcing
  request by itself, with the customer who asked.
- **A line the client waits for** (the Buyer's "client waits", also how the
  Buyer asks Sourcing to find a supplier for a line nobody sells) becomes a
  Sourcing request the same way (0139). When Sourcing finds a supplier, the
  Buyer who sent it gets a push (0144).
- Agents' stock requests (`agent_requests`, kind `stock`) land there too.
- Each day, **Sourcing confirms its set number of supplier prices**
  (`presets.priceReview`, set in the Sourcing app since 0145), oldest first:
  still right, or the new figure.
- **The Buyer confirms on a supplier's behalf** by phone when the supplier is
  slow or can't do it themselves. It counts toward the day's share, as does a
  price paid on a trip (`price_source` 'confirmed' and 'purchase', 0136).
- **Later, suppliers confirm their own prices and items** in a supplier app.
  Like agents, suppliers are outside the shop and not a shop role. Their
  confirmations go through server functions, the way agent orders do. Until
  that app exists, Sourcing and the Buyer cover it.

### What is on the shelf to sell

Stock leaves the books when the order is invoiced (`ow_invoice_core`), which
can be a day after delivery, or later while a price or a short pick waits.
Until then the goods are gone from the shelf but still counted on it. So every
app shows what is **available**: the shelf less what the invoices of live
orders will take (each line from the shelf, or bought in and received, on an
order past Checking that is not invoiced, voided or cancelled), never below
zero (`shelfAvailable`, `heldForOrders` in Sales, Store and Buyer). Nothing
moves at delivery; the invoice still takes the stock, once.

When an item runs low or out, **the Store asks for more** ("We need more",
with how soon and a rough count) and **the Buyer** decides what to buy and
adds it to a round (`buy.restock`). The ask pushes the Buyer. The Manager's
hold on a restock line still applies (`restock.hold`). The owner chose the
Buyer for this on 22 Oct 2026. The Store app's ask is built (0157,
`store_asks` kind `restock`, pushed `store.restock` to `buy.restock`); the
Buyer answers it with `answer_store_ask`, and the asker is told
(`store.ask.decided`). The Buyer's screen for these asks is built (1 Jan 2027,
LINEUP F1-1): a row on Today, one sheet (Buy · next trip, or Not now); the buy
rides on the next trip as the shelf's own line (`restock_buys` planned, then
`on_trip`; the trip line's `orderId` is `restock`, which `receive_trip` puts
on the shelf). No migration.

### Cash for a buying trip

The Buyer plans a trip with the cash for it (`trip.plan`). When the trip is
handed in, **Accounts** counts the cash that came back against the cash given
and what was paid at each stop (`trip.cash`). Any difference is booked the way a
close difference is, and the Manager is told.

The count is one write (`trip_cash_count`, 0138): what was paid at each stop
becomes a Stock Purchase line in the cash book, the orders' supplier bills are
marked paid by the trip (a bill the invoice raises later is born paid, and
names the trip), the difference is the short or over line, and the owner's
log gets the line. The cash given and brought back are not lines of their
own: the book moves by what stayed at the suppliers.

When the Buyer pays a round from their own pocket, the round's stops say so
(`collection_trips.pay`, the Buyer's 0151) and are never in a count. The
hand-in passes Accounts an `own_money` hand-off, and **Accounts** pays the
Buyer back (`trip.cash`) in one write (`buyer_payback`, 0154): a Stock
Purchase line per stop from the account picked, the orders' bills marked paid
by the trip, the hand-off closed and the owner's log line. Cash handed over
that no round used (a `trip_cash` hand-off with `v` 2 and no `round`) is
counted back the same way as a trip's (`buyer_cash_back`, 0154). A stop with
no receipt has no paper bill to record; its amount stands.

### Push notifications are part of the system

Every handoff in this file that waits for someone **sends that person a push**.
That covers:

- a price to approve, a credit hold, a short pick, a trip difference, a
  write-off report, an agent's request, and the counter-sale yes, all to the
  Manager;
- a trip back, to the Store and to Accounts for the trip's cash;
- a price changed, to Sales ("tell them");
- a request listed, to the salesperson who asked;
- the owner's log, as a daily digest, not a ping per decision, at the hour
  the owner picks in the Owner app (`presets.digestHour`, 19:00 when unset;
  0127 runs `ow_owner_digest` every hour and sends each shop at its own).

0131 adds the handoffs the notifications canvas found telling nobody: an
invoice to void or credit (Manager), credit released and a void ask decided
(the salesperson), an order to buy and cash ready for a trip (Buyer), a
report decided (Store), a trip that needs cash and a bill due tomorrow
(Accounts), and a new request, a line dropped at Checking and the day's
prices to confirm (Sourcing).

0136 adds a line dropped at Checking, to the salesperson who took the order
(`line.dropped`), and the Manager's hold and release of a restock line, to
the Buyer (`restock.held`, `restock.released`, on `restock_buys`).

0138 adds the invoice itself (`order.invoiced`): to Accounts to send it
(`invoice.send`) and to the salesperson who took the order, with what is due
or that it is paid. A price change (`price.changed`) now goes to the
salesperson only when the price their line carries has moved.

0134 adds the other four things the Buyer passes on (`buyer_handoffs`): a
paper bill to record (Accounts, `bill.record`), a supplier's details to fix
(Sourcing, `price.list`), an item switched (the salesperson on the order, else
Sales by `quote.make`) and why the trip's count differs (the Manager,
`trip.difference`).

0157 adds what the yard asks of others (`store_asks`): more for the shelf to
the Buyer (`store.restock`, `buy.restock`), goods on the truck that were not
on the list to the Manager (`store.extra`, `trip.difference`), the yard handed
to a colleague mid-shift to that colleague (`store.handover`; they tap "I've
got it"), and the yard closed for the day to the Manager as a log line
(`store.closed`, nothing to answer). Each answer goes back to the one who
asked (`store.ask.decided`).

0181 adds Sales' ask for a cancel (`cancel_asks`): to the Manager
(`order.cancel.ask`, `order.cancel`), and a no, a void by another way or an
invoice that came first back to the salesperson who asked
(`order.cancel.ask.decided`). A yes is told by 0177's `order.cancelled`.

0197 adds Accounts' own: a payment taken (`payment.taken`, quiet: to Accounts
when Sales or mobile money took it, to the salesperson when Accounts did), a
refund to give and given (`refund.due` to Accounts; `refund.given` to the
salesperson and the Manager), a bill sent (`bill.sent`, quiet), the Buyer's
cash ask taken back (`trip.cash.withdrawn`, quiet) and their cash counted
(`trip.cash.counted`: the Buyer always, the Manager when it differs), a bill
recorded (`bill.recorded`, quiet, the Buyer), an agent's bonus asked for, cash
on its way and money settled (`agent.bonus.asked`, `agent.cash.coming`,
`agent.paid`), what is due today at 07:00 (`pay.due`, one push in place of
0131's `bill.due` per bill) and a day nobody closed at 08:00 (`day.open`). A
paid counter sale tells nobody.

0205 adds two handoffs the whole-project review found telling nobody: a new order in
Checking with a line to ask a supplier for, to the Buyer (`order.to_ask`,
`supplier.confirm`, once an order), and the Manager's "Approve" of a price as asked, to the
salesperson (`price.decided`; at the counter the words end "Sell it.").

A tap on a push opens the screen it is about: each app's `pushOpen` reads the
push's kind and the ids it carries (push-send copies the ref into the data).

Built in 0120: the database writes each of these to `push_outbox` in the
same transaction as the handoff, addressed by task (so it follows this file),
and `push-send` delivers it. A new handoff adds its trigger there, never a
send from an app.

Every phone app ships with push, the Owner app (`com.omniware.owner`) included. A nudge is a push,
no longer only a WhatsApp link.

### Settings stored as one block

`app_settings` presets such as `defaultMarkup`, `creditHold`, stage limits
and `priceReview` are written through narrow functions that check `has_task`.
Never open the whole settings row to a role. The same goes for product markups:
a guard on `products` lets `markup.set` change only the markup columns, and
lets `product.edit` change only everything else.

The owner's own keys go the same way, through `owner_set_preset` (0127):
`priceReview.perDay`, `digestHour`, the receipt details and the word lists, one
key at a time. The console still saves the whole row from its own copy, so
0127's `app_settings_keep_role_keys` keeps `digestHour`, `creditHold` and
`priceReview.perDay` when a console save leaves them out.

---

## 4. What the owner keeps: governance, never operations

- Hiring: staff records, pay rates, roles, and switching on each role's tasks
- The policy numbers: the shop's own goal (how many prices Sourcing confirms
  per day moved to Sourcing, 0145; the owner can still change it)
- One-time shop set-up: receipt details, MoMo merchant set-up, connecting the
  shop's WhatsApp number (Kevin, 2 Jan 2027), the words and categories
- Restoring a backup, clearing data, and every permanent delete (0058).
  Day-to-day corrections are voids, reversals and credit notes, which the
  roles above make.

Where it lives: the **Owner phone app** holds these and the log of every
decision made on the owner's behalf. The **desktop console** is the
intelligence centre for analytics and reports (section 1).

Built in 0127 and `owner.html`:

- **Switching a role's tasks.** `role_tasks` stays the list of what each role
  *can* be given. The owner switches a task off for their shop
  (`shop_task_off`, through `owner_set_task`), and `has_task()` honours it, so
  every guard and function refuses a switched-off task, and a push addressed by
  that task no longer reaches the role. Switching it back on deletes the row.
- **Stepping in.** `owner_step_in` puts a logged decision back, or sets another
  value, through the role's own function (the Manager's, from 0122), so the
  role's guards and log apply, and the new log line carries `steps_in`, the
  line it answers. 0203 adds more kinds (docs/spec/04-screens-owner-data.md
  §2 lists them), and whoever decided it is told once (`owner.changed`). Other kinds of decision are
  refused by name, and the app offers a call to the person instead.
- **Hiring, pay and the shop's goal.** These are written by the app, logged as
  the owner's (`staff.hire`, `staff.edit`, `goal.shop`). The goal is a
  `manager_notes` target with no `who`, the row the Manager's app and the
  console already read.
- **Backups.** A copy of every shop table goes to the phone. Restoring and
  clearing all data stay on the desk console, where the whole of the books is
  loaded and checked first, and the Owner app says so.
- **Deleting for good.** One customer, supplier or item, on the phone
  (`delete_check`, `delete_for_good`, 0203), by the owner alone and not an
  admin: refused while money is owed either way, an order is open, or goods are
  on the shelf or on their way. Past orders keep the name.

---

## 5. Build order

0. **The shared foundation, built once, before any app builds on it** (built:
   0119 and 0120):
   - the Checking gate (prices and credit) as a database guard
     (`saved_quotes_ow_checking_gate`). A move it refuses is kept back on the
     order (`gateHeldMove`) and made by the write that clears the last
     decision. Only `price.approve` writes a line's `priceReview`.
   - the one invoicing function, `invoice_order`, used by the Manager's
     button, the counter sale and the 24-hour run
   - the server job for the 24-hour automatic invoice (every hour, on pg_cron)
   - adding the `'sourcing'` role (done ahead of the rest, in 0128)
   - push for every app: `push_outbox`, filled by the database at each
     handoff, delivered by the `push-send` Edge Function. Each phone app
     registers its FCM token in `push_subscriptions` under its own login.
   - the console asks the same gate (`orderCheckingGate`) before a move,
     invoices through `invoice_order`, and keeps the keys the apps and the
     server write

   No app session builds its own copy of any of these.

1. **Nothing waits for the owner on an order**
   - shelf-only orders skip Checking
   - the Store's count puts goods on the shelf
   - the Manager invoices, and the 24-hour automatic invoice
   - the Manager settles short picks
   - the counter sale
2. **Price approval**, and making the credit hold real (recorded today,
   enforced nowhere).
3. **Accounts as treasurer**
   - expenses, income, transfers
   - payroll and rent, loans and assets
   - supplier bills on paper, consignment, agent payments
   - payment corrections, openings
   - the finance reports
4. **The Manager's remaining decisions**
   - markups and margins
   - credit limits and terms
   - editing a customer (granted already, no screen yet)
   - goals and stage limits
   - agent change requests
   - write-offs, with the Store's report
   - returns, voids, credit notes, and cancelling an order (`order.cancel`)
5. **Sourcing** (the role itself was added ahead of step 0, in 0128)
   - the staff form and the invite link for the role
   - the Sales "we don't sell it" button
   - requests, products, suppliers, the price list, the daily confirmations
6. **Restock buying** in the Buyer app.

### Migration numbers, reserved

Several sessions build at once, so each one has its number. Use yours; never
"the next free number".

| Number | For |
|---|---|
| 0119 | The shared foundation: gate, invoicing function, 24-hour job (the `'sourcing'` role went ahead in 0128) |
| 0120 | Push for every app |
| 0121 | Sales |
| 0122 | Manager |
| 0123 | Accounts |
| 0124 | Store |
| 0125 | Buyer |
| 0126 | Sourcing |
| 0127 | Owner app |
| 0128 | The `'sourcing'` role, ahead of the rest of the shared foundation (0119) |
| 0129 | Push for 0122's tables: the write-off report and the held restock line (after 0120 and 0122) |
| 0130 | Sales, second: the counter sale's quiet push, and asking Accounts to correct a payment (`payment_asks`) |
| 0131 | Pushes for every handoff: the eleven the notifications canvas added (invoice asks, credit released, an order to buy, trip cash, a report decided, Sourcing's requests, bills due, prices to confirm) |
| 0132 | The supplier app: supplier accounts, sessions, answers and price proposals (was 0109 on its branch, which main had already used) |
| 0133 | A supplier's answer from the supplier app pushes the Buyer (`supplier.confirm`) |
| 0134 | Pushes for the Buyer's other four hand-offs (paper bill, details to fix, item switched, yard note) |
| 0135 | A new customer's id past C999: invoicing (0119) and `next_entity_id` (0032) no longer cut C1000 to C100 |
| 0136 | The audit of 19 Oct 2026, part one: the counter sale as one write (`counter_sale`), restock goods reaching the shelf (`receive_trip`), "cash first" holding until paid, phone and trip prices counting in the share, the restock hold on `restock_buys` (`hold_restock_buy`; `restock_lines` retired), a dropped line pushed to the salesperson (`line.dropped`), the invoice label past 9999 |
| 0137 | The audit, part two: the indexes the apps' date windows, the live refresh and the hourly invoice run were missing |
| 0138 | The audit, part three (one order driven through all five apps): row ids as one sequence per table (`ow_reserve_row_ids`, every table's identity sequence kept ahead), a trip's or a phone's price on the side it was bought on (`ow_price_side`), `price.changed` only when the line's price moved, a cash trip's money reaching the books (`trip_cash_count`, bills born paid by the trip), the invoice push (`order.invoiced`), and Accounts' payment guard (0123's bare array literal) |
| 0139 | The end-to-end test of 19 Oct 2026, fix 2: invoicing refuses a line still to price (`OWTPC`), never makes a debtor of a generic name like "Walk-in" (`OWWLK`), keeps a supplier bill already on the order instead of refusing it (fix 4, no more `OWBIL`), dates its bills by the supplier's terms (fix 10), and the hourly run pushes the Manager each order it skips (`invoice.held`) |
| 0140 | A customer's payment as one write (`receive_payment`, 0140): the receipts, the invoices' payments and share of the debt, the debt and its log, the rest on account, or one receipt on an order before its invoice; Sales, Manager and Accounts call it |
| 0141 | The treasurer's cash-first actions as one write each: wages and rent (`pay_dues`), a loan repaid or received (`repay_loan`, `receive_loan`), an asset bought, sold or gone (`buy_asset`, `dispose_asset`), an agent settled (`settle_agent`); each writes the cash line, the row and the owner's log line together |
| 0142 | A stock count counts delivered goods once: accepting it adds back what orders packed, out or delivered but not yet invoiced took off the shelf (`ow_held_gone`), so their invoices take it off the books once |
| 0143 | A stock count is accepted once, from 'sent' (on 0142's), and a surplus lot is valued at the last cost known (`ow_last_known_cost`); an Accounts login cannot book a cash line on a closed day (the 0123 guard on INSERT too) |
| 0144 | Buyer, second: Sourcing finding a supplier for a line the client waits for pushes the Buyer who sent it (`sourcing.found`), and a trip handed in short pushes each short order's salesperson (`trip.short`) |
| 0145 | Sourcing v2: two supplier records that are one supplier merged in one write (`merge_suppliers`, supplier.edit), and prices a day set by Sourcing (`set_prices_per_day`, price.confirm) |
| 0146 | Sourcing v2, round 5: every search that finds nothing logged by itself (`search_misses`; `log_search_miss` for Sales, the console and agents, `ow_record_search_miss` for the website), read by Sourcing (sourcing.lead), who sets words aside (`search_mutes`) or teaches a name to an item (`item_names`, product.edit); an agent's "ask the shop to stock it" pushes Sourcing (`sourcing.request`) |
| 0147 | Buyer, third: a round is handed in once, at the yard, so the Store and Accounts are told once per round (`ow_trip_round`), not once per stop |
| 0148 | A fresh start: a new shop copied from the old one's reference data, never its balances (`ow_fresh_start`), and switch day moving the team, agent logins, catalogues and WhatsApp numbers (`ow_fresh_start_move`), both the operator's in the SQL editor (docs/fresh-start.md); then the Manager confirms each customer's old balance and enters it (`set_opening_balance`, debt.open) |
| 0149 | A fresh start, choosing what stays behind: `ow_fresh_start` takes a list of groups to leave in the old shop (price list, team, settings, property); customers and suppliers always come across. The operator's, in the SQL editor |
| 0150 | Buyer, fourth: a trip's runner is told — sent or given a trip (`trip.sent`, once per round), the trip given on to someone else (`trip.taken`), or the trip cancelled by the Buyer's chase (`trip.cancelled`) |
| 0151 | Buyer, fifth: a round's own money and receipts kept on the trip (`collection_trips.pay`), the Buyer's pay-back passed to Accounts (`own_money` hand-off, pushed `trip.own_money`), Accounts' cash tied to the round it started (`payload.round`), and a carton far bigger than the sale asked of the Manager (`restock_buys.for_line`, held, pushed `carton.ask`) |
| 0152 | Sourcing v2, round 7: one item, one name — Sourcing's verdict on two items that look like one (`item_twins`, product.edit): the same item (one name kept, the other taught as a name of it, `item_names`) or different; read by every member so the Buyer sees the shelf twin before buying. Both rows stay on the books; stock is never Sourcing's. (0151 is the Buyer's.) |
| 0153 | Sales, third: a supplier's price up that puts a line under its sale pushes the Manager (`price.waits`, price.approve), and the Manager's new price on it pushes the salesperson to tell the customer (`price.decided`) |
| 0154 | Accounts and the Buyer's money (the cross-app test of 21 Oct 2026; Buyer's side is 0151): pay the Buyer back for a round on their own money (`buyer_payback`: a Stock Purchase per stop, the orders' bills paid by the trip, the hand-off closed), take back cash handed over that no round used (`buyer_cash_back`, `buyer_handoffs.cash_back`), and a bill raised after the payback born paid |
| 0155 | Sales, fourth: a mobile money or bank payment carries its transaction ID — `counter_sale` and `receive_payment` take an optional `p_ref`, written on the cash line's description and the order's `payments[].ref` (the QA retest of 21 Oct 2026, SAL-19) |
| 0156 | Store, second (the cross-app test of 21 Oct 2026): nothing leaves the gate unpaid for a cash customer (no credit limit, or no customer record) until it is paid or the Manager lets it go on credit — `ow_money_hold`, `store_money_holds` for the Store's Load and hand-over, a Store login stopped by `saved_quotes_ow_money_gate`, the Store's ask (`loadAsk`) pushed to the Manager (`credit.ask`, credit.release) and the answer back to the asker (`credit.ask.decided`) |
| 0157 | Store, third (the store app built to its canvas): what the yard asks of others — `store_asks` (restock to the Buyer, `store.restock`; an extra on the truck to the Manager, `store.extra`; the yard handed to a colleague, `store.handover`; the yard closed, `store.closed`), answered with `answer_store_ask` by the one whose decision it is and pushed back to the asker (`store.ask.decided`); and `receive_trip` v2 — a trip line with no order goes on the shelf instead of reading "missing", and the yard's reason for a count unlike the Buyer's rides on the line (`yardWhy`) |
| 0158 | Manager, the asks answered (manager.html): no to a carton's shelf part (`refuse_restock_buy`, restock.hold: cancelled, logged, the Buyer pushed `carton.refused`), a delivery given to a driver pushed to that driver (`job.given`; a packer is already told by notify-worker, a trip's runner by 0150), and the salesperson told what the Manager changed on their customer (`tell_customer_change`, customer.edit or credit.set, pushed `customer.changed`) |
| 0159 | Store, fourth (the browser test of 23 Oct 2026): no money reaches a Store phone — a Store login reads no shop table but the yard's own ("the yard reads no books", deny by default; `ow_yard_only`), the app's day comes from `store_snapshot` with every money key stripped (`ow_strip_money`), its writes go through `store_patch_order` (its own fields only), `store_patch_trip` and `store_return_ask` (priced in the database); `stock_counts.missing` for a partial count; a new item checked in pushes Sourcing (`store.new_item`, product.edit) |
| 0160 | Store, fifth (the browser test of 23 Oct 2026, round 4): the yard's data by what it reads — an order reaches a Store phone only through an allow-list of the keys store.html uses (`ow_store_payload`: each line its line keys, a credit note which lines and how many, a short pick what was picked), more money names out of trips, products and settings (`ow_strip_money`: amt, rate, charges, receipts, sum, value, due, refunds, credit), the Store says why a delivery has no photo (`store_patch_order` takes `deliveredNote`), and a return is never bigger than its line has left (`store_return_ask`) |
| 0161 | Store, sixth (audit round 1, data integrity, 23 Oct 2026; docs/audit/store/ROUND-1.md): one waiting count per place (`stock_counts.place`, `stock_counts_one_open`), a count done again replaces the waiting one when sent (`store_count_replace`, the old one `superseded`; anyone who counts may replace), a return's unit is its order line's (`store_return_ask`), a write-off never past the shelf and logged per report (`write_off_stock`), and the products moved out of the Furniture catch-all and renamed to one dash (data) |
| 0162 | Store, seventh (audit round 3, reliability, 23 Oct 2026; docs/audit/store/ROUND-3.md): two phones on one order never both win — `store_patch_order` takes `p_expect` (the order as the phone showed it: status, pickingStatus, pickingDoneAt, carrier.at) and refuses a write when it has moved since (40001, OWSTALE) |
| 0163 | Store, eighth (audit round 4, search and navigation, 23 Oct 2026; docs/audit/store/ROUND-4.md): data only — P550 "Silcone Clear" is renamed "Silicone Clear" (matched by id and the old name), so Find finds it. No role, task or push changes |
| 0164 | Store, ninth (audit round 5, roles and privacy, 23 Oct 2026; docs/audit/store/ROUND-5.md): the Store app reads only `store_snapshot`, which works again (0156's `ow_money_hold`, `store_money_holds` and the money gate brought back) and gives no money to any login (notes stripped by `ow_strip_note`, the money hold's names renamed for the phone, settings an allow-list); a Store login writes only through its functions ("the yard writes through its functions") and reads only its own `shop_members` row; every member has a name (`shop_members.display_name`, `ow_member_name`), and each person changes only their own (`set_my_name`). No role, task or push changes |
| 0165 | Sales, fifth (audit round 1, data integrity, 23 Oct 2026; docs/audit/sales/ROUND-1.md): an order's money holds together on the server, whoever writes — a line nobody priced is never in a total (never at cost), each line whole UGX, a total never below 0; `saved_quotes_zz_money_check` refuses a count or price below 0, a payment whose receipt has another amount or order, a payment with no receipt, a payment dropped while its receipt stands, amount paid that is not the sum of the payments, and credit notes above the bill; `saved_quotes_zz_sync_debt` keeps an invoice's share of the balance equal to what is due on it; a receipt a payment points to moves only with it; `receive_payment` asks what is paid over (`p_over`: change, or a deposit the customer confirms — Kevin, 23 Oct) and a balance below 0 is the customer's deposit, used first by the next invoice (`ow_invoice_core`); `ow_patch_order` (no stale payload over a payment); `ow_correct_payment` (Accounts' payment correction, `payment.edit`, in one transaction); `payment_asks` 'over' and 'balance'; the `ow_balance_check` view; an agent's mobile money receipt names its order. No new task. |
| 0166 | Store, tenth (audit round 9, speed, 23 Oct 2026; docs/audit/store/ROUND-9.md): the yard's 45-second refresh reads only what changes all day (`store_live`: orders, trips, money holds, asks, counts, reports, returns, members, "me", and the stock folded in as quantities), and `store_snapshot` is `store_live` plus what rarely changes, so the two never disagree; stock history 28 days (the item page's four weeks), delivered orders 30 days (the Returns window), a voided trip gone after 14 days, a unit row without its id or empty fields. No money, and no role, task or push changes |
| 0167 | Sales, sixth (audit round 2, core workflows, 24 Oct 2026; docs/audit/sales/ROUND-2.md): credit for a customer with no credit limit set is the Manager's yes — `ow_gate_reason` holds an order on credit for such a customer in Checking until the Manager releases it (credit.release; "cash first" holds it until paid), the `credit.hold` push says "no limit set"; credit within a set limit is unchanged. Test records (`customers.qa`, `saved_quotes.qa`, `cash_txns.qa`, marked by trigger from a "TEST …" name or a TESTQA ref) stay in the books and out of every figure (Kevin, 24 Oct). No new task. |
| 0168 | Store, eleventh (audit round 10, final polish, 24 Oct 2026; docs/audit/store/ROUND-10.md): a person with no name the apps can show is named by their role ("The owner", "The manager"), never "Someone": the snapshot's members carry their role, and no name when they have none (`store_live`). No role, task or push changes |
| 0169 | Manager, first (audit round 1, data and money integrity, 25 Oct 2026; docs/audit/manager/ROUND-1.md): a payment's receipt is in the account it says and names one payment only, an invoiced line at 0 is given away with a reason (`items[].givenAway`), a void with money settles it in the same write (`void_with_money`: refund or deposit, invoice.void; a plain void or `void_sale_bills` with money refused, OWVMN), `receive_payment` takes the day paid and a Deposit label, `ow_customer_balance` (opening + open bills), `merge_customers` (new task `customer.merge`, the Manager's — Kevin, 25 Oct), `ow_end_targets` (ended with their result, called by the hourly run), the hourly run leaves a bill under 1,000 to the Manager (OWSML), cash lines whole shillings, and stock and its lots strict at commit (OWLOT) with the console saving both through `replace_stock_and_lots` |
| 0170 | Sales, seventh (the app built to its approved canvas, 28 Oct 2026; docs/audit/sales/BUILD-2026-10-28.md): the team chat — a chat's salesperson (`wa_conversations.owner_user_id`, changed only by the three functions), taken first-come (`take_conversation`, chat.take), handed with a note (`hand_conversation`, chat.take, your own customer) or moved by the Manager (`move_conversation`, chat.move), each logged in `wa_conv_events` and decision_log and pushed (`chat.handed`); team notes never sent to the customer (`wa_notes`, a name in one pushed `chat.note`); a reply by someone other than the chat's salesperson pushes them (`chat.reply_by_other`); a customer's kind (`customers.kind`: contractor, reseller, retail; once set, the Manager's to change); who is on now (`member_presence`, `touch_presence`); who served a customer this year (`chat_served`) |
| 0171 | The rebuild, first backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/02-money.md §8 Q16, 28 Oct 2026): no sale below cost — a price a person types under the line's cost is refused (OWCST; a cost that rises under a set price is not, that line waits for the Manager), and an order is never invoiced while a line sells under its cost (OWPRC, sent to `price.approve` by the hourly run); a line given away or at 0 is 0169's. No role, task or push changes |
| 0172 | The rebuild, second backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/02-money.md §8 Q14, 28 Oct 2026): an agent order's total is goods + charges — `order_shop_total` (0109) counts the delivery fee as its edge-function twins do, so mobile money (`apply_momo_payment`) no longer marks an order paid with the fee still owed, and the agent's credit (`use_agent_credit`) can pay it. No role, task or push changes |
| 0173 | The rebuild, third backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/01-order-journey.md §5 Q2, 28 Oct 2026): moving an order's stage needs its task, checked on every write by a person (`saved_quotes_ow_a_stage_move`, before the Checking gate) — out of Checking `order.move` or `supplier.confirm`, Buying to Packing `order.move` or `stock.receive`, load `order.move` or `order.load`, deliver `order.move` or `order.deliver`, any stage to Delivered or back `order.move`; anything else, and any move on an invoiced or voided order, refused (OWSTG); a new order placed past Checking is judged as a move out of it (Packing also with `quote.make`). No login and the owner's console are not judged. No role, task or push changes |
| 0174 | The rebuild, fourth backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/01-order-journey.md §5 Q1, docs/spec/02-money.md §8 Q8, 28 Oct 2026): the Checking gate (`ow_gate_reason`) also holds an order while a supplier has not said yes on the lines as they stand ('suppliers'), a line has no supplier and the client is not waiting for it ('unsourced'), an agent who pays first has not paid ('prepay'), and — as a credit hold, the Manager's `credit.release` — while the customer has owed past the hold days (`presets.creditHold.days`, 21) on an order that adds to it (`ow_oldest_debt_days`; the credit.hold push names the age). Price and credit stay first. No role, task or push changes |
| 0175 | The rebuild, fifth backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/01-order-journey.md §5 Q5 and Q12, 28 Oct 2026): the Manager's answers on an order are checked on the writer (`saved_quotes_ow_a_decisions`) — `creditCheck` needs `credit.release`, `pickSettle` and setting `pickShortfallAckAt` need `pick.settle`, `creditNotes` need `credit_note.raise`, and any change to a line's `priceReview`, clearing included, needs `price.approve`; a new cost past the price decided clears that decision by itself, so the line waits for the Manager again. No login is not judged. No role, task or push changes |
| 0176 | The rebuild, sixth backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/01-order-journey.md §5 Q6, 28 Oct 2026): a void and a credit note are each one write — `void_invoice` (invoice.void: the why, the void with its money and supplier bills through `void_with_money`, what the invoice took back on the shelf, the ask answered) and `raise_credit_note` (credit_note.raise: lines priced as sold and never past what is left to credit, numbered from `row:credit_note`, goods back, the ask answered, the owner's log), each all or nothing. The old Manager app keeps its own path. No role, task or push changes |
| 0177 | The rebuild, seventh backend fix (docs/rebuild.md, "Backend fixes decided"; docs/spec/01-order-journey.md §5 Q7 and Q8, 28 Oct 2026): one Cancel — `order.cancel` granted to the Manager; `cancel_order` writes `status = 'cancelled'` and the void in one write with `cancelledAt`, `cancelledByName` and why, settles money paid (refund or deposit, `ow_settle_void_money`), and pushes `order.cancelled` to the yard (`order.pick`) when it was packing or out, and to the salesperson; refused once invoiced or delivered, when bought-in goods came in, or on a live buying trip. 0173's stage rule knows 'cancelled'; 0122's void guard logs it as a cancel. Sales' ask for a cancel is not built |
| 0178 | Urgent, after the rebuild's fixes went live (28 Oct 2026): a yard worker loads and delivers again — 0173's stage rule also lets a `store` or `staff` login make the yard's three moves (Packing to On the road, Packing or On the road to Delivered), as `store_patch_order` (0164) lets them; the rule is written out whole with 0177's Cancel. No role, task or push changes |
| 0179 | Yard workers keep out of the books (docs/spec/05-data.md §8 Q1, Q2, 28 Oct 2026): a `staff` (yard worker) login is refused the 21 money and customer tables the worker app never reads ("not a yard worker", `ow_yard_worker`); `staff` holds the yard's tasks `order.pick`, `order.load`, `order.deliver` |
| 0180 | Sales places an order through a server function (docs/spec/05-data.md §8 Q3, §9 Q6, 29 Oct 2026): `place_order` (quote.make) numbers the order from `row:saved_quote` and inserts it in one write, as sales.html inserts it, so every guard and trigger still judges it as the caller (0119's gate, 0165, 0167, 0171, 0173, 0174, 0175, the pushes); the phone sends only what Sales decides (client, lines, charges, on credit and the days, the customer, deliverTo, waConvId, Checking or Packing), the server writes the rest (number, date, times, takenBy, nothing paid, the shop's Credit charge pct); the draft's key places it once (`payload.placeKey`). The direct insert stays open for the old apps until each retires. No role, task or push changes |
| 0181 | Sales asks the Manager to cancel (docs/spec/01-order-journey.md §5 Q7, docs/spec/05-data.md §9 Q7, 29 Oct 2026; the canvas's OR18, OR19): `cancel_asks`, one open ask per order; `ask_cancel` (new task `cancel.ask`, Sales; your own order, before it is invoiced or delivered), `withdraw_cancel_ask` (the asker), `answer_cancel_ask` (order.cancel: yes through 0177's `cancel_order`, no logged and pushed back); an order called off another way or invoiced first closes its open ask; pushes `order.cancel.ask` (to order.cancel) and `order.cancel.ask.decided` (to the asker) |
| 0182 | Reserved by Sales+Buyer cross-app round 1 (branch claude/gallant-ramanujan-8vlqj2, `0182_buyer_holds_on_a_cancel_ask.sql`; docs/audit/cross-app/ROUND-1.md, BUY-1, 11 Nov 2026): the Buyer holds an order while Sales' ask to cancel it waits — a new trip line for an order with an open `cancel_asks` row is refused (`collection_trips_ow_hold`, OWHLD; lines already on a running trip stay; no login is not judged), and the Buyer (`trip.plan`) is pushed the hold (`order.hold`) and the Manager's no (`order.hold.kept`) while the order is in Checking or Buying. No role or task changes |
| 0183 | Store, twelfth: the new Store app (the approved canvas docs/canvas/store-agent/, IB01Handovers; docs/audit/store/OTHER-APPS.md "The database", 11 Nov 2026): every handover the yard takes part in pushes the person it waits on, in IB01's words — `order.pick` on entering Packing (insert too) to the yard and to the one packer Ruth gives it to, `order.all_in`, `order.packed`, `order.unpaid_at_gate` (+ `credit.ask` to credit.release, never "cash customer"), `order.ready`, `order.out`, `order.delivered` and `pick.short` also to the salesperson, `pick.settled`, `order.cancelled` to whoever holds it (taking 0177's keys), `order.back` (order.assign), `order.moved` (a stage moved outside the yard), `trip.back`/`trip.difference` new words, `trip.checked` (trip.plan), `trip.difference.decided`, `delivery.checked` (supplier.edit, bill.record), `store.*` new words and an extra's answer to the Buyer and Accounts, `stock.count.sent` to stock.correct only (never the owner) and `stock.count.decided`/`stock.recount` back, `return.coming` and the yard's `invoice.ask` words; a packed pickup waits at the gate as Ready to collect (`pending_delivery`, no carrier, `ow_ready_to_collect`) through store_patch_order, the money gate holding it at the hand-over instead of at packing; the yard's allow-list adds deliverTo, deliverWhen, deliverPhone, counter, comingBack, takenBack[].restocked, droppedLines (read only, no price) and putBack; a cancelled or voided order takes one yard write, the put-back (`order.pick`, PK10/OU27: `payload.putBack` {at, by, byName, lines}, stamped once by the server, no stock line since the goods never left the books (0119, 0177), no push since IB01 draws none). No money, stock, role, task or decision right changes |
| 0184 | Manager redesign (docs/audit/manager/GOAL.md, 12 Nov 2026; the canvas "Manager — Agent language", docs/canvas/manager/; `0184_manager_pushes.sql`): the pushes and push words of docs/audit/manager/handover.md §4 — every ask to the Manager with who asks and its evidence, every answer told by the Manager's name to the people it changes (a cancel to the Buyer, `order.cancelled` on trip.plan; `invoice.voided` and `credit_note.raised` to invoice.send and the salesperson; `agent.change.decided` to trip.plan; `trip.difference.decided` also to the trip's runner; `goal.set`; `markup.wanted` to markup.set; `promise.made` to credit.set), a nudge as a push (`nudge_person`, team.nudge, 0116), `invoice.held` worded by its code, `order.delivered` to invoice.make retired; push actions — `push_outbox.actions` (the safe answers only, never a write-off, credit note, void, refund, count taken, cancel, limit or bill), `push_subscriptions.app_build`, `answer_from_push` (the recipient with the task, once per key, refused when stale or not offered, logged via push). P-12, approved by Kevin 24 Dec 2026: a credit limit asked of the Manager — `customer_asks` (one open ask per customer), `ask_credit_limit` (Sales quote.make or Accounts finance.see, the proposers of `credit.set`), `withdraw_customer_ask` (the asker), `answer_credit_limit` (credit.set: yes writes the limit and terms through 0122's guard, no keeps cash; logged), pushed `credit.limit.ask` to credit.set and `credit.limit.ask.decided` to the asker. Keep it (Kevin, 24 Dec 2026): `answer_store_ask` (0157's, every other kind unchanged) puts a kept extra on the shelf in the same write, once, through `ow_stock_move` (a lot at the supplier's cost: the trip's line, else the supplier's price list, else the last known cost). The answer words of handover §3 where they were still old (the real-books test): `credit.decided` "On credit" / "Cash first" (0131's `saved_quotes_ow_push2`), `invoice.ask.decided` "Credit note raised" / "Kept as sold" / "Voided" / "Kept as billed" (0131's `invoice_asks_ow_push2`, 0183's `invoice_asks_ow_a_yard_push`), `stock.count.decided` "Count taken" and `stock.recount` "Count it again" (0183's `stock_counts_ow_push`), `stock.report.decided` "Written off" / "Kept on the shelf" (0131's `stock_reports_ow_push2`), and the ask `invoice.ask` "{asker} · Return asked · #0547" / "Void asked" with its evidence (`ow_invoice_ask_words`, for 0131's and 0183's): words only, same kinds and recipients. A credit note gives back the credit charge (Kevin, 24 Dec 2026): `raise_credit_note` (0176's, credit_note.raise, only its amount changed) takes off the goods back and their share of the bill's credit charge (`ow_credit_charge_share`, round(goods × payload.credit.pct / 100), never past what is left on the bill: 212,500 + 2% → 216,750); the stock, debt, refund, ask and log as 0176. No role, task or decision right changes |
| 0194 | Sourcing redesign (docs/audit/sourcing/GOAL.md; Kevin approved the canvas 28 Dec 2026, docs/canvas/sourcing-agent/; `0194_sourcing_pushes.sql`): the pushes of docs/audit/sourcing/handover.md "0194 · the final list" — to each asker (by, the order's takenBy, the chat's salesperson, the agent) `request.found` (quiet), `request.dropped` (never for a merge), `request.listed` (now agents too, "Listed"); `markup.new` to markup.set at a new item's listing with its cost and a rival's price (replaces 0184's `markup.wanted`); `cost.up` (quiet) to markup.set; `supplier.proposal` to price.list, which may now answer supplier proposals (never the owner's queue); `name.ask` to product.edit, which may now read and close an agent's word; `sourcing.request` from a console chat, quote or the assistant; `send_to_sales` (sourcing.lead) pushes `client.wants` to the client's own salesperson, else quote.make; new words for `sourcing.waits` (client waits, also to the order's salesperson), `sourcing.dropped` ("Removed at Checking"), `prices.confirm` ("Confirm today’s prices"); `sourcing.found` moved to the first saved price of a client-waits ask. No role or task changes. (0184 and 0193 are taken by the Buyer/Manager and the Manager's round 1.) |
| 0195 | Money, 28 Dec 2026 (Kevin: "now fix them all", from the live test of the new Manager app; `0195_old_debt_lines_name_their_bill.sql`): old debt-log lines that name their bill only in the note get its `quote_id`, so `ow_customer_balance` and the Sales app stop counting those bills twice. Data only: no function, no rights, no `role_tasks`. |
| 0196 | A pickup says so (the live order test of 28 Dec 2026; `0196_a_pickup_says_so.sql`): `place_order` (0180) keeps an empty `deliverTo`, which is what Sales sends for an order the customer collects, so the Store no longer takes it for an old order and sends it to the customer's address. One line of one function; no rights, no `role_tasks`. |
| 0197 | `0197_accounts_money.sql`: the Accounts redesign's money writes and pushes (docs/spec/04-screens-accounts-data.md §1, docs/audit/accounts/handover.md §4). Each write takes a key and books once, all or none, and a closed day refuses it from anyone. A refund waits in `refunds_due` until Accounts gives it (`pay_refund`); `void_invoice`, `cancel_order` and `raise_credit_note` book no money out. A transaction ID books once in an account. New: `keep_payment_ask`, `mark_sent`, `give_trip_cash`, `record_bill`, `pay_bills`, `book_money`, `mark_day_off`, `close_day`, `open_day_again`, `set_opening_money`, `agent_cash_coming`. New pushes: `payment.taken`, `refund.due`, `refund.given`, `bill.sent`, `trip.cash.withdrawn`, `trip.cash.counted`, `bill.recorded`, `agent.bonus.asked`, `agent.cash.coming`, `agent.paid`, `pay.due` (07:00, in place of `bill.due`), `day.open` (08:00). No role or task changes. |
| 0198 | The shop's markup sets the price of a "Price coming" line when its cost comes in (Kevin, 28 Dec 2026; `0198_the_markup_sets_the_price.sql`): a before-update trigger on `saved_quotes` ahead of the Checking gate, for drafts only, and `price.decided` to the salesperson. The Manager still decides a line with no markup, or a wholesale markup in shillings and no carton size. No rights, no `role_tasks`. |
| 0199 | `0199_supplier_app.sql`: the Supplier redesign (Kevin approved the canvas 28 Dec 2026; docs/spec/04-screens-supplier-data.md, docs/audit/supplier/handover.md §4): what the new Supplier app reads and says, pushes that reach a supplier, their questions, Ready on a trip, and inviting a supplier by link (`supplier.edit`). No right changes hands |
| 0200 | The Manager is told a price waits only when there is one to decide (Kevin, 29 Dec 2026; `0200_told_when_there_is_a_price_to_decide.sql`): `price.waits` no longer goes for a "Price coming" line with no cost yet. And no shop's price from a carton's markup in shillings with no carton size, on the server as in the apps. No rights, no `role_tasks`. |
| 0201 | The Buyer hears it when Sales takes an order for an item with no price (Kevin, 29 Dec 2026; `0201_the_buyer_hears_a_price_is_wanted.sql`): `price.find` to `trip.plan`, once an order, and once for a line added later. Finding the cost is the Buyer's job already. No rights, no `role_tasks`. |
| 0202 | "Not right" put right (Kevin, 29 Dec 2026: "Approve the drawings"; `0202_put_right_what_a_supplier_says.sql`): `correct_bill` (`bill.record`, Accounts) changes a recorded bill's counts, prices or due day, and `correct_pickup` (`supplier.confirm`, the Buyer) the count taken at the stall until the Store has checked it in; each answers the supplier's question in the same write. A bill an order raised follows its order and is refused. No new right. |
| 0203 | `0203_owner_app.sql`: the Owner redesign (Kevin approved the canvas 29 Dec 2026; docs/spec/04-screens-owner-data.md §1–§4, docs/audit/owner/handover.md §4). `owner_log_days`: one act is one entry (`decision_log.act_id`), and what stands out. The owner can also put back a limit, an order on credit, a restock, a person's goal and prices a day. One push, `owner.changed`, to whoever made the decision, never to an owner. The log lines nobody wrote, by triggers; the evening summary's words. `owner_set_goal`, `owner_save_person`, `delete_check`, `delete_for_good` (the owner alone). Money functions are not changed. No right changes hands, no `role_tasks` |
| 0204 | The Owner app's round 1 (`0204_owner_round_one.sql`; docs/audit/owner/ROUND-1.md): `owner_save_login` gives a login with no staff record one with the owner's first change to them (`staff.edit`, the owner's already); a login handle is never a name in a push or the log; an older decision is not put back over a newer one, the owner's own included. No right changes hands, no `role_tasks`. |
| 0205 | Nobody waits unseen (the whole-project review, step 4, 29 Dec 2026; `0205_nobody_waits_unseen.sql`): the Buyer (`supplier.confirm`) is told once of a new order in Checking with a line to ask a supplier for (`order.to_ask`), and the Manager's "Approve" of a price as asked tells the salesperson (`price.decided`, at the counter "Sell it."). `saved_quotes_ow_push` written out whole. No rights, no `role_tasks`. |
| 0206 | The old yard hook goes off (the whole-project review, step 1, 29 Dec 2026; `0206_old_yard_hook_off.sql`): the dashboard-made Database Webhook `omni-my-webhook` on `saved_quotes`, which called `notify-worker` for the old Worker app, is switched off (not dropped), as 0183's header asked once the new Store app replaced the old. The Store's own `order.pick` push is the one alert. No right, no `role_tasks`, no row changes. |
| 0207 | A supplier's own price says its size and what it is for (`0207_a_suppliers_price_says_its_size.sql`; Kevin, 30 Dec 2026): `supplier_say` kind `item` takes `unit`, `packUnit`, `packQty`, `forPack` and `sizes[]`, written where Sourcing writes them (`candidates[].variantOverrides`, `packOverrides`, `variant_attrs`); `supplier_day` item asks say their `sizes`; `ow_sup_leads` reads a price kept size by size. No new right, table or task. |
| 0208 | The gate lets the ask through (the line-up, C8-1, 31 Dec 2026; `0208_the_gate_lets_the_ask_through.sql`): `saved_quotes_ow_money_gate` read "no carrier" as unknown, not as "not carried", so every Store write on a ready, unpaid pickup was held, the Store's "Ask the Manager to let it go" among them. `carried` is now false when there is no carrier. What counts as leaving, who may pass and what holds are 0183's, unchanged; a hand-over of an unpaid cash order is still refused. Applied 31 Dec 2026. |
| 0209 | The log counts plainly (the line-up, E-4-5, 1 Jan 2027; `0209_the_log_counts_plainly.sql`): `manager_stock_move` printed the moved quantity as a raw numeric, so the log read "1.000000 × Garden hose". The quantity is now trimmed. No decision right moves; the stock write and its value are unchanged. |
| 0210 | A deposit counts as payment at the gate (the line-up, Kevin 1 Jan 2027: the less bureaucratic way; `0210_a_deposit_counts_at_the_gate.sql`): `ow_money_hold` no longer holds an unpaid cash order when the customer's deposit, less what their other unbilled orders out of the yard still owe, covers it. No decision right moves: the Manager still decides credit for a customer with no deposit; the bill still uses the deposit when it is made. |
| 0211 | The Manager is pushed about credit when the Store asks, not when the order is packed (the line-up, C8-5, 1 Jan 2027; `0211_credit_push_when_the_store_asks.sql`): one statement leaves `saved_quotes_ow_a_yard_push`, the `credit.ask` push at packing, which opened no decision in the Manager's app. The salesperson's "take the money" push stays; the Store's ask still pushes the Manager (`saved_quotes_ow_push_money`). Decision rights unchanged. |
| 0212 | "Take the money" after a short pick is settled (the line-up, E-1-6, 1 Jan 2027; `0212_take_the_money_after_the_short_is_settled.sql`): in `saved_quotes_ow_a_yard_push` the salesperson's `order.unpaid_at_gate` push is held while a short pick waits on the Manager and goes when `pickSettle` is written. Paid orders and orders not short are pushed as before. Decision rights unchanged. |
| 0213 | The shop's markup covers single pieces too (Kevin, 1 Jan 2027; `0213_the_shops_markup_covers_pieces_too.sql`): `set_shop_preset('defaultMarkup')` saves a percent markup sent with no piece (retail) markup for pieces as well, and shops with a carton markup and no piece markup get the same for pieces. No new task; `markup.set` stays the Manager's. |
| 0214 | The agent is told when an order waits on them (the line-up, B1-9, 1 Jan 2027; `0214_the_agent_is_told.sql`): a trigger of its own, `saved_quotes_ow_b_agent_push`, writes `agent.pay` when the shop confirms an unpaid order and `agent.ready` when a paid pickup is at the gate. `push-send` now sends every row whose `ref` names an agent to that agent's phones, which also delivers `agent.paid` (0197) and Sourcing's answers (0194); they reached nobody. No new right, no new task. |
| 0215 | Internal writers are not public (the line-up, 1 Jan 2027; `0215_internal_writers_are_not_public.sql`): `ow_accounts_cash`, `ow_accounts_log`, `ow_reserve_row_ids` and Sourcing's two `sourcing_take_…` functions wrote with the owner's rights, checked no right, and could be called with the site's public key. They are now for the database's own functions only, which check the right first. No right moved. |
| 0216 | Internal readers are not public (the line-up, 1 Jan 2027; `0216_internal_readers_are_not_public.sql`): `ow_cash_rows` (any shop's cash lines), `ow_staff_name_of` (a login's name or email), `ow_staff_user`, `cash_day_is_closed` and `ow_held_gone` are for the database's own functions only. No right moved. A new helper must be revoked from `public`, `anon` **and** `authenticated`: the project grants all new functions to the last two by default. |
| 0217 | The agent's messages name the agent's own client (the line-up, 1 Jan 2027; `0217_the_agents_message_names_the_client.sql`): `saved_quotes_ow_b_agent_push` (0214) read the shop's client, which on an agent's order is the agent. No right moved. |
| 0218 | Sales cancels its own order alone while nothing is paid and nothing is bought (Kevin, 1 Jan 2027; `0218_sales_cancels_alone.sql`): `ask_cancel` cancels at once through `cancel_order` when `ow_cancels_alone` says so (hers; Checking, Buying or Packing; no money; no buying trip, nothing bought in), and asks the Manager otherwise. The yard is told to stop; the decision log has who and why. |
| 0219 | A supplier's plain yes moves the order on by itself (Kevin, 1 Jan 2027; `0219_a_suppliers_yes_moves_the_order.sql`): a trigger on `supplier_answers` writes the yes on the order and takes it out of Checking when `ow_gate_reason` (0174) holds nothing; a price or credit the Manager decides keeps the move waiting (`gateHeldMove`). Short, none and a new price stay the Buyer's. No right moved. |
| 0220 | What a supplier offers carries its photo, its sizes and what each price is for (Kevin, 1 Jan 2027; `0220_an_offer_has_a_photo_and_sizes.sql`): a new helper `ow_sup_offer`, called by `supplier_say`; `supplier_day` shows it back. Nothing is listed by it: Sourcing still lists or says no, and the Manager still prices. No right moved. |
| 0221 | A counter sale is never the yard's (the line-up A5-1, 1 Jan 2027; `0221_a_counter_sale_is_never_packed.sql`): the Manager's yes to a counter price no longer tells the yard "New to pack", nor a cancelled one "put it back". No right moved. |
| 0222 | A trip that spent exactly what it was given closes itself (Kevin, 1 Jan 2027; `0222_a_trip_spent_exactly_closes_itself.sql`): when the whole round is back and paid equals given, `trip_cash_count` runs in nobody's name and Accounts is not asked. Over, under, or on a closed day, Accounts counts as before. |
| 0223 | A supplier's offer can be cheaper for more (Kevin, 1 Jan 2027; `0223_an_offer_is_cheaper_for_more.sql`): a new helper `ow_sup_more`; the quote keeps "from 10, this price" as further tiers, which List puts on the price list. Sourcing still lists or says no, and the Manager still prices. No right moved. |
| 0224 | A supplier can change their offer, or take it back, until Sourcing answers it (Kevin, 1 Jan 2027; `0224_an_offer_can_be_changed.sql`): `supplier_say` kind `offer` takes `ref` and `out`; answered, it says so. Their own words about their own item: no right moved. |
| 0225 | A delivery that could not be made comes home (the line-up E-2, 1 Jan 2027; `0225_a_delivery_comes_home.sql`): after "Can't deliver" the yard says "It's back" and the order is in Packing again, packed as it was, for the next truck. The one step back the Store may take, only on an order it said was coming back; the Manager's undo (`order.move`) is as before. No money and no stock moves. |
| 0226 | Goods that left on credit count toward the limit (Kevin, 1 Jan 2027; `0226_goods_out_count_to_the_limit.sql`): an order waits for the Manager when what they owe, plus the unpaid part of their orders that left the yard and are not billed yet, plus this order, is over their limit. Waiting at the gate is not left; a paid order is not credit. The Manager decides as before. |
| 0227 | One return is one ask (`0227_one_return_one_ask.sql`; LINEUP Ma-20): the yard's check at the gate takes the place of the Sales ask it answers (withdrawn in the same write, named in `invoice_asks.replaces`), so the Manager decides one return once, on what was counted. Taken back, the Sales ask is open again. No rights moved |
| 0228 | An ask that brings new items is a new order, not "asked again" (Kevin, 1 Jan 2027; `0228_new_items_are_a_new_order.sql`): a new helper `ow_sup_grew`, read by `saved_quotes_ow_supplier`; again now means the same goods, or fewer. Words only: no right moved. |
| 0229 | A bill taken off is not money paid, and one thing is told once (`0229_a_void_is_not_a_payment.sql`; LINEUP Ac-18, X-9): a debt line written by a void or a credit note says so (`customer_debt_log.off`), so it is never "Last paid" and keeps no promise; a return accepted tells Sales once (`credit_note.raised`), and a void or credit Accounts asked for tells Accounts once (`invoice.voided`, `credit_note.raised`). No rights moved |
| 0230 | The same return sent twice is one return (`0230_the_same_return_once.sql`; LINEUP E-3): at the door the driver says what stays on the truck, the phone sends it as a return, and a second send after a lost answer gives back the ask that waits. No rights moved |
| 0231 | A bill already paid in full tells nobody (`0231_a_paid_bill_tells_nobody.sql`; LINEUP X-11): Accounts has nothing to send and Sales nothing to collect, so neither is pushed when the hourly run or a person bills it. A bill that still owes is told as before. No rights moved |
| 0232 | A merge keeps both phones (`0232_a_merge_keeps_both_phones.sql`; LINEUP Cu-1): the other record's number goes in `phone2` when it is another number and that is free, and its place when the one kept has none; Sales finds a customer by either number. No rights moved |
| 0233 | A return's push says what it is (`0233_a_return_says_what_it_is.sql`; LINEUP X-12): "Return taken · Kato · #0540", not "Kato"; counts read "5 bags"; and where a refund is due Accounts gets one push (the refund), not two. No rights moved |
| 0234 | An agent's order the shelf covers is confirmed the moment it is sent (`0234_a_shelf_order_is_confirmed.sql`; LINEUP G7): Accounts sees the cash coming and can take it at the counter; before, only a supplier's yes or the Buyer's sign-off made it payable there. `ow_agent_terms` is the one signature of an agent's lines. No rights moved |
| 0235 | An agent's order leaves Checking by itself when nothing holds it (`0235_a_paid_agent_order_moves.sql`; LINEUP G7): paid at the counter, it goes to Packing (or Buying) at once and the yard is told. The same gate as ever (`ow_gate_reason`); `ow_leave_checking` is the one place the move is decided, for this and a supplier's yes (0219). No rights moved |
| 0236 | An agent's cancel closes the order (`0236_an_agents_cancel_closes_the_order.sql`; LINEUP B2): unpaid, it is the agent's own and closes at once; paid, the Manager's yes (`agent.change`) closes it and what was paid is the agent's credit. Goods that came in, or a buying trip carrying it, leave it to the Manager. The yard is told to stop and the agent hears every answer. No rights moved |
| 0237 | Three pushes say it plainly (`0237_the_gate_has_no_code.sql`; LINEUP St-39, St-43): no "code" for a collection, and "The yard is closed" counts what stays packed instead of printing a list. Words only. No rights moved. Live 2 Jan 2027 |
| 0238 | A loss reads plainly (`0238_a_loss_reads_plainly.sql`; LINEUP E-7): the log says "Wrote off 1 × …", not "1.000000", and the Manager's push gives the shelf as the Store sees it (the books less what is packed, `ow_held_gone`). Words only. No rights moved. Live 2 Jan 2027 |
| 0239 | A new item the shop's markup already prices asks nobody (`0239_a_priced_item_asks_nobody.sql`; LINEUP A3-4): the Manager is pushed "New item to price" only when no markup covers it, or Sourcing sends an idea. Less is pushed, nothing else. No rights moved. Live 2 Jan 2027 |
| 0240 | Passing the yard has no second tap (`0240_the_yard_is_theirs_from_the_slide.sql`; LINEUP St-44): the colleague's push stops asking for "I've got it", which changed nothing. Words only; no rights moved. Live 2 Jan 2027 |
| 0241 | The push "packed · take the money" says how much is left (`0241_the_gate_push_says_how_much.sql`; LINEUP Sa-40): "32,470 to take · leaves when paid", not "Not paid yet" on a part-paid order. Words only; no rights moved. Live 2 Jan 2027 |
| 0242 | A return sent again is the same return, answered or not (`0242_a_return_sent_again_is_the_same.sql`; LINEUP E-4-10): the phone names the ask at the tap (`p_id`); before, one re-sent after the Manager's yes came back as a second credit to give. His push on the yard's check reads "Jeff has it back". No rights moved. Live 2 Jan 2027 |
| 0243 | The push for a return says "owes" only when the client owes (`0243_owes_only_when_they_owe.sql`; LINEUP E-4, walk 6): a client with a deposit read "owes -17,490 → 0". Words only |
| 0244 | What a customer paid over goes to their deposit when the bill is made (`0244_paid_over_is_their_deposit.sql`; LINEUP E-1-9): #0782 was paid 34,980, packed short and billed 17,490, and the rest was in no deposit. Accounts still settles it by hand when Sales has asked; a walk-in's is given back by Accounts. Nobody's rights moved. **Not live: waits for Kevin's yes** |

A session that needs a second migration takes the next number after 0127 and
adds it to this table in the same commit.

### Known text that now contradicts this file

These are fixed when the matching row is built:

- **The headers of migrations 0113, 0116 and 0117**, where they say these stay
  the owner's. Leave applied migrations as they are. The migration that builds
  each row records the change.
