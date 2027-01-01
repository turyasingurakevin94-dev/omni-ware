/*
 * An offer that waits, opened again to change it (0224): what it said, as the Offer page says it. The shop keeps each
 * price for one unit; one kind is put back as they typed it (`price`, `more` of Waiting), a size by its pack.
 *
 *   offerRef(w)     the number of a waiting offer that can be changed, else null
 *   offerAgain(w)   the say it was
 */
import type { MorePrice, OfferSay, Pack, SizePrice, Tier, Waiting } from './types.ts';

export function offerRef(w: Waiting): number | null {
  const m = w.kind === 'offer' && w.edit && w.item ? /^offer:(\d+)$/.exec(w.item.id) : null;
  return m ? Number(m[1]) : null;
}

type Kept = Omit<SizePrice, 'size'>;
function kept(tiers: Tier[], pack: Pack): Kept | null {
  const t = tiers[0], packQty = Number(pack.packQty) || 0;
  if (!t || !(t.price > 0)) return null;
  const more: MorePrice[] = tiers.slice(1).map((x) => ({ qty: x.minQty, price: x.price }));
  return { price: t.price, unit: pack.unit || '', packUnit: pack.packUnit || '', packQty, forPack: packQty > 0 && t.minQty === packQty, ...(more.length ? { more } : {}) };
}

export function offerAgain(w: Waiting): OfferSay | null {
  const ref = offerRef(w), e = w.edit, name = w.item ? w.item.name : '';
  if (ref == null || !e) return null;
  const base = { kind: 'offer' as const, ref, name, ...(w.photo ? { photo: w.photo } : {}) };
  const sizes = (e.sizes || []).flatMap((size, i): SizePrice[] => { const x = kept((e.sizeTiers || [])[i] || [], (e.sizePacks || [])[i] || e); return x ? [{ size, ...x }] : []; });
  if (sizes.length) return { ...base, price: Math.min(...sizes.map((x) => x.price)), sizes };
  const one = kept(e.tiers || [], e), in1 = one && one.forPack ? one.packQty : 1;
  if (!one) return { ...base, price: w.price || 0 };
  return { ...base, ...one, price: (w.price || 0) / in1, ...(w.more && w.more.length ? { more: w.more.map((m) => ({ qty: m.from * in1, price: m.price / in1 })) } : {}) };
}
