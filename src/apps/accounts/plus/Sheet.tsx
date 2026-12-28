/*
 * What every face of the + shares: the sheet over the whole page, the kind's pill at its head, the navy dock, and
 * the one slide (sent once, said in a toast, kept with its figures when it fails).
 *
 *   const send = useSend(sig);                     sig: what is typed; a change takes an old failure away
 *   <Sheet label="Asset" dock={<><DockTotal …/><Keys …/><Commit send={send} lock={why} label="Pay 95,000" go={…} /></>} failed={send.failed}>
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { WriteName } from '../../../core/accounts/source.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile, type MarkName, type TileTone } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { slideNow } from '../shell/store.ts';
import './plus.css';

export interface Failed { title: string; sub: string }

export function Sheet(p: { label: string; head?: ComponentChildren; children: ComponentChildren; dock: ComponentChildren; failed?: Failed | null; zero?: boolean; class?: string }): JSX.Element {
  const foot = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null);
  useDockHeight(foot, true);
  // The last toast goes: it would lie over this slide.
  useEffect(() => { toast.hide(); if (page.current) page.current.focus(); }, []);
  return (
    <div ref={page} role="dialog" aria-modal="true" aria-label={p.label} tabIndex={-1} class={cx('ow-a-plus', p.class)}>
      {p.head}
      <div class="ow-a-plus-body">{p.children}</div>
      <div ref={foot} class="ow-dockwrap">
        {p.failed && <div role="alert" class="ow-a-plus-bad"><Icon name="warning" size={20} /><span><b>{p.failed.title}</b><small>{p.failed.sub}</small></span></div>}
        <div class={cx('ow-dock ow-a-plus-dock', p.zero && 'zero')}>{p.dock}</div>
      </div>
    </div>
  );
}

export const CloseX = (): JSX.Element => <button type="button" aria-label="Close" class="ow-a-plus-round" onClick={() => nav.back()}><Icon name="close" size={20} /></button>;

/** X and the kind's own pill: a tap on it opens every kind again. */
export function KindHead(p: { name: string; sub: string; mono?: boolean; icon: MarkName; tone: TileTone; right?: ComponentChildren }): JSX.Element {
  return (
    <div class="ow-a-plus-head">
      <CloseX />
      <button type="button" aria-label={`${p.name}, change`} class="ow-a-plus-pill" onClick={() => nav.replace('plus')}>
        <Tile what={p.icon} tone={p.tone} />
        <span><b>{p.name}</b><small class={p.mono ? 'mono' : undefined}>{p.sub}</small></span>
        <Mark name="updown" size={20} />
      </button>
      {p.right}
    </div>
  );
}

export interface Send {
  failed: Failed | null;
  go: (kind: WriteName, args: unknown[], done: string) => Promise<void>;
}

/** The slide's write. Booked: back where she was, said in a toast. No signal: back too, and the band says "Not sent yet". Refused: the reason, and everything typed stays. */
export function useSend(slot: string, sig: string): Send {
  const [bad, setBad] = useState<{ sig: string; sub: string } | null>(null), here = useRef(true);
  useEffect(() => () => { here.current = false; }, []);
  return {
    failed: bad && bad.sig === sig ? { title: 'Not booked', sub: bad.sub } : null,
    go: async (kind, args, done) => {
      setBad(null);
      try {
        const r = await slideNow(slot, kind, ...args);
        if (here.current) nav.back();
        if (!r.kept) toast.show(done);
      } catch (e) {
        const why = String((e as Error).message || '') || 'No answer';
        if (here.current) setBad({ sig, sub: why }); else toast.show(why, { kind: 'error' });
      }
    },
  };
}

/** The slide at the dock's foot: grey with what is missing, its own words, or "Try again" after a failure. */
export function Commit(p: { send: Send; lock: string | null; label: string; go: () => Promise<void> }): JSX.Element {
  return <Slide label={p.lock || (p.send.failed ? 'Try again' : p.label)} state={p.lock ? 'blocked' : 'ready'} onCommit={p.go} onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />;
}

/** Two or three ways, one picked. navy: inside the dock. */
export function Seg<T extends string | number>(p: { label: string; items: { id: T; word: string; icon?: MarkName }[]; value: T | null; onChange: (v: T) => void; navy?: boolean }): JSX.Element {
  return (
    <div role="radiogroup" aria-label={p.label} class={cx('ow-a-plus-seg', p.navy && 'navy')}>
      {p.items.map((x) => (
        <button key={x.id} type="button" role="radio" aria-checked={x.id === p.value} onClick={() => p.onChange(x.id)}>{x.icon && <Mark name={x.icon} size={17} />}{x.word}</button>
      ))}
    </div>
  );
}

/** Was → now under a name in the dock: what they owe, or what an account holds. */
export const Flow = (p: { was: string; now: string }): JSX.Element => <span class="mono ow-a-plus-flow">{p.was}<Mark name="arrow-right" size={12} stroke={2.4} /><i>{p.now}</i></span>;
