/*
 * What Today's rows do (BUILD.md "Writes"), and each row's state while it does it:
 *
 *   askSupplier(key, sid, askIds)   Ask: the one Ask (suppliers/ask.ts: WhatsApp inside the tap, then booked with
 *                                   its 10 s Undo); no WhatsApp: the ask sheet (decide/ask) opens instead
 *   held(key, label, kind, args)    the one-tap moves with a 10 s Undo (All same, Same, Same item, Apply, Move to …);
 *                                   the new state shows at once (shell/store.ts tap)
 *   rowState                        per row: sending · error (the refused reason, Try again) · kept (no signal)
 *
 * Nothing here works a rule out: the message is core/sourcing/prices.ts's, the rows are core/sourcing/rules.ts's.
 */
import { effect, signal } from '@preact/signals';
import { dueFor, message, share } from '../../../core/sourcing/prices.ts';
import { takesAsks } from '../../../core/sourcing/said.ts';
import type { WriteName } from '../../../core/sourcing/source.ts';
import { isSheet, nav } from '../shell/nav.ts';
import { books, kept, now, session, tap } from '../shell/store.ts';
import { askThem } from '../suppliers/ask.ts';

export interface RowState { state: 'sending' | 'error' | 'kept'; msg?: string; retry?: () => void }
export const rowState = signal<Record<string, RowState>>({});

function setRow(key: string, s: RowState | null): void {
  const next = { ...rowState.value };
  if (s) next[key] = s; else delete next[key];
  rowState.value = next;
}

/** A write kept on this phone for this supplier's ask: it is never sent twice. */
export const askKept = (sid: string): boolean => kept.value.some((k) => k.kind === 'ask' && Array.isArray(k.args) && String(k.args[0]) === sid);

// "Kept" leaves the rows once nothing waits on the phone (ui/lands.ts is the same rule for a page; LINEUP St-41).
effect(() => {
  if (kept.value.some((k) => k.state !== 'refused')) return;
  const rows = Object.entries(rowState.peek()), left = rows.filter(([, r]) => r.state !== 'kept');
  if (left.length < rows.length) rowState.value = Object.fromEntries(left);
});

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

/** Ask a supplier for every ask in their one message (and their prices due today): the one Ask (suppliers/ask.ts). No WhatsApp: the ask sheet. */
export function askSupplier(key: string, sid: string, askIds: string[]): void {
  const b = books.value;
  const s = b && b.suppliers.find((x) => x.id === sid);
  if (!b || !s) return;
  if (askKept(sid)) { setRow(key, { state: 'kept' }); return; }
  if (!takesAsks(b, sid) && (!s.whatsapp || !s.phone)) { nav.push('decide/ask', { supplier: sid }); return; }
  const asks = b.asks.filter((a) => askIds.includes(a.id));
  const prices = b.pricesAsked[sid] ? [] : dueFor(b, now.value, sid);
  const text = message(s, asks, prices, b.me.name, session.value ? session.value.shopName : '');
  askThem(b, now.value, sid, { text, ids: askIds });
}

/**
 * A one-tap move with Undo (shell/store.ts tap: its new state shows at once, Undo puts the old back).
 * All same that confirms the day's last price opens Done for today by itself (Prices p4), as Save does.
 */
export function held(_key: string, label: string, kind: WriteName, args: unknown[]): void {
  const b = books.peek(), t = now.peek();
  const before = b ? share(b, t).done : 0;
  tap(label, kind, args);
  const a = books.peek();
  if (kind === 'pricesSame' && a && before < a.perDay && share(a, t).done >= a.perDay) {
    if (isSheet.peek()) nav.replace('decide/end', { kind: 'prices' }); else nav.push('decide/end', { kind: 'prices' });
  }
}
