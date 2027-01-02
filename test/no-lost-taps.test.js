#!/usr/bin/env node
'use strict';
/*
 * No lost taps (the whole-project review, step 10; docs/spec/06-offline-sync-push.md §7a, §7c):
 *   - the outbox never writes an empty list over a kept list it could not read, and says when what is kept
 *     is not safely on the phone;
 *   - Store and Manager send kept writes in order per order, and every 30 s while something waits, as Sales does;
 *   - Accounts shows a read that failed as failed, never as "nothing there".
 *
 * Run: node test/no-lost-taps.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('no lost taps');
const { Outbox, memoryStore } = require(path.join(ROOT, 'src/core/outbox.ts'));
const { dataError } = require(path.join(ROOT, 'src/core/datasource.ts'));
const { storeScope } = require(path.join(ROOT, 'src/core/store/scope.ts'));
const { managerScope } = require(path.join(ROOT, 'src/core/manager/scope.ts'));
const A = require(path.join(ROOT, 'src/core/accounts/supabase/read.ts'));

/** A phone's storage that can be made to fail. */
function shakyStore(seed) {
  let list = seed.slice();
  const s = { failLoad: 0, failSave: false, saves: 0,
    async load() { if (s.failLoad > 0) { s.failLoad -= 1; throw new Error('storage: could not open'); } return list.map((k) => ({ ...k })); },
    async save(l) { if (s.failSave) throw new Error('storage: full'); s.saves += 1; list = l.map((k) => ({ ...k })); },
    get stored() { return list; } };
  return s;
}
const old = [{ id: 'k-old', kind: 'pick', args: [701, [], 0], at: 500, tries: 1, state: 'kept', reason: '', scope: 'order:701' }];

(async () => {
  /* ---- the kept list could not be read when the app opened ---- */
  {
    const store = shakyStore(old); store.failLoad = 1;
    let signal = false;
    const sent = [];
    const box = new Outbox(store, async (kind, args) => { if (!signal) throw dataError('offline', 'No signal'); sent.push(kind + ':' + args[0]); return {}; }, () => 1000, { scopeOf: storeScope });
    const r = await box.run('claim', [702]);
    t.check(r.kept, 'a new write is still kept when the phone\'s list could not be read at open');
    t.check(store.stored.some((k) => k.id === 'k-old') && store.stored.length === 2, 'the old kept write is still on the phone, with the new one beside it (never an empty list written over it)');
    t.check((await box.items()).map((k) => k.kind).join(',') === 'pick,claim', 'both are in the outbox, oldest first');
    t.check(box.storageOk(), 'once read and saved, what is kept is safely on the phone');
    signal = true;
    await box.flush();
    t.check(sent.join(' ') === 'pick:701 claim:702' && store.stored.length === 0, 'with signal both go, the old one first');
  }
  {
    const store = shakyStore(old); store.failLoad = 99;
    const box = new Outbox(store, async () => { throw dataError('offline', 'No signal'); }, () => 1000);
    await box.run('claim', [702]);
    t.check(store.saves === 0 && store.stored.length === 1 && store.stored[0].id === 'k-old', 'while the list cannot be read, nothing is saved over it');
    t.check(box.storageOk() === false, 'and the outbox says what is kept is not safely on the phone');
  }
  /* ---- the save fails (storage full) ---- */
  {
    const store = shakyStore([]); store.failSave = true;
    const box = new Outbox(store, async () => { throw dataError('offline', 'No signal'); }, () => 1000);
    const r = await box.run('claim', [702]);
    t.check(r.kept && box.storageOk() === false, 'a kept write that could not be saved to the phone: the outbox says so');
    store.failSave = false;
    await box.run('claim', [703]);
    t.check(box.storageOk() && store.stored.length === 2, 'the next save that works puts both on the phone');
  }
  {
    const box = new Outbox(memoryStore(), async () => ({}), () => 1000);
    await box.run('claim', [1]);
    t.check(box.storageOk(), 'a healthy phone says so');
  }

  /* ---- per-order lines: one stuck write holds only its own order ---- */
  t.check(storeScope('pick', [701, [], 0]) === 'order:701' && storeScope('deliver', [702, {}]) === 'order:702', 'Store: a pick or a delivery is about its order');
  t.check(storeScope('rideTick', ['t-9', {}]) === 'trip:t-9', 'Store: a trip tick is about its trip');
  t.check(storeScope('load', [[701, 702], {}]) === '*' && storeScope('checkIn', [[]]) === '*' && storeScope('closeYard', []) === '*', 'Store: a write about several things, or none, keeps the one line');
  t.check(managerScope('price', [552, 0, 38000, 'approve']) === 'order:552' && managerScope('voidBill', ['a-1', 552, 'why', {}]) === 'order:552', 'Manager: an answer is about its order (an ask\'s order is its second argument)');
  t.check(managerScope('setLimit', ['C1', null]) === 'customer:C1' && managerScope('goals', ['2026-12', []]) === '*', 'Manager: a customer\'s; anything else keeps the one line');
  {
    const sent = [];
    const box = new Outbox(memoryStore(), async (kind, args) => { if (args[0] === 701) throw dataError('offline', 'No signal'); sent.push(kind + ':' + args[0]); return {}; }, () => 1000, { scopeOf: storeScope });
    let off = true;
    const box2 = new Outbox(memoryStore(), async (kind, args) => { if (off || args[0] === 701) throw dataError('offline', 'No signal'); sent.push(kind + ':' + args[0]); return {}; }, () => 1000, { scopeOf: storeScope });
    await box2.run('pick', [701, [], 0]); await box2.run('finishPack', [701, 1]); await box2.run('claim', [702]);
    off = false;
    await box2.flush();
    t.check(sent.join(' ') === 'claim:702' && (await box2.items()).length === 2, 'a pick stuck on #0701 holds #0701\'s next write, and #0702\'s goes');
    void box;
  }
  {
    // Stuck while the books read fine: marked, never left to jam.
    const box = new Outbox(memoryStore(), async () => { throw dataError('offline', 'No signal'); }, () => 1000, { scopeOf: storeScope, readsOk: () => true });
    await box.run('pick', [701, [], 0]);
    for (let i = 0; i < 6; i++) await box.flush();
    const k = (await box.items())[0];
    t.check(k.state === 'refused' && /No answer · tried/.test(k.reason), 'a write still not sent after 5 tries while the books read fine is marked "Not sent · tried N times"');
  }

  /* ---- the two shells are wired as Sales is ---- */
  for (const app of ['store', 'manager']) {
    const s = read(`src/apps/${app}/shell/store.ts`);
    t.check(/new Outbox\(store, send, \(\) => src\(\)\.now\(\), \{ scopeOf: \w+Scope, readsOk: \(\) => src\(\)\.now\(\) - readOkAt < 120000 \}\)/.test(s), `${app}: the outbox has its scope and the stuck-write rule`);
    t.check(/books\.value = b; readOkAt = src\(\)\.now\(\);/.test(s), `${app}: a good read is noted`);
    t.check(/setInterval\(\(\) => \{ now\.value = src\(\)\.now\(\); if \(kept\.value\.some\(\(k\) => k\.state === 'kept'\)\) void flush\(\); \}, 30000\)/.test(s), `${app}: what waits is sent every 30 s`);
    t.check(/if \(kept\.value\.some\(\(k\) => k\.state === 'kept'\)\) void flush\(\)\.then/.test(s), `${app}: and when the app comes back`);
  }

  /* ---- Accounts: a failed read is not "nothing there" ---- */
  t.check(A.notThere({ code: 'PGRST205', message: 'Could not find the table public.refunds_due in the schema cache' }) && A.notThere({ code: '42P01', message: 'relation "dues" does not exist' }), 'a table that is not there is empty');
  t.check(A.notThere({ code: '42501', message: 'permission denied for table staff' }), 'a table this login may not read is empty');
  t.check(!A.notThere({ code: '57014', message: 'canceling statement due to statement timeout' }) && !A.notThere({ message: 'Internal Server Error' }) && !A.notThere(new Error('JWT expired')), 'a time-out or a server failure is a read that failed');
  {
    const boom = (table) => ({ code: '57014', message: 'canceling statement due to statement timeout (' + table + ')' });
    const q = (table) => {
      const res = table === 'purchase_invoices' ? { data: null, error: boom(table) } : { data: [], error: null };
      const chain = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? (ok, no) => Promise.resolve(res).then(ok, no) : () => chain), apply: () => chain });
      return chain;
    };
    const sb = { from: (table) => q(table) };
    let err = null;
    try { await A.readRaw(sb, { shopId: 's', userId: 'u' }, Date.parse('2026-12-29T09:00:00Z')); } catch (e) { err = e; }
    t.check(!!err && err.kind === 'refused' && /timeout/.test(err.message), 'bills that time out fail the read (the last books stay and the screen says so), they are not shown as none');
  }

  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
