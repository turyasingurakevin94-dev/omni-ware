/*
 * The Owner canvas's icons (docs/canvas/owner-agent/tools/kit.py, team_parts.py) that src/ui/icons.tsx has not, the
 * square a row leads with, and faces. A shared icon stays in src/ui.
 *
 *   <Mark name="log" size={24} />       a shared icon's name, or one of these
 *   <Tile icon="percent" size={34} />   tones plain good warn bad navy mint
 *   <Face who={ruth} size={32} />       one person, one tint, letters never under 12 px; who null: "By itself", a clock
 */
import type { JSX } from 'preact';
import type { Person } from '../../../core/owner/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import './parts.css';

const G = {
  sun: '<path d="M12 3v3M5 7l2 2M19 7l-2 2M3 15h2M19 15h2"/><path d="M7 15a5 5 0 0 1 10 0z"/><path d="M4 19h16"/>',
  log: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 7v6M16 10h6"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/>',
  call: '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  desk: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.5a4.3 4.3 0 0 1-.5 9.5z"/><path d="M9.5 13l2 2 3.5-3.5"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  flag: '<path d="M5 21V4h13l-3 4 3 4H5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  more: '<path d="M5 9l7 7 7-7"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  belloff: '<path d="M18 13V8a6 6 0 0 0-9.5-4.9M6 8c0 7-3 9-3 9h14M10.3 21a1.94 1.94 0 0 0 3.4 0M3 3l18 18"/>',
  bill: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  unbill: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9.5 8.5l5 5M14.500 8.500l-5 5"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2z"/><path d="M17 14h.01"/>',
  aisle: '<path d="M4 3v18M20 3v18M4 9h16M4 17h16"/><path d="M8 9V5h4v4M13 17v-4h4v4"/>',
  edit: '<path d="M4 20l4-1L20 7l-3-3L5 16z"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M15 11c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3"/><path d="M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 0 2 0h14"/><path d="M9 8h7"/>',
  shop: '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6z"/><path d="M9 20v-6h6v6"/>',
  spin: '<path d="M21 12a9 9 0 1 1-6.2-8.6"/>',
} as const;
export type GlyphName = keyof typeof G;
export type MarkName = IconName | GlyphName;
const mine = (n: string): n is GlyphName => Object.prototype.hasOwnProperty.call(G, n);

export function Mark(p: { name: MarkName; size?: number; stroke?: number; class?: string }): JSX.Element {
  const { name, size = 20, stroke = 2 } = p, c = cx('own-ic', name === 'spin' && 'spin', p.class);
  if (!mine(name)) return <Icon name={name} size={size} stroke={stroke} class={c} />;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={c} dangerouslySetInnerHTML={{ __html: G[name] }} />;
}

export type TileTone = 'plain' | 'good' | 'warn' | 'bad' | 'navy' | 'mint';
export function Tile(p: { icon: MarkName; tone?: TileTone; size?: number }): JSX.Element {
  const s = p.size || 40;
  return <span aria-hidden="true" class={cx('own-tile', p.tone)} style={{ width: `${s}px`, height: `${s}px` }}><Mark name={p.icon} size={Math.round(s * 0.5)} /></span>;
}

/** `ring` on navy: the soft white one; or any colour. */
export function Face(p: { who: Pick<Person, 'initials' | 'tint'> | null; size?: number; ring?: 'navy' | string }): JSX.Element {
  const s = p.size || 32, ring = p.ring ? `0 0 0 2px ${p.ring === 'navy' ? 'rgba(255,255,255,.3)' : p.ring}` : undefined;
  if (!p.who) return <span aria-hidden="true" class="own-auto" style={{ width: `${s}px`, height: `${s}px`, boxShadow: ring }}><Mark name="clock" size={Math.round(s / 2)} /></span>;
  return <Avatar initials={p.who.initials} tint={p.who.tint} size={s} font={Math.max(12, Math.round(s * 0.36))} onNavy ring={ring} />;
}
