/* The opening balance, once, on a new shop's first day (Cash "The first day"): the cash, Mobile and Bank if there is any, Save. */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type Split } from '../../../core/accounts/types.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { LightSheet, useDragClose } from '../../../ui/sheet.tsx';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark, Tile } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { now, slideNow } from '../shell/store.ts';
import { Pill, whyNot } from './parts.tsx';
import './opening.css';

export function Opening(): JSX.Element {
  const day = dayOf(now.value), box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState<Record<Account, string>>({ cash: '', momo: '', bank: '' }), [on, setOn] = useState<Account>('cash');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  useDragClose(box, nav.back, scrim);
  const any = ACCOUNTS.some((a) => typed[a] !== '');
  const save = async () => {
    setBusy(true); setError(null);
    try { await slideNow('opening', 'openingBalance', day, Object.fromEntries(ACCOUNTS.map((a) => [a, Number(typed[a] || 0)])) as Split); nav.back(); }
    catch (e) { setError(whyNot(e, 'No answer · nothing saved')); setBusy(false); }
  };
  const field = (a: Account) => (
    <div key={a} class={cx('ow-a-cash-open-f ow-typeon', on === a ? 'on' : typed[a] === '' && 'none')}>
      <span><small>{ACCOUNT_WORD[a]}</small><b class="mono">{typed[a] === '' ? '0' : fig(Number(typed[a]))}<i aria-hidden="true" class="ow-type-caret" /></b></span><Mark name={ACCOUNT_ICON[a]} size={a === 'cash' ? 20 : 18} />
      <TypeOver label={`${ACCOUNT_WORD[a]}, opening balance`} value={typed[a]} auto={a === 'cash'} onFocus={() => setOn(a)} onChange={(v) => { setTyped({ ...typed, [a]: v }); setError(null); }} />
    </div>
  );
  return (
    <div class="ow-a-cash-open" role="dialog" aria-modal="true" aria-label="Opening balance">
      <div ref={scrim} aria-hidden="true" class="ow-scrim" onClick={nav.back} />
      <div ref={box} class="ow-a-cash-open-s">
        <LightSheet title="Opening balance" titleSize={18} ground onClose={nav.back} lead={<Tile what="calendar" tone="blue" />} sub={<small class="mono">{dayLabel(day)}</small>} pad="10px 16px 18px" gap={10}>
          {field('cash')}
          <div class="ow-a-cash-open-2">{field('momo')}{field('bank')}</div>
          <div class="ow-a-cash-open-e"><span role="alert">{error && <><b>Not saved</b> · {error}</>}</span><Pill off={!any || busy} icon={busy ? undefined : error ? 'retry' : 'check'} on={() => { void save(); }}>{busy ? <><i class="ow-spin" />Sending</> : error ? 'Try again' : 'Save'}</Pill></div>
        </LightSheet>
      </div>
    </div>
  );
}
