/*
 * Ask: the one wiring for every Ask (Today's rows, the ask sheet, a supplier's row and page; BRIEF
 * round 5, rule 4). WhatsApp opens inside the tap, before any wait (a phone blocks a window opened later);
 * then the ask is booked as a tap with its 10 s Undo (`tap`, shell/store.ts): its new state shows at once,
 * so the Ask pill is off at once and a second ask cannot be made. The app cannot see WhatsApp: opened = sent.
 *
 * A supplier in their own app on a phone that takes pushes (takesAsks) is asked there: nothing opens, the ask is booked
 * the same way and 0199 pushes it.
 *
 *   askThem(b, now, sid)                       their one message now (new asks + prices due)
 *   askThem(b, now, sid, { again })            Ask again: what they still owe
 *   askThem(b, now, sid, { text, ids, then })  the ask sheet: its own (edited) words; `then` books it once
 *                                                    the sheet has gone (parts/back.ts backThen)
 *
 * A row's state, one rule for every place (Suppliers.dc.html, the states row):
 *   asked     its 10 s run: "Asked · 09:12" (the toast with Undo)
 *   kept      no signal: "Not sent yet · Kept on this phone" (goes by itself)
 *   sending   on its way (the outbox has it)
 *   error     WhatsApp did not open, or the books refused it: Try again (nothing marked)
 */
import { signal } from '@preact/signals';
import { waLink } from '../../../core/buyer/rules.ts';
import { dueFor, message } from '../../../core/sourcing/prices.ts';
import { takesAsks } from '../../../core/sourcing/said.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { held, kept, session, tap } from '../shell/store.ts';
import { hm, inMessage } from './rules.ts';

export type AskState = 'sending' | 'asked' | 'kept' | 'error';

/** This phone's asks that failed, and the ones whose 10 s run, by supplier id. */
const mine = signal<Record<string, { state: 'asked' | 'error'; at: number; why: string }>>({});
const set = (sid: string, m: { state: 'asked' | 'error'; at: number; why: string } | null) => {
  const next = { ...mine.value };
  if (m) next[sid] = m; else delete next[sid];
  mine.value = next;
};

const keptAsk = (sid: string) => kept.value.find((k) => k.kind === 'ask' && Array.isArray(k.args) && String(k.args[0]) === sid) || null;
const label = (at: number) => `Asked · ${hm(at)}`;

/** The row's state now, or null (the books alone say where it stands). */
export function askState(sid: string, _askedAt?: number | null): { state: AskState; at: number; why: string } | null {
  const k = keptAsk(sid);
  if (k) return k.state === 'refused' ? { state: 'error', at: k.at, why: k.reason || 'Not sent' } : k.state === 'kept' ? { state: 'kept', at: k.at, why: '' } : { state: 'sending', at: k.at, why: '' };
  const m = mine.value[sid];
  if (!m) return null;
  if (m.state === 'error') return { state: 'error', at: m.at, why: m.why };
  const h = held.value;
  return h && h.label === label(m.at) ? { state: 'asked', at: m.at, why: '' } : null;
}

/** The message for this supplier now (new asks + prices due), and the ask ids it carries. `again`: their open asks. */
export function messageFor(b: SourcingBooks, now: number, sid: string, again: string[] = []): { text: string; ids: string[] } | null {
  const s = b.suppliers.find((x) => x.id === sid);
  if (!s) return null;
  const m = inMessage(b, now, sid);
  const fresh = m.asks.length > 0 || m.prices.length > 0;
  const asks = fresh ? m.asks : b.asks.filter((a) => again.includes(a.id));
  const prices = fresh ? m.prices : dueFor(b, now, sid);
  const shop = session.value ? session.value.shopName : '';
  return { text: message(s, asks, prices, b.me.name, shop), ids: asks.map((a) => a.id) };
}

export interface AskOpts { again?: string[]; text?: string; ids?: string[]; then?: (book: () => void) => void }

/** The words for an Ask button's label: which way it goes. */
export const how = (b: SourcingBooks, sid: string): string => (takesAsks(b, sid) ? 'in their app' : 'on WhatsApp');

/** The tap: WhatsApp opens now, inside the tap (or nothing does, for one asked in their app); then the ask is booked with its 10 s Undo. False: nothing was asked. */
export function askThem(b: SourcingBooks, now: number, sid: string, o: AskOpts = {}): boolean {
  const s = b.suppliers.find((x) => x.id === sid);
  if (!s || keptAsk(sid)) return false;
  const msg = o.text != null ? { text: o.text, ids: o.ids || [] } : messageFor(b, now, sid, o.again);
  if (!msg) return false;
  if (!takesAsks(b, sid)) try { window.open(waLink(s.phone, msg.text), '_blank', 'noopener'); } catch (_e) {
    set(sid, { state: 'error', at: now, why: 'WhatsApp did not open' });
    return false;
  }
  const book = () => {
    set(sid, { state: 'asked', at: now, why: '' });
    tap(label(now), 'ask', [sid, msg.ids], () => set(sid, null));
  };
  if (o.then) o.then(book); else book();
  return true;
}

/** Forget a row's error (Try again starts over). */
export const clearAsk = (sid: string): void => set(sid, null);
