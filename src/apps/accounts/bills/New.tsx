/*
 * New bill, by hand, and They owe us: the supplier, the amount, Record. The number and the day it falls due are
 * there when they are known; the day starts at the days agreed with the supplier.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { supplierView } from '../../../core/accounts/pay.ts';
import { firstWord, plural } from '../../../core/names.ts';
import { addDays, dayOf } from '../../../core/time.ts';
import { Button } from '../../../ui/Button.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark } from '../parts/glyph.tsx';
import { PhotoPick } from '../parts/photo.tsx';
import { DockTotal } from '../parts/plus.tsx';
import { books, now, tap } from '../shell/store.ts';
import { Clear, closeThen, Foot, Line, RouteSheet, Rows } from './parts.tsx';
import { numberIn, shortDay } from './rules.ts';

const DAYS = [0, 7, 14, 30];

export function NewBill(p: { params: Record<string, unknown> }): JSX.Element | null {
  const b = books.value, owesUs = !!p.params.owesUs;
  const [id, setId] = useState(String(p.params.supplier || '')), [find, setFind] = useState('');
  const [typed, setTyped] = useState(''), [number, setNumber] = useState(''), [photo, setPhoto] = useState(''), [days, setDays] = useState<number | null>(null);
  if (!b) return null;
  const s = b.suppliers.find((x) => x.id === id) || null, today = dayOf(now.value), title = owesUs ? 'They owe us' : 'New bill';
  if (!s) {
    const q = find.trim().toLowerCase(), list = b.suppliers.filter((x) => !q || x.name.toLowerCase().includes(q)).sort((x, y) => x.name.localeCompare(y.name));
    const moses = b.members.find((m) => m.role === 'sourcing');
    return (
      <RouteSheet title={title} tall>
        {b.suppliers.length > 7 && <label class="ow-a-bills-num"><span>Supplier</span><input value={find} placeholder="Type their name" autoComplete="off" onInput={(e) => setFind((e.target as HTMLInputElement).value)} /></label>}
        {!b.suppliers.length ? <Clear icon="customers" title="No supplier yet" sub={moses ? `${firstWord(moses.name)} adds them` : undefined} />
          : <Rows>{list.map((x) => <Line key={x.id} letters={x.initials} title={x.name} sub={x.sells || undefined} on={() => setId(x.id)} right={<Mark name="chevron-right" size={18} />} />)}</Rows>}
      </RouteSheet>
    );
  }
  // No terms agreed and no day picked: it is owed today, and "Today" shows as picked; a bill with no day is never asked for (LINEUP Ac-21).
  const v = supplierView(b, s.id, today), amount = Number(typed || 0), n = days ?? s.termsDays ?? 0, dup = !owesUs && numberIn(b, s.id, number);
  const was = owesUs ? v.owesUs : v.weOwe, next = owesUs ? was + amount : was + Math.max(0, amount - v.owesUs);
  // A bill from someone who owes us takes that down first: say that, never "We owe 0 → 0" (LINEUP Ac-20).
  const theirs = !owesUs && v.owesUs > 0 && amount <= v.owesUs, side = owesUs || theirs ? 'They owe us' : 'We owe', from = theirs ? v.owesUs : was, to = theirs ? v.owesUs - amount : next;
  // Part of it comes off what they owed: say so, or 50,000 typed and 5,000 owed is a riddle (LINEUP Ac-22).
  const over = !owesUs && v.owesUs > 0 && amount > v.owesUs;
  const choices = [...new Set([...DAYS, ...(s.termsDays != null ? [s.termsDays] : [])])].sort((x, y) => x - y);
  const record = () => {
    if (!(amount > 0) || dup) return;
    const bill = { supplierId: s.id, number: owesUs ? '' : number.trim(), lines: [], total: amount, ...(photo ? { photo } : {}), due: owesUs ? null : addDays(today, n), owesUs };
    closeThen(() => tap(owesUs ? `${firstWord(s.name)} owes us ${fig(amount)}` : 'Bill recorded', 'recordBill', [bill]));
  };
  return (
    <RouteSheet title={title} foot={(
      <Foot inSheet>
        <DockTotal name="Amount" sub={amount > 0 ? <span class="ow-a-bills-to">{over ? <>They owed <span class="mono">{fig(v.owesUs)}</span> · we owe</> : side} {!over && <><span class="mono">{fig(from)}</span> <Mark name="arrow-right" size={12} /></>} <b class="mono">{fig(to)}</b></span> : undefined} value={amount} type={{ label: 'Amount', value: typed, onChange: setTyped }} />
        <Button kind="white" icon={amount > 0 ? 'check' : undefined} state={amount > 0 && !dup ? 'idle' : 'disabled'} onClick={record}>{amount > 0 ? 'Record' : 'Type the amount'}</Button>
      </Foot>
    )}>
      <Rows><Line letters={s.initials} title={s.name} sub={s.sells || undefined} on={() => setId('')} label={`${s.name}, change supplier`} right={<Mark name="updown" size={18} />} /></Rows>
      {!owesUs && (
        <>
          <div class="ax-photo-in"><label class={cx('ow-a-bills-num', dup && 'bad')}><span>{dup ? 'That bill is in already' : 'Bill number'}</span>
            <input class={number ? 'mono' : ''} value={number} placeholder="If there is one" autoComplete="off" maxLength={60} onInput={(e) => setNumber((e.target as HTMLInputElement).value)} /></label>
            <PhotoPick round label="Photo of the bill" value={photo} onChange={setPhoto} /></div>
          <div class="ow-a-bills-due"><span>Due <b class="mono">{shortDay(addDays(today, n))}</b></span>
            <div role="group" aria-label="Due in">{choices.map((x) => <button key={x} type="button" aria-pressed={n === x} class={n === x ? 'on' : ''} onClick={() => setDays(x)}>{x === 0 ? 'Today' : `${x} ${plural(x, 'day')}`}</button>)}</div></div>
        </>
      )}
    </RouteSheet>
  );
}
