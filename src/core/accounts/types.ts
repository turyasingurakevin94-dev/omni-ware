/*
 * The shop as Accounts sees it (docs/spec/04-screens-accounts-data.md §2). Plain types only: Node runs this
 * file as it is. Customers, orders, asks and promises are the shared shapes (src/core/types.ts), so the
 * shared rules (owing.ts, money.ts) read them as they stand; the rest is the treasurer's own.
 */
import type {
  BillAsk, Customer, Day, Member, Method, Ms, Order, PaymentAsk, PayPromise, ShopSettings, Tint, UGX,
} from '../types.ts';

export type Account = Method;
export const ACCOUNTS: Account[] = ['cash', 'momo', 'bank'];
/** The words on screen (GLOSSARY: "Mobile", never MoMo). */
export const ACCOUNT_WORD: Record<Account, string> = { cash: 'Cash', momo: 'Mobile', bank: 'Bank' };
/** One figure for each account. */
export type Split = Record<Account, UGX>;

/**
 * What a line of the cash book is. In (customers' money, D20): sale, cust, agent. Money in that is not a
 * customer's: loan, assetSold, other, ownerIn. Out: trip … ownerOut. move: between our own accounts (two lines,
 * one moveId). gap: short or over at a close or a count.
 */
export type LineKind =
  | 'sale' | 'cust' | 'agent'
  | 'loan' | 'assetSold' | 'other' | 'ownerIn'
  | 'trip' | 'bill' | 'consignor' | 'cost' | 'refund' | 'change' | 'bonus' | 'wages' | 'rent' | 'loanPay' | 'asset' | 'ownerOut'
  | 'move' | 'gap';

/** One line of the cash book (cash_txns). */
export interface BookLine {
  id: number;
  day: Day;
  at: Ms;
  account: Account;
  /** Signed: in is above 0, out below. */
  amount: UGX;
  kind: LineKind;
  /** Whose money or what it was for: "Kato Construction", "Counter sales", "Fuel". */
  who: string;
  customerId: string | null;
  supplierId: string | null;
  orderId: number | null;
  /** Who booked it (member id). */
  by: string | null;
  note: string;
  /** The mobile money or bank transaction ID. */
  ref: string;
  moveId: string | null;
  tripId: string | null;
  /** The books' own category ("Fuel"). */
  category: string;
  /** Sales in this line, when it stands for several (the demo's "6 sales"). */
  count: number;
}

/** A day of the cash book (cash_days). `counted` is there once it was closed, and stays when the day is opened again; while it is open again the next day opens on its book, not on that count (hand.ts openingOf). */
export interface CashDay {
  day: Day;
  /** Set by hand on the first day only; other days open on the day before (hand.ts openingOf). */
  opening: Split | null;
  /** What was counted: the drawer for Cash. */
  counted: Split | null;
  /** Shop cash with the Buyer at that count, beside the drawer. Null: a count from before 0197, which kept the drawer only. */
  out: UGX | null;
  closedAt: Ms | null;
  closedBy: string | null;
  /** Opened again and not closed since (0197). A day nobody ever closed can hold a count too. */
  again?: boolean;
}

/** Money to give back (refunds_due, 0197). */
export interface Refund {
  id: string;
  customerId: string | null;
  orderId: number | null;
  amount: UGX;
  why: 'voided' | 'cancelled' | 'credit note';
  dueAt: Ms;
  paidAt: Ms | null;
  account: Account | null;
}

export interface TripStop { supplierId: string | null; supplier: string; amount: UGX; orders: number[] }

/** Shop cash the Buyer asked for, holds, and brings back (buyer_handoffs trip_cash + collection_trips). */
export interface TripCash {
  /** The hand-off's id. */
  id: string;
  /** Whose hands it is in (member id). */
  who: string;
  askedAt: Ms;
  asked: UGX;
  /** Taken back by the Buyer before it was given. */
  withdrawn: boolean;
  givenAt: Ms | null;
  given: UGX;
  from: Account;
  /** The trips it paid for; empty: cash no trip used. */
  tripIds: string[];
  stops: TripStop[];
  handedInAt: Ms | null;
  countedAt: Ms | null;
  counted: UGX | null;
}

export interface BillLine { productId: string | null; name: string; qty: number; unit: string; price: UGX | null }

/** What we owe a supplier (purchase_invoices); owesUs: what they owe us. */
export interface SupplierBill {
  id: string;
  supplierId: string;
  supplier: string;
  number: string;
  day: Day;
  /** The day written on it; null: worked out from the supplier's days to pay (pay.ts dueDay). */
  due: Day | null;
  lines: BillLine[];
  total: UGX;
  paid: UGX;
  payments: { at: Ms | null; day: Day; amount: UGX; account: Account | null }[];
  deliveryId: string | null;
  owesUs: boolean;
  /** The order that raised it: it is put right there, never here. Null: recorded by hand. */
  orderId: number | null;
  recordedAt: Ms | null;
  recordedBy: string | null;
}

export type QuestionWhy = 'how_many' | 'how_much' | 'price' | 'pay_day' | 'item' | 'not_in_bank' | 'taken_off' | 'sold';
/** "Not right": what a supplier says in their app that Accounts answers (0199 supplier_questions, task bill.record). */
export interface SupplierQuestion {
  id: number;
  supplierId: string;
  about: 'bill' | 'payment' | 'left' | 'pickup';
  /** The bill's id, for a bill. */
  ref: string;
  why: QuestionWhy;
  /** "Bill 2207", "Paid", "Taken off", "Goods left with us". */
  label: string;
  /** The figure they were shown. */
  was: UGX | null;
  at: Ms;
  status: 'open' | 'corrected' | 'kept';
  answeredAt: Ms | null;
  answeredBy: string | null;
}

/** Goods the yard checked in that have no bill yet (delivery.checked), or extra goods Ruth kept. */
export interface Delivery {
  id: string;
  supplierId: string;
  at: Ms;
  /** Who counted it in (member id). */
  by: string | null;
  lines: BillLine[];
  /** Goods paid for that never came: the supplier owes us (trip.difference.decided). */
  owesUs: boolean;
  differenceId: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  initials: string;
  phone: string;
  /** Days to pay (suppliers.terms_days); null: not agreed. */
  termsDays: number | null;
  /** What they sell, in a word or two ("Cement"). */
  sells: string;
}

/** A supplier's goods left with us and sold, not paid for yet. */
export interface Consigned { supplierId: string; supplier: string; owed: UGX; due: Day | null; lines: BillLine[] }

export type DayPay = 'full' | 'half' | 'none';
export interface DayOff { day: Day; pay: DayPay }

/** One person's wage for a month (dues kind wage; staff.pay_rate). */
export interface Wage {
  personId: string;
  name: string;
  initials: string;
  tint: Tint;
  /** 'YYYY-MM'. */
  month: string;
  due: Day;
  base: UGX;
  off: DayOff[];
  paid: UGX;
  paidAt: Ms | null;
  /** The books' own figure when the pay is by the day or week; null: worked out here (wages.ts). */
  fixed: UGX | null;
}

export interface Rent { id: string; landlord: string; place: string; month: string; due: Day; amount: UGX; paid: UGX }

export interface Loan {
  id: string;
  lender: string;
  months: number;
  ratePct: number;
  startedOn: Day;
  left: UGX;
  next: { day: Day; amount: UGX } | null;
}

export interface Asset { id: string; name: string; cost: UGX; boughtOn: Day; years: number; soldOn: Day | null }

export interface Agent { id: string; name: string; initials: string; tint: Tint; phone: string }

/** A bonus an agent asked for (agent_commission_claims). */
export interface Bonus { id: string; agentId: string; month: string; amount: UGX; askedAt: Ms; paidAt: Ms | null }

/** A credit limit asked of Ruth (customer_asks). */
export interface LimitAsk {
  id: string;
  customerId: string;
  amount: UGX;
  days: number | null;
  why: string;
  status: 'sent' | 'accepted' | 'declined' | 'withdrawn';
  at: Ms;
  by: string;
  decidedAt: Ms | null;
}

/** An ask to Accounts, with who answered it and when. */
export interface AccountsAsk extends PaymentAsk { decidedAt: Ms | null; decidedBy: string | null; note: string }

/** An order, with the agent who brings its cash. */
export interface AccountsOrder extends Order {
  agentId?: string | null;
  /** The agent said the cash is coming to the counter (agent.cash.coming). */
  cashComingAt?: Ms | null;
}

/** The one record that a bill or a statement went out (mark_sent). */
export interface Sent { kind: 'bill' | 'statement'; id: string; at: Ms; by: string | null }

export interface AccountsBooks {
  at: Ms;
  shop: { id: string; name: string };
  settings: ShopSettings;
  me: Member;
  members: Member[];
  customers: Customer[];
  orders: AccountsOrder[];
  paymentAsks: AccountsAsk[];
  billAsks: BillAsk[];
  limitAsks: LimitAsk[];
  promises: PayPromise[];
  lines: BookLine[];
  days: CashDay[];
  refunds: Refund[];
  trips: TripCash[];
  suppliers: Supplier[];
  bills: SupplierBill[];
  deliveries: Delivery[];
  consigned: Consigned[];
  wages: Wage[];
  rents: Rent[];
  loans: Loan[];
  assets: Asset[];
  agents: Agent[];
  bonuses: Bonus[];
  sent: Sent[];
  /** Open, and those answered today. None before 0199. */
  questions: SupplierQuestion[];
  /**
   * The books take a key with every money write (migration 0197 is in), so a slide made with no signal can be
   * kept on the phone and sent once. Before it, a slide with no signal does not go.
   */
  keyed: boolean;
}
