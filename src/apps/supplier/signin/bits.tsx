/* What Open and the PIN share: the shop's name on navy, and asking for a new PIN. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { isOffline } from '../../../core/outbox.ts';
import { lastShopName } from '../../../core/shop-name.ts';
import type { Who } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { askNewPin, invite } from '../shell/store.ts';
import './signin.css';

export const Brand = (): JSX.Element => (
  <div class="ow-u-signin-brand"><span><Mark name="shop" size={26} /></span><div><b>{invite.value ? invite.value.shop : lastShopName()}</b><small>Supplier</small></div></div>
);

export type Asked = '' | 'asking' | 'asked' | 'offline' | 'failed';
/** Asked once: with no signal, or refused, it can be asked again. */
export function useAskPin(then?: () => void): { asked: Asked; ask: () => void } {
  const [asked, set] = useState<Asked>('');
  const ask = () => {
    if (asked === 'asking' || asked === 'asked') return;
    set('asking');
    askNewPin().then(() => { set('asked'); if (then) then(); }, (e) => set(isOffline(e) ? 'offline' : 'failed'));
  };
  return { asked, ask };
}

export function NewPin(p: { by: Who | null; asked: Asked; ask: () => void }): JSX.Element {
  const done = p.asked === 'asked', name = p.by ? p.by.name : 'The shop';
  return (
    <button type="button" class={cx('su-card ow-u-signin-new', done && 'done')} disabled={done || p.asked === 'asking'} onClick={p.ask}>
      {p.by && <Face who={p.by} size={44} />}
      <span role="status"><b>{done ? 'New PIN asked' : 'Ask for a new PIN'}</b><small>{done ? `${name} has it` : p.asked === 'offline' ? 'No signal' : p.asked === 'failed' ? 'Not sent' : `${name} sends it · WhatsApp`}</small></span>
      <Mark name={done ? 'check' : p.asked === 'asking' ? 'spin' : 'chevron-right'} size={done ? 22 : 20} stroke={done ? 3 : 2} />
    </button>
  );
}
