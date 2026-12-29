/*
 * Today (Today.png phones 1 to 7). The tab's root is started from the shared parts: the three answers and what is worth a
 * look. Builder A: On the move, Decided, Sales, the empty states, then today/money and today/orders.
 */
import type { JSX } from 'preact';
import { actsOn, decidedSays, looksWith, meOf, moneySays, ordersSay, TOP, worthALook } from '../../../core/owner/rules.ts';
import { dayOf, greeting } from '../../../core/time.ts';
import type { ScreenDef } from '../../../ui/stack.ts';
import { Sec } from '../parts/bits.tsx';
import { Goal, Hero, Verdicts } from '../parts/hero.tsx';
import { justNow, Looks, OpenDayCard, StuckCard } from '../parts/row.tsx';
import { Empty, ShopBands } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';

function Today(): JSX.Element | null {
  const b = books.value, t = now.value;
  if (!b) return <main><Hero title={greeting(t)}><Verdicts items={['Money', 'Orders', 'Decided'].map((name) => ({ name, word: '–', sub: '–', tone: 'none' as const, on: () => undefined }))} /></Hero><div class="own-page"><ShopBands /></div></main>;
  const me = meOf(b), all = worthALook(b, t), first = all.filter((x) => x.kind !== 'act'), d = decidedSays(b, t), acts = looksWith(actsOn(b, dayOf(t)), justNow());
  return (
    <main>
      <Hero title={`${greeting(t)}, ${me ? me.first : ''}`}>
        <Goal />
        <Verdicts items={[{ name: 'Money', ...moneySays(b, t), on: () => nav.push('today/money') }, { name: 'Orders', ...ordersSay(b, t), on: () => nav.push('today/orders') }, { name: 'Decided', ...d, on: () => nav.tab('log') }]} />
      </Hero>
      <div class="own-page">
        <ShopBands />
        {all.length || acts.length ? <Sec title="Worth a look" right={all.length} on={() => nav.tab('log')} /> : <Empty icon="check" title="All as usual" sub={`${d.n} decided`} />}
        {first.map((x) => (x.kind === 'day' ? <OpenDayCard key="day" look={x} /> : x.kind === 'order' ? <StuckCard key={x.o.id} look={x} /> : null))}
        <Looks acts={acts} most={Math.max(0, TOP - first.length)} />
      </div>
    </main>
  );
}

export const screens: Record<string, ScreenDef> = { today: { view: Today } };
