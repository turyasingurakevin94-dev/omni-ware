#!/usr/bin/env node
'use strict';
/*
 * A supplier says a bill is not right (docs/canvas/supplier-shop-side, Accounts; 0199 and 0202): the row under Needs
 * you, what Accounts can put right and what it can't, the two writes, the push, and a shop without 0199: nothing.
 * The database's own half is test/supplier-put-right-db.test.js.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const C = (p) => require(path.join(ROOT, 'src/core/accounts', p));
const { accountsDemo } = C('demo/index.ts');
const Q = C('question.ts'), N = C('needs.ts'), P = C('pay.ts');
const { ahead } = C('ops/index.ts');
const { scopeOf, withKey } = C('keys.ts');
const SB = C('supabase/questions.ts');
const { readRaw } = C('supabase/read.ts');
const { booksOf } = C('supabase/rows.ts');
const { pushRoute } = require(path.join(ROOT, 'src/apps/accounts/shell/pushes.ts'));

const t = createReporter('accounts: a supplier says it is not right');
const eq = (a, b, msg) => t.check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? '' : `: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`}`);
const why = async (p) => { try { await p; return 'ok'; } catch (e) { return e.message; } };
const at = (ask = '') => accountsDemo(`?demo&state=notright${ask && '&ask=' + ask}`, { instant: true });
const TODAY = '2026-10-17';
const owe = (d) => P.supplierView(d.shop, 's-namanve', TODAY).weOwe;

(async () => {
  /* ---- the row ---- */
  {
    const d = at(), n = N.needsYou(d.shop, d.now()), q = d.shop.questions[0];
    eq(n.map((x) => [x.kind, x.amount]), [['supplier', 2660000], ['refund', 200000]], 'as drawn: Namanve 2,660,000, then Kato’s refund');
    eq([Q.whyWord(q), Q.fixKind(d.shop, q)], ['How many?', 'qty'], 'how many: the count is put right');
    eq(accountsDemo('?demo&state=1502', { instant: true }).shop.questions, [], 'the other states have none');
    eq(['price', 'pay_day', 'lines', 'order', 'payment', 'left'].map((a) => { const x = at(a).shop; return Q.fixKind(x, x.questions[0]); }), ['price', 'due', 'qty', null, null, null], 'a price and a pay day too; a bill an order raised, a payment and goods left with us are not put right here');
    const x = structuredClone(d.shop);
    eq(['item', 'taken_off', 'not_in_bank'].map((w) => Q.fixKind(x, { ...q, why: w })), [null, null, null], 'nor an item, or what was taken off');
    eq(Q.fixKind({ bills: [] }, q), null, 'nor a bill that is gone');
  }

  /* ---- Correct ---- */
  {
    const d = at(), b = d.shop, x = b.bills.find((y) => y.id === 'b-2207'), f = Q.fixedBill(b, x, 'qty', { 0: 72 }, null);
    eq([f.total, f.changed, f.fix], [2736000, true, { lines: [{ i: 0, qty: 72 }], due: null }], '72 sheets: 2,736,000, and only the count is sent');
    eq(Q.fixedBill(b, x, 'qty', { 0: 70 }, null).changed, false, 'back at 70, nothing is changed: the button is Leave it');
    eq(Q.fixedBill(b, { ...x, total: x.total + 10000 }, 'qty', { 0: 72 }, null).total, 2746000, 'transport on the bill stays');
    const args = [{ billId: x.id, ...f.fix, questionId: 1 }];
    const next = ahead(b, d.now(), 'correctBill', args);
    eq([N.needsYou(next, d.now()).length, b.questions[0].status], [1, 'open'], 'a tap shows it answered and leaves the books alone');
    await d.correctBill(args[0], 'k1'); await d.correctBill(args[0], 'k1');
    eq([owe(d), d.shop.questions[0].status, N.doneToday(d.shop, d.now())[0].word, N.doneToday(d.shop, d.now())[0].told], [2736000, 'corrected', 'Corrected', 'Namanve'], 'We owe follows, once for one key, and Namanve is told');
    eq(await why(d.correctBill({ ...args[0], lines: [{ i: 0, qty: 73 }] }, 'k2')), 'Someone answered this already', 'answered once');
    eq(owe(d), 2736000, 'and a refused one changes nothing');
  }
  {
    const d = at('pay_day'), x = d.shop.bills.find((y) => y.id === 'b-2207'), f = Q.fixedBill(d.shop, x, 'due', {}, '2026-10-31');
    eq([f.total, f.fix], [2660000, { lines: [], due: '2026-10-31' }], 'a pay day moves no money');
    await d.correctBill({ billId: x.id, ...f.fix, questionId: 1 }, 'k');
    eq(d.shop.bills.find((y) => y.id === 'b-2207').due, '2026-10-31', 'the day is on the bill');
    const l = at('lines'), y = l.shop.bills.find((z) => z.id === 'b-2207');
    eq(Q.fixedBill(l.shop, y, 'qty', { 0: 59, 1: 21 }, null).total, 2641000, 'two lines on it: both count');
    const o = at('order');
    eq(await why(o.correctBill({ billId: 'b-2207', lines: [{ i: 0, qty: 72 }], due: null, questionId: 1 }, 'k')), 'This bill follows order #0550. It is put right there', 'a bill an order raised is refused, in the server’s words');
    const p = at(); await p.payBills([{ kind: 'supplier', id: 'b-2207', amount: 2600000, account: 'bank' }], 'pay');
    eq(await why(p.correctBill({ billId: 'b-2207', lines: [{ i: 0, qty: 60 }], due: null, questionId: 1 }, 'k')), '2,600,000 is paid on it already', 'never less than is paid on it');
  }

  /* ---- Leave it ---- */
  {
    const d = at('payment');
    await d.keepQuestion(1);
    eq([d.shop.questions[0].status, N.doneToday(d.shop, d.now())[0].word, N.needsYou(d.shop, d.now()).length], ['kept', 'Kept as it was', 1], 'Leave it: Kept as it was, and the row goes');
    eq([withKey('keepQuestion', [1]), withKey('correctBill', [{ billId: 'x' }], 'k')], [[1], [{ billId: 'x' }, 'k']], 'Correct carries a key; Leave it, said once by its id, needs none');
    eq([scopeOf('correctBill', [{ billId: '9' }]), scopeOf('keepQuestion', [4])], ['bill:9', 'asked:4'], 'each goes in its own order from the phone');
  }

  /* ---- the push ---- */
  {
    const go = (d, id = '1') => pushRoute({ kind: 'supplier.question', id }, d && d.shop), T = { id: 'today' };
    eq(go(at()), { id: 'bills/supplier', params: { id: 's-namanve', question: 1 } }, 'the push opens the bill');
    eq([go(at('order')), go(at('payment')), go(at(), '9'), go(null)], [T, T, T, T], 'what can’t be put right, or is answered: Needs you');
  }

  /* ---- the real books ---- */
  {
    const calls = [], sb = (reply) => ({ rpc: (fn, a) => { calls.push([fn, a]); return Promise.resolve(reply); } });
    const ctx = (reply) => ({ sb: sb(reply), s: { shopId: 'shop' }, raw: {}, b: {}, now: 0 }), ok = { data: { ok: true }, error: null };
    await SB.correctBill(ctx(ok), { billId: '9', lines: [{ i: 0, qty: 72 }], due: null, questionId: 4 }, 'k');
    eq(calls.pop(), ['correct_bill', { p_shop_id: 'shop', p_bill_id: 9, p_fix: { lines: [{ i: 0, qty: 72 }] }, p_question: 4, p_key: 'k' }], 'correct_bill as 0202 has it');
    await SB.correctBill(ctx(ok), { billId: '9', lines: [], due: '2026-10-31', questionId: 4 }, 'k');
    eq(calls.pop()[1].p_fix, { lines: [], due: '2026-10-31' }, 'and a day');
    t.check(/next update/.test(await why(SB.correctBill(ctx({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }), { billId: '9', lines: [], due: null, questionId: 4 }, 'k'))), 'before 0202 it says so; nothing is booked another way');
    await SB.keepQuestion(ctx(ok), 4);
    eq(calls.pop(), ['answer_supplier_question', { p_id: 4, p_corrected: false }], 'Leave it');
    eq([await why(SB.keepQuestion(ctx({ data: { ok: true, already: true, status: 'kept' }, error: null }), 4)), await why(SB.keepQuestion(ctx({ data: { ok: true, already: true, status: 'corrected' }, error: null }), 4))], ['ok', 'Someone answered this already'], 'sent twice is fine; someone else’s Corrected is said');

    // Every table empty but these; supplier_questions there, or not.
    const row = { id: 4, shop_id: 'shop', supplier_id: 's1', about: 'bill', ref: '9', why: 'how_many', words: 'Bill 2207 · how many', label: 'Bill 2207', task: 'bill.record', was: '2660000', at: '2026-10-17T12:01:00Z', status: 'open' };
    const bills = [{ id: 9, shop_id: 'shop', quote_id: null, date: TODAY, payload: { supplierId: 's1', supplierRef: '2207', items: [{ productName: 'Iron sheet', qty: 70, price: 38000 }] } }, { id: 10, shop_id: 'shop', quote_id: 550, date: TODAY, payload: { supplierId: 's1', items: [{ qty: 1, price: 5 }] } }];
    const asked = [], db = (there) => ({ from: (table) => {
      const q = {}, data = table === 'purchase_invoices' ? bills : table === 'supplier_questions' ? [row] : table === 'suppliers' ? [{ id: 's1', name: 'Namanve Sheets' }] : [];
      let end = false;
      ['select', 'eq', 'gte', 'order', 'limit', 'in', 'not', 'is'].forEach((k) => { q[k] = (...a) => { if (table === 'supplier_questions') asked.push([k, ...a]); return q; }; });
      q.gt = () => { end = true; return q; };
      q.or = (x) => { asked.push([table, x]); return q; };
      q.range = (from) => { if (from > 0) end = true; return q; };
      q.then = (res, rej) => Promise.resolve(table === 'supplier_questions' && !there ? { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.supplier_questions' in the schema cache" } } : { data: end ? [] : data, error: null }).then(res, rej);
      return q;
    } });
    const s = { userId: 'EA', shopId: 'shop', shopName: 'Mukasa Hardware', name: 'Esther', role: 'accounts' }, now = Date.parse('2026-10-17T15:02:00+03:00');
    const read = async (there) => booksOf(await readRaw(db(there), s, now), () => 'Move');
    const b = await read(true);
    eq([N.needsYou(b, now).filter((x) => x.kind === 'supplier').map((x) => x.amount), Q.fixKind(b, b.questions[0]), b.bills.map((x) => x.orderId)], [[2660000], 'qty', [null, 550]], 'read from the books; the order a bill follows with it');
    t.check(asked.some((x) => x[1] === 'task' && x[2] === 'bill.record') && asked.some((x) => x[0] === 'supplier_questions' && x[1] === 'status.eq.open,answered_at.gte.2026-10-16T21:00:00.000Z'), 'only what Accounts answers: open, or answered today');
    eq((await read(false)).questions, [], 'no such table yet: none, and the app opens as before');
  }

  /* ---- in the store: the tap, its Undo, a refusal and Try again with the same key ---- */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acc-')), out = path.join(dir, 'store.cjs');
    require('esbuild').buildSync({ stdin: { contents: "export * from './store.ts'; export { toast } from '../../../ui/toast.tsx';", resolveDir: path.join(ROOT, 'src/apps/accounts/shell'), loader: 'ts' }, bundle: true, format: 'cjs', platform: 'node', outfile: out, jsx: 'automatic', jsxImportSource: 'preact', loader: { '.css': 'empty' }, logLevel: 'error' });
    globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
    globalThis.location = { search: '', pathname: '/accounts.html', hash: '' };
    globalThis.history = { pushState() {}, replaceState() {}, back() {}, state: null };
    globalThis.document = { addEventListener() {}, visibilityState: 'visible', createElement: () => ({ style: {} }), documentElement: { style: {} }, body: {} };
    globalThis.setInterval = () => 0;
    const S = require(out), d = at(), keys = [], cards = [];
    S.toast.show = (text, o = {}) => { if (o.kind === 'error' && o.retry) cards.push({ text, ...o }); };
    let no = true;
    const src = {}; Object.keys(d).forEach((k) => { if (k !== 'shop') src[k] = d[k]; });
    src.correctBill = async (a, key) => { keys.push(key); if (no) throw Object.assign(new Error('2,700,000 is paid on it already'), { kind: 'refused', code: '22023', dataError: true, name: 'DataError' }); return d.correctBill(a, key); };
    await S.start(async () => src);
    const waits = () => S.books.value.questions.filter((q) => q.status === 'open').length, a = { billId: 'b-2207', lines: [{ i: 0, qty: 72 }], due: null, questionId: 1 };
    S.tap('Corrected · Bill 2207', 'correctBill', [a]);
    eq([waits(), keys.length], [0, 0], 'the tap shows it answered; nothing is sent yet');
    S.undoHeld();
    eq([waits(), keys.length], [1, 0], 'Undo: the question waits again, and nothing went');
    S.tap('Corrected · Bill 2207', 'correctBill', [a]);
    await S.slideNow('none', 'keepQuestion', 99).catch(() => null); // anything next sends the tap at once
    await new Promise((r) => setTimeout(r, 30));
    eq([waits(), keys.length], [1, 1], 'refused: the row is back');
    no = false;
    eq([cards.length, cards[0].text, cards[0].sub], [1, 'Not saved', 'Corrected · Bill 2207. 2,700,000 is paid on it already'], 'and the card says why, with Try again');
    cards[0].retry();
    await new Promise((r) => setTimeout(r, 30));
    eq([waits(), owe(d), keys.length, keys[0] === keys[1]], [0, 2736000, 2, true], 'Try again: put right, with the key it had');
    fs.rmSync(dir, { recursive: true, force: true });
  }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
