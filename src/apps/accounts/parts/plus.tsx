/*
 * The + sheet's parts, used by every dock that takes money (Plus p1–p4, Owed p3, Today, Bills New bill).
 *
 *   <KindTile kind={k} on={k.id === picked} onTap={…} />      64 px (tall: 82, More opened)
 *   <AccountPicker value="cash" onChange={…} was={split} after={(a) => split[a] - amount} />   one line, was → now; a tap opens the three
 *   <DockTotal name="Fuel" sub="Ssali’s truck" value={-40000} />
 *   <Keys value={typed} onChange={setTyped} />                44 px, on navy; paper: 48 px on the page (Cash p2)
 */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Kind } from '../../../core/accounts/kinds.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type Split } from '../../../core/accounts/types.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { KIND_ICON, Mark } from './glyph.tsx';

export function KindTile(p: { kind: Kind; on?: boolean; tall?: boolean; onTap: () => void }): JSX.Element {
  const icons = KIND_ICON[p.kind.id];
  return (
    <button type="button" aria-pressed={!!p.on} class={cx('ax-kind', p.kind.group, p.on && 'on', p.tall && 'tall')} onClick={p.onTap}>
      <span class={cx('ax-kind-i', icons.length > 1 && 'pair')}>{icons.map((n) => <Mark key={n} name={n} size={n === 'arrow-right' ? 12 : 16} />)}</span>
      <span>{p.kind.word}</span>
      {p.on && <i class="ax-kind-k"><Mark name="check" size={11} stroke={3.6} /></i>}
    </button>
  );
}

export interface AccountPickerProps {
  value: Account;
  onChange: (a: Account) => void;
  /** What is in each now (hand.ts handOn split). */
  was: Split;
  /** What it comes to after this money. Left out while nothing is typed. */
  after?: (a: Account) => number;
  /** The accounts that can be picked; all three without it. */
  only?: Account[];
}

export function AccountPicker(p: AccountPickerProps): JSX.Element {
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <div role="radiogroup" aria-label="Account" class="ax-pick">
        {ACCOUNTS.filter((a) => !p.only || p.only.includes(a)).map((a) => (
          <button key={a} type="button" role="radio" aria-checked={a === p.value} class={cx('ax-pick-a', a === p.value && 'on')} onClick={() => { p.onChange(a); setOpen(false); }}>
            <i class={a} /><b>{ACCOUNT_WORD[a]}</b><span class="mono">{fig(p.was[a])}</span>{a === p.value && <Mark name="check" size={18} stroke={2.6} />}
          </button>
        ))}
      </div>
    );
  }
  const to = p.after ? p.after(p.value) : null;
  return (
    <button type="button" class="ax-pick-a" aria-label={`${ACCOUNT_WORD[p.value]}, change account`} onClick={() => setOpen(true)}>
      <i class={p.value} /><b>{ACCOUNT_WORD[p.value]}</b>
      {to == null ? <span class="mono">{fig(p.was[p.value])}</span> : <><small class="mono">{fig(p.was[p.value])}</small><Mark name="arrow-right" size={13} /><span class={cx('mono', to < 0 && 'low')}>{fig(to)}</span></>}
      <Mark name="updown" size={18} />
    </button>
  );
}

export function DockTotal(p: { /** In place of the name: the slip's photo. */ lead?: ComponentChildren; name?: string; sub?: ComponentChildren; value: number | string; tone?: 'mint' | 'amber' }): JSX.Element {
  return <div class="ax-total"><span>{p.lead}{p.name && <b>{p.name}</b>}{p.sub && <small>{p.sub}</small>}</span><strong class={cx('mono', p.tone)}>{fig(p.value)}</strong></div>;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'];
/** Digits only: '' is nothing typed. Nine digits at most (999,999,999). */
export function Keys(p: { value: string; onChange: (v: string) => void; paper?: boolean; max?: number }): JSX.Element {
  const put = (k: string) => { const v = (p.value + k).replace(/^0+(?=\d)/, ''); if (v.length <= (p.max || 9)) p.onChange(v); };
  return (
    <div class={cx('ax-keys', p.paper && 'paper')}>
      {KEYS.map((k) => <button key={k} type="button" class="mono" onClick={() => put(k)}>{k}</button>)}
      <button type="button" aria-label="Rub out" onClick={() => p.onChange(p.value.slice(0, -1))}><Mark name="backspace" size={22} /></button>
    </div>
  );
}
