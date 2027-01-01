/*
 * The supplier's own app, as Moses's screens read it (0199; docs/spec/04-screens-sourcing-data.md §8). Pure.
 *
 *   takesAsks(b, sid)          an ask goes to their phone, not by WhatsApp
 *   appState(b, sid, now)      none · invited · in · stopped, or null (the books cannot say: draw nothing)
 *   sameToday(b, x)            how many of their other prices they confirmed themselves the day they said this
 *   offerAsk(b, x)             an item they offer, as the ask the List sheet opens on
 *   linkUrl(page, code)        <site>/supplier.html#<code>
 *   linkText(…)                the short message the link goes in
 */
import { dayLabel, dayOf } from '../time.ts';
import { plainShop } from './prices.ts';
import type { AppLink } from './source.ts';
import type { Ask, Said, SourcingBooks } from './types.ts';

export function takesAsks(b: SourcingBooks, sid: string): boolean {
  const a = b.apps && b.apps[sid];
  return !!a && a.pushes && !a.stopped;
}

export type AppState = 'none' | 'invited' | 'in' | 'stopped';
export function appState(b: SourcingBooks, sid: string, now: number): AppState | null {
  if (!b.apps) return null;
  const a = b.apps[sid];
  if (!a) return 'none';
  if (a.stopped) return 'stopped';
  if (a.joinedAt != null) return 'in';
  return a.invitedUntil != null && a.invitedUntil > now ? 'invited' : 'none';
}

export const sameToday = (b: SourcingBooks, x: Said): number =>
  b.prices.filter((r) => r.supplierId === x.supplierId && r.id !== x.priceId && r.bySupplier && r.day === dayOf(x.at)).length;

/** The ask an offer is listed as: one offer, one ask, so a try made twice lists it once. */
export const offerLead = (id: string): string => 'SRC-O' + id;

export function offerAsk(b: SourcingBooks, x: Said): Ask {
  return {
    id: offerLead(x.id), name: x.item, qty: null, unit: x.unit, status: 'asked', createdAt: x.at, stageAt: x.at, listedAt: null, dropped: null, productId: null, image: x.offer ? x.offer.photo : null, ...(x.offer && x.offer.sizes.length ? { sizes: x.offer.sizes } : {}),
    askers: [{ kind: 'me', by: b.me.id, name: b.me.name, initials: b.me.initials, tint: b.me.tint, client: null, customerId: null, orderId: null, qty: null, at: x.at }],
    quotes: x.offer ? [x.offer.quote] : x.price ? [{ supplierId: x.supplierId, askedAt: null, price: x.price, unit: x.unit, packUnit: '', packQty: 0, answeredAt: x.at, no: false }] : [],
    like: [], clientWaits: null, rival: null, seen: false, hold: 'stock', idea: null, aisle: null, agentAsk: null,
  };
}

export const linkUrl = (page: string, code: string): string => { const u = new URL('supplier.html', page); u.hash = code; return u.href; };

/** "Hello Namanve Sheets, this is Moses from Mukasa Hardware. …": what the link does, and until when. */
export function linkText(l: AppLink, url: string, me: string, shop: string): string {
  return [`Hello ${l.name}, this is ${me ? me.split(/\s+/)[0] + ' from ' : ''}${plainShop(shop)}.`, 'Tap to see our orders and your money, and to answer our prices:', url, `It is only for you. It opens once, until ${dayLabel(l.expiresAt)}.`].join('\n');
}
