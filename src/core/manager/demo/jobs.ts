/*
 * The demo's answers for the five kept jobs (Added3): each changes the sample books the way its
 * server function would (docs/spec/04-screens-manager-data.md §2h, W46–W49) and writes a line in
 * Today's answers naming who is told.
 */
import { orderNo } from '../../names.ts';
import { gateWaits, nextStage } from '../jobs.ts';
import type { ManagerBooks, Ms, Stage } from '../types.ts';
import { JOB, STAGE } from '../words.ts';

type B = () => ManagerBooks;

/** `gate`: the Checking gate keeps every move out of Checking (&state=gate, the race the board draws). */
export function demoJobs(get: B, now: () => Ms, opts: { gate: boolean }) {
  const b = () => get();
  const done = (word: string, sub: string, told: (string | null | undefined)[]) => {
    b().done.unshift({ at: now(), word, sub, told: told.filter((x): x is string => !!x), auto: false });
  };
  const gateErr = (why: string) => Object.assign(new Error(`${JOB.keptInChecking} · ${why}`), { code: 'MG-GATE' });
  return {
    defaultMarkup(markup: number) {
      b().shop.defaultMarkup = markup;
      done(`${JOB.shops(`${Math.round(markup * 100)}%`)}`, JOB.markups, []);
    },
    editCustomer(customerId: string, d: { name?: string; phone?: string; place?: string }) {
      const c = b().customers.find((x) => x.id === customerId);
      if (!c) throw new Error('That customer is gone.');
      if (d.name != null && d.name.trim()) c.name = d.name.trim();
      if (d.phone != null && d.phone.trim() !== c.phone) {
        c.phone = d.phone.trim();
        // As the read's look-alike rule (supabase/rows.ts lookAlikes): a new phone is no longer "Same phone".
        if (c.lookAlike && c.lookAlike.why === 'phone') {
          const twin = b().customers.find((x) => x.id === c.lookAlike!.id);
          if (twin && twin.lookAlike && twin.lookAlike.id === c.id) twin.lookAlike = null;
          c.lookAlike = null;
        }
      }
      if (d.place != null) c.place = d.place.trim();
      done(JOB.changed(c.name), Object.keys(d).map((k) => (k === 'place' ? 'area' : k)).join(' · '), [c.sellers[0]]);
    },
    moveOn(orderId: number, from: Stage) {
      const o = b().orders.find((x) => x.id === orderId);
      if (!o || o.stage !== from) throw Object.assign(new Error('Someone else just did this'), { clash: true });
      const to = nextStage(o);
      if (!to) throw new Error('That order has moved on');
      const w = gateWaits(o);
      const sup = o.lines.find((l) => l.supplierId && l.supplierId !== '__stock__');
      if (from === 'draft' && (w || opts.gate)) throw gateErr(JOB.yes(w ? w.supplier : sup ? sup.supplierName.split(' ')[0] : 'the supplier'));
      o.stage = to; o.stageAt = now();
      if (to === 'completed') o.deliveredAt = now();
      done(`${orderNo(orderId)} · ${STAGE[to]}`, `${JOB.yourself} · ${STAGE[from]} → ${STAGE[to]}`, [o.sellerId]);
    },
    giveTrip(tripIds: string[], staffId: string) {
      const t = b().trips.find((x) => x.ids.some((id) => tripIds.includes(id)));
      if (!t) throw new Error('That trip is out or done');
      const was = t.runnerId, p = b().team.find((x) => x.id === staffId);
      t.runnerId = staffId;
      done(`Given to ${p ? p.name.split(' ')[0] : ''}`, `trip ${t.suppliers.length > 1 ? `· ${t.suppliers.length} suppliers` : `to ${t.suppliers[0]}`}`, [staffId, was]);
    },
  };
}
