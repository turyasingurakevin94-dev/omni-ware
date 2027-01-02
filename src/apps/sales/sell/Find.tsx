/*
 * Finding an item while building the order (P05's search):
 *   SL08  "40 sheets" read as ×40 · sheets: the one they buy first, with the count and "Add · 1,520,000";
 *         more of the same word under it, each "+40" (or "Ask Moses" when it is out)
 *   SL09  nothing called that: the closest the shop has, and "Ask Moses to stock it" (an ask of Sourcing)
 * Enter takes the first answer: added with the count, or its "Price coming" sheet, or a carton for a kg.
 */
import { NoneMark } from '../../../ui/Empty.tsx';
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { lineTotal } from '../../../core/money.ts';
import type { Books, Customer, Item } from '../../../core/types.ts';
import { Duo, Icon, phAgain } from '../../../ui/icons.tsx';
import { ItemSquare } from '../../../ui/ItemSquare.tsx';
import { fig, isPriced, PRICE_COMING } from '../../../ui/Money.tsx';
import { Stepper } from '../../../ui/Stepper.tsx';
import { useEffect } from 'preact/hooks';
import { books, now, source } from '../shell/store.ts';
import { closest, findItems, readAsk, sameAsk, type Asked } from '../../../core/find.ts';
import { first, itemKey, lastQty, rankFor, theirItems } from './insights.ts';
import { AskCard } from './AskCard.tsx';
import { askedAs, closeLine } from './Lines.tsx';
import { add, cur, lineFor, openId, query } from './model.ts';
import { sourcing } from './people.ts';
import { openPriceComing } from './sheets.tsx';
import './find.css';
import { sayItem, unitA, unitsOf } from '../../../core/names.ts';
import { sellsByPack } from '../../../core/units.ts';

/** The count on the first answer (its stepper). */
const count = signal<number | null>(null);
/** SL08 → SL09: Ask Moses on an item that is out opens its ask (the count, then "Add Kato's ask"), for these words only. */
const asking = signal<{ q: string; name: string } | null>(null);

function Mark(p: { name: string; words: string[] }): JSX.Element {
  const ws = p.words.map((w) => w.replace(/(es|s)$/, '').toLowerCase()).filter((w) => w.length > 1);
  const parts = p.name.split(/(\s+)/);
  return <>{parts.map((t, i) => (ws.includes(t.toLowerCase()) ? <mark key={i}>{t}</mark> : t))}</>;
}

/** Add what was found, as it was asked: a whole carton for kg of a carton-only item (SL15). */
export function addAsked(b: Books, it: Item, a: Asked, c: Customer | null): void {
  if (it.price == null) { openPriceComing(it.id, it.variantIdx, null, a.qty || (c ? lastQty(b, c.id, it.id) : null) || 1); return; }
  closeLine();
  const qty = a.qty || 1;
  // "2 bundle" of an item sold by its bundle too: 2 bundles, counted so (SL43, core/units.ts).
  if (a.unit && a.unit === it.packUnit && sellsByPack(it)) add(it, qty, 'pack');
  else if (a.unit && a.unit !== it.unit && it.packUnit === a.unit && it.packQty > 0) {
    const whole = Math.max(1, Math.ceil(qty / it.packQty)), l = add(it, whole);
    const alt = b.items.find((x) => x.id !== it.id && x.unit === a.unit && x.name.split(' · ')[0] === it.name.split(' · ')[0]) || null;
    askedAs.value = new Map([[l.lineId, { qty, unit: a.unit, alt }]]);
    openId.value = l.lineId;
  } else add(it, qty);
  query.value = '';
  count.value = null;
}

export function enterFind(): void {
  const b = books.value, x = cur.value;
  if (!b || !x) return;
  const c = x.customerId ? b.customers.find((y) => y.id === x.customerId) || null : null;
  const a = readAsk(query.value), hits = findItems(b, a, rankFor(b, c, now.value));
  // Added: the field lets go (SL15); a "Price coming" sheet keeps it (SL21).
  if (hits[0] && hits[0].price != null) (document.activeElement as HTMLElement | null)?.blur();
  if (hits[0]) addAsked(b, hits[0], a, c);
}

/** The search whose top match is open (SL08); any other search shows it as one line (SL46). */
const topOpen = signal<string | null>(null);

export function Find(p: { b: Books; c: Customer | null }): JSX.Element {
  const b = p.b, c = p.c, a = readAsk(query.value), theirs = c ? theirItems(b, c) : new Set<string>();
  const hits = findItems(b, a, rankFor(b, c, now.value));
  if (!hits.length) return <Nothing b={b} c={c} a={a} />;
  const out = asking.value && asking.value.q === query.value ? asking.value.name : null;
  if (out) {
    const ask = sameAsk(b.asks, readAsk(out));
    return <div class="sl-nothing"><AskCard b={b} c={c} ask={ask && ask.status !== 'listed' ? ask : null} name={out} qty={a.qty || 1} /></div>;
  }
  const top = hits[0], more = hits.slice(1), q = count.value ?? (a.qty || 1);
  const word = a.words[a.words.length - 1] || '';
  const line = lineFor(top, q, 0);
  // SL46: the top match is one line until opened (Kevin, 11 Nov: "I don't want it to look big"); a new search starts closed.
  const opened = topOpen.value === query.value, open = () => { topOpen.value = query.value; }, shut = () => { topOpen.value = null; };
  const priceShelf = <>{isPriced(top.price) ? <span class="mono">{fig(top.price)}</span> : <span>{PRICE_COMING}</span>}{(top.onShelf || 0) > 0 && <span class="sl-shelf5"><b class="mono">{fig(top.onShelf as number)}</b> on shelf</span>}</>;
  return (
    <>
      {/* Only when a count was read out of the words, as at the counter: "claw" read as "claw" said nothing (LINEUP Sa-38). */}
      {a.qty != null && <div class="sl-read"><Icon name="spark" size={15} stroke={2} />Read as<span class="mono sl-read-n">{`×${a.qty}`}</span>{a.words.map((w) => <span key={w} class="sl-read-w">{w}</span>)}</div>}
      {!opened ? (
        <div class="sl-top one">
          <ItemSquare aisle={top.aisle} size={44} />
          <button type="button" class="sl-top-t" aria-expanded="false" aria-label={`${sayItem(top.name)}: open the count and price`} onClick={open}><span><Mark name={top.name} words={a.words} /></span><span>{priceShelf}</span></button>
          <button type="button" class="mono sl-more-add" aria-label={`Add ${q} ${unitsOf(q, top.unit)}`} onClick={() => addAsked(b, top, { ...a, qty: q }, c)}>{`+${q}`}</button>
          <button type="button" class="sl-top-x" aria-label="Open the count and price" onClick={open}><Icon name="chevron-down" size={18} stroke={2.4} /></button>
        </div>
      ) : (
      <div class="sl-top">
        <div class="sl-top-h">
          <ItemSquare aisle={top.aisle} size={44} />
          <div class="sl-top-t"><span><Mark name={top.name} words={a.words} /></span><span>{isPriced(top.price) ? <><span class="mono">{fig(top.price)}</span><span>{`/${unitA(top.unit)}`}</span></> : <span>{PRICE_COMING}</span>}{(top.onShelf || 0) > 0 && <span class="sl-shelf5"><b class="mono">{fig(top.onShelf as number)}</b> on shelf</span>}</span></div>
          {c && theirs.has(itemKey(top)) && <span class="sl-buys"><Duo i={phAgain} size={12} color="#0F6B43" />{`${first(c.name)} buys`}</span>}
          <button type="button" class="sl-top-x up" aria-label={`Close ${sayItem(top.name)}: one line`} onClick={shut}><Icon name="chevron-up" size={18} stroke={2.4} /></button>
        </div>
        <div class="sl-top-r">
          <Stepper value={q} unit={top.unit} min={1} onChange={(n) => { count.value = n; }} />
          <a href="#" class="sl-top-add" onClick={(e) => { e.preventDefault(); addAsked(b, top, { ...a, qty: q }, c); }}>{isPriced(top.price) ? <>Add · <span class="mono">{fig(lineTotal(line))}</span></> : `Add · ${PRICE_COMING.toLowerCase()}`}</a>
        </div>
      </div>
      )}
      {more.length > 0 && (
        <>
          <div class="sl-more-h"><span>{`More ${word}`}</span><span class="mono">{more.length}</span></div>
          <div class="sl-more">
            {more.map((it) => {
              const out = !it.orderIn && !(it.onShelf || 0);
              return (
                <div class="sl-more-r" key={itemKey(it)}>
                  <ItemSquare aisle={it.aisle} size={40} />
                  <span class="sl-more-t"><span><Mark name={it.name} words={a.words} /></span><span>{isPriced(it.price) ? <><span class="mono">{fig(it.price)}</span><span>{`/${unitA(it.unit)}`}</span></> : <span>{PRICE_COMING}</span>}
                    {out ? <span class="sl-tag bad">Out</span> : it.orderIn && !(it.onShelf || 0) ? <span class="sl-tag info">Order in</span> : <span class="sl-shelf5"><b class="mono">{fig(it.onShelf as number)}</b> on shelf</span>}</span></span>
                  {out
                    ? <a href="#" class="sl-more-ask" onClick={(e) => { e.preventDefault(); asking.value = { q: query.value, name: it.name }; }}>{`Ask ${sourcing(b).first}`}</a>
                    : <button type="button" class="mono sl-more-add" aria-label={`Add ${q}`} onClick={() => addAsked(b, it, { ...a, qty: q }, c)}>{`+${q}`}</button>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function Nothing(p: { b: Books; c: Customer | null; a: Asked }): JSX.Element {
  const b = p.b, c = p.c, a = p.a, near = closest(b, a), ask = sameAsk(b.asks, a);
  const said = a.words.map((w) => (/^[b-df-hj-np-tv-z]{2,4}$/i.test(w) ? w.toUpperCase() : w)).join(' ');
  const name = ask ? ask.name : said.replace(/^./, (s) => s.toUpperCase());
  const plain = name.replace(/\s+\d+\s*(mm|cm|m|inch|")$/i, '').split(' ').map((w) => (/^[A-Z]{2,4}$/.test(w) ? w : w.toLowerCase())).join(' ');
  useEffect(() => {
    // A search that found nothing goes to Sourcing's log (log_search_miss), once per words.
    const t = window.setTimeout(() => source.logSearchMiss(query.value.trim(), c ? c.name : null), 1200);
    return () => clearTimeout(t);
  }, [query.value]);
  return (
    <div class="sl-nothing">
      <div class="sl-none">
        <NoneMark />
        <span class="sl-none-t"><span>{`No “${query.value.trim()}” here`}</span><span>{`The shop doesn’t sell a ${plain}`}</span></span>
      </div>
      {near.length > 0 && (
        <div class="sl-near">
          <span class="sl-near-h">Closest in the shop</span>
          {near.map((it) => (
            <div class="sl-near-r" key={itemKey(it)}>
              <ItemSquare aisle={it.aisle} size={40} />
              <span class="sl-more-t"><span>{it.name}</span><span>{isPriced(it.price) ? <><span class="mono b">{fig(it.price)}</span><span>{`/${unitA(it.unit)}`}</span></> : <span>{PRICE_COMING}</span>}{(it.onShelf || 0) > 0 && <span class="sl-shelf"><b class="mono">{fig(it.onShelf as number)}</b> on shelf</span>}</span></span>
              <button type="button" class="sl-near-add" aria-label={`Add ${sayItem(it.name)}`} onClick={() => addAsked(b, it, { ...a, qty: 1, unit: null }, c)}><Icon name="plus" size={16} stroke={2.6} /></button>
            </div>
          ))}
        </div>
      )}
      <AskCard b={b} c={c} ask={ask && ask.status !== 'listed' ? ask : null} name={name} qty={a.qty || 1} />
    </div>
  );
}
