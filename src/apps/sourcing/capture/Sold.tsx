/*
 * Seen at a shop, an item we already sell (board "Seen at a shop · an item we already sell"; Kevin, 30 Dec 2026:
 * a listed item must be able to take another supplier, a new price, or a price for one of its sizes). The same
 * sheet as a new item: the shop, the size (the item's own, as buttons; "+ Size" for one it has not), the price and
 * what it is for, then that price against what we pay now, the cheapest tagged, no bars. One button: Save the price.
 *
 *   no shop → "Which shop?" · sizes and none tapped → "Which size?" · no price → "Type their price" · no packing → "Price for 1 what?"
 *   their own price moved up → "Price up" and Ruth hears Cost up (0194) · saved → Cost of the size, who is Best, Back to Today
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { oneWord, perOf, sameUnit, unitList, unitWord } from '../../../core/sourcing/packing.ts';
import { cleanSize, sizeAt } from '../../../core/sourcing/sizes.ts';
import { WORD } from '../../../core/sourcing/rules.ts';
import type { Item, PriceRow, SourcingBooks } from '../../../core/sourcing/types.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { managerName } from '../decide/rules.ts';
import { Sees } from '../parts/marks.tsx';
import { PriceFor, type Packing } from '../../../ui/PriceFor.tsx';
import { nav } from '../shell/nav.ts';
import { act, books } from '../shell/store.ts';
import { CaptureSheet, Dock, Head, Pick, Tile } from './parts.tsx';

const NEW = -1;
/** A price row's packing as the "For 1 …" line writes it. */
const packOf = (r: PriceRow | undefined): Packing => (!r ? { what: '', count: '', inside: '' } : r.packUnit && (r.packQty || 0) > 1 ? { what: r.packUnit, count: String(r.packQty), inside: r.unit } : { what: r.unit === 'pc' ? 'Pcs' : r.unit, count: '', inside: '' });
/** The prices of one size of an item, cheapest first. */
export const pricesOf = (b: SourcingBooks, id: string, vi: number | null): PriceRow[] => b.prices.filter((r) => r.productId === id && (r.vi ?? null) === vi && r.cost > 0).sort((x, y) => x.cost - y.cost);

/** Each supplier's price as a line, the cheapest tagged (no bars). */
function Lines(p: { b: SourcingBooks; rows: { sid: string; name?: string; cost: number; tag?: string; more?: boolean; best?: boolean; now?: boolean }[] }): JSX.Element {
  return (
    <div class="ow-s-decide-vs">
      {p.rows.map((r) => (
        <span key={r.sid} class={cx('r', !r.tag && 'o')}><b>{r.name || p.b.suppliers.find((s) => s.id === r.sid)?.name || 'A supplier'}{r.now && <span class="ow-s-capture-now"> · we pay now</span>}</b>
          {r.tag && <span class={cx('tag', r.more && 'more')}>{r.tag}</span>}<span class={cx('mono v', r.best && 'best')}>{fig(r.cost)}</span></span>
      ))}
    </div>
  );
}

export function SoldSheet(p: { b: SourcingBooks; item: Item; title: string; sub: string; back: JSX.Element; find: JSX.Element; onClose: () => void }): JSX.Element {
  const { b, item } = p, sizes = item.sizes || [];
  const [shop, setShop] = useState('');
  const [vi, setVi] = useState<number | null>(null);
  const [fresh, setFresh] = useState('');
  const [price, setPrice] = useState('');
  const [pack, setPack] = useState<Packing | null>(null);
  const [phase, setPhase] = useState<{ k: 'idle' | 'sending' } | { k: 'error'; why: string } | { k: 'done'; kept: boolean; vi: number | null; size: string; sid: string | null }>({ k: 'idle' });

  const units = unitList(b.units), shopName = shop.trim().replace(/\s+/g, ' ');
  const known = b.suppliers.find((s) => s.name.trim().toLowerCase() === shopName.toLowerCase());
  // A size typed that the item has already is that size.
  const typedAt = vi === NEW && fresh.trim() ? sizeAt(sizes, fresh) : -1;
  const at: number | null = !sizes.length ? null : vi === NEW ? (typedAt >= 0 ? typedAt : null) : vi;
  const adding = vi === NEW && typedAt < 0 && !!cleanSize(fresh);
  const size = adding ? cleanSize(fresh) : at != null ? sizes[at] : '';
  const rows = adding ? [] : pricesOf(b, item.id, at);
  const mine = known ? rows.find((r) => r.supplierId === known.id) : undefined, others = rows.filter((r) => r !== mine);
  // The packing the item is already bought in is offered; changed only when this shop packs it another way.
  const packing = pack || packOf(mine || rows[0] || pricesOf(b, item.id, sizes.length ? 0 : null)[0]);
  const per = perOf(Number(price), unitWord(packing.what, units), Number(packing.count), unitWord(packing.inside, units));
  const need = !shopName ? 'Which shop?' : sizes.length && vi == null ? 'Which size?' : vi === NEW && !cleanSize(fresh) ? 'Type the size' : !(Number(price) > 0) ? 'Type their price'
    : !per ? (packing.what.trim() ? `1 ${oneWord(packing.what)} of what?` : 'Price for 1 what?') : null;
  const versus = per && others.length && sameUnit(others[0].unit, per.unit) ? others[0].cost - per.price : null;
  const moved = per && mine && sameUnit(mine.unit, per.unit) ? per.price - mine.cost : null;

  const save = async (): Promise<void> => {
    if (need || !per) return;
    setPhase({ k: 'sending' });
    try {
      const r = await act('priceFor', { productId: item.id, vi: adding ? null : at, ...(adding ? { newSize: size } : {}), per }, known ? known.name : shopName);
      const nb = books.value, it = nb ? nb.items.find((x) => x.id === item.id) : null;
      setPhase({ k: 'done', kept: r.kept, vi: adding ? (it && it.sizes ? sizeAt(it.sizes, size) : null) : at, size, sid: (nb ? nb.suppliers.find((s) => s.name.trim().toLowerCase() === shopName.toLowerCase()) : known)?.id || null });
    } catch (e) {
      setPhase({ k: 'error', why: String((e as Error).message || e) });
    }
  };

  if (phase.k === 'done') {
    const nb = books.value || b, list = pricesOf(nb, item.id, phase.vi);
    return (
      <CaptureSheet label="Price saved" lead={<Tile navy icon="plus" />} title={p.title} sub={p.sub} onClose={() => nav.back()}
        dock={<div class="ow-s-capture-end"><Button kind="navy" onClick={() => nav.home()}>{WORD.back}</Button></div>}>
        {phase.kept
          ? <><div class="ow-s-capture-err" role="status"><Icon name="offline" size={18} stroke={2} /><span><b>{WORD.kept}</b></span></div><Pick lead={<Tile icon="clock" />} title={item.name} sub="sends when back" /></>
          : <>
            <Pick lead={<Tile icon="check" tone="good" />} title={[item.name, phase.size].filter(Boolean).join(' · ')} sub="Price saved" label={`${item.name} ${phase.size}, price saved`} />
            {list.length > 0 && <Head title={phase.size ? `Cost of ${phase.size}` : 'Cost'} n={list.length} />}
            {list.length > 0 && <Lines b={nb} rows={list.map((r, i) => ({ sid: r.supplierId, cost: r.cost, best: i === 0 && list.length > 1, tag: i === 0 && list.length > 1 ? 'Best' : undefined }))} />}
          </>}
      </CaptureSheet>
    );
  }

  const sending = phase.k === 'sending';
  const words = [item.name + (size ? ` ${size}` : ''), per ? `${fig(per.price)} a ${oneWord(per.unit)}` : '', shopName && !known ? 'new supplier' : '', adding ? 'new size' : ''].filter(Boolean).join(' · ');
  return (
    <CaptureSheet label="What did you see" lead={p.back} title={p.title} sub={p.sub} onClose={p.onClose}
      dock={(
        <Dock words={words}>
          <Button kind="white" class="ow-s-capture-btn" icon={need || phase.k === 'error' ? undefined : 'check'} state={need ? 'disabled' : sending ? 'sending' : 'idle'} onClick={() => { void save(); }}>
            {need || (phase.k === 'error' ? WORD.retry : 'Save the price')}
          </Button>
        </Dock>
      )}>
      {p.find}
      <label class="ow-s-capture-price">
        <Icon name="store" size={20} stroke={2} />
        <input list="ow-s-shops" autoComplete="off" maxLength={60} placeholder="Which shop?" aria-label="Which shop" value={shop} onInput={(e) => setShop((e.target as HTMLInputElement).value)} />
        {shopName && !known && <span class="ow-s-capture-aside mono">new supplier</span>}
        <datalist id="ow-s-shops">{b.suppliers.map((x) => <option key={x.id} value={x.name} />)}</datalist>
      </label>
      {sizes.length > 0 && (
        <div class="ow-s-capture-pick" role="radiogroup" aria-label="Which size">
          {sizes.map((x, i) => <button key={x} type="button" role="radio" aria-checked={vi === i} class={cx(vi === i && 'on')} onClick={() => { setVi(i); setPack(null); }}>{x}</button>)}
          {item.oneList !== false && <button type="button" role="radio" aria-checked={vi === NEW} class={cx('new', vi === NEW && 'on')} onClick={() => { setVi(NEW); setPack(null); }}><Icon name="plus" size={14} stroke={2.4} />Size</button>}
        </div>
      )}
      <div class="ow-s-capture-sizes"><div class="open">
        <div class="pair">
          {vi === NEW
            ? <input class="s" autoComplete="off" maxLength={40} placeholder="The new size" aria-label="The new size" value={fresh} ref={(el) => { if (el && !fresh) el.focus(); }} onInput={(e) => setFresh((e.target as HTMLInputElement).value)} />
            : <b class={size ? undefined : 'soft'}>{size ? `for ${size}` : 'Their price'}</b>}
          <input class="p mono" inputMode="numeric" placeholder="Price" aria-label="Their price" value={price ? fig(Number(price)) : ''} onInput={(e) => setPrice((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10))} />
          <span class="mono">UGX</span>
        </div>
        {Number(price) > 0 && <PriceFor units={units} value={packing} on={setPack} />}
      </div></div>
      {phase.k === 'error' && <div class="ow-s-capture-err" role="alert"><Icon name="warning" size={18} stroke={2} /><span><b>Not saved</b>{phase.why && <span>{phase.why}</span>}</span></div>}
      {per && (mine || others.length > 0) && (
        <Lines b={b} rows={[
          { sid: 'new', name: known ? known.name : shopName || 'This shop', cost: per.price, best: versus != null && versus > 0,
            tag: moved != null && moved !== 0 ? `${moved > 0 ? 'Price up +' : 'Price down −'}${fig(Math.abs(moved))}` : versus != null && versus !== 0 ? `${fig(Math.abs(versus))} ${versus > 0 ? 'less' : 'more'}` : undefined,
            more: moved != null ? moved > 0 : versus != null && versus < 0 },
          ...others.map((r, i) => ({ sid: r.supplierId, cost: r.cost, now: i === 0 })),
        ]} />
      )}
      {moved != null && moved > 0 && <Sees bell who={managerName(b)} word="Cost up" tone="ink" />}
    </CaptureSheet>
  );
}
