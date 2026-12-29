/* The shop on You (canvas "You, filled"): who asks, who prices, who pays, and one tap to call the shop's own line (S12). */
import type { JSX } from 'preact';
import type { SupplierDay } from '../../../core/supplier/types.ts';
import { Call, Chip } from '../parts/bits.tsx';
import { Face, Tile } from '../parts/glyph.tsx';
import { peopleOf } from './rules.ts';

export function Shop(p: { d: SupplierDay }): JSX.Element {
  const { shop, team } = p.d;
  return (
    <section class="su-card ow-u-you-shop" aria-label={shop.name}>
      <div class="top"><Tile icon="shop" tone="blue" size={44} /><b>{shop.name}</b>{shop.phone && <Call plain phone={shop.phone} name={shop.name} />}</div>
      <ul>{peopleOf(team).map((x) => (
        <li key={x.who.name}>
          <Face who={x.who} size={40} />
          <span class="w"><b>{x.who.name}</b><small>{x.jobs}</small></span>
          <span class="does">{x.does.map(([icon, word]) => <Chip key={word} tone="blue" icon={icon}>{word}</Chip>)}</span>
        </li>
      ))}</ul>
    </section>
  );
}
