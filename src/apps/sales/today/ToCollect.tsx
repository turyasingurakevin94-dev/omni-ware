/*
 * TD05 · To collect: what the 4 who owe owe the shop, split past and under the 21-day hold, with
 * the part Accounts is checking hatched. Past 21 days: take it now (Play all, or one by one).
 * First, orders packed and waiting at the gate for their money: each with its Take (LINEUP Sa-22).
 * Under: a held order's money first (Mukono: 780,000 + #0551), else a reminder on WhatsApp.
 */
import { useWaits } from '../../../core/fresh.ts';
import { ageSay } from '../../../core/owing.ts';
import type { JSX } from 'preact';
import { promiseAhead } from '../../../core/customers.ts';
import { money, short } from '../../../core/money.ts';
import { counted, firstWord, orderNo, sayName } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Books, Order } from '../../../core/types.ts';
import { orderOwes } from '../../../core/money.ts';
import { GroupCard } from '../../../ui/ActRow.tsx';
import { Avatar, PLAIN } from '../../../ui/Avatar.tsx';
import { FullSheet, TitleHead } from '../../../ui/FullSheet.tsx';
import { Duo, Icon, phWhatsapp } from '../../../ui/icons.tsx';
import { PlayAll, SectionHead } from '../../../ui/SectionHead.tsx';
import { Tap } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { callTab } from '../shell/tabs.ts';
import { books, chats, now } from '../shell/store.ts';
import { custOf, gateOrders, holdOf, owing, promiseToShow, takeHeld, takeOf, type Owing } from './data.ts';
import { go } from './go.ts';
import './collect.css';

export function ToCollect(): JSX.Element {
  // They come from the gate to pay: the order packed a moment ago is here within 10 seconds (it took 40, #0768).
  useWaits(true);
  const b = books.value, n = now.value;
  if (!b) return <main class="td-wait" aria-busy="true" />;
  const all = owing(b, n), sum = all.reduce((s, w) => s + w.owes, 0);
  const past = all.filter((w) => w.past > 0).sort((x, y) => y.age - x.age), under = all.filter((w) => w.past === 0).sort((x, y) => Number(!!y.held) - Number(!!x.held) || y.owes - x.owes);
  const take = past.reduce((s, w) => s + w.take, 0), underSum = under.reduce((s, w) => s + w.under, 0), checked = all.reduce((s, w) => s + w.checked, 0);
  const gate = gateOrders(b), gateSum = gate.reduce((s, o) => s + orderOwes(o), 0);
  const pastNotChecked = all.reduce((s, w) => s + w.past - w.checked, 0);
  return (
    <FullSheet onBack={() => nav.back()} backLabel="Back to Today" head={
      <TitleHead title="To collect" sub={all.length || !gate.length ? `${counted(all.length, 'customer')} ${all.length === 1 ? 'owes' : 'owe'} the shop` : `${counted(gate.length, 'order')} at the gate`} onClose={() => nav.back()}>
        {(all.length > 0 || !gate.length) && <div class="td-col-pic">
          <span class="td-col-fig"><span>UGX</span><span class="mono">{money(sum)}</span></span>
          {/* One age only: the figure says it all, a bar of one colour says nothing. */}
          {[pastNotChecked, underSum, checked].filter((x) => x > 0).length > 1 && <>
          <span role="img" aria-label={`${money(pastNotChecked)} past 21 days, ${money(underSum)} under 21 days, ${money(checked)} being checked`} class="td-col-bar">
            {pastNotChecked > 0 && <span class="take" style={{ flex: pastNotChecked }} />}{underSum > 0 && <span class="under" style={{ flex: underSum }} />}{checked > 0 && <span class="chk" style={{ flex: checked }} />}
          </span>
          <span class="td-col-key">
            {take > 0 && <span class="take"><span aria-hidden="true" />Take <b class="mono">{money(take)}</b></span>}
            {underSum > 0 && <span class="under"><span aria-hidden="true" />Under 21 days</span>}
            {checked > 0 && <span class="chk"><span aria-hidden="true" />Being checked</span>}
          </span>
          </>}
        </div>}
      </TitleHead>
    }>
      {gate.length > 0 && <SectionHead title="At the gate" meta={money(gateSum)} />}
      {gate.length > 0 && <GroupCard>{gate.map((o) => <GateRow key={o.id} b={b} o={o} />)}</GroupCard>}
      {past.length > 0 && <SectionHead title="Past 21 days" after={gate.length > 0} right={<PlayAll count={past.length} amount={short(take)} on={() => go('customers/pay', { ...takeOf(past[0], true), then: past.slice(1).map((w) => w.c.id).join(',') })} />} />}
      {past.length > 0 && <GroupCard>{past.map((w) => <OweRow key={w.c.id} b={b} w={w} past />)}</GroupCard>}
      {under.length > 0 && <SectionHead title="Under 21 days" meta={money(underSum)} after />}
      {under.length > 0 && <GroupCard>{under.map((w) => <OweRow key={w.c.id} b={b} w={w} />)}</GroupCard>}
    </FullSheet>
  );
}

/** An order packed and waiting: the yard hands it over once this is taken. */
function GateRow(p: { b: Books; o: Order }): JSX.Element {
  const { o } = p, c = custOf(p.b, o.customerId), name = c ? c.name : o.client.name, owes = orderOwes(o);
  return (
    <div class="td-owe tight">
      <div class="td-owe-r">
        <Tap on={() => go('orders/order', { id: o.id })} class="td-owe-who">
          <Avatar initials={c ? c.initials : 'WI'} tint={c ? c.tint : 't4'} size={40} />
          <span class="td-owe-t"><span>{name}</span><span>{`${orderNo(o.id)} · packed`}</span></span>
        </Tap>
        <Tap on={() => go('customers/pay', { customer: o.customerId || '', order: o.id })} label={`Take ${money(owes)} from ${sayName(name)} for ${orderNo(o.id)}`} class="td-owe-take"><span>Take <span class="mono">{money(owes)}</span></span></Tap>
      </div>
    </div>
  );
}

function OweRow(p: { b: Books; w: Owing; past?: boolean }): JSX.Element {
  const { b, w } = p, c = w.c, today = dayOf(now.value), who = sayName(c.name);
  const open = () => go('customers/customer', { id: c.id });
  // TD05: the "being checked" chip opens that bill's sheet (CU12); Mukono's row, with an order held for the money, opens their order (SL30).
  const chk = w.bills.find((x) => x.checked);
  const openChecked = () => { if (chk && chk.orderId != null) void callTab('customers', 'openBillChecked', c.id, chk.orderId); else open(); };
  const takeBills = w.bills.filter((x) => x.past && !x.checked), checker = b.members.find((m) => m.role === 'accounts');
  const promise = promiseToShow(b, c, today), ahead = promiseAhead(b, c, today);
  const chat = chats.value ? chats.value.chats.find((x) => x.customerId === c.id) : null;
  const amount = p.past ? w.take : w.held ? takeHeld(w) : 0;
  const sub = p.past && takeBills.length === 1 && takeBills[0].orderId ? `${orderNo(takeBills[0].orderId)} · ${counted(takeBills[0].age, 'day')}`
    : amount > 0 ? `${ageSay(w)} · ${counted(w.bills.length, 'bill')}`
    : <><span class="mono">{money(w.owes)}</span>{w.undated ? ' · no date' : ahead ? ` · promised ${dayLabel(ahead.on)}` : ` · hold ${dayLabel(holdOf(w, b) || today)}`}</>;
  const pay = () => go('customers/pay', takeOf(w, !!p.past));
  return (
    <div class={'td-owe' + (amount > 0 && !(w.checked > 0 || w.held || promise) ? ' tight' : '')}>
      <div class="td-owe-r">
        <Tap on={w.held ? () => go('sell/order', { customer: c.id }) : open} class="td-owe-who">
          <Avatar initials={c.initials} tint={c.tint} size={40} />
          <span class="td-owe-t"><span>{c.name}</span><span>{sub}</span></span>
        </Tap>
        {amount > 0
          ? <Tap on={pay} label={`Take ${money(amount)} from ${who}${w.held ? `: ${money(w.owes)} owed and ${orderNo(w.held.id)}` : ''}`} class="td-owe-take"><span>Take <span class="mono">{money(amount)}</span></span></Tap>
          : <Tap on={() => (chat ? go('chats/chat', { id: chat.id }) : open())} label={`Remind ${who} on WhatsApp`} class="td-owe-wa"><Duo i={phWhatsapp} size={19} color="#0F6B43" /></Tap>}
      </div>
      {(w.checked > 0 || w.held || promise) && (
        <div class="td-owe-x">
          {w.checked > 0 && checker && (
            <Tap on={openChecked} class="td-owe-chk"><span><Avatar initials={checker.initials} tint={checker.tint} size={20} style={PLAIN} /><span class="mono">{money(w.checked)}</span>{` being checked · ${firstWord(checker.name)}`}</span></Tap>
          )}
          {w.held && <span class="mono td-owe-sum">{`${money(w.owes)} + ${orderNo(w.held.id)} ${money(takeHeld(w) - w.owes)}`}</span>}
          {promise && (
            <span class={'td-owe-prom' + (promise.on < today ? ' missed' : '')}><Icon name="calendar" size={13} stroke={2.2} />
              {promise.amount ? <>Promised <span class="mono">{money(promise.amount)}</span></> : 'Promised to pay'}{promise.on === today ? ' · today' : ` · missed ${dayLabel(promise.on)}`}</span>
          )}
        </div>
      )}
    </div>
  );
}
