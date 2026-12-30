/*
 * The Prices tab (phones 1 and 4). While Sourcing waits: the ask, every line at Same, one slide; their own list folded to
 * two rows. Nothing asked, or "Your prices" tapped (params.all): the whole list with its counts and search.
 */
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { hears, minsSince, priceCounts, priceList, pricesGo, pricesSay, pricesWords } from '../../../core/supplier/rules.ts';
import type { ItemAsk, Price, PriceAsk, SupplierDay } from '../../../core/supplier/types.ts';
import { AskCard, AskHead, askSub, askTitle, LineBones } from '../parts/ask.tsx';
import { Pill } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Figure, Hero } from '../parts/hero.tsx';
import { Line } from '../parts/line.tsx';
import { EmptyCard, NoSignal, NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day, draftsOf, now, online, setDraft } from '../shell/store.ts';
import { Fig, Went } from './bits.tsx';
import { Find, find, ListHead, openOffer, OutCount, Rows, show } from './List.tsx';
import { ItemStuck } from './ItemSheet.tsx';
import { allPrices, findIn, lineWords, withSourcing } from './rules.ts';
import { asIs, canRetry, lastSaid, notThere, onPrices, saidOf, seeItem, send, shownAgain } from './said.ts';
import { Kept, Refused, Told } from './trouble.tsx';

function PricesAsked(p: { day: SupplierDay; ask: PriceAsk }): JSX.Element {
  const { day: d, ask } = p, x = draftsOf(ask), words = pricesWords(ask, x), s = pricesSay(ask, x), go = pricesGo(ask, x);
  const was = lastSaid('prices', (y) => y.ref === ask.ref), busy = !!was && was.state === 'sending', no = busy ? was : asIs(was, s);
  return (
    <div class="ow-u-prices-ask">
      {no && !busy && <NotSent said={no} />}
      <AskCard head={<AskHead who={ask.by} title={askTitle(ask.by)} sub={`${askSub(ask.by, ask.lines.length, 'price')}, over ${ask.overDays} days old`} mins={minsSince(ask.at, now.value)} />}
        foot={<Foot go={go} who={hears(d, s)} said={no} onSend={() => send(s, go.words, was)} />}>
        {ask.lines.map((l, i) => {
          const id = String(l.priceId), y = x[id];
          return <Line key={id} item={l.item} word={words[i]} words={lineWords(l, y)} fig={<Fig price={y.price || l.price} unit={l.item.unit} />} onOpen={() => nav.push('prices/ask', { priceId: l.priceId })} onPick={(out) => setDraft(ask, id, { ...y, out })} />;
        })}
      </AskCard>
    </div>
  );
}

/** What was asked, beside the name: the sizes it comes in, else how many. Nothing when the shop said neither (Kevin, 30 Dec 2026: a bare "0"). */
const asked = (a: ItemAsk): string => (a.sizes && a.sizes.length > 1 ? `${a.sizes.length} sizes` : a.qty > 0 ? `${a.qty} ${a.item.unit}`.trim() : '');

function ItemsAsked(p: { list: ItemAsk[] }): JSX.Element | null {
  const l = p.list;
  if (!l.length) return null;
  l.forEach(seeItem);
  const first = l.reduce((a, b) => (a.at < b.at ? a : b));
  return (
    <AskCard head={<AskHead who={first.by} title={askTitle(first.by)} sub={askSub(first.by, l.length, 'item')} mins={minsSince(first.at, now.value)} />}>
      {l.map((a) => <Line key={a.ref} item={a.item} word="" words={['Price', 'Out']} fig={asked(a)} onOpen={() => nav.push('prices/item', { ref: a.ref })} onPick={(out) => nav.push('prices/item', { ref: a.ref, out })} />)}
    </AskCard>
  );
}

/** Nothing read yet: the shape of it, and why when there is no signal. */
const Loading = (): JSX.Element => (
  <main><Hero title="Prices" /><div class="su-body ow-u-prices-tab">{!online.value && <NoSignal />}<section class="su-ask"><div class="in"><LineBones /><LineBones /><LineBones /></div><Foot loading go={{ words: 'Loading', ok: false }} who={[]} onSend={() => undefined} /></section></div></main>
);

/** The order they opened it in: a row tapped Out stays under their thumb. Sorted again when a price is saved, or comes. */
function useOrder(d: SupplierDay | null, whole: boolean): Price[] {
  const was = useRef<{ key: string; ids: number[] }>({ key: '', ids: [] });
  if (!d) return [];
  const l = whole ? allPrices(d) : priceList(d), key = l.map((x) => `${x.priceId}${x.saved ? x.saved.at : ''}`).sort().join();
  if (key !== was.current.key) was.current = { key, ids: l.map((x) => x.priceId) };
  return was.current.ids.flatMap((id) => l.find((x) => x.priceId === id) || []);
}

export function PricesTab(p: { params: Params }): JSX.Element {
  const d = day.value, open = !p.params.all && !!d && (!!d.priceAsk || d.itemAsks.length > 0), order = useOrder(d, !open);
  if (!d) return <Loading />;
  const was = saidOf('prices').reverse()[0] || null, ask = shownAgain(was, d.priceAsk);
  // An item whose answer did not go is drawn as they left it, not asked again.
  const items = saidOf('item').filter((x) => !!shownAgain<boolean>(x, canRetry(x) || null)), refs = items.map((x) => x.say.ref);
  const asks = d.itemAsks.filter((a) => !refs.includes(a.ref));
  const whole = !!p.params.all || (!ask && !d.itemAsks.length && !items.length), n = priceCounts(d).all;
  const at = withSourcing(d, onPrices().filter(notThere).map((x) => x.at));
  const list = whole ? findIn(order, show.value, find.value) : order.slice(0, 2);
  return (
    <main>
      <Hero title="Prices" class="ow-u-prices-hero"><Figure label="On your list" v={n} aside={<OutCount day={d} />} /></Hero>
      <div class={whole ? 'su-body ow-u-prices-tab whole' : 'su-body ow-u-prices-tab'}>
        {whole && n > 0 && <Find />}
        <Told />
        <Kept day={d} />
        <Refused day={d} />
        {!p.params.all && ask && <PricesAsked day={d} ask={ask} />}
        {!p.params.all && items.map((x) => <ItemStuck key={x.key} day={d} said={x} />)}
        {!p.params.all && <ItemsAsked list={asks} />}
        <Went list={at.prices} end="Price saved" />
        <Went list={at.items} end="Listed" />
        {n > 0
          ? <section class="ow-u-prices-yours"><ListHead day={d} whole={whole} />{list.length > 0 ? <Rows day={d} list={list} /> : <EmptyCard icon="search" title="Not in your prices" />}</section>
          : <><EmptyCard icon="tag" title="No prices yet" /><Pill icon="tag" class="ow-u-prices-offer" onClick={openOffer}>Offer an item</Pill></>}
      </div>
    </main>
  );
}
