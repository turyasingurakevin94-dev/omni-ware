/*
 * What a supplier says, from the slide to the server (S8, S9): the shared hold (src/core/hold.ts), with the thing each
 * answer is about.
 *
 *   const a = new Answers({ send, store, left, now });
 *   a.say(say, 'Yes · all 2', 'Denis')      held 10 s with Undo, then sent; no signal: kept, and sent once
 */
import { Hold, type HoldNow, type HoldPorts, type HoldState } from '../hold.ts';
import type { Said, Say, SupplierDay } from './types.ts';

export type SaidState = HoldState;
export type SaidNow = HoldNow<Say>;
export type AnswersPorts = Omit<HoldPorts<Say, SupplierDay>, 'send' | 'scopeOf'> & { send(s: Said): Promise<SupplierDay> };

/** Answers on one thing go in order; others pass. */
export function scopeOf(s: Said | Say): string {
  switch (s.kind) {
    case 'answer': return 'ask';
    case 'prices': return 'prices';
    case 'price': case 'stock': return `price:${s.priceId}`;
    case 'item': return `item:${s.ref}`;
    case 'offer': return `offer:${s.ref || s.name}`;
    case 'ready': return `pickup:${s.pickupId}`;
    case 'question': return `not:${s.about}:${s.id}`;
  }
}

export class Answers extends Hold<Say, SupplierDay> {
  constructor(p: AnswersPorts) { super({ ...p, send: (s) => p.send(s as Said), scopeOf }); }
}
