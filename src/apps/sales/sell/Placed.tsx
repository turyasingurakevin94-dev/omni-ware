/*
 * sell/placed · the order is in (SL28, SL29; P22): its number (a tap opens
 * it), the picture on WhatsApp (sent, or "not sent yet · Try again"), what
 * went and what it comes to, what happens next stage by stage, and the one
 * end: "Back to Today", which the mint bar takes by itself.
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { extraRows, lineTotal, orderTotal } from '../../../core/money.ts';
import { lineWaits } from '../../../core/orders.ts';
import { creditWaits, depositCovers, leavesUnpaid, onCredit } from '../../../core/owing.ts';
import { isGenericName, orderNo, phoneText } from '../../../core/names.ts';
import type { Books, Order } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Duo, Icon, phWhatsapp, type IconName } from '../../../ui/icons.tsx';
import { ItemSquare } from '../../../ui/ItemSquare.tsx';
import { PRICE_COMING, fig, isPriced, orderFig } from '../../../ui/Money.tsx';
import { EndOfFlow } from '../../../ui/Moment.tsx';
import { nav } from '../shell/nav.ts';
import { wentAs } from '../shell/placing.ts';
import { books, chats, drafts, now } from '../shell/store.ts';
import { dayOf } from '../../../core/time.ts';
import type { ScreenProps } from '../shell/types.ts';
import { first } from './insights.ts';
import { itemOf } from './model.ts';
import { buyer, manager, store } from './people.ts';
import { lastPlaced, pictures, sendPicture } from './picture.ts';
import '../../../ui/button.css';
import '../../../ui/moment.css';
import './placed.css';
import { shown } from '../../../core/units.ts';

const BACK_MS = 8000;

interface Step { icon: IconName; title: string; sub: string; now?: boolean; skipped?: boolean; pay?: boolean }

/** What the Buyer buys, as said: "the hinge" (its price still coming), "8 Iron sheet G26" (a count of it, SL40). */
const bought = (l: Order['lines'][number]) => (l.price == null ? `the ${l.name.split(' · ')[0].split(' ').slice(-1)[0].toLowerCase()}` : `${l.qty} ${l.name.split(' · ')[0]}`);

/**
 * Who the words name: their first name; with no name, the number as the chat writes it ("0701 552 904", CH14);
 * with neither, null, and the words say "them" / "They leave" (never a guessed "her" or "his").
 */
function whoOf(b: Books, o: Order, chatId: number | null): string | null {
  const c = o.customerId ? b.customers.find((x) => x.id === o.customerId) : null;
  if (c) return first(c.name);
  if (!isGenericName(o.client.name)) return first(o.client.name);
  const chat = chatId != null && chats.value ? chats.value.chats.find((x) => x.id === chatId) : null;
  return phoneText((chat && chat.phone) || o.client.phone) || null;
}

/** What happens next, from where it starts and what waits (spec 01: the five stages). */
function steps(b: Books, o: Order, who: string | null): Step[] {
  const coming = o.lines.some((l) => l.price == null), costly = o.lines.some((l) => l.price == null && !l.cost), under = o.lines.some((l) => l.price != null && lineWaits(l));
  const buy = o.lines.filter((l) => l.from !== 'shelf');
  const m = manager(b), d = buyer(b), st = store(b);
  const waits = creditWaits(b, o, dayOf(now.value));
  const later: Step = waits ? { icon: 'cash', title: 'On credit?', sub: `if ${m.first} says yes · else paid first` }
    : { icon: 'cash', title: 'On credit', sub: `${who ? `${who} pays` : 'They pay'} later · the goods can go` };
  if (o.stage === 'packing') {
    return [
      { icon: 'checking', title: 'Checking', sub: 'skipped · all on our shelf', skipped: true },
      { icon: 'orders', title: 'Packing', sub: `now · ${st.first} packs it`, now: true },
      ...(o.paid >= orderTotal(o) ? [] : onCredit(b, o) ? [later] : depositCovers(b, o) ? [{ icon: 'cash' as IconName, title: 'Deposit covers it', sub: 'nothing to take' }]
        : [{ icon: 'cash' as IconName, title: 'Not paid yet', sub: `${who ? `${who} leaves` : 'They leave'} when paid · Take payment`, pay: true }]),
    ];
  }
  // Checking is the suppliers being asked (spec 01 §1); the Manager only when a price or credit waits (X-3).
  const none = buy.filter((l) => l.from === 'none'), asked = buy.filter((l) => l.from !== 'none');
  const why = coming ? (costly ? `${d.first} finds the cost` : `${m.first} sets the price`) : under ? `${m.first} decides the price` : waits ? `${m.first} decides the credit`
    : none.length && !asked.length ? `${d.first} finds a supplier` : `${d.first} asks the suppliers`;
  const out: Step[] = [{ icon: 'checking', title: 'Checking', sub: `now · ${why}`, now: true }];
  if (buy.length) out.push({ icon: 'cart', title: 'Buying', sub: `${d.first} buys ${buy.length <= 2 ? buy.map(bought).join(' and ') : `${buy.length} items`}${none.length && asked.length ? ` · finds a supplier for ${none.length === 1 ? bought(none[0]) : `${none.length} items`}` : ''}` });
  out.push({ icon: 'orders', title: 'Packing', sub: `${st.first} packs it` });
  if (waits || onCredit(b, o)) out.push(later);
  return out;
}

/**
 * SAL-4 (board SalesPlaceOnce): the place was kept on this phone. "Waiting to send": what it is and what it comes
 * to, locked, placed once only; when it goes this screen becomes the order itself (shell/placing.ts).
 */
function Waiting(p: { draftKey: string }): JSX.Element {
  const d = drafts.value.find((x) => x.key === p.draftKey), went = wentAs.value[p.draftKey];
  useEffect(() => { if (went != null) nav.replace('sell/placed', { id: went }); }, [went]);
  const total = d ? orderTotal({ lines: d.lines, charges: d.charges, credit: d.credit } as unknown as Order) : 0;
  return (
    <div class="ow-moment sl-placed">
      <div class="ow-moment-x"><button type="button" aria-label="Close" onClick={() => nav.home()}><Icon name="close" size={16} stroke={2.2} /></button></div>
      <div class="ow-moment-top">
        <span aria-hidden="true" class="ow-moment-tick sl-wait-tick"><Icon name="clock" size={44} stroke={2.4} /></span>
        <h1>{d ? 'Waiting to send' : 'Not placed'}</h1>
        <span class="ow-moment-note sl-pic-wait">{d ? 'Kept on this phone · it sends itself when there is signal' : 'It went back to the order to fix'}</span>
      </div>
      {d && (
        <div class="ow-moment-items">
          <span class="ow-moment-items-t"><span>{d.client.name}</span><span>{`${d.lines.length} line${d.lines.length === 1 ? '' : 's'} · locked while it waits`}</span></span>
          <span class="mono ow-moment-items-a">{fig(total)}</span>
        </div>
      )}
      {d && <div class="sl-wait-once"><Icon name="lock" size={16} stroke={2.2} />Placed once only: sending again is never a second order</div>}
      <EndOfFlow on={() => nav.home()} pct={0} />
    </div>
  );
}

export function PlacedScreen(p: ScreenProps): JSX.Element | null {
  if (typeof p.params.draft === 'string' && p.params.id == null) return <Waiting draftKey={p.params.draft} />;
  return <PlacedOrder {...p} />;
}

function PlacedOrder(p: ScreenProps): JSX.Element | null {
  const b = books.value, id = Number(p.params.id);
  const o = (b && b.orders.find((x) => x.id === id)) || (lastPlaced.value && lastPlaced.value.id === id ? lastPlaced.value : null);
  const [pct, setPct] = useState(0), here = !!(b && o);
  // An order with money still to take keeps the screen: "Take payment" is the seller's next move and must not be taken away (LINEUP A1-12).
  const stay = !!b && !!o && o.stage === 'packing' && o.paid < orderTotal(o) && !leavesUnpaid(b, o);
  useEffect(() => {
    // The bar runs once the order is on screen: it never takes the phone home before "Placed" was seen.
    if (!here || stay) return undefined;
    const t0 = Date.now();
    const iv = window.setInterval(() => { const k = Math.min(1, (Date.now() - t0) / BACK_MS); setPct(Math.round(k * 1000) / 10); if (k >= 1) { clearInterval(iv); nav.home(); } }, 100);
    return () => clearInterval(iv);
  }, [here, stay]);
  if (!b || !o) return <main class="ow-moment sl-placed" aria-busy="true" />;
  const c = o.customerId ? b.customers.find((x) => x.id === o.customerId) || null : null;
  const pic = pictures.value.get(o.id), who = whoOf(b, o, pic ? pic.chatId : null), to = who || 'them';
  // A line split between our shelf and the Buyer (SL40) is one item.
  const items = o.lines.filter((l, i) => o.lines.findIndex((y) => y.itemId === l.itemId && y.variantIdx === l.variantIdx) === i), n = items.length, mode = o.deliverTo ? 'delivery' : 'pickup', unpaid = o.paid < orderTotal(o);
  const allShelf = o.lines.every((l) => l.from === 'shelf');
  return (
    <div class="ow-moment sl-placed">
      <div class="ow-moment-x"><button type="button" aria-label="Close" onClick={() => nav.home()}><Icon name="close" size={16} stroke={2.2} /></button></div>
      <div class="ow-moment-top">
        <span aria-hidden="true" class="ow-moment-tick"><Icon name="check" size={46} stroke={2.8} /></span>
        <h1>Placed</h1>
        <button type="button" class="ow-moment-who" aria-label={`Open ${orderNo(o.id)}`} onClick={() => nav.replace('orders/order', { id: o.id })}>
          <Avatar initials={c ? c.initials : 'WI'} tint={c ? c.tint : 't4'} size={30} font={11} />
          <span class="ow-moment-who-n">{c ? c.name : o.client.name}</span>
          <span class="mono ow-moment-who-r">{orderNo(o.id)}</span>
          <span class="ow-moment-who-go"><Icon name="chevron-right" size={14} stroke={2.4} /></span>
        </button>
        {pic && pic.state === 'sent' && <span class="ow-moment-note"><Duo i={phWhatsapp} size={16} color="#6FDCB0" />{`Picture sent to ${to}`}<Icon name="check" size={14} stroke={2.8} /></span>}
        {pic && pic.state === 'sending' && <span class="ow-moment-note sl-pic-wait"><Duo i={phWhatsapp} size={16} color="#B3BCD2" />{`Sending the picture to ${to}`}<span aria-hidden="true" class="ow-spin sl-pic-spin" /></span>}
        {pic && pic.state === 'failed' && (
          <span class="sl-pic-fail"><Duo i={phWhatsapp} size={16} color="#F5B26B" />Picture not sent yet
            <button type="button" onClick={() => void sendPicture(o, pic.chatId)}><span>Try again</span></button></span>
        )}
      </div>
      {n <= 2 ? (
        <div class="sl-placed-ls">
          {o.lines.map((l) => (
            <div key={l.lineId}><ItemSquare aisle={(itemOf(b, l.itemId, l.variantIdx) || { aisle: '' }).aisle} size={26} radius={8} icon={16} /><span class="n">{l.name.split(' · ')[0]}</span>
              <span class="mono q">{`${shown(l).n} × ${isPriced(l.price) ? fig(shown(l).each as number) : '…'}`}</span><span class="mono a">{isPriced(l.price) ? fig(lineTotal(l)) : PRICE_COMING}</span></div>
          ))}
          {extraRows(o).map((r) => <div key={r.label}><span class="n">{r.label}</span><span class="mono a">{fig(r.amount)}</span></div>)}
          <div class="t"><span>{`${allShelf ? 'all on our shelf' : `${n} item${n === 1 ? '' : 's'}`} · ${mode}`}</span><span class="mono">{fig(orderFig(o.lines, orderTotal(o)))}</span></div>
        </div>
      ) : (
        <div class="ow-moment-items">
          <span aria-hidden="true" class="ow-moment-sq">
            {items.slice().reverse().slice(0, 3).map((l, i) => { const a = (itemOf(b, l.itemId, l.variantIdx) || { aisle: '' }).aisle; return i ? <span key={i} class="ow-moment-sq-r"><ItemSquare aisle={a} size={32} radius={10} icon={20} /></span> : <ItemSquare key={i} aisle={a} size={32} radius={10} icon={20} />; })}
          </span>
          <span class="ow-moment-items-t"><span>{`${n} items · ${mode}`}</span>{unpaid && <span>{onCredit(b, o) ? 'On credit' : 'Not paid yet'}</span>}</span>
          <span class="mono ow-moment-items-a">{fig(orderFig(o.lines, orderTotal(o)))}</span>
        </div>
      )}
      <div class="ow-next-steps">
        <span class="ow-next-steps-h">What happens next</span>
        {steps(b, o, who).map((s, i) => (
          <>
            {i > 0 && <span aria-hidden="true" class="ow-next-steps-line" />}
            {s.pay
              /* The row names the next move, so it does it (LINEUP A1-9). */
              ? <button type="button" class="sl-step2 pay" onClick={() => nav.replace('customers/pay', { customer: o.customerId || '', order: o.id })}>
                  <span aria-hidden="true" class="sl-step2-sq"><Icon name={s.icon} size={20} stroke={1.9} /></span>
                  <span class="sl-step2-t"><span>{s.title}</span><span>{s.sub}</span></span>
                  <span aria-hidden="true" class="sl-step2-go"><Icon name="chevron-right" size={18} stroke={2.2} /></span>
                </button>
              : <div class={'sl-step2' + (s.now ? ' now' : '') + (s.skipped ? ' skip' : '')}>
                  <span aria-hidden="true" class="sl-step2-sq"><Icon name={s.icon} size={s.skipped ? 18 : 20} stroke={s.now ? 2 : s.skipped ? 1.8 : 1.9} /></span>
                  <span class="sl-step2-t"><span>{s.title}</span><span>{s.sub}</span></span>
                </div>}
          </>
        ))}
      </div>
      <EndOfFlow on={() => nav.home()} pct={pct} />
    </div>
  );
}
