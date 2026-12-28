/*
 * The day's moves this phone made (core/sourcing/moves.ts): a confirmed price's time and the figure it
 * replaced, a clean-up move's time. The books do not keep these, so the phone does, for today only
 * (localStorage, per person; the demo starts from its own day and keeps nothing).
 *
 *   moves               today's moves, newest first
 *   openLog(id, seed?)  at sign-in: this person's moves kept on the phone (the demo: the day's before it opened)
 *   keepMove(m)         a write was sent: its move joins the log
 */
import { signal } from '@preact/signals';
import { movesToday, type DayMove } from '../../../core/sourcing/moves.ts';

export const moves = signal<DayMove[]>([]);
let key: string | null = null;

function save(list: DayMove[]): void {
  if (!key || typeof localStorage === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(list)); } catch (_e) { /* a full phone keeps the moves in memory */ }
}

export function openLog(userId: string, now: number, seed?: DayMove[]): void {
  if (seed) { key = null; moves.value = movesToday(seed, now); return; }
  key = 'ow-sourcing-moves:' + userId;
  let list: DayMove[] = [];
  try { list = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(key)) || '[]') as DayMove[]; } catch (_e) { list = []; }
  moves.value = movesToday(Array.isArray(list) ? list : [], now);
  save(moves.value);
}

export function keepMove(m: DayMove | null, now: number): void {
  if (!m) return;
  moves.value = movesToday([m, ...moves.value.filter((x) => x.key !== m.key)], now);
  save(moves.value);
}
