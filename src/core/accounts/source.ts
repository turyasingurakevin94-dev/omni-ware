/*
 * Where the Accounts app's data comes from. Two sources give the same shapes:
 *
 *   supabase  the shop's real books (src/core/accounts/supabase/; docs/spec/04-screens-accounts-data.md)
 *   demo      the canvas's sample day, Sat 17 Oct 2026 (src/core/accounts/demo/, day.py's own figures)
 *
 * Screens never call a source: the shell's store does (src/apps/accounts/shell/store.ts). Every write is named
 * as the contract's §1 names it. The last argument of a KEYED write is its key: one per slide or tap, made on
 * the phone, so the same write sent twice books once.
 *
 * A write that needs migration 0197 is refused by the real books with the code 'needs-0197' and a plain
 * sentence until it is in; the demo does it.
 */
import type { Day, Session, UGX } from '../types.ts';
import type { Account, AccountsBooks, BillLine, DayPay, Split } from './types.ts';

export interface TakeIn {
  customerId: string | null;
  /** One order before its bill, or null: the customer's bills. */
  orderId: number | null;
  amount: UGX;
  account: Account;
  ref: string;
  /** Bills ticked, in order (0: the opening balance); null: oldest first. */
  picks: number[] | null;
  /** More than they owe: handed back, or kept as a deposit. */
  over: 'change' | 'deposit' | null;
}

export interface CorrectIn {
  paymentId: number;
  /** The bill it is on now; null: it is on no bill yet. */
  orderId: number | null;
  amount?: UGX;
  day?: Day;
  account?: Account;
  ref?: string;
  /** The bill it goes to (0: the opening balance). */
  moveTo?: number;
  toDeposit?: boolean;
  remove?: boolean;
  /** The ask it answers: closed "Corrected" in the same write. */
  askId?: string;
}

export interface BillIn {
  supplierId: string;
  deliveryId?: string;
  differenceId?: string;
  number?: string;
  lines: BillLine[];
  total: UGX;
  due: Day | null;
  owesUs?: boolean;
  /** Their paper's photo, as keepPhoto gave it. */
  photo?: string;
}

/** A supplier's bill put right: only what changed (`i`: the line's place on it), and the question it answers. */
export interface FixBillIn { billId: string; lines: { i: number; qty?: number; price?: UGX }[]; due: Day | null; questionId: number | null }

export type PayKind = 'supplier' | 'consignor' | 'bonus' | 'rent' | 'wages' | 'loan';
/** `month` ('YYYY-MM') says which month's wage; without it, the first not paid. */
export interface PayLine { kind: PayKind; id: string; amount: UGX; account: Account; month?: string }

export type BookKind = 'cost' | 'income' | 'owner_in' | 'owner_out' | 'loan_in' | 'asset_bought' | 'asset_sold' | 'move';
export interface BookRow {
  category?: string; note?: string; lender?: string; months?: number; rate?: number;
  name?: string; years?: number; assetId?: string; photo?: string;
}

export interface AskBillIn { orderId: number; kind: 'void' | 'credit'; amount: UGX; reason: string; note: string; lines?: { idx: number; qty: number }[]; /** The ask's own id (key.ts rowId). */ id?: string }

export type WriteName =
  | 'takePayment' | 'correct' | 'keepAsk' | 'settleOver' | 'billSent' | 'giveRefund' | 'giveCash' | 'countTrip'
  | 'recordBill' | 'payBills' | 'settleAgent' | 'book' | 'dayOff' | 'closeDay' | 'openDay' | 'openingBalance'
  | 'askLimit' | 'askBill' | 'promise' | 'correctBill' | 'keepQuestion';

/** The writes of §1: the shell adds their key. The asks to Ruth keep today's writes, which take none; nor does an answer a supplier gets once. */
export const KEYED: ReadonlySet<WriteName> = new Set<WriteName>([
  'takePayment', 'correct', 'keepAsk', 'settleOver', 'billSent', 'giveRefund', 'giveCash', 'countTrip',
  'recordBill', 'payBills', 'settleAgent', 'book', 'dayOff', 'closeDay', 'openDay', 'openingBalance', 'correctBill',
]);

/** How many arguments each write has before its key: the shell fills the ones left out, so a key is never read as one. */
export const ARGS: Readonly<Record<WriteName, number>> = {
  takePayment: 1, correct: 1, keepAsk: 2, settleOver: 3, billSent: 2, giveRefund: 2, giveCash: 3, countTrip: 3, recordBill: 1, payBills: 1, settleAgent: 4, book: 5, dayOff: 3,
  closeDay: 2, openDay: 1, openingBalance: 2, askLimit: 4, askBill: 1, promise: 3, correctBill: 1, keepQuestion: 1,
};

export interface AccountsSource {
  readonly kind: 'demo' | 'supabase';
  now(): number;
  online(): boolean;

  session(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  books(): Promise<AccountsBooks>;
  /** This phone gets Accounts' pushes (push_subscriptions), the real books in the phone app only. */
  pushOn?(): Promise<{ on: boolean }>;

  /* ---- customers' money ---- */
  takePayment(a: TakeIn, key?: string): Promise<void>;
  /** One payment moved or put right; with askId, the ask closes "Corrected". */
  correct(a: CorrectIn, key?: string): Promise<void>;
  /** "Kept as it was" ("Still owed" for a bill said to be paid). */
  keepAsk(askId: string, why: string | null, key?: string): Promise<void>;
  settleOver(orderId: number, how: 'change' | 'deposit', askId: string | null, key?: string): Promise<void>;
  /** The bill (order id) or the statement (customer id) went out. */
  billSent(kind: 'bill' | 'statement', id: string, key?: string): Promise<void>;
  giveRefund(refundId: string, account: Account, key?: string): Promise<void>;

  /* ---- the Buyer's cash ---- */
  giveCash(tripCashId: string, amount: UGX, account: Account, key?: string): Promise<void>;
  /** payBack: he paid over from his own pocket; the same slide pays him. */
  countTrip(tripCashId: string, counted: UGX, payBack: boolean, key?: string): Promise<void>;

  /* ---- what we pay ---- */
  recordBill(bill: BillIn, key?: string): Promise<void>;
  /** All or none, each from its own account. */
  payBills(lines: PayLine[], key?: string): Promise<void>;
  settleAgent(agentId: string, orders: number[], account: Account, counted: UGX, key?: string): Promise<void>;
  book(kind: BookKind, amount: UGX, account: Account, to: Account | null, row: BookRow, key?: string): Promise<void>;
  dayOff(personId: string, day: Day, pay: DayPay, key?: string): Promise<void>;
  /** A bill recorded by hand put right, and the supplier told "Corrected", in one write (0202). */
  correctBill(a: FixBillIn, key?: string): Promise<void>;
  /** A supplier's question left as it is: they are told "Kept as it was" (0199). */
  keepQuestion(id: number): Promise<void>;

  /** A slip's or a bill's photo into the shop's private folder; the path goes with the write. Needs signal. */
  keepPhoto(file: Blob): Promise<string>;

  /* ---- the day ---- */
  closeDay(day: Day, counts: Split, key?: string): Promise<void>;
  openDay(day: Day, key?: string): Promise<void>;
  openingBalance(day: Day, counts: Split, key?: string): Promise<void>;

  /* ---- asks to Ruth, promises (today's writes) ---- */
  askLimit(customerId: string, amount: UGX, days: number, why: string): Promise<void>;
  askBill(a: AskBillIn): Promise<void>;
  promise(customerId: string, on: Day, amount: UGX | null): Promise<void>;
}
