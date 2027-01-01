/*
 * What did not go, on the tab (states 1 to 6: error, offline). Kept with no signal: one band, then each answer with its
 * Undo. Refused: the form as they left it, with Try again; a tap on a figure opens it to change it.
 */
import type { JSX } from 'preact';
import { money } from '../../../core/money.ts';
import type { SupplierDay } from '../../../core/supplier/types.ts';
import { Round } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Face, itemIcon, Tile } from '../parts/glyph.tsx';
import { Editor } from '../parts/line.tsx';
import { Band, NotSent, NotSentYet } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { drop } from '../shell/store.ts';
import { Offered } from './bits.tsx';
import { keptWords, unitsOf } from './rules.ts';
import { canRetry, onPrices, saidOf, seenItem, shownAgain, type SaidOf } from './said.ts';

const nothing = (): void => undefined;
/** Refused, or that same one on its way again. */
const stuck = <K extends 'price' | 'offer'>(x: SaidOf<K>): boolean => !!shownAgain<boolean>(x, canRetry(x) || null);

export function Kept(p: { day: SupplierDay }): JSX.Element | null {
  const l = onPrices().filter((x) => x.state === 'kept');
  if (!l.length) return null;
  return (
    <div class="ow-u-prices-kept">
      {l.map((x) => {
        const w = keptWords(p.day, x.say, x.words, x.say.kind === 'item' ? seenItem(x.say.ref) : undefined);
        return <NotSentYet key={x.key} said={x} title={w.title} sub={w.sub} lead={w.item ? <Tile icon={w.item.icon === 'tag' ? 'tag' : itemIcon(w.item)} tone={w.out ? 'plain' : 'blue'} size={44} /> : <Face who={p.day.team.Sourcing} size={44} />} />;
      })}
    </div>
  );
}

/** Not asked any more, or decided: asking again cannot help, so its reason, and a cross. */
export function Told(): JSX.Element {
  return <>{onPrices().filter((x) => x.state === 'refused' && x.code).map((x) => <Band key={x.key} tone="bad" icon="warning" title="Not sent" sub={x.why}><Round plain icon="close" label="Close" onClick={() => { void drop(x.key); }} /></Band>)}</>;
}

export function Refused(p: { day: SupplierDay }): JSX.Element {
  return (
    <>
      {saidOf('price').filter(stuck).map((x) => {
        const row = p.day.prices.find((y) => y.priceId === x.say.priceId), open = () => nav.push('prices/price', { priceId: x.say.priceId });
        if (!row) return null;
        return (
          <div key={x.key} class="ow-u-prices-stuck">
            {x.state === 'refused' && <NotSent said={x} />}
            <Editor plain item={row.item} word="New price" focus="" onFocus={open}
              fields={[...(x.say.from ? [{ key: 'from', label: 'From', value: String(x.say.from), unit: unitsOf(row.item.unit) }] : []), { key: 'price', label: 'Price', value: money(x.say.price), was: money(row.price) }]} />
            <Foot go={{ words: x.words, ok: true }} who={[p.day.team.Sourcing]} said={x} onSend={nothing} />
          </div>
        );
      })}
      {saidOf('offer').filter(stuck).map((x) => (
        <div key={x.key} class="ow-u-prices-stuck">
          {x.state === 'refused' && <NotSent said={x} />}
          <button type="button" class="su-card ow-u-prices-offered" aria-label={`${x.say.name}: change it`} onClick={() => nav.push('prices/offer', x.say.ref ? { ref: x.say.ref } : { name: x.say.name })}><Offered name={x.say.name} price={x.say.typed ? x.say.typed.price : x.say.price} unit={x.say.typed ? x.say.typed.unit : ''} photo={x.say.photo} sizes={x.say.sizes && x.say.sizes.length} /></button>
          <Foot go={{ words: x.words, ok: true }} who={[p.day.team.Sourcing]} said={x} onSend={nothing} />
        </div>
      ))}
    </>
  );
}
