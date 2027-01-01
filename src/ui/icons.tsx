/*
 * The icon set (LANGUAGE.md §2): one module, so every screen reuses these
 * symbols and no part repeats path data. Two families that never mix in
 * one control:
 *
 *   <Icon name="phone" size={18} stroke={2} />     the stroke set, 24 grid, round ends (the interface)
 *   <Duo i={phCoins} size={20} color="#95530C" />  the duotone set, 256 grid (things and places)
 *   <AisleIcon aisle="Roofing" size={24} />        an aisle's duotone in its own ink (§2.4)
 *
 * Icons are aria-hidden: a word or the control's aria-label says what it is.
 * The path data is LANGUAGE.md's, character for character (made from it by
 * a script; the four tab icons are P16's two-path versions so the active tab
 * can fill one part and keep the other a line).
 */
import type { JSX } from 'preact';

type Css = JSX.CSSProperties;

/* ---------------- §2.2 the stroke set ---------------- */

const S = {
  today: "<path d='M6 18a6 6 0 0 1 12 0z'/><path d='M3 18h18M12 4v3M4.9 8.9 7 11M19.1 8.9 17 11' fill='none'/>",
  chats: "<path d='M3 4.5h13v9H8l-5 4z'/><path d='M17.5 8.5H21v11.5l-3.2-2.6H10.5v-2.9' fill='none'/>",
  orders: "<path d='M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9'/>",
  // The Orders tab (P16): two paths, so the active tab fills the box and keeps its inner lines white.
  'orders-tab': "<path d='M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z'/><path d='M3.5 7.5 12 12l8.5-4.5M12 12v9' fill='none' style='stroke:var(--ic-in,currentColor)'/>",
  customers: "<circle cx='9' cy='8' r='3.5'/><path d='M2.5 20c.6-3.6 3.3-6 6.5-6s5.9 2.4 6.5 6z'/><path d='M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2 .9 3.2 2.9 3.5 5.7' fill='none'/>",
  plus: "<path d='M12 5v14M5 12h14'/>",
  /** The Store's red centre: start the next job (store-agent TD01), drawn filled. */
  play: "<path d='M8 5.5v13l10.5-6.5z'/>",
  /** The Store's Shelf tab: shelving with boxes (store-agent SH01; screens Q18). */
  shelf: "<path d='M3.5 3v18M20.5 3v18M3.5 11h17M3.5 19h17'/><path d='M6.5 11V6.5h4.5V11M13 11V8h4.5v3M7 19v-4.5h6V19' fill='none'/>",
  minus: "<path d='M5 12h14'/>",
  /** A stage the order skipped, on a rail's 12 px disc (OR11, OR19, OR31): shorter than minus. */
  skip: "<path d='M6 12h12'/>",
  search: "<circle cx='11' cy='11' r='6.5'/><path d='m20 20-4.2-4.2'/>",
  /** A hard hat: the Contractor kind of customer (CU25; the truck means Delivery). */
  hardhat: "<path d='M3 18h18M5 18v-2.5a7 7 0 0 1 14 0V18M10 9V6h4v3'/>",
  /** The lens ticked: a sourcing ask found (TD20). */
  found: "<circle cx='11' cy='11' r='6.5'/><path d='m20 20-4.2-4.2M8.3 11.2l1.9 1.9 3.4-3.6'/>",
  mic: "<rect x='9' y='3' width='6' height='11' rx='3'/><path d='M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'/>",
  grid: "<rect x='4' y='4' width='6.5' height='6.5' rx='1.5'/><rect x='13.5' y='4' width='6.5' height='6.5' rx='1.5'/><rect x='4' y='13.5' width='6.5' height='6.5' rx='1.5'/><rect x='13.5' y='13.5' width='6.5' height='6.5' rx='1.5'/>",
  close: "<path d='M6 6l12 12M18 6 6 18'/>",
  /** ≠: two counts that differ (the Buyer's Musa counted less). */
  differs: "<path d='M5 9h14M5 15h14M16 4 8 20'/>",
  back: "<path d='M15 6l-6 6 6 6'/>",
  'chevron-right': "<path d='m9 6 6 6-6 6'/>",
  'chevron-down': "<path d='m6 9 6 6 6-6'/>",
  'chevron-up': "<path d='m6 15 6-6 6 6'/>",
  updown: "<path d='m8 9 4-4 4 4M8 15l4 4 4-4'/>",
  'arrow-right': "<path d='M5 12h14M13 6l6 6-6 6'/>",
  slide: "<path d='m6 6 6 6-6 6M12 6l6 6-6 6'/>",
  phone: "<path d='M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2'/>",
  whatsapp: "<path d='M4 20l1.3-3.9A8 8 0 1 1 8 18.8z'/><path d='M9 9.5c0 2.8 2.7 5.5 5.5 5.5l1.3-1.3-1.8-1-1 .8a4.3 4.3 0 0 1-2.3-2.3l.8-1-1-1.8z'/>",
  message: "<path d='M4 5h16v11H9l-5 4z'/>",
  send: "<path d='M21 3 3 10.5l7 2.5 2.5 7zM10 13 21 3'/>",
  basket: "<path d='M5 9h14l-1.5 10h-11zM9 9l3-5 3 5'/>",
  truck: "<path d='M3 6h11v10H3zM14 9h4l3 3v4h-7'/><circle cx='7' cy='17.5' r='1.8'/><circle cx='17' cy='17.5' r='1.8'/>",
  store: "<path d='M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6'/>",
  cash: "<rect x='2.5' y='6' width='19' height='12' rx='2'/><circle cx='12' cy='12' r='2.6' style='stroke:var(--ic-in,currentColor)'/><path d='M6 12h.01M18 12h.01' style='stroke:var(--ic-in,currentColor)'/>",
  mobile: "<rect x='6.5' y='2.5' width='11' height='19' rx='2.5'/><path d='M10.5 18.5h3M10 7h4'/>",
  bank: "<path d='M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18'/>",
  print: "<path d='M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z'/>",
  receipt: "<path d='M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3'/>",
  check: "<path d='m5 12.5 4.5 4.5L19 7'/>",
  checking: "<path d='M9 4h6v3H9zM7 5.5H5V21h14V5.5h-2M9 14l2 2 4-4'/>",
  cart: "<path d='M3 4h2.5l2.2 11h10.6l2-8H6.3'/><circle cx='9' cy='19' r='1.5'/><circle cx='17' cy='19' r='1.5'/>",
  delivered: "<path d='M3.5 7.5 12 3l8.5 4.5V12M3.5 7.5 12 12l8.5-4.5M12 12v9l-8.5-4.5v-9M15 18l2 2 4-4'/>",
  /** Two sheets: a copy of another order (the Store's PK09). */
  copy: "<rect x='8' y='8' width='12' height='12' rx='2'/><path d='M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3'/>",
  /** An arrow into a tray: came in at the gate (the Store's PK01 rail, PK02, PK13). */
  'came-in': "<path d='M12 3v11M7.5 9.5 12 14l4.5-4.5M4 14v6h16v-6'/>",
  /** A stack: the Store's To load (its rail, PK01 · OU01 · OU20). */
  layers: "<path d='M12 3 3 7.5 12 12l9-4.5zM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5'/>",
  clock: "<circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/>",
  hourglass: "<path d='M7 3h10M7 21h10M8 3v3.5a4 4 0 0 0 1.6 3.2L12 11.5l2.4-1.8A4 4 0 0 0 16 6.5V3M8 21v-3.5a4 4 0 0 1 1.6-3.2L12 12.5l2.4 1.8a4 4 0 0 1 1.6 3.2V21'/>",
  warning: "<path d='M12 4 2.8 19.5h18.4zM12 10v4M12 17h.01'/>",
  tag: "<path d='M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0z'/><circle cx='8' cy='8' r='1.4'/>",
  return: "<path d='M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3'/>",
  undo: "<path d='M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4'/>",
  /** ↶ Undo on the bottom toast (the Sourcing boards). */
  revert: "<path d='M9 14L4 9l5-5'/><path d='M4 9h11a5 5 0 0 1 0 10h-3'/>",
  /** A round chat bubble (Ask on WhatsApp, a new ask: the Sourcing boards). */
  bubble: "<path d='M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'/>",
  /** A wall plug (the Sourcing Capture board's item tile). */
  plug: "<path d='M8 3h8l-1 4H9z'/><path d='M9 7l1 14h4l1-14'/><path d='M10 11h4M10 15h4'/>",
  /** A box (a pack, Stock it, List it: the Sourcing boards). */
  box: "<path d='M4 8l8-4 8 4v8l-8 4-8-4z'/><path d='M4 8l8 4 8-4'/><path d='M12 12v8'/>",
  person: "<circle cx='12' cy='8' r='4'/><path d='M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8'/>",
  'person-plus': "<circle cx='10' cy='8' r='4'/><path d='M3 21c0-3.9 3.1-7 7-7 1.4 0 2.7.4 3.8 1.1M18 14v6M15 17h6'/>",
  filter: "<path d='M4 6h16M7 12h10M10 18h4'/>",
  sort: "<path d='M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3'/>",
  camera: "<path d='M4 8h3l1.5-2.5h7L17 8h3v11H4z'/><circle cx='12' cy='13' r='3.3'/>",
  spark: "<path d='M12 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5zM18.5 15.5v4M16.5 17.5h4'/>",
  pin: "<path d='M12 21s7-6.5 7-11.5A7 7 0 1 0 5 9.5C5 14.5 12 21 12 21z'/><circle cx='12' cy='9.5' r='2.4'/>",
  list: "<path d='M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'/>",
  'hand-over': "<path d='M2.5 13.5h3l3-1.5h4.3a1.6 1.6 0 0 1 0 3.2H10'/><path d='M12.8 15.2h3.6l3.3-2.4a1.5 1.5 0 0 1 2 2.2l-4.4 4H8.5l-3-1.5h-3'/><path d='M14 4.5h6M17.5 2l2.5 2.5L17.5 7'/>",
  pen: "<path d='M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z'/><path d='M14.5 5.5l4 4'/>",
  trash: "<path d='M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'/>",
  share: "<path d='M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6'/>",
  lock: "<rect x='4.5' y='10.5' width='15' height='10' rx='2'/><path d='M8 10.5V7.5a4 4 0 0 1 8 0v3'/>",
  note: "<path d='M5 4h14v11l-5 5H5z'/><path d='M14 20v-5h5'/>",
  attach: "<path d='M20 11.5l-8.2 8.2a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.3-7.3'/>",
  backspace: "<path d='M8 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-6-7z'/><path d='M12 9.5l5 5M17 9.5l-5 5'/>",
  offline: "<path d='M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4.2-2.5M14.8 10a10 10 0 0 1 4.2 2.5M2 8.8a15 15 0 0 1 4.2-2.6M10.5 5.1A15 15 0 0 1 22 8.8M12 20h.01'/>",
  flag: "<path d='M5.5 21V3.5M5.5 4.5h11l-2 3.5 2 3.5h-11'/>",
  trophy: "<path d='M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6'/>",
  trend: "<path d='m3 17 6-6 4 4 8-8M15 7h6v6'/>",
  bell: "<path d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4'/>",
  link: "<path d='M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1'/><path d='M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'/>",
  star: "<path d='M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'/>",
  'sign-out': "<path d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9'/>",
  calendar: "<rect x='3.5' y='5' width='17' height='15.5' rx='2'/><path d='M3.5 10h17M8 3v4M16 3v4'/>",
  void: "<path d='M6 3h12v18l-3-2-3 2-3-2-3 2z'/><path d='M9.5 9.5l5 5M14.5 9.5l-5 5'/>",
  // The chat head's "whose chat" chip (S01): two arrows that swap.
  swap: "<path d='M7 7h12l-3.5-3.5M17 17H5l3.5 3.5'/>",
  /* The Store's (store-agent TD boards): */
  /** Coming in: goods down into the tray. */
  'tray-in': "<path d='M12 3v9M8.5 8.5 12 12l3.5-3.5'/><path d='M4 13v6.5h16V13M4 13h4.5l1.2 2.2h4.6L15.5 13H20'/>",
  /** To load: the yard's trolley with a box on it. */
  trolley: "<path d='M3.5 4h2.5l3 12.5H20'/><circle cx='9.5' cy='19' r='1.8'/><path d='M10.5 6.5h8v7h-8z'/>",
  /** A count: the clipboard with lines. */
  count: "<path d='M9 4h6v3H9zM7 5.5H5V21h14V5.5h-2'/><path d='M9 12h6M9 16h4'/>",
  /** Close the yard: the evening. */
  moon: "<path d='M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'/>",
  /** Try again, Reload. */
  retry: "<path d='M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4'/>",
  /** The gate. */
  gate: "<path d='M3 21V5M21 21V5M3 8h18M7 8v13M11 8v13M15 8v13M19 8v13'/>",
  eye: "<path d='M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z'/><circle cx='12' cy='12' r='3'/>",
  /** Big text. */
  'text-size': "<path d='M3 19 8 6l5 13M4.8 14.5h6.4M15 19l3-8 3 8M15.9 16.6h4.2'/>",
  mail: "<rect x='3' y='5' width='18' height='14' rx='2'/><path d='m4 7 8 6 8-6'/>",
  /** The Store's Shelf (store-agent SH01–SH42; screens Q18): scan a shelf label, a count (tally), blind (no figures), in and out. */
  scan: "<path d='M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 8.5v7M11 8.5v7M14 8.5v7M17 8.5v7'/>",
  tally: "<path d='M6 5v14M10 5v14M14 5v14M3.5 15.5 17 8.5M19 5v14'/>",
  blind: "<path d='M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2-2.5 3.2M6.3 7.6C4.4 8.9 3 10.8 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 0 0 4.2 4.2'/>",
  'arrow-up': "<path d='M12 19V5M6 11l6-6 6 6'/>",
  'arrow-down': "<path d='M12 5v14M6 13l6 6 6-6'/>",
  /** The Store's goods in (store-agent IN): scan a label, count blind, the shelf rack, a damaged box, coming in. */
  'scan-line': "<path d='M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7 12h10'/>",
  'eye-off': "<path d='M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.5.9-1.6 2.4-3.1 3.7M6.6 7.6C4.6 8.9 3.1 10.8 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.9-.4 4.1-1M9.9 10a3 3 0 0 0 4.2 4.2'/>",
  rack: "<path d='M4 3.5v17M20 3.5v17M4 9h16M4 15h16'/><path d='M7 9V6.5h4V9M13 15v-3h4v3'/>",
  damaged: "<path d='M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5'/><path d='M12 12l-1.5 3 2 1.5-1 3.5'/>",
  arrive: "<path d='M12 3v9M8.5 8.5 12 12l3.5-3.5'/><path d='M4 13v6h16v-6'/>",
  /** Sourcing (docs/canvas/sourcing-agent/): Asked (a message out), Decide (the scales), Same item, Merge, Move to an aisle, the website. */
  asked: "<path d='M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'/>",
  scales: "<path d='M12 3v18M7 21h10M5 7h14'/><path d='M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z'/>",
  'same-item': "<rect x='3' y='3' width='11' height='11' rx='2'/><rect x='10' y='10' width='11' height='11' rx='2'/>",
  merge: "<circle cx='6' cy='6' r='2.5'/><circle cx='6' cy='18' r='2.5'/><circle cx='18' cy='12' r='2.5'/><path d='M6 8.5v7M8.3 7.2l7.4 3.6'/>",
  'move-aisle': "<path d='M4 12h11M11 8l4 4-4 4'/><path d='M19 4v16'/>",
  globe: "<circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18'/>",
};

export type IconName = keyof typeof S;

export interface IconProps {
  name: IconName;
  /** The box, px (LANGUAGE.md §2.1 sizes). */
  size?: number;
  stroke?: number;
  /** The active tab: the shape filled, its marked part kept a line (P16). */
  on?: boolean;
  class?: string;
  style?: Css;
}

/** A stroke icon: 24 grid, stroke currentColor, round caps and joins. */
export function Icon(p: IconProps): JSX.Element {
  return (
    <svg width={p.size || 20} height={p.size || 20} viewBox="0 0 24 24" fill={p.on ? 'currentColor' : 'none'} stroke="currentColor"
      stroke-width={p.stroke || 1.8} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={p.class} style={p.style}
      dangerouslySetInnerHTML={{ __html: S[p.name] }} />
  );
}

/* ---------------- §2.3 the duotone set ---------------- */
// Each is the inner markup: the 0.2-opacity under-layer first, when it has one.
// Named one by one so a screen ships only the ones it uses.

/** Needs you: money to take */
export const phCoins = "<path d='M240,132c0,19.88-35.82,36-80,36-19.6,0-37.56-3.17-51.47-8.44h0C146.76,156.85,176,142,176,124V96.72h0C212.52,100.06,240,114.58,240,132ZM176,84c0-19.88-35.82-36-80-36S16,64.12,16,84s35.82,36,80,36S176,103.88,176,84Z' opacity='0.2'/><path d='M184,89.57V84c0-25.08-37.83-44-88-44S8,58.92,8,84v40c0,20.89,26.25,37.49,64,42.46V172c0,25.08,37.83,44,88,44s88-18.92,88-44V132C248,111.3,222.58,94.68,184,89.57ZM232,132c0,13.22-30.79,28-72,28-3.73,0-7.43-.13-11.08-.37C170.49,151.77,184,139,184,124V105.74C213.87,110.19,232,122.27,232,132ZM72,150.25V126.46A183.74,183.74,0,0,0,96,128a183.74,183.74,0,0,0,24-1.54v23.79A163,163,0,0,1,96,152,163,163,0,0,1,72,150.25Zm96-40.32V124c0,8.39-12.41,17.4-32,22.87V123.5C148.91,120.37,159.84,115.71,168,109.93ZM96,56c41.21,0,72,14.78,72,28s-30.79,28-72,28S24,97.22,24,84,54.79,56,96,56ZM24,124V109.93c8.16,5.78,19.09,10.44,32,13.57v23.37C36.41,141.4,24,132.39,24,124Zm64,48v-4.17c2.63.1,5.29.17,8,.17,3.88,0,7.67-.13,11.39-.35A121.92,121.92,0,0,0,120,171.41v23.46C100.41,189.4,88,180.39,88,172Zm48,26.25V174.4a179.48,179.48,0,0,0,24,1.6,183.74,183.74,0,0,0,24-1.54v23.79a165.45,165.45,0,0,1-48,0Zm64-3.38V171.5c12.91-3.13,23.84-7.79,32-13.57V172C232,180.39,219.59,189.4,200,194.87Z'/>";
/** Needs you: ready to collect / counter */
export const phStore = "<path d='M224,96v16a32,32,0,0,1-64,0V96H96v16a32,32,0,0,1-64,0V96L46.34,45.8A8,8,0,0,1,54,40H202a8,8,0,0,1,7.69,5.8Z' opacity='0.2'/><path d='M231.69,93.81,217.35,43.6A16.07,16.07,0,0,0,202,32H54A16.07,16.07,0,0,0,38.65,43.6L24.31,93.81A7.94,7.94,0,0,0,24,96v16a40,40,0,0,0,16,32v72a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V144a40,40,0,0,0,16-32V96A7.94,7.94,0,0,0,231.69,93.81ZM54,48H202l11.42,40H42.61Zm98,56v8a24,24,0,0,1-48,0v-8ZM51.06,132.2A24,24,0,0,1,40,112v-8H88v8a24,24,0,0,1-35.12,21.26A7.88,7.88,0,0,0,51.06,132.2ZM200,208H56V151.2a40.57,40.57,0,0,0,8,.8,40,40,0,0,0,32-16,40,40,0,0,0,64,0,40,40,0,0,0,32,16,40.57,40.57,0,0,0,8-.8Zm16-96a24,24,0,0,1-11.07,20.2,8.08,8.08,0,0,0-1.8,1.05A24,24,0,0,1,168,112v-8h48Z'/>";
/** Needs you: waiting too long */
export const phHourglass = "<path d='M180.92,88,128,128,74.67,88Z' opacity='0.2'/><path d='M200,75.64V40a16,16,0,0,0-16-16H72A16,16,0,0,0,56,40V76a16.07,16.07,0,0,0,6.4,12.8L114.67,128,62.4,167.2A16.07,16.07,0,0,0,56,180v36a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V180.36a16.09,16.09,0,0,0-6.35-12.77L141.27,128l52.38-39.59A16.09,16.09,0,0,0,200,75.64ZM72,40H184V75.64L178.23,80H77.33L72,76Zm56,78L98.67,96h58.4Zm56,98H72V180l48-36v24a8,8,0,0,0,16,0V144.08l48,36.28Z'/>";
/** WhatsApp button on a customer row (green soft disc) */
export const phWhatsapp = "<path d='M128,32A96,96,0,0,0,44.89,176.07L32.42,213.46a8,8,0,0,0,10.12,10.12l37.39-12.47A96,96,0,1,0,128,32Zm24,152a80,80,0,0,1-80-80,32,32,0,0,1,32-32l16,32-12.32,18.47a48.19,48.19,0,0,0,25.85,25.85L152,136l32,16A32,32,0,0,1,152,184Z' opacity='0.2'/><path d='M187.58,144.84l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88,40,40,0,0,0,40-40A8,8,0,0,0,187.58,144.84ZM152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155l14.62-9.74,23,11.48A24,24,0,0,1,152,176ZM128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z'/>";
/** Sent moment */
export const phPlane = "<path d='M223.69,42.18l-58.22,192a8,8,0,0,1-14.92,1.25L108,148,20.58,105.45a8,8,0,0,1,1.25-14.92l192-58.22A8,8,0,0,1,223.69,42.18Z' opacity='0.2'/><path d='M227.32,28.68a16,16,0,0,0-15.66-4.08l-.15,0L19.57,82.84a16,16,0,0,0-2.49,29.8L102,154l41.3,84.87A15.86,15.86,0,0,0,157.74,248q.69,0,1.38-.06a15.88,15.88,0,0,0,14-11.51l58.2-191.94c0-.05,0-.1,0-.15A16,16,0,0,0,227.32,28.68ZM157.83,231.85l-.05.14,0-.07-40.06-82.3,48-48a8,8,0,0,0-11.31-11.31l-48,48L24.08,98.25l-.07,0,.14,0L216,40Z'/>";
/** Section mark: "Often with" */
export const phLink = "<path d='M218.34,119.6,183.6,154.34a46.58,46.58,0,0,1-44.31,12.26c-.31.34-.62.67-.95,1L103.6,202.34A46.63,46.63,0,1,1,37.66,136.4L72.4,101.66A46.6,46.6,0,0,1,116.71,89.4c.31-.34.62-.67,1-1L152.4,53.66a46.63,46.63,0,0,1,65.94,65.94Z' opacity='0.2'/><path d='M240,88.23a54.43,54.43,0,0,1-16,37L189.25,160a54.27,54.27,0,0,1-38.63,16h-.05A54.63,54.63,0,0,1,96,119.84a8,8,0,0,1,16,.45A38.62,38.62,0,0,0,150.58,160h0a38.39,38.39,0,0,0,27.31-11.31l34.75-34.75a38.63,38.63,0,0,0-54.63-54.63l-11,11A8,8,0,0,1,135.7,59l11-11A54.65,54.65,0,0,1,224,48,54.86,54.86,0,0,1,240,88.23ZM109,185.66l-11,11A38.41,38.41,0,0,1,70.6,208h0a38.63,38.63,0,0,1-27.29-65.94L78,107.31A38.63,38.63,0,0,1,144,135.71a8,8,0,0,0,7.78,8.22H152a8,8,0,0,0,8-7.78A54.86,54.86,0,0,0,144,96a54.65,54.65,0,0,0-77.27,0L32,130.75A54.62,54.62,0,0,0,70.56,224h0a54.28,54.28,0,0,0,38.64-16l11-11A8,8,0,0,0,109,185.66Z'/>";
/** The aisles button beside search */
export const phGrid = "<path d='M112,56v48a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8h48A8,8,0,0,1,112,56Zm88-8H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V56A8,8,0,0,0,200,48Zm-96,96H56a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,104,144Zm96,0H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,200,144Z' opacity='0.2'/><path d='M200,136H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48v48ZM104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48v48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48v48Z'/>";
/** Section mark: "You sell most"; streak */
export const phFlame = "<path d='M173.79,51.48a221.25,221.25,0,0,0-41.67-34.34,8,8,0,0,0-8.24,0A221.25,221.25,0,0,0,82.21,51.48C54.59,80.48,40,112.47,40,144a88,88,0,0,0,176,0C216,112.47,201.41,80.48,173.79,51.48ZM96,184c0-27.67,22.53-47.28,32-54.3,9.48,7,32,26.63,32,54.3a32,32,0,0,1-64,0Z'/>";
/** Section mark: due */
export const phClock = "<path d='M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z' opacity='0.2'/><path d='M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z'/>";
/** Section mark: their usual */
export const phAgain = "<path d='M216,128a88,88,0,1,1-88-88A88,88,0,0,1,216,128Z' opacity='0.2'/><path d='M136,80v43.47l36.12,21.67a8,8,0,0,1-8.24,13.72l-40-24A8,8,0,0,1,120,128V80a8,8,0,0,1,16,0Zm-8-48A95.44,95.44,0,0,0,60.08,60.15C52.81,67.51,46.35,74.59,40,82V64a8,8,0,0,0-16,0v40a8,8,0,0,0,8,8H72a8,8,0,0,0,0-16H49c7.15-8.42,14.27-16.35,22.39-24.57a80,80,0,1,1,1.66,114.75,8,8,0,1,0-11,11.64A96,96,0,1,0,128,32Z'/>";
/** Basket chip in the light top bar; empty slide knob */
export const phBasket = "<path d='M232,88,216.93,201.06A8,8,0,0,1,209,208H47a8,8,0,0,1-7.93-6.94L24,88Z' opacity='0.2'/><path d='M136,120v56a8,8,0,0,1-16,0V120a8,8,0,0,1,16,0Zm36.84-.8-5.6,56A8,8,0,0,0,174.4,184a7.32,7.32,0,0,0,.81,0,8,8,0,0,0,7.95-7.2l5.6-56a8,8,0,0,0-15.92-1.6Zm-89.68,0a8,8,0,0,0-15.92,1.6l5.6,56a8,8,0,0,0,8,7.2,7.32,7.32,0,0,0,.81,0,8,8,0,0,0,7.16-8.76ZM239.93,89.06,224.86,202.12A16.06,16.06,0,0,1,209,216H47a16.06,16.06,0,0,1-15.86-13.88L16.07,89.06A8,8,0,0,1,24,80H68.37L122,18.73a8,8,0,0,1,12,0L187.63,80H232a8,8,0,0,1,7.93,9.06ZM89.63,80h76.74L128,36.15ZM222.86,96H33.14L47,200H209Z'/>";
/** Tick inside a usual tile badge */
export const phCheck = "<path d='M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z'/>";
/** + inside a usual tile badge */
export const phPlus = "<path d='M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z'/>";
/** New customer mark; suggestions */
export const phSparkle = "<path d='M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z'/>";
/** Inside the who pill */
export const phSwap = "<path d='M184.49,167.51a12,12,0,0,1,0,17l-48,48a12,12,0,0,1-17,0l-48-48a12,12,0,0,1,17-17L128,207l39.51-39.52A12,12,0,0,1,184.49,167.51Zm-96-79L128,49l39.51,39.52a12,12,0,0,0,17-17l-48-48a12,12,0,0,0-17,0l-48,48a12,12,0,0,0,17,17Z'/>";
/** New customer on a navy page head */
export const phUserPlus = "<path d='M168,100a60,60,0,1,1-60-60A60,60,0,0,1,168,100Z' opacity='0.2'/><path d='M256,136a8,8,0,0,1-8,8H232v16a8,8,0,0,1-16,0V144H200a8,8,0,0,1,0-16h16V112a8,8,0,0,1,16,0v16h16A8,8,0,0,1,256,136Zm-57.87,58.85a8,8,0,0,1-12.26,10.3C165.75,181.19,138.09,168,108,168s-57.75,13.19-77.87,37.15a8,8,0,0,1-12.25-10.3c14.94-17.78,33.52-30.41,54.17-37.17a68,68,0,1,1,71.9,0C164.6,164.44,183.18,177.07,198.13,194.85ZM108,152a52,52,0,1,0-52-52A52.06,52.06,0,0,0,108,152Z'/>";
/** Resume */
export const phArrowR = "<path d='M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z'/>";
/** Done on a light card */
export const phCheckCircle = "<path d='M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm45.66,85.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z'/>";
/** Every search field (light and navy) */
export const phSearch = "<path d='M192,112a80,80,0,1,1-80-80A80,80,0,0,1,192,112Z' opacity='0.2'/><path d='M229.66,218.34,179.6,168.28a88.21,88.21,0,1,0-11.32,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z'/>";
/** Generic item with no aisle */
export const phBox = "<path d='M128,129.09V232a8,8,0,0,1-3.84-1l-88-48.18a8,8,0,0,1-4.16-7V80.18a8,8,0,0,1,.7-3.25Z' opacity='0.2'/><path d='M223.68,66.15,135.68,18a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,32l80.34,44-29.77,16.3-80.35-44ZM128,120,47.66,76l33.9-18.56,80.34,44ZM40,90l80,43.78v85.79L40,175.82Zm176,85.78h0l-80,43.79V133.82l32-17.51V152a8,8,0,0,0,16,0V107.55L216,90v85.77Z'/>";
/** Mic inside a search field (white on a navy 36 px disc) */
export const phMic = "<path d='M80,128V64a48,48,0,0,1,96,0v64a48,48,0,0,1-96,0Zm128,0a8,8,0,0,0-16,0,64,64,0,0,1-128,0,8,8,0,0,0-16,0,80.11,80.11,0,0,0,72,79.6V240a8,8,0,0,0,16,0V207.6A80.11,80.11,0,0,0,208,128Z'/>";
/** Play all (navy on mint 22 px disc, at 10 px) */
export const phPlay = "<path d='M240,128a15.74,15.74,0,0,1-7.6,13.51L88.32,229.65a16,16,0,0,1-16.2.3A15.86,15.86,0,0,1,64,216.13V39.87a15.86,15.86,0,0,1,8.12-13.82,16,16,0,0,1,16.2.3L232.4,114.49A15.74,15.74,0,0,1,240,128Z'/>";

export interface DuoProps {
  /** One of the ph… exports above. */
  i: string;
  size?: number;
  /** The fill (LANGUAGE.md: set it on the parent, or give the hex). */
  color?: string;
  class?: string;
  style?: Css;
}

/** A duotone icon: 256 grid, filled. */
export function Duo(p: DuoProps): JSX.Element {
  return (
    <svg width={p.size || 20} height={p.size || 20} viewBox="0 0 256 256" fill={p.color || 'currentColor'} aria-hidden="true"
      class={p.class} style={p.style} dangerouslySetInnerHTML={{ __html: p.i }} />
  );
}

/* ---------------- §2.4 aisle icons, tinted per aisle ---------------- */

export type AisleKey = 'roof' | 'cement' | 'block' | 'nail' | 'pipe' | 'sanit' | 'paint' | 'electr' | 'wood' | 'steel' | 'door' | 'glue' | 'tile' | 'tool' | 'fallback';

/** Each aisle: its ink (the icon), its soft (the square), its duotone. The same aisle is the same colour on every screen. */
export const AISLE: Record<AisleKey, { ink: string; soft: string; i: string }> = {
  roof: { ink: '#1A5A8A', soft: '#DCEAF8', i: "<path d='M216,116.69V216H152V152H104v64H40V116.69l82.34-82.35a8,8,0,0,1,11.32,0Z' opacity='0.2'/><path d='M240,208H224V136l2.34,2.34A8,8,0,0,0,237.66,127L139.31,28.68a16,16,0,0,0-22.62,0L18.34,127a8,8,0,0,0,11.32,11.31L32,136v72H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16ZM48,120l80-80,80,80v88H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48Zm96,88H112V160h32Z'/>" },
  cement: { ink: '#5F6980', soft: '#EFECE6', i: phBox },
  block: { ink: '#8E4A22', soft: '#F6E6DC', i: "<path d='M128,104H32V56h96Zm48,0v48H128v48h96V104Z' opacity='0.2'/><path d='M224,48H32a8,8,0,0,0-8,8V200a8,8,0,0,0,8,8H224a8,8,0,0,0,8-8V56A8,8,0,0,0,224,48ZM88,144V112h80v32Zm-48,0V112H72v32Zm144-32h32v32H184Zm32-16H136V64h80ZM120,64V96H40V64ZM40,160h80v32H40Zm96,32V160h80v32Z'/>" },
  nail: { ink: '#3A3F9B', soft: '#E4E6FA', i: "<path d='M219.84,73.16,131.84,25a8,8,0,0,0-7.68,0l-88,48.18a8,8,0,0,0-4.16,7v95.64a8,8,0,0,0,4.16,7l88,48.18a8,8,0,0,0,7.68,0l88-48.18a8,8,0,0,0,4.16-7V80.18A8,8,0,0,0,219.84,73.16ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z' opacity='0.2'/><path d='M128,80a48,48,0,1,0,48,48A48.06,48.06,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm95.68-93.85L135.68,18a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17h0a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,224,40,175.82V80.18L128,32l88,48.17v95.63Z'/>" },
  pipe: { ink: '#0E6A6A', soft: '#DDF1F0', i: "<path d='M168,48v64H144a32,32,0,0,0-32,32v24H48V144a96,96,0,0,1,96-96Z' opacity='0.2'/><path d='M232,104H208V56h24a8,8,0,0,0,0-16H205.83A16,16,0,0,0,192,32H176a16,16,0,0,0-13.83,8H144A104.11,104.11,0,0,0,40,144v18.16A16,16,0,0,0,32,176v16a16,16,0,0,0,8,13.84V232a8,8,0,0,0,16,0V208h48v24a8,8,0,0,0,16,0V205.84A16,16,0,0,0,128,192V176a16,16,0,0,0-8-13.84V144a24,24,0,0,1,24-24h18.17A16,16,0,0,0,176,128h16a16,16,0,0,0,13.83-8H232a8,8,0,0,0,0-16ZM112,176v16H48V176Zm-8-32v16H56V144a88.1,88.1,0,0,1,88-88h16v48H144A40,40,0,0,0,104,144Zm72-32V48h16v63.8c0,.07,0,.13,0,.2Z'/>" },
  sanit: { ink: '#1A5A8A', soft: '#DCF0F8', i: "<path d='M167.92,222.87A8,8,0,0,1,160,232H96a8,8,0,0,1-7.92-9.13l4.34-30.36h0a88.21,88.21,0,0,0,71.14,0h0ZM184,32H72a8,8,0,0,0-8,8v72H192V40A8,8,0,0,0,184,32Z' opacity='0.2'/><path d='M120,64a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h16A8,8,0,0,1,120,64Zm52.32,133.14,3.52,24.6A16,16,0,0,1,160,240H96a16,16,0,0,1-15.84-18.26l3.52-24.6A96.09,96.09,0,0,1,32,112a8,8,0,0,1,8-8H56V40A16,16,0,0,1,72,24H184a16,16,0,0,1,16,16v64h16a8,8,0,0,1,8,8A96.09,96.09,0,0,1,172.32,197.14ZM72,104H184V40H72Zm85.07,99.5a96.15,96.15,0,0,1-58.14,0L96,224h64ZM207.6,120H48.4a80,80,0,0,0,159.2,0Z'/>" },
  paint: { ink: '#7A3268', soft: '#F6E4F1', i: "<path d='M208,64v64a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V64a8,8,0,0,1,8-8H200A8,8,0,0,1,208,64Z' opacity='0.2'/><path d='M232,88H216V64a16,16,0,0,0-16-16H48A16,16,0,0,0,32,64V88H16a8,8,0,0,0,0,16H32v24a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V104h16v50L131.6,182.65A16.07,16.07,0,0,0,120,198v34a8,8,0,0,0,16,0V198l100.4-28.68A16.07,16.07,0,0,0,248,154V104A16,16,0,0,0,232,88Zm-32,40H48V64H200v64Z'/>" },
  electr: { ink: '#95530C', soft: '#FDEEE1', i: "<path d='M96,240l16-80L48,136,160,16,144,96l64,24Z' opacity='0.2'/><path d='M215.79,118.17a8,8,0,0,0-5-5.66L153.18,90.9l14.66-73.33a8,8,0,0,0-13.69-7l-112,120a8,8,0,0,0,3,13l57.63,21.61L88.16,238.43a8,8,0,0,0,13.69,7l112-120A8,8,0,0,0,215.79,118.17ZM109.37,214l10.47-52.38a8,8,0,0,0-5-9.06L62,132.71l84.62-90.66L136.16,94.43a8,8,0,0,0,5,9.06l52.8,19.8Z'/>" },
  wood: { ink: '#7A4A02', soft: '#F6EBD9', i: "<path d='M240,136c0,35.35-17.91,64-40,64s-40-28.65-40-64,17.91-64,40-64S240,100.65,240,136Z' opacity='0.2'/><path d='M212,136a12,12,0,1,1-12-12A12,12,0,0,1,212,136Zm36,0c0,40.37-21.08,72-48,72H56c-26.92,0-48-31.63-48-72S29.08,64,56,64H92.69l37.65-37.66A8,8,0,0,1,136,24h32a8,8,0,0,1,0,16H139.31l-24,24H200C226.92,64,248,95.63,248,136ZM56,192H169.51a73.46,73.46,0,0,1-12.67-24H80a8,8,0,0,1,0-16h73.16A110.63,110.63,0,0,1,152,136c0-22.86,6.76-42.9,17.51-56H56c-12.47,0-23.55,13.26-28.8,32H104a8,8,0,0,1,0,16H24.35q-.34,3.93-.35,8C24,166.36,38.65,192,56,192Zm176-56c0-30.36-14.65-56-32-56s-32,25.64-32,56,14.65,56,32,56S232,166.36,232,136Z'/>" },
  steel: { ink: '#3D4A5C', soft: '#E8EBF0', i: "<path d='M112,48V208a8,8,0,0,1-8,8H64a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8h40A8,8,0,0,1,112,48Zm80-8H152a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8h40a8,8,0,0,0,8-8V48A8,8,0,0,0,192,40Z' opacity='0.2'/><path d='M104,32H64A16,16,0,0,0,48,48V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,104,32Zm0,176H64V48h40ZM192,32H152a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,192,32Zm0,176H152V48h40Z'/>" },
  door: { ink: '#0F6B43', soft: '#E4F4EA', i: "<path d='M200,40V224H56V40a8,8,0,0,1,8-8H192A8,8,0,0,1,200,40Z' opacity='0.2'/><path d='M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z'/>" },
  glue: { ink: '#5B4B8A', soft: '#ECE7F7', i: "<path d='M208,144a80,80,0,0,1-160,0c0-72,80-128,80-128S208,72,208,144Z' opacity='0.2'/><path d='M174,47.75a254.19,254.19,0,0,0-41.45-38.3,8,8,0,0,0-9.18,0A254.19,254.19,0,0,0,82,47.75C54.51,79.32,40,112.6,40,144a88,88,0,0,0,176,0C216,112.6,201.49,79.32,174,47.75ZM128,216a72.08,72.08,0,0,1-72-72c0-57.23,55.47-105,72-118,16.53,13,72,60.75,72,118A72.08,72.08,0,0,1,128,216Zm55.89-62.66a57.6,57.6,0,0,1-46.56,46.55A8.75,8.75,0,0,1,136,200a8,8,0,0,1-1.32-15.89c16.57-2.79,30.63-16.85,33.44-33.45a8,8,0,0,1,15.78,2.68Z'/>" },
  tile: { ink: '#0E5E57', soft: '#DDF1EE', i: "<path d='M208,56V200a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8H200A8,8,0,0,1,208,56Z' opacity='0.2'/><path d='M200,40H56A16,16,0,0,0,40,56V200a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,80H136V56h64ZM120,56v64H56V56ZM56,136h64v64H56Zm144,64H136V136h64v64Z'/>" },
  tool: { ink: '#8E2A22', soft: '#FBE5E2', i: "<path d='M245.66,129,217,157.66a8,8,0,0,1-11.3,0L168.1,120l-28,28-32-32,28-28L80,31.78a87.81,87.81,0,0,1,98.31,18l67.35,67.89A8,8,0,0,1,245.66,129Z' opacity='0.2'/><path d='M251.34,112,183.88,44.08a96.1,96.1,0,0,0-135.77,0l-.09.09L34.25,58.4A8,8,0,0,0,45.74,69.53L59.47,55.35a79.92,79.92,0,0,1,18.71-13.9L124.68,88l-96,96a16,16,0,0,0,0,22.63l20.69,20.69a16,16,0,0,0,22.63,0l96-96,14.34,14.34h0L200,163.3a16,16,0,0,0,22.63,0l28.69-28.69A16,16,0,0,0,251.34,112ZM60.68,216,40,195.31l68-68L128.68,148ZM162.34,114.32,140,136.67,119.31,116l22.35-22.35a8,8,0,0,0,0-11.32L94.32,35a80,80,0,0,1,78.23,20.41l44.22,44.51L188,128.66l-14.34-14.34A8,8,0,0,0,162.34,114.32Zm49,37.66-12-12L228,111.25l12,12Z'/>" },
  fallback: { ink: '#5F6980', soft: '#EFECE6', i: "<path d='M128,129.09V232a8,8,0,0,1-3.84-1l-88-48.16a8,8,0,0,1-4.16-7V80.2a8,8,0,0,1,.7-3.27Z' opacity='0.2'/><path d='M223.68,66.15,135.68,18h0a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,32h0l80.34,44L128,120,47.66,76ZM40,90l80,43.78v85.79L40,175.82Zm96,129.57V133.82L216,90v85.78Z'/>" },
};

/** The shop's aisle names (src/core: item.aisle) to their icon. */
const AISLE_WORDS: [RegExp, AisleKey][] = [
  [/roof|iron sheet|ridge|gutter/i, 'roof'], [/cement|concrete mix/i, 'cement'], [/block|brick/i, 'block'],
  [/fasten|nail|screw|bolt/i, 'nail'], [/plumb|pipe/i, 'pipe'], [/sanit|toilet|sink/i, 'sanit'], [/paint|emulsion/i, 'paint'],
  [/electr|cable|socket/i, 'electr'], [/timber|wood/i, 'wood'], [/steel|bar|rod/i, 'steel'], [/door|lock|hinge/i, 'door'],
  [/adhes|glue/i, 'glue'], [/tile|grout/i, 'tile'], [/tool|wheelbarrow/i, 'tool'],
];

export function aisleKey(aisle: string): AisleKey {
  const hit = AISLE_WORDS.find(([re]) => re.test(aisle || ''));
  return hit ? hit[1] : 'fallback';
}

/** An aisle's duotone in its ink: `<AisleIcon aisle="Roofing" size={24} />`. */
export function AisleIcon(p: { aisle: string; size?: number; color?: string }): JSX.Element {
  const a = AISLE[aisleKey(p.aisle)];
  return <Duo i={a.i} size={p.size || 24} color={p.color || a.ink} />;
}

/** Each stage's stroke icon (§2.2): Checking the clipboard, Buying the cart, Packing the box, On the road the truck, Delivered the ticked box. */
export const STAGE_ICON: Record<'checking' | 'buying' | 'packing' | 'road' | 'delivered', IconName> = {
  checking: 'checking', buying: 'cart', packing: 'orders', road: 'truck', delivered: 'delivered',
};
