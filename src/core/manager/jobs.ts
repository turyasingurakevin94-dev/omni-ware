/*
 * The rules of the five jobs Kevin kept on 24 Dec 2026 (docs/canvas/manager/Added3.dc.html; spec
 * 04-screens-manager §4 D-25, D-27, D-31, D-33): a customer's details, the markups, moving an order
 * on yourself (and why the Checking gate keeps it), giving a trip, an opening balance's own figure.
 * One rule each; the screens never work one out again.
 */
import { applyRule } from '../price.ts';
import { shopPriceOf } from './price.ts';
import { askOn, held } from './team.ts';
import type { Cust, Day, ManagerBooks, MarkupAsk, MItem, MOrder, MTrip, Person, Stage, UGX } from './types.ts';
import { STAGE, STAGES } from './words.ts';

const first = (s: string): string => s.trim().split(/\s+/)[0] || s;

/* ---------------- D-25 details ---------------- */

export interface Details { name: string; phone: string; place: string }
export type DetailKey = keyof Details;
const DETAIL_WORD: Record<DetailKey, string> = { name: 'name', phone: 'phone', place: 'area' };

/** What the Save changes, in order (name, phone, area): only a field that differs; a name is never blanked. */
export function detailsChanged(c: Pick<Cust, 'name' | 'phone' | 'place'>, d: Details): DetailKey[] {
  const was: Details = { name: c.name, phone: c.phone, place: c.place };
  return (['name', 'phone', 'place'] as DetailKey[]).filter((k) => d[k].trim() !== was[k].trim() && !(k === 'name' && !d.name.trim()));
}

/** The Save's words: "Save · new phone", "Save · new name and area". */
export function detailsSave(keys: DetailKey[]): string {
  const w = keys.map((k) => DETAIL_WORD[k]);
  return `Save · new ${w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0]}`;
}

/** What the salesperson is told (tell_customer_change p_what, after "Ruth: "): "New phone 0701 266 914". */
export function detailsWhat(keys: DetailKey[], d: Details): string {
  return keys.map((k, i) => `${i ? 'new' : 'New'} ${DETAIL_WORD[k]} ${d[k].trim()}`).join(', ');
}

/* ---------------- D-33 markups ---------------- */

export interface MarkupRow {
  item: MItem; markup: number; own: boolean; changed: boolean;
  /** What it sells at; null: nothing sets its price yet. */
  sells: UGX | null;
  /** Where its price comes from: its own percent, its own amount, the shop's percent, or nothing. */
  how: 'own' | 'fixed' | 'shop' | 'none';
}

/** The items to set: a new item waiting for its markup (the queue's markup asks, P-11). */
export function toSet(b: Pick<ManagerBooks, 'asks'>, answered: string[] = []): MarkupAsk[] {
  return b.asks.filter((a): a is MarkupAsk => a.kind === 'markup' && !answered.includes(a.key));
}

/**
 * Each item with its markup now: an edit on this phone first, else its own, else the shop's (`def`,
 * itself maybe edited). An item still to set is not listed here (it is To set).
 */
export function markupRows(b: Pick<ManagerBooks, 'items' | 'asks'>, def: number, edits: Record<string, number>): MarkupRow[] {
  const setting = new Set(toSet(b).map((a) => a.productId));
  return b.items.filter((it) => !setting.has(it.id)).map((item) => {
    const e = edits[item.id], pc = e != null ? e : item.markup;
    const changed = e != null && e !== item.markup;
    if (pc != null && (pc > 0 || e != null)) return { item, markup: pc, own: true, changed, how: 'own', sells: pc > 0 ? shopPriceOf(item.cost, pc) : null };
    if (item.fixed) {
      const sells = Math.round(applyRule({ type: 'fixed', value: item.fixed.amount }, item.cost, 'wholesale', item.fixed.per) || item.cost);
      return { item, markup: Math.round((sells / item.cost - 1) * 100) / 100, own: true, changed, how: 'fixed', sells };
    }
    if (def > 0) return { item, markup: def, own: false, changed, how: 'shop', sells: shopPriceOf(item.cost, def) };
    return { item, markup: 0, own: false, changed, how: 'none', sells: item.one ?? null };
  });
}

/** A markup step: one percent, from 0 to 300% (manager.html ACT.mkstep). */
export function stepMarkup(m: number, by: 1 | -1): number {
  return Math.max(0, Math.min(3, Math.round(m * 100 + by) / 100));
}

/** The rungs on a new item (Added3 p2: 20 / 25 / 30% around the shop's). */
export const FIRST_MARKUP = 0.25;
export function rungs(def: number): number[] {
  const c = Math.round((def > 0 ? def : FIRST_MARKUP) * 100);
  return [Math.max(0, c - 5), c, c + 5].map((x) => x / 100);
}

/* ---------------- D-31 move it on ---------------- */

/** The stage after this one; null when delivered, cancelled or billed. */
export function nextStage(o: Pick<MOrder, 'stage' | 'invoiced'> & Partial<Pick<MOrder, 'lines'>>): Stage | null {
  const i = STAGES.indexOf(o.stage);
  if (o.invoiced || i < 0 || i >= STAGES.length - 1) return null;
  // Out of Checking with nothing to come from a supplier: Packing, not Buying (spec 01 §5 Q3; stage.ts stageAfter writes it so).
  if (o.stage === 'draft' && o.lines && !o.lines.some((l) => l.supplierId && l.supplierId !== '__stock__')) return 'preparing';
  return STAGES[i + 1];
}

/**
 * Why the Checking gate would keep it (0174 ow_gate_reason 'suppliers'): a supplier on the order has not
 * said yes. The first one, by its first word ("Ndeeba"), and when it was asked. The gate's other reasons
 * (a price or credit waiting) are the Manager's own asks: the order shows those, not Move it on.
 */
export function gateWaits(o: Pick<MOrder, 'stage' | 'lines' | 'stageAt'>): { supplier: string; askedAt: number } | null {
  if (o.stage !== 'draft') return null;
  const l = o.lines.find((x) => x.supplierId && x.supplierId !== '__stock__' && x.buying !== 'found');
  return l ? { supplier: first(l.supplierName || 'the supplier'), askedAt: l.askedAt || o.stageAt } : null;
}

/** Move it on is offered on a live order with a next stage and nothing waiting on the Manager. */
export function movable(b: Pick<ManagerBooks, 'asks'>, o: MOrder): boolean {
  return !!nextStage(o) && !askOn(b, o.id);
}

const DOES: Partial<Record<Stage, string>> = { draft: 'asks the suppliers', awaiting_goods: 'buys it', preparing: 'packs it', pending_delivery: 'drives it' };

/** Who holds it now, in the board's words: "Ssali drives it", with the person when they are on the team. */
export function holder(b: Pick<ManagerBooks, 'team'>, o: MOrder): { who: Person | null; text: string } | null {
  const who = o.holderId ? b.team.find((x) => x.id === o.holderId) || null : null;
  const name = who ? first(who.name) : o.stage === 'pending_delivery' && o.driver ? first(o.driver) : '';
  return name && DOES[o.stage] ? { who, text: `${name} ${DOES[o.stage]}` } : null;
}

/** "On the road · not marked delivered". */
export function notMarked(o: Pick<MOrder, 'stage'>, to: Stage): string {
  return `${STAGE[o.stage]} · not marked ${STAGE[to].toLowerCase()}`;
}

/* ---------------- D-31 give a trip ---------------- */

/** The trip a person rides next, not out yet. */
export function tripOf(b: Pick<ManagerBooks, 'trips'>, staffId: string): MTrip | null {
  return b.trips.find((t) => t.runnerId === staffId) || null;
}

/** Who may ride it (decision-rights trip.collect: Buyer, Store), in, with a phone, not the one who has it; free first. */
export function riders(b: Pick<ManagerBooks, 'team' | 'me' | 'orders' | 'trips'>, t: MTrip): { p: Person; free: boolean }[] {
  return b.team.filter((p) => (p.role === 'buyer' || p.role === 'store') && !p.off && p.userId && p.id !== t.runnerId && p.id !== b.me.id)
    .map((p) => ({ p, free: !held(b, p.id).length && !b.trips.some((x) => x.runnerId === p.id) }))
    .filter((r) => r.free);
}

/* ---------------- D-27 another amount or day ---------------- */

/** The opening balance may still be set (0148 set_opening_balance: only before they trade). */
export const mayOpen = (c: Pick<Cust, 'traded'>): boolean => !c.traded;

/** The day an opening balance may start: never after today. */
export const sinceOk = (since: Day, today: Day): boolean => /^\d{4}-\d{2}-\d{2}$/.test(since) && since <= today;
