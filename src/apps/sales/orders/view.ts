/*
 * One order as its screen draws it (OR05–OR09, OR12, OR13, OR22): the track's words, the money
 * tiles, the check list's marks, the Tell tile's sub. Read from the order's state only, so each
 * stage of #0552's life comes out as its board draws it.
 */
import { extraRows, creditBack, goodsTotal, lineTotal, orderOwes, orderTotal, overSay } from '../../../core/money.ts';
import { creditWaits, depositCovers, leavesUnpaid, onCredit } from '../../../core/owing.ts';
import { counted, firstWord, orderNo, plural, STAGES, unitA } from '../../../core/names.ts';
import { clock, dayLabel, dayOf, daysApart, weekday, when } from '../../../core/time.ts';
import type { BillAsk, Books, Line, Ms, Order, Stage } from '../../../core/types.ts';
import type { MoneyTile as Tile } from '../../../ui/MoneyTiles.tsx';
import { isPickup, priceUntold, readyToCollect, twinOf } from '../../../core/orders.ts';
import { backLines, byRole, dropped, faceOfMember, kept, member, openAsk, shortItem, shortName, waitsRuth } from './data.ts';
import type { CheckHead as CHead, CheckLine as CLine, CheckMark as Mark } from '../../../ui/CheckList.tsx';
import { shown } from '../../../core/units.ts';


/** What the total holds besides the goods, so it is not a surprise: "incl. delivery 15,000". */
function besides(o: Order): string {
  const x = extraRows(o).filter((r) => r.amount > 0), n = x.reduce((a, r) => a + r.amount, 0);
  return n ? `incl. ${x.length === 1 ? x[0].label.split(' · ')[0].toLowerCase() : 'charges'} ${n.toLocaleString('en-US')}` : '';
}

/** When a stage happened, as the rail says it: "9:14" today, "Fri" this week, "Aug" before. */
export function railTime(at: Ms, now: Ms): string {
  if (dayOf(at) === dayOf(now)) return clock(at);
  if (daysApart(dayOf(at), dayOf(now)) < 7) return weekday(at);
  return dayLabel(at).split(' ')[2];
}

/** A price Ruth set in this stage, told to nobody yet: Tell it from the order itself (OR13). */
export function freshPrice(o: Order): Line | null {
  if (o.stage === 'checking' || o.lines.some(waitsRuth)) return null;
  return o.lines.find((l) => priceUntold(l) && (l.priceReview as { at: number }).at >= o.stageAt) || null;
}

/**
 * The order's figures are "as it stands", not final (the Receipt tile, the order's paper OR34–OR37): in Checking with
 * a price waiting for Ruth and the total not told yet, or a price Ruth set in this stage that is not told yet.
 */
export function pendingOf(o: Order): boolean {
  return (o.stage === 'checking' && o.lines.some(waitsRuth) && !o.toldTotal) || !!freshPrice(o);
}

const aisleOf = (b: Books, l: Line): string => b.items.find((i) => i.id === l.itemId)?.aisle || '';
const ruthName = (b: Books): string => firstWord(byRole(b, 'manager')?.name || 'Manager');

export interface OrderView {
  /** The track's big word when not the stage's own ("Ready to collect"). */
  word?: string;
  /** On the road with nowhere to go: ready to collect at the gate (core/orders.ts readyToCollect, OR38). */
  ready: boolean;
  sub: string;
  waits: boolean;
  times: Partial<Record<Stage, string>>;
  skipped: Stage[];
  tiles: Tile[];
  head: CHead;
  lines: CLine[];
  tellSub: string;
  returnAsk: BillAsk | null;
  /** An owing bill with money on it: its money is the question (OR24's order). */
  bill: boolean;
}

/** Where it stands; a cancelled order, the furthest it got: its track stopped at Checking whatever had been done (LINEUP Sa-31). */
export const stoppedAt = (o: Order): Stage => (o.cancelled ? STAGES[Math.max(0, ...o.stageLog.map((x) => STAGES.indexOf(x.stage)))] : o.stage);

export function orderView(b: Books, o: Order, now: Ms): OrderView {
  const who = shortName(b, o), ruth = byRole(b, 'manager'), rn = ruthName(b);
  // The Buyer's words on a line (SAL-1 · X-2, core/lineword.ts): never a tick for a line nobody has found.
  const dn = firstWord(byRole(b, 'buyer')?.name || 'The buyer'), sn = firstWord(byRole(b, 'sourcing')?.name || 'Sourcing');
  const buyMark = (l: Order['lines'][number], base: object, amount: number): CLine | null => {
    // A cancelled or voided order waits on nobody: its lines carry no "Needs a supplier" (LINEUP E-6-7).
    if (o.cancelled || o.voided) return null;
    if (l.state === 'nosupplier') return { ...base, amount, word: { text: 'Needs a supplier', tone: 'warn' }, mark: { k: 'wait', label: `Needs a supplier: ${dn} picks one` } } as CLine;
    if (l.state === 'notfound') return { ...base, amount, word: { text: 'Not found', tone: 'warn' }, mark: { k: 'wait', label: `Not found: ${dn} looks for another` } } as CLine;
    if (l.state === 'clientwaits') return { ...base, amount, word: { text: 'Client waits', tone: 'info' }, mark: { k: 'wait', label: `Client waits: ${sn} looks for it` } } as CLine;
    return null;
  };
  const holder = member(b, o.holderId), hn = holder ? firstWord(holder.name) : '';
  const waiting = o.lines.filter(waitsRuth), fresh = freshPrice(o), ret = openAsk(b, o, 'credit');
  const vn = firstWord(member(b, o.voidedBy)?.name || rn), vAt = o.voidedAt ? (dayOf(o.voidedAt) === dayOf(now) ? `today ${clock(o.voidedAt)}` : when(o.voidedAt, now)) : '';
  const logAt = (s: Stage) => o.stageLog.find((x) => x.stage === s)?.at;
  // Skipped: an order that started past Checking (all on our shelf), or a live one that went past a stage the log lacks
  // (OR31: Checking → Packing, Buying skipped). A delivered order's missing stage takes the next one's time.
  const at0 = stoppedAt(o);
  const missing = STAGES.slice(0, STAGES.indexOf(at0)).filter((s) => logAt(s) == null);
  const skipped = o.counter ? STAGES.slice(0, -1) : at0 === 'checking' || (logAt('checking') != null && at0 === 'delivered') ? [] : missing;
  const times: Partial<Record<Stage, string>> = {};
  STAGES.forEach((s) => { const a = logAt(s); if (a != null && !skipped.includes(s)) times[s] = railTime(a, now); });
  if (at0 === 'delivered' && o.deliveredAt) times.delivered = railTime(o.deliveredAt, now);
  STAGES.slice(0, STAGES.indexOf(at0)).reverse().forEach((s, i, l) => { if (!times[s] && !skipped.includes(s)) times[s] = i ? times[l[i - 1]] : times[at0]; });

  const ready = readyToCollect(o);
  let sub = '';
  // Called off before any bill (0177): "Cancelled", never "Checking · Not paid yet", a Bill or a Void (LINEUP E-6-5, E-6-6).
  if (o.cancelled) sub = `by ${vn}${vAt ? ' · ' + vAt : ''}`;
  else if (o.stage === 'checking') sub = waiting.length ? `${rn} decides ${counted(waiting.length, 'price')}` : creditWaits(b, o, dayOf(now)) ? `${rn} decides the credit` : orderOwes(o) > 0 && !leavesUnpaid(b, o) ? 'Not paid yet' : `${dn} ${o.lines.some((l) => l.from === 'none') ? 'finds a supplier' : 'asks the suppliers'}`;
  else if (fresh) sub = `${rn} set ${(fresh.price as number).toLocaleString('en-US')} · ${clock((fresh.priceReview as { at: number }).at)}`;
  else if (o.voided) sub = `Voided by ${vn}`;
  else if (o.stage === 'delivered') {
    const at = o.deliveredAt || o.stageAt;
    // Sold over the counter, or collected at the gate: neither went to a door (LINEUP A5-2).
    sub = daysApart(dayOf(at), dayOf(now)) < 7 ? `${o.counter ? 'At the counter' : isPickup(o) ? 'Collected' : 'At the door'} ${dayOf(at) === dayOf(now) ? clock(at) : `${weekday(at)} ${clock(at)}`}` : `Billed ${dayLabel(o.invoicedAt || at)}`;
  } else if (o.back) sub = `${o.back.why} · ${o.back.home ? `back in the yard ${clock(o.back.home)}` : 'coming back'}`;
  else if (ready) sub = 'at the gate';
  else if (o.stage === 'road') sub = `${hn} · left ${clock(o.stageAt)}`;
  else sub = skipped.length ? `${hn} · all on our shelf` : `${hn} · since ${clock(o.stageAt)}`;

  // The money tiles.
  const total = orderTotal(o), paid = o.paid, goneLines = dropped(o);
  const left: Tile = { k: `${who} pays`, v: total };
  if (o.stage === 'checking' && o.lines.some((l) => l.price == null && l.state !== 'dropped')) { left.k = 'Priced so far'; if (o.toldTotal) left.note = `told ${o.toldTotal.toLocaleString('en-US')}`; }
  else if (o.stage === 'buying' && goneLines.length) left.note = `${plural(2, shortItem(goneLines[0].name).split(' ').pop()?.toLowerCase() || '')} not in it`;
  else if (fresh) left.old = goodsTotal(o.lines.map((l) => (l === fresh ? { ...l, price: (fresh.priceReview as { was: number }).was } : l)));
  else if (o.stage !== 'checking' && o.stage !== 'buying' && !ret) left.note = besides(o) || counted(kept(o).length, 'line');
  // What came in, not the bill: a return can be asked on a bill still owed.
  if (ret) { left.k = `${who} paid`; left.v = paid; if (paid < total) left.note = `of ${total.toLocaleString('en-US')}`; }
  const billOwes = o.invoiced && !ret && !o.voided && orderOwes(o) > 0;
  const billDay = o.invoicedAt ? dayLabel(o.invoicedAt) : '';
  if (o.cancelled) { left.k = `Order ${orderNo(o.id)}`; left.note = undefined; }
  else if (billOwes || o.voided) { left.k = `Bill ${orderNo(o.id)}`; left.note = billDay; }
  if (o.voided || o.cancelled) { left.struck = true; left.pill = o.cancelled ? 'Cancelled' : 'Void'; }
  // A credit note came off the bill: say so, never "Not paid yet 0" (LINEUP E-4-4).
  const credited = !ret && !o.voided && !o.cancelled ? o.credited || 0 : 0;
  if (credited > 0) left.note = `${credited.toLocaleString('en-US')} credited`;
  let right: Tile;
  if (credited > 0 && total <= 0) right = { k: 'Credit note', v: credited, tone: 'good', note: 'nothing to pay' };
  else if (ret) right = { k: 'Credit asked', v: creditBack(o, ret.amount), tone: 'warn', dot: true };
  else if (o.cancelled) right = { k: 'Owes', v: 0, note: `${vn} cancelled it${vAt ? ' ' + vAt : ''}` };
  else if (o.voided) right = { k: 'Owes', v: 0, note: `${vn} voided it${vAt ? ' ' + vAt : ''}` };
  else if (billOwes) { const age = o.invoicedAt ? daysApart(dayOf(o.invoicedAt), dayOf(now)) : 0; right = { k: 'Owes', v: orderOwes(o), tone: 'warn', note: counted(age, 'day') }; }
  else if (paid >= total && total > 0) {
    const ms = [...new Set(o.payments.map((x) => ({ cash: 'cash', momo: 'mobile', bank: 'bank' })[x.method]))];
    right = { k: 'Paid', v: paid, tone: 'good', note: (!credited && overSay(paid, total, !!o.customerId)) || ms.join(' + ') };
  } else if (creditWaits(b, o, dayOf(now))) right = { k: 'On credit?', v: orderOwes(o), tone: 'warn', note: `${rn} decides` };
  else if (onCredit(b, o)) right = { k: 'On credit', v: orderOwes(o), note: 'pays later' };
  else if (depositCovers(b, o)) right = { k: 'Deposit', v: orderOwes(o), tone: 'good', note: 'covers it' };
  else right = { k: 'Not paid yet', v: orderOwes(o), tone: 'warn', note: fresh ? undefined : o.stage === 'buying' ? 'before it leaves' : o.stage === 'checking' && waiting.length && !o.toldTotal ? undefined : 'leaves when paid' };

  // The check list.
  const lines: CLine[] = o.lines.map((l) => {
    const base = { aisle: aisleOf(b, l), name: l.name, qty: shown(l).n, unit: shown(l).unit };
    if (l.state === 'dropped') return { ...base, note: 'not found', gone: true, mark: { k: 'no', label: 'Not found' } as Mark };
    // Called off: nothing came and nothing is coming, so no tick (LINEUP E-6-8).
    if (o.cancelled) return { ...base, gone: true, mark: { k: 'no', label: 'Cancelled' } as Mark };
    const amount = lineTotal(l), rv = l.priceReview;
    if (ret && o.stage === 'delivered') {
      const n = backLines(o, ret).find((x) => x.line === l)?.n || 0;
      return { ...base, amount, mark: n ? { k: 'back', n, label: `${n} coming back` } : { k: 'ok', label: 'Delivered' } };
    }
    if (o.stage === 'checking') {
      if (waitsRuth(l)) return { ...base, amount: l.price == null ? undefined : amount, word: l.price == null ? { text: 'Price coming', tone: 'warn' } : undefined,
        mark: { k: 'face', face: faceOfMember(ruth || (b.me)), label: l.price == null ? `Price coming: ${rn} decides` : `${rn} decides the price` } };
      // The Buyer's word comes before the price's tick: a line the Manager has priced and nobody has found yet is not "On the shelf" (LINEUP A2-2).
      const bw = buyMark(l, base, amount);
      if (bw) return bw;
      if (rv && l.from === 'shelf') return { ...base, amount, was: rv.was != null ? Math.round(rv.was * l.qty) : undefined, mark: { k: 'ok', at: clock(rv.at), label: `On the shelf; ${rn} ${rv.price === l.shopPrice ? 'kept' : 'set'} ${rv.price.toLocaleString('en-US')} at ${clock(rv.at)}` } };
      if (l.from === 'supplier') return l.state === 'waiting'
        ? { ...base, amount, mark: { k: 'spin', word: 'Order in', wordTone: 'info', label: 'Order in: the supplier is being asked' } }
        : { ...base, amount, word: { text: 'Order in', tone: 'info' }, mark: { k: 'ok', label: 'Order in: the supplier said yes' } };
      return { ...base, amount, mark: { k: 'ok', label: 'On the shelf' } };
    }
    if (o.stage === 'buying') {
      if (l === fresh && rv) return { ...base, amount, was: rv.was != null ? Math.round(rv.was * l.qty) : undefined, mark: { k: 'ok', at: clock(rv.at), label: `${rn} set ${rv.price.toLocaleString('en-US')} a ${unitA(l.unit)} at ${clock(rv.at)}` } };
      const bw = buyMark(l, base, amount);
      if (bw) return bw;
      if (l.state === 'waiting') return { ...base, amount, word: { text: `on the way${l.stateAt ? ' · ' + clock(l.stateAt) : ''}`, tone: 'info' }, mark: { k: 'wait', label: 'On the way' } };
      return { ...base, amount, mark: { k: 'ok', label: l.from === 'shelf' ? 'On the shelf' : 'The supplier said yes' } };
    }
    // Packing and after.
    // Under a rail where Packing was skipped the tick says Ready, never a packed time it did not have (OR38).
    if (l.state === 'packed' || o.stage !== 'packing') return { ...base, amount, mark: { k: 'ok', at: l.stateAt && o.stage === 'packing' ? clock(l.stateAt) : undefined, label: skipped.includes('packing') ? 'Ready' : l.stateAt ? `Packed at ${clock(l.stateAt)}` : 'Packed' } };
    return { ...base, amount, was: l === fresh && rv && rv.was != null ? Math.round(rv.was * l.qty) : undefined, mark: { k: 'spin', word: 'packing', label: 'Packing now' } };
  });
  const live = lines.filter((l) => !l.gone);
  const okN = live.filter((l) => l.mark.k === 'ok').length;
  const head: CHead = { title: `What ${who} ${o.cancelled ? 'asked for' : o.stage === 'delivered' ? 'got' : 'gets'}` };
  if (o.cancelled) { /* nothing to count */ }
  else if (o.stage === 'checking') { head.summary = `${lines.filter((l) => l.mark.k === 'ok').length} of ${lines.length}`; }
  else if (o.stage === 'packing') { head.summary = `${okN} of ${live.length} packed`; }
  else {
    head.pills = [{ k: 'ok', n: okN }];
    if (goneLines.length) head.pills.push({ k: 'no', n: goneLines.length });
    const back = live.filter((l) => l.mark.k === 'back').length;
    if (back) head.pills.push({ k: 'back', n: back });
  }

  // The Tell tile's sub.
  let tellSub = 'it\'s being checked';
  if (o.cancelled && !twinOf(b.orders, o, true)) tellSub = 'it is cancelled';
  else if (o.voided) tellSub = twinOf(b.orders, o, true) ? 'the copy is struck out' : 'it is struck out';
  else if (ret) tellSub = 'about the return';
  else if (billOwes && o.paid > 0) tellSub = 'what is owed';
  else if (o.stage === 'buying' && goneLines.length) tellSub = 'what was found';
  else if (o.stage === 'checking' && o.lines.some(priceUntold)) tellSub = 'a new price';
  // Only in Checking: past it the message says where the order is ("we are packing it now"), so the tile does too.
  else if (o.stage === 'checking' && waiting.length) tellSub = `${rn} is deciding`;
  else if (ready) tellSub = 'it\'s ready to collect';
  else tellSub = { checking: 'it\'s being checked', buying: 'it\'s being bought', packing: 'it\'s packing', road: 'it\'s on the way', delivered: 'it\'s delivered' }[o.stage];

  return { word: o.cancelled ? 'Cancelled' : ready ? 'Ready to collect' : undefined, ready, sub, waits: !o.cancelled && o.stage === 'checking' && (waiting.length > 0 || orderOwes(o) > 0), times, skipped, tiles: [left, right], head, lines, tellSub, returnAsk: ret, bill: billOwes && o.paid > 0 };
}
