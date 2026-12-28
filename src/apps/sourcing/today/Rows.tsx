/*
 * Today's rows, one per kind of the core's lists (core/sourcing/rules.ts), drawn with the one Row:
 *
 *   NeedView      Needs you: Client waits (Ask) · a supplier to ask (Ask) · nobody sells it (Ask) ·
 *                 a search that found nothing (Same / Ask for it) · Decide (Per client + Stock it, or Drop)
 *   DecideRow     the Decide card: who asked, the bell of List it, each supplier's bar, Per client / Stock it
 *   WaitView      Waiting on others: "Asked · 09:12", what was asked, Price · All same + Some changed · No reply
 *   CleanView     Clean-up: Merge (the slide sheet) · Same item · Apply · Move to {aisle} (10 s Undo)
 *
 * The body of a row opens its detail by id (BUILD.md "Today opens the others by id").
 */
import type { JSX } from 'preact';
import { firstWord, initials } from '../../../core/names.ts';
import { clients, leadAsker, seesWord, stageOf, WORD, type CleanRow, type NeedRow, type WaitRow } from '../../../core/sourcing/rules.ts';
import type { Ask, Asker, SourcingBooks } from '../../../core/sourcing/types.ts';
import { weekday, whenShort } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { askSupplier, held, onRow } from './actions.ts';
import { FromChip, Lead, Mono, Pill, Row, Seen } from './Row.tsx';
import { askWords, priceLine, quoteBars } from './rules.ts';
import { act, now } from '../shell/store.ts';

const supName = (b: SourcingBooks, id: string): string => b.suppliers.find((s) => s.id === id)?.name || 'A supplier';
const memberName = (b: SourcingBooks, id: string | null): string => (id && (b.team.find((m) => m.id === id) || b.agents.find((a) => a.id === id))?.name) || '';
const supLead = (b: SourcingBooks, id: string): JSX.Element => <Lead text={initials(supName(b, id))} />;

/** The From chips of an ask (every asker who is a person or the website). */
function froms(a: Ask): JSX.Element[] {
  return a.askers.filter((x) => x.kind !== 'me').map((x) => <FromChip key={`${x.kind}:${x.by}:${x.orderId}`} asker={x} />);
}

/** What the asker's app shows after this move (eye), when it shows anything. */
function eye(x: Asker | null, stage: Parameters<typeof seesWord>[1]): JSX.Element | null {
  const w = x && seesWord(x, stage);
  if (!w) return null;
  const [who, word] = w.split(' · ');
  return <Seen who={who} word={word} tone={word === WORD.asked ? 'warn' : 'good'} />;
}

/** The bell of List it: the asker is pushed "Listed" (request.listed). */
function listedBell(a: Ask): JSX.Element | null {
  const x = a.askers.find((y) => y.kind === 'sales' || y.kind === 'agent' || y.kind === 'buyer');
  return x ? <Seen bell who={firstWord(x.name)} word={WORD.listed} /> : null;
}

export function NeedView(p: { b: SourcingBooks; r: NeedRow }): JSX.Element {
  const { b, r } = p;
  if (r.kind === 'waits') {
    const x = r.ask.clientWaits ? r.ask.askers.find((y) => y.kind === 'buyer') || leadAsker(r.ask) : leadAsker(r.ask);
    const sid = r.supplierId;
    return (
      <Row k={r.key} lead={sid ? supLead(b, sid) : <Lead local="asked" />} title={r.ask.name}
        label={`${r.ask.name}, ${x ? 'from ' + firstWord(x.name) + ', ' : ''}client waits${sid ? ', ask ' + supName(b, sid) : ''}`}
        on={() => nav.push('decide/ask', sid ? { supplier: sid } : { ask: r.ask.id })} onLabel={`${r.ask.name}: read the message`}
        sub={<>{x && <FromChip asker={x} />}{r.ask.qty != null && <Mono>{`${r.ask.qty}${r.ask.unit ? ' ' + r.ask.unit : ''}`}</Mono>}</>}
        lines={[<><span class="ow-s-today-warnchip">{WORD.clientWaits}</span>{eye(x, 'looking')}</>]}
        pills={[{ word: WORD.ask, label: sid ? `Ask ${supName(b, sid)} for ${r.ask.name} on WhatsApp` : `Ask for ${r.ask.name}: pick a supplier`,
          on: () => (sid ? askSupplier(r.key, sid, [r.ask.id]) : nav.push('decide/ask', { ask: r.ask.id })) }]} />
    );
  }
  if (r.kind === 'ask') {
    const asks = r.asks;
    const lead = asks.length === 1 ? leadAsker(asks[0]) : null;
    const what = asks.length ? `${asks.map((a) => a.name).join(', ')}${r.prices.length ? ` and ${r.prices.length} price${r.prices.length === 1 ? '' : 's'}` : ''}` : `${r.prices.length} price${r.prices.length === 1 ? '' : 's'}`;
    return (
      <Row k={r.key} lead={supLead(b, r.supplierId)} title={supName(b, r.supplierId)}
        on={() => nav.push('decide/ask', { supplier: r.supplierId })} onLabel={`${supName(b, r.supplierId)}: read the message`}
        sub={<Mono>{askWords(r, now.value)}</Mono>}
        lines={asks.length ? [<>{lead && lead.kind !== 'me' && <FromChip asker={lead} />}{eye(lead, 'looking')}</>] : []}
        pills={[{ word: WORD.ask, label: asks.length ? `Ask ${supName(b, r.supplierId)} for ${what} on WhatsApp` : `Ask ${supName(b, r.supplierId)} to confirm ${what} on WhatsApp`,
          on: () => askSupplier(r.key, r.supplierId, asks.map((a) => a.id)) }]} />
    );
  }
  if (r.kind === 'nobody') {
    return (
      <Row k={r.key} lead={<Lead local="asked" />} title={r.ask.name} sub={<Mono>Nobody sells it yet</Mono>}
        lines={[<>{froms(r.ask)}</>]}
        pills={[{ word: WORD.ask, label: `Ask for ${r.ask.name}: pick a supplier`, on: () => nav.push('decide/ask', { ask: r.ask.id }) }]} />
    );
  }
  if (r.kind === 'miss') {
    const g = r.group, c = r.closest;
    return (
      <Row k={r.key} lead={<Lead local="looking" />} title={g.label} label={`${g.label}, ${WORD.foundNothing}, ${g.misses.length} times`}
        on={() => nav.push('capture/miss', { key: g.key })} onLabel={`${g.label}: who searched`}
        sub={<Mono>{`${WORD.foundNothing} · ${g.misses.length}×`}</Mono>}
        lines={c ? [<><Mono strong>{`${c.name}?`}</Mono><Mono>{`${c.stock} on the shelf`}</Mono></>] : []}
        pills={[c ? { word: WORD.same, label: `Same as ${c.name}, undo 10 seconds`, on: () => held(r.key, `${WORD.same} · ${c.name}`, 'missSame', [g.norms, c.id]) }
          : { word: WORD.askFor, label: `Ask for ${g.label}`, on: () => { void onRow(r.key, async () => { await act('missAskFor', g.label, g.norms); return { kept: false }; }, () => undefined); } }]} />
    );
  }
  return <DecideRow b={b} ask={r.ask} drop={r.drop} k={r.key} />;
}

/** The Decide card (Today p3): bars per supplier, Per client (navy) and Stock it; with 0 clients, Drop. */
export function DecideRow(p: { b: SourcingBooks; ask: Ask; drop: boolean; k: string }): JSX.Element {
  const { b, ask: a } = p;
  const bars = quoteBars(a);
  if (p.drop) {
    const best = bars[0];
    const seen = a.seen ? ` · seen at a rival shop · ${weekday(a.createdAt)}` : '';
    return (
      <Row k={p.k} lead={<Lead local="priced" />} title={a.name} label={`${a.name}, ${stageOf(a)}, nobody asked`}
        on={() => nav.push('today/stage', { stage: stageOf(a), ask: a.id })}
        sub={<Mono>{best && best.price != null ? `${supName(b, best.supplierId)} ${fig(best.price)}` : WORD.noReply}</Mono>}
        lines={[<Mono>{`${clients(a).length} clients${seen}`}</Mono>]}
        pills={[{ word: WORD.drop, label: `Drop ${a.name}: opens the slide`, on: () => nav.push('decide/drop', { ask: a.id }) }]} />
    );
  }
  return (
    <div class="ow-s-today-decide" aria-label={`${a.name}, ${a.askers.map((x) => 'from ' + firstWord(x.name)).join(', ')}`}>
      <div class="ow-s-today-decide-top">
        <Lead local="scales" tone="decide" />
        <div class="ow-s-today-decide-t">
          <button type="button" class="ow-s-today-row-name" onClick={() => nav.push('today/stage', { stage: stageOf(a), ask: a.id })}>{a.name}</button>
          <span class="ow-s-today-decide-chips">{froms(a)}{listedBell(a)}</span>
          <span class="ow-s-today-bars">
            {bars.map((q) => (
              <span key={q.supplierId} class={cx('ow-s-today-bar', q.price == null && 'none')}>
                <span class="n">{supName(b, q.supplierId)}</span>
                {q.price != null && <i style={{ width: `${Math.max(8, q.pct)}%` }} class={q.best ? 'best' : undefined} />}
                <span class={cx('mono v', q.best && 'best')}>{q.word}</span>
              </span>
            ))}
          </span>
        </div>
      </div>
      <div class="ow-s-today-decide-pills">
        <Pill word={WORD.client} label="Per client: open the List sheet" on={() => nav.push('decide/list', { ask: a.id, hold: 'client' })} />
        <Pill word={WORD.stock} label="Stock it: open the List sheet" outline on={() => nav.push('decide/list', { ask: a.id, hold: 'stock' })} />
      </div>
    </div>
  );
}

/** Waiting on others: what Moses asked a supplier, and the pills to enter their WhatsApp answer when it comes. */
export function WaitView(p: { b: SourcingBooks; r: WaitRow }): JSX.Element {
  const { b, r } = p;
  const name = supName(b, r.supplierId);
  const asked = `${WORD.asked} · ${whenShort(r.askedAt, now.value)}${r.pills ? '' : ` · ${WORD.noReply}`}`;
  const lines = [
    ...r.asks.map((a) => {
      const st = stageOf(a);
      return `${a.name} · ${st === 'looking' ? WORD.newAsk : (st === 'listed' && a.listedAt ? `${WORD.listed} · ${whenShort(a.listedAt, now.value)}` : WORD[st === 'found' ? 'found' : 'priced'])}`;
    }),
    ...(r.prices.length ? [priceLine(r.prices)] : []),
  ];
  const pills = r.pills === 'price'
    ? [{ word: WORD.price, label: `Price: type what ${name} said`, on: () => nav.push('decide/price', { supplier: r.supplierId }) }]
    : r.pills === 'prices'
      ? [{ word: WORD.allSame, label: `All same: ${name}'s ${r.prices.length} prices are still right, undo 10 seconds`, on: () => held(r.key, `${WORD.allSame} · ${name}`, 'pricesSame', [r.supplierId]) },
        { word: WORD.someChanged, label: `Some changed: type ${name}'s new prices`, outline: true, on: () => nav.push('decide/price', { supplier: r.supplierId }) }]
      : [];
  return (
    <Row k={r.key} lead={supLead(b, r.supplierId)} title={name} label={`${name}, asked at ${whenShort(r.askedAt, now.value)}`}
      on={() => nav.push('suppliers/one', { id: r.supplierId })} onLabel={`${name}: their page`}
      sub={<Mono>{asked}</Mono>} pills={pills}
      lines={lines.length ? [<span class="ow-s-today-lines">{lines.map((l) => <Mono key={l}>{l}</Mono>)}</span>] : []} />
  );
}

export function CleanView(p: { b: SourcingBooks; r: CleanRow }): JSX.Element {
  const { b, r } = p;
  if (r.kind === 'merge') {
    const { keep, fold } = r.pair;
    return (
      <Row k={r.key} lead={<Lead local="merge" />} title={keep.name} sub={<Mono>{`= ${fold.name}? · ${r.pair.keepPrices} vs ${r.pair.foldPrices}`}</Mono>}
        pills={[{ word: WORD.merge, label: `Merge ${fold.name} into ${keep.name}: opens the slide`, on: () => nav.push('decide/merge', { keep: keep.id, fold: fold.id }) }]} />
    );
  }
  if (r.kind === 'same') {
    const { a, b: other } = r.pair;
    const who = firstWord(memberName(b, r.pair.by));
    return (
      <Row k={r.key} lead={<Lead local="same" />} title={other.name} sub={<Mono>{`= ${a.name}?`}</Mono>}
        lines={who ? [<Seen who={`${who}’s app`} word={WORD.sameItem} />] : []}
        pills={[{ word: WORD.sameItem, label: `Same item: keep ${a.name}, undo 10 seconds`,
          on: () => held(r.key, WORD.sameItem, 'sameItem', [a.id, other.id, r.pair.fixId], { title: `${WORD.sameItem} · ${a.name}`, sub: '', eye: who ? { who: `${who}’s app`, word: WORD.sameItem } : undefined }) }]} />
    );
  }
  if (r.kind === 'fix') {
    const f = r.fix, x = f.fixes.find((y) => y.field !== 'same') || f.fixes[0];
    const by = b.team.find((m) => m.id === f.by);
    const sup = supName(b, f.supplierId), who = by ? firstWord(by.name) : '';
    const asker: Asker | null = by ? { kind: 'buyer', by: by.id, name: by.name, initials: by.initials, tint: by.tint, client: null, customerId: null, orderId: null, qty: null, at: f.at } : null;
    return (
      <Row k={r.key} lead={<Lead icon={x.field === 'phone' ? 'phone' : 'pen'} />} title={`${sup} · ${x.field}`}
        sub={asker ? <FromChip asker={asker} word={`From ${who} · Buyer`} /> : undefined}
        lines={[<Mono>{`${x.was} → ${x.now}`}</Mono>, who ? <Seen who={`${who}’s app`} word="Applied" /> : null]}
        pills={[{ word: WORD.apply, label: `Apply ${who ? who + '’s' : 'the'} fix, undo 10 seconds`,
          on: () => held(r.key, 'Applied', 'applyFix', [f.id], { title: `Applied · ${sup}`, sub: '', eye: who ? { who: `${who}’s app`, word: 'Applied' } : undefined }) }]} />
    );
  }
  const it = r.item;
  return (
    <Row k={r.key} lead={<Lead local="move" />} title={it.name} sub={<Mono>{`in ${it.aisle || 'no aisle'}`}</Mono>}
      lines={[<Mono>{`${r.n} of ${r.total} like it are in ${r.to}`}</Mono>]}
      pills={[{ word: `${WORD.moveTo} ${r.to}`, label: `Move to ${r.to}, undo 10 seconds`,
        on: () => held(r.key, `Moved to ${r.to}`, 'moveAisle', [it.id, r.to], { title: `In ${r.to} · ${it.name}`, sub: `${it.stock} on the shelf` }) }]} />
  );
}
