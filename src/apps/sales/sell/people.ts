/*
 * The shop's people a Sell screen names (decision-rights: the Manager decides prices and credit,
 * the Buyer finds the cost of a "Price coming" line and buys what is ordered in, the Store packs).
 * Always the person's display name, never the role.
 */
import { firstWord, initials, tintFor } from '../../../core/names.ts';
import type { Books, Customer, Member, Role } from '../../../core/types.ts';

export interface Who { id: string; name: string; first: string; initials: string; tint: Member['tint'] }

function one(b: Books, roles: Role[], fallback: string): Who {
  const m = b.members.find((x) => roles.includes(x.role) && x.presence !== null) || b.members.find((x) => roles.includes(x.role));
  return m ? { id: m.id, name: m.name, first: firstWord(m.name), initials: m.initials, tint: m.tint } : { id: '', name: fallback, first: fallback, initials: fallback.slice(0, 2).toUpperCase(), tint: 't4' };
}

/** Ruth: prices under the shop's, credit (decision-rights). */
export const manager = (b: Books) => one(b, ['manager'], 'The Manager');
/** Moses: finds items and their cost. */
export const sourcing = (b: Books) => one(b, ['sourcing'], 'Sourcing');
/** Denis: buys what is ordered in. */
export const buyer = (b: Books) => one(b, ['buyer'], 'The Buyer');
/** Musa: packs. */
export const store = (b: Books) => one(b, ['store'], 'The Store');

/**
 * Who the order is for, as the pill shows it. A customer added a moment ago is not in the books on this phone
 * until the next refresh: the order carries their name (start's `client`), so the pill says it at once and
 * never "Walk-in order" for someone with a name (docs/audit/cross-app/LINEUP.md, A1-1). null = a walk-in.
 */
export function whoOf(b: Books, x: { customerId: string | null; client: { name: string } }): { name: string; initials: string; tint: Customer['tint']; known: Customer | null } | null {
  const c = x.customerId ? b.customers.find((k) => k.id === x.customerId) || null : null;
  if (c) return { name: c.name, initials: c.initials, tint: c.tint, known: c };
  const name = x.customerId ? String(x.client.name || '').trim() : '';
  return name ? { name, initials: initials(name), tint: tintFor(name), known: null } : null;
}
