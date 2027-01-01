/*
 * The Supplier demo: the canvas's sample day in memory behind SupplierSource. What they say changes it as the server
 * would (../ahead.ts), after a short wait so "Sending" is seen; a key sent twice does nothing the second time.
 *
 *   ?demo&state=<name>       one of STATES below: a phone of the boards, or one of the small faces beside them
 *   &offline=1               no signal: answers are kept on the phone ("Not sent yet")
 *   &refuse=1                the server fails: "Not sent", the answer kept, Try again · &refuse=gone|changed|moved|decided
 *   &push=<kind>&answer=<id> taps that push, or one of its buttons (shell/native.ts)
 */
import { dataError } from '../../datasource.ts';
import { ahead } from '../ahead.ts';
import { pinError, type SupplierSource } from '../source.ts';
import type { Invite, RefusedCode, Said, SupplierDay } from '../types.ts';
import { blank, katwe, moment, owino, settle } from './day.ts';
import * as F from './facts.ts';

const { SAT, MON, PAY, iso } = F, WRITE_MS = 250;

export interface DemoState {
  /** The board's phone, or the panel beside it. */
  board: string;
  day: () => SupplierDay;
  /** The page it opens on, with what is already typed there. */
  opens?: { id: string; params?: Record<string, string | number | boolean> };
  signedOut?: 'link' | 'old' | 'pin' | 'none';
}
const change = (d: SupplierDay, f: (x: SupplierDay) => void): SupplierDay => { f(d); return settle(d); };
const S = (board: string, day: () => SupplierDay, opens?: DemoState['opens'], signedOut?: DemoState['signedOut']): DemoState => ({ board, day, opens, signedOut });

export const STATES: Record<string, DemoState> = {
  // Today, phones 1 to 7
  open: S('Today 1', () => moment(SAT, '08:40'), undefined, 'link'),
  pin: S('Today 2', () => moment(SAT, '08:41'), undefined, 'pin'),
  ask: S('Today 3', () => moment(SAT, '09:06')),
  differs: S('Today 4', () => moment(SAT, '09:16'), { id: 'today/change', params: { item: F.RIDGE.id, price: F.RIDGE_NEW } }),
  coming: S('Today 5', () => moment(SAT, '11:50'), { id: 'today/pickup', params: { ready: F.PICK.ready } }),
  where: S('Today 6', () => moment(SAT, '14:56'), { id: 'today/pickup' }),
  clear: S('Today 7', () => moment(SAT, '17:10')),
  // Prices, phones 1 to 4
  prices: S('Prices 1', () => moment(MON, '09:21'), { id: 'prices' }),
  changed: S('Prices 2', () => moment(MON, '09:22'), { id: 'prices/ask', params: { priceId: 12, price: F.GUTTER_NEW } }),
  item: S('Prices 3', () => moment(SAT, '10:23'), { id: 'prices/item', params: { ref: 'item-1', price: F.ITEM.price } }),
  offer: S('Prices 4 · Offer an item', () => moment(MON, '09:40'), { id: 'prices/offer' }),
  offered: S('Prices 4 · An offer that waits', () => change(moment(MON, '09:40'), (d) => { d.waiting.push({ kind: 'offer', with: F.MOSES, item: { id: 'offer:81', name: 'Paint brush 4 inch', unit: 'Ctn' }, price: 70000, more: [{ from: 10, price: 64000 }], at: iso(MON, '09:31'),
    edit: { tiers: [{ minQty: 24, price: 2917 }, { minQty: 240, price: 2667 }], unit: 'Pcs', packUnit: 'Ctn', packQty: 24 } }, { kind: 'offer', with: F.MOSES, item: { id: 'offer:82', name: 'Garden hose', unit: 'Roll' }, price: 25000, sizes: 2, at: iso(MON, '09:30'),
    edit: { tiers: [], unit: 'Roll', packUnit: '', packQty: 0, sizes: ['15 m', '30 m'], sizeTiers: [[{ minQty: 1, price: 25000 }], [{ minQty: 1, price: 45000 }, { minQty: 10, price: 42000 }]], sizePacks: [{ unit: 'Roll', packUnit: '', packQty: 0 }, { unit: 'Roll', packUnit: '', packQty: 0 }] } }); }), { id: 'prices' }),
  list: S('Prices 4', () => moment(MON, '09:40'), { id: 'prices' }),
  // Money, phones 1 to 4
  money: S('Money 1', () => moment(SAT, '15:00'), { id: 'money' }),
  bill: S('Money 2', () => moment(SAT, '15:01'), { id: 'money/bill', params: { id: 2207 } }),
  paid: S('Money 3', () => moment(PAY, '10:20'), { id: 'money/paid', params: { id: 'pay-2207' } }),
  left: S('Money 4', katwe, { id: 'money' }),
  // The small faces beside the phones
  old: S('Today 1 · disabled', () => moment(SAT, '08:40'), undefined, 'old'),
  nolink: S('Today 1 · empty', () => moment(SAT, '08:40'), undefined, 'none'),
  again: S('Today 3 · Asked again', () => change(moment(SAT, '09:16'), (d) => { if (d.ask) d.ask.again = true; d.now = iso(SAT, '09:35'); })),
  notneeded: S('Today 3 · Not needed', () => change(moment(SAT, '09:09'), (d) => { if (d.ask) d.ask = { ...d.ask, ref: 'ask-2', lines: d.ask.lines.slice(0, 1) }; d.notices.push({ kind: 'not_needed', item: F.RIDGE, at: iso(SAT, '09:08') }); })),
  busy: S('Today · a day of many sales', () => change(moment(SAT, '09:06'), (d) => {
    const H = { id: 'P9', name: 'Garden hose 30 m', unit: 'Roll' };
    d.done = [...[9, 22, 15, 2, 2, 5, 1, 1, 2, 1, 1, 11, 10].map((q, i) => ({ pickupId: `s-${i}`, item: H, qty: q, of: i === 3 ? 3 : q, amount: q * 45000, how: 'Cash' })), { pickupId: 's-12', item: F.RIDGE, qty: 4, of: 4, amount: 96000, how: 'Later' }];
    d.waiting.push({ kind: 'offer', with: F.MOSES, item: { id: 'offer:81', name: 'Paint brush 4 inch', unit: 'Ctn' }, price: 60000, at: iso(SAT, '08:31') });
  })),
  answered: S('Today 3 · success', () => moment(SAT, '09:20')),
  nottoday: S('Today 5 · Not today', () => change(moment(SAT, '11:40'), (d) => { d.ask = null; d.notices.push({ kind: 'not_today', item: F.G28, qty: F.PICK.asked, day: MON, at: iso(SAT, '11:40') }); })),
  goesback: S('Today 6 · Goes back to you', () => change(moment(SAT, '17:10'), (d) => { d.notices.push({ kind: 'goes_back', item: F.RIDGE, qty: 2, at: iso(SAT, '17:05') }); })),
  corrected: S('Money 2 · Corrected', () => change(moment(SAT, '16:00'), (d) => {
    const b = d.money.bills[0], was = b.total;
    b.lines[0].qty = 72; if (b.came) b.came.qty = 72; b.total = b.balance = 72 * b.lines[0].price;
    b.question = { id: 1, with: F.ESTHER, why: 'how_many', at: iso(SAT, '15:01'), answer: 'corrected', was, now: b.total };
  }), { id: 'money/bill', params: { id: 2207 } }),
  keptasitwas: S('Money 2 · Kept as it was', () => change(moment(SAT, '16:00'), (d) => { d.money.bills[0].question = { id: 1, with: F.ESTHER, why: 'how_many', at: iso(SAT, '15:01'), answer: 'kept' }; }), { id: 'money/bill', params: { id: 2207 } }),
  taken: S('Money 1 · Taken off', owino, { id: 'money' }),
  commission: S('Money 1 · Commission', () => change(moment(SAT, '15:00'), (d) => { d.money.commission = [{ month: '2026-09', amount: 20000 }]; }), { id: 'money' }),
  late: S('Money 1 · Late', () => moment(F.LATE, '09:00'), { id: 'money' }),
  zero: S('Money 2 · empty', () => moment(PAY, '10:30'), { id: 'money' }),
  empty: S('A new supplier: every empty state', () => blank(F.ME, SAT, '09:00')),
};
/** The 15 phones of the three boards, in order. */
export const PHONES = ['open', 'pin', 'ask', 'differs', 'coming', 'where', 'clear', 'prices', 'changed', 'item', 'list', 'money', 'bill', 'paid', 'left'];

const WORDS: Record<RefusedCode, string> = { gone: 'Denis does not need it now', changed: 'Denis changed it. Look again', moved: 'Denis has set off', decided: 'Moses has decided' };

/** What the server says no to: the ask is not the one that was shown, or it is closed (S10). */
function refusal(d: SupplierDay, s: Said): RefusedCode | null {
  if (s.kind === 'answer') return !d.ask ? (d.pickup ? 'moved' : 'gone') : d.ask.ref !== s.ref ? 'changed' : null;
  if (s.kind === 'prices') return !d.priceAsk ? 'gone' : d.priceAsk.ref !== s.ref ? 'changed' : null;
  if (s.kind === 'item') return d.itemAsks.some((a) => a.ref === s.ref) ? null : 'gone';
  return s.kind === 'ready' && (!d.pickup || d.pickup.id !== s.pickupId || !!d.pickup.steps.collected) ? 'gone' : null;
}

export interface SupplierDemo extends SupplierSource {
  shop: string;
  readonly state: string;
  readonly opens: DemoState['opens'] | null;
  /** How often each key reached the server, for tests. */
  readonly got: Map<string, number>;
}

export function supplierDemo(search: string = '?demo', opts: { instant?: boolean } = {}): SupplierDemo {
  const q = new URLSearchParams(search), name = q.get('state') || 'ask', st = STATES[name] || STATES.ask;
  const offline = q.get('offline') === '1', refuse = q.get('refuse'), t0 = Date.now();
  let d = st.day(), out = st.signedOut || null, tries = 5;
  const start = Date.parse(d.now), got = new Map<string, number>();
  const now = (): number => (opts.instant ? start : start + (Date.now() - t0)), me = { shopId: 'demo', name: d.me.name };
  const wait = (): Promise<void> => (opts.instant ? Promise.resolve() : new Promise((r) => { setTimeout(r, WRITE_MS); }));
  const signal = async (): Promise<void> => { await wait(); if (offline) throw dataError('offline', 'No signal'); };
  const invite = (): Invite => ({ name: F.ME, phoneMasked: F.PHONE_MASKED, shop: F.SHOP.name, by: F.MOSES, buyer: F.DENIS, ...(out === 'old' ? { old: true } : {}) });

  return {
    kind: 'demo', shop: F.SHOP.name, state: STATES[name] ? name : 'ask', opens: st.opens || null, got,
    now, online: () => !offline,
    session: async () => (out ? null : me),
    code: () => (out === 'link' || out === 'old' ? 'demo-invite-code-1' : null),
    who: async () => invite(),
    open: async () => { await signal(); if (refuse) throw dataError('refused', 'It did not open'); out = null; return me; },
    phone: () => (!out || out === 'pin' ? F.PHONE_MASKED : ''),
    known: () => (out === 'pin' ? { name: F.ME, by: F.MOSES } : null),
    // 1234 opens it; any other is wrong, five times.
    signIn: async (_phone, pin) => {
      await signal();
      if (tries <= 0) throw pinError('locked', 'PIN locked', 0);
      if (pin !== '1234') { tries -= 1; throw tries ? pinError('wrong', 'Wrong PIN', tries) : pinError('locked', 'PIN locked', 0); }
      out = null;
      return me;
    },
    askPin: signal,
    signOut: async () => { out = 'pin'; },
    kept: () => null,
    day: async () => structuredClone(d),
    say: async (s) => {
      await signal();
      got.set(s.key, (got.get(s.key) || 0) + 1);
      if ((got.get(s.key) || 0) > 1 && !refuse) return structuredClone(d);
      if (refuse && refuse in WORDS) throw dataError('refused', WORDS[refuse as RefusedCode], refuse);
      if (refuse) throw dataError('refused', 'It did not go. Try again');
      const no = refusal(d, s);
      if (no) throw dataError('refused', WORDS[no], no);
      const { key: _key, ...say } = s;
      d = ahead(d, say, now());
      return structuredClone(d);
    },
    photo: async (b) => { await signal(); if (refuse) throw dataError('refused', 'The photo did not go. Try again'); return URL.createObjectURL(b); },
    subscribe: async () => undefined,
    unsubscribe: async () => undefined,
  };
}
