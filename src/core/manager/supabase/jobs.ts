/*
 * The writes of the five jobs Kevin kept on 24 Dec 2026 (docs/spec/04-screens-manager-data.md §2h,
 * W46–W49), each as manager.html made it, on the functions and tables that exist (no migration):
 *
 *   W46 editCustomer   ceWrite 6139: a customers update {name, phone, location} (RLS customer.edit, 0117:92),
 *                      a customer.edit log line from the phone, then tell_customer_change (W33, 0158:114)
 *   W47 defaultMarkup  ACT.mksave 5876: set_shop_preset('defaultMarkup', …) (0122:277, markup.set)
 *   W48 moveOn         obMove 3423: ow_patch_order with p_status (0165); the Checking gate (0119 4c, 0174
 *                      ow_gate_reason) may keep it: the row comes back in Checking → refused MG-GATE
 *   W49 giveTrip       giveTrip 2040: collection_trips update per stop of the round, only while open or
 *                      assigned (RLS 0070:65); the trip.sent / trip.taken pushes are the trigger's (0183:677)
 *
 * W34 set_opening_balance (0148:304) already takes another amount and another day: no new write.
 */
import { dataError } from '../../datasource.ts';
import { orderNo } from '../../names.ts';
import type { Row, Sb } from '../../supabase/client.ts';
import { STATUS_ORDER, setStage, stageAfter } from '../../supabase/stage.ts';
import { ok, patchOrder } from '../../supabase/write.ts';
import type { Stage } from '../types.ts';
import { JOB, STAGE } from '../words.ts';
import { isLive, quoteOf } from './lines.ts';
import { readOne, readOrderRow, type MSession } from './read.ts';
import type { Ctx } from './rows.ts';
import { call, clash, logLine, tellSeller } from './write.ts';

const MOVE_KEYS = ['stageEnteredAt', 'stageLog', 'pickingStatus', 'deliveredAt'];
const MARKUP_KEYS = ['wholesaleType', 'wholesaleValue', 'retailType', 'retailValue'];
const FIELD: Record<string, string> = { name: 'name', phone: 'phone', location: 'area' };

export function jobWrites({ sb, s, ctx }: { sb: Sb; s: MSession; ctx: () => Ctx | null }) {
  return {
    async defaultMarkup(markup: number) {
      const cur: Row = (ctx() && (ctx() as Ctx).raw.presets.defaultMarkup) || {};
      const keep = Object.fromEntries(Object.entries(cur).filter(([k]) => MARKUP_KEYS.includes(k)));
      await call(sb, 'set_shop_preset', { p_shop_id: s.shopId, p_key: 'defaultMarkup', p_value: { ...keep, wholesaleType: 'percent', wholesaleValue: Math.round(markup * 1000) / 10 } });
    },

    async editCustomer(customerId: string, d: { name?: string; phone?: string; place?: string }) {
      const x = ctx(), was: Row = (x && x.raw.customers.find((r) => String(r.id) === customerId)) || {};
      const patch: Row = {};
      if (d.name != null && d.name.trim()) patch.name = d.name.trim();
      if (d.phone != null) patch.phone = d.phone.trim();
      if (d.place != null) patch.location = d.place.trim();
      Object.keys(patch).forEach((k) => { if (String(was[k] ?? '') === String(patch[k])) delete patch[k]; });
      if (!Object.keys(patch).length) throw dataError('refused', JOB.nothingToSave, '22023');
      const rows = await ok<Row[]>(sb.from('customers').update(patch).eq('shop_id', s.shopId).eq('id', customerId).select('id'));
      if (!rows || !rows.length) throw dataError('refused', 'Changing a customer is not on for this login (customer.edit)', '42501');
      const keys = Object.keys(patch), name = String(patch.name || was.name || customerId);
      await logLine(sb, s, 'customer.edit', `${name}: ${keys.map((k) => `${FIELD[k]} ${was[k] || '—'} → ${patch[k] || '—'}`).join('; ')}`, {
        ref: { table: 'customers', id: customerId }, before: Object.fromEntries(keys.map((k) => [k, was[k] ?? null])), after: patch,
      });
      await tellSeller(sb, s, ctx, customerId, keys.map((k, i) => `${i ? 'new' : 'New'} ${FIELD[k]} ${patch[k]}`).join(', '));
    },

    async moveOn(orderId: number, from: Stage) {
      const row = await readOrderRow(sb, s, orderId);
      if (!row) throw dataError('refused', 'This order is no longer in the books.', 'P0002');
      const q = quoteOf(row);
      q.status = String(row.status || 'draft');
      const i = STATUS_ORDER.indexOf(q.status);
      if (!isLive(q) || q.invoiced || q.status !== from || i < 0 || i >= STATUS_ORDER.length - 1) throw clash();
      // Nothing to come from a supplier: out of Checking it goes to Packing, not Buying (spec 01 §5 Q3; the Buyer's leaveDraft does the same).
      const to = stageAfter(q) as string, now = Date.now();
      setStage(q, to, now, { by: 'manager' });
      if (to === 'completed' && !q.deliveredAt) q.deliveredAt = new Date(now).toISOString();
      const keys = MOVE_KEYS.concat(row.payload && 'status' in row.payload ? ['status'] : []);
      const patch: Row = {};
      keys.forEach((k) => { if (q[k] !== undefined) patch[k] = q[k]; });
      const saved = await patchOrder(sb, s, orderId, patch, null, null, { status: to });
      // The gate kept it: the row comes back still in Checking, with gateHeldMove (manager.html ACT.oanext "Kept in Checking").
      if (saved && String(saved.status) === from) {
        const why = saved.payload && saved.payload.gateHeldMove ? String(saved.payload.gateHeldMove.why || '') : '';
        throw dataError('refused', why ? `${JOB.keptInChecking} · ${why}` : JOB.keptInChecking, 'MG-GATE');
      }
      await logLine(sb, s, 'order.move', `Moved ${orderNo(orderId)} from ${STAGE[from]} to ${STAGE[to as Stage]}`, { ref: { table: 'saved_quotes', id: orderId }, before: { status: from }, after: { status: to } });
    },

    async giveTrip(tripIds: string[], staffId: string) {
      const st = (ctx() ? (ctx() as Ctx).raw.staff : []).find((r) => String(r.id) === staffId);
      if (!st) throw dataError('refused', 'Only someone on the staff list', 'MG-NOSTAFF');
      if (!tripIds.length) throw clash();
      // manager.html:2044: refused unless every stop is still open or assigned and not voided (one out: the round is out).
      for (const id of tripIds) {
        const r = await readOne(sb, s, 'collection_trips', id);
        if (!r || r.voided || !['open', 'assigned'].includes(String(r.status))) throw clash();
      }
      const at = new Date().toISOString();
      for (const id of tripIds) {
        const rows = await ok<Row[]>(sb.from('collection_trips').update({ assigned_worker_id: String(st.id), status: 'assigned', assigned_at: at, accepted_at: null })
          .eq('shop_id', s.shopId).eq('id', id).in('status', ['open', 'assigned']).select('id'));
        if (!rows || !rows.length) throw clash();
      }
    },
  };
}
