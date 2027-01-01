/*
 * The shop as the Buyer app sees it (docs/spec/04-screens-buyer.md). Plain
 * types only (docs/spec/07-stack.md): Node runs this file as it is.
 *
 * These are the app's words. The two sources (src/core/buyer/demo,
 * src/core/buyer/supabase) both hand the app these shapes; where a field
 * lives in the books is written beside it.
 */
import type { LineWord } from '../lineword.ts';
import type { Member, Ms, UGX } from '../types.ts';

/**
 * Where one line stands, in the words both apps use (docs/audit/buyer/handover.md §6):
 * To ask · Asked · Found · Not found · Price up · Client waits · Removed · On the trip · Short · In.
 */
/** Where a line stands: the shared words (core/lineword.ts). */
export type LineState = LineWord;

/** How the Buyer asked a supplier (supplierConfirms[sid].how). */
export type AskWay = 'app' | 'whatsapp' | 'call' | 'visit';

/** A supplier's answer for one order (saved_quotes.supplierConfirms[supplierId]). */
export interface Confirm {
  /** asked: no answer yet · found: they have it · notfound: they do not (the books' 'confirmed' / 'problem'). */
  state: 'asked' | 'found' | 'notfound';
  askedAt: Ms | null;
  answeredAt: Ms | null;
  how: AskWay | null;
  /** They answered in their own app (rec.by 'supplier'): "Their app · 09:17". */
  app?: boolean;
}

/** What a supplier could not give of a line (items[].outOf): of the `asked` on this order they have `have`. */
export interface OutOf { supplierId: string; at: Ms; have: number; asked: number }

/** One line of an order as the Buyer works it (saved_quotes.items[idx]). */
export interface BLine {
  /** Its place in items[] when read (for order on screen only: a removed line shifts the rest). */
  idx: number;
  /** The line's name in every write: items[].lineId (buyer.html names lines by it, never by position). */
  key: string;
  name: string;
  productId: string | null;
  /** Which size of the product (items[].variantIdx); null or absent when it has one only. */
  variantIdx?: number | null;
  qty: number;
  unit: string;
  /** What it costs us a unit (items[].price): the supplier's price, the agreed one once answered. */
  cost: UGX;
  /** The price they said in their app, not taken yet (supplierConfirms[sid].said): `cost` is still the old one. */
  newPrice?: UGX | null;
  /** The part of a line its supplier does not have, while nobody else buys it. */
  outOf?: OutOf | null;
  /** What the client pays a unit (items[].sellPrice). */
  sell: UGX;
  /** Who we buy it from (items[].supplierId); null when nobody does yet. */
  supplierId: string | null;
  /** The cost before a supplier's new price (items[].priceWas), and when it changed (repricedAt). */
  priceWas: UGX | null;
  repricedAt: Ms | null;
  /** The new cost is over the selling price: the Manager decides (items[].priceNote 'nomargin'). */
  ruthDecides: boolean;
  /** Placed with no selling price (items[].priceAsk, "Price coming"): the Manager prices it, and it is asked all the same (BUY-3). */
  priceComing?: boolean;
  /** The client waits while Sourcing finds it (items[].clientWaits). */
  clientWaits: { at: Ms; via: 'sourcing' | null } | null;
  /** Taken off the bill (saved_quotes.droppedLines). */
  removed: { at: Ms; reason: string } | null;
  /** The item it replaced (buyer_handoffs item_switch). */
  switchedFrom: string | null;
  /** What came in (items[].receivedQty); null before the trip comes back. */
  got: number | null;
  /** Its supplier sells only whole cartons, far more than the order: the shelf part is Ruth's (rules.cartonOf). */
  carton?: Carton | null;
}

/** A carton's shelf part asked of the Manager (restock_buys for_line, 0151; R2Answers B-3). */
export interface Carton {
  /** ask: not asked yet · waiting: Ruth decides · ok: Shelf part OK (it joins the stop) · no: Order only. */
  state: 'ask' | 'waiting' | 'ok' | 'no';
  /** The rest of the carton, for the shelf; the whole carton; what a unit costs in it. */
  shelf: number;
  units: number;
  rate: UGX;
  /** "only cartons of 200". */
  per: number;
  packUnit: string;
  /** About how many months the shelf part lasts at what sells (null: nothing sold to go by). */
  months: number | null;
  /** The restock_buys row once asked, when asked and (where the books say) answered. */
  askId: string | null;
  askedAt: Ms | null;
  answeredAt: Ms | null;
}

/** saved_quotes.status as the Buyer meets it. */
export type BStatus = 'draft' | 'awaiting_goods' | 'preparing' | 'pending_delivery' | 'completed' | 'cancelled';

export interface BOrder {
  id: number;
  client: string;
  customerId: string | null;
  /** The salesperson who took it (saved_quotes.user_id). */
  sellerId: string;
  status: BStatus;
  placedAt: Ms;
  lines: BLine[];
  /** Per supplier id. */
  confirms: Record<string, Confirm>;
  /** Held: Sales asked the Manager to cancel it (cancel_asks, X-1): not asked, not bought, not on a trip until answered. */
  hold?: 'cancel' | null;
  /** Ruth's answer to it, today (B-5): cancelled (saved_quotes voided, cancelledAt/By) — stop buying; or kept (cancel_asks declined) — back to its stage. */
  cancelled?: { by: string | null; at: Ms } | null;
  kept?: { by: string | null; at: Ms } | null;
  /** A test record (saved_quotes.qa): listed, marked, never on a trip or in the cash (BUY-5). */
  test?: boolean;
}

/** A price on the shop's list (product prices by supplier). */
export interface ListPrice {
  item: string;
  productId: string | null;
  supplierId: string;
  price: UGX;
  unit: string;
  /** Which size it is the price of, and the pack it comes in ("Ctn", 20). */
  variantIdx?: number | null;
  packUnit?: string;
  packQty?: number;
  /** When someone last confirmed it. */
  at: Ms;
}

export interface Supplier {
  id: string;
  name: string;
  /** Where they are: the market or area the trip drives to (Kiseka, Owino, Katwe …). */
  place: string;
  phone: string;
  whatsapp: boolean;
  /** In the supplier app with a phone that takes its pushes (0199 suppliers_in_app): one Ask goes there. */
  inApp?: boolean;
  /** Of the last asks, how many found it, and how long they take to answer. */
  found: number;
  asked: number;
  replyMins: number | null;
}

/** One item at a stop as its supplier says it is ready (collection_trips.ready): `have` of the `asked`, for these lines. */
export interface ReadyItem { have: number; asked: number; lines: StopLine[] }

/** One line of a pickup a supplier says is not right: what the Buyer typed, and the most it can be. */
export interface TookLine { orderId: number; key: string; name: string; unit: string; got: number; qty: number }

/**
 * The Store asks for more of an item (W21a): how many they guess, how soon, and the cheapest supplier on the list
 * for that many (none when nobody lists it: Sourcing's, the ask can only wait or be turned down).
 */
export interface ShelfAsk {
  id: string; productId: string; variantIdx: number | null; name: string; qty: number; unit: string; out: boolean;
  by: string; at: Ms; best: { supplierId: string; each: UGX } | null;
}

/** "Not right" from a supplier (supplier_questions, task supplier.confirm), waiting for the Buyer. */
export interface Question {
  id: number;
  supplierId: string;
  why: string;
  at: Ms;
  /** The pickup it is about; '' when the books no longer have it. */
  tripId: string;
  lines: TookLine[];
  /** Why the count cannot be put right here: the Store counted it in, it is about money, or it is not handed in. Null: it can. */
  shut: 'counted' | 'money' | 'road' | null;
}

/** One line taken on a stop of the trip. */
export interface StopLine {
  orderId: number;
  key: string;
}

export interface Stop {
  supplierId: string;
  lines: StopLine[];
  /** What the plan says it costs. */
  planned: UGX;
  /** What was paid there; null until the stop is done. */
  paid: UGX | null;
  done: boolean;
  /** When it was done (the done row's time); absent where the books do not say. */
  doneAt?: Ms | null;
  /** Taken off this trip before the cash ask. */
  off: boolean;
  /** What the supplier says is ready for this stop, once they said it. */
  ready?: { at: Ms; items: ReadyItem[] } | null;
  /** The Store's check-in of this stop, once Musa checked it in (collection_trips yard_checked_*, lines[].yardQty). */
  check?: StopCheck | null;
}

/** Why the Buyer's count and the Store's differ (buyer_handoffs yard_note payload.why; buyer.html YARD_WHY). */
export type YardWhy = 'gave' | 'road' | 'dunno';

/** One line the Store counted unlike the Buyer: you said `you`, the yard has `yard`. */
export interface CheckLine { orderId: number; key: string; name: string; you: number; yard: number; /** a unit, at cost (gotPrice, else expectedPrice) */ cost: UGX }

/** A stop's check-in by the Store, and what came of it (0122 difference_accepted_at, 0151 yard_note). */
export interface StopCheck {
  /** The collection_trips row: the yard note names it. */
  tripId: string;
  /** Who checked it in (a member id) and when. */
  by: string | null;
  at: Ms | null;
  /** The lines the yard counted otherwise; none: the check-in matches. */
  lines: CheckLine[];
  /** The Buyer's note to the Manager, once sent. */
  note: { why: YardWhy; at: Ms | null } | null;
  /** When the Manager took the check-in (collection_trips.difference_accepted_at). */
  taken: Ms | null;
}

/** The buying trip (collection_trips), one at a time. */
export interface Trip {
  id: string;
  /** planned: not sent yet · cash: the cash ask waits on Accounts · on: cash in hand, buying · in: handed in. */
  state: 'planned' | 'cash' | 'on' | 'in';
  stops: Stop[];
  cash: { amount: UGX; askedAt: Ms | null; givenAt: Ms | null; by: string | null };
  handedInAt: Ms | null;
}

export interface BuyerBooks {
  me: Member;
  team: Member[];
  orders: BOrder[];
  suppliers: Supplier[];
  prices: ListPrice[];
  trip: Trip | null;
  /** Today's round handed in, when the trip above is another (the plan of what is left): its check-in stays seen. */
  handedIn?: Trip | null;
  /** Stops handed in since yesterday that the Store counted otherwise, the Buyer's reason not sent yet (rules.toExplain). */
  differs?: { stop: Stop & { check: StopCheck }; backAt: Ms | null }[];
  /** What suppliers say is not right, oldest first. */
  questions?: Question[];
  /** The Store's "We need more" asks still open, oldest first (store_asks kind restock; shelf.ts). */
  shelfAsks?: ShelfAsk[];
  /** When this copy was read. */
  savedAt: Ms;
}
