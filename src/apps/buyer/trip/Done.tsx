/*
 * Trip · Handed in (TripHandIn.dc.html phones 3 and 4): the end of the
 * trip. Each order goes to the Store (Packing, dashed: Musa counts it in
 * first); the cash back to Esther; one button, "Back to Today". With no signal the
 * hand-in waits on this phone: "Saved on this phone · Sends when online".
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { checkDiffers, handedInTrip, handIn } from '../../../core/buyer/rules.ts';
import { counted, firstWord } from '../../../core/names.ts';
import { hm } from '../orders/rules.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { EndOfFlow } from '../../../ui/Moment.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, flush, kept as keptW, now } from '../shell/store.ts';
import { CheckCard } from './Check.tsx';
import { openYardNote } from './YardNote.tsx';
import { byRole, liveStops, memberOf, ordersCame, tripBooks } from './model.ts';
import { OrderChip } from './parts.tsx';
import { Told } from './Told.tsx';
import './handin.css';

const shelf = (o: { id: number }): boolean => o.id === 0;

export function Done(p: { params: Params }): JSX.Element {
  // Kept until it goes and the books are read with it in: then this page is Handed in by itself. It said "Sends when online"
  // long after Jeff had the trip (LINEUP Bu-35), and between the two it showed the trip before this one.
  const inNow = books.value ? handedInTrip(books.value) : null, [before] = useState(inNow ? inNow.handedInAt : null);
  const kept = !!p.params.kept && (keptW.value.some((k) => k.kind === 'handIn') || !inNow || inNow.handedInAt === before);
  // Handed in: this trip, or (once a plan of what is left is up) today's round before it, with its check-in.
  const b = books.value ? tripBooks(books.value, keptW.value) : null, t = b ? (kept ? b.trip : handedInTrip(b) || b.trip) : null;
  if (!b || !t) return <main class="ow-b-trip" aria-busy="true" />;
  const h = handIn(t, b), came = ordersCame(b, t), checks = checkDiffers(t), checked = t.stops.some((s) => !!s.check), musa = byRole(b, 'store'), esther = byRole(b, 'accounts');
  const mn = firstWord(musa?.name || 'The store');
  const end = <div class="ow-b-hi-end"><EndOfFlow on={() => nav.home()} /></div>;

  if (kept) {
    return (
      <main class="ow-b-trip ow-b-hi-done">
        <header class="ow-b-trip-head">
          <button type="button" class="ow-b-trip-x" aria-label="Close" onClick={() => nav.home()}><Icon name="close" size={20} stroke={2} /></button>
          <div class="ow-b-trip-ht"><h1>Hand in</h1></div>
          <span class="mono ow-b-hi-time">{hm(now.value)}</span>
        </header>
        <div class="ow-b-trip-body">
          <Notice kind="offline"><b>Saved on this phone</b> · Sends when online</Notice>
          <h2 class="ow-b-hi-h">Waiting to send <span class="mono">{fig(h.paid)}</span></h2>
          {came.map((o) => (
            <div key={o.order.id} class="ow-b-hi-wait">
              <OrderChip who={memberOf(b, o.order.sellerId)} id={o.order.id} /><b>{o.order.client}</b>
              <span class="ow-b-hi-mark kept" aria-label="Sends when online"><Icon name="clock" size={14} stroke={2.4} /></span>
            </div>
          ))}
          <h2 class="ow-b-hi-h">Then told <Icon name="bell" size={16} stroke={2} /></h2>
          <Told b={b} back={h.back} over={h.over} orders={came.length} shorts={h.shorts} kept />
          <button type="button" class="ow-b-hi-now" onClick={() => { void flush(); }}>Send now</button>
          {end}
        </div>
      </main>
    );
  }

  return (
    <main class="ow-b-trip ow-b-hi-done">
      <div class="ow-b-hi-moment">
        <span class="ow-b-hi-tick"><Icon name="check" size={30} stroke={2.6} /></span>
        <h1>Handed in</h1>
        {musa && !checked && <span class="ow-b-hi-who"><Avatar initials={musa.initials} tint={musa.tint} size={28} /><Icon name="bell" size={14} stroke={2} />{`${mn} counts it in`}</span>}
        <span class="mono ow-b-hi-meta">{[hm(t.handedInAt ?? now.value), counted(liveStops(t).length, 'stop'), counted(came.length, 'order')].join(' · ')}</span>
      </div>
      <div class="ow-b-trip-body">
        {checks.map((s) => <CheckCard key={s.supplierId} b={b} stop={s} now={now.value} onWhy={() => openYardNote(b, s, t.handedInAt)} />)}
        {came.map((o) => {
          const short = h.shorts.find((s) => s.order.id === o.order.id), seller = memberOf(b, o.order.sellerId);
          return (
            <div key={o.order.id} class="ow-b-hi-card" aria-label={shelf(o.order) ? `For the shelf, once ${mn} counts it in` : `${o.order.client}: Packing, once ${mn} counts it in`}>
              {/* Goods for the shelf (order 0) go on the shelf: no customer, no Packing, no stage (LINEUP F1-2). */}
              <div class="ow-b-hi-top"><OrderChip who={seller} id={o.order.id} /><b>{shelf(o.order) ? o.rows.map((r) => r.line.name).join(', ') : o.order.client}</b><span class="ow-b-hi-next">{shelf(o.order) ? 'On the shelf' : 'Packing'}</span></div>
              {!shelf(o.order) && <span class="ow-b-hi-stage" aria-hidden="true"><i class="on" /><i class="on" /><i class="next" /><i /><i /></span>}
              {short && <span class="ow-b-hi-short">{seller && <Avatar initials={seller.initials} tint={seller.tint} size={28} />}<Icon name="bell" size={14} stroke={2} />{`Short · got ${short.got} of ${short.line.qty}`}</span>}
            </div>
          );
        })}
        {esther && (h.back > 0 || h.over > 0) && (
          <div class="ow-b-hi-cash">
            <Avatar initials={esther.initials} tint={esther.tint} size={36} />
            <span class="ow-b-hi-tt"><b>{firstWord(esther.name)}</b><span><Icon name="bell" size={12} stroke={2} />{h.over ? 'Pays you back' : 'Cash back'}</span></span>
            <span class="mono ow-b-hi-cashamt">{fig(h.over || h.back)}</span>
          </div>
        )}
        {end}
      </div>
    </main>
  );
}
