/*
 * One supplier (Bills p2, 12:10): the yard's count as the paper bill it makes, one tap to record it, then the bills
 * we owe them, the ones paid, and what they owe us. Goods with no known price ask for it first.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { billFrom, supplierView } from '../../../core/accounts/pay.ts';
import { ACCOUNT_WORD, type AccountsBooks, type Delivery, type SupplierBill } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Button } from '../../../ui/Button.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile, Told } from '../parts/glyph.tsx';
import { PhotoPick } from '../parts/photo.tsx';
import { Keys } from '../parts/plus.tsx';
import { Loading } from '../shell/Gate.tsx';
import { backTo, nav } from '../shell/nav.ts';
import { books, discard, held, now, tap, waitingFor } from '../shell/store.ts';
import { Say, useHere } from '../parts/say.tsx';
import { pad } from '../parts/when.ts';
import { Amount, Clear, Foot, Line, Rows } from './parts.tsx';
import { countOf, dueWord, goodsLine, goodsWord, numberIn, paidWord, recordedToday, shortDay } from './rules.ts';

const buyerOf = (b: AccountsBooks): string => { const m = b.members.find((x) => x.role === 'buyer'); return m ? firstWord(m.name) : 'The Buyer'; };
const fromWho = (b: AccountsBooks, d: Delivery) => b.members.find((x) => x.id === d.by);
const kept = (d: Delivery) => waitingFor('recordBill', (a) => (a[0] as { deliveryId?: string } | undefined)?.deliveryId === d.id);

type Made = NonNullable<ReturnType<typeof billFrom>>;

/** The count as the bill it makes (the Agent app's receipt): the total leads. */
function Paper(p: { b: AccountsBooks; made: Made; prices: Record<number, string>; hot: number | null; onHot: (i: number) => void; total: number | null }): JSX.Element {
  const { made } = p, d = made.delivery, m = fromWho(p.b, d);
  return (
    <section class="ow-a-bills-paper">
      <div>
        <header><span class="ow-a-bills-lt"><b>{d.owesUs ? 'Never came' : 'Delivery'}</b><small class="mono">{dayLabel(d.at)} · {pad(d.at)}</small></span>
          {m && <span class="ow-a-bills-who"><Avatar initials={m.initials} tint={m.tint} size={24} font={12} />From {firstWord(m.name)}</span>}</header>
        {made.lines.map((l, i) => {
          const typed = p.prices[i], price = l.price ?? (typed ? Number(typed) : null), asks = l.price == null;
          return (
            <div key={i} class="l">
              <Tile what="box" /><span class="ow-a-bills-lt"><b>{l.name}</b><small class="mono">{countOf(l)}{price != null && !asks ? ` × ${fig(price)}` : ''}</small></span>
              {asks && <button type="button" class={cx('ow-a-bills-price', p.hot === i && 'hot')} aria-label={`Price each, ${l.name}`} onClick={() => p.onHot(i)}><small>Price each</small><b class={cx('mono', !typed && 'none')}>{fig(Number(typed || 0))}</b></button>}
            </div>
          );
        })}
        <footer><span class="ow-a-bills-lt"><b>Total</b>{made.due && !d.owesUs && <small class="mono">Due {dayLabel(made.due)}</small>}</span>
          {p.total == null ? <span class="ax-chip warn">No price</span> : <span class="t"><small class="mono">UGX</small><b class="mono">{fig(p.total)}</b></span>}</footer>
      </div>
    </section>
  );
}

function Page(p: { b: AccountsBooks; id: string; delivery: string }): JSX.Element {
  const { b } = p, today = dayOf(now.value), v = supplierView(b, p.id, today), s = v.supplier;
  const [sel, setSel] = useState(p.delivery), [number, setNumber] = useState(''), [photo, setPhoto] = useState('');
  const [prices, setPrices] = useState<Record<number, string>>({}), [hot, setHot] = useState<number | null>(null);
  const [sent, setSent] = useState<string | null>(null), [why, setWhy] = useState(''), here = useHere();
  const done = recordedToday(b, p.id, today), d = v.toRecord.find((x) => x.id === sel) || (done.length ? null : v.toRecord[0]) || null;
  const made = d ? billFrom(b, d.id, today) : null, wait = d ? kept(d) : null;
  const lines = made ? made.lines.map((l, i) => ({ ...l, price: l.price ?? (prices[i] ? Number(prices[i]) : null) })) : [];
  const total = made && !lines.some((l) => l.price == null) ? Math.round(lines.reduce((t, l) => t + l.qty * (l.price as number), 0)) : null;
  const ask = made && total == null ? made.lines.findIndex((l, i) => l.price == null && !prices[i]) : -1, typing = hot ?? (ask >= 0 ? ask : null);
  const dup = numberIn(b, p.id, number), refused = !!d && sent === d.id && !held.value && !wait;
  const owes = !!d && d.owesUs, was = owes ? v.owesUs : v.weOwe, next = total == null ? was : owes ? was + total : was + Math.max(0, total - v.owesUs);
  const pick = (id: string) => { setSel(id); setPrices({}); setHot(null); setNumber(''); setPhoto(''); };
  const record = () => {
    if (!d || !made || total == null || dup) return;
    setSent(d.id); setSel(d.id); setHot(null);
    tap(owes ? 'Taken off their next bill' : 'Bill recorded', 'recordBill', [{
      supplierId: p.id, deliveryId: d.id, ...(d.differenceId ? { differenceId: d.differenceId } : {}), number: number.trim(), lines, total, ...(photo ? { photo } : {}), due: owes ? null : made.due, owesUs: owes,
    }], () => setSent(null), (w) => { setWhy(w); return here.current; });
  };
  const others = v.toRecord.filter((x) => x !== d), hears = <Told who={buyerOf(b)} words={owes ? 'Taken off' : 'Bill recorded'} navy />;
  const showDock = !!d && !wait, recorded = (x: SupplierBill) => done.some((y) => y.id === x.id);
  const owed = b.bills.filter((x) => x.supplierId === p.id && !x.owesUs && x.total > x.paid && !recorded(x));
  const goods = v.owe.filter((x) => x.kind === 'consignor');

  return (
    <main class={'ow-a-bills-one' + (showDock ? ' dock' : '')}>
      <button type="button" class="ow-a-bills-strip" tabIndex={-1} aria-hidden="true" onClick={() => nav.back()} />
      <div class="ow-a-bills-paperpage">
        <span class="grab" aria-hidden="true" />
        <header class="ow-a-bills-sup">
          <button type="button" class="ow-a-bills-round" aria-label={backTo.value} onClick={() => nav.back()}><Mark name="back" size={20} /></button>
          <Tile letters={s ? s.initials : '?'} size={44} />
          <span class="ow-a-bills-lt"><h1>{s ? s.name : 'Supplier'}</h1><small class="mono">{s ? [s.sells, s.termsDays != null ? `${s.termsDays} days to pay` : ''].filter(Boolean).join(' · ') : ''}</small></span>
        </header>
        {d && <div class="ow-a-bills-h2"><i /><h2>{owes ? 'They owe us' : 'Bill to record'}</h2><span class="mono">{v.toRecord.length}</span></div>}
        {d && made && !wait && (
          <>
            <Paper b={b} made={made} prices={prices} hot={typing} onHot={setHot} total={total} />
            {!owes && (
              <div class="ax-photo-in"><label class={cx('ow-a-bills-num', dup && 'bad')}><span>{dup ? 'That bill is in already' : 'Bill number'}</span>
                <input class={number ? 'mono' : ''} value={number} placeholder="If there is one" autoComplete="off" maxLength={60} onInput={(e) => setNumber((e.target as HTMLInputElement).value)} /></label>
                <PhotoPick round label="Photo of the bill" value={photo} onChange={setPhoto} /></div>
            )}
          </>
        )}
        {d && made && wait && (
          <>
            <Rows><Line icon="offline" tone="warn" title={goodsWord(d.lines)} sub={[fromWho(b, d) ? `From ${firstWord((fromWho(b, d) as { name: string }).name)}` : '', pad(d.at)].filter(Boolean).join(' · ')}
              right={<Amount v={fig((wait.args as [{ total: number }])[0].total)} under="Not sent yet" tone="warn" />} /></Rows>
            {wait.state !== 'refused' && <Say title="Not sent yet" sub="Kept on this phone" undo={() => { setSent(null); void discard(wait.id); }} />}
          </>
        )}
        {done.length > 0 && (
          <>
            {!d && <div class="ow-a-bills-h2"><h2>Bill recorded</h2></div>}
            <Rows>{done.map((x) => <Line key={x.id} icon="check" tone="good" title={goodsWord(x.lines) || `Bill ${x.number}`} sub={`${x.number ? `Bill ${x.number}` : 'Recorded'} · ${pad(x.recordedAt as number)}`}
              right={<Amount v={fig(x.total - (x.total > x.paid ? x.paid : 0))} under={x.owesUs ? 'They owe us' : x.total <= x.paid ? 'Paid' : x.due ? `Due ${shortDay(x.due)}` : undefined} />} />)}</Rows>
            {!d && <Told who={buyerOf(b)} words={done[0].owesUs ? 'Taken off' : 'Bill recorded'} done />}
          </>
        )}
        {!d && !done.length && !owed.length && !goods.length && <Clear icon="check" title="No bill to record" sub={s ? s.name : undefined} />}
        {others.length > 0 && <Rows>{others.map((x) => <Line key={x.id} icon="truck" title={goodsWord(x.lines) || 'Delivery'} sub={`${dayLabel(x.at)} · ${pad(x.at)}`} on={() => pick(x.id)} label={`Bill to record, ${goodsWord(x.lines)}`} right={<Mark name="chevron-right" size={18} />} />)}</Rows>}
        {!d && !done.length && v.weOwe > 0 && <div class="ow-a-bills-h2"><h2>We owe</h2><span class="mono">{fig(v.weOwe)}</span></div>}
        <Rows>
          {goods.map((x) => <Line key={x.key} icon="box" title="Goods left with us" right={<Amount v={fig(x.amount)} under={dueWord(x.due, today)} tone={x.days != null && x.days < 0 ? 'late' : undefined} />} />)}
          {owed.map((x) => { const y = v.owe.find((o) => o.key === `supplier:${x.id}`), due = y ? y.due : x.due; return <Line key={x.id} icon="receipt" title={x.number ? `Bill ${x.number}` : 'Bill'} sub={goodsLine(x.lines) || undefined} right={<Amount v={fig(x.total - x.paid)} under={dueWord(due, today)} tone={y && y.days != null && y.days < 0 ? 'late' : undefined} />} />; })}
          {v.paid.filter((x) => !recorded(x)).slice(0, 5).map((x) => <Line key={x.id} icon="check" tone="good" title={x.number ? `Bill ${x.number}` : 'Bill'} sub={goodsLine(x.lines) || undefined} right={<Amount v={fig(x.total)} under={paidWord(x, today, ACCOUNT_WORD)} tone="good" />} />)}
          <Line icon="scale" title="They owe us" right={<><b class={cx('mono ow-a-bills-us', !v.owesUs && 'none')}>{fig(v.owesUs)}</b><button type="button" class="ow-a-bills-round" aria-label={`${s ? s.name : 'They'} owe us, add`} onClick={() => nav.push('bills/new', { supplier: p.id, owesUs: true })}><Mark name="plus" size={20} /></button></>} />
        </Rows>
      </div>
      {showDock && (
        <Foot>
          {refused && <Say bad title="Not recorded" sub={why || 'The count is kept'} />}
          {total != null && !refused && <div class="ow-a-bills-we"><b>{owes ? 'They owe us' : 'We owe'}</b><span class="mono">{fig(was)}</span><Mark name="arrow-right" size={13} /><strong class="mono">{fig(next)}</strong>{hears}</div>}
          {typing != null && <Keys value={prices[typing] || ''} onChange={(x) => { setPrices({ ...prices, [typing]: x }); setHot(typing); }} />}
          {total == null ? <Button kind="white" state="disabled">Type the price</Button>
            : <Button kind="white" icon={refused ? 'retry' : 'check'} state={dup ? 'disabled' : 'idle'} onClick={record}>{refused ? 'Try again' : 'Record'}</Button>}
        </Foot>
      )}
    </main>
  );
}

export function Supplier(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value;
  return b ? <Page b={b} id={String(p.params.id || '')} delivery={String(p.params.delivery || '')} /> : <Loading />;
}
