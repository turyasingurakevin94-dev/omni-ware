/*
 * Where the Sourcing app's data comes from. Two sources give the same shapes:
 *
 *   supabase  the shop's real books, read and written as sourcing.html does
 *             (src/core/sourcing/supabase/; docs/spec/04-screens-sourcing-data.md)
 *   demo      the shared sample day of docs/canvas/sourcing-agent/BRIEF.md, Sat 17 Oct 2026
 *             (src/core/sourcing/demo/), the canvas's own figures
 *
 * Screens never call a source: the shell's store does (src/apps/sourcing/shell/store.ts), through
 * the one outbox (src/core/outbox.ts), so a write made with no signal is kept and sent once. A tap
 * with Undo waits 10 s on the phone before it is sent (src/core/held.ts), so no write here needs an
 * undo of its own. A slide (List it, Merge, Drop) is sent at once and never kept.
 *
 * A write that needs migration 0194 (docs/spec/04-screens-sourcing-data.md §6) is refused by the real
 * books with the code 'needs-0194' until it is in; the demo does it.
 */
import type { Session, UGX } from '../types.ts';
import type { DayMove } from './moves.ts';
import type { RivalPrice } from './packing.ts';
import type { SizeSeen } from './sizes.ts';
import type { SourcingBooks } from './types.ts';

/** A supplier's answer to one ask: their price for a unit, and the packing. */
export interface PriceIn { askId: string; price: UGX; unit: string; packUnit?: string; packQty?: number; /** The supplier's price was for a full pack; `price` is still for one unit. */ forPack?: boolean; /** Their price size by size, each with its own packing (sizes.ts): `price` and the rest are then the lowest of them. New sizes join the ask. */ sizes?: SizeSeen[] }
/** A price seen for an item we sell (Seen at a shop, an item on the list): for one of its sizes (`vi`), or a size it did not have (`newSize`). */
export interface SeenFor { productId: string; vi: number | null; newSize?: string; per: RivalPrice }
/** A due price, Same (null) or New price. */
export interface PriceCheck { priceId: string; price: UGX | null }
/** Listing an ask (the List sheet, Decide p2). */
export interface ListForm { name: string; aisle: string; hold: 'stock' | 'client'; /** Moses's markup idea for Ruth, percent; Ruth sets the markup. */ idea: number | null }
/** What Moses heard outside the app (the red +, Capture). */
export interface Heard {
  words: string;
  qty: number | null;
  unit: string;
  /** A client asked (customerId, or a name typed), or Moses saw it at a rival shop (spotted). */
  how: 'client' | 'spotted';
  customerId: string | null;
  client: string | null;
  /** A rival shop's price, optional. */
  rival: UGX | null;
  /** What that price is for: `rival` is for one unit (packing.ts). */
  rivalPer?: RivalPrice | null;
  /** The shop it was seen at: a supplier, added when new; the price is then theirs, not a rival's (Kevin, 30 Dec 2026). */
  shop?: string;
  /** The sizes seen, each with its own price: `rival` and `rivalPer` are then empty (sizes.ts). */
  sizes?: SizeSeen[];
  /** Suppliers to put on it (who sells like it). */
  suppliers: string[];
  /** A photo of it, taken at the shop (JPEG, 1280 px at most): it stays with the ask and goes on the item when listed. */
  photo?: Blob | null;
  /** The open ask Moses chose to join; null: a new ask, he said "Not this"; left out: the words decide (sameAsk). */
  join?: string | null;
}

/** A supplier's one-time link, as the server tells it once: never kept, never logged, never in the outbox. */
export interface AppLink { code: string; phone: string; name: string; shop: string; expiresAt: number }

export type WriteName =
  | 'ask' | 'pricesIn' | 'notFound' | 'pricesSame' | 'pricesChecked'
  | 'list' | 'drop' | 'capture' | 'sendToSales' | 'priceFor'
  | 'missSame' | 'missAskFor' | 'missNotOurs'
  | 'merge' | 'keepApart' | 'sameItem' | 'differentItems' | 'applyFix' | 'moveAisle'
  | 'decidePrice' | 'listOffer'
  | 'setPhoto'
  | 'addSupplier' | 'editSupplier' | 'setPerDay';

export interface SourcingSource {
  readonly kind: 'demo' | 'supabase';
  now(): number;
  online(): boolean;

  session(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  books(): Promise<SourcingBooks>;
  /** The demo only: the moves of the day before the phone opened (moves.ts); the real phone keeps its own. */
  dayMoves?(): DayMove[];
  /** This phone gets Sourcing's pushes (push_subscriptions), the real books in the phone app only. */
  pushOn?(): Promise<{ on: boolean }>;

  /* ---- asking (Today's rows, the ask sheet, a supplier's page) ---- */
  /**
   * The one message to a supplier went (Ask on WhatsApp): every new ask in it is marked asked
   * (candidates[].askedAt; an Asked ask moves to Looking) and their prices due today are kept as
   * asked on this phone. `askIds` names the asks in the message; empty: all of theirs.
   */
  ask(supplierId: string, askIds: string[]): Promise<void>;
  /** Their price for asks they were asked about (Price → type → Save); the stage moves itself. */
  pricesIn(supplierId: string, prices: PriceIn[]): Promise<void>;
  /** They do not have it (No). */
  notFound(supplierId: string, askId: string): Promise<void>;
  /** All same: every due price of theirs is still right (price.confirm, no owner's-log line: a check is not a change). */
  pricesSame(supplierId: string): Promise<void>;
  /** Some changed: each due price Same or New price (a moved figure is one owner's-log line; Price up pushes Ruth, 0194). */
  pricesChecked(supplierId: string, checks: PriceCheck[]): Promise<void>;

  /* ---- deciding (Decide rows, the List sheet) ---- */
  /** List it (slide): the product, its supplier prices, the ask Listed; Ruth sets the markup (0194 pushes her). */
  list(askId: string, form: ListForm): Promise<void>;
  /** The ask's photo, put on or changed; null takes it off. List it gives it to the item. */
  setPhoto(askId: string, photo: Blob | null): Promise<void>;
  /** Drop (slide): Not found · {reason}; every asker is told (0194). */
  drop(askId: string, reason: string): Promise<void>;

  /* ---- the red + ---- */
  /** A new ask from what Moses heard; returns the ask's id (an existing ask of the same words is joined). */
  capture(h: Heard): Promise<string>;
  /** That shop's price for an item on the list: the shop is a supplier (added when new); their known price moves, a new one is added. */
  priceFor(x: SeenFor, shop: string): Promise<void>;
  /** We already sell it: the client goes to their own salesperson (client.wants, 0194). */
  sendToSales(productId: string, customerId: string | null, client: string | null): Promise<void>;

  /* ---- searches that found nothing ---- */
  /** Same: the searched words become a name of the item (item_names). */
  missSame(norms: string[], productId: string): Promise<void>;
  /** Ask for it: a new ask with the searchers as its askers (handover D2). */
  missAskFor(label: string, norms: string[]): Promise<string>;
  /** Not ours: the words set aside (search_mutes) until 10 more search them. */
  missNotOurs(norms: string[]): Promise<void>;

  /* ---- clean-up ---- */
  /** Merge (slide): `foldId`'s prices, asks and orders move to `keepId` (merge_suppliers, 0145). Never kept on the phone. */
  merge(keepId: string, foldId: string): Promise<void>;
  /** Different suppliers: never shown together again. */
  keepApart(aId: string, bId: string): Promise<void>;
  /** Same item: one name kept, the other taught as a name of it (item_twins, item_names); the Buyer's flag closed. */
  sameItem(keepId: string, otherId: string, fixId: string | null): Promise<void>;
  differentItems(aId: string, bId: string, fixId: string | null): Promise<void>;
  /** Apply the Buyer's fix: was → now on the supplier, the hand-off done. */
  applyFix(fixId: string): Promise<void>;
  /** Move to {aisle} (products.category; product.edit). */
  moveAisle(productId: string, aisle: string): Promise<void>;

  /* ---- the supplier's own app (0199; hidden while books.apps is null) ---- */
  /** Save (their price goes on the list, dated today) or Keep old, for each of `ids` (decide_supplier_price). They hear which. */
  decidePrice(ids: string[], yes: boolean): Promise<void>;
  /** List an item a supplier offers (slide): the item, their price, the ask Listed; then their offer answered yes. */
  listOffer(id: string, form: ListForm): Promise<void>;
  /** A fresh one-time link: the invite, or a new way in for one who has joined. Any link sent before it stops working. */
  appLink(supplierId: string): Promise<AppLink>;
  /** Whether the supplier page at this address can open a link (the old page cannot). */
  linksOpen(page: string): Promise<boolean>;

  /* ---- suppliers, You ---- */
  addSupplier(name: string, phone: string, place: string): Promise<string>;
  editSupplier(id: string, patch: { name?: string; phone?: string; place?: string }): Promise<void>;
  /** Prices a day (set_prices_per_day, 0145): one owner's-log line. */
  setPerDay(n: number): Promise<void>;
}
