/*
 * The shop as the Sales app sees it. Plain types only (docs/spec/07-stack.md):
 * Node runs this file as it is, so no enum, no namespace.
 *
 * These are the app's words, not the database's columns. The two data
 * sources (src/core/supabase, src/core/demo) both hand the app these shapes;
 * src/core/supabase/rows.ts is the one place a row becomes one of them.
 * Where a field comes from in the database is written beside it.
 */

/** Whole Uganda shillings (docs/spec/02-money.md §1: every money figure is whole). */
export type UGX = number;
/** A moment, in milliseconds since 1970. */
export type Ms = number;
/** A calendar day in Kampala, 'YYYY-MM-DD' (spec 02 §8 Q13). */
export type Day = string;

/** Avatar tint: identity, never state (LANGUAGE.md §1.1). 'me' is the phone's owner. */
export type Tint = 't0' | 't1' | 't2' | 't3' | 't4' | 't5' | 't6' | 'n' | 'me';

/** shop_members.role (spec 05 §1), plus 'driver' for a staff row with no login. */
export type Role = 'owner' | 'admin' | 'manager' | 'sales' | 'buyer' | 'store' | 'accounts' | 'sourcing' | 'staff' | 'driver';

/** Cash · Mobile · Bank on screen; cash_txns.account in the books. */
export type Method = 'cash' | 'momo' | 'bank';

export interface Member {
  /** The login (auth user id). A driver with no login: 'staff:<staff id>'. */
  id: string;
  /** Display name (shop_members.display_name, else staff.name). Never the email handle. */
  name: string;
  initials: string;
  role: Role;
  tint: Tint;
  /** member_presence: on now, away (and since when), or out (buying, driving). */
  presence: 'on' | 'away' | 'out' | null;
  presenceSince: Ms | null;
  /** The chat they have open, and the chat they are typing in (member_presence.conv_id, typing_at). */
  inChat: number | null;
  typingIn: number | null;
}


/** customer_debt_log: every charge and payment on a customer's balance (spec 02 §5). */
export interface DebtEntry {
  id: number;
  day: Day;
  type: 'charge' | 'payment' | 'opening' | 'adjust';
  amount: UGX;
  orderId: number | null;
  paymentId: number | null;
  note: string;
  /** A payment line that is no money: a bill voided or a credit note took it off (0229). */
  off?: string | null;
}

export interface Customer {
  id: string;
  name: string;
  initials: string;
  tint: Tint;
  phone: string;
  phone2: string;
  /** customers.location: "Ntinda". */
  place: string;
  /** Where deliveries go: "Plot 12, Ntinda Rd". */
  address: string;
  /** customers.debt, kept by the server (0169 saved_quotes_sync_debt). Below 0 is a deposit. */
  owes: UGX;
  /** customers.credit_limit; null or 0 = no limit set (the Manager decides). */
  creditLimit: UGX | null;
  termsDays: number | null;
  /** Their ordering rhythm in days ("every 10 days"); null when not known yet. */
  everyDays: number | null;
  /** Their usual: what they buy most orders. */
  usual: UsualLine[];
  debtLog: DebtEntry[];
  /** A test record (0167): kept, listed, in no figure. */
  qa: boolean;
}

export interface UsualLine {
  itemId: string;
  variantIdx: number | null;
  qty: number;
  /** How often it is in their orders, e.g. 7 of 7 ("every order"), 5 of 7. */
  seen: number;
  of: number;
}

/** The five stages (spec 01 §1a). The status column: draft, awaiting_goods, preparing, pending_delivery, completed. */
export type Stage = 'checking' | 'buying' | 'packing' | 'road' | 'delivered';

export interface StageStep {
  stage: Stage;
  at: Ms;
  /** Who moved it there, when known (member id). */
  by: string | null;
}

/** What happened to a line on its way (Buying, Packing). */
/**
 * Where a Sales line stands. Packing and goods first (packed, short, came); before them, the Buyer's word from the
 * order (cross-app round 1, SAL-1 · X-2; core/lineword.ts): waiting (asked, no answer yet), notfound (the supplier
 * said no), nosupplier (nothing on the shelf and nobody sells it yet), clientwaits (Sourcing looks); dropped: taken off.
 */
export type LineState = 'waiting' | 'came' | 'packed' | 'short' | 'dropped' | 'notfound' | 'nosupplier' | 'clientwaits';

/** The Manager's answer on a line's price (items[].priceReview, written only with price.approve), or the shop's markup's (items[].shopPriced, 0198: by '', "The shop"). */
export interface PriceReview {
  state: 'approved' | 'changed';
  price: UGX;
  was: UGX | null;
  by: string;
  byName: string;
  at: Ms;
}

export interface Line {
  lineId: number;
  itemId: string;
  variantIdx: number | null;
  name: string;
  unit: string;
  packUnit: string;
  packQty: number;
  /** Counted in its pack (1 carton): qty and the prices stay of the unit (50 pair at 1,600), as the books keep it (core/units.ts). */
  qtyIn?: 'pack';
  qty: number;
  /** The selling price each. null = "Price coming" (no shop price yet, spec 02 Q4). */
  price: UGX | null;
  /** Bought in and counted in at the yard (items[].receivedQty): on the books' shelf until the bill takes it, whatever the packing says since. */
  came?: true;
  /** The cost each (items[].price). The floor; never drawn. */
  cost: UGX | null;
  /** The shop's price each, when the line has a rule (to show "−1,000" against it). */
  shopPrice: UGX | null;
  /** What it costs went up after it was sold (items[].priceWas under items[].price). */
  costUp?: boolean;
  /** Our shelf, a supplier, or nobody yet (items[].supplierId '__stock__' / id / ''). */
  from: 'shelf' | 'supplier' | 'none';
  supplierId: string;
  /** Who set a price the Manager decides, and why (decision-rights "The price decision"). */
  priceBy: string | null;
  priceNote: 'under' | 'nomargin' | 'nocost' | null;
  priceReview: PriceReview | null;
  /** When the customer was told of the Manager's price (items[].priceToldAt). */
  priceToldAt: Ms | null;
  state: LineState | null;
  stateAt: Ms | null;
}

export interface Charge {
  id: number;
  /** "Delivery · Ntinda", "Loading". The credit charge is never one of these: see money.ts. */
  label: string;
  type: 'fixed' | 'percent';
  value: number;
}

/** A payment as it sits on an order (payload.payments[]); written only by server functions. */
export interface OrderPayment {
  id: number;
  day: Day;
  amount: UGX;
  method: Method;
  /** The cash book receipt it matches (cash_txns.id). */
  paymentId: number | null;
}

export interface Order {
  id: number;
  customerId: string | null;
  /** Who it is for, as written on the order ("Walk-in" for none). */
  client: { name: string; phone: string };
  placedAt: Ms;
  /** payload.takenBy: the salesperson's login. */
  placedBy: string | null;
  stage: Stage;
  stageAt: Ms;
  stageLog: StageStep[];
  /** Who holds it now (Ruth deciding, Denis buying, Musa packing, Ssali driving). */
  holderId: string | null;
  lines: Line[];
  charges: Charge[];
  /** payload.credit: on credit terms (the Credit charge line, money.ts). */
  credit: { pct: number; days: number } | null;
  discount: UGX;
  /** Credit notes on the bill, not voided, added up (payload.creditNotes[].amount): they come off its total (spec 02 §2). */
  credited?: UGX;
  /** What came back on them already, by the line's place on the order: no more than the rest can come back (LINEUP E-4-15). */
  backQty?: Record<number, number>;
  payments: OrderPayment[];
  /** saved_quotes.amount_paid = the sum of payments. */
  paid: UGX;
  /** Packed short and the Manager has not settled it (bill what went, or all): what the order owes is not known yet. */
  shortWaits?: boolean;
  invoiced: boolean;
  invoicedAt: Ms | null;
  voided: boolean;
  /** When and by whom (payload.voidedBy {by, at}, 0176; before it payload.voidedAt, voidedBy). */
  voidedAt: Ms | null;
  voidedBy: string | null;
  /** The Manager's answer on its credit (creditCheck.decision): release, cash first, or hold. */
  creditSaid?: 'release' | 'cash' | 'hold' | null;
  /** status 'cancelled' (0177), or a void before the invoice. */
  cancelled: boolean;
  /** A counter sale: invoiced and paid on the spot (counter_sale). */
  counter: boolean;
  /** Where it goes; null = they collect it. */
  deliverTo: string | null;
  /** Who receives it there, as Sales wrote it. */
  deliverWho?: string | null;
  /** payload.comingBack (0183, 0225): could not be delivered; home: when it was back in the yard. */
  back?: { why: string; at: Ms; home: Ms | null } | null;
  deliveredAt: Ms | null;
  /**
   * The photo at their door (or the signed delivery note), taken by the Store when it marks the delivery done:
   * a path in the private delivery-photos bucket (payload.deliveredPhoto, 0111), opened by DataSource.deliveryPhoto.
   */
  deliveredPhoto: string | null;
  /** What the customer was told it comes to, when that differs from now (#0552: told 1,750,000). */
  toldTotal: UGX | null;
  /** The WhatsApp chat it was taken from (payload.waConvId), when it was. */
  chatId: number | null;
  qa: boolean;
}

/** A receipt in the cash book (cash_txns), in what the app needs of it. */
export interface Payment {
  id: number;
  at: Ms;
  day: Day;
  amount: UGX;
  method: Method;
  customerId: string | null;
  orderId: number | null;
  /** Who took it (member id), when known. */
  by: string | null;
  /** The mobile money or bank transaction ID. */
  ref: string;
  qa: boolean;
}

export interface Item {
  id: string;
  variantIdx: number | null;
  /** Exactly as FACTS §7 spells it: "Iron sheet G28 · 3m". */
  name: string;
  aisle: string;
  unit: string;
  /** The pack it also sells by, and how many of the unit are in it (G-MAN Bow Saw: a bundle of 10); priced as that many of the unit (core/units.ts). */
  packUnit: string;
  packQty: number;
  /** The shop's price each. null = "Price coming". */
  price: UGX | null;
  /** The cost each, the floor a typed price may not go under (0171). Never drawn. null = not known. */
  cost: UGX | null;
  /** On the shelf to sell. null = not shown. */
  onShelf: number | null;
  /** None on the shelf, but it can be ordered in from a supplier. */
  orderIn: boolean;
  /** Listed today by Sourcing (Roof paint: 10:34). */
  listedAt: Ms | null;
  /** Its photo: a link into the shop's product-images bucket (products.image), or null. */
  image?: string | null;
}

/** A WhatsApp chat (wa_conversations). */
export interface Chat {
  id: number;
  waId: string;
  /** "0701 552 904". */
  phone: string;
  /** The name on their WhatsApp ("Mama Shine"). */
  profileName: string;
  customerId: string | null;
  /** The chat's salesperson (owner_user_id, 0170). null = nobody has taken it. */
  ownerId: string | null;
  ownerAt: Ms | null;
  lastInAt: Ms | null;
  lastAt: Ms | null;
  lastReadAt: Ms | null;
}

export interface Message {
  id: string;
  chatId: number;
  at: Ms;
  dir: 'in' | 'out';
  kind: 'text' | 'image' | 'audio' | 'document' | 'template' | 'catalog';
  body: string;
  /** Who sent an outgoing message (wa_messages.sent_by). */
  by: string | null;
  /** sent → delivered → read, or failed; 'kept' = on this phone, not sent yet. */
  state: 'sent' | 'delivered' | 'read' | 'failed' | 'kept' | null;
  /**
   * A picture's or file's link once known (payload.media_link; wa-send 'media' fetches it).
   * The demo has no pictures: 'aisle:<Aisle>' stands for a photo of an item from that aisle.
   */
  media?: string | null;
}

/** A team note on a chat, never sent to the customer (wa_notes, 0170). */
export interface ChatNote {
  id: string;
  chatId: number;
  at: Ms;
  by: string;
  body: string;
}

/** What happened to a chat: taken, handed (Give), moved by the Manager (wa_conv_events). */
export interface ChatEvent {
  id: string;
  chatId: number;
  at: Ms;
  kind: 'taken' | 'handed' | 'moved';
  by: string;
  to: string | null;
  note: string;
}

/** A customer's promise to pay (payment_promises). */
export interface PayPromise {
  id: number;
  customerId: string;
  on: Day;
  madeOn: Day;
  amount: UGX | null;
}

/** An item asked of Sourcing (sourcing_leads), with each time it was asked. */
export interface SourcingAsk {
  id: string;
  name: string;
  status: 'asked' | 'looking' | 'found' | 'priced' | 'listed' | 'dropped';
  createdAt: Ms;
  stageAt: Ms;
  itemId: string | null;
  requests: { at: Ms; by: string | null; customerId: string | null; qty: number; /** The sizes or colours asked for, and what the number counts, when said. */ sizes?: string[]; unit?: string }[];
  /** Suppliers asked, and when ("Katwe Fabricators Wed 14 Oct"). */
  tried: { supplier: string; at: Ms }[];
  /** A photo of what is wanted (sourcing_leads.image, 0074): a link into product-images, or null. */
  image?: string | null;
}

/** An ask to the Manager about a bill: void it, or credit a return (invoice_asks, 0123). */
export interface BillAsk {
  id: string;
  orderId: number;
  customerId: string | null;
  /** void · credit (a return): invoice_asks (0123); cancel: cancel_asks (0181), before the invoice. */
  kind: 'void' | 'credit' | 'cancel';
  amount: UGX;
  reason: string;
  /** A return's lines (invoice_asks.lines, 0123): idx is the line's place on the order, as the Manager reads it. */
  lines?: AskLine[];
  /** The asker's words (invoice_asks.note); a return from this app writes its lines here too ("Cement · Hima 50kg ×2"). */
  note?: string;
  status: 'sent' | 'accepted' | 'declined' | 'withdrawn';
  by: string;
  at: Ms;
}

/** One line of a return ask: which line (its place on the order), how many come back, at what price. */
export interface AskLine { idx: number; name: string; qty: number; price: UGX; amount: UGX }

/** An ask to Accounts to correct a payment (payment_asks, 0130), or to settle paid-over money. */
export interface PaymentAsk {
  id: string;
  paymentId: number | null;
  customerId: string | null;
  orderId: number | null;
  what: 'method' | 'amount' | 'bill' | 'day' | 'over' | 'balance';
  /** What it should be (payment_asks.want): { method, ref } · { amount } · { over, how: 'change' | 'deposit' } … */
  want: Record<string, unknown>;
  amount: UGX;
  status: 'sent' | 'done' | 'declined' | 'withdrawn';
  by: string;
  at: Ms;
}

/**
 * The salesperson's goal (manager_notes kind 'target', body {who, metric: 'sales', aim, from, to}; set by
 * the Manager, goal.set). Measured by the invoices of the orders they took (sales.html:6559 myTarget).
 */
export interface Goal {
  from: Day;
  to: Day;
  target: UGX;
}

/** The shop's settings Sales uses (app_settings.presets; spec 05 §4). */
export interface ShopSettings {
  /** presets.creditPct: the Credit charge, % of the order (FACTS: 3). */
  creditPct: number;
  /** presets.creditHold.days: the hold line (21 when unset; spec 02 Q8). */
  holdDays: number;
  /** presets.chaseAfterDays (7 when unset). */
  chaseAfterDays: number;
  /**
   * presets.services: delivery and loading fees the order can carry (core/services.ts). `per`: the
   * value is for each one on the lines sold by that unit ("bag": loading; spec 04 Q3). `kind:
   * 'delivery'` with its `area`: the delivery fee there; `mins`: its usual time from the shop. All
   * optional in presets; sales.html sets none, and then a service is a flat fee.
   */
  services: { id: string; label: string; type: 'fixed' | 'percent'; value: number; per?: string; kind?: 'delivery'; area?: string; mins?: number }[];
  shopPhone: string;
  shopAddress: string;
  /** What a printed receipt carries besides (the Owner's Shop set-up): the legal name, the TIN, the words at the foot. */
  paper?: { name: string; tin: string; footer: string };
}

/** The phone's copy of the books: everything the Sales app reads, as of `at`. */
export interface Books {
  at: Ms;
  shop: { id: string; name: string };
  settings: ShopSettings;
  /** The signed-in person. */
  me: Member;
  /** Everyone in the shop the app names (the team, the Manager, Accounts, Sourcing, the yard). */
  members: Member[];
  customers: Customer[];
  orders: Order[];
  items: Item[];
  /** The shop's aisles (products.category) and how many products each holds, the most first ("Roofing · 86 items"). */
  aisles: { name: string; count: number }[];
  payments: Payment[];
  promises: PayPromise[];
  asks: SourcingAsk[];
  billAsks: BillAsk[];
  paymentAsks: PaymentAsk[];
  goal: Goal | null;
}

/** The shop's WhatsApp, read separately (it refreshes faster: spec 06 §2). */
export interface ChatBooks {
  at: Ms;
  /** Whether the shop's number is connected (wa-send 'status'). */
  connected: boolean;
  chats: Chat[];
  /** The newest messages across all chats (enough for who is waiting and what they said). */
  recent: Message[];
}

export interface Thread {
  chatId: number;
  messages: Message[];
  notes: ChatNote[];
  events: ChatEvent[];
}

/** Who is signed in, to which shop. */
/** One shop a sign-in opens (TD28 "Which shop?"). */
export interface ShopChoice { shopId: string; name: string; role: Role; since: string | null }

export interface Session {
  userId: string;
  shopId: string;
  shopName: string;
  role: Role;
  name: string;
  /** Every shop this sign-in opens in this app, when there is more than one (TD28, SAL-019). */
  shops?: ShopChoice[];
}
