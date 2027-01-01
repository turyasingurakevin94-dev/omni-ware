/*
 * The shop as the Sourcing app sees it (docs/spec/04-screens-sourcing-data.md; the canvas
 * "Sourcing — Agent language", docs/canvas/sourcing-agent/). Plain types only
 * (docs/spec/07-stack.md): Node runs this file as it is.
 *
 * These are the app's words. The two sources (src/core/sourcing/demo, src/core/sourcing/supabase)
 * both hand the app these shapes; where a field lives in the books is written beside it.
 */
import type { Day, Member, Ms, Tint, UGX } from '../types.ts';

export type { Day, Member, Ms, Tint, UGX };

/**
 * Where an ask stands (BRIEF "Stage meanings"; rules.ts stageOf works it out from the books):
 *   asked    the ask exists, no supplier asked yet
 *   looking  at least one supplier asked, no price in
 *   found    at least one price in, still waiting on a supplier asked
 *   priced   every supplier asked has answered: ready to decide
 *   listed   on the price list, can be sold
 *   dropped  Not found · {reason} (sourcing_leads.voided)
 *   handed   a client-waits ask with its first price: handed to the Buyer, off On the move
 */
export type Stage = 'asked' | 'looking' | 'found' | 'priced' | 'listed' | 'dropped' | 'handed';
/** The four On the move tiles (Today), in order. */
export type MoveStage = 'asked' | 'looking' | 'found' | 'priced';
/** sourcing_leads.status as the books keep it ('sourced' is Found on screen). */
export type BookStatus = 'asked' | 'looking' | 'sourced' | 'priced' | 'listed';

/** Who an ask came from (sourcing_leads.requests[].source, agent_requests, search_misses). */
export type AskerKind = 'sales' | 'agent' | 'buyer' | 'website' | 'chat' | 'me';

/** One person (or the website) who asked: the From chip ("From Grace · #0550"). */
export interface Asker {
  kind: AskerKind;
  /** A login for sales, buyer, me (requests[].by); the agent's id for an agent; null for the website or a chat. */
  by: string | null;
  /** Their display name ("Grace Akello"), never an email; "The website" for the website. */
  name: string;
  /** Their avatar: two letters on their tint (BRIEF "People"); the website is a globe on the neutral tile. */
  initials: string;
  tint: Tint;
  /** The client it is for ("Kato Construction"), when there is one. */
  client: string | null;
  customerId: string | null;
  orderId: number | null;
  qty: number | null;
  at: Ms;
  /** A line removed at Checking (requests[].source 'dropped', not a client-waits line). */
  removed?: boolean;
}

export interface Step { qty: number; price: UGX }
/** One supplier on an ask (sourcing_leads.candidates[], not kind 'meta' / 'rival'). */
export interface Quote {
  supplierId: string;
  /** When Moses asked them (candidates[].askedAt); null: suggested, never asked. */
  askedAt: Ms | null;
  /** Their price for one `unit` (candidates[].tiers[0].price), once Moses entered it. */
  price: UGX | null;
  /** The unit the price is for ("tin") and the outer pack ("carton" of 4). */
  unit: string;
  packUnit: string;
  packQty: number;
  /** When the price was entered (candidates[].quotedAt). */
  answeredAt: Ms | null;
  /** They do not have it (candidates[].noStock). */
  no: boolean;
  /** Their price for each of the ask's sizes, by place (sizes.ts); null: none given. `price` is then the lowest. */
  sizes?: ({ price: UGX; unit: string; packUnit: string; packQty: number; more?: Step[] } | null)[];
  /** Cheaper for many (the tiers after the first): from `qty` units on, `price` a unit. Left out when there is none. */
  more?: Step[];
}

/** A request to Sourcing: an **Ask** on screen (sourcing_leads, or an agent's stock ask not taken yet). */
export interface Ask {
  /** sourcing_leads.id ('SRC-…'), or 'agent:<agent_requests.id>' for an agent's ask Moses has not started. */
  id: string;
  name: string;
  /** What was asked for, all askers together (sum of requests[].qty), and its unit when said. */
  qty: number | null;
  unit: string;
  /** The books' own stage (sourcing_leads.status); the screen uses rules.stageOf. */
  status: BookStatus;
  createdAt: Ms;
  /** When it came into its stage (stage_entered_at) and when it was listed (graduated_at). */
  stageAt: Ms;
  listedAt: Ms | null;
  /** Not found · {reason} (voided, dropped_reason, dropped_at). A lead joined into another is not shown at all. */
  dropped: { at: Ms; reason: string } | null;
  /** The product it is, or became (product_id). */
  productId: string | null;
  /** A photo (image): a link into product-images. */
  image: string | null;
  askers: Asker[];
  /** Its sizes, or colours (variant_attrs), when it comes in more than one kind. */
  sizes?: string[];
  quotes: Quote[];
  /** Suppliers who sell it or something like it, best first (match.ts sellsLike), for the Ask pill. */
  like: string[];
  /** The Buyer asked for a supplier for an order line nobody sells (0139 'dropped' with the client-waits note). */
  clientWaits: { by: string | null; orderId: number | null; client: string | null; at: Ms } | null;
  /** A rival shop's price, seen or told (candidates[] kind 'rival'). */
  rival: UGX | null;
  /** The unit that price is for; '' when an older one never said. */
  rivalUnit?: string;
  /** The shop it was last seen at (requests[].shop), a supplier; '' when not said. */
  seenShop?: string;
  /** Seen by Moses at a rival shop, nobody asked (requests[].source 'spotted'). */
  seen: boolean;
  /** How Moses holds it once decided (candidates[] meta.hold: stock · client = Per client). */
  hold: 'stock' | 'client' | null;
  /** Moses's markup idea for Ruth, percent (meta.markupSuggestion.pct); Ruth sets the markup. */
  idea: number | null;
  /** The aisle it goes in (meta.aisle, then the product's category). */
  aisle: string | null;
  /** The agent's stock ask it came from (agent_requests.id), when it did. */
  agentAsk: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  /** The market or area ("Kiseka", "Owino"). */
  place: string;
  /** Asked on WhatsApp (a phone wa.me opens); false: call them. */
  whatsapp: boolean;
}

/** A row of the supplier price list (prices). */
export interface PriceRow {
  id: string;
  productId: string;
  /** The item's name (and variant), as the price list shows it. */
  item: string;
  supplierId: string;
  /** What it costs us a unit (the first tier). */
  cost: UGX;
  unit: string;
  /** Which of the item's sizes it is for (prices.variant_idx), null: the item has one kind; and its pack. */
  vi?: number | null;
  packUnit?: string;
  packQty?: number;
  /** The day it was last set or confirmed (prices.date), null when never. */
  day: Day | null;
  /** prices.price_source: 'confirmed', 'purchase', 'manual' … */
  source: string;
  /** Someone buys, quotes or holds it (in an order in 90 days, or on the shelf): only these come due. */
  inDemand: boolean;
  /** The supplier confirmed it today, in their own app: it counts by itself. */
  bySupplier?: boolean;
  /** Who confirmed it today, from the owner's log (decision_log price.confirm), when it was today. */
  confirmedBy?: { by: string | null; name: string; phone: boolean } | null;
}

/** An item we sell (products), with what is on the shelf. */
export interface Item {
  id: string;
  name: string;
  /** Its aisle (products.category), '' when none. */
  aisle: string;
  stock: number;
  /** Its sizes, in the item's own order (products.variants): a price is of one of them. None: one kind. */
  sizes?: string[];
  /** False when its sizes are two lists crossed (length and colour): a new one is added on the console. */
  oneList?: boolean;
}

/** A search that found nothing (search_misses, 0146). */
export interface Miss {
  id: string;
  words: string;
  norm: string;
  source: 'sales' | 'agent' | 'web' | 'console';
  /** The login (Sales, the console) or the agent's id. */
  by: string | null;
  client: string | null;
  at: Ms;
}

/** A fix the Buyer sent (buyer_handoffs kind 'sourcing_fix', open). */
export interface Fix {
  id: string;
  supplierId: string;
  by: string | null;
  at: Ms;
  fixes: { field: string; was: string; now: string; productId?: string; otherId?: string; note?: string }[];
}

/** A client, and the salesperson whose client they are (their newest order's seller), for Send to Sales. */
/** A client, the salesperson who last quoted them, and that order's number (the saved_quotes id; #0550). */
export interface Client { id: string; name: string; sellerId: string | null; orderId: number | null }

/** Where a supplier stands with their own app (suppliers_in_app, 0199). None of it is a secret: no PIN, no link. */
export interface SupplierApp {
  stopped: boolean;
  /** Signed in on a phone that takes pushes: an ask goes there, not by WhatsApp. */
  pushes: boolean;
  joinedAt: Ms | null;
  /** Until when the link last sent opens; null once it is used. */
  invitedUntil: Ms | null;
  /** They asked for a new PIN, and no link has gone since. */
  pinAskedAt: Ms | null;
}

/** What a supplier said about the price list, not answered yet (supplier_proposals, 0132 and 0199). */
export interface Said {
  id: string;
  supplierId: string;
  /** price: a new figure · add: a price for an item of ours they had none for · still: no change (the old page) · new: an item we do not list. */
  kind: 'price' | 'add' | 'still' | 'new';
  priceId: string | null;
  item: string;
  unit: string;
  was: UGX | null;
  price: UGX | null;
  /** The figure is only from this many on. */
  from: number | null;
  /** The other steps Yes would change. */
  steps: { qty: number; price: UGX }[];
  /** An item they offer with all it says (0220): its photo, its sizes, their price for each. null: a name and one figure. */
  offer?: { photo: string | null; sizes: string[]; quote: Quote; /** As they typed it: 45,000 a Roll. */ typed: { price: UGX; unit: string; more?: { from: number; price: UGX }[] } | null } | null;
  /** The item comes in sizes: the server takes no one price for it. */
  sizes: boolean;
  at: Ms;
}

export interface SourcingBooks {
  me: Member;
  team: Member[];
  agents: { id: string; name: string; initials: string; tint: Tint }[];
  asks: Ask[];
  suppliers: Supplier[];
  prices: PriceRow[];
  items: Item[];
  clients: Client[];
  misses: Miss[];
  /** Words set aside (search_mutes): they come back after 10 more searches. */
  mutes: { words: string[]; at: Ms }[];
  /** Names taught to items (item_names). */
  names: { word: string; productId: string }[];
  /** Pairs of items judged (item_twins, a < b). */
  twins: { a: string; b: string; verdict: 'same' | 'different' }[];
  /** Pairs of suppliers kept apart (decision_log supplier.edit keptApart). */
  keptApart: [string, string][];
  fixes: Fix[];
  /** Today's share (app_settings.presets.priceReview): how many a day, and how old a price may be. */
  perDay: number;
  staleDays: number;
  /** The shop's own unit names (app_settings.presets.units). */
  units?: string[];
  /** The shop's own aisles (presets.categories), so a shop with nothing listed yet has some to pick. */
  aisles?: string[];
  /** Which suppliers were asked for their prices today, and when (kept on this phone, GOAL Q8). */
  pricesAsked: Record<string, Ms>;
  /** Who is in the supplier app, by supplier id; null while the books cannot say (before 0199): the app is then as it was. */
  apps: Record<string, SupplierApp> | null;
  /** What they said that waits on Moses, oldest first; empty while `apps` is null. */
  said: Said[];
  /** When this copy was read. */
  savedAt: Ms;
}
