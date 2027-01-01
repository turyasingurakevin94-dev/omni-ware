# 04 · The Supplier app: data and writes

The contract between the new Supplier app (`src/apps/supplier/`, tried at `next/supplier.html`) and the server.
Screens: the approved canvas, `docs/canvas/supplier-agent/` (Kevin, 28 Dec 2026). Hand-offs and words:
`docs/audit/supplier/handover.md`. Sources for today's rules: `supabase/functions/supplier-portal/index.ts`, migrations 0132,
0133, 0194, 0197.

## 1. Rules

| # | Rule | Source |
|---|---|---|
| S1 | A supplier is not a shop member and has no login of ours. Every read and write goes through `supplier-portal`, with the service role | 0132 |
| S2 | Never sent to a supplier: a customer (name, phone, id), an order number, an agent, a selling price, markup or margin, another supplier, the shop's own stock | supplier-platform.md C3; GOAL.md |
| S3 | Replies are built key by key from named fields. A row is never passed through | supplier-portal header |
| S4 | An answer never writes an order or a price. The Buyer folds an order's answer in; Moses saves a new price. Except a **plain yes**, which goes on the order as it is said and moves it on when nothing else holds it (0219; Kevin, 1 Jan 2027), and two of the supplier's own facts: **Out / Have it**, and **All same**, which dates the price today and counts to the day's share | 0132 C4, C5; Kevin's Q2 |
| S5 | One ask per supplier: only lines the Buyer has asked them about, the same item once with its quantities added. Never "every order in Checking" (D4) | handover 0199 c; Q5 |
| S6 | Short: the goods go to the oldest order first. The Buyer can move them | Q4 |
| S7 | An answer can be given again until Denis sets off (an order) or Moses decides (a price). The last one stands | Q3 |
| S8 | Undo is on the phone. The answer waits 10 seconds in the app's outbox, then goes. Leaving the app sends it at once. So a stray tap undone reaches nobody, and closing the app loses nothing | handover §4 |
| S9 | Every write carries a key made on the phone, and is done once however often it is sent | 0197's keys |
| S10 | Refused in plain words, never silently: `{error, code}`. Codes: `gone` (not asked any more), `changed` (the ask changed while they looked), `moved` (Denis has set off), `decided` (Moses has decided) | — |
| S11 | Questions about goods and cash at the stall go to who holds `supplier.confirm`; a recorded bill or any payment to who holds `bill.record` | handover 0199 g; decision-rights.md |
| S12 | A person of the shop is a first name and their job. Never a phone number, except the shop's own line behind Call | supplier-portal readTrips |

`docs/decision-rights.md` keeps its rights as they are; only the number 0199 is reserved there.

## 2. `supplier-portal`: the new actions

The old actions stay, unchanged, while the old page is live. The new ones are thin: they check the session and call one
database function each (service role only), so the rules live once, in 0199, and are tested on a real database.

| Action | Body | Database function |
|---|---|---|
| `open` | `{code, deviceId}`: the one-time code after `#` in the invite link | `supplier_open` → `{token, shopId, name}`. Used once, 7 days |
| `who` | `{code}` | `supplier_open_who` → `{name, phoneMasked, shop, by, buyer?}` for the Open screen; does not spend the code |
| `verify`, `ask_pin` | as today. `ask_pin` also tells Moses | — |
| `day` | `{}` | `supplier_day` → everything the three tabs draw (§3) |
| `photo` | `{image}`: a JPEG as base64, 1280 px at most | `product-images/<shop>/offer-<id>.jpg` → `{url}`, which the offer carries. An offer's link to anywhere else is dropped, here and in 0220 |
| `say` | `{key, kind, …}` (§4) | `supplier_say` → `{ok, day}`: the day as it stands after it |
| `subscribe` / `unsubscribe` | web: `{platform: 'web', endpoint, p256dh, auth}`; phone app: `{platform: 'android', pushToken, appBuild?}`. Not `token`: every request's `token` is the session's. `signout` takes the phone's pushes away | rows of `supplier_push_subscriptions` |

## 3. The day

One read, one shape, for the three tabs. Money is whole shillings. Times are ISO; days are `YYYY-MM-DD` in Kampala.

```ts
type Who = { name: string; job: 'Buyer' | 'Sourcing' | 'Accounts' | 'Store' | 'Manager' }
type Item = { id: string; name: string; unit: string; icon?: string }   // id: product, or product::variant

type Day = {
  now: string; today: string
  me: { name: string }; shop: { name: string; phone: string }
  owed: { total: number; late: number; next: { day: string; amount: number } | null }
  ask: Ask | null                  // Denis's, not answered yet
  priceAsk: PriceAsk | null        // Moses's: prices to check
  itemAsks: ItemAsk[]              // Moses's: items the shop wants
  pickup: Pickup | null            // Denis is on his way, or has been today
  waiting: Waiting[]               // said, and still with someone in the shop
  done: Done[]                     // finished today
  notices: Notice[]                // Not needed, Not today, Goes back to you, Price saved … of the last 2 days
  prices: Price[]
  money: Money
}
type Ask = { pays?: 'cash' | 'later'; ref: string; by: Who; at: string; again: boolean; lines: { item: Item; qty: number; price: number }[]
             answered?: Answer }                                        // ref names what was shown (S10 `changed`)
type Answer = { at: string; canChange: boolean; lines: { itemId: string; have: number; price: number }[] }
type PriceAsk = { ref: string; by: Who; at: string; overDays: number; lines: { priceId: number; item: Item; price: number; age: number }[] }
type ItemAsk = { ref: string; by: Who; at: string; item: Item; qty: number }
type Pickup = { id: string; by: Who; steps: { yes: string; coming?: string; ready?: string; collected?: string; checkedIn?: string }
                pays: 'cash' | 'later'
                lines: { item: Item; asked: number; ready?: number; collected?: number; checkedIn?: number; price: number }[]
                paid?: { amount: number; how: 'Cash' | 'Mobile' | 'Bank'; at: string }; question?: Question }
type Waiting = { kind: 'price' | 'item' | 'offer' | 'question'; with: Who; item?: Item; was?: number; price?: number; from?: number; photo?: string; sizes?: number; more?: { from: number; price: number }[]; edit?: OfferEdit; at: string } // photo, sizes: an offer's (0220)
type Price = { priceId: number; item: Item; price: number; day: string; out: boolean
               from?: { qty: number; price: number }; saved?: { was: number; at: string }; waiting?: { price: number } }
type Money = { bills: Bill[]; paid: Payment[]; months: { month: string; amount: number }[]; left: Left | null
               commission: { month: string; amount: number }[] }
type Bill = { id: number; no: string; day: string; due: string | null; total: number; balance: number; lateDays: number
              lines: { item: Item; qty: number; price: number }[]; came?: { qty: number; by: Who }; takenOff?: { amount: number; why: string }
              question?: Question }
type Payment = { id: string; billId: number | null; billNo: string | null; amount: number; day: string; at?: string
                 how: 'Cash' | 'Mobile' | 'Bank'; txn?: string; by: Who; what: string; question?: Question }
type Left = { items: { item: Item; since: string; came: number; sold: number; price: number; countedOn: string | null }[]
              due: number; day: string | null; question?: Question }
type Question = { id: number; with: Who; why: string; at: string; answer?: 'corrected' | 'kept'; was?: number; now?: number }
type Notice = { kind: 'not_needed' | 'not_today' | 'goes_back' | 'saved' | 'kept' | 'listed' | 'not_listed' | 'corrected' | 'kept_as_was'
                item?: Item; qty?: number; price?: number; day?: string; at: string }
type Done = { pickupId: string; item: Item; qty: number; of: number; amount: number; how: string }
```

**Added while the app was founded (28 Dec 2026); 0199 and the portal must send them too:**

| Field or behaviour | Why |
|---|---|
| `Day.team: { Buyer: Who; Sourcing: Who; Accounts: Who }` | Who hears an answer is shown before it is slid, also when no ask is open (a price, an offer, a question on a bill) |
| `Day.pushKey?: string` | A browser needs the server's web push public key to subscribe. Without it no notification is asked for |
| `Pickup.checkedBy?: Who` · `Left.items[].countedBy?: Who` | The canvas names who checked it in and who counted ("Musa") |
| `Left.how?: 'Cash' \| 'Mobile' \| 'Bank'` | How the goods left are paid (Money 4) |
| `Question.why` is one of `how_many, how_much, price, pay_day, item, not_in_bank, taken_off, sold` | The reasons on the canvas's Not right card |
| `open` also returns `phone` (the supplier's own) | The PIN screen, later, already knows the number |
| `who` on a used or old code answers the same with `old: true`, not an error | The Open screen names who to ask for a new PIN |
| `ask_pin` takes `{phone}` or `{code}` | With an old link there is no number on the phone yet |
| The code after `#` is 16 or more of `A-Z a-z 0-9 _ -` | So it is never taken for a page or a push |
| One item on two orders at two prices is two lines, in `ask.lines` and `Pickup.lines`. The first has the item's own id, the next `id@price`; send back the `item.id` you were given | A plain Yes keeps each order at its own price, and the total shown is the total recorded. One line at the higher price raised the other order |
| Every line of an ask must be answered, with a `have` we can read; a price is a real number from 1 to 1,000,000,000 | A line left out or garbled was taken as a full yes |
| A push carries `data {kind, ref?, id?, about?, answer?}` and `actions [{id, label}]` | `ref` is the ask; `id` the pickup, bill or payment; `about` what a question was on. The quick button's `id` is `yes`, `same` or `ready`, its label the slide's words: it is sent only if the answer still reads the same, else the app opens |

`Bill.no` is the number on the supplier's own paper when Accounts typed one, else our own number without "PINV-".

## 4. What a supplier can say

| `kind` | Body beside `key` | What it writes | Push (after the write) |
|---|---|---|---|
| `answer` | `ref, lines[{itemId, have, price}]` | `supplier_answers`, one row per order in the ask, oldest filled first | `supplier.answered` → the Buyer; also Moses when a price is new |
| `prices` | `ref, lines[{priceId, price} or {priceId, out: true}]` | same price → dated today, confirmed; new → `supplier_proposals` pending; out → the price row | `supplier.priced` → Moses, one push for the lot |
| `price` | `priceId, price, from?` | `supplier_proposals` pending | `supplier.priced` |
| `item` | `ref, price` or `ref, out: true` | the ask's own row (`sourcing_leads.candidates[]`) | `supplier.priced` |
| `stock` | `priceId, out` | the price row | `supplier.priced` |
| `offer` | `ref?` (0224: the waiting offer it changes; `out: true` takes it back; once answered: gone, "Becky answered it already"), `name, price, photo?, unit, packUnit, packQty, forPack, sizeKind?, sizes?, typed {price, unit, more?}, more?` (0220: as `item`'s, and the lowest price as typed; 0223: `more [{qty, price}]`, here or on a size, is cheaper from that many units on, for one unit, and `typed.more [{from, price}]` the same as typed; a step not for more or not cheaper is dropped, three at most) | `supplier_proposals` kind `new`: `payload.quote` and `attrs` in a lead's own shapes, `typed`, `photo`. Said again while it waits, it is one offer | `supplier.priced` |
| `ready` | `pickupId, lines[{itemId, qty}]` | `collection_trips.ready` | `supplier.ready` → the trip's rider |
| `question` | `about: 'pickup' \| 'bill' \| 'payment' \| 'left', id, why` | `supplier_questions`; one open question per thing | `supplier.question` → who holds it (S11) |

`why` is one of `how_many`, `how_much`, `price`, `pay_day`, `item`, `not_in_bank`, `taken_off`, `sold`.

The shop's side of 0199, for the apps' own sessions: `answer_supplier_question(p_id, p_corrected, p_now)`,
`decide_supplier_price(p_id, p_yes)`, `invite_supplier(p_shop_id, p_supplier)`, `new_supplier_pin(p_shop_id, p_supplier)`
(Q1: `supplier.edit`) and `suppliers_in_app(p_shop_id)`. A supplier's id is only unique in one shop, so the shop is named.
`invite_supplier` and `new_supplier_pin` answer `{code, expiresAt, name, phone, shop}`: the code is told once, for the link
`supplier.html#<code>`. A "new PIN" is a new link: a PIN is hashed in the functions (PBKDF2), and a link opens in one tap.
`suppliers_in_app` says who is in the app and whose phone takes pushes, for the shop's one Ask (a push, else WhatsApp).
Answering a question records the answer and tells the supplier; the bill or the count is put right where it lives.
`0202` does both in one write: `correct_bill(p_shop_id, p_bill_id, {lines[{i, qty, price}], due}, p_question, p_key)` (Accounts, `bill.record`;
refused for a bill an order raised, which follows its order, and for less than is paid on it) and
`correct_pickup(p_shop_id, p_trip_id, [{orderId, lineId, got}], p_question, p_key)` (the Buyer, `supplier.confirm`; until the Store
has counted it in, and never what was paid).

`Ask.pays` is the supplier's terms on file (`suppliers.terms_days`): days to pay is `later`, 0 is `cash`, none on file is left
out. `Pickup.pays` is the trip's own: cash given to the Buyer or paid is `cash`.

**What an answer writes, exactly.** One `supplier_answers` row per order: `confirmed` only when all of that order's goods are
there at the price shown; `none` when none are; else `short`, with `changes[{lineId, have, price}]`. A new price is `short`, so
no shop app takes it for a yes at the old one. Its words are in `note`. An item said at the price on our list dates that price.

## 5. Pushes to a supplier

`push_outbox.to_supplier` (new column) addresses one supplier; `push-send` sends those rows to `supplier_push_subscriptions`,
web or phone app. Kinds and words: handover.md §1. Three carry an answer button (Q3): `supplier.ask` (Yes · all n),
`supplier.prices.ask` (All same), `supplier.pickup` (Ready · n). The button does the same `say` as the slide, with the same Undo.
A push's data is `{title, body, kind, ref?, id?, about?, actions[{id, label}]}` and nothing else. `ref` is the ask as it stood
(`supplier.ask`, `supplier.prices.ask`) or the item asked for; `id` is the pickup, bill or payment. An ask is written one order at
a time: the push goes at the first, for all of them, and `ref` is the day's once the last is in. A phone app draws the button
only from a build that can (`appBuild` 3 on `subscribe`, as the Manager's); before that it gets the plain push.
"Not needed" may be partial: `Not needed · 4 of 10 Ridge cap 3 m`, when other orders still want the rest.
A supplier with no subscription gets nothing from the server; the shop's Ask button falls back to WhatsApp (Buyer 2, Sourcing 4).

**An order's page** (Kevin, 1 Jan 2027, in place of the card answered on Today). Today shows an order that waits as one
red-lined row under "Needs you"; its page (`today/ask`) has the goods, You get, and one slide. Change price and Remove item
open `today/change`. The slide reads `orderGo`: "Yes, I have all, same price" · "Yes, with 6 rolls" · "Yes, at a new price" ·
"Yes, without one" · "Yes, with changes" · "I have none". A notification's button keeps the short words (`askGo`), which the
server also writes. Answered, the page says who is coming; "It is ready" can be said only once the Buyer has set off, because
`ready` is said on a pickup. Paid at the stall fills the screen.

**Today is only what is happening now** (Kevin, 1 Jan 2027). "Needs you" (an order, a pickup to say ready, prices to check), then
"On the way". Sold today is one line in the navy top; `today/sold` has a row per item (`soldToday`), each opening to its sales.
Offers and new prices wait on Prices only, a question on its own page. "Asked again" means the same goods or fewer (0228); new
items are a "New order".

## 6. On the phone

- The day is kept on the phone and shown at once, then read again: on opening, on coming back, and after a push.
- Offline: what was said is kept, shown as "Not sent yet", and goes by itself when signal is back.
- One outbox (`src/core/outbox.ts`), one 10-second hold (S8). Signing out waits until nothing is unsent.
- `?demo` opens the canvas's sample day; no server is touched.
