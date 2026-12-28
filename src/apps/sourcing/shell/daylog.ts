/*
 * The day's moves this phone made (core/sourcing/moves.ts): a confirmed price's time and the figure it
 * replaced, a clean-up move's time. The books do not keep these, so the phone does, for today only
 * (localStorage, per person; the demo starts from its own day and keeps nothing).
 *
 *   moves               today's moves, newest first
 *   openLog(id, seed?)  at sign-in: this person's moves kept on the phone (the demo: the day's before it opened)
 *   keepMove(m)         a write was sent: its move joins the log
 *   showMove(m | null)  a tap waiting its 10 s: its move shows at once (not kept), gone on Undo
 */
import { computed, signal } from '@preact/signals';
import { movesToday, type DayMove } from '../../../core/sourcing/moves.ts';

const log = signal<DayMove[]>([]);
const front = signal<DayMove | null>(null);
/** The same move made again later (its key without its time). */
const same = (x: DayMove, y: DayMove): boolean => x.key.replace(/:\d+$/, '') === y.key.replace(/:\d+$/, '');
export const moves = computed<DayMove[]>(() => {
  const f = front.value, l = log.value;
  return f && !l.some((x) => same(x, f)) ? [f, ...l] : l;
});
let key: string | null = null;

export function showMove(m: DayMove | null): void { front.value = m; }

function save(list: DayMove[]): void {
  if (!key || typeof localStorage === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(list)); } catch (_e) { /* a full phone keeps the moves in memory */ }
}

export function openLog(userId: string, now: number, seed?: DayMove[]): void {
  if (seed) { key = null; log.value = movesToday(seed, now); return; }
  key = 'ow-sourcing-moves:' + userId;
  let list: DayMove[] = [];
  try { list = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(key)) || '[]') as DayMove[]; } catch (_e) { list = []; }
  log.value = movesToday(Array.isArray(list) ? list : [], now);
  save(log.value);
}

export function keepMove(m: DayMove | null, now: number): void {
  if (!m) return;
  log.value = movesToday([m, ...log.value.filter((x) => x.key !== m.key)], now);
  save(log.value);
}
