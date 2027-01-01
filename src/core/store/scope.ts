/*
 * What a Store write is about, for the outbox's order (spec 06 §7a): writes on one order, or one trip, go in
 * the order they were made; a write on another thing never waits behind them. Anything else keeps the one line.
 */
import type { ScopeOf } from '../outbox.ts';

const ORDER = ['claim', 'pick', 'finishPack', 'setBay', 'unpack', 'release', 'putBack', 'handOver', 'deliver', 'cantDeliver', 'cameBack', 'askLetGo', 'withdrawLetGo'];

export const storeScope: ScopeOf = (kind, args) => {
  const a = Array.isArray(args) ? args[0] : args;
  if (a == null || typeof a === 'object') return '*';
  if (ORDER.includes(kind)) return 'order:' + String(a);
  if (kind === 'rideTick') return 'trip:' + String(a);
  return '*';
};
