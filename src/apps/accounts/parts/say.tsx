/*
 * What a write came to, said the same in every area: it did not go (red, in the dock over its "Try again"), or it is
 * kept on this phone (amber, on the page, with Undo when it can still be taken back). And the chip on a kept row.
 *
 *   <Say bad title="Not paid. Nothing moved" sub={reason} />
 *   <KeptSay k={kept} amount="37,500" undo={…} />        <NotSent />
 */
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Kept } from '../../../core/outbox.ts';
import { cx } from '../../../ui/util.tsx';
import { Mark } from './glyph.tsx';

export function Say(p: { bad?: boolean; title: string; sub?: string; /** When it was kept: "18:06". */ at?: string; undo?: () => void }): JSX.Element {
  return (
    <div role={p.bad ? 'alert' : 'status'} class={cx('ax-say', p.bad ? 'bad' : 'kept')}>
      <Mark name={p.bad ? 'warning' : 'offline'} size={20} />
      <span><b>{p.title}</b>{p.sub && <small>{p.sub}</small>}</span>
      {p.at && <em class="mono">{p.at}</em>}
      {p.undo && <button type="button" onClick={p.undo}><Mark name="revert" size={16} />Undo</button>}
    </div>
  );
}

/** A write kept on this phone. Undo only while it never left: once it went and no answer came, it may be booked already. */
export const KeptSay = (p: { k: Kept; amount?: string; undo: () => void }): JSX.Element => (p.k.out
  ? <Say title="No answer yet" sub={`${p.amount ? `${p.amount} · ` : ''}It may be booked. Asks by itself`} />
  : <Say title="Not sent yet" sub={`${p.amount ? `${p.amount} · ` : ''}Kept on this phone`} undo={p.undo} />);

export const NotSent = (): JSX.Element => <span class="ax-chip warn"><Mark name="offline" size={13} />Not sent yet</span>;

/** Still on screen: a tap refused here says so in its own place; anywhere else, the shell's card does. */
export function useHere(): { current: boolean } {
  const here = useRef(true);
  useEffect(() => () => { here.current = false; }, []);
  return here;
}
