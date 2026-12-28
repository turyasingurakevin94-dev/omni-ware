/*
 * Nothing in this list now: one white card, a soft tick, what that means in a few words, and the way on
 * when there is one. For a filter, a day or a tab with no rows; the first-day screens keep EmptyState.
 *
 *   <Calm title="Nothing is being bought" sub="Denis has no order waiting" />
 */
import type { JSX } from 'preact';
import { Icon, type IconName } from './icons.tsx';
import './calm.css';

export function Calm(p: { title: string; sub?: string; icon?: IconName }): JSX.Element {
  return (
    <div class="ow-calm" role="status">
      <span aria-hidden="true" class="ow-calm-i"><Icon name={p.icon || 'check'} size={20} stroke={2.4} /></span>
      <b>{p.title}</b>
      {p.sub && <span class="ow-calm-s">{p.sub}</span>}
    </div>
  );
}
