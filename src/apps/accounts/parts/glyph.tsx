/*
 * The Accounts canvas's icons that src/ui/icons.tsx does not have (docs/canvas/accounts-agent/tools/kit.py I), and
 * the one square every row leads with. A shared icon stays in src/ui; these are Accounts' own.
 *
 *   <Mark name="fuel" size={16} />       a shared icon's name or one of these
 *   <Tile what="bank" tone="blue" />     40 px; a customer's or supplier's letters: <Tile letters="KC" tone="good" />
 *   ACCOUNT_ICON[account]                Cash, Mobile, Bank
 */
import type { JSX } from 'preact';
import type { Account, LineKind } from '../../../core/accounts/types.ts';
import type { KindId } from '../../../core/accounts/kinds.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import './accounts.css';

const G = {
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 8h4"/><path d="M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M15 11c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3"/><path d="M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/>',
  sums: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 7.6-1.7"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 0 2 0h14"/><path d="M9 8h7"/>',
  scale: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 7h6zM19 7l-3 7h6z"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2z"/><path d="M17 14h.01"/>',
  move: '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 12l4 4-4 4"/><path d="M21 16H7"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>',
  tool: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.2L3.5 17.4l3.1 3.1 5.7-5.7a4 4 0 0 0 5.2-5.3l-2.6 2.6-2.5-.5-.5-2.5z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
} as const;
export type GlyphName = keyof typeof G;
export type MarkName = IconName | GlyphName;
const mine = (n: MarkName): n is GlyphName => Object.prototype.hasOwnProperty.call(G, n);

export function Mark(p: { name: MarkName; size?: number; stroke?: number; class?: string; style?: JSX.CSSProperties }): JSX.Element {
  const { name, size = 20, stroke = 2 } = p;
  if (!mine(name)) return <Icon name={name} size={size} stroke={stroke} class={p.class} style={p.style} />;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={p.class} style={p.style} dangerouslySetInnerHTML={{ __html: G[name] }} />;
}

export const ACCOUNT_ICON: Record<Account, MarkName> = { cash: 'cash', momo: 'mobile', bank: 'bank' };
export const LINE_ICON: Record<LineKind, MarkName> = {
  sale: 'store', cust: 'receipt', agent: 'receipt', loan: 'bank', assetSold: 'box', other: 'tray-in', ownerIn: 'person', trip: 'truck', bill: 'receipt', consignor: 'box', cost: 'fuel',
  refund: 'undo', change: 'undo', bonus: 'coins', wages: 'customers', rent: 'home', loanPay: 'bank', asset: 'box', ownerOut: 'person', move: 'move', gap: 'scale',
};
/** The + sheet's kinds (kinds.ts); a move draws its two accounts. */
export const KIND_ICON: Record<KindId, MarkName[]> = {
  customer: ['customers'], loan: ['coins'], assetSold: ['box'], otherIn: ['dots'], ownerIn: ['person'],
  fuel: ['fuel'], transport: ['truck'], casual: ['tool'], airtime: ['mobile'], power: ['bolt'], asset: ['box'], ownerOut: ['person'], otherOut: ['dots'],
  bankCash: ['cash', 'arrow-right', 'bank'], mobileToBank: ['mobile', 'arrow-right', 'bank'], bankToCash: ['bank', 'arrow-right', 'cash'],
};

export type TileTone = 'plain' | 'good' | 'warn' | 'bad' | 'blue' | 'navy';
export function Tile(p: { what?: MarkName; letters?: string; tone?: TileTone; size?: number }): JSX.Element {
  const s = p.size || 40;
  return <span aria-hidden="true" class={cx('ax-tile', p.tone)} style={{ width: `${s}px`, height: `${s}px`, fontSize: `${Math.max(11, Math.round(s * 0.33))}px` }}>{p.what ? <Mark name={p.what} size={Math.round(s * 0.5)} /> : p.letters}</span>;
}

/** Who hears it: a bell is a real push, an eye is what another app or the owner's log only shows (Main.dc.html). */
export function Told(p: { who: string; words: string; eye?: boolean; navy?: boolean; done?: boolean }): JSX.Element {
  // Before it is done it says what the button will do: "Sam · Gave" read as done already (LINEUP Ac-15).
  return <span class={cx('ax-told', p.navy && 'navy', p.done && 'done')}><Mark name={p.eye ? 'eye' : 'bell'} size={13} />{p.done ? <>{p.who} · <b>{p.words}</b></> : <>{p.eye ? `${p.who} sees it` : `Tells ${p.who}`}</>}</span>;
}
