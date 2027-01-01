/*
 * What the Supplier app draws (docs/spec/04-screens-supplier-data.md §3). One read, one shape, for the three tabs.
 * Money is whole shillings. A time is an ISO string; a day is YYYY-MM-DD in Kampala. Nothing here can hold a customer,
 * an order number, an agent, what the shop sells at, or another supplier (S2): test/supplier-core.test.js holds it.
 */
export type Job = 'Buyer' | 'Sourcing' | 'Accounts' | 'Store' | 'Manager';
export interface Who { name: string; job: Job }
/** id: the product, or product::variant. */
export interface Item { id: string; name: string; unit: string; icon?: string }
export type How = 'Cash' | 'Mobile' | 'Bank';

export interface SupplierDay {
  now: string;
  today: string;
  me: { name: string };
  shop: { name: string; phone: string };
  /** Who holds each job today: the face on a foot, and on money. */
  team: { Buyer: Who; Sourcing: Who; Accounts: Who };
  owed: { total: number; late: number; next: { day: string; amount: number } | null };
  /** The Buyer's ask. It stays, with `answered`, until they set off (S7). */
  ask: Ask | null;
  /** Sourcing's: prices to check. */
  priceAsk: PriceAsk | null;
  /** Sourcing's: items the shop wants. */
  itemAsks: ItemAsk[];
  /** On the way, or has been today. */
  pickup: Pickup | null;
  /** Said, and still with someone in the shop. */
  waiting: Waiting[];
  done: Done[];
  /** Of the last 2 days. */
  notices: Notice[];
  prices: Price[];
  money: Money;
  /** The server's web push key, when it has one. */
  pushKey?: string;
}

export interface AskLine { item: Item; qty: number; price: number }
export interface Ask {
  /** How Denis pays when he collects; left out when the shop has not said. */
  pays?: 'cash' | 'later';
  ref: string; by: Who; at: string; again: boolean; lines: AskLine[]; answered?: Answer;
}
export interface AnswerLine { itemId: string; have: number; price: number }
export interface Answer { at: string; canChange: boolean; lines: AnswerLine[] }
export interface PriceAskLine { priceId: number; item: Item; price: number; age: number }
export interface PriceAsk { ref: string; by: Who; at: string; overDays: number; lines: PriceAskLine[] }
export interface ItemAsk { ref: string; by: Who; at: string; item: Item; qty: number; /** The sizes or colours it comes in, when the shop named them (0207): each takes its own price. */ sizes: string[] }
/** A supplier's price for one size: for one `unit`, and the pack it was said for (core/sourcing/packing.ts). */
export interface SizePrice { size: string; price: number; unit: string; packUnit: string; packQty: number; forPack: boolean; more?: MorePrice[] }
/** Cheaper for many (0223): from `qty` units on, `price` for one unit, as the price list keeps it. */
export interface MorePrice { qty: number; price: number }
/** The same as it was typed: from 10 cartons, 140,000 a carton. */
export interface FromPrice { from: number; price: number }
export interface PickupLine { item: Item; asked: number; ready?: number; collected?: number; checkedIn?: number; price: number }
export interface Pickup {
  id: string;
  by: Who;
  steps: { yes: string; coming?: string; ready?: string; collected?: string; checkedIn?: string };
  /** Who counted it into the yard. */
  checkedBy?: Who;
  pays: 'cash' | 'later';
  lines: PickupLine[];
  paid?: { amount: number; how: How; at: string };
  question?: Question;
}
export interface Waiting { kind: 'price' | 'item' | 'offer' | 'question'; with: Who; item?: Item; was?: number; price?: number; /** The price holds from this many. */ from?: number; /** An offer's own photo, and how many sizes it comes in: `price` is then the lowest (0220). */ photo?: string; sizes?: number; /** Its lower prices for many, as typed (0223). */ more?: FromPrice[]; /** An offer not answered yet can be changed: what it said (0224). */ edit?: OfferEdit; at: string }
export interface Tier { minQty: number; price: number }
export interface Pack { unit?: string; packUnit?: string; packQty?: number; piecesPerUnit?: number | null }
/** An offer's quote as the shop keeps it, each price for one unit; `sizeTiers` and `sizePacks` go by `sizes`. None of it: an offer from the old page. */
export interface OfferEdit { tiers?: Tier[]; unit?: string; packUnit?: string; packQty?: number; sizes?: string[]; sizeTiers?: Tier[][]; sizePacks?: Pack[] }
export interface Price {
  priceId: number;
  item: Item;
  price: number;
  day: string;
  out: boolean;
  from?: { qty: number; price: number };
  saved?: { was: number; at: string };
  waiting?: { price: number };
}
export interface Month { month: string; amount: number }
export interface Money { bills: Bill[]; paid: Payment[]; months: Month[]; left: Left | null; commission: Month[] }
export interface Bill {
  id: number;
  no: string;
  day: string;
  due: string | null;
  /** After what was taken off. */
  total: number;
  balance: number;
  lateDays: number;
  lines: AskLine[];
  came?: { qty: number; by: Who };
  takenOff?: { amount: number; why: string };
  question?: Question;
}
export interface Payment {
  id: string;
  billId: number | null;
  billNo: string | null;
  amount: number;
  day: string;
  at?: string;
  how: How;
  txn?: string;
  by: Who;
  what: string;
  question?: Question;
}
export interface LeftItem { item: Item; since: string; came: number; sold: number; price: number; countedOn: string | null; countedBy?: Who }
export interface Left { items: LeftItem[]; due: number; day: string | null; how?: How; question?: Question }
export interface Question { id: number; with: Who; why: Why; at: string; answer?: 'corrected' | 'kept'; was?: number; now?: number }
export interface Notice {
  kind: 'not_needed' | 'not_today' | 'goes_back' | 'saved' | 'kept' | 'listed' | 'not_listed' | 'corrected' | 'kept_as_was';
  item?: Item;
  qty?: number;
  price?: number;
  day?: string;
  at: string;
}
export interface Done { pickupId: string; item: Item; qty: number; of: number; amount: number; how: string }

/* ---- §4: what a supplier can say ---- */

export type Why = 'how_many' | 'how_much' | 'price' | 'pay_day' | 'item' | 'not_in_bank' | 'taken_off' | 'sold';
export type About = 'pickup' | 'bill' | 'payment' | 'left';
export type PriceSaid = { priceId: number; price: number } | { priceId: number; out: true };
export type Say =
  | { kind: 'answer'; ref: string; lines: AnswerLine[] }
  | { kind: 'prices'; ref: string; lines: PriceSaid[] }
  | { kind: 'price'; priceId: number; price: number; from?: number }
  | { kind: 'item'; ref: string; price: number; /** What the price is for (0207); left out by nothing: the screen always says it. */ unit?: string; packUnit?: string; packQty?: number; forPack?: boolean; /** Size by size: `price` is then the lowest. */ sizeKind?: string; sizes?: SizePrice[] }
  | { kind: 'item'; ref: string; out: true }
  | { kind: 'stock'; priceId: number; out: boolean }
  | OfferSay
  | { kind: 'ready'; pickupId: string; lines: { itemId: string; qty: number }[] }
  | { kind: 'question'; about: About; id: string; why: Why };
/** An item they sell that the shop does not list (0220). `price` is for one unit, the lowest when it comes in sizes; `typed` is that one as they typed it. */
export interface OfferSay { kind: 'offer'; /** The offer it changes (0224); `out`: taken back. */ ref?: number; out?: true; name: string; price: number; photo?: string; unit?: string; packUnit?: string; packQty?: number; forPack?: boolean; more?: MorePrice[]; sizeKind?: string; sizes?: SizePrice[]; typed?: { price: number; unit: string; more?: FromPrice[] } }
/** With the key made on the phone (S9): sent twice, done once. */
export type Said = Say & { key: string };

/** Why the server would not take it (S10). */
export type RefusedCode = 'gone' | 'changed' | 'moved' | 'decided';

/** Who the invite link is for (`who`). old: used once already, or over 7 days. */
export interface Invite { name: string; phoneMasked: string; shop: string; by: Who; /** Who will ask and collect. */ buyer?: Who; old?: boolean }
/** Whose PIN screen it is, and who sends a new PIN. */
export interface Known { name: string; by: Who | null }
/** Signed in on this phone. */
export interface SupplierSession { shopId: string; name: string }
