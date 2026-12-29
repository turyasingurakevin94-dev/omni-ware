/*
 * What the Log's pages share: the days read when they are opened, what a page keeps while it is in the stack, the dock
 * that calls, the search field and the keypad on navy.
 *
 *   const open = useKept(p.params, 'more', false)          a signal that a decision opened over the page does not lose
 *   const read = useDays(from, to); <DaysBand read={read} />
 *   <CallDock title="Can’t be put back" value={a.instead} who={ruth} />
 *   <Pad value={typed} onChange={…} third="000" />
 */
import { signal, type Signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { hm } from '../../../core/owner/rules.ts';
import type { Person } from '../../../core/owner/types.ts';
import { addDays, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { Pill } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { Band } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { asOf, books, Covered, dayActs, loadDays, now, online } from '../shell/store.ts';

/* ---- kept while the page is in the stack ---- */
const kept = new WeakMap<Params, Map<string, Signal<unknown>>>();
export function useKept<T>(params: Params, name: string, start: T): Signal<T> {
  const m = kept.get(params) || new Map<string, Signal<unknown>>();
  kept.set(params, m);
  if (!m.has(name)) m.set(name, signal<unknown>(start));
  return m.get(name) as Signal<T>;
}

/* ---- days before the last seven ---- */
export interface Read { wait: boolean; why: string | null; again: () => void }
export function useDays(from: Day, to: Day): Read {
  const covered = useContext(Covered), [why, setWhy] = useState<string | null>(null), [turn, setTurn] = useState(0), miss: Day[] = [], today = dayOf(now.value), on = online.value;
  if (books.value) for (let d = from; d <= to && d <= today; d = addDays(d, 1)) if (!dayActs(d)) miss.push(d);
  const a = miss[0], z = miss[miss.length - 1];
  useEffect(() => {
    if (!a || covered) return undefined;
    let live = true;
    setWhy(null);
    loadDays(a, z).catch((e: unknown) => { if (live) setWhy(String((e as Error).message || e)); });
    return () => { live = false; };
  }, [a, z, turn, on, covered]);
  return { wait: !!a && !why, why: a ? why : null, again: () => setTurn(turn + 1) };
}
/** Why the days are not there: no signal, or the log did not open. */
export function DaysBand(p: { read: Read }): JSX.Element | null {
  if (!p.read.why) return null;
  if (!online.value || p.read.why === 'No signal') return <Band tone="warn" title="No signal" sub="Last 7 days on this phone"><Pill icon="retry" onClick={p.read.again}>Try again</Pill></Band>;
  return <Band tone="bad" title="Log didn’t open"><Pill icon="retry" onClick={p.read.again}>Try again</Pill></Band>;
}
export const Looking = (): JSX.Element => <div class="own-card ow-u-log-looking" role="status"><b><Mark name="spin" size={18} stroke={2.2} />Looking</b>{[170, 130].map((w) => <span key={w}><i /><i style={{ width: `${w}px` }} /></span>)}</div>;

/* ---- call ---- */
const tel = (p: Person): string => p.phone.replace(/[^\d+]/g, '');
/** What it can't be, and the one way on: who decided, by the phone itself. No number: it says so, and Add opens them in Team. */
export function CallDock(p: { title: string; value: string; who: Person | null }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null), [state, setState] = useState<'' | 'busy' | 'called'>(''), w = p.who, has = !!w && !!tel(w);
  useDockHeight(ref, true);
  return (
    <div ref={ref} class="own-dock">
      <div class="top"><div><span>{p.title}</span><b>{p.value}</b></div>{w && !has ? <Pill tone="ghost" icon="plus" onClick={() => nav.push('team/person', { id: w.id })}>Add</Pill> : w && <Face who={w} size={44} ring="navy" />}</div>
      {w && (has
        ? <a class="own-white" href={`tel:${tel(w)}`} aria-busy={state === 'busy' || undefined} onClick={() => { setState('busy'); setTimeout(() => setState('called'), 1200); }}><Mark name={state === 'busy' ? 'spin' : 'call'} size={18} />{state === 'busy' ? `Calling ${w.first}` : state === 'called' ? 'Call again' : `Call ${w.first}`}</a>
        : <button type="button" class="own-white" disabled><Mark name="call" size={18} />No number yet</button>)}
    </div>
  );
}
export const asOfWord = (): string => (asOf.value ? `As of ${hm(asOf.value)}` : '');

/* ---- typing ---- */
/** `third`: the key beside the 0: a dot, three noughts, or none. */
export function Pad(p: { value: string; onChange: (v: string) => void; third: '.' | '000' | ''; max: number }): JSX.Element {
  const put = (k: string) => {
    if (k === '.' && (p.value.includes('.') || !p.value)) return;
    const v = (p.value + k).replace(/^0+(?=\d)/, '');
    if (v.length <= p.max && !/\.\d{3}/.test(v)) p.onChange(v);
  };
  const key = (k: string) => <button type="button" key={k} class="mono" onClick={() => put(k)}>{k}</button>;
  return (
    <div class="ow-u-log-pad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key)}{p.third ? key(p.third) : <span />}{key('0')}
      <button type="button" aria-label="Rub out" onClick={() => p.onChange(p.value.slice(0, -1))}><Mark name="backspace" size={22} /></button>
    </div>
  );
}
