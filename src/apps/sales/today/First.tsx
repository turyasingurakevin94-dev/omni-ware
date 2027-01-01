/*
 * TD06 · A new salesperson's first day: Get going (signed in, alerts, the first order)
 * and what the shop sells most, last month.
 */
import type { JSX } from 'preact';
import type { Books, Ms } from '../../../core/types.ts';
import { ItemSquare } from '../../../ui/ItemSquare.tsx';
import { Checklist } from '../../../ui/Empty.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { Tap } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { sellsMost } from './data.ts';
import { go } from './go.ts';
import { push } from './local.ts';

export function First(p: { b: Books; now: Ms }): JSX.Element {
  const steps = [
    { done: true, title: 'Sign in', sub: 'done today' },
    { done: !!(push.value && push.value.on), icon: 'bell' as const, title: 'Turn on alerts', sub: 'hear when a customer writes', on: () => nav.push('today/you') },
    { done: false, icon: 'person' as const, title: 'Take your first order', sub: 'pick a customer · add items · slide', on: () => go('sell') },
  ];
  const most = sellsMost(p.b, p.now), aisles = most.aisles;
  return (
    <main class="td-main">
      <div class="ow-sec"><h2>Get going</h2><span class="mono ow-sec-meta good">{`${steps.filter((s) => s.done).length} of ${steps.length}`}</span></div>
      <Checklist steps={steps} />
      {aisles.length > 0 && (
        <Tap on={() => go('sell', { aisle: aisles[0] })} class="td-most">
          <span class="td-most-t"><span>Sells most</span><span>{`the shop, ${most.when}`}</span></span>
          <span class="td-most-ic">{aisles.map((a) => <ItemSquare key={a} aisle={a} size={34} icon={20} />)}</span>
          <span aria-hidden="true" class="ow-chev"><Icon name="chevron-right" size={16} stroke={2.2} /></span>
        </Tap>
      )}
    </main>
  );
}
