/*
 * The shop as the owner sees it (docs/spec/04-screens-owner-data.md). Plain types only: Node runs this file as it is.
 * `Act` and `LogDay` are §1's shapes, name for name; the money is Accounts' own books, untouched.
 */
import type { AccountsBooks } from '../accounts/types.ts';
import type { Day, Ms, Stage, Tint, UGX } from '../types.ts';

export type Json = Record<string, unknown>;

/* ---- the log (§1) ---- */
export type WhyCode = 'under_cost' | 'policy' | 'first_credit' | 'late_limit' | 'money_back' | 'largest' | 'half_markup' | 'count' | 'reopened' | 'after_close' | 'rare' | 'cost_up';
export interface Name { id: string | null; name: string }
export interface ActRef { table: string | null; id: string | null; order: number | null; orderNo: string | null; customer: string | null; product: string | null; supplier: string | null; day: Day | null }

/** One thing somebody did, however many lines it wrote. */
export interface Act {
  id: string;
  at: Ms;
  day: Day;
  /** role 'auto': the shop's own runs, shown as "By itself". */
  who: Name & { role: string };
  task: string;
  /** 1 to 37 (docs/audit/owner/handover.md §1); 0: not known. */
  kind: number;
  word: string;
  title: string;
  ref: ActRef;
  before: Json | null;
  after: Json | null;
  was: string | null;
  now: string | null;
  amount: UGX | null;
  note: string | null;
  /** null: as usual. */
  why: { code: WhyCode; words: string } | null;
  /** Only to order the acts; never shown. */
  score: number;
  /** 'set': it can be put back, or set to something else, now. 'call': it can't; `instead` says why. */
  step: 'set' | 'call';
  instead: string | null;
  /** Who hears it if it is stepped in on. */
  heard: Name[];
  answered: { id: string; at: Ms; by: string; now: string } | null;
  answers: string | null;
  lines: { id: string; what: string; amount: UGX | null }[];
}
export interface LogDay { day: Day; decided: number; standsOut: number }
export interface Log { days: LogDay[]; acts: Act[] }

/* ---- the team ---- */
/** staff.role, as the shop hires. 'worker' and 'delivery' share the login role 'staff'. */
export type HireRole = 'sales' | 'store' | 'buyer' | 'delivery' | 'manager' | 'accounts' | 'sourcing' | 'worker';
export type PersonRole = HireRole | 'owner' | 'admin';
export interface Person {
  /** staff.id; 'user:<login>' for a login with no staff record. */
  id: string;
  /** The login; null: none yet. */
  userId: string | null;
  name: string;
  /** What a button and a line call them: "Ruth". */
  first: string;
  initials: string;
  tint: Tint;
  role: PersonRole;
  phone: string;
  /** Their pay, by the month, week or day (`per`); null: not set. */
  pay: UGX | null;
  per: PayPer;
  /** Off today. */
  off: boolean;
}
export type PayPer = 'monthly' | 'weekly' | 'daily';
/** A task as role_tasks grants it: `role` is the login role. */
export interface RoleTask { role: string; task: string }

/* ---- the shop's numbers and set-up ---- */
export type NumberKey = 'goal' | 'prices' | 'markup' | 'hold' | 'summary';
export type MarkupType = 'percent' | 'fixed';
export interface Markup { wholesaleType: MarkupType; wholesaleValue: number; retailType: MarkupType; retailValue: number }
export interface Numbers {
  /** The shop's own goals by month ('2026-10'). */
  goals: Record<string, UGX>;
  prices: number;
  markup: Markup | null;
  hold: { days: number; on: boolean };
  /** The hour of the evening summary, 0 to 23. */
  summary: number;
  /** Who set each last (a person's id); null: nobody has, or the log does not say. */
  setBy: Record<NumberKey, string | null>;
}
export interface Aisle { name: string; subcategories?: unknown[] }
export interface Setup {
  shopLegalName: string; shopAddress: string; shopPhone: string; shopTin: string; receiptFooter: string;
  autoPrintReceipt: boolean;
  categories: Aisle[];
  /** Mobile payments (shop_payment_providers): the live keys on or off, 'test' with test keys only, null with none yet (they are typed on the desk). */
  mobile: boolean | 'test' | null;
}

/* ---- the orders and the sales ---- */
export interface OwnerOrder {
  id: number;
  customerId: string | null;
  customer: string;
  stage: Stage;
  stageAt: Ms;
  /** Whose job it is now (a person's id): the packer or driver named on it, else the first in the stage's role. */
  holder: string | null;
  deliveredAt: Ms | null;
}
export interface Seller { id: string; sold: UGX; goal: UGX | null }
export interface Sales { sold: UGX; sellers: Seller[]; counter: UGX }
/** An item the log or the shop's list names: its cost, for the price track and Delete for good; its unit ('' when not known), for "A bag earns". */
export interface OwnerItem { id: string; name: string; aisle: string; cost: UGX | null; unit: string }

export interface OwnerBooks {
  at: Ms;
  shop: { id: string; name: string };
  /** The one signed in (a person's id). */
  me: string;
  money: AccountsBooks;
  orders: OwnerOrder[];
  /** Minutes an order may sit in each stage. */
  limits: Partial<Record<Stage, number>>;
  sales: Sales;
  /** The last 7 days; older weeks through the store's readWeek. */
  log: Log;
  people: Person[];
  tasks: RoleTask[];
  off: RoleTask[];
  numbers: Numbers;
  setup: Setup;
  items: OwnerItem[];
  /** 0203 is in. Without it some things "come with the next update". */
  ready: boolean;
}

/* ---- what the owner can say (§2) ---- */
export type PresetKey = 'priceReview' | 'digestHour' | 'shopLegalName' | 'shopAddress' | 'shopPhone' | 'shopTin' | 'receiptFooter' | 'autoPrintReceipt' | 'categories';
/** Only what changed, with the id; no id hires. */
export interface PersonIn { id?: string; name?: string; phone?: string; role?: HireRole; pay?: UGX | null; off?: boolean }
export type Say =
  /** value null: as it was. Another value has the shape of the role's own function (rules.ts valueFor). */
  | { do: 'stepIn'; actId: string; value: Json | null }
  | { do: 'setTask'; role: string; task: string; on: boolean }
  | { do: 'setNumber'; set: PresetKey; value: unknown }
  | { do: 'setMarkup'; value: Markup }
  | { do: 'setHold'; value: { days: number; on: boolean } }
  /** month: its first day. */
  | { do: 'setGoal'; month: Day; amount: UGX }
  /** Only for a shop that has its keys already. */
  | { do: 'setPayments'; on: boolean }
  /** The owner's own, as every phone and the log says it. */
  | { do: 'setMyName'; name: string }
  | { do: 'savePerson'; person: PersonIn };
export type Said = Say & { key: string };

/** delete_check's answer. */
export type DeleteKind = 'customer' | 'supplier' | 'product';
export interface DeleteCheck {
  name: string; ok: boolean; why: string | null; owes: UGX | null; goes: string[]; stays: string[];
  /** Each thing looked at: "None on the shelf" / "None on its way". */
  checks: { words: string; sub: string | null; ok: boolean }[];
  /** Who will not find it on their list any more. */
  sees: Name[];
}
