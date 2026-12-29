/*
 * Set-up (Team 6): the receipt as the desk prints it, each line typed where it stands; mobile payments; the aisles. Each
 * line goes at once and says so in its place.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { phoneText } from '../../../core/names.ts';
import { hm } from '../../../core/owner/rules.ts';
import type { Aisle, OwnerBooks, PresetKey, Say } from '../../../core/owner/types.ts';
import { tells } from '../../../core/owner/words.ts';
import { dayLabel } from '../../../core/time.ts';
import { Card, Pill, Round } from '../parts/bits.tsx';
import { Mark, Tile } from '../parts/glyph.tsx';
import { Switch } from '../parts/rule.tsx';
import { Band, ShopBands, Tell } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { again, books, drop, saidOn, say, undo, useClaim, wentOn } from '../shell/store.ts';
import { Answer, EditLine, Ok, useClose } from './bits.tsx';
import { aisleBad, inAisle, sampleSale } from './rules.ts';

type Line = Extract<PresetKey, 'shopLegalName' | 'shopAddress' | 'shopPhone' | 'receiptFooter'>;
const LINES: Line[] = ['shopLegalName', 'shopAddress', 'shopPhone', 'receiptFooter'];
const LABEL: Record<Line, string> = { shopLegalName: 'Shop’s name', shopAddress: 'Place', shopPhone: 'Phone', receiptFooter: 'Words at the foot' };

function LineEdit(p: { b: OwnerBooks; k: Line; still?: boolean; onClose: () => void }): JSX.Element {
  const scope = 'set:' + p.k;
  useClose(scope, true, p.onClose);
  return <EditLine label={LABEL[p.k]} value={p.b.setup[p.k]} scope={scope} still={p.still} mode={p.k === 'shopPhone' ? 'tel' : undefined} blank={p.k === 'receiptFooter'} onSave={(v) => say({ do: 'setNumber', set: p.k, value: v }, 'Receipt saved')} />;
}
function Claim(p: { scope: string }): null { useClaim(p.scope); return null; }

function Receipt(p: { b: OwnerBooks }): JSX.Element {
  const { b } = p, u = b.setup, [open, setOpen] = useState<Line | ''>(''), s = sampleSale(b), shut = () => setOpen('');
  const pen = (k: Line, label: string, children: JSX.Element | string) => <button type="button" class="pen" aria-label={`${label}. Change it`} onClick={() => setOpen(k)}><span>{children}</span><Mark name="edit" size={16} /></button>;
  const place = [u.shopAddress, u.shopPhone && phoneText(u.shopPhone)].filter(Boolean).join(' · '), went = LINES.some((k) => wentOn('set:' + k));
  const kept = LINES.filter((k) => { const x = saidOn('set:' + k); return x && (x.state === 'kept' || x.state === 'refused'); });
  return (
    <>
      <Card class="receipt">
        {open === 'shopLegalName' ? <LineEdit b={b} k="shopLegalName" onClose={shut} /> : pen('shopLegalName', LABEL.shopLegalName, <b>{u.shopLegalName || b.shop.name}</b>)}
        {open === 'shopAddress' || open === 'shopPhone' ? <div class="both"><LineEdit b={b} k="shopAddress" onClose={shut} /><LineEdit b={b} k="shopPhone" still onClose={shut} /></div> : pen('shopAddress', 'Place and phone', <span class={place ? 'mono' : undefined}>{place || 'Place and phone'}</span>)}
        <div class="sale">
          {s ? <><p><small class="mono">{`${dayLabel(s.at)} ${hm(s.at)}`}</small><small>{s.by}</small></p><p><span>{s.what}</span><small class="mono n">{`${s.qty} × ${money(s.price)}`}</small></p><p><b>Total</b><b class="mono">{money(s.total)}</b></p></> : <p><small>What they bought</small></p>}
        </div>
        {open === 'receiptFooter' ? <LineEdit b={b} k="receiptFooter" onClose={shut} /> : pen('receiptFooter', LABEL.receiptFooter, u.receiptFooter || LABEL.receiptFooter)}
      </Card>
      {LINES.map((k) => <Claim key={k} scope={'set:' + k} />)}
      {kept.map((k) => <Answer key={k} scope={'set:' + k} title={LABEL[k]} editing={open === k || (open === 'shopAddress' && k === 'shopPhone')} />)}
      {went && <Ok icon="receipt" title="Receipt saved"><span class="own-tell"><Mark name="desk" size={13} />The desk prints it</span></Ok>}
    </>
  );
}

function Payments(p: { b: OwnerBooks }): JSX.Element {
  const { b } = p, on = b.setup.mobile, scope = 'set:payments', x = saidOn(scope), went = wentOn(scope), s: Say = { do: 'setPayments', on: on === true };
  useClaim(scope);
  if (x && x.state === 'refused') return <Band tone="bad" title={`Not saved · still ${on === true ? 'on' : 'off'}`} sub={x.why}><Pill onClick={() => { void again(x.key); }}>Try again</Pill><button type="button" class="own-x" aria-label="Close" onClick={() => { void drop(x.key); }}><Mark name="close" size={18} /></button></Band>;
  const none = on == null || on === 'test', line = none ? <small>{on ? 'Test keys only' : 'Add the keys on the desk'}</small> : x && x.state === 'sending' ? <small>Sending</small> : x ? <small class="late">Not sent yet</small> : <Tell tells={tells(b, s)} done={!!went} />;
  return (
    <Card class="payments"><Tile icon="mobile" tone={none ? 'plain' : 'good'} size={38} /><span><b>Mobile payments</b>{line}</span>
      <Switch label="Mobile payments" on={on === true} off={none} busy={!!x && x.state === 'sending'} onChange={(v) => { if (x && x.state === 'kept') undo(x.key); else say({ do: 'setPayments', on: v }, v ? 'On' : 'Off'); }} />
    </Card>
  );
}

const AISLES = 'set:categories';
function Aisles(p: { b: OwnerBooks }): JSX.Element {
  const { b } = p, l = b.setup.categories, [open, setOpen] = useState<string | null>(null), [done, setDone] = useState(''), say_ = (value: Aisle[]): Say => ({ do: 'setNumber', set: 'categories', value }), went = wentOn(AISLES);
  useClaim(AISLES);
  // An item keeps the name of its aisle, here and on the desk: a new name would leave them behind.
  const full = open ? inAisle(b, open) : 0;
  useClose(AISLES, open != null, () => setOpen(null));
  const save = (name: string) => {
    const words = open ? `${open} is now ${name}` : `${name} added`;
    setDone(words);
    // An aisle keeps what is under it when its name changes.
    say(say_(open ? l.map((c) => (c.name === open ? { ...c, name } : c)) : [...l, { name, subcategories: [] }]), words);
  };
  return (
    <>
      <Card class="aisles">
        <div><b>{l.length ? 'Aisles' : 'No aisles yet'}</b><Tell tells={tells(b, say_(l))} /></div>
        {full > 0 && <p class="full"><Mark name="box" size={16} /><b>{open}</b>{`${full === 1 ? '1 item is' : `${full} items are`} in it, so its name stays`}</p>}
        {open != null && !full && <EditLine key={open} label="Aisle name" value={open} scope={AISLES} bad={(v) => aisleBad(b, v, open || null) || null} onSave={save} />}
        <div class="chips">{l.map((c) => <button type="button" key={c.name} aria-pressed={c.name === open} onClick={() => setOpen(c.name === open ? null : c.name)}>{c.name}</button>)}<Pill tone="navy" icon="plus" label="Add an aisle" onClick={() => setOpen(open === '' ? null : '')}>Aisle</Pill></div>
      </Card>
      <Answer scope={AISLES} title={done || 'Aisles'} editing={open != null} />
      {went && <Ok icon="aisle" title={went.words}><Tell tells={tells(b, went.say)} done /></Ok>}
    </>
  );
}

export function Setup(_p: { params: Params }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  return (
    <main class="ow-u-team-setup">
      <header>
        <div class="head"><Round icon="back" label="Back" dark onClick={() => nav.back()} /><h1>Set-up</h1></div>
        <div class="sub"><h2>Receipt</h2><Mark name="desk" size={15} />The desk prints it</div>
        <Receipt b={b} />
      </header>
      <div class="body"><ShopBands /><Payments b={b} /><Aisles b={b} /></div>
    </main>
  );
}
