/*
 * Which screen a tapped push opens (push-send: data = { kind, ...ref }, every value a string). Pure, so a
 * node test can require it. The kinds (docs/audit/sourcing/handover.md §0 and "0194 · the final list"):
 *
 *   sourcing.request (P1, P2) · sourcing.waits · sourcing.dropped (P3)   the ask, on its On the move page
 *                                    (an agent's ask by its agent_requests id: Main "opens the ask, not the list")
 *   prices.confirm (P4)              Today's prices
 *   sourcing.fix (P5)                Today, at Clean-up
 *   supplier.priced · supplier.answered (0199) · supplier.proposal (0194)   the row of what they said: a new price in
 *                                    Needs you, an offer in Clean-up; a price for an ask, the ask; nothing to answer
 *                                    (every price the same, or it is answered), Today's prices
 *   supplier.joined · supplier.pin.asked (0199)   the supplier's page
 *   store.new_item (P6) · name.ask (0194) · anything else    Today
 */
import { stageOf } from '../../../core/sourcing/rules.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import type { Params } from './nav.ts';

export type PushData = Record<string, string | undefined>;
export interface Opens { id: string; params?: Params }

const SAID_KINDS = new Set(['supplier.priced', 'supplier.answered', 'supplier.proposal']);
const ASK_KINDS = new Set(['sourcing.request', 'sourcing.waits', 'sourcing.dropped']);

export function pushRoute(d: PushData, b: SourcingBooks | null): Opens {
  const k = String(d.kind || ''), id = String(d.id || '');
  if (SAID_KINDS.has(k) && b && b.apps && d.table !== 'sourcing_leads') {
    const x = b.said.find((y) => (d.table === 'prices' ? y.priceId === id && y.kind !== 'still' : y.id === id));
    if (x) return x.kind === 'new' ? { id: 'today', params: { section: 'clean', row: 'offer:' + x.id } } : { id: 'today', params: { section: 'needs', row: x.kind === 'still' ? 'still:' + x.supplierId : 'said:' + x.id } };
    return k === 'supplier.answered' && d.table === 'suppliers' && b.suppliers.some((s) => s.id === id) ? { id: 'suppliers/one', params: { id } } : { id: 'today/prices' };
  }
  if ((k === 'supplier.joined' || k === 'supplier.pin.asked') && b && b.suppliers.some((s) => s.id === id)) return { id: 'suppliers/one', params: { id } };
  if (ASK_KINDS.has(k) || (SAID_KINDS.has(k) && d.table === 'sourcing_leads')) {
    const askId = d.table === 'agent_requests' ? 'agent:' + id : id;
    const a = b ? b.asks.find((x) => x.id === askId || (d.table === 'agent_requests' && x.agentAsk === id)) : null;
    if (!a) return { id: 'today' };
    const stage = stageOf(a);
    return stage === 'asked' || stage === 'looking' || stage === 'found' || stage === 'priced' ? { id: 'today/stage', params: { stage, ask: a.id } } : { id: 'today' };
  }
  if (k === 'prices.confirm') return { id: 'today/prices' };
  if (k === 'sourcing.fix') return { id: 'today', params: { section: 'clean' } };
  if (k === 'supplier.proposal' && d.supplierId && b && b.suppliers.some((s) => s.id === d.supplierId)) return { id: 'decide/price', params: { supplier: d.supplierId } };
  return { id: 'today' };
}
