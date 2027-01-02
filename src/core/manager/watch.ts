/*
 * Watching the shop (spec 04-screens-manager §6): stuck orders, twins, the bill
 * that bills itself, the team's pace, who owes by age. Nobody asks for these;
 * the app spots them. One rule each.
 */
import { onPace, pace } from '../pace.ts';
import { limitsOf, stageMins, stuckIn, SUGGESTED_LIMITS } from '../stuck.ts';
import type { Cust, Day, ManagerBooks, MOrder, Ms, Person, UGX } from './types.ts';
import { noDate, oldestDays } from './credit.ts';

/** One rule with the Owner's app: src/core/stuck.ts, src/core/pace.ts. */
export { limitsOf, onPace, pace, stageMins, SUGGESTED_LIMITS };

/** Live: not delivered, not cancelled. A counter sale with its price said yes to waits on the customer's money, not on a
 * packer: nobody packs it, as the Store has it (core/store/yard.ts; LINEUP A5-7). */
export function onTheMove(b: Pick<ManagerBooks, 'orders'>): MOrder[] {
  return b.orders.filter((o) => o.stage !== 'completed' && o.stage !== 'cancelled' && !(o.counter && o.stage === 'preparing'));
}

/** Stuck: longer in its stage than the stage's limit. Oldest first. */
export const stuck = (b: Pick<ManagerBooks, 'orders' | 'shop'>, now: Ms): { o: MOrder; mins: number; limit: number; over: number }[] => stuckIn(onTheMove(b), limitsOf(b.shop), now);

/** Taken twice? (manager.html:3580–3600): two orders of one customer within 4 h, same lines or same total. */
export const TWIN_HOURS = 4;
function sig(o: MOrder): string {
  return o.lines.map((l) => `${l.name}:${l.qty}`).sort().join('|');
}
export function twins(b: Pick<ManagerBooks, 'orders'>): { keep: MOrder; drop: MOrder; same: boolean }[] {
  const by = new Map<string, MOrder[]>();
  // A bill a credit note emptied (all of it came back) is no twin: selling it again is the usual next step (LINEUP A1-10).
  b.orders.filter((o) => o.stage !== 'cancelled' && o.customerId && !(o.invoiced && o.total <= 0)).forEach((o) => {
    const k = o.customerId as string;
    by.set(k, [...(by.get(k) || []), o]);
  });
  const out: { keep: MOrder; drop: MOrder; same: boolean }[] = [];
  by.forEach((list) => {
    list.sort((x, y) => x.createdAt - y.createdAt);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], c = list[j];
        if (c.createdAt - a.createdAt > TWIN_HOURS * 3600e3) break;
        if (a.twinOk.includes(c.id) || c.twinOk.includes(a.id)) continue;
        // Each paid in full by its own money: the customer bought it twice, so both are real and nobody is asked
        // (Kevin, 1 Jan 2027: less bureaucracy; LINEUP A1-14). The question stays for a copy nobody paid for.
        if (a.total > 0 && c.total > 0 && a.paid >= a.total && c.paid >= c.total) continue;
        const same = sig(a) !== '' && sig(a) === sig(c);
        if (same || (a.total > 0 && a.total === c.total)) out.push({ keep: a, drop: c, same });
      }
    }
  });
  return out;
}

/** Bills itself 24 h after delivery: ms left, or 0 when due. */
export const BILL_AFTER_MS = 24 * 3600e3;
export function billsIn(o: Pick<MOrder, 'deliveredAt'>, now: Ms): number {
  return o.deliveredAt == null ? 0 : Math.max(0, o.deliveredAt + BILL_AFTER_MS - now);
}

/** Still to ask: a copy that can be stopped. Once both were handed over the goods left twice, so both are real and nobody
 * is asked (LINEUP C5-5). A void's evidence still reads `twins`. */
export const takenTwice = (b: Pick<ManagerBooks, 'orders'>): ReturnType<typeof twins> => twins(b).filter((t) => t.keep.stage !== 'completed' || t.drop.stage !== 'completed');

/**
 * Delivered, not yet billed, not held: they bill themselves (Orders → To bill). An order that may be
 * a twin waits on Ruth instead (Taken twice?), so it is never counted twice.
 */
export function toBillThemselves(b: Pick<ManagerBooks, 'orders'>): MOrder[] {
  const twin = new Set(takenTwice(b).map((x) => x.drop.id));
  return b.orders.filter((o) => o.stage === 'completed' && !o.invoiced && !o.heldCode && !twin.has(o.id)).sort((x, y) => (x.deliveredAt || 0) - (y.deliveredAt || 0));
}

/** "in 6 h 05 m". */
export function inWords(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  return `in ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`;
}

/** The salespeople, furthest behind first. */
export function behind(team: Person[], now: Ms): { p: Person; ahead: UGX }[] {
  return team.filter((p) => p.role === 'sales' && p.goal).map((p) => ({ p, ahead: onPace(p.sold, p.goal, now).ahead })).sort((x, y) => x.ahead - y.ahead);
}

/** The age bands of what is owed, by the oldest unpaid bill (Money p1). */
export const BANDS = [
  { key: 'u7', label: 'under 7 d', max: 7 },
  { key: 'u21', label: '8–21 d', max: 21 },
  { key: 'u30', label: '22–30 d', max: 30 },
  { key: 'o30', label: 'over 30 d', max: Infinity },
] as const;
export type BandKey = (typeof BANDS)[number]['key'];

/** The money in each band; `none`: owed with no date, in no band of days. */
export type Banded = Record<BandKey, UGX> & { none?: UGX };

export function bandOf(days: number): BandKey {
  return (BANDS.find((b) => days <= b.max) || BANDS[3]).key;
}

export function debtors(b: Pick<ManagerBooks, 'customers'>, today: Day): { c: Cust; days: number; band: BandKey; undated: boolean }[] {
  return b.customers.filter((c) => !c.qa && c.owes > 0)
    .map((c) => { const days = oldestDays(c, today); return { c, days, band: bandOf(days), undated: noDate(c) }; })
    .sort((x, y) => y.days - x.days || y.c.owes - x.c.owes);
}

export function bands(b: Pick<ManagerBooks, 'customers'>, today: Day): Banded {
  const out: Banded = { u7: 0, u21: 0, u30: 0, o30: 0 };
  debtors(b, today).forEach((d) => { if (d.undated) out.none = (out.none || 0) + d.c.owes; else out[d.band] += d.c.owes; });
  return out;
}
