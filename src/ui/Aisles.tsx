/*
 * P14 · Aisle chips and aisle tiles (LANGUAGE.md §3 P14). A chip row
 * bleeds past the gutters and scrolls; the tiles are a 3-up grid whose last
 * tile, "All aisles", is the navy tile.
 *
 *   <AisleChips aisles={[{ name: 'Tools', on: … }, { name: 'Doors & locks', on: … }]} />
 *   <AisleTiles tiles={[{ name: 'Roofing', count: 86, on: … }, …]} all={{ count: 1153, on: … }} />
 */
import type { JSX } from 'preact';
import { AisleIcon } from './icons.tsx';
import { Tap } from './util.tsx';
import './aisles.css';

export function AisleChips(p: { aisles: { name: string; on: () => void }[] }): JSX.Element {
  return (
    <div class="ow-achips">
      {p.aisles.map((a) => <Tap key={a.name} on={a.on} class="ow-achip"><AisleIcon aisle={a.name} size={18} />{a.name}</Tap>)}
    </div>
  );
}

