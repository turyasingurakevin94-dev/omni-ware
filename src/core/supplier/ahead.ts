/*
 * The day with an answer already in it: shown at once while the answer waits its Undo, and what the sample day's
 * server does with it (demo/). The same as 0199 will do on the shop's: an answer never changes an order or a price
 * (S4), except Out / Have it and a price that is still the same.
 */
import { dayOf } from '../time.ts';
import { questionTo } from './rules.ts';
import type { Price, Question, Say, SupplierDay, Waiting, Who } from './types.ts';

const iso = (t: number): string => new Date(t).toISOString();

export function ahead(day: SupplierDay, s: Say, now: number): SupplierDay {
  const d: SupplierDay = structuredClone(day), at = iso(now), today = dayOf(now), src = d.team.Sourcing;
  const wait = (w: Waiting) => { d.waiting = [...d.waiting.filter((x) => !(x.item && w.item && x.item.id === w.item.id && x.with.job === w.with.job)), w]; };
  const calm = (who: Who, id: string) => { d.waiting = d.waiting.filter((x) => !(x.kind === 'price' && x.with.job === who.job && x.item && x.item.id === id)); };
  const row = (id: number): Price | undefined => d.prices.find((p) => p.priceId === id);
  switch (s.kind) {
    case 'answer': {
      const ask = d.ask;
      if (!ask || ask.ref !== s.ref) return day;
      ask.answered = { at, canChange: true, lines: s.lines };
      for (const x of s.lines) {
        const l = ask.lines.find((y) => y.item.id === x.itemId);
        if (!l) continue;
        if (x.have > 0 && x.price !== l.price) wait({ kind: 'price', with: ask.by, item: l.item, was: l.price, price: x.price, at }); else calm(ask.by, x.itemId);
      }
      return d;
    }
    case 'prices': {
      const ask = d.priceAsk;
      if (!ask || ask.ref !== s.ref) return day;
      d.priceAsk = null;
      for (const x of s.lines) {
        const l = ask.lines.find((y) => y.priceId === x.priceId), p = row(x.priceId);
        if (!l || !p) continue;
        if ('out' in x) p.out = true;
        else if (x.price === l.price) p.day = today;
        else { p.waiting = { price: x.price }; wait({ kind: 'price', with: src, item: l.item, was: l.price, price: x.price, at }); }
      }
      return d;
    }
    case 'price': {
      const p = row(s.priceId);
      if (!p) return day;
      p.waiting = { price: s.price };
      wait({ kind: 'price', with: src, item: p.item, was: p.price, price: s.price, ...(s.from && s.from > 1 ? { from: s.from } : {}), at });
      return d;
    }
    case 'item': {
      const a = d.itemAsks.find((x) => x.ref === s.ref);
      if (!a) return day;
      d.itemAsks = d.itemAsks.filter((x) => x !== a);
      if (!('out' in s)) wait({ kind: 'item', with: src, item: a.item, price: s.price, at });
      return d;
    }
    case 'stock': { const p = row(s.priceId); if (!p) return day; p.out = s.out; return d; }
    case 'offer': {
      // One they change or take back is that one, by its number (0224).
      if (s.ref) d.waiting = d.waiting.filter((x) => !(x.kind === 'offer' && x.item && x.item.id === `offer:${s.ref}`));
      if (!s.out) wait({ kind: 'offer', with: src, item: { id: `offer:${s.ref || s.name}`, name: s.name, unit: s.typed ? s.typed.unit : '' }, price: s.typed ? s.typed.price : s.price, ...(s.photo ? { photo: s.photo } : {}), ...(s.sizes && s.sizes.length ? { sizes: s.sizes.length } : {}), ...(s.typed && s.typed.more ? { more: s.typed.more } : {}), at });
      return d;
    }
    case 'ready': {
      const p = d.pickup;
      if (!p || p.id !== s.pickupId) return day;
      p.steps.ready = at;
      p.lines.forEach((l) => { const x = s.lines.find((y) => y.itemId === l.item.id); if (x) l.ready = x.qty; });
      return d;
    }
    case 'question': {
      const q: Question = { id: 0, with: questionTo(d, s.about, s.id), why: s.why, at };
      const it = s.about === 'pickup' ? d.pickup : s.about === 'left' ? d.money.left
        : s.about === 'bill' ? d.money.bills.find((b) => String(b.id) === s.id) : d.money.paid.find((p) => p.id === s.id);
      if (!it) return day;
      it.question = q;
      return d;
    }
  }
}
