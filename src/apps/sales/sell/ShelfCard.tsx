/*
 * local part · a shelf card in an aisle, as the Agent app's (agent.html findTileHTML; Kevin, 1 Jan 2027): its photo,
 * else the nail at its length or the aisle's icon, with what the shelf has; the name; the price a unit; then the unit
 * on the left and the round + on the right, the same place on every card. An item sold by its pack too is Pcs | Bundle
 * (SL43: the bundle first, priced as 10 pcs). In the order: a dark outline, "In order" and its count on a navy stepper.
 */
import { unitsOf } from '../../../core/names.ts';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Item, Line } from '../../../core/types.ts';
import { capWord, perShown, sellsByPack, shown } from '../../../core/units.ts';
import { AISLE, Duo, Icon, aisleKey } from '../../../ui/icons.tsx';
import { fig, PRICE_COMING } from '../../../ui/Money.tsx';

export interface Card { name: string; items: Item[]; sold: number }

/** A nail at its length: 16 px an inch and 4 more (2 in → 36, 3 in → 52), at most 64 (4 in and longer), centred. */
function Nail(p: { inches: number; ink: string }): JSX.Element {
  const len = Math.min(64, Math.round(4 + 16 * p.inches)), x0 = 60 - len / 2, x1 = 60 + len / 2;
  return (
    <svg width="120" height="40" viewBox="0 0 120 40" aria-hidden="true">
      <rect x={x0} y="17" width={len} height="5" rx="2.5" fill={p.ink} opacity=".75" />
      <rect x={x0 - 4} y="11" width="5" height="17" rx="2" fill={p.ink} />
      <path d={`M${x1} 17l8 2.5-8 2.5z`} fill={p.ink} opacity=".75" />
      <path d="M14 33h92" stroke={p.ink} stroke-opacity=".35" stroke-dasharray="1 7" />
    </svg>
  );
}

const big = (u: string) => /^(ctn|box|carton|bag)$/.test(u) ? 1 : 0;

export function ShelfCard(p: { card: Card; line: Line | null; usual?: { qty: number; who: string }; onAdd: (it: Item, n: number, by: 'unit' | 'pack') => void; onQty: (lineId: number, n: number) => void }): JSX.Element {
  const cd = p.card, units = cd.items.slice().sort((x, y) => big(x.unit) - big(y.unit) || x.unit.localeCompare(y.unit));
  const [pick, setPick] = useState(cd.items[0].id);
  const it = p.line ? cd.items.find((i) => i.id === p.line?.itemId) || cd.items[0] : cd.items.find((i) => i.id === pick) || cd.items[0];
  const a = AISLE[aisleKey(it.aisle)], inches = (cd.name.match(/(\d+(?:\.\d+)?)"/) || [])[1];
  const nail = /nails/i.test(cd.name) && inches;
  const shelf = it.onShelf || 0;
  // One item that sells by its pack too: Pcs | Bundle, the bundle first (agent.html findTileHTML).
  const packs = units.length === 1 && sellsByPack(it), [by, setBy] = useState<'unit' | 'pack'>(p.usual ? 'unit' : 'pack');
  const inPacks = packs && by === 'pack', word = inPacks ? it.packUnit : it.unit, n = p.usual && !inPacks ? p.usual.qty : 1;
  // The shelf in the unit chosen: "2 ctn", not "46 left" beside a carton's price (LINEUP Sa-25). Less than one pack is said in its own unit.
  const whole = packs && (p.line ? perShown(p.line) > 1 : inPacks) && shelf >= it.packQty, has = whole ? Math.floor(shelf / it.packQty) : shelf;
  const ln = p.line, per = ln ? perShown(ln) : 1, sh = ln ? shown(ln) : null;
  const one = units.length === 1 && !packs, price = it.price == null ? null : inPacks ? it.price * it.packQty : it.price;
  // What the + adds: a customer's usual count says itself ("+24"), one is a plain +.
  const addLabel = `Add ${n} ${inPacks ? word : unitsOf(n, it.unit)} of ${cd.name}${p.usual && !inPacks ? `, ${p.usual.who} usual` : ''}`;
  return (
    <div class={'sl-card2' + (ln ? ' in' : '')}>
      <div class="sl-card2-pic" style={{ background: `linear-gradient(150deg, ${a.soft} 0%, #FFFFFF 170%)` }}>
        {it.image ? <img src={it.image} alt="" loading="lazy" /> : nail ? <><Nail inches={Number(inches)} ink={a.ink} /><span class="mono" style={{ color: a.ink }}>{`${inches} in`}</span></> : <Duo i={a.i} size={40} color={a.ink} />}
        {ln && <span class="sl-card2-in"><Icon name="check" size={12} stroke={2.4} />In order</span>}
        {shelf > 0 ? <span class="sl-card2-s"><b class="mono">{fig(has)}</b> {packs ? unitsOf(has, whole ? it.packUnit : it.unit).toLowerCase() : 'left'}</span>
          : it.orderIn ? <span class="sl-card2-s order">Order in</span> : <span class="sl-card2-s bad">Out</span>}
      </div>
      <div class="sl-card2-b">
        <span class="sl-card2-n" title={cd.name}>{cd.name}</span>
        {price == null ? <span class="sl-card2-o coming">{PRICE_COMING}</span> : <span class="sl-card2-p"><span class="mono">{fig(price)}</span><span>{`/${word}`}</span></span>}
        {ln ? (
          <div class="sl-card2-step">
            <button type="button" aria-label="Fewer" onClick={() => p.onQty(ln.lineId, Math.max(per, ln.qty - per))}><Icon name="minus" size={16} stroke={2.4} /></button>
            <span class="mono">{sh ? sh.n : ln.qty}<span class="ow-word">{sh ? sh.unit : ln.unit}</span></span>
            <button type="button" aria-label="More" data-more={cd.name} onClick={() => p.onQty(ln.lineId, ln.qty + per)}><Icon name="plus" size={16} stroke={2.4} /></button>
          </div>
        ) : (
          <div class="sl-card2-r">
            {one ? <span class="sl-card2-per">{`per ${it.unit}`}</span> : (
              <div role="radiogroup" aria-label={`Sell ${cd.name} by`} class="sl-card2-u">
                {packs ? (['unit', 'pack'] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={by === k} class={by === k ? 'on' : ''} onClick={() => setBy(k)}>{capWord(k === 'pack' ? it.packUnit : it.unit)}</button>)
                  : units.map((u) => <button key={u.id} type="button" role="radio" aria-checked={u.id === it.id} class={u.id === it.id ? 'on' : ''} onClick={() => setPick(u.id)}>{u.unit}</button>)}
              </div>
            )}
            <button type="button" class="sl-card2-add" data-more={cd.name} aria-label={addLabel} onClick={() => p.onAdd(it, n, packs ? by : 'unit')}><Icon name="plus" size={18} stroke={2.4} />{n > 1 && <span class="mono">{n}</span>}</button>
          </div>
        )}
      </div>
    </div>
  );
}
