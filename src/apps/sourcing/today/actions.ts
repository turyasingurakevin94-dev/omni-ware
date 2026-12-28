/*
 * What Today's rows do (BUILD.md "Writes"), and each row's state while it does it:
 *
 *   askSupplier(key, sid, askIds)   Ask: WhatsApp opens with the one message (inside the tap), then the ask is
 *                                   booked (`act('ask')`); no WhatsApp: the ask sheet (decide/ask) opens instead
 *   held(key, label, kind, args)    the one-tap moves with a 10 s Undo (All same, Same, Same item, Apply, Move to …)
 *   rowState                        per row: sending · error (the refused reason, Try again) · kept (no signal)
 *   cleanLog                        Clean-up's Done list: the moves made from Today on this phone today
 *
 * Nothing here works a rule out: the message is core/sourcing/prices.ts's, the rows are core/sourcing/rules.ts's.
 */
import { effect, signal } from '@preact/signals';
import { waLink } from '../../../core/buyer/rules.ts';
import { dueFor, message } from '../../../core/sourcing/prices.ts';
import type { WriteName } from '../../../core/sourcing/source.ts';
import { whenShort } from '../../../core/time.ts';
import { toast } from '../../../ui/toast.tsx';
import { nav } from '../shell/nav.ts';
import { act, books, held as heldNow, kept, now, session, tap } from '../shell/store.ts';

export interface RowState { state: 'sending' | 'error' | 'kept'; msg?: string; retry?: () => void }
export const rowState = signal<Record<string, RowState>>({});

function setRow(key: string, s: RowState | null): void {
  const next = { ...rowState.value };
  if (s) next[key] = s; else delete next[key];
  rowState.value = next;
}

/** A write kept on this phone for this supplier's ask: it is never sent twice. */
export const askKept = (sid: string): boolean => kept.value.some((k) => k.kind === 'ask' && Array.isArray(k.args) && String(k.args[0]) === sid);

/** A write on a row: Sending… on the row, then kept (no signal), cleared (done), or the refused reason with Try again. */
export async function onRow(key: string, run: () => Promise<{ kept: boolean }>, retry: () => void): Promise<boolean> {
  setRow(key, { state: 'sending' });
  try {
    const r = await run();
    setRow(key, r.kept ? { state: 'kept' } : null);
    return !r.kept;
  } catch (e) {
    setRow(key, { state: 'error', msg: String((e as Error).message || e), retry });
    return false;
  }
}

/** Ask a supplier for every ask in their one message (and their prices due today). */
export function askSupplier(key: string, sid: string, askIds: string[]): void {
  const b = books.value;
  const s = b && b.suppliers.find((x) => x.id === sid);
  if (!b || !s) return;
  if (askKept(sid)) { setRow(key, { state: 'kept' }); return; }
  if (!s.whatsapp || !s.phone) { nav.push('decide/ask', { supplier: sid }); return; }
  const asks = b.asks.filter((a) => askIds.includes(a.id));
  const prices = b.pricesAsked[sid] ? [] : dueFor(b, now.value, sid);
  const text = message(s, asks, prices, b.me.name, session.value ? session.value.shopName : '');
  // Inside the tap, before any wait, or the phone may block it.
  if (typeof window !== 'undefined') window.open(waLink(s.phone, text), '_blank', 'noopener');
  void onRow(key, () => act('ask', sid, askIds), () => askSupplier(key, sid, askIds)).then((done) => {
    if (done) toast.show(`Asked · ${whenShort(now.value, now.value)}`, { kind: 'ok' });
  });
}

export interface CleanDone { key: string; at: number; title: string; sub: string; eye?: { who: string; word: string } }
/** Clean-up · Done: what Moses tidied from Today (the books keep no time for these; this phone does, for today). */
export const cleanLog = signal<CleanDone[]>([]);

/** Rows whose one-tap move waits its 10 s: off the list at once, back on Undo or if the books still hold them. */
export const hidden = signal<string[]>([]);
let seen: unknown = null;
effect(() => {
  const b = books.value, h = heldNow.value;
  if (b !== seen && !h && hidden.peek().length) hidden.value = [];
  seen = b;
});

/** A one-tap move with Undo: the toast shows by itself; Undo takes it back (and off the Done list). */
export function held(key: string, label: string, kind: WriteName, args: unknown[], done?: Omit<CleanDone, 'at' | 'key'>): void {
  hidden.value = [...hidden.value, key];
  if (done) cleanLog.value = [{ ...done, key, at: now.value }, ...cleanLog.value.filter((x) => x.key !== key)];
  tap(label, kind, args, () => {
    hidden.value = hidden.value.filter((k) => k !== key);
    cleanLog.value = cleanLog.value.filter((x) => x.key !== key);
  });
}
