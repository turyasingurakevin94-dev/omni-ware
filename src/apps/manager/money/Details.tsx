/*
 * Details (route `money/details` { customer }, Added3 p1, D-25): a sheet over the customer page from
 * "Details · Change". Name, phone and area as fields; a changed one shows "was ~~0772 418 330~~ ·
 * changed". The dock: "Grace sees · Ggaba Stores changed", one white Save that names what changed
 * ("Save · new phone"); nothing changed: "Nothing to save". Save goes at once (`editCustomer`), the
 * salesperson is told; Undo 10 puts the old details back. Not sent: "New phone · Ggaba · Try again",
 * the typing stays. No signal: kept, and the customer page says "Waits".
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { detailsChanged, detailsSave, type DetailKey, type Details } from '../../../core/manager/jobs.ts';
import { JOB } from '../../../core/manager/words.ts';
import { firstWord } from '../../../core/names.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import type { Params } from '../../../ui/stack.ts';
import { toast } from '../../../ui/toast.tsx';
import { nav } from '../shell/nav.ts';
import { actHere, books, online } from '../shell/store.ts';
import { sellerOf } from './Money.tsx';
import { ErrStrip, MoneyDock, MoneySheet, Tile } from './parts.tsx';
import './jobs.css';
import './sheets.css';

const FIELDS: { k: DetailKey; label: string; icon: IconName; mono?: boolean; mode?: 'tel' }[] = [
  { k: 'name', label: 'Name', icon: 'store' },
  { k: 'phone', label: 'Phone', icon: 'phone', mono: true, mode: 'tel' },
  { k: 'place', label: 'Area', icon: 'pin' },
];

export function DetailsSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  const c0 = b ? b.customers.find((x) => x.id === p.params.customer) : null;
  const [d, setD] = useState<Details>({ name: c0 ? c0.name : '', phone: c0 ? c0.phone : '', place: c0 ? c0.place : '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!b || !c0) return null;
  const c = c0, seller = sellerOf(b, c), keys = detailsChanged(c, d);
  const was: Details = { name: c.name, phone: c.phone, place: c.place };
  const word = keys.length ? detailsSave(keys) : JOB.nothingToSave;
  const save = async () => {
    setBusy(true); setError(false);
    const send: Partial<Details> = {}, back: Partial<Details> = {};
    keys.forEach((k) => { send[k] = d[k].trim(); back[k] = was[k]; });
    try {
      const r = await actHere('editCustomer', c.id, send);
      nav.back();
      toast.show(JOB.changed(send.name || c.name), {
        sub: r.kept ? 'Waits for signal' : seller ? `${firstWord(seller.name)} sees it` : '',
        undo: () => { void actHere('editCustomer', c.id, back).catch(() => undefined); },
      });
    } catch (_e) { setBusy(false); setError(true); }
  };
  return (
    <MoneySheet label={`Details: ${c.name}`} top={262} noBars={error}
      head={<div class="mg-mo-sh"><Tile c={c} /><span class="mg-mo-sh-t"><b>{JOB.details}</b><span>{`${c.name}${seller ? ` · ${firstWord(seller.name)} sells here` : ''}`}</span></span></div>}
      dock={error
        ? <MoneyDock strip={<ErrStrip word={`${word.replace(/^Save · n/, 'N')} · ${c.place || c.name}`} why={online.value ? 'Not sent · Try again' : 'Not sent · no signal'} retry={() => { void save(); }} />} />
        : <MoneyDock told={seller ? [seller] : []} word={JOB.changed(d.name.trim() || c.name)} mint
          tap={{ label: word, icon: 'check', busy, on: () => { void save(); }, disabled: keys.length ? undefined : JOB.nothingToSave,
            label2: keys.length ? `${word}: ${c.name}.${seller ? ` ${firstWord(seller.name)} sees ${JOB.changed(c.name)}` : ''}` : undefined }} />}>
      {FIELDS.map((f) => (
        <label key={f.k} class="mg-dt-field">
          <span>{f.label}</span>
          <span class="mg-dt-box">
            <Icon name={f.icon} size={18} stroke={2} />
            <input class={f.mono ? 'mono' : ''} value={d[f.k]} inputMode={f.mode} autoComplete="off" aria-label={`${f.label} of ${c.name}`}
              onInput={(e) => { setError(false); setD({ ...d, [f.k]: (e.target as HTMLInputElement).value }); }} />
          </span>
          {keys.includes(f.k) && was[f.k] && <span class="mg-dt-was">{JOB.was} <s>{was[f.k]}</s><span class="mg-mo-chip warn">changed</span></span>}
        </label>
      ))}
    </MoneySheet>
  );
}
