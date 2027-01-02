/*
 * The end screen (route `decide/end`, { kind, id? }; boards Decide p3 "Listed", Decide p4 "Found · handed to
 * Denis", Prices p4 "Done for today"; Drop's "Not found" in the same shape). The navy hero with the tick and
 * what happened, who was pushed, the list it joins, and one button: Back to Today.
 */
import type { JSX } from 'preact';
import { counted, firstWord, orderNo } from '../../../core/names.ts';
import { lastCheck, priceUps, priceWord, type PriceMove } from '../../../core/sourcing/moves.ts';
import { share } from '../../../core/sourcing/prices.ts';
import { clients, leadAsker, listedThisWeek, pricesIn, roleWord, WORD } from '../../../core/sourcing/rules.ts';
import type { Ask, Asker, SourcingBooks } from '../../../core/sourcing/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import type { Params } from '../../../ui/stack.ts';
import { moves } from '../shell/daylog.ts';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { Head, PushRow } from './parts.tsx';
import { dayShort, hm, manager, qtyWord, unitOne } from './rules.ts';

type Kind = 'listed' | 'handed' | 'prices' | 'dropped';
interface View { title: string; sub: string[]; at: number | null; pushed: JSX.Element[]; rest: JSX.Element | null }

/** Who it was for: "Kato Construction · #0550" on an order, else "For Lubowa Builders · 2 pcs" (Pipeline p4, Decide p3). */
const forWord = (x: Asker, a: Ask): string => (x.orderId != null
  ? [x.client || '', orderNo(x.orderId)]
  : [x.client ? `For ${x.client}` : '', x.qty ? `${x.qty}${a.unit ? ' ' + a.unit : ''}` : qtyWord(a)]).filter(Boolean).join(' · ');
const pushed = (x: Asker): boolean => x.kind === 'sales' || x.kind === 'buyer' || x.kind === 'agent';

function view(b: SourcingBooks, kind: Kind, a: Ask | null, t: number): View | null {
  const sup = (id: string) => b.suppliers.find((s) => s.id === id)?.name || 'A supplier';
  const ruth = manager(b);
  if (kind === 'prices') {
    // Today's checks kept on this phone (core moves.ts): each one's time and the figure it replaced.
    const sh = share(b, t), checks = moves.value.filter((m): m is PriceMove => m.kind === 'prices'), ups = priceUps(checks);
    const confirmed = new Set(sh.doneRows.map((r) => r.supplierId));
    const bySup = new Map<string, string[]>();
    sh.doneRows.forEach((r) => bySup.set(r.supplierId, [...(bySup.get(r.supplierId) || []), r.item]));
    const rows = [...checks.filter((m) => confirmed.has(m.supplierId) && m === lastCheck(checks, m.supplierId)).map((m) => ({ sid: m.supplierId, at: m.at as number | null, line: priceWord(m) })),
      ...[...bySup.entries()].filter(([sid]) => !lastCheck(checks, sid)).map(([sid, items]) => ({ sid, at: null as number | null, line: items.length > 1 ? `${counted(items.length, 'price')} · ${items.join(', ')}` : items[0] }))];
    return {
      title: WORD.doneToday, sub: [`${sh.done} of ${sh.perDay} prices${ups.length ? ` · ${counted(ups.length, 'price')} up` : ''}`], at: checks.length ? checks[0].at : t,
      pushed: ruth ? ups.map((u, i) => <PushRow key={i} initials={ruth.initials} tint={ruth.tint} who={`${firstWord(ruth.name)} · Manager`} sub={`${u.item.split(' ')[0]} · ${fig(u.was)} → ${fig(u.now)}`} word="Cost up" />) : [],
      rest: (
        <>
          <Head title="Confirmed" count={rows.length} />
          <div class="ow-s-decide-list">
            {rows.map((r) => (
              <div key={r.sid} class="r tick"><span aria-hidden="true" class="ok"><Icon name="check" size={14} stroke={2.6} /></span>
                <span class="t"><b>{sup(r.sid)}</b><span class="mono">{r.line}</span></span>
                {r.at != null && <span class="mono">{hm(r.at)}</span>}</div>
            ))}
          </div>
        </>
      ),
    };
  }
  if (!a) return null;
  const best = pricesIn(a)[0] || null;
  const one = unitOne(best && best.unit !== 'pc' ? best.unit : a.unit);
  if (kind === 'handed' && a.clientWaits) {
    const who = b.team.find((m) => m.id === a.clientWaits?.by), buyer = a.askers.find((x) => x.kind === 'buyer');
    const name = who ? who.name : buyer ? buyer.name : 'the Buyer';
    return {
      title: `Found · handed to ${firstWord(name)}`, sub: [a.name, best ? `${sup(best.supplierId)} · ${fig(best.price as number)} a ${one === 'pc' ? 'piece' : one}` : ''],
      at: best ? best.answeredAt : t,
      pushed: [<PushRow key="b" initials={who ? who.initials : buyer ? buyer.initials : 'B'} tint={who ? who.tint : buyer ? buyer.tint : 't4'} who={`${firstWord(name)} · Buyer`}
        sub={[a.clientWaits.orderId != null ? orderNo(a.clientWaits.orderId) : '', a.clientWaits.client || ''].filter(Boolean).join(' · ')} word={WORD.found} />],
      rest: null,
    };
  }
  if (kind === 'dropped') {
    const cl = clients(a).filter(pushed);
    // The title on one line; the item and its reason once, under it.
    return {
      title: WORD.dropped, sub: [[a.name, a.dropped ? a.dropped.reason : ''].filter(Boolean).join(' · ')], at: a.dropped ? a.dropped.at : t,
      pushed: cl.map((x, i) => <PushRow key={i} initials={x.initials} tint={x.tint} who={roleWord(x)} sub={forWord(x, a)} word={WORD.dropped} />),
      rest: null,
    };
  }
  const hold = a.hold === 'stock' ? WORD.stock : WORD.client;
  const week = listedThisWeek(b, t);
  return {
    title: `${WORD.listed} · ${a.name}`, sub: [[hold, best ? sup(best.supplierId) : '', best ? fig(best.price as number) : ''].filter(Boolean).join(' · ')], at: a.listedAt,
    pushed: [
      ...clients(a).filter(pushed).map((x, i) => <PushRow key={i} initials={x.initials} tint={x.tint} who={roleWord(x)} sub={forWord(x, a)} word={WORD.listed} />),
      ...(ruth && a.idea != null ? [<PushRow key="ruth" initials={ruth.initials} tint={ruth.tint} who={`${firstWord(ruth.name)} · Manager`} sub="Sets the markup" word="Your markup idea" />] : []),
    ],
    rest: week.length ? (
      <>
        <Head title="Listed this week" count={week.length} />
        <div class="ow-s-decide-list">
          {week.map((x) => {
            const f = leadAsker(x);
            return (
              <div key={x.id} class="r">
                {f && <Avatar initials={f.initials} tint={f.tint} size={24} />}
                <b class={x.id === a.id ? '' : 'soft'}>{x.name}</b>
                <span class={'mono ' + (x.id === a.id ? 'g' : '')}>{x.listedAt ? dayShort(x.listedAt, t) : ''}</span>
              </div>
            );
          })}
        </div>
      </>
    ) : null,
  };
}

export function End(p: { params: Params }): JSX.Element | null {
  const b = books.value, t = now.value;
  if (!b) return null;
  const kind = (String(p.params.kind || 'listed') as Kind);
  const a = p.params.id ? b.asks.find((x) => x.id === p.params.id || (!!x.agentAsk && `agent:${x.agentAsk}` === p.params.id)) || null : null; // an agent's ask gets its own id once Moses moves it
  const v = view(b, kind, a, t) || { title: 'Done', sub: [], at: null, pushed: [], rest: null };
  return (
    <main class="ow-s-decide-end">
      <div class="ow-s-decide-endhero">
        <span aria-hidden="true" class={kind === 'dropped' ? 'd off' : 'd'}><Icon name={kind === 'dropped' ? 'close' : 'check'} size={36} stroke={2.6} /></span>
        <h1>{v.title}</h1>
        {v.sub.filter(Boolean).map((s, i) => <span key={i} class="mono s">{s}</span>)}
      </div>
      <div class="ow-s-decide-endbody">
        {v.pushed.length > 0 && <Head title="Pushed" count={v.at ? hm(v.at) : undefined} />}
        {v.pushed.length > 0 && <div class="ow-s-decide-pushes">{v.pushed}</div>}
        {v.rest}
        <Button kind="navy" class="ow-s-decide-pill" onClick={() => nav.home()}>{WORD.back}</Button>
      </div>
    </main>
  );
}
