/*
 * The Supplier's frame: the top screen (a sheet drawn over the page under it), the bar Today · Prices · Money with its
 * counts, and one toast at the bottom. No +: a supplier starts nothing, the shop asks.
 *
 * The toast: what was just slid, with its 10 s of Undo and who it is for; then, once the server has it, "Denis has it".
 * An answer that did not go is drawn by its own tab; on another tab the frame says so, with Open.
 */
import { effect, untracked } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { badges, hasIt, tabOf } from '../../../core/supplier/rules.ts';
import { SheetHost } from '../../../ui/sheet.tsx';
import { toast, ToastHost } from '../../../ui/toast.tsx';
import { Pill } from '../parts/bits.tsx';
import { Mark, type MarkName } from '../parts/glyph.tsx';
import { Band } from '../parts/say.tsx';
import { barTab, isSheet, nav, screen, showTabBar, top, under, type Tab } from './nav.ts';
import { day, phase, said, undo, wentNow } from './store.ts';

const ITEMS: { id: Tab; word: string; icon: MarkName }[] = [{ id: 'today', word: 'Today', icon: 'sun' }, { id: 'prices', word: 'Prices', icon: 'tag' }, { id: 'money', word: 'Money', icon: 'wallet' }];

let shown = '';
// untracked: the toast's own signal is not one of these effects' reasons to run again (it would go round for ever).
effect(() => {
  const h = said.value.find((x) => x.state === 'held');
  untracked(() => {
    if (h && h.key !== shown) {
      if (shown) toast.hide('held');
      shown = h.key;
      toast.show(h.words, { sub: h.who, undo: () => { undo(h.key); }, tag: 'held' });
    } else if (!h && shown) { shown = ''; toast.hide('held'); }
  });
});
// Signed out: nothing of theirs stays on the screen.
effect(() => { if (phase.value === 'pin') untracked(() => toast.hide()); });
effect(() => { const w = wentNow.value; if (w) untracked(() => toast.show(w.words, { sub: hasIt(w.who) })); });

function TabBar(): JSX.Element {
  const d = day.value, n = d ? badges(d) : null, at = barTab.value;
  return (
    <nav class="su-tabs" aria-label="Main">
      {ITEMS.map((x) => {
        const on = x.id === at, c = n ? n[x.id] : 0;
        return <button type="button" key={x.id} aria-current={on ? 'page' : undefined} aria-label={c ? `${x.word}, ${c} waiting` : x.word} onClick={() => nav.tab(x.id)}><span><Mark name={x.icon} size={24} stroke={on ? 2.4 : 1.8} />{c > 0 && <i class="mono">{c}</i>}</span>{x.word}</button>;
      })}
    </nav>
  );
}

/** On another tab than its own: what did not go, and the way there. */
function Unsent(): JSX.Element | null {
  const x = said.value.find((s) => (s.state === 'refused' || s.state === 'kept') && tabOf(s.say) !== barTab.value);
  if (!x) return null;
  const no = x.state === 'refused';
  return <div class="su-unsent"><Band tone={no ? 'bad' : 'warn'} icon={no ? 'warning' : 'offline'} title={no ? 'Not sent' : 'Not sent yet'} sub={x.words}><Pill line onClick={() => nav.tab(tabOf(x.say))}>Open</Pill></Band></div>;
}

function View(p: { id: string; params: Record<string, unknown>; k: number }): JSX.Element {
  const s = screen(p.id);
  if (!s) return <main class="ow-missing">No screen “{p.id}”</main>;
  const V = s.view;
  return <V key={p.k} params={p.params as never} />;
}

/** A sheet opened: the focus goes into it, and Escape closes it. */
function useSheetKeys(): void {
  const key = top.value.key, on = isSheet.value;
  useEffect(() => {
    if (!on) return undefined;
    const box = document.querySelector<HTMLElement>('.su-over > *');
    if (box && !box.contains(document.activeElement)) { box.tabIndex = -1; box.focus({ preventScroll: true }); }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') nav.back(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [key, on]);
}

/** Signed out: the next one in lands on Today, not on the page the last one left (states 1, success). */
function useHomeOnSignOut(): void {
  const open = phase.value === 'ready', was = useRef(open);
  useEffect(() => { if (was.current && !open) nav.home(); was.current = open; }, [open]);
}

export function App(): JSX.Element {
  useSheetKeys();
  useHomeOnSignOut();
  const ph = phase.value;
  if (ph === 'starting') return <div class="ow-frame su"><main class="su-opening" aria-busy="true"><Mark name="spin" size={28} /><span class="su-sr">Opening</span></main></div>;
  if (ph !== 'ready') return <div class="ow-frame su"><View id={ph === 'open' ? 'signin/open' : 'signin/pin'} params={{}} k={0} /><SheetHost /><ToastHost bottom above={0} /></div>;
  const t = top.value, bar = showTabBar.value, u = under.value, over = isSheet.value;
  return (
    <div class={'ow-frame su' + (bar ? ' with-bar' : '')}>
      {/* The page under a sheet is only a picture: no taps, no focus, nothing read out. */}
      {over && <div inert aria-hidden="true"><View id={u.id} params={u.params} k={u.key} /></div>}
      {over ? <div class="su-over" role="dialog" aria-modal="true"><View id={t.id} params={t.params} k={t.key} /></div> : <View id={t.id} params={t.params} k={t.key} />}
      {bar && <Unsent />}
      {bar && <TabBar />}
      <SheetHost />
      <ToastHost bottom above={bar ? 72 : 0} />
    </div>
  );
}
