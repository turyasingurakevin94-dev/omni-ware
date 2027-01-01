'use strict';
/*
 * The twenty morning decisions of the test shop (tools/test-shop/seed-asks.sql), as the tester answered
 * them by hand (docs/canvas/manager/review/test-shop-1.md §1), each with what the books must show after
 * (docs/spec/04-screens-manager-data.md W-numbers):
 *   row     words on its Today row
 *   how     'pill' (the row's navy pill, Undo left to run out) or a function driving the Decide sheet
 *   allow   the only rows that may move: 'table' (any row, for logs and pushes) or 'table[key]'
 *   rows    the row the write changes, read by SQL: [what, ok(diff, sql)]
 *   push    the push back to the asker, with the agreed word (handover §3 / 0184):
 *           { to: user id or task, words } · or { none: user } where the spec sends none
 *   log     the owner's log line(s) by task; [] where the spec writes none (W5)
 *   day     the day.md row its taps are held to, when not its D ('D-19 with money')
 *   tapsKnown  why its taps are above day.md for a reason the app keeps by design (reported as "known")
 *   known   a check that fails today for a reason outside the Manager app (a server word that waits on a
 *           migration, an asker app's own words): reported as "known", and fails the run once it holds,
 *           so the list only shrinks
 */
const { U } = require('./shop-db.cjs');
const K = require('./shop-drive.cjs');

const LOGS = ['push_outbox', 'decision_log'];
const STOCK = ['stock', 'stock_log', 'stock_lots', 'entity_id_counters'];

/** The row a diff holds for table[key] (a key is matched on its last part: shop|id → id). */
const at = (ch, table, key) => ch.find((c) => c.table === table && String(c.key).split('|').pop() === String(key));
const payload = (ch, id) => { const c = at(ch, 'saved_quotes', id); return c && c.row ? c.row.payload || {} : {}; };
const item = (ch, id, i) => (payload(ch, id).items || [])[i] || {};

const sheet = (fn) => async (k) => { const said = await fn(k); await k.p.waitForTimeout(K.SENT_MS); await K.closeSheet(k); return said; };
const slideOn = (row, pick) => async (k) => {
  await K.openRow(k, row);
  if (pick) await K.pick(k, '.mg-dock [role=radio]', pick);
  const said = await K.slide(k);
  await K.closeSheet(k);
  return said;
};

const DECISIONS = [
  { d: 'D-4', name: 'At the counter #0580', row: '#0580', how: 'pill', said: /Approve 13,000/,
    allow: ['saved_quotes[580]', ...LOGS],
    rows: [['#0580 line approved at 13,000 and the gate lets it go to Packing', (ch) => item(ch, 580, 0).priceReview && item(ch, 580, 0).priceReview.state === 'approved' && item(ch, 580, 0).priceReview.price === 13000 && at(ch, 'saved_quotes', 580).row.status === 'preparing']],
    push: [{ to: U.grace, kind: 'price.decided', words: /approved your price.*Sell it/s }], log: ['price.approve'] },
  { d: 'D-7', name: 'Not paid yet · on credit? #0574', row: '#0574', how: 'pill', said: /Load it/,
    allow: ['customers[C005]', 'saved_quotes[574]', ...LOGS],
    rows: [['Ggaba limit on a rung ≥ 500,000 (it covers their other unbilled orders too, Kevin 24 Dec) · 14 d; #0574 creditCheck release and creditAsk answered credit', (ch) => {
      const c = at(ch, 'customers', 'C005'), p = payload(ch, 574);
      return c && Number(c.row.credit_limit) >= 500000 && c.row.terms_days === 14 && p.creditCheck && p.creditCheck.decision === 'release' && p.creditAsk && p.creditAsk.answer && p.creditAsk.answer.decision === 'credit';
    }]],
    push: [{ to: U.musa, words: /On credit · load it/ }, { to: U.faith, kind: 'credit.decided', words: /On credit/ }, { to: U.faith, kind: 'customer.changed', words: /limit [\d,]+, 14 days/ }],
    log: ['credit.set', 'credit.release'] },
  { d: 'D-9', name: "Can't bill itself · Only 567 #0568", row: '#0568', how: 'pill', said: /Bill it · 750/,
    allow: ['saved_quotes[568]', ...STOCK, ...LOGS],
    rows: [['#0568 invoiced, the washers off the shelf', (ch) => at(ch, 'saved_quotes', 568).row.invoiced === true && !!at(ch, 'stock', 'P-WSH')]],
    push: [{ none: U.brian, why: 'paid already: a paid bill tells nobody (0231)' }], log: ['invoice.make'] },
  { d: 'D-16', name: 'Damaged · 2 items', row: 'Damaged', how: slideOn('Damaged'), said: /Write off · 114,000/,
    allow: ['stock_reports', ...STOCK, ...LOGS],
    rows: [['both reports written off; Cement −3, Padlock −1', (ch) => ch.filter((c) => c.table === 'stock_reports' && c.row.status === 'written_off').length === 2
      && at(ch, 'stock', 'P-CEM').was.qty - at(ch, 'stock', 'P-CEM').row.qty === 3 && at(ch, 'stock', 'P-PAD').was.qty - at(ch, 'stock', 'P-PAD').row.qty === 1]],
    push: [{ to: U.musa, kind: 'stock.report.decided', words: /^Written off · 3 Cement/ }, { to: U.musa, kind: 'stock.report.decided', words: /^Written off · 1 Padlock/ }], log: ['stock.writeoff'] },
  { d: 'D-22', name: 'Peter asks: fewer #0560', row: '#0560', how: 'pill', said: /Agree/,
    allow: ['saved_quotes[560]', 'decision_log'],
    rows: [['#0560 cement 20 → 12, agentChange agreed', (ch) => Number(item(ch, 560, 0).qty) === 12 && payload(ch, 560).agentChange.state === 'agreed']],
    push: [], log: ['agent.change'] },
  { d: 'D-1', name: "Under the shop's price #0552", row: '#0552', how: 'pill', said: /Approve 40,000/,
    allow: ['saved_quotes[552]', ...LOGS],
    rows: [['#0552 approved at 40,000, to Packing', (ch) => item(ch, 552, 0).priceReview.state === 'approved' && item(ch, 552, 0).priceReview.price === 40000 && at(ch, 'saved_quotes', 552).row.status === 'preparing']],
    push: [{ to: U.grace, kind: 'price.decided', words: /approved your price/ }], log: ['price.approve'] },
  { d: 'D-5', name: 'On credit? #0554 Nansana (old bill)', row: '#0554', how: 'pill', said: /Allow credit · 433,500/,
    allow: ['saved_quotes[554]', ...LOGS],
    rows: [['#0554 creditCheck release, to Packing', (ch) => payload(ch, 554).creditCheck.decision === 'release' && at(ch, 'saved_quotes', 554).row.status === 'preparing']],
    push: [{ to: U.grace, kind: 'credit.decided', words: /On credit/ }], log: ['credit.release'] },
  { d: 'D-2', name: 'Price coming #0562 (no cost)', offline: true,
    day: 'D-2 no cost', row: '#0562', how: null, said: /Ask Denis/,
    allow: ['saved_quotes[562]'],
    rows: [['#0562 costAsked by Ruth, nothing else on it', (ch) => { const c = at(ch, 'saved_quotes', 562); return c && c.cols.join() === 'payload.costAsked' && c.row.payload.costAsked.by === U.ruth; }]],
    push: [{ none: U.denis, why: 'spec §5 Q12: Ask Denis pushes no one' }], log: [] },
  { d: 'D-5', name: 'On credit? #0564 Kyaligonza (over the limit)', row: '#0564', how: 'pill', said: /Allow credit · 969,000/,
    allow: ['saved_quotes[564]', ...LOGS],
    rows: [['#0564 creditCheck release, to Packing', (ch) => payload(ch, 564).creditCheck.decision === 'release' && at(ch, 'saved_quotes', 564).row.status === 'preparing']],
    push: [{ to: U.brian, kind: 'credit.decided', words: /On credit/ }], log: ['credit.release'] },
  { d: 'D-10', name: 'A line at 0 #0566', row: '#0566', said: /Give it away · Goodwill/,
    how: sheet(async (k) => { await K.openRow(k, '#0566'); await K.pick(k, '.mg-af-why [role=radio]', 'Goodwill'); return K.dockTap(k); }),
    allow: ['saved_quotes[566]', 'decision_log'],
    rows: [['#0566 line 1 givenAway Goodwill, not billed', (ch) => item(ch, 566, 1).givenAway && item(ch, 566, 1).givenAway.why === 'Goodwill' && !at(ch, 'saved_quotes', 566).row.invoiced]],
    push: [{ none: U.brian, why: 'given away pushes only through the bill (order.invoiced)' }], log: ['price.approve'] },
  { d: 'D-6', name: 'On credit? #0570 Mukono (no limit)', row: '#0570', how: 'pill', said: /Allow credit · 229,500/,
    allow: ['customers[C003]', 'saved_quotes[570]', ...LOGS],
    rows: [['Mukono limit 500,000 · 14 d; #0570 release, to Packing', (ch) => Number(at(ch, 'customers', 'C003').row.credit_limit) === 500000 && payload(ch, 570).creditCheck.decision === 'release' && at(ch, 'saved_quotes', 570).row.status === 'preparing']],
    push: [{ to: U.faith, kind: 'credit.decided', words: /On credit/ }, { to: U.faith, kind: 'customer.changed', words: /limit 500,000, 14 days/ }], log: ['credit.set', 'credit.release'] },
  { d: 'D-3', name: 'Price up #0572 PVC', row: '#0572', how: 'pill', said: /Use 45,000/,
    allow: ['saved_quotes[572]', ...LOGS],
    rows: [['#0572 sellPrice 35,000 → 45,000, priceReview changed', (ch) => item(ch, 572, 0).sellPrice === 45000 && item(ch, 572, 0).priceReview.state === 'changed' && item(ch, 572, 0).priceReview.was === 35000]],
    push: [{ to: U.faith, words: /Ruth set a new price/ }], log: ['price.approve'] },
  { d: 'D-20', day: 'D-19 with money', name: 'Cancel asked #0558 (paid 50,000)', row: '#0558', how: slideOn('#0558', 'Refund'), said: /Cancel/,
    // Paid, so Sales cannot cancel it alone (0218): the money is a refund Accounts gives.
    allow: ['cancel_asks', 'refunds_due', 'saved_quotes[558]', ...LOGS],
    rows: [['the 50,000 waits for Accounts as a refund, no cash moved', (ch) => { const t = ch.find((c) => c.table === 'refunds_due' && c.op === 'insert'); return t && Number(t.row.amount) === 50000 && !t.row.paid_at && !ch.some((c) => c.table === 'cash_txns'); }],
      ['cancel ask accepted; #0558 cancelled and voided', (ch) => ch.some((c) => c.table === 'cancel_asks' && c.row.status === 'accepted') && at(ch, 'saved_quotes', 558).row.status === 'cancelled' && at(ch, 'saved_quotes', 558).row.voided === true]],
    push: [{ to: U.grace, words: /Cancelled · #0558/ }, { to: 'payment.edit', words: /Refund 50,000/ }], log: ['order.cancel'] },
  { d: 'D-24', name: 'A carton for the shelf?', row: 'carton', how: 'pill', said: /OK for the shelf · 285,000/,
    allow: ['restock_buys', ...LOGS],
    rows: [['the carton held → planned', (ch) => { const r = ch.filter((c) => c.table === 'restock_buys'); return r.length === 1 && r[0].was.status === 'held' && r[0].row.status === 'planned'; }]],
    push: [{ to: 'buy.restock', words: /Shelf part OK/ }], log: ['restock.hold'] },
  { d: 'D-12', name: 'Packed short #0556', row: '#0556', how: 'pill', said: /Bill what went · 1,583,550/,
    allow: ['saved_quotes[556]', ...LOGS],
    rows: [['#0556 ridges 10 → 6, pickSettle went', (ch) => Number(item(ch, 556, 1).qty) === 6 && payload(ch, 556).pickSettle.pick === 'went']],
    push: [{ to: U.musa, words: /bill what went/i }, { to: U.grace, words: /bill what went/i }], log: ['pick.settle'] },
  { d: 'D-13', name: "Musa's check-in differs", row: 'check-in', how: 'pill', said: /Take the check-in · −28,000/,
    allow: ['collection_trips[TR-1009]', 'buyer_handoffs', ...LOGS],
    rows: [["TR-1009's difference accepted; Denis's note done", (ch) => !!at(ch, 'collection_trips', 'TR-1009').row.difference_accepted_at && ch.some((c) => c.table === 'buyer_handoffs' && c.row.status === 'done')]],
    push: [{ to: U.musa, words: /Ruth took Musa's check-in/ }, { to: U.denis, words: /Ruth took Musa's check-in/ }], log: ['trip.difference'] },
  { d: 'D-15', name: 'Not on the list · keep it?', row: 'Not on the list', how: 'pill', said: /Keep it · 7,500/,
    allow: ['store_asks', ...STOCK, ...LOGS],
    rows: [['the extra accepted and its 5 packs on the shelf, once (W17, 0184 §13)', (ch) => {
      const a = ch.find((c) => c.table === 'store_asks'), st = at(ch, 'stock', 'P-PLG');
      return a && a.row.status === 'accepted' && a.row.payload && a.row.payload.shelved && st && st.row.qty - st.was.qty === 5;
    }]],
    push: [{ to: U.musa, words: /keep it/i }], log: ['trip.difference'] },
  { d: 'D-17', name: 'A count to check · Aisle B', row: 'Aisle B', how: slideOn('Aisle B'), said: /Take the count/,
    allow: ['stock_counts', ...STOCK, ...LOGS],
    rows: [['the count accepted; Nails −1, Hinges +3 (the count\'s differences)', (ch) => ch.some((c) => c.table === 'stock_counts' && c.row.status === 'accepted')
      && at(ch, 'stock', 'P-NL4').row.qty - at(ch, 'stock', 'P-NL4').was.qty === -1 && at(ch, 'stock', 'P-HNG').row.qty - at(ch, 'stock', 'P-HNG').was.qty === 3]],
    push: [{ to: U.musa, kind: 'stock.count.decided', words: /Count taken · Aisle B/ }],
    log: ['stock.correct'] },
  { d: 'D-18', name: 'Return asked #0540 Kato', row: '#0540', how: slideOn('#0540'), said: /Raise credit note · 216,750/,
    allow: ['saved_quotes[540]', 'customers[C001]', 'customer_debt_log', 'invoice_asks', ...STOCK, ...LOGS],
    rows: [['#0540 credit note 216,750 (212,500 + the 2% credit charge 4,250; Kevin, 24 Dec 2026); Kato owes 1,269,500 → 1,052,750; 5 cement back', (ch) => (payload(ch, 540).creditNotes || []).length === 1
      && Number((payload(ch, 540).creditNotes || [])[0].amount) === 216750 && Number(at(ch, 'customers', 'C001').row.debt) === 1052750 && at(ch, 'stock', 'P-CEM').row.qty - at(ch, 'stock', 'P-CEM').was.qty === 5]],
    push: [{ to: U.musa, kind: 'invoice.ask.decided', words: /Credit note raised · #0540/ },
      { to: U.grace, words: /Return taken · Kato · #0540/ }], log: ['credit_note.raise'] },
  { d: 'D-19', day: 'D-19 with money', name: 'Void asked #0548 Ggaba (paid 103,750)', row: '#0548', how: slideOn('#0548', 'Refund'), said: /Void the bill · 103,750/,
    // 0197: the refund waits in refunds_due until Accounts gives it; no money leaves with the void.
    allow: ['saved_quotes[548]', 'refunds_due', 'invoice_asks', ...STOCK, ...LOGS],
    rows: [['#0548 voided, refund 103,750 waits for Accounts, no cash moved, goods back', (ch) => {
      const p = payload(ch, 548), t = ch.find((c) => c.table === 'refunds_due' && c.op === 'insert');
      return at(ch, 'saved_quotes', 548).row.voided === true && p.voidMoney && p.voidMoney.choice === 'refund' && t && Number(t.row.amount) === 103750 && t.row.why === 'voided' && !t.row.paid_at && !ch.some((c) => c.table === 'cash_txns');
    }]],
    push: [{ to: 'payment.edit', words: /Refund 103,750/ }, { noTask: 'invoice.send', why: 'the refund tells Accounts, once (0233)' }, { to: U.faith, words: /Voided · #0548/ }], log: ['invoice.void'] },
  // D-32 (0184 §12, Kevin 24 Dec 2026): Esther's credit-limit ask for Ggaba. Answered after the Undo and the race,
  // which use the hold D-3 leaves on #0572 (a 3M limit lifts it).
  { d: 'D-32', name: 'Credit asked · Ggaba 3,000,000', late: true, row: 'Credit · Ggaba', said: /Limit 3M · 14 d/,
    how: 'pill',
    allow: ['customers[C005]', 'customer_asks', 'saved_quotes[572]', ...LOGS],
    rows: [['Ggaba limit 3,000,000 · 14 d; the ask accepted', (ch) => { const c = at(ch, 'customers', 'C005'), a = ch.find((x) => x.table === 'customer_asks');
      return c && Number(c.row.credit_limit) === 3000000 && c.row.terms_days === 14 && a && a.row.status === 'accepted'; }]],
    push: [{ to: U.esther, words: /Limit 3,000,000 · 14 days/ }], log: ['credit.set'] },
];

/** The checks of one decision on its diff: [{ ok, m, known? }]. */
function judge(x, ch, said) {
  const out = [], add = (ok, m, known) => out.push({ ok: !!ok, m: `${x.d} ${x.name}: ${m}`, known });
  add(x.said.test(said || ''), `answered "${(said || '').split('.')[0]}"`);
  const strays = ch.filter((c) => !x.allow.some((a) => {
    const m = /^([a-z_]+)(?:\[(.+)\])?$/.exec(a);
    return m[1] === c.table && (!m[2] || String(c.key).split('|').pop() === m[2]);
  }));
  add(!strays.length, 'nothing else moved' + (strays.length ? ` (also: ${strays.map((c) => `${c.op} ${c.table}[${c.key}]`).join('; ')})` : ''));
  for (const [what, ok] of x.rows) { let v = false; try { v = ok(ch); } catch (_e) { v = false; } add(v, what); }
  const pushes = ch.filter((c) => c.table === 'push_outbox' && c.op === 'insert').map((c) => c.row);
  for (const p of x.push) {
    if (p.noTask) { add(!pushes.some((r) => r.to_task === p.noTask), `no push to ${p.noTask} (${p.why})`); continue; }
    if (p.none) { add(!pushes.some((r) => r.to_user === p.none), `no push to ${who(p.none)} (${p.why})`); continue; }
    const hit = pushes.filter((r) => (r.to_user === p.to || r.to_task === p.to) && (!p.kind || r.kind === p.kind));
    add(hit.some((r) => p.words.test(`${r.title} ${r.body}`)), `push to ${who(p.to)} says ${p.words}` + (hit.length ? ` (it says "${hit.map((r) => r.title).join('" / "')}")` : ' (none sent)'), p.known);
  }
  const logs = ch.filter((c) => c.table === 'decision_log' && c.op === 'insert').map((c) => c.row);
  if (!x.log.length) add(!logs.length, 'no owner\'s log line (none in the spec)');
  for (const t of x.log) add(logs.some((r) => r.task === t && r.by === U.ruth), `owner's log line ${t} by Ruth`);
  return out;
}

/**
 * day.md "Every decision, the new path", column "From the app: before → after": the new figure (the first bold
 * number) by D, and a variant named in brackets ("(with money 6 → 3)" → 'D-19 with money'). The figure counts
 * the tap that opens the app; the test starts on Today, so a decision may take the figure less 1.
 */
function dayTaps(md) {
  const out = {};
  const sec = md.split('## Every decision, the new path')[1].split('\n## ')[0];
  for (const line of sec.split('\n')) {
    const m = /^\| (D-\d+)\b/.exec(line);
    if (!m) continue;
    const cell = line.split('|').slice(1, -1).pop();
    const n = /\*\*(\d+)\*\*/.exec(cell);
    if (n) out[m[1]] = +n[1];
    const money = /with money \d+ → (\d+)/.exec(cell);
    if (money) out[`${m[1]} with money`] = +money[1];
    const nocost = /no cost \d+ → (\d+)/.exec(cell);
    if (nocost) out[`${m[1]} no cost`] = +nocost[1];
  }
  return out;
}

const who = (id) => Object.keys(U).find((n) => U[n] === id) || id;

module.exports = { DECISIONS, judge, at, payload, dayTaps };
