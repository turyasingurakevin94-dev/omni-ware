/*
 * An asset bought (Plus p4: what it is, how long it lasts, what it costs) and one sold (which, and the price).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn } from '../../../core/accounts/hand.ts';
import { yearly } from '../../../core/accounts/kinds.ts';
import { ACCOUNT_WORD, type Account, type AccountsBooks } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import { dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { PhotoPick } from '../parts/photo.tsx';
import { AccountPicker, DockTotal } from '../parts/plus.tsx';
import { books, now } from '../shell/store.ts';
import { Commit, KindHead, Seg, Sheet, useSend } from './Sheet.tsx';

const YEARS = [3, 5, 10];

function Buy(p: { b: AccountsBooks }): JSX.Element {
  const day = dayOf(now.value), split = handOn(p.b, day).split;
  const [name, setName] = useState(''), [years, setYears] = useState(5), [typed, setTyped] = useState(''), [account, setAccount] = useState<Account>('cash'), [photo, setPhoto] = useState('');
  const amount = Number(typed) || 0, what = name.trim(), send = useSend('plus:asset', JSON.stringify([what, years, amount, account, photo]));
  const lock = !what ? 'What is it?' : !amount ? 'Type the amount' : amount > split[account] ? `${ACCOUNT_WORD[account]} has only ${money(split[account])}` : null;
  return (
    <Sheet label="Asset bought" failed={send.failed} zero={!amount} class="asset" head={<KindHead name="Asset" sub="Out" icon="box" tone="warn" />} dock={(
      <>
        <DockTotal name="Cost" value={amount ? -amount : 0} type={{ label: 'Amount', value: typed, onChange: setTyped }} />
        <AccountPicker value={account} onChange={setAccount} was={split} after={amount ? (a) => split[a] - amount : undefined} />
        <Commit send={send} lock={lock} label={`Pay ${money(amount)}`} go={() => send.go('book', ['asset_bought', amount, account, null, { category: 'Equipment purchase', name: what, years, ...(photo ? { photo } : {}) }], `${what} · ${money(amount)}`)} />
      </>
    )}>
      <div class="ax-photo-in"><label class="ow-a-plus-field"><small>What</small><input value={name} maxLength={80} placeholder="Name it" onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label><PhotoPick round label="Photo" value={photo} onChange={setPhoto} /></div>
      <div class="ow-a-plus-card ow-a-plus-lasts">
        <b>Lasts</b>
        <Seg<number> label="Lasts" value={years} onChange={setYears} items={YEARS.map((y) => ({ id: y, word: `${y} years` }))} />
        <p>{amount > 0 && <><strong class="mono">{money(yearly(amount, years))}</strong> a year, </>}to {Number(day.slice(0, 4)) + years}</p>
      </div>
    </Sheet>
  );
}

const iconOf = (name: string): MarkName => (/truck|van|car|pickup|lorry|boda|motor/i.test(name) ? 'truck' : 'box');

function Sell(p: { b: AccountsBooks }): JSX.Element {
  const split = handOn(p.b, dayOf(now.value)).split, list = p.b.assets.filter((a) => !a.soldOn);
  const [id, setId] = useState(''), [typed, setTyped] = useState(''), [account, setAccount] = useState<Account>('cash');
  const one = list.find((a) => a.id === id) || null, amount = Number(typed) || 0, send = useSend('plus:sold', JSON.stringify([id, amount, account]));
  const lock = !list.length ? 'Nothing to sell' : !one ? 'What was sold?' : !amount ? 'Type the amount' : null;
  return (
    <Sheet label="Asset sold" failed={send.failed} zero={!amount} class="sold" head={<KindHead name="Asset sold" sub="In" icon="box" tone="good" />} dock={(
      <>
        <DockTotal name={one ? one.name : 'Asset sold'} value={amount ? fig(amount, false, true) : 0} tone={amount ? 'mint' : undefined} type={{ label: 'Amount', value: typed, onChange: setTyped }} />
        <AccountPicker value={account} onChange={setAccount} was={split} after={amount ? (a) => split[a] + amount : undefined} />
        <Commit send={send} lock={lock} label={`Take ${money(amount)}`} go={() => send.go('book', ['asset_sold', amount, account, null, { category: 'Asset Sale', assetId: id }], `${one ? one.name : 'Asset sold'} · ${money(amount)}`)} />
      </>
    )}>
      {list.length === 0 && <div class="ow-a-plus-card ow-a-plus-none"><Tile what="box" tone="good" size={44} /><span><b>No assets yet</b></span></div>}
      {list.length > 0 && (
        <div role="radiogroup" aria-label="What was sold" class="ow-a-plus-card ow-a-plus-rows">
          {list.map((a) => (
            <button key={a.id} type="button" role="radio" aria-checked={a.id === id} class={cx('ow-a-plus-row', a.id === id && 'on')} onClick={() => setId(a.id)}>
              <Tile what={iconOf(a.name)} size={38} tone={a.id === id ? 'navy' : 'plain'} /><b>{a.name}</b>{a.id === id && <Mark name="check" size={20} stroke={2.6} />}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

export const Asset = (): JSX.Element | null => books.value && <Buy b={books.value} />;
export const Sold = (): JSX.Element | null => books.value && <Sell b={books.value} />;
