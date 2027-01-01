/*
 * Sourcing's writes on the supplier's own app (0199; docs/spec/04-screens-sourcing-data.md §8): answer a price,
 * list an item they offer, ask for prices in their app, send a link. Reached only while the books say who is in
 * the app (suppliers_in_app), so never on a database without 0199.
 */
import { dataError } from '../../datasource.ts';
import type { Row, Sb } from '../../supabase/client.ts';
import type { Session } from '../../types.ts';
import { AGAIN_MS, dueFor } from '../prices.ts';
import { offerAsk } from '../said.ts';
import type { AppLink, ListForm } from '../source.ts';
import type { SourcingBooks } from '../types.ts';
import { readLead } from './read.ts';
import type { Raw } from './rows.ts';
import { asListed, logIt, ok, putOnList } from './write.ts';

/** Yes or No to each: the server writes the price, answers it and tells them, or none of it. One answered the other way is said so. */
export async function decide(sb: Sb, ids: string[], yes: boolean): Promise<void> {
  for (const id of ids) {
    const r = await ok<Row>(sb.rpc('decide_supplier_price', { p_id: Number(id), p_yes: yes }));
    if (r && r.already && r.status !== (yes ? 'accepted' : 'declined')) throw dataError('refused', 'Someone answered it already', 'done');
  }
}

/**
 * List what they offer. An item of that name we sell already gets their price; else it is a new item. Written so a
 * second try after a lost signal finishes the first. The supplier is told once, by the answer: their name goes on the
 * ask after it is listed, or 0199 would tell them "Listed" twice.
 */
export async function listOffer(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, id: string, f: ListForm, now: number): Promise<void> {
  const x = b.said.find((y) => y.id === id && y.kind === 'new');
  if (!x || !x.price) throw dataError('refused', 'Someone answered it already', 'done');
  const name = f.name.trim(), at = new Date(now).toISOString(), lead = offerAsk(b, x).id;
  if (!name) throw dataError('refused', 'Name it to list', 'noname');
  // What they said beside the name (0220): their prices in a candidate's shape, the sizes, the photo.
  const had: Row = raw.proposals.find((y) => String(y.id) === id) || {}, pay: Row = had.payload || {}, attrs: Row[] = Array.isArray(pay.attrs) ? pay.attrs : [], image = x.offer ? x.offer.photo : null;
  const cand: Row = { unit: x.unit, tiers: [{ minQty: 1, price: x.price }], ...(pay.quote || {}), id: 'C' + x.supplierId, at, role: 'supplier', supplierId: x.supplierId, supplierName: b.suppliers.find((y) => y.id === x.supplierId)?.name || '', quotedAt: new Date(x.at).toISOString() };
  const cur = await readLead(sb, s, lead);
  if (!cur || cur.status !== 'listed') {
    const still = await ok<Row[]>(sb.from('supplier_proposals').select('id,created_at').eq('shop_id', s.shopId).eq('id', Number(id)).eq('status', 'pending'));
    if (!still || !still.length) throw dataError('refused', 'Someone answered it already', 'done');
    // The supplier changed it while this sheet was open (0224): never list the old figures.
    if (Date.parse(still[0].created_at) !== Date.parse(had.created_at)) throw dataError('refused', 'They changed it. Look again', 'changed');
    const same = raw.products.find((p) => String(p.name || '').trim().toLowerCase() === name.toLowerCase());
    if (same && same.type === 'variable') throw dataError('refused', `${name} is on the list in sizes: add their price there.`, 'sizes');
    const pid = await putOnList(sb, s, raw, { pid: same ? String(same.id) : '', name, aisle: f.aisle, image, attrs }, [cand], now);
    if (!cur) {
      await ok(sb.from('sourcing_leads').insert({ id: lead, shop_id: s.shopId, name, notes: null, status: 'asked', created_at: at, stage_entered_at: now, candidates: [], ...(image ? { image } : {}), ...(attrs.length ? { variant_attrs: attrs } : {}),
        requests: [{ at, source: 'sourcing', customerId: null, customerName: '', qty: null, note: 'Offered by the supplier', by: s.userId }] }));
    }
    const listed = asListed({}, name, pid, f, s, now);
    await ok(sb.from('sourcing_leads').update(listed).eq('shop_id', s.shopId).eq('id', lead));
    await ok(sb.from('sourcing_leads').update({ candidates: [...listed.candidates, cand] }).eq('shop_id', s.shopId).eq('id', lead));
    await logIt(sb, s, 'product.edit', `Listed “${name}”, offered by ${cand.supplierName}`, { amount: x.price, ref: { table: 'products', id: pid }, after: { leadId: lead, suppliers: [x.supplierId], hold: f.hold, idea: f.idea } });
  }
  await decide(sb, [id], true);
}

/** Their prices due, asked in their app: one write, so 0199 sends one push. Not again inside half an hour. */
export async function askPrices(sb: Sb, s: Session, b: SourcingBooks, sid: string, now: number): Promise<void> {
  const a = b.apps && b.apps[sid], last = b.pricesAsked[sid];
  if (!a || a.stopped || a.joinedAt == null || (last && now - last < AGAIN_MS)) return;
  const ids = dueFor(b, now, sid).map((r) => Number(r.id));
  if (ids.length) await ok(sb.from('prices').update({ last_asked_at: new Date(now).toISOString() }).eq('shop_id', s.shopId).in('id', ids));
}

export async function appLink(sb: Sb, s: Session, b: SourcingBooks, sid: string): Promise<AppLink> {
  const joined = !!(b.apps && b.apps[sid] && b.apps[sid].joinedAt != null);
  const r = await ok<Row>(sb.rpc(joined ? 'new_supplier_pin' : 'invite_supplier', { p_shop_id: s.shopId, p_supplier: sid }));
  if (!r || !r.code || !r.phone) throw dataError('refused', 'No link came back', 'nolink');
  return { code: String(r.code), phone: String(r.phone), name: String(r.name || ''), shop: String(r.shop || ''), expiresAt: Date.parse(String(r.expiresAt)) };
}

/** The supplier page now served there is the new one (its build id), which opens links; the old page cannot. */
export async function linksOpen(page: string): Promise<boolean> {
  try {
    const r = await fetch(new URL('supplier.html', page).href, { cache: 'no-store' });
    return r.ok && /owSupplierBuild\s*=/.test(await r.text());
  } catch (_e) { return false; }
}
