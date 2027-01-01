/*
 * The Manager's words, once (docs/audit/manager/handover.md §3, the agreed words;
 * docs/audit/GLOSSARY.md). A screen never spells an ask or an answer itself: it
 * takes them from here, so the asker's app, the push and the Manager say the same.
 */
import type { AskKind, PriceMode, Stage, TeamRole } from './types.ts';

export const STAGE: Record<Stage, string> = {
  draft: 'Checking',
  awaiting_goods: 'Buying',
  preparing: 'Packing',
  pending_delivery: 'On the road',
  completed: 'Delivered',
  cancelled: 'Cancelled',
};

/** The four stages an order moves through on the Manager's tiles, then Delivered. */
export const STAGES: Stage[] = ['draft', 'awaiting_goods', 'preparing', 'pending_delivery', 'completed'];

export const ROLE: Record<TeamRole, string> = {
  sales: 'Sales', buyer: 'Buyer', store: 'Store', accounts: 'Accounts', sourcing: 'Sourcing',
  agent: 'Agent', driver: 'Driver', manager: 'Manager', owner: 'Owner',
};

/** An agent's ask for none of it, said with their name: "Peter asks to cancel". */
export const ASKS_CANCEL = 'asks to cancel';

/** The ask's title on the sheet, the row and the push (§3 "Ask word"). */
export function askWord(kind: AskKind, mode?: PriceMode | 'limit' | 'age' | 'nolimit', loss?: 'damaged' | 'lost' | 'stolen'): string {
  switch (kind) {
    case 'price': return mode === 'coming' ? 'Price coming' : mode === 'up' ? 'Price up' : 'Under the shop\'s price';
    case 'counter': return 'At the counter · under the shop\'s price';
    case 'markup': return 'A new item to price';
    case 'credit': return 'On credit?';
    case 'storecredit': return 'Not paid yet · on credit?';
    case 'limit': return 'Credit asked';
    case 'bill': return 'Can\'t bill itself';
    case 'given': return 'Can\'t bill itself · a line at 0';
    case 'short': return 'Packed short';
    case 'checkin': return 'check-in differs';
    case 'extra': return 'Not on the list · keep it?';
    case 'loss': return loss === 'lost' ? 'Lost' : loss === 'stolen' ? 'Stolen' : 'Damaged';
    case 'count': return 'A count to check';
    case 'return': return 'Return asked';
    case 'void': return 'Void asked';
    case 'cancel': return 'Cancel asked';
    case 'twins': return 'Taken twice?';
    case 'agent': return 'asks for fewer';
    case 'carton': return 'A carton for the shelf?';
  }
  return '';
}

/** The reason chip under a credit ask (§3: Over the limit · Old bill · 34 days · No limit set). */
export function creditChip(why: 'limit' | 'age' | 'nolimit', oldDays: number): string {
  if (why === 'nolimit') return 'No limit set';
  if (why === 'age') return `Old bill · ${oldDays} days`;
  return 'Over the limit';
}

/** Why the hourly run could not bill an order, by the database's code (handover M-34). */
export function heldWord(code: string, total: number): string {
  switch (code) {
    case 'OWSML': return `Only ${total.toLocaleString('en-US')} · check it`;
    case 'OWGIV': return 'A line at 0 · given away?';
    case 'OWTPC':
    case 'OWPRC': return 'Price coming';
    case 'OWSHP': return 'Packed short';
    default: return 'Open it';
  }
}

/** The answers (Manager's buttons = asker's screen = push title). */
export const ANSWER = {
  approved: 'Approved',
  priceSet: 'Price set',
  shopsPrice: 'Shop\'s price',
  markup: 'Markup',
  onCredit: 'On credit',
  cashFirst: 'Cash first',
  loadIt: 'On credit · load it',
  itStays: 'Cash first · it stays',
  cashOnly: 'Cash only',
  billIt: 'Bill it',
  givenAway: 'Given away',
  billWent: 'Bill what went',
  billAll: 'Bill it all',
  takeCheckin: 'Take the check-in',
  keepIt: 'Keep it',
  goesBack: 'It goes back',
  writtenOff: 'Written off',
  keptShelf: 'Kept on the shelf',
  countTaken: 'Count taken',
  countAgain: 'Count it again',
  creditNote: 'Credit note raised',
  keptSold: 'Kept as sold',
  voided: 'Voided',
  keptBilled: 'Kept as billed',
  refund: 'Refund',
  deposit: 'Deposit',
  cancelled: 'Cancelled',
  kept: 'Kept',
  bothReal: 'Both are real',
  agreed: 'Agreed',
  notYet: 'Not yet',
  goAhead: 'Go ahead',
  shelfOk: 'Shelf part OK',
  orderOnly: 'Order only',
  promised: 'Promised',
  nudged: 'Nudged',
} as const;

/**
 * What a button does, for the answers whose word is said once it is done (GLOSSARY "Buttons say what they do").
 * The asker, the push, the strip and the log keep the answer ("Cancelled"); only the button before the tap
 * says the act ("Cancel order"), so it is never read as a status.
 */
const DO: [answer: string, act: string][] = ([
  [ANSWER.approved, 'Approve'],
  [ANSWER.priceSet, 'Set price'],
  [ANSWER.shopsPrice, 'Use shop\'s price'],
  [ANSWER.markup, 'Set markup'],
  [ANSWER.onCredit, 'Allow credit'],
  [ANSWER.loadIt, 'Load it'],
  [ANSWER.givenAway, 'Give it away'],
  [ANSWER.writtenOff, 'Write off'],
  [ANSWER.keptShelf, 'Keep on the shelf'],
  [ANSWER.countTaken, 'Take the count'],
  [ANSWER.creditNote, 'Raise credit note'],
  [ANSWER.keptSold, 'Keep as sold'],
  [ANSWER.voided, 'Void the bill'],
  [ANSWER.keptBilled, 'Keep as billed'],
  [ANSWER.cancelled, 'Cancel order'],
  [ANSWER.kept, 'Keep order'],
  [ANSWER.agreed, 'Agree'],
  [ANSWER.promised, 'Save promise'],
  [ANSWER.shelfOk, 'OK for the shelf'],
] as [string, string][]).sort((a, b) => b[0].length - a[0].length);

/** "Cancelled · #0608" → "Cancel order · #0608"; a label with no such word stays as it is. */
export function doWord(label: string): string {
  const hit = DO.find(([a]) => label === a || label.startsWith(a + ' '));
  return hit ? hit[1] + label.slice(hit[0].length) : label;
}

/** The one reason list for a bill or order that goes (handover M-21). */
export const REASONS = ['Entered twice', 'Wrong customer', 'Wrong price', 'Damaged', 'Changed their mind', 'Something else'] as const;

/** Why a line is given away (D-10, DecideOrders p5). */
export const GIVEN_WHY = ['Sample', 'Goodwill', 'Replacement', 'Other'] as const;

/** "{names} see(s)": "Grace sees", "Musa · Grace see". */
export function whoSee(names: string[]): string {
  const n = names.filter(Boolean);
  if (!n.length) return '';
  return n.join(' · ') + (n.length === 1 ? ' sees' : ' see');
}

/** "1 h 05", "25 m", "3 h", "2 d": how long an ask has waited (the age chip). */
export function waited(fromMs: number, nowMs: number): string {
  const m = Math.max(0, Math.round((nowMs - fromMs) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return `${m} m`;
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 24) return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
  return `${Math.floor(h / 24)} d`;
}

/** "2 h 40 m": a stage clock (Orders, Stuck, Watch); from two days on, days: "139 d". */
export function inStage(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60), r = m % 60;
  if (h >= 48) return `${Math.floor(h / 24)} d`;
  return h ? `${h} h ${String(r).padStart(2, '0')} m` : `${r} m`;
}

/** A limit in minutes as the Goals page says it: 2 h · 1 d · 4 h. */
export function limitWord(mins: number): string {
  if (!mins) return 'no limit';
  if (mins % 1440 === 0) return `${mins / 1440} d`;
  if (mins % 60 === 0) return `${mins / 60} h`;
  return `${mins} m`;
}

/** "09:15": the Manager's boards write every time with two digits. */
export function hm(ms: number): string {
  const d = new Date(ms + 3 * 3600e3);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** The words on the sheets after the order (D-18 … D-22), and the few others the screens share. */
export const AFTER_WORDS = {
  nothingPaid: 'Nothing paid',
  paid: (v: string) => `${v} paid`,
  offToAsk: 'off To ask',
  offTheTrip: 'off the trip',
  nothingToUnpack: 'nothing to unpack',
  unpackIt: 'unpack it',
  backOnShelf: 'Back on the shelf',
  damaged: 'Damaged',
  offOwes: 'Off what they owe',
  cashBack: 'Cash back',
  pickMoney: 'Pick refund or deposit',
  stays: 'Stays',
  void: 'Void',
  enteredTwice: 'Entered twice',
  invoiced: 'Invoiced',
  open: 'Open',
  givenTo: (name: string) => `Given to ${name}`,
  found: 'Found',
  notFound: 'Not found',
} as const;

/**
 * The words of the five kept jobs (Added3: D-25 details, D-33 markups, D-31 move it on and give a trip,
 * D-27 another amount or day). New ones are in docs/audit/GLOSSARY.md with their source.
 */
export const JOB = {
  details: 'Details',
  change: 'Change',
  changed: (customer: string) => `${customer} changed`,
  was: 'was',
  nothingToSave: 'Nothing to save',
  markups: 'Markups',
  shopsMarkup: 'Shop\'s markup',
  shops: (p: string) => `Shop's ${p}`,
  toSet: 'To set',
  eachItem: 'Each item',
  itsOwn: 'its own',
  everyItemHasOne: 'Every item has a markup',
  noMarkup: 'No markup',
  smallOnly: 'small sales only',
  log: 'Goes in the owner\'s log',
  moveOn: 'Move it on',
  yourself: 'Yourself',
  moving: 'Moving',
  keptInChecking: 'Kept in Checking',
  waitsOnYes: (supplier: string) => `Waits on ${supplier}'s yes`,
  yes: (supplier: string) => `${supplier}'s yes`,
  billsItself: 'Bills itself 24 h after delivery',
  theTrip: 'The trip',
  whoRides: 'Who rides it',
  mayRide: 'may ride a trip',
  free: 'free',
  hasItNow: 'has it now',
  notOutYet: 'not out yet',
  nobodyFree: 'Nobody else free to ride',
  tripYours: 'A trip is yours now',
  aRound: (supplier: string) => `A round, starting at ${supplier}: open it to set off.`,
  toOne: (supplier: string) => `To ${supplier}: open it to set off.`,
  anotherAmount: 'Another amount',
  anotherDay: 'Another day',
} as const;

/** No to a credit ask changes nothing: the limit they have stays, and "Cash only" is said only of a customer with none (LINEUP Ma-19). */
export const keepsWord = (limit: number | null | undefined): string => (limit ? `Keep ${Math.round(limit).toLocaleString('en-US')}` : ANSWER.cashOnly);
