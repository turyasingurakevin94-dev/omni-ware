/*
 * The Supplier canvas's icons (docs/canvas/supplier-agent/tools/kit.py I) that src/ui/icons.tsx has not, faces, and the
 * square every row leads with. A shared icon stays in src/ui.
 *
 *   <Mark name="roof" size={20} />    a shared icon's name, or one of these
 *   <Tile icon="roof" tone="blue" />  40 px · tones plain blue good warn bad navy · an unknown icon is a box
 *   <Face who={DENIS} size={48} />    one person, one tint, their letters never under 12 px
 *   <Me name="Namanve Sheets" />      the supplier: a business, neutral
 */
import type { JSX } from 'preact';
import { faceOf } from '../../../core/supplier/rules.ts';
import type { Item, Who } from '../../../core/supplier/types.ts';
import { initials } from '../../../core/names.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import './parts.css';

const G = {
  roof: '<path d="M3 8c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0 3 2.5 4.5 0"/><path d="M3 8v9M7.5 8v9M12 8v9M16.5 8v9M21 8v9"/><path d="M3 17c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0 3 2.5 4.5 0"/>',
  ridge: '<path d="M2 16L12 7l10 9"/><path d="M2 20l10-9 10 9"/>',
  valley: '<path d="M3 7l9 9 9-9"/><path d="M3 12l9 9 9-9"/>',
  gutter: '<path d="M3 8h18v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M7 16v4M17 16v4"/>',
  screw: '<path d="M7 4h10M12 4v14l-2 3M9 8l6 2M9 12l6 2"/>',
  barrow: '<path d="M3 6h13l-2.5 8H7z"/><path d="M13.5 14L22 9M15.5 13l1.5 7"/><circle cx="7" cy="18" r="2.5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>',
  hand: '<path d="M8 12V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v7M14 11V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-4a1.5 1.5 0 0 1 2.6-1.5L8 14"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2z"/><path d="M17 14h.01"/>',
  sun: '<path d="M12 3v3M5 7l2 2M19 7l-2 2M3 15h2M19 15h2"/><path d="M7 15a5 5 0 0 1 10 0z"/><path d="M4 19h16"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M15 11c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3"/><path d="M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/>',
  out: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>',
  shop: '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6z"/><path d="M9 20v-6h6v6"/>',
  scale: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 7h6zM19 7l-3 7h6z"/>',
  edit: '<path d="M4 20l4-1L20 7l-3-3L5 16z"/>',
  back2: '<path d="M9 7H4V2"/><path d="M4 7a9 9 0 1 1-1 8"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  exit: '<path d="M9 4H5v16h4"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/>',
  spin: '<path d="M21 12a9 9 0 1 1-6.2-8.6"/>',
} as const;
export type GlyphName = keyof typeof G;
export type MarkName = IconName | GlyphName;
const mine = (n: string): n is GlyphName => Object.prototype.hasOwnProperty.call(G, n);

export function Mark(p: { name: MarkName; size?: number; stroke?: number; class?: string }): JSX.Element {
  const { name, size = 20, stroke = 2 } = p, c = cx('su-ic', name === 'spin' && 'spin', p.class);
  if (!mine(name)) return <Icon name={name} size={size} stroke={stroke} class={c} />;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={c} dangerouslySetInnerHTML={{ __html: G[name] }} />;
}

/** The picture of an item: the word the server gives, else what its name says it is; a box when neither does. */
const ITEMS: MarkName[] = ['roof', 'ridge', 'valley', 'gutter', 'screw', 'barrow', 'box', 'tag'];
const NAMED: [RegExp, MarkName][] = [[/ridge/i, 'ridge'], [/valley|flashing/i, 'valley'], [/gutter/i, 'gutter'], [/nail|screw|bolt/i, 'screw'], [/barrow/i, 'barrow'], [/sheet|roof|mabati/i, 'roof']];
export function itemIcon(item?: Item | null): MarkName {
  if (!item) return 'box';
  return ITEMS.find((x) => x === item.icon) || (NAMED.find(([re]) => re.test(item.name)) || [null, 'box' as const])[1];
}

export type Tone = 'plain' | 'blue' | 'good' | 'warn' | 'bad' | 'navy' | 'white';
export function Tile(p: { icon: MarkName; tone?: Tone; size?: number }): JSX.Element {
  const s = p.size || 40;
  return <span aria-hidden="true" class={cx('su-tile', p.tone)} style={{ width: `${s}px`, height: `${s}px` }}><Mark name={p.icon} size={Math.round(s * 0.5)} /></span>;
}

const font = (s: number): number => Math.max(12, Math.round(s * 0.36));
export function Face(p: { who: Who; size?: number; ring?: string }): JSX.Element {
  const s = p.size || 40;
  return <Avatar {...faceOf(p.who)} size={s} font={font(s)} ring={p.ring} />;
}
/** "Namanve Sheets" → NS, on the neutral tint. On navy it wears a ring. */
export function Me(p: { name: string; size?: number; onNavy?: boolean }): JSX.Element {
  const s = p.size || 44;
  return <Avatar initials={initials(p.name)} tint="n" size={s} font={font(s)} ring={p.onNavy ? '0 0 0 2px rgba(255,255,255,.3)' : undefined} />;
}
