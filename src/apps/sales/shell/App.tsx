/*
 * The app frame: the screen on top of the stack, the tab bar under the four
 * tab roots, the sheet host and the toast host. Before the tabs: sign in,
 * or "signed in as someone else" (TD10).
 */
import { WhichShop } from './WhichShop.tsx';
import type { JSX } from 'preact';
import { SheetHost } from '../../../ui/sheet.tsx';
import { TabBar } from '../../../ui/TabBar.tsx';
import { ToastHost } from '../../../ui/toast.tsx';
import { Login, SignedElsewhere } from './Gate.tsx';
import { barTab, nav, screen, showTabBar, stack, top } from './nav.ts';
import { FirstLoad } from './Loading.tsx';
import { wirePlacing } from './placing.ts';
import { drafts, phase, waitingCount, waitingWord } from './store.ts';

/** Sheets with little in them, and the pages that may stay drawn behind one: lists and records only, never a page that leaves by itself (Placed, Paid) or writes as it opens. */
const HUG = new Set(['customers/pay', 'orders/receipt']);
const UNDER = new Set(['today', 'today/to-collect', 'customers', 'customers/customer', 'orders', 'orders/order']);
const still = (e: HTMLElement | null): void => { if (e) e.inert = true; };

export function App(): JSX.Element {
  if (phase.value === 'starting') return <div class="ow-frame"><FirstLoad /></div>;
  if (phase.value === 'login') return <Login />;
  if (phase.value === 'signed-elsewhere') return <SignedElsewhere />;
  if (phase.value === 'which-shop') return <WhichShop />;
  wirePlacing();
  const t = top.value, s = screen(t.id), bar = showTabBar.value;
  const View = s ? s.view : null;
  // A short sheet is as tall as what is in it, over the page it came from (shown, never touched): no hole in the middle.
  const below = HUG.has(t.id) ? stack.value[stack.value.length - 2] : undefined, u = below && UNDER.has(below.id) ? screen(below.id) : undefined;
  const Under = u ? u.view : null;
  return (
    <div class={'ow-frame' + (bar ? ' with-bar' : '')}>
      {Under && below && <div aria-hidden="true" ref={still} class="ow-under"><Under key={below.key} params={below.params} /></div>}
      {View ? <div class={Under ? 'ow-hug' : 'ow-view'}><View key={t.key} params={t.params} /></div> : <main class="ow-missing">No screen “{t.id}”</main>}
      {bar && (
        <TabBar active={barTab.value} waiting={waitingCount.value} waitingWord={waitingWord.value} notPlaced={drafts.value.length}
          onTab={(x) => nav.tab(x)} onPlus={() => nav.push('sell')} />
      )}
      <SheetHost />
      <ToastHost above={bar ? 84 : 0} />
    </div>
  );
}
