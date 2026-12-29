#!/usr/bin/env node
'use strict';
/*
 * Money sent twice is booked once (docs/spec/06-offline-sync-push.md §7b; the whole-project review, step 2):
 * Sales' payment and counter sale carry this slide's key (receive_payment and counter_sale p_key, 0197), the
 * same one on every send, and a database without the key still takes the write.
 *
 * Run: node test/sales-money-once.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('sales money once');
const W = require(path.join(ROOT, 'src/core/supabase/write.ts'));
const K = require(path.join(ROOT, 'src/core/key.ts'));
const { writesFor } = require(path.join(ROOT, 'src/apps/sales/customers/pay-held.ts'));
const { Outbox, memoryStore } = require(path.join(ROOT, 'src/core/outbox.ts'));
const { dataError } = require(path.join(ROOT, 'src/core/datasource.ts'));

const me = { shopId: 'shop-1', userId: 'user-1' };
/** A stand-in for the database: it remembers each call, and books a key once, as ow_key_seen does. */
function fakeDb(opts = {}) {
  const calls = [], seen = new Map();
  let booked = 0;
  const sb = {
    calls, get booked() { return booked; },
    rpc(fn, args) {
      calls.push({ fn, args });
      if (opts.old && ('p_key' in args)) return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + fn + '(p_key)' } });
      if (args.p_key && seen.has(args.p_key)) return Promise.resolve({ data: seen.get(args.p_key), error: null });
      booked++;
      const data = fn === 'counter_sale' ? { ok: true, id: 900 + booked, invoice: 'INV-09', pay: 5000, change: 0 } : { amount: args.p_amount, before: 9000, after: 9000 - args.p_amount, cashRows: [] };
      if (args.p_key) seen.set(args.p_key, data);
      return Promise.resolve({ data, error: null });
    },
  };
  return sb;
}
const pay = (over) => ({ customerId: 'C0001', orderId: null, amount: 5000, method: 'cash', ref: '', picks: null, over: null, ...over });
const draft = { customerId: null, client: { name: 'Walk-in', phone: '' }, lines: [], charges: [], credit: null, deliverTo: null, chatId: null };

(async () => {
  /* ---- the key reaches the database ---- */
  {
    const sb = fakeDb();
    await W.receivePayment(sb, me, pay({ key: 'k-1' }));
    t.check(sb.calls[0].fn === 'receive_payment' && sb.calls[0].args.p_key === 'k-1', 'a payment is sent with its slide\'s key (p_key)');
    await W.receivePayment(sb, me, pay({ key: 'k-1' }));
    t.check(sb.booked === 1, 'the same payment sent twice with one key is booked once');
    await W.receivePayment(sb, me, pay({ key: 'k-2' }));
    t.check(sb.booked === 2, 'another slide, another key: a second payment of the same size is booked');
  }
  {
    const sb = fakeDb();
    const cp = { method: 'cash', given: 5000, ref: '', quote: null, key: 'c-1' };
    const a = await W.counterSale(sb, me, draft, cp, 1000), b = await W.counterSale(sb, me, draft, cp, 2000);
    t.check(sb.calls[0].fn === 'counter_sale' && sb.calls[0].args.p_key === 'c-1', 'a counter sale is sent with its slide\'s key (p_key)');
    t.check(sb.booked === 1 && a.id === b.id, 'the same counter sale sent twice is one sale, with the first answer');
  }
  {
    const sb = fakeDb();
    await W.receivePayment(sb, me, pay({ method: 'momo', ref: 'TX123', key: 'k-3' }));
    t.check(sb.calls[0].args.p_ref === 'TX123' && sb.calls[0].args.p_key === 'k-3', 'a mobile money payment carries its transaction ID and its key');
  }

  /* ---- a database before 0197 ---- */
  {
    const sb = fakeDb({ old: true });
    const r = await W.receivePayment(sb, me, pay({ key: 'k-4' }));
    t.check(sb.calls.length === 2 && !('p_key' in sb.calls[1].args) && r.amount === 5000, 'a database without the key takes the payment as before');
  }

  /* ---- one slide, several writes ---- */
  {
    const held = [{ id: 71 }, { id: 72 }];
    const ws = writesFor(pay({ amount: 9000, picks: [70, 71, 72], key: 'k-5' }), held, [{ id: 70, applied: 4000 }, { id: 71, applied: 3000 }, { id: 72, applied: 2000 }]);
    const keys = ws.map((w) => w.key);
    t.check(ws.length === 3 && new Set(keys).size === 3 && keys.every((k) => k.startsWith('k-5:')), 'bills and each held order get their own key from the slide\'s');
    const again = writesFor(pay({ amount: 9000, picks: [70, 71, 72], key: 'k-5' }), held, [{ id: 70, applied: 4000 }, { id: 71, applied: 3000 }, { id: 72, applied: 2000 }]).map((w) => w.key);
    t.check(JSON.stringify(again) === JSON.stringify(keys), 'the same slide gives the same keys again');
    t.check(writesFor(pay({ key: 'k-6' }), [], [])[0].key === 'k-6', 'a single write keeps the slide\'s key as it is');
  }

  /* ---- the outbox: an answer lost on bad signal, sent again, booked once ---- */
  {
    const sb = fakeDb();
    let lose = true;
    const sender = async (_kind, args) => {
      const r = await W.receivePayment(sb, me, args);
      if (lose) { lose = false; throw dataError('offline', 'No signal'); }   // it landed; the answer never came back
      return r;
    };
    const box = new Outbox(memoryStore(), sender, () => 1000);
    const first = await box.run('receivePayment', pay({ key: K.newKey() }));
    t.check(first.kept && sb.booked === 1, 'a payment whose answer is lost is kept on this phone');
    await box.flush();
    t.check(sb.calls.length === 2 && sb.booked === 1 && (await box.items()).length === 0, 'sent again from the outbox it is booked once, and nothing is left waiting');
  }

  /* ---- the keys themselves ---- */
  t.check(K.newKey() !== K.newKey() && K.newKey().length >= 16, 'each new key is its own');
  t.check(K.sigOf([1, 'cash', [['P1', null, 2, 500]]]) === K.sigOf([1, 'cash', [['P1', null, 2, 500]]]) && K.sigOf([1, 'cash', [['P1', null, 2, 500]]]) !== K.sigOf([1, 'cash', [['P1', null, 3, 500]]]), 'the same sale has the same mark; another count is another');

  /* ---- the screens send it (reads the source: the screens need a browser) ---- */
  const payTsx = read('src/apps/sales/customers/Pay.tsx'), state = read('src/apps/sales/counter/state.ts');
  t.check(/key: \(p\.fix && p\.fix\.args\.key\) \|\| newKey\(\)/.test(payTsx), 'the Pay screen makes a key per slide, and a fixed kept write keeps its own');
  t.check(/quote: s\.quote, key: slideKey\(s\)/.test(state) && /key: newKey\(\)/.test(state), 'the Counter sends the sale\'s key, and a fresh sale has a fresh one');
  t.check(!/function newKey/.test(read('src/core/accounts/keys.ts')), 'one maker of keys: Accounts uses src/core/key.ts, not a copy');

  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
