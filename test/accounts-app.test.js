#!/usr/bin/env node
'use strict';
/*
 * The Accounts app (accounts.html): every figure it shows and every row it
 * writes must be the owner's own, in the shape the owner's app reads.
 *
 *   1. Parity. The rules carried from sales.html are byte-for-byte the
 *      same text; the cash book (opening carried, book = opening + in −
 *      out, a count's variance) gives the same figures as index.html on
 *      the same day.
 *   2. The walls. Every task the app asks for is one 0117 grants the
 *      accounts role, and every cash_txns row it writes is one the 0117
 *      insert policy lets through.
 *   3. The writes: a supplier paid in full and in part, a count, a close
 *      that waits for all three accounts to agree, a variance booked, an
 *      invoice marked sent.
 *   4. What the review found, kept found: two counts typed fast both
 *      land, nothing is booked onto a closed day, a minus survives a
 *      count, suppliers without an id are never paid together.
 *   5. Every screen draws from the fixture without throwing.
 *   6. The treasurer (0123): the console's statements are carried into
 *      the page word for word; an expense, a transfer, a corrected
 *      payment, wages, a trip's cash, a loan and an asset each write the
 *      console's own rows, in categories the 0123 wall lets through.
 *
 * Runs the page's real script in a sandbox with a fake database; nothing
 * is copied into this file.
 *
 * Run: node test/accounts-app.test.js   (or: npm test)
 */
const vm = require('vm');
const { read, extractFunction, extractDeclaration, compileScope, createReporter } = require('./_extract');

const t = createReporter('accounts app');
const html = read('accounts.html');
const salesSrc = read('sales.html');
const adminSrc = read('index.html');
const mig = read('supabase/migrations/0117_accounts_role.sql') + '\n' + read('supabase/migrations/0123_accounts_treasurer.sql');
const mig123 = read('supabase/migrations/0123_accounts_treasurer.sql');

/* ---------------- the fixture: one small shop ---------------- */
const SH = 'shop1';
const iso = d => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const T = iso(0), Y = iso(1), Y2 = iso(2);
function tables(){
  const q = (id, cust, name, d, total, paid) => ({ id, shop_id: SH, client_name: name, client_phone: '', date: iso(d), status: 'completed', invoiced: true, invoiced_at: iso(d), invoiced_ts: null, amount_paid: paid, voided: false,
    payload: { customerId: cust, client: { name, phone: '' }, items: [{ productName: 'Cement 50kg', qty: total / 1000, unit: 'bag', sellPrice: 1000 }], charges: [], payments: [], debtCharged: total } });
  return {
    customers: [{ id: 'C1', shop_id: SH, name: 'Mulongo Builders', phone: '0772410220', location: 'Ntinda', debt: 180000, terms_days: 30 }, { id: 'C2', shop_id: SH, name: 'Okello & Sons', phone: '', location: '', debt: 50000, terms_days: 14 }],
    customer_debt_log: [{ id: 1, shop_id: SH, customer_id: 'C1', date: iso(40), type: 'charge', amount: 200000, quote_id: 11 }, { id: 2, shop_id: SH, customer_id: 'C1', date: iso(5), type: 'charge', amount: 100000, quote_id: 12 }, { id: 3, shop_id: SH, customer_id: 'C2', date: iso(3), type: 'charge', amount: 50000, quote_id: 13 },
      { id: 4, shop_id: SH, customer_id: 'C1', date: T, type: 'payment', amount: 120000, quote_id: null, cash_txn_id: 5 }],
    products: [], prices: [],
    saved_quotes: [q(11, 'C1', 'Mulongo Builders', 40, 200000, 0), q(12, 'C1', 'Mulongo Builders', 5, 100000, 0), q(13, 'C2', 'Okello & Sons', 0, 50000, 0)],
    suppliers: [{ id: 'S1', shop_id: SH, name: 'Steel & Tube', phone: '0414222333', terms_days: 30 }],
    staff: [{ id: 'W1', shop_id: SH, name: 'Esther Auma', role: 'accounts', user_id: 'u1', pay_basis: 'monthly', pay_rate: 600000 }, { id: 'W2', shop_id: SH, name: 'Denis Okello', role: 'buyer', user_id: 'u2', pay_basis: 'monthly', pay_rate: 450000 }],
    cash_txns: [
      { id: 1, shop_id: SH, date: Y2, account: 'cash', type: 'receipt', category: 'Sales', amount: 500000 },
      { id: 2, shop_id: SH, date: Y, account: 'cash', type: 'receipt', category: 'Sales', amount: 300000 },
      { id: 3, shop_id: SH, date: Y, account: 'MTN MoMo', type: 'receipt', category: 'Debt Payment', amount: 40000 },
      { id: 4, shop_id: SH, date: Y, account: 'bank', type: 'expense', category: 'Rent', amount: 100000 },
      { id: 5, shop_id: SH, date: T, account: 'cash', type: 'receipt', category: 'Invoice Payment', amount: 120000 },
      { id: 6, shop_id: SH, date: T, account: 'momo', type: 'payment', category: 'Transport', amount: 15000 },
      { id: 7, shop_id: SH, date: T, account: 'Airtel Money', type: 'receipt', category: 'Customer Payment', amount: 60000 },
    ],
    cash_days: [
      { shop_id: SH, date: Y2, opening: { cash: 1000000, momo: 200000, bank: 3000000 }, actual: { cash: 1490000, momo: 200000, bank: 3000000 }, opening_set: true, closed_at: 'x', closed_by: 'u1' },
      { shop_id: SH, date: Y, opening: { cash: 1500000, momo: 200000, bank: 3000000 }, actual: { cash: null, momo: 240000, bank: '' }, opening_set: false },
    ],
    purchase_invoices: [
      { id: 21, shop_id: SH, date: iso(20), payload: { supplierId: 'S1', supplierName: 'Steel & Tube', supplierRef: 'ST/1', dueDate: iso(2), items: [{ productId: 'P1', productName: 'Iron sheets', qty: 10, price: 30000 }], amountPaid: 0 } },
      { id: 22, shop_id: SH, date: iso(4), payload: { supplierId: 'S1', supplierName: 'Steel & Tube', items: [{ productId: 'P2', productName: 'Tube', qty: 4, price: 25000 }], transport: 5000, amountPaid: 0 } },
    ],
    stock_log: [{ shop_id: SH, pi_id: 21, product_id: 'P1', variant_idx: null, delta: 10, date: iso(19) }],
    statements_sent: [], payment_promises: [],
    dues: [], loans: [{ id: 1, shop_id: SH, lender: 'Centenary Bank', principal: 1200000, rate_pct: 20, method: 'reducing_balance', term_months: 12, fees: 0, round_to: 1000, frequency: 'monthly', fee_per_instalment: 0, started_on: iso(70), payload: { repayments: [] } }],
    fixed_assets: [{ id: 1, shop_id: SH, name: 'Platform scale', category: 'Machine', cost: 900000, acquired_on: iso(400), method: 'straight_line', life_months: 60, salvage: 0 }],
    rent_agreements: [{ id: 1, shop_id: SH, premises: 'Kikuubo', landlord: 'Mr Kasozi', amount: 1000000, due_day: 1, start_month: '2026-01' }],
    stock: [], stock_lots: [], agents: [], agent_commission_claims: [], invoice_asks: [], decision_log: [],
    collection_trips: [{ id: 'TRIP-1', shop_id: SH, supplier_id: 'S1', status: 'collected', assigned_worker_id: 'W2', created_at: new Date().toISOString(), collected_at: new Date().toISOString(), cash_given: 500000, voided: false,
      lines: [{ productName: 'Iron sheets', qty: 10, expectedPrice: 30000, gotQty: 10, gotPrice: 30000 }] },
      // A round Denis paid on his own money (0151's pay); one stop carries cash_given from a handover it should not have used.
      { id: 'TRIP-AB12-1', shop_id: SH, supplier_id: 'S1', status: 'collected', assigned_worker_id: 'W2', created_at: new Date().toISOString(), collected_at: new Date().toISOString(), cash_given: 150000, voided: false,
        lines: [{ productName: 'Steel bars', qty: 10, gotQty: 10, gotPrice: 30000 }], pay: { own: true, amount: 300000, receipt: 'photo' } },
      { id: 'TRIP-AB12-2', shop_id: SH, supplier_id: 'S1', status: 'collected', assigned_worker_id: 'W2', created_at: new Date().toISOString(), collected_at: new Date().toISOString(), cash_given: null, voided: false,
        lines: [{ productName: 'Brackets', qty: 1, gotQty: 1, gotPrice: 165000 }], pay: { own: true, amount: 165000, receipt: 'none' } }],
    buyer_handoffs: [
      { id: 'h-own', shop_id: SH, kind: 'own_money', for_role: 'accounts', ref: 'round:TRIP-AB12', status: 'open', created_by: 'u2', created_at: new Date().toISOString(),
        payload: { buyer: 'Denis Okello', amount: 465000, round: 'TRIP-AB12', stops: [{ tripId: 'TRIP-AB12-1', supplier: 'Steel & Tube', amount: 300000, receipt: 'photo' }, { tripId: 'TRIP-AB12-2', supplier: 'Steel & Tube', amount: 165000, receipt: 'none' }] } },
      { id: 'h-loose', shop_id: SH, kind: 'trip_cash', for_role: 'accounts', ref: 'round:x7k2m9qa', status: 'done', created_by: 'u2', created_at: new Date().toISOString(), done_by: 'u1', done_at: new Date().toISOString(), cash_back: null,
        payload: { v: 2, amount: 150000, supplier: 'Nakawa Cement Depot' } },
      { id: 'h-old', shop_id: SH, kind: 'trip_cash', for_role: 'accounts', ref: 'round:old', status: 'done', created_by: 'u2', created_at: new Date().toISOString(), done_by: 'u1', done_at: new Date().toISOString(), payload: { amount: 90000 } },
      { id: 'h-norec', shop_id: SH, kind: 'paper_bill', for_role: 'accounts', status: 'open', created_by: 'u2', created_at: new Date().toISOString(), payload: { supplierId: 'S1', total: 318000, noReceipt: true } }],
    app_settings: [{ shop_id: SH, presets: { ownerPhone: '0772555666' } }],
    role_tasks: [...mig.matchAll(/\('accounts',\s*'([a-z.]+)'\)/g)].map(m => ({ role: 'accounts', task: m[1] })),
    shop_members: [{ shop_id: SH, user_id: 'u1', role: 'accounts' }],
  };
}
function fakeDb(tb){
  const writes = []; let nextId = 1000;
  const clone = x => JSON.parse(JSON.stringify(x));
  function Q(table){ this.t = table; this.f = []; this.op = 'select'; this.one = false; }
  Q.prototype.select = function(){ return this; };
  Q.prototype.eq = function(k, v){ this.f.push(r => String(r[k]) === String(v)); return this; };
  Q.prototype.gt = function(k, v){ this.f.push(r => r[k] > v); return this; };
  Q.prototype.gte = function(k, v){ this.f.push(r => r[k] >= v); return this; };
  Q.prototype.in = function(k, v){ this.f.push(r => v.map(String).includes(String(r[k]))); return this; };
  Q.prototype.not = function(k){ this.f.push(r => r[k] != null); return this; };
  // PostgREST's or=(a.eq.x,and(b.eq.y,c.gte.z)): eq and gte, nested and().
  const split = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === ',' && !d) { out.push(cur); cur = ''; continue; } if (ch === '(') d++; if (ch === ')') d--; cur += ch; } if (cur) out.push(cur); return out; };
  const term = s => { if (s.startsWith('and(')) { const all = split(s.slice(4, -1)).map(term); return r => all.every(f => f(r)); }
    const [k, op, ...v] = s.split('.'), val = v.join('.'); return op === 'gte' ? (r => r[k] != null && String(r[k]) >= val) : (r => String(r[k]) === val); };
  Q.prototype.or = function(s){ const any = split(s).map(term); this.f.push(r => any.some(f => f(r))); return this; };
  Q.prototype.order = Q.prototype.limit = function(){ return this; };
  Q.prototype.maybeSingle = function(){ this.one = true; return this; };
  Q.prototype.insert = function(row){ this.op = 'insert'; this.row = row; return this; };
  Q.prototype.update = function(row){ this.op = 'update'; this.row = row; return this; };
  Q.prototype.then = function(res, rej){
    const rows = tb[this.t] || (tb[this.t] = []);
    if (this.op === 'insert') { const list = Array.isArray(this.row) ? this.row : [this.row]; list.forEach(r => { writes.push(['insert', this.t, clone(r)]); rows.push(clone(r)); }); return Promise.resolve({ error: null }).then(res, rej); }
    const hit = rows.filter(r => this.f.every(f => f(r)));
    if (this.op === 'update') { writes.push(['update', this.t, clone(this.row)]); hit.forEach(r => Object.assign(r, clone(this.row))); return Promise.resolve({ error: null }).then(res, rej); }
    return Promise.resolve({ data: clone(this.one ? (hit[0] || null) : hit), count: hit.length, error: null }).then(res, rej);
  };
  return { writes, tb, auth: { getUser: () => new Promise(() => {}), getSession: async () => ({ data: { session: null } }), signOut: async () => ({}) }, from: x => new Q(x),
    rpc: async (name, a) => {
      if (name === 'next_row_id_blocks') return { data: { [a.p_kinds[0]]: Math.max(nextId++, Number(a.p_floors[a.p_kinds[0]]) + 1) }, error: null };
      // 0138 trip_cash_count, as the server does it: a Stock Purchase line per
      // stop, the short/over line, the count on the trips, the bills paid.
      if (name === 'trip_cash_count') {
        const trips = (tb.collection_trips || []).filter(t => a.p_trip_ids.includes(t.id)), date = new Date().toISOString().slice(0, 10), cashRows = [], paidTxns = [], bills = [];
        let given = 0, paid = 0;
        trips.forEach(t => {
          given += Number(t.cash_given) || 0;
          const p = Math.round((t.lines || []).reduce((s, l) => s + (l.gotQty == null ? 0 : Number(l.gotQty) * (l.gotPrice != null ? Number(l.gotPrice) : Number(l.expectedPrice) || 0)), 0)); paid += p;
          if (p <= 0) return;
          const row = { id: nextId++, shop_id: a.p_shop_id, date, account: 'cash', type: 'payment', category: 'Stock Purchase', amount: p, description: 'Paid at S1 on the buyer\'s trip ' + t.id, time: '09:00' };
          writes.push(['insert', 'cash_txns', clone(row)]); (tb.cash_txns || (tb.cash_txns = [])).push(clone(row)); cashRows.push(row); paidTxns.push({ tripId: t.id, cashTxnId: row.id, amount: p, supplierId: t.supplier_id });
        });
        const counted = Math.round(a.p_counted), diff = counted - (given - paid); let cashTxnId = null;
        if (Math.abs(diff) >= 1) { const row = { id: nextId++, shop_id: a.p_shop_id, date, account: 'cash', type: diff < 0 ? 'payment' : 'receipt', category: diff < 0 ? 'Cash Shortage' : 'Cash Overage', amount: Math.abs(diff), description: 'Short on the trip cash', time: '09:00' }; writes.push(['insert', 'cash_txns', clone(row)]); tb.cash_txns.push(clone(row)); cashRows.push(row); cashTxnId = row.id; }
        const count = { group: a.p_trip_ids, given, paid, expected: given - paid, counted, diff, cashTxnId, paidTxns, at: new Date().toISOString() };
        trips.forEach(t => { writes.push(['update', 'collection_trips', { cash_count: clone(count) }]); t.cash_count = clone(count); });
        return { data: { given, paid, counted, diff, cashTxnId, paidTxns, bills, count, cashRows }, error: null };
      }
      // 0154: pay the Buyer back for an own-money round; take back cash no round used.
      if (name === 'buyer_payback') {
        const h = tb.buyer_handoffs.find(x => x.id === a.p_handoff_id), date = new Date().toISOString().slice(0, 10), cashRows = [], paidTxns = [];
        if (!h || h.status !== 'open') return { data: null, error: { message: 'This hand-in is paid back already.' } };
        let total = 0;
        h.payload.stops.forEach(st => { const t = tb.collection_trips.find(x => x.id === st.tripId); const amt = Math.round(t.pay.amount); total += amt;
          const row = { id: nextId++, shop_id: a.p_shop_id, date, account: a.p_account, type: 'payment', category: 'Stock Purchase', amount: amt, description: 'Paid back to Denis Okello', time: '09:00' };
          writes.push(['insert', 'cash_txns', clone(row)]); tb.cash_txns.push(clone(row)); cashRows.push(row); paidTxns.push({ tripId: t.id, cashTxnId: row.id, amount: amt });
          t.cash_count = { own: true, paidBack: amt, cashTxnId: row.id }; writes.push(['update', 'collection_trips', { cash_count: clone(t.cash_count) }]); });
        h.status = 'done'; writes.push(['update', 'buyer_handoffs', { status: 'done' }]);
        return { data: { total, stops: paidTxns.length, paidTxns, bills: [], cashRows }, error: null };
      }
      // 0184: a credit limit asked of the Manager, and taken back.
      if (name === 'ask_credit_limit') {
        const row = { id: 'ca-' + (nextId++), shop_id: a.p_shop, customer_id: a.p_customer, kind: 'limit', amount: a.p_amount, days: a.p_days, why: a.p_why, status: 'sent', asked_by: 'u1', created_at: new Date().toISOString() };
        (tb.customer_asks || (tb.customer_asks = [])).push(row); writes.push(['rpc', 'ask_credit_limit', clone(a)]);
        return { data: { ok: true, id: row.id, status: 'sent' }, error: null };
      }
      if (name === 'withdraw_customer_ask') { const x = (tb.customer_asks || []).find(r => r.id === a.p_id); if (x) x.status = 'withdrawn'; writes.push(['rpc', 'withdraw_customer_ask', clone(a)]); return { data: { ok: true }, error: null }; }
      if (name === 'buyer_cash_back') {
        const h = tb.buyer_handoffs.find(x => x.id === a.p_handoff_id), date = new Date().toISOString().slice(0, 10), cashRows = [];
        const given = Math.round(h.payload.amount), counted = Math.round(a.p_counted), diff = counted - given;
        if (Math.abs(diff) >= 1) { const row = { id: nextId++, shop_id: a.p_shop_id, date, account: 'cash', type: diff < 0 ? 'payment' : 'receipt', category: diff < 0 ? 'Cash Shortage' : 'Cash Overage', amount: Math.abs(diff), description: 'Short on cash no round used', time: '09:00' }; writes.push(['insert', 'cash_txns', clone(row)]); tb.cash_txns.push(clone(row)); cashRows.push(row); }
        h.cash_back = { given, counted, diff }; writes.push(['update', 'buyer_handoffs', { cash_back: clone(h.cash_back) }]);
        return { data: { given, counted, diff, cashRows }, error: null };
      }
      // 0141: the treasurer's six one-write actions, as the database does them.
      const today = new Date().toISOString().slice(0, 10), rows = tname => (tb[tname] || (tb[tname] = []));
      const cash = (account, type, category, amount, description, quote_id) => { const row = { id: nextId++, shop_id: a.p_shop_id, date: today, account, type, category, amount: Math.round(amount), description, time: '09:00', quote_id: quote_id == null ? null : quote_id }; writes.push(['insert', 'cash_txns', clone(row)]); rows('cash_txns').push(clone(row)); return row; };
      const upd = (tname, row, patch) => { writes.push(['update', tname, clone(patch)]); Object.assign(row, clone(patch)); };
      if (name === 'pay_dues') {
        const cashRows = [], out = []; let paid = 0;
        for (const d of a.p_dues) {
          let row = rows('dues').find(x => (d.id != null && String(x.id) === String(d.id)) || (x.kind === d.kind && String(x.ref_id) === String(d.refId) && x.period === d.period));
          if (!row) { row = { id: nextId++, shop_id: a.p_shop_id, kind: d.kind, ref_id: String(d.refId), period: d.period, due_date: d.dueDate, amount: d.amount, days: d.days, rate: d.rate, paid: 0, notes: d.notes, payload: { payments: [], absences: d.absences || [], basis: d.basis } }; writes.push(['insert', 'dues', clone(row)]); rows('dues').push(row); }
          const pay = Math.round(Math.min(d.pay == null ? Infinity : d.pay, Math.max(0, (Number(row.amount) || 0) - (Number(row.paid) || 0)))); if (!(pay > 0)) continue;
          const c = cash(a.p_account, 'payment', d.kind === 'rent' ? 'Rent' : 'Salaries & Wages', pay, (d.kind === 'rent' ? 'Rent' : 'Wages') + ' — ' + d.refId + ' — ' + d.period); cashRows.push(c);
          upd('dues', row, { paid: (Number(row.paid) || 0) + pay, payload: { ...row.payload, payments: (row.payload.payments || []).concat([{ date: today, amount: pay, account: a.p_account, cashTxnId: c.id }]) } });
          paid += pay; out.push(clone(row));
        }
        return { data: { paid, dues: out, cashRows }, error: null };
      }
      if (name === 'repay_loan') {
        const l = rows('loans').find(x => String(x.id) === String(a.p_loan_id)); if (!l) return { data: null, error: { message: 'That loan is no longer in the books.' } };
        const c = cash(a.p_account, 'payment', 'Loan Repayment', a.p_amount, l.lender + ' — repayment');
        upd('loans', l, { payload: { ...(l.payload || {}), repayments: ((l.payload || {}).repayments || []).concat([{ date: today, amount: Math.round(a.p_amount), note: '', cashTxnId: c.id }]) } });
        return { data: { loan: clone(l), cashTxnId: c.id, cashRows: [c] }, error: null };
      }
      if (name === 'receive_loan') {
        const r = a.p_row, c = cash(a.p_account, 'receipt', 'Loan Received', r.principal - (r.fees || 0), r.lender);
        const l = { id: nextId++, shop_id: a.p_shop_id, lender: r.lender, principal: r.principal, rate_pct: r.ratePct, method: 'reducing_balance', term_months: r.termMonths, fees: r.fees || 0, round_to: 1000, frequency: 'monthly', fee_per_instalment: 0, started_on: today, closed_on: null, notes: null, cash_txn_id: c.id, payload: { repayments: [] } };
        writes.push(['insert', 'loans', clone(l)]); rows('loans').push(l);
        return { data: { loan: clone(l), cashTxnId: c.id, cashRows: [c] }, error: null };
      }
      if (name === 'buy_asset') {
        const r = a.p_row, c = cash(a.p_account, 'payment', 'Equipment purchase', r.cost, r.name + ' — ' + r.category);
        const x = { id: nextId++, shop_id: a.p_shop_id, name: r.name, category: r.category, cost: r.cost, acquired_on: today, method: 'straight_line', life_months: (r.years || 5) * 12, rate_pct: null, salvage: 0, disposed_on: null, disposal_proceeds: null, notes: r.from ? 'From ' + r.from : null, cash_txn_id: c.id, disposal_cash_txn_id: null, loan_id: null };
        writes.push(['insert', 'fixed_assets', clone(x)]); rows('fixed_assets').push(x);
        return { data: { asset: clone(x), cashTxnId: c.id, cashRows: [c] }, error: null };
      }
      if (name === 'dispose_asset') {
        const x = rows('fixed_assets').find(y => String(y.id) === String(a.p_asset_id)); if (!x) return { data: null, error: { message: 'That asset is no longer in the books.' } };
        const c = a.p_how === 'sold' && a.p_proceeds > 0 ? cash(a.p_account, 'receipt', 'Asset Sale', a.p_proceeds, 'Sold ' + x.name) : null;
        upd('fixed_assets', x, { disposed_on: today, disposal_proceeds: c ? Math.round(a.p_proceeds) : null, disposal_cash_txn_id: c ? c.id : null });
        return { data: { asset: clone(x), cashTxnId: c ? c.id : null, cashRows: c ? [c] : [] }, error: null };
      }
      if (name === 'settle_agent') return { data: { cashIn: 0, paidOut: 0, orders: [], claims: [], cashRows: [] }, error: null };
      // 0165 ow_patch_order: only the keys a desk changes, never the payments.
      if (name === 'ow_patch_order') {
        const q = rows('saved_quotes').find(x => Number(x.id) === Number(a.p_id)); if (!q) return { data: null, error: { message: 'That order is no longer in the books.' } };
        const payload = { ...(q.payload || {}), ...(a.p_patch || {}) }; (a.p_drop || []).forEach(k => delete payload[k]);
        upd('saved_quotes', q, { payload }); return { data: clone(q), error: null };
      }
      return { data: null, error: { message: 'no rpc' } };
    } };
}

/* ---------------- the page, in a sandbox ---------------- */
const EXPORT = ['S', 'ACT', 'PAGE', 'D', 'loadAll', 'parseMoney', 'supplierKey', 'can', 'cbDayPosition', 'acctState', 'saveCount', 'closeDay', 'bookVariance', 'payBills', 'billDue', 'openBills', 'creditors', 'recordInvoiceSend', 'invoiceSent',
  'custAging', 'debtors', 'statementDue', 'summaryDebtors', 'summaryCreditors', 'TASK_WORDS', 'viewToday', 'viewOwed', 'viewBills', 'viewClose', 'billState', 'cameWord', 'inHandBy',
  'CB', 'moneyPosition', 'payrollMonth', 'tripsToCount', 'topArgs', 'push', 'txnById', 'agingNoDate', 'owedRows', 'owedTotals', 'moneyStrip', 'weOweParts', 'dueSoonBills', 'looseCash', 'handoffs', 'greetName', 'viewToday', 'pushOpen'];
function loadPage(db){
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const app = scripts.find(s => s.includes('function cbDayPosition'));
  if (!app) throw new Error('accounts.html has no app script');
  const el = () => ({ innerHTML: '', textContent: '', children: [], style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [], appendChild() {}, remove() {} });
  const store = {};
  const sandbox = {
    console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0, Promise, Date, Math, JSON, URLSearchParams, encodeURIComponent, isFinite, isNaN, Set, Map,
    location: { hostname: 'localhost', hash: '', reload() {} },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    navigator: {},
    document: { getElementById: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, body: { appendChild() {}, style: {} }, documentElement: { classList: { toggle() {} } }, visibilityState: 'visible', activeElement: null },
    supabase: { createClient: () => db },
  };
  sandbox.window = sandbox; sandbox.window.open = () => {}; sandbox.window.addEventListener = () => {}; sandbox.window.scrollTo = () => {};
  vm.createContext(sandbox);
  vm.runInContext(app + '\n;globalThis.__x = { ' + EXPORT.join(', ') + ' };', sandbox);
  return sandbox.__x;
}
async function page(edit){
  const tb = tables(); if (edit) edit(tb);
  const db = fakeDb(tb), X = loadPage(db);
  Object.assign(X.S, { shopId: SH, user: { id: 'u1', email: 'sarah@shop.ug' }, shopName: 'Mukwano', role: 'accounts' });
  await X.loadAll();
  return { X, db };
}

/* ---------------- 1. parity ---------------- */
// A one-line function is the line; anything longer is brace-matched.
function fnText(src, name){
  const m = new RegExp('^(?:async\\s+)?function\\s+' + name + '\\s*\\(', 'm').exec(src); if (!m) return null;
  const line = src.slice(m.index, src.indexOf('\n', m.index)); let d = 0;
  for (const c of line) { if (c === '{') d++; else if (c === '}') d--; }
  return d === 0 ? line : extractFunction(src, name, 'source');
}
const FROM_SALES = ['issueRowId', 'IX', 'memo', 'productById', 'nameParts', 'quoteItemSellPrice', 'goodsTotal', 'chargesTotal', 'quoteTotal', 'balanceDue', 'invoiceLabel', 'customerById', 'customerOrdersFor', 'outstandingInvoices',
  'custTerms', 'custISO', 'custBillAge', 'custOpen', 'custLimit', 'custStmtRange', 'custStmtRows', 'custOpenCharges', 'custStmtRowDetail', 'custShopIdentity', 'custStmtPdfBytes', 'custRecordStatement', 'payPlan', 'lineHasRule', 'linePriceToConfirm'];
FROM_SALES.forEach(n => { const a = fnText(html, n), b = fnText(salesSrc, n); t.check(a && a === b, `${n}() is the sales desk's own, word for word`); });

(async () => {
  const { X } = await page();
  // The owner's cash book on the same rows: their loader maps a provider's
  // name onto momo, so the rows go in mapped.
  const data = { cashDays: {}, cashTxns: [] };
  const norm = compileScope([extractDeclaration(adminSrc, 'ACCOUNTS', 'index.html'), extractDeclaration(adminSrc, 'CASH_ACCOUNT_KEYS', 'index.html'), extractFunction(adminSrc, 'normaliseCashAccount', 'index.html')], {}, ['normaliseCashAccount']);
  tables().cash_txns.forEach(r => data.cashTxns.push({ ...r, account: norm.normaliseCashAccount(r.account) }));
  tables().cash_days.forEach(cd => { data.cashDays[cd.date] = { opening: cd.opening, actual: cd.actual, openingSet: cd.opening_set }; });
  const admin = compileScope(['ACCOUNTS', 'cbAccountTotals', 'previousCashDate', 'cbClosingFor', 'carriedOpening', 'getDayRecord', 'cbDayPosition']
    .map(n => n === 'ACCOUNTS' ? extractDeclaration(adminSrc, n, 'index.html') : extractFunction(adminSrc, n, 'index.html')), { data }, ['cbDayPosition']);
  [Y2, Y, T].forEach(d => {
    const a = admin.cbDayPosition(d), b = X.cbDayPosition(d);
    ['cash', 'momo', 'bank'].forEach(k => {
      const x = a.accounts.find(r => r.key === k), y = b.accounts.find(r => r.key === k);
      t.check(['opening', 'in', 'out', 'closing', 'counted', 'variance'].every(f => x[f] === y[f]), `${d} ${k}: opening ${y.opening}, in ${y.in}, out ${y.out}, book ${y.closing}, counted ${y.counted} — the owner's figures`);
    });
  });
  const y = X.cbDayPosition(Y).accounts;
  t.check(y.find(a => a.key === 'cash').opening === 1490000, 'an unconfirmed opening is carried from the count the day before, not the stored figure');
  t.check(y.find(a => a.key === 'momo').in === 40000, 'a row written as "MTN MoMo" lands in mobile money');
  t.check(y.find(a => a.key === 'bank').counted === null, 'a cleared count is not a count of zero');

  /* ---------------- 2. the walls ---------------- */
  const granted = [...mig.matchAll(/\('accounts',\s*'([a-z.]+)'\)/g)].map(m => m[1]);
  Object.keys(X.TASK_WORDS).forEach(k => t.check(granted.includes(k), `“${X.TASK_WORDS[k]}” (${k}) is a task 0117 or 0123 gives the accounts role`));
  const used = [...new Set([...html.matchAll(/has_task|can\('([a-z.]+)'\)/g)].map(m => m[1]).filter(Boolean))];
  used.forEach(k => t.check(granted.includes(k), `the page only asks for tasks 0117 or 0123 grant: ${k}`));
  const policy = /create policy "owner, sales or accounts writes" on cash_txns[\s\S]*?;\n/.exec(mig123)[0];
  ['Stock Purchase', 'Cash Shortage', 'Cash Overage', 'Debt Payment', 'Invoice Payment'].forEach(c => t.check(policy.includes(`'${c}'`), `the insert wall lets a ${c} row through`));

  /* ---------------- 3. the writes ---------------- */
  {
    const { X, db } = await page();
    const b = X.openBills('S1');
    t.check(b.length === 2 && X.billDue(b[0]) === 300000 && X.billDue(b[1]) === 105000, 'two open bills, transport counted in: 300,000 and 105,000');
    t.check(X.cameWord(b[0]).ok === true && X.cameWord(b[1]).ok === null, 'what came in is read from stock_log.pi_id; no record says so');
    t.check(X.billState(b[0]).k === 'late', 'a bill past its due date is late');
    await X.payBills([b[0]], 'bank');
    const cash = db.writes.filter(w => w[1] === 'cash_txns').map(w => w[2]);
    t.check(cash.length === 1 && cash[0].type === 'payment' && cash[0].category === 'Stock Purchase' && cash[0].account === 'bank' && cash[0].amount === 300000, 'paying a bill writes one Stock Purchase payment from the account picked');
    const pi = db.tb.purchase_invoices.find(r => r.id === 21).payload;
    t.check(pi.amountPaid === 300000 && pi.payments.length === 1 && pi.payments[0].cashTxnId === cash[0].id, 'the bill keeps the payment, linked to its cash row');
    t.check(pi.items.length === 1 && pi.supplierRef === 'ST/1', 'and nothing else on the bill changes');
    await X.payBills([X.openBills('S1')[0]], 'cash', { 22: 40000 });
    const pi2 = db.tb.purchase_invoices.find(r => r.id === 22).payload;
    t.check(pi2.amountPaid === 40000 && X.billDue(X.openBills('S1')[0]) === 65000, 'a part payment pays only the part and leaves the rest owed');
  }
  {
    const { X, db } = await page();
    const pos = X.cbDayPosition(T);
    await X.saveCount(T, 'cash', pos.accounts.find(a => a.key === 'cash').closing);
    const days = db.writes.filter(w => w[1] === 'cash_days');
    t.check(days.length === 1 && days[0][0] === 'insert' && days[0][2].actual.cash === pos.accounts.find(a => a.key === 'cash').closing, 'a count is written to the day');
    const closed = (await X.closeDay(T)) !== false;
    t.check(!closed && !db.writes.some(w => w[1] === 'cash_days' && w[2].closed_at), 'the day will not close while two accounts are uncounted');
    for (const a of X.cbDayPosition(T).accounts) await X.saveCount(T, a.key, a.key === 'momo' ? a.closing - 5000 : a.closing);
    t.check(X.acctState(X.cbDayPosition(T).accounts.find(a => a.key === 'momo')) === 'short', 'mobile money counted 5,000 under the book is short');
    await X.bookVariance(T, 'momo');
    const v = db.writes.filter(w => w[1] === 'cash_txns').map(w => w[2]).pop();
    t.check(v && v.type === 'payment' && v.category === 'Cash Shortage' && v.amount === 5000 && v.account === 'momo', 'booking it writes a 5,000 Cash Shortage on mobile money');
    t.check(X.cbDayPosition(T).agree === 3, 'and then all three agree');
    await X.closeDay(T);
    const up = db.writes.filter(w => w[1] === 'cash_days').pop()[2];
    t.check(!!up.closed_at && !('opening' in up) && !('opening_set' in up), 'the close stamps closed_at and never touches the opening');
  }
  {
    const { X, db } = await page();
    const q = X.D().savedQuotes.find(x => x.id === 13);
    t.check(!X.invoiceSent(q), 'an invoice nobody sent reads as not sent');
    await X.recordInvoiceSend(q, 'picture');
    const p = db.tb.saved_quotes.find(r => r.id === 13).payload;
    t.check(p.invoiceSends.length === 1 && p.invoiceSends[0].by === 'u1' && p.invoiceSends[0].via === 'picture' && X.invoiceSent(q), 'sending it is kept on the order, with who and how');
    t.check(p.items.length === 1 && p.debtCharged === 50000, 'and the rest of the order is left as it was');
  }

  /* ---------------- 4. what the review found ---------------- */
  {
    const { X, db } = await page();
    // Two counts saved at once: each reads the row before writing it back.
    await Promise.all([X.saveCount(T, 'cash', 111), X.saveCount(T, 'momo', 222)]);
    const row = db.tb.cash_days.find(r => r.date === T);
    t.check(row && row.actual.cash === 111 && row.actual.momo === 222 && db.tb.cash_days.filter(r => r.date === T).length === 1, 'two counts typed one after the other both land, in one row');
    t.check(X.parseMoney('-25,000') === -25000 && X.parseMoney('25,000') === 25000 && X.parseMoney('') === null, 'a count keeps its minus sign (an overdrawn bank)');
    for (const a of X.cbDayPosition(T).accounts) await X.saveCount(T, a.key, a.closing);
    await X.closeDay(T);
    t.check(X.cbDayPosition(T).closed, 'the day closes once all three agree');
    await X.saveCount(T, 'cash', 1);
    const before = db.writes.filter(w => w[1] === 'cash_txns').length;
    X.D().cashTxns.push({ id: 999, date: T, account: 'cash', type: 'receipt', category: 'Sales', amount: 7000 });
    t.check((await X.bookVariance(T, 'cash')) === false && db.writes.filter(w => w[1] === 'cash_txns').length === before, 'nothing is booked onto a closed day, even when a late receipt makes it look over');
    t.check(!/is over|is short/.test(X.viewToday()), 'and Today stops asking to book it');
  }
  {
    const { X } = await page();
    X.D().bills.push({ id: 91, supplierId: null, supplierName: 'Walk-in timber', items: [{ qty: 1, price: 10000 }], amountPaid: 0, payments: [], credits: [] },
      { id: 92, supplierId: null, supplierName: 'Roadside sand', items: [{ qty: 1, price: 20000 }], amountPaid: 0, payments: [], credits: [] });
    X.S.loadedAt++;
    const keys = X.creditors().map(r => r.sid);
    t.check(keys.includes('name:Walk-in timber') && keys.includes('name:Roadside sand') && X.openBills('name:Walk-in timber').length === 1, 'two suppliers with no id stay two, each with its own bills');
  }

  /* ---------------- 5. every screen draws ---------------- */
  {
    const { X } = await page();
    const a = X.custAging(X.D().customers[0]);
    t.check(a.parts.b60 === 80000 && a.parts.b30 === 100000 && a.oldest === 40, 'a debt is aged from its own log, a loose payment off the oldest first: 80,000 at 40 days, 100,000 at 5');
    const d = X.summaryDebtors(), c = X.summaryCreditors();
    t.check(d.total === 230000 && c.total === 405000, 'the end-of-day pictures add up to what is owed each way');
    const draw = (name, f) => { let out = '', err = null; try { out = f(); } catch (e) { err = e; } t.check(!err && typeof out === 'string' && out.length > 200, `${name} draws${err ? ': ' + err.message : ''}`); };
    draw('Today', X.viewToday); draw('Owed', X.viewOwed); draw('Bills', X.viewBills); draw('Cash book', X.viewClose);
    const args = { account: { id: 'C1' }, acct: { key: 'cash' }, short: { key: 'momo' }, closed: {}, payment: { id: 5 }, find: { id: 5 }, receive: { pick: true }, statements: {}, stmt: { id: 'C1' }, range: { id: 'C1' },
      invoices: {}, invoice: { id: 13 }, share: {}, supplier: { sid: 'S1' }, bill: { id: 21 }, me: {},
      billpaid: { sid: 'S1', name: 'Steel & Tube', from: 'bank', paid: 300000, hand: 3000000, after: 2700000, owedAfter: 105000, at: Date.now(), lines: [{ ref: 'ST/1', pay: 300000, cleared: true }] },
      paid: { name: 'Mulongo Builders', id: 'C1', phone: '', amount: 100000, method: 'cash', bills: [], before: 300000, after: 200000, time: '10:00' },
      position: {}, reports: {}, days: {}, expense: {}, income: {}, transfer: {}, payedit: { id: 5 }, payaskover: { id: 'none' }, payaskbal: { id: 'none' }, propose: { cid: 'C1' }, billrec: { sid: 'S1' }, consign: {}, agents: {}, tripcash: {}, payback: { id: 'h-own' }, cashback: { id: 'h-loose' }, payroll: {}, absence: { sid: 'W1' }, loans: {}, assets: {}, assetbuy: {} };
    Object.keys(X.PAGE).forEach(k => draw('the ' + k + ' page', () => { X.S.stack = [{ type: k, args: args[k] || {} }]; return X.PAGE[k](args[k] || {}); }));
    t.check(Object.keys(X.PAGE).every(k => k in args), 'every page the app has is drawn here');
  }

  /* ---------------- 6. the treasurer ---------------- */
  {
    // The console's statements, carried word for word: comments and spacing aside, each is index.html's own.
    const block = /const CONSOLE_BOOKS = function\(data\)\{\n([\s\S]*?)\n  \/\* end of what is carried from index.html \*\//.exec(html)[1];
    const plain = x => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1').replace(/\s+/g, '');
    const fns = [...block.matchAll(/^(?:async\s+)?function\s+([\w$]+)\s*\(/gm)].map(m => m[1]);
    const differ = fns.filter(n => plain(fnText(block, n) || '') !== plain(fnText(adminSrc, n) || '-'));
    t.check(fns.length > 120 && !differ.length, `${fns.length} of the console's statement functions are carried word for word` + (differ.length ? ` -- these differ: ${differ.join(', ')}` : ''));
    t.check(['incomeStatement', 'balanceSheetAsAt', 'cashFlowStatement', 'consignmentRows', 'loanSchedule', 'dueCostOf'].every(n => fns.includes(n)), 'among them the profit and loss, the balance sheet, the cash flow, consignment, loans and wages');
  }
  {
    const { X, db } = await page();
    const allowed = new Set([...policy.matchAll(/'([A-Z][A-Za-z &]+)'/g)].map(m => m[1]));
    // cash.expense lets any payment through but the categories it names; everything else is named.
    const notExpense = new Set([.../category not in \(([^)]*)\)/.exec(policy)[1].matchAll(/'([^']+)'/g)].map(m => m[1]));
    const cashOk = () => db.writes.filter(w => w[1] === 'cash_txns' && w[0] === 'insert').every(w => w[2].amount > 0 && (allowed.has(w[2].category) || (w[2].type === 'payment' && !notExpense.has(w[2].category))));
    const s = X.CB().balanceSheetAsAt(T), p = X.moneyPosition();
    t.check(p.owedUs === s.receivables && p.inHand === s.cash && p.net === s.cash + s.receivables - s.payables - s.loans, 'where the money stands is the balance sheet’s own figures');
    t.check(typeof X.CB().incomeStatement(T.slice(0, 8) + '01', T).netProfit === 'number' && typeof X.CB().cashFlowStatement(Y2, T).netMovement === 'number', 'the profit and the cash flow come from the console’s statements');
    // An expense.
    X.S.stack = [{ type: 'expense', args: { amt: 50000, cat: 'Fuel', acct: 'cash', note: 'Shell Ntinda' } }];
    await X.ACT['slide:expense']();
    const ex = db.writes.filter(w => w[1] === 'cash_txns').pop()[2];
    t.check(ex.type === 'payment' && ex.category === 'Fuel' && ex.amount === 50000 && ex.account === 'cash' && ex.description === 'Shell Ntinda', 'an expense is one Fuel payment, as the console writes it');
    t.check(db.writes.some(w => w[1] === 'decision_log' && w[2].task === 'cash.expense'), 'and the owner gets it in the log');
    // A transfer: two legs, each pointing at the other.
    X.S.stack = [{ type: 'transfer', args: { amt: 100000, from: 'cash', to: 'bank' } }];
    await X.ACT['slide:transfer']();
    const legs = db.writes.filter(w => w[1] === 'cash_txns' && w[2].category === 'Account Transfer').map(w => w[2]);
    t.check(legs.length === 2 && legs[0].type === 'payment' && legs[1].type === 'receipt' && legs[0].transfer_id === legs[1].id && legs[1].transfer_id === legs[0].id && legs[1].account === 'bank', 'a transfer is two Account Transfer lines that point at each other');
    // A payment on account moved onto its invoice: the debt does not move.
    const debt0 = db.tb.customers.find(c => c.id === 'C1').debt;
    X.S.stack = [{ type: 'payedit', args: { id: 5, to: '12', amt: 100000 } }];
    await X.ACT.payeditsave();
    const q12 = db.tb.saved_quotes.find(r => r.id === 12), line = db.tb.customer_debt_log.find(l => l.id === 4), c5 = db.tb.cash_txns.find(r => r.id === 5);
    t.check(q12.amount_paid === 100000 && q12.payload.payments.some(x => x.cashTxnId === 5) && q12.payload.debtCharged === 0, 'a payment moved to its invoice pays that invoice');
    t.check(Number(line.quote_id) === 12 && line.amount === 100000 && Number(c5.quote_id) === 12 && c5.amount === 100000, 'the same cash line and debt line follow it, at the corrected amount');
    t.check(db.tb.customers.find(c => c.id === 'C1').debt === debt0 + 20000, 'and the debt rises only by what the correction took off the payment');
    // Wages: the month's due is raised, then paid as Salaries & Wages.
    X.S.stack = [{ type: 'payroll', args: { sel: { 'wage:W1': true }, acct: 'bank' } }];
    await X.ACT['slide:payroll']();
    const due = db.tb.dues.find(d => d.ref_id === 'W1'), wage = db.writes.filter(w => w[1] === 'cash_txns').pop()[2];
    t.check(due && due.paid === 600000 && due.payload.payments[0].cashTxnId === wage.id && wage.category === 'Salaries & Wages', 'wages raise the month’s due and pay it as Salaries & Wages');
    // A trip's cash, short.
    X.S.stack = [{ type: 'tripcash', args: { key: X.tripsToCount()[0].key, counted: 150000 } }];
    await X.ACT['slide:tripcash']();
    const trip = db.tb.collection_trips[0], cashW = db.writes.filter(w => w[1] === 'cash_txns'), sh = cashW.pop()[2], stop = cashW.pop()[2];
    t.check(trip.cash_count && trip.cash_count.expected === 200000 && trip.cash_count.diff === -50000 && sh.category === 'Cash Shortage' && sh.amount === 50000, 'a trip’s cash 50,000 short is counted on the trip and booked as a Cash Shortage');
    t.check(stop.category === 'Stock Purchase' && stop.amount === 300000 && stop.type === 'payment' && X.txnById(stop.id) && X.txnById(sh.id), 'the 300,000 paid at the stop is a Stock Purchase line (0138), and both lines are on the phone');
    // A loan repaid, an asset bought.
    X.S.stack = [{ type: 'loans', args: { lid: 1, amt: 111000, acct: 'bank' } }];
    await X.ACT['slide:loanrepay']();
    t.check(db.tb.loans[0].payload.repayments.length === 1 && db.writes.filter(w => w[1] === 'cash_txns').pop()[2].category === 'Loan Repayment', 'a repayment is kept on the loan and booked as Loan Repayment');
    X.S.stack = [{ type: 'assetbuy', args: { amt: 1850000, name: 'Generator', cat: 'Machine', years: 5, acct: 'bank' } }];
    await X.ACT['slide:assetbuy']();
    const fa = db.tb.fixed_assets.find(a => a.name === 'Generator');
    t.check(fa && fa.life_months === 60 && fa.method === 'straight_line' && db.writes.filter(w => w[1] === 'cash_txns').pop()[2].category === 'Equipment purchase', 'an asset bought joins the assets and is booked as Equipment purchase');
    // The Buyer’s money (0154): own money is never in a count, it is paid back; cash no round used comes back.
    t.check(X.tripsToCount().every(g => g.trips.every(tr => !String(tr.id).startsWith('TRIP-AB12'))), 'a stop paid on the Buyer’s own money is never in a trip’s count, even holding cash_given');
    t.check(X.looseCash().map(h => h.id).join() === 'h-loose', 'cash handed over from v 2 with no round is cash no round used; an older handover is not');
    const today = X.viewToday();
    t.check(/From Denis · the Buyer/.test(today) && /Pay Denis back · own money/.test(today) && /no round used/.test(today) && /data-act="honoted"/.test(today) && !/data-act="horec" data-id="h-norec"/.test(today),
      'Today shows what Denis passed on: pay him back, the cash no round used, and an old no-receipt bill to note, not to record');
    X.S.stack = [{ type: 'payback', args: { id: 'h-own', acct: 'momo' } }];
    await X.ACT['slide:payback']();
    const pb = db.writes.filter(w => w[1] === 'cash_txns').slice(-2).map(w => w[2]);
    t.check(pb.length === 2 && pb.every(r => r.category === 'Stock Purchase' && r.type === 'payment' && r.account === 'momo') && pb[0].amount + pb[1].amount === 465000 && pb.every(r => X.txnById(r.id)),
      'paying Denis back books a Stock Purchase per stop, 465,000 from the account picked, on the phone at once');
    t.check(!X.handoffs().some(h => h.id === 'h-own') && db.tb.buyer_handoffs.find(h => h.id === 'h-own').status === 'done', 'and the own-money hand-in is closed');
    X.S.stack = [{ type: 'cashback', args: { id: 'h-loose', counted: 140000 } }];
    await X.ACT['slide:cashback']();
    const cb = db.writes.filter(w => w[1] === 'cash_txns').pop()[2];
    t.check(cb.category === 'Cash Shortage' && cb.amount === 10000 && !X.looseCash().length, 'cash no round used, 10,000 short, is booked as a Cash Shortage and leaves the list');
    X.S.user = { id: 'u9', email: 'turyasingurakevin94@gmail.com' };
    t.check(X.greetName() === '' && !/turyasingurakevin94/.test(X.viewToday()), 'a login with no staff record is never greeted by its email handle');
    // The Manager handover (A-1 … A-3, CL-A1 … CL-A4): one reason list, the waiting words, a credit ask.
    X.S.stack = [{ type: 'propose', args: { cid: 'C1' } }];
    const ask = X.PAGE.propose(X.S.stack[0].args);
    t.check(['Entered twice', 'Wrong customer', 'Wrong price', 'Damaged', 'Changed their mind', 'Something else'].every(w => ask.includes('data-v="' + w + '"')) && !/data-v="Returned"/.test(ask) && /data-act="propsend" aria-disabled="true"/.test(ask),
      'the ask uses the one reason list, and waits for a reason before it can be sent');
    t.check(/data-act="propkind" data-v="limit"[^>]*>Credit</.test(ask), 'the ask has a third kind, Credit, beside Void and Credit note');
    X.S.stack = [{ type: 'propose', args: { cid: 'C1', kind: 'limit', amt: 500000, note: 'Pays on time' } }];
    const lim = X.PAGE.propose(X.S.stack[0].args);
    t.check(/Send to /.test(lim) && /500,000/.test(lim) && !/Approve/.test(lim), 'a credit ask says how much and Send to the Manager, never Approve');
    await X.ACT.propcredit();
    const cw = db.writes.filter(w => w[1] === 'ask_credit_limit').pop();
    t.check(cw && cw[2].p_customer === 'C1' && cw[2].p_amount === 500000 && cw[2].p_days === 30 && cw[2].p_why === 'Pays on time', 'sending it calls ask_credit_limit with the amount, the customer’s days and why');
    const acc = X.PAGE.account({ id: 'C1' });
    t.check(/Credit asked · <span class="m">500,000<\/span> · <span class="m">30<\/span> days/.test(acc) && /decides/.test(acc) && /data-act="custaskback"/.test(acc), 'the customer’s page shows Credit asked · amount · days · the Manager decides, with Take it back');
    await X.ACT.custaskback({ dataset: { v: db.tb.customer_asks[0].id } });
    t.check(db.writes.some(w => w[1] === 'withdraw_customer_ask') && !/data-act="custaskback"/.test(X.PAGE.account({ id: 'C1' })), 'Take it back withdraws the ask');
    X.pushOpen({ kind: 'credit.limit.ask.decided', table: 'customer_asks', id: 'x', customer: 'C1' });
    t.check(X.S.view === 'owed' && X.S.stack.length === 1 && X.S.stack[0].type === 'account' && X.S.stack[0].args.id === 'C1', 'the Manager’s answer opens the customer');
    X.S.user = { id: 'u1', email: 'sarah@shop.ug' };
    t.check(cashOk(), 'every cash line the treasurer writes is in a category the 0123 wall lets through');
  }
  /* ---------------- 7. the 19 Oct 2026 end-to-end test ---------------- */
  {
    // Fix 9: a log charge with no date is "no date", never aged 0 and never counted as new.
    const { X } = await page(tb => {
      tb.customers.push({ id: 'C3', shop_id: SH, name: 'Sadat', phone: '', location: '', debt: 70000 }, { id: 'C4', shop_id: SH, name: 'Ssendawula Sam', phone: '', location: '', debt: 50000 });
      tb.customer_debt_log.push({ id: 31, shop_id: SH, customer_id: 'C3', date: null, type: 'charge', amount: 30000, quote_id: null }, { id: 32, shop_id: SH, customer_id: 'C3', date: iso(45), type: 'charge', amount: 40000, quote_id: null },
        { id: 41, shop_id: SH, customer_id: 'C4', date: '', type: 'charge', amount: 50000, quote_id: null });
    });
    const c3 = X.D().customers.find(c => c.id === 'C3'), c4 = X.D().customers.find(c => c.id === 'C4');
    const a3 = X.custAging(c3), a4 = X.custAging(c4);
    t.check(a3.parts.b60 === 40000 && a3.parts.b30 === 0 && a3.unknown === 30000 && a3.oldest === 45, 'fix 9: a charge with no date is "no date" (30,000), not 0 days old; the dated one is 45 days');
    t.check(a4.unknown === 50000 && a4.oldest === 0 && X.agingNoDate(a4) && !X.agingNoDate(a3), 'fix 9: a customer whose only charge has no date has no oldest age');
    const tot = X.owedTotals();
    t.check(tot.b30 === 150000 && tot.unknown === 80000 && tot.b60 === 120000, 'fix 9: undated debt never lands in "under 30"; it is its own "no date" total');
    const owed = X.viewOwed();
    t.check(/data-v="nodate"[\s\S]*?no date[\s\S]*?0\.08M/.test(owed) && /no date 80,000/.test(owed), 'fix 9: Who owes shows a "no date" segment and figure');
    t.check(/Ssendawula Sam<\/span><span class="bx-sub ell"[^>]*>no date/.test(owed), 'fix 9: the row of someone with only undated debt reads "no date", not "oldest 0 days"');
    X.S.ui.owesBand = 'nodate';
    t.check(X.owedRows().map(c => c.id).sort().join() === 'C3,C4', 'fix 9: tapping "no date" lists who has undated debt');
    X.S.ui.owesBand = null;
    t.check(/30,000<\/span> of it has no date/.test(X.PAGE.account({ id: 'C3' })), 'fix 9: their account names the part with no date');
  }
  {
    // Fix 10: a bill invoice_order raised (0139) carries payload.dueDate from the supplier's terms; Bills and Today read it.
    const ahead = d => { const x = new Date(Date.now() + d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const { X } = await page(tb => tb.purchase_invoices.push({ id: 23, shop_id: SH, quote_id: 11, date: iso(27), payload: { supplierId: 'S1', supplierName: 'Steel & Tube', dueDate: ahead(3), items: [{ productId: 'P1', productName: 'Iron sheets', qty: 2, price: 30000 }], amountPaid: 0 } }));
    const b = X.D().bills.find(x => x.id === 23);
    t.check(b.dueDate === ahead(3) && X.billState(b).k === 'week', 'fix 10: an order\'s bill is due on its payload.dueDate, this week');
    t.check(X.summaryCreditors().dueSoon === 360000 && X.dueSoonBills().some(x => x.id === 23), 'fix 10: it counts in "due this week" (with the late one)');
    t.check(/<span class="m" style="font-size:22px;font-weight:600;">2<\/span>[\s\S]{0,200}?<span[^>]*>supplier bills due this week/.test(X.viewToday()), 'fix 10: Today counts 2 supplier bills due this week');
  }
  {
    // Fix 11: Today's "We owe" names what it holds besides the bills, and its bills part is Bills' own "we owe".
    const { X } = await page();
    const p = X.moneyPosition(), parts = X.weOweParts(p), billsOwe = X.creditors().reduce((s, r) => s + r.due, 0);
    const of = k => (parts.find(r => r[0] === k) || [k, 0])[1];
    t.check(Math.abs(parts.reduce((s, r) => s + r[1], 0) - p.owe) < 1, 'fix 11: the parts add up to Today\'s "We owe"');
    t.check(of('bills') === billsOwe && billsOwe === 405000 && of('loans') === p.loans && p.loans > 0, 'fix 11: its bills part is the Bills screen\'s "we owe" (405,000); the rest is the loan');
    const strip = X.moneyStrip();
    t.check(/we owe = bills <b class="m"[^>]*>405,000<\/b> \+ loans <b class="m"/.test(strip), 'fix 11: the Today bar says what the extra is: bills + loans');
    t.check(X.viewBills().includes('405,000'), 'fix 11: Bills shows the same 405,000');
  }
  process.exit(t.done() ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
