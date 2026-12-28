/*
 * Which screen a tapped push opens (push-send: data = { kind, ...ref }, every value a string). Pure, so a
 * node test can require it. The kinds (docs/audit/sourcing/handover.md §0 and "0194 · the final list"):
 *
 *   sourcing.request (P1, P2) · sourcing.waits · sourcing.dropped (P3)   the ask, on its On the move page
 *                                    (an agent's ask by its agent_requests id: Main "opens the ask, not the list")
 *   prices.confirm (P4)              Today's prices
 *   sourcing.fix (P5)                Today, at Clean-up
 *   supplier.proposal (0194)         that supplier's prices to enter (decide/price)
 *   store.new_item (P6) · name.ask (0194) · anything else    Today
 */
import { stageOf } from '../../../core/sourcing/rules.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import type { Params } from './nav.ts';

export type PushData = Record<string, string | undefined>;
export interface Opens { id: string; params?: Params }

const ASK_KINDS = new Set(['sourcing.request', 'sourcing.waits', 'sourcing.dropped']);

export function pushRoute(d: PushData, b: SourcingBooks | null): Opens {
  const k = String(d.kind || ''), id = String(d.id || '');
  if (ASK_KINDS.has(k)) {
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
