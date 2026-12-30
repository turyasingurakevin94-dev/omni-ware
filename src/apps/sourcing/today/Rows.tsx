/*
 * Today's rows, one per kind of the core's lists (core/sourcing/rules.ts), drawn with the one Row:
 *
 *   NeedView      Needs you: Client waits (Ask) · a supplier to ask (Ask) · nobody sells it (Ask) ·
 *                 a search that found nothing (Same / Ask for it) · Decide (Per client + Stock it, or Drop)
 *                 a supplier's new price, an item they offer: Said.tsx
 *   DecideRow     the Decide card: who asked, the bell of List it, each supplier's bar, Per client / Stock it
 *   WaitView      Waiting on others: "Asked · 09:12", what was asked, Price · All same + Some changed · No reply
 *   CleanView     Clean-up: Merge (the slide sheet) · Same item · Apply · Move to {aisle} (10 s Undo)
 *
 * The body of a row opens its detail by id (BUILD.md "Today opens the others by id").
 */
import type { JSX } from 'preact';
import { firstWord, initials } from '../../../core/names.ts';
import { clients, leadAsker, stageOf, WORD, type CleanRow, type NeedRow, type WaitRow } from '../../../core/sourcing/rules.ts';
import type { Ask, Asker, SourcingBooks } from '../../../core/sourcing/types.ts';
import { weekday, whenShort } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { nav } from '../shell/nav.ts';
import { askSupplier, held, onRow } from './actions.ts';
import { EyeLine, FromChip, Sees } from '../parts/marks.tsx';
import { Lead, Mono, Pill, Row } from './Row.tsx';
import { askWords, priceLine, quoteBars } from './rules.ts';
import { act, now } from '../shell/store.ts';
import { OfferRow, SaidRow, StillRow } from './Said.tsx';
import { how } from '../suppliers/ask.ts';

const supName = (b: SourcingBooks, id: string): string => b.suppliers.find((s) => s.id === id)?.name || 'A supplier';
const memberName = (b: SourcingBooks, id: string | null): string => (id && (b.team.find((m) => m.id === id) || b.agents.find((a) => a.id === id))?.name) || '';
const supLead = (b: SourcingBooks, id: string): JSX.Element => <Lead text={initials(supName(b, id))} />;

/** The From chips of an ask (every asker who is a person or the website). */
function froms(a: Ask): JSX.Element[] {
  return a.askers.filter((x) => x.kind !== 'me').map((x) => <FromChip key={`${x.kind}:${x.by}:${x.orderId}`} x={x} />);
}

/** The bell of List it: the asker is pushed "Listed" (request.listed). */
function listedBell(a: Ask): JSX.Element | null {
  const x = a.askers.find((y) => y.kind === 'sales' || y.kind === 'agent' || y.kind === 'buyer');
  return x ? <Sees bell who={firstWord(x.name)} word={WORD.listed} /> : null;
}

export function NeedView(p: { b: SourcingBooks; r: NeedRow }): JSX.Element {
  const { b, r } = p;
  if (r.kind === 'waits') {
    const x = r.ask.clientWaits ? r.ask.askers.find((y) => y.kind === 'buyer') || leadAsker(r.ask) : leadAsker(r.ask);
    const sid = r.supplierId;
    return (
      <Row k={r.key} lead={sid ? supLead(b, sid) : <Lead icon="asked" />} title={r.ask.name}
        label={`${r.ask.name}, ${x ? 'from ' + firstWord(x.name) + ', ' : ''}client waits${sid ? ', ask ' + supName(b, sid) : ''}`}
        on={() => nav.push('decide/ask', sid ? { supplier: sid } : { ask: r.ask.id })} onLabel={`${r.ask.name}: read the message`}
        sub={<>{x && <FromChip x={x} />}{r.ask.qty != null && <Mono>{`${r.ask.qty}${r.ask.unit ? ' ' + r.ask.unit : ''}`}</Mono>}</>}
        lines={[<><span class="ow-s-today-warnchip">{WORD.clientWaits}</span>{x && <EyeLine x={x} stage="looking" />}</>]}
        pills={[{ word: WORD.ask, label: sid ? `Ask ${supName(b, sid)} for ${r.ask.name} ${how(b, sid)}` : `Ask for ${r.ask.name}: pick a supplier`,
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
        lines={asks.length ? [<>{lead && lead.kind !== 'me' && <FromChip x={lead} />}{lead && <EyeLine x={lead} stage="looking" />}</>] : []}
        pills={[{ word: WORD.ask, label: asks.length ? `Ask ${supName(b, r.supplierId)} for ${what} ${how(b, r.supplierId)}` : `Ask ${supName(b, r.supplierId)} to confirm ${what} ${how(b, r.supplierId)}`,
          on: () => askSupplier(r.key, r.supplierId, asks.map((a) => a.id)) }]} />
    );
  }
  if (r.kind === 'nobody') {
    return (
      <Row k={r.key} lead={<Lead icon="asked" />} title={r.ask.name} sub={<Mono>{r.ask.quotes.some((q) => q.no) ? `Not found · ${r.ask.quotes.filter((q) => q.no).map((q) => firstWord(supName(b, q.supplierId))).join(', ')}` : 'Nobody sells it yet'}</Mono>}
        on={() => nav.push('decide/ask', { ask: r.ask.id })} onLabel={`${r.ask.name}: who to ask`}
        lines={[<>{froms(r.ask)}</>]}
        pills={[{ word: WORD.ask, label: `Ask for ${r.ask.name}: pick a supplier`, on: () => nav.push('decide/ask', { ask: r.ask.id }) }]} />
    );
  }
  if (r.kind === 'miss') {
    const g = r.group, c = r.closest;
    return (
      <Row k={r.key} lead={<Lead icon="search" />} title={g.label} label={`${g.label}, ${WORD.foundNothing}, ${g.misses.length} times`}
        on={() => nav.push('capture/miss', { key: g.key })} onLabel={`${g.label}: who searched`}
        sub={<Mono>{`${WORD.foundNothing} · ${g.misses.length}×`}</Mono>}
        lines={c ? [<><Mono strong>{`${c.name}?`}</Mono><Mono>{`${c.stock} on the shelf`}</Mono></>] : []}
        pills={[c ? { word: WORD.same, label: `Same as ${c.name}, undo 10 seconds`, on: () => held(r.key, `${WORD.same} · ${c.name}`, 'missSame', [g.norms, c.id]) }
          : { word: WORD.askFor, label: `Ask for ${g.label}`, on: () => { void onRow(r.key, async () => { await act('missAskFor', g.label, g.norms); return { kept: false }; }, () => undefined); } }]} />
    );
  }
  if (r.kind === 'said') return <SaidRow b={b} x={r.said} k={r.key} />;
  if (r.kind === 'still') return <StillRow b={b} sid={r.supplierId} said={r.said} k={r.key} />;
  return <DecideRow b={b} ask={r.ask} drop={r.drop} k={r.key} />;
}

/** + Supplier: one more supplier for an ask not listed yet, to ask or with their price in hand (board "+ Supplier"). */
export function AddSupplier(p: { a: Ask }): JSX.Element {
  return (
    <button type="button" class="ow-s-today-add" aria-label={`Add a supplier for ${p.a.name}`} onClick={(e) => { e.stopPropagation(); nav.push('decide/ask', { ask: p.a.id, add: 1 }); }}>
      <Icon name="plus" size={16} stroke={2.2} />Supplier
    </button>
  );
}

/** The Decide card (Today p3): bars per supplier, Per client (navy) and Stock it; with 0 clients, Drop, and List it once it has a price (first, when it was seen at a shop). */
export function DecideRow(p: { b: SourcingBooks; ask: Ask; drop: boolean; k: string }): JSX.Element {
  const { b, ask: a } = p;
  const bars = quoteBars(a);
  // Seen at a shop and priced, nobody has to ask for it: listing it is what it was seen for (Kevin, 30 Dec 2026).
  const listIt = { word: WORD.list, label: `List ${a.name}: opens the List sheet`, on: () => nav.push('decide/list', { ask: a.id, hold: 'stock' }) };
  const dropIt = { word: WORD.drop, label: `Drop ${a.name}: opens the slide`, on: () => nav.push('decide/drop', { ask: a.id }) };
  const best = bars[0], hasPrice = !!best && best.price != null;
  // No bars (Kevin, 30 Dec 2026): each supplier a line, the cheapest of several tagged Best.
  const compare = bars.filter((q) => q.price != null).length > 1;
  if (p.drop && !hasPrice) {
    const seen = a.seen ? ` · seen at ${a.seenShop || 'a rival shop'} · ${weekday(a.createdAt)}` : '';
    return (
      <Row k={p.k} lead={<Lead icon="tag" />} title={a.name} label={`${a.name}, ${stageOf(a)}, nobody asked`}
        on={() => nav.push('today/stage', { stage: stageOf(a), ask: a.id })}
        sub={<Mono>{WORD.noReply}</Mono>}
        lines={[<Mono>{`${clients(a).length} clients${seen}`}</Mono>]}
        pills={[dropIt]} />
    );
  }
  return (
    <div class="ow-s-today-decide" aria-label={`${a.name}, ${a.askers.map((x) => 'from ' + firstWord(x.name)).join(', ')}`}>
      <div class="ow-s-today-decide-top">
        <Lead icon="scales" tone="decide" />
        <div class="ow-s-today-decide-t">
          <button type="button" class="ow-s-today-row-name" onClick={() => nav.push('today/stage', { stage: stageOf(a), ask: a.id })}>{a.name}</button>
          {p.drop ? <Mono>{`${a.seen ? `seen at ${a.seenShop || 'a shop'} · ${weekday(a.createdAt)}` : '0 clients'}${a.sizes && a.sizes.length ? ` · ${a.sizes.length > 1 ? `${a.sizes.length} sizes` : a.sizes[0]}` : ''}`}</Mono>
            : <span class="ow-s-today-decide-chips">{froms(a)}{listedBell(a)}</span>}
          <span class="ow-s-today-bars">
            {/* Each supplier a line that ends in a pen: a tap types or changes that supplier's price and packing for this item
                (board "A pen on each supplier line"; Kevin, 30 Dec 2026: "just add an edit icon on the card"). */}
            {bars.map((q) => (
              <button key={q.supplierId} type="button" class={cx('ow-s-today-bar none tap', q.price == null && 'todo', q.no && 'no')}
                aria-label={`${q.price == null ? 'Type' : 'Change'} ${supName(b, q.supplierId)}’s price for ${a.name}`}
                onClick={() => nav.push('decide/price', { supplier: q.supplierId, ask: a.id })}>
                <span class="n">{supName(b, q.supplierId)}</span>
                {q.best && compare && <b class="tag">Best</b>}
                <span class={cx('mono v', q.best && 'best')}>{q.word}</span>
                <span class="pen" aria-hidden="true"><Icon name="pen" size={13} stroke={2.2} /></span>
              </button>
            ))}
          </span>
        </div>
      </div>
      <AddSupplier a={a} />
      <div class="ow-s-today-decide-pills">
        {p.drop ? (a.seen ? <><Pill {...listIt} /><Pill {...dropIt} outline /></> : <><Pill {...dropIt} /><Pill {...listIt} outline /></>) : <>
        <Pill word={WORD.client} label="Per client: open the List sheet" on={() => nav.push('decide/list', { ask: a.id, hold: 'client' })} />
        <Pill word={WORD.stock} label="Stock it: open the List sheet" outline on={() => nav.push('decide/list', { ask: a.id, hold: 'stock' })} /></>}
      </div>
    </div>
  );
}

/** Waiting on others: what Moses asked a supplier, and the pills to enter their WhatsApp answer when it comes. */
export function WaitView(p: { b: SourcingBooks; r: WaitRow; ask?: string }): JSX.Element {
  const { b, r } = p;
  const name = supName(b, r.supplierId);
  const asked = `${WORD.asked} · ${whenShort(r.askedAt, now.value)}${r.pills ? '' : ` · ${WORD.noReply}`}`;
  const lines = [
    // What this supplier still owes: a new ask to them (another's price does not answer it), or it is listed.
    ...r.asks.map((a) => `${a.name} · ${stageOf(a) === 'listed' && a.listedAt ? `${WORD.listed} · ${whenShort(a.listedAt, now.value)}` : WORD.newAsk}`),
    ...(r.prices.length ? [priceLine(r.prices)] : []),
  ];
  const pills = r.pills === 'price'
    ? [{ word: WORD.price, label: `Price: type what ${name} said`, on: () => nav.push('decide/price', p.ask ? { supplier: r.supplierId, ask: p.ask } : { supplier: r.supplierId }) }]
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
  if (r.kind === 'offer') return <OfferRow b={b} x={r.said} k={r.key} />;
  if (r.kind === 'merge') {
    const { keep, fold } = r.pair;
    return (
      <Row k={r.key} lead={<Lead icon="merge" />} title={keep.name} sub={<Mono>{`= ${fold.name}? · ${r.pair.keepPrices} vs ${r.pair.foldPrices}`}</Mono>}
        pills={[{ word: WORD.merge, label: `Merge ${fold.name} into ${keep.name}: opens the slide`, on: () => nav.push('decide/merge', { keep: keep.id, fold: fold.id }) }]} />
    );
  }
  if (r.kind === 'same') {
    const { a, b: other } = r.pair;
    const who = firstWord(memberName(b, r.pair.by));
    return (
      <Row k={r.key} lead={<Lead icon="same-item" />} title={other.name} sub={<Mono>{`= ${a.name}?`}</Mono>}
        lines={who ? [<Sees who={`${who}’s app`} word={WORD.sameItem} />] : []}
        pills={[{ word: WORD.sameItem, label: `Same item: keep ${a.name}, undo 10 seconds`,
          on: () => held(r.key, WORD.sameItem, 'sameItem', [a.id, other.id, r.pair.fixId]) }]} />
    );
  }
  if (r.kind === 'fix') {
    const f = r.fix, x = f.fixes.find((y) => y.field !== 'same') || f.fixes[0];
    const by = b.team.find((m) => m.id === f.by);
    const sup = supName(b, f.supplierId), who = by ? firstWord(by.name) : '';
    const asker: Asker | null = by ? { kind: 'buyer', by: by.id, name: by.name, initials: by.initials, tint: by.tint, client: null, customerId: null, orderId: null, qty: null, at: f.at } : null;
    return (
      <Row k={r.key} lead={<Lead icon={x.field === 'phone' ? 'phone' : 'pen'} />} title={`${sup} · ${x.field}`}
        sub={asker ? <FromChip x={asker} word={`From ${who} · Buyer`} /> : undefined}
        lines={[<Mono>{`${x.was} → ${x.now}`}</Mono>, who ? <Sees who={`${who}’s app`} word="Applied" /> : null]}
        pills={[{ word: WORD.apply, label: `Apply ${who ? who + '’s' : 'the'} fix, undo 10 seconds`,
          on: () => held(r.key, 'Applied', 'applyFix', [f.id]) }]} />
    );
  }
  const it = r.item;
  return (
    <Row k={r.key} lead={<Lead icon="move-aisle" />} title={it.name} sub={<Mono>{`in ${it.aisle || 'no aisle'}`}</Mono>}
      lines={[<Mono>{`${r.n} of ${r.total} like it are in ${r.to}`}</Mono>]}
      pills={[{ word: `${WORD.moveTo} ${r.to}`, label: `Move to ${r.to}, undo 10 seconds`,
        on: () => held(r.key, `Moved to ${r.to}`, 'moveAisle', [it.id, r.to]) }]} />
  );
}
