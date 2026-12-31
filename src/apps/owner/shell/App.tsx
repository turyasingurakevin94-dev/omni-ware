/*
 * The Owner's frame: the top screen (a sheet drawn over the page under it), and the bar Today · Log · Team & rules, with
 * no + and never a count: nothing waits for the owner, so nothing counts at them.
 *
 * What was just said shows where it was said (parts/row.tsx, claimed with useClaim). Said on a page they have left, the
 * frame says it over the bar: Undo with its seconds, then who heard, "Not sent yet", or "Not saved" with Try again.
 */
import { WhichShop } from '../../../ui/WhichShop.tsx';
import { effect, untracked } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { scopeOf } from '../../../core/owner/ops.ts';
import { SheetHost } from '../../../ui/sheet.tsx';
import { toast, ToastHost } from '../../../ui/toast.tsx';
import { Mark, type MarkName } from '../parts/glyph.tsx';
import { SaidBar } from '../parts/say.tsx';
import { Loading } from './Gate.tsx';
import { barTab, isSheet, nav, screen, showTabBar, top, under, type Tab } from './nav.ts';
import { claimed, Covered, openShop, phase, said, session, went } from './store.ts';

const ITEMS: { id: Tab; word: string; icon: MarkName }[] = [{ id: 'today', word: 'Today', icon: 'sun' }, { id: 'log', word: 'Log', icon: 'log' }, { id: 'team', word: 'Team & rules', icon: 'team' }];

// Signed out: nothing of the shop's stays on the screen.
effect(() => { if (phase.value === 'login') untracked(() => toast.hide()); });

function TabBar(): JSX.Element {
  const at = barTab.value;
  return (
    <nav class="own-tabs" aria-label="Main">
      {ITEMS.map((x) => <button type="button" key={x.id} aria-current={x.id === at ? 'page' : undefined} onClick={() => nav.tab(x.id)}><Mark name={x.icon} size={24} stroke={x.id === at ? 2.4 : 1.8} />{x.word}</button>)}
    </nav>
  );
}

/** What no row on this screen is saying already: the newest first. */
function Unclaimed(): JSX.Element | null {
  const free = (x: { say: Parameters<typeof scopeOf>[0] }) => !claimed.value[scopeOf(x.say)];
  const x = [...said.value].reverse().find((s) => s.state !== 'sending' && free(s)), w = went.value;
  if (x) return <div class="own-said"><SaidBar said={x} /></div>;
  return w && free(w) && !said.value.some((s) => scopeOf(s.say) === scopeOf(w.say)) ? <div class="own-said"><SaidBar said={w} went /></div> : null;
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
    const box = document.querySelector<HTMLElement>('.own-over > *');
    if (box && !box.contains(document.activeElement)) { box.tabIndex = -1; box.focus({ preventScroll: true }); }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') nav.back(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [key, on]);
}

export function App(): JSX.Element {
  useSheetKeys();
  const ph = phase.value;
  if (ph === 'starting') return <div class="ow-frame own"><Loading /></div>;
  if (ph === 'which-shop') return <WhichShop shops={(session.value && session.value.shops) || []} app="OWNER" onOpen={(id) => { void openShop(id); }} />;
  if (ph === 'login') return <div class="ow-frame own"><View id="shell/sign-in" params={{}} k={0} /></div>;
  const t = top.value, bar = showTabBar.value, u = under.value, over = isSheet.value;
  return (
    <div class={'ow-frame own' + (bar ? ' with-bar' : '')}>
      {/* The page under a sheet is only a picture: no taps, no focus, nothing read out. */}
      {over && <Covered.Provider value><div inert aria-hidden="true"><View id={u.id} params={u.params} k={u.key} /></div></Covered.Provider>}
      {over ? <div class="own-over" role="dialog" aria-modal="true"><View id={t.id} params={t.params} k={t.key} /></div> : <View id={t.id} params={t.params} k={t.key} />}
      <Unclaimed />
      {bar && <TabBar />}
      <SheetHost />
      <ToastHost bottom above={bar ? 72 : 0} />
    </div>
  );
}
