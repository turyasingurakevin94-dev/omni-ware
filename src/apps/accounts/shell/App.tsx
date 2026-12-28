/*
 * Accounts' frame (the canvas, BRIEF "The app shape"): the top screen (a sheet drawn over the page under it), the
 * bar Today · Owed · + · Bills · Cash book, the offline band, the sheet host and the toast host at the bottom (a
 * tap's 10 s Undo shows there, with its ring).
 *
 * One red thing per screen: the + is red, and navy on a page whose own slide is up (`quietPlus`).
 */
import { effect, signal } from '@preact/signals';
import type { JSX } from 'preact';
import { Notice } from '../../../ui/Notice.tsx';
import { SheetHost } from '../../../ui/sheet.tsx';
import { TabBar, type BarItem } from '../../../ui/TabBar.tsx';
import { toast, ToastHost } from '../../../ui/toast.tsx';
import { Loading } from './Gate.tsx';
import { barTab, isSheet, nav, screen, showTabBar, top, under, type Tab } from './nav.ts';
import { books, discard, flush, held, kept, online, phase, retry, undoHeld } from './store.ts';

const ITEMS: BarItem<Tab>[] = [
  { id: 'today', word: 'Today', icon: 'today' }, { id: 'owed', word: 'Owed', icon: 'customers' },
  { id: 'bills', word: 'Bills', icon: 'receipt' }, { id: 'cash', word: 'Cash book', icon: 'tally' },
];

/** Bills sets it while its Pay slide shows: the + is navy, the slide is the one thing to do. */
export const quietPlus = signal(false);

// A tap waiting its 10 s shows as the toast with Undo; once it has gone, its toast goes too.
let heldShown = false;
effect(() => {
  const h = held.value;
  if (h && !h.quiet) { toast.show(h.label, { undo: undoHeld, ms: Math.max(0, h.until - Date.now()), tag: 'held' }); heldShown = true; }
  else if (!h && heldShown) { toast.hide('held'); heldShown = false; }
});

/** A write the server refused after it was kept (its reason, Try again, Drop it), then the amber band: no signal, or writes kept here. */
function Bars(): JSX.Element | null {
  const no = kept.value.find((k) => k.state === 'refused'), waits = kept.value.filter((k) => k.state !== 'refused').length;
  if (online.value && !waits && !no) return null;
  return (
    <>
      {no && (
        <Notice kind="failed" action={{ label: 'Try again', on: () => { void retry(no.id); } }}>
          Not sent · {no.reason} <button type="button" class="ax-drop" onClick={() => { void discard(no.id); }}>Drop it</button>
        </Notice>
      )}
      {(!online.value || waits > 0) && (
        <Notice kind="offline" action={{ label: 'Try again', on: () => { void flush(); } }}>
          {waits ? <>Not sent yet · Kept on this phone · <b class="mono">{waits}</b></> : 'No signal · it sends when back'}
        </Notice>
      )}
    </>
  );
}

function View(p: { id: string; params: Record<string, unknown>; k: number }): JSX.Element {
  const s = screen(p.id);
  if (!s) return <main class="ow-missing">No screen “{p.id}”</main>;
  const V = s.view;
  return <V key={p.k} params={p.params as never} />;
}

export function App(): JSX.Element {
  const ph = phase.value;
  if (ph === 'starting') return <div class="ow-frame"><Loading /></div>;
  if (ph === 'login') return <div class="ow-frame"><View id="shell/sign-in" params={{}} k={0} /><SheetHost /><ToastHost above={0} /></div>;
  const t = top.value, bar = showTabBar.value, u = under.value, s = screen(t.id);
  return (
    <div class={'ow-frame' + (bar ? ' with-bar' : '') + (bar && quietPlus.value ? ' ax-quiet-plus' : '')}>
      {isSheet.value && <View id={u.id} params={u.params} k={u.key} />}
      <View id={t.id} params={t.params} k={t.key} />
      {(!s || s.bars !== false) && <div class={'ax-bars' + (bar ? ' above-bar' : '')}><Bars /></div>}
      {bar && (
        <TabBar<Tab> items={ITEMS} active={barTab.value as Tab | null} waiting={0} notPlaced={0}
          plusOff={!books.value ? 'not loaded yet' : undefined} plusLabel="Money in, out or moved"
          onTab={(x) => nav.tab(x)} onPlus={() => nav.push('plus')} />
      )}
      <SheetHost />
      {/* A toast sits at the bottom, above the tab bar (the boards), never over the head or the figures. */}
      <ToastHost bottom above={bar ? 84 : 0} />
    </div>
  );
}
