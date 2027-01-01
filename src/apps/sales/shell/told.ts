/*
 * "We could not find it" told, kept on this phone for this login. Today's Tell and the order's own Tell both write it
 * and Today reads it, so a customer told from either place is told once (LINEUP Sa-8).
 */
import { effect, signal } from '@preact/signals';
import type { Order } from '../../../core/types.ts';
import { isDemo, session } from './store.ts';

/** An order and how many lines came off it: another line off is a new thing to tell. */
export const goneKey = (o: Order): string => `${o.id}:${o.lines.filter((l) => l.state === 'dropped').length}`;

const where = () => 'ow-sales-gone:' + (session.value ? session.value.userId : '');
export const goneTold = signal<string[]>([]);
if (!isDemo) effect(() => { try { goneTold.value = JSON.parse(localStorage.getItem(where()) || '[]'); } catch (_e) { goneTold.value = []; } });

/** Marks it told; an order with no line off is left alone. The last 200 are kept. */
export function markGoneTold(o: Order): void {
  const k = goneKey(o);
  if (k.endsWith(':0') || goneTold.value.includes(k)) return;
  goneTold.value = [...goneTold.value, k].slice(-200);
  if (isDemo) return;
  try { localStorage.setItem(where(), JSON.stringify(goneTold.value)); } catch (_e) { /* storage full: kept in memory */ }
}
