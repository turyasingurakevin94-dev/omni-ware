/*
 * Ask on WhatsApp, from a supplier's row (the Ask pill) or their page (the dock): 2 taps, the button then
 * WhatsApp's send (BRIEF round 5, rule 4). WhatsApp opens inside the tap, before any await; when Moses
 * comes back from it the ask is booked with a 10 s Undo (`tap`, src/apps/sourcing/shell/store.ts).
 *
 * A row's state, one rule for the list and the page (Suppliers.dc.html, the states row):
 *   sending   WhatsApp is open, or the ask is on its way (the spinner pill, "Sending…")
 *   asked     back from WhatsApp: "Asked · 09:12" (the toast with Undo)
 *   kept      no signal: "Not sent yet · Kept on this phone" (goes by itself)
 *   error     WhatsApp did not open, or the books refused it: Try again (nothing marked)
 */
import { effect, signal } from '@preact/signals';
import { waLink } from '../../../core/buyer/rules.ts';
import { dueFor, message } from '../../../core/sourcing/prices.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { held, kept, session, tap } from '../shell/store.ts';
import { hm, inMessage } from './rules.ts';

export type AskState = 'sending' | 'asked' | 'kept' | 'error';
interface Mine { state: 'open' | 'asked' | 'error'; at: number; ids: string[]; why: string; /** When its 10 s ended (sent, or on its way). */ gone?: number }

/** This phone's asks in hand, by supplier id. */
const mine = signal<Record<string, Mine>>({});
const set = (sid: string, m: Mine | null) => {
  const next = { ...mine.value };
  if (m) next[sid] = m; else delete next[sid];
  mine.value = next;
};

const keptAsk = (sid: string) => kept.value.find((k) => k.kind === 'ask' && Array.isArray(k.args) && String(k.args[0]) === sid) || null;

/** The row's state now, or null (its own default). `askedAt`: the books' newest ask of them, once it is in. */
export function askState(sid: string, askedAt: number | null): { state: AskState; at: number; why: string } | null {
  const k = keptAsk(sid);
  if (k) return k.state === 'refused' ? { state: 'error', at: k.at, why: k.reason || 'Not sent' } : k.state === 'kept' ? { state: 'kept', at: k.at, why: '' } : { state: 'sending', at: k.at, why: '' };
  const m = mine.value[sid];
  if (!m) return null;
  if (m.state === 'error') return { state: 'error', at: m.at, why: m.why };
  if (m.state === 'open') return { state: 'sending', at: m.at, why: '' };
  // Back from WhatsApp: Asked while its 10 s run; then on its way until the books have it (a refusal is kept, above).
  if (askedAt != null && askedAt >= m.at - 60000) return null;
  if (m.gone != null && Date.now() - m.gone > GONE_MS) return null;
  return { state: m.gone == null ? 'asked' : 'sending', at: m.at, why: '' };
}

/** How long a sent ask shows Sending… before the books alone say where it stands. */
const GONE_MS = 4000;
// The 10 s ended (sent, or undone): mark it, so the row waits on the books, never on this phone.
effect(() => {
  const h = held.value, ms = mine.peek();
  Object.entries(ms).forEach(([sid, m]) => {
    if (m.state === 'asked' && m.gone == null && !(h && h.label === label(m.at))) set(sid, { ...m, gone: Date.now() });
  });
});

const label = (at: number) => `Asked · ${hm(at)}`;

/** The message for this supplier now (new asks + prices due), and the ask ids it carries. `again`: their open asks. */
export function messageFor(b: SourcingBooks, now: number, sid: string, again: string[] = []): { text: string; ids: string[] } | null {
  const s = b.suppliers.find((x) => x.id === sid);
  if (!s) return null;
  const m = inMessage(b, now, sid);
  const fresh = m.asks.length > 0 || m.prices.length > 0;
  // Ask again: what they still owe (their open asks, their prices due today).
  const asks = fresh ? m.asks : b.asks.filter((a) => again.includes(a.id));
  const prices = fresh ? m.prices : dueFor(b, now, sid);
  const shop = session.value ? session.value.shopName : '';
  return { text: message(s, asks, prices, b.me.name, shop), ids: asks.map((a) => a.id) };
}

/**
 * The tap: open WhatsApp now (inside the tap), then book the ask when Moses is back from it (the page shows
 * again), or after a moment where WhatsApp opened beside the app. The demo has no WhatsApp: it books at once.
 */
export function askOnWhatsApp(b: SourcingBooks, now: number, sid: string, again: string[] = []): void {
  const s = b.suppliers.find((x) => x.id === sid), msg = messageFor(b, now, sid, again);
  if (!s || !msg) return;
  let w: Window | null = null;
  try { w = window.open(waLink(s.phone, msg.text), '_blank'); } catch (_e) { w = null; }
  if (!w) { set(sid, { state: 'error', at: now, ids: msg.ids, why: 'WhatsApp did not open' }); return; }
  set(sid, { state: 'open', at: now, ids: msg.ids, why: '' });
  let done = false;
  const back = () => {
    if (done) return;
    done = true;
    document.removeEventListener('visibilitychange', seen);
    const at = now;
    set(sid, { state: 'asked', at, ids: msg.ids, why: '' });
    tap(label(at), 'ask', [sid, msg.ids], () => set(sid, null));
  };
  let hidden = false;
  const seen = () => { if (document.visibilityState === 'hidden') hidden = true; else if (hidden) back(); };
  document.addEventListener('visibilitychange', seen);
  // WhatsApp opened beside the app (a computer, the demo): the page never hid.
  setTimeout(() => { if (!hidden) back(); }, 1200);
}

/** Forget a row's error (Try again starts over). */
export const clearAsk = (sid: string): void => set(sid, null);
