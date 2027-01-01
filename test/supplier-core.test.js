'use strict';
// This test reads the built supplier.html (switched 2026-12-29).
/*
 * The Supplier app's core (docs/spec/04-screens-supplier-data.md): the rules, the 10-second hold and the outbox, the
 * sample day against the canvas's own figures (docs/canvas/supplier-agent/tools/day.py), its pushes, and S2: nothing
 * of a customer, an order, an agent, a selling price or another supplier can reach it.
 */
const fs = require('fs'), path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const C = (f) => require(path.join(ROOT, 'src/core', f));
const R = C('supplier/rules.ts'), { ahead } = C('supplier/ahead.ts'), { Answers } = C('supplier/hold.ts');
const { supplierDemo, STATES, PHONES } = C('supplier/demo/index.ts'), F = C('supplier/demo/facts.ts');
const { memoryStore } = C('outbox.ts'), { Held } = C('held.ts'), { inviteCode, portalUrl } = C('supplier/portal.ts');
const P = require(path.join(ROOT, 'src/apps/supplier/shell/pushes.ts')), { ROUTES, route } = require(path.join(ROOT, 'src/apps/supplier/shell/routes.ts'));

const t = createReporter('Supplier core');
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); t.check(x === y, x === y ? m : `${m}: got ${x}, want ${y}`); };
const demo = (state, more = '') => supplierDemo(`?demo&state=${state}${more}`, { instant: true });
const sleep = (n) => new Promise((r) => { setTimeout(r, n); });
const HOLD = 30;

(async () => {
  const of = async (s) => demo(s).day();

  /* ---- an ask: its words and its money ---- */
  {
    const a = (await of('ask')).ask, d = R.askDrafts(a), [g, r] = a.lines.map((l) => l.item.id);
    eq([R.askGo(a, d).words, R.askTotal(a), R.answerTotal(a, d)], ['Yes · all 2', 2520000, 2520000], 'all Yes');
    const np = { ...d, [r]: { ...d[r], price: 27000 } };
    eq([R.askGo(a, np).words, R.answerTotal(a, np)], ['1 Yes · 1 New price', 2550000], 'one new price');
    const out = { ...d, [r]: { ...d[r], out: true } };
    eq([R.askGo(a, out).words, R.answerTotal(a, out)], ['1 Yes · 1 Out', 2280000], 'Out counts nothing');
    const short = { ...d, [g]: { ...d[g], have: 40 } };
    eq([R.askGo(a, short).words, R.answerTotal(a, short)], ['1 Short · 1 Yes', 1760000], 'Short counts what they have');
    const both = { ...d, [g]: { ...d[g], have: 40, price: 39000 } };
    eq([R.askGo(a, both).words, R.askWords(a, both)[0], R.answerTotal(a, both), R.askGo({ ...a, lines: a.lines.slice(0, 1) }, both).words], ['1 Short + new price · 1 Yes', 'Short', 1800000, 'Short · 40 of 60 · 39,000'], 'fewer at a new price says both');
    const three = { ...a, lines: [...a.lines, { ...a.lines[1], item: { ...a.lines[1].item, id: 'x3' } }] };
    eq(R.askGo(three, { ...both, [r]: { ...d[r], price: 27000 }, x3: { ...d[r], out: true } }).words, '1 Short · 1 New price · 1 Out', 'never longer than the slide');
    const nr = await of('coming'), say0 = (n) => ahead(nr, R.readySay(nr.pickup, { [nr.pickup.lines[0].item.id]: n }), Date.parse(nr.now)).pickup, p0 = say0(0);
    eq([R.noneReady(nr.pickup), R.noneReady(p0), R.noneReady(say0(1)), R.noneReady({ ...p0, steps: { ...p0.steps, collected: p0.steps.ready } })], [false, true, false, false], 'none ready ends it, unless it was collected all the same');
    eq(R.askGo(a, { ...d, [r]: { ...d[r], price: null } }), { words: 'Type the price', ok: false }, 'a rubbed-out price waits');
    eq(R.answerSay(a, out).lines, [{ itemId: g, have: 60, price: 38000 }, { itemId: r, have: 0, price: 24000 }], 'Out goes as have 0');
    const day = await of('ask');
    eq([R.names(R.hears(day, R.answerSay(a, d))), R.names(R.hears(day, R.answerSay(a, np)))], ['Denis', 'Denis, Moses'], 'Moses hears a new price too');
    eq([R.hasIt('Denis'), R.hasIt('Denis, Moses')], ['Denis has it', 'Denis, Moses have it'], 'who has it');
    const done = { ...a, answered: { at: a.at, canChange: true, lines: R.answerSay(a, out).lines } }, dd = R.askDrafts(done);
    eq(R.askGo(done, dd), { words: 'Nothing changed', ok: false }, 'the same answer again is not sent');
    eq([R.askGo(done, d).words, R.askGo(done, { ...dd, [g]: { ...dd[g], have: 40 } }).words, R.askGo(done, { ...dd, [g]: { ...dd[g], price: 39000 } }).ok], ['Yes · all 2', '1 Short · 1 Out', true], 'a changed one is');
    const one = { ...a, lines: a.lines.slice(0, 1) };
    eq(R.askGo(one, d).words, 'Yes · 60', 'one line says how many');
  }

  /* ---- prices ---- */
  {
    const day = await of('prices'), a = day.priceAsk, d = R.priceDrafts(a), g = String(a.lines[1].priceId);
    eq([R.pricesGo(a, d).words, R.pricesGo(a, { ...d, [g]: { ...d[g], price: 43000 } }).words], ['All same · 3', '2 Same · 1 New price'], 'the check');
    const p = { price: 18000 };
    eq([R.priceGo(p, 18000).ok, R.priceGo(p, 19000).words, R.priceGo(p, 17500, 20).words, R.priceGo(p, 18000, 20).ok], [false, 'New price · 19,000', 'New price · 17,500 from 20', false], 'their own price');
    eq([R.priceGo(p, 17500, 1), R.priceGo(p, 17500, 0).words, R.priceGo(p, 17500, 2).ok], [{ words: 'Type how many', ok: false }, 'Type how many', true], 'cheaper from two up, never from 1');
    const ls = await of('list'), row = ls.prices.find((x) => x.item.name === 'Flashing 2.4 m'), up = ahead(ls, { kind: 'price', priceId: row.priceId, price: 19000 }, 0), w = R.waitingPrice(up, row);
    eq([R.waitingPrice(ls, row), w.price, R.priceGo(row, 19000, null, w).words, R.priceGo(row, 20000, null, w).ok, R.priceGo(row, 17500, 20, w).ok], [null, 19000, 'Nothing changed', true, true], 'a price already with Moses is not sent twice');
    eq([R.balanceOf('Telagon Holdings'), R.balanceOf('James Hardware')], ['Telagon’s Balance', 'James’ Balance'], 'what the shop has to pay them, in Kevin’s words');
    eq([R.offerGo('', 0, null, '').words, R.offerGo('', 1, null, '').words, R.offerGo('Flashing 3 m', 0, null, '').words, R.offerGo('Flashing 3 m', 1, 'Price for 1 what?', '').words, R.offerGo('Flashing 3 m', 1, null, '21,000 a pc').words, R.itemGo({ price: null, out: false }).words, R.itemGo({ price: 28000, out: false }).words], ['Name and price', 'What is it?', 'Type the price', 'Price for 1 what?', 'Offer · 21,000 a pc', 'Price or Out?', 'New price · 28,000'], 'an offer, an item');
    const l = await of('list'), rows = R.priceList(l);
    eq([R.priceCounts(l), rows[0].item.name, rows[1].item.name, rows[2].item.name], [{ all: 32, have: 31, out: 1 }, 'Valley gutter 2.4 m', 'Gutter 4 in', 'Flashing 2.4 m'], 'saved, then Out, then the oldest');
  }

  /* ---- the pickup, days, who a question goes to ---- */
  {
    const day = await of('coming'), p = day.pickup, id = p.lines[0].item.id;
    eq([R.readyGo(p, { [id]: 56 }).words, R.readyGo(p, { [id]: 60 }).words, R.readyGo(p, { [id]: 0 }).words], ['Ready · 56 of 60', 'Ready · 60', 'Out'], 'Ready');
    eq([56, 60, 0].map((n) => R.readySlide(p, { [id]: n }).words), ['Ready, 56 of 60', 'It is ready', 'I have none'], 'the same on the order page');
    {
      const a = (await of('ask')).ask, d = R.askDrafts(a), [g, r] = a.lines.map((l) => l.item.id), set = (x) => R.orderGo(a, { ...d, ...x }).words, out = (k) => ({ [k]: { ...d[k], out: true } });
      eq([set({}), set({ [r]: { ...d[r], have: 6 } }), set({ [r]: { ...d[r], price: 27000 } }), set(out(r)), set({ ...out(r), ...out(g) }), set({ ...out(r), [g]: { ...d[g], have: 50 } }), set({ [r]: { ...d[r], price: null } })],
        ['Yes, I have all, same price', 'Yes, with 6 pcs', 'Yes, at a new price', 'Yes, without one', 'I have none', 'Yes, with changes', 'Type the price'], 'the order page says the answer in the supplier’s words (Kevin, 1 Jan 2027)');
      eq([P.pushRoute({ kind: 'supplier.ask' }, await of('ask')).id, P.pushRoute({ kind: 'supplier.ask' }, await of('clear')).id], ['today/ask', 'today'], 'a push about an order opens the order, or Today once it is gone');
    }
    eq([R.dueIn('2026-10-24', '2026-10-17').words, R.dueIn('2026-10-24', '2026-10-24').words, R.dueIn('2026-10-24', '2026-10-25')], ['in 7 days', 'today', { words: 'late 1 day', late: true }], 'days to pay day');
    eq(['pickup', 'bill', 'left'].map((x) => R.questionTo(day, x, '').name), ['Denis', 'Esther', 'Esther'], 'goods to the Buyer, books to Accounts');
    const m = await of('money');
    eq([R.questionTo(m, 'payment', 'pay-cash').name, R.questionTo(m, 'payment', 'pay-2191').name], ['Denis', 'Esther'], 'cash at the stall is the Buyer’s');
    eq([R.maskPhone('0700000018'), R.maskPhone(F.PHONE_MASKED)], ['+256 7•• ••• •18', '+256 7•• ••• •18'], 'their number is hidden');
  }

  /* ---- the sample day is the canvas's ---- */
  {
    const py = read('docs/canvas/supplier-agent/tools/day.py').replace(/_/g, '');
    const has = (n) => py.includes(String(n)) || py.includes(n.toLocaleString('en-US'));
    [38000, 24000, 27000, 28000, 43000, 1900000, 1140000, ...F.MONTHS.map((x) => x[1])].forEach((n) => t.check(has(n), `day.py has ${n}`));
    eq(PHONES.length, 15, '15 phones');
    eq(PHONES.map((k) => STATES[k].board), [1, 2, 3, 4, 5, 6, 7].map((n) => `Today ${n}`).concat([1, 2, 3, 4].map((n) => `Prices ${n}`), [1, 2, 3, 4].map((n) => `Money ${n}`)), 'in the boards’ order');
    for (const [k, s] of Object.entries(STATES)) {
      const d = await of(k), m = d.money, open = m.bills.reduce((n, b) => n + b.balance, 0);
      t.check(d.owed.total === open + (m.left ? m.left.due : 0), `${k}: owed is its bills and goods left`);
      m.bills.forEach((b) => t.check(b.total === b.lines.reduce((n, l) => n + l.qty * l.price, -(b.takenOff ? b.takenOff.amount : 0)), `${k}: bill ${b.no} is its lines, less what was taken off`));
      if (m.left) t.check(m.left.due === m.left.items.reduce((n, l) => n + l.sold * l.price, 0), `${k}: goods left is what was sold`);
      const oct = m.months.find((x) => x.month === '2026-10');
      if (oct) t.check(oct.amount === m.paid.filter((x) => x.day.startsWith('2026-10')).reduce((n, x) => n + x.amount, 0), `${k}: October is its payments`);
      if (s.opens) t.check(!!route(s.opens.id), `${k}: opens a page there is`);
    }
    eq([(await of('money')).owed, (await of('left')).owed.total, (await of('taken')).owed.total, (await of('paid')).owed.total, (await of('corrected')).owed.total],
      [{ total: 2660000, late: 0, next: { day: '2026-10-24', amount: 2660000 } }, 380000, 420000, 0, 2736000], 'owed, state by state');
    eq((await of('money')).money.months.at(-1).amount, 4028000, 'October so far');
    eq([(await of('late')).money.bills[0].lateDays, R.badges(await of('ask')), R.badges(await of('prices')), (await of('clear')).waiting.length], [3, { today: 1, prices: 0, money: 0 }, { today: 0, prices: 1, money: 0 }, 2], 'late, the badges, what waits');
  }

  /* ---- S2: what may never be there ---- */
  {
    const code = ['types.ts', 'source.ts', ...fs.readdirSync(path.join(ROOT, 'src/core/supplier/demo')).map((f) => 'demo/' + f)].map((f) => read('src/core/supplier/' + f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')).join('\n');
    eq(code.match(/customer|client|order_?(?:no|number|id)|agent|sell|markup|margin|profit|cost|cogs/gi), null, 'no customer, order number, agent, selling price or margin in the types or the demo');
    for (const k of Object.keys(STATES)) t.check(!/#0\d{3}|\+?256\d|\b07\d{8}/.test(JSON.stringify(await of(k))), `${k}: no order number and no phone number`);
  }

  /* ---- Undo, sending, offline ---- */
  const rig = async (more, o = {}) => {
    const src = demo('ask', more), day = await src.day(), log = [], sent = [];
    const a = new Answers({ send: o.send || ((s) => src.say(s)), store: o.store || memoryStore(), left: o.left || null, now: src.now, held: new Held(HOLD) });
    a.onChange((l) => log.push(l.map((x) => x.state).join('+'))); a.onSent((d, s) => sent.push([d, s]));
    return { src, a, log, sent, yes: () => a.say(R.answerSay(day.ask, R.askDrafts(day.ask)), 'Yes · all 2', 'Denis') };
  };
  {
    const x = await rig('');
    const k = x.yes();
    eq([x.a.list[0].state, x.a.unsent, x.src.got.size], ['held', true, 0], 'held: the server has nothing');
    t.check(x.a.undo(k), 'Undo while held');
    await sleep(HOLD * 3);
    eq([x.src.got.size, x.a.list.length], [0, 0], 'undone reaches nobody');
    const k2 = x.yes();
    await sleep(HOLD * 3);
    eq([x.src.got.get(k2), x.a.unsent, x.sent.length, !!x.sent[0][0].ask.answered], [1, false, 1, true], 'after the hold it goes, once, and the day comes back');
    t.check(!x.a.undo(k2), 'no Undo once it is there');
  }
  {
    const x = await rig('');
    x.yes(); await x.a.leave();
    eq([x.src.got.size, x.a.unsent], [1, false], 'leaving the app sends it at once');
    x.yes(); x.a.say({ kind: 'stock', priceId: 4, out: true }, 'Out · Flashing 2.4 m', 'Moses');
    await sleep(5);
    eq([x.src.got.size, x.a.list.map((y) => y.state)], [2, ['held']], 'a second answer sends the first');
    x.a.undo(x.a.list[0].key);
  }
  {
    const store = memoryStore(), x = await rig('&offline=1', { store }), k = x.yes();
    await sleep(HOLD * 3);
    eq([x.a.list.map((y) => y.state), x.a.unsent], [['kept'], true], 'no signal: kept, and signing out waits');
    const y = await rig('', { store });
    await y.a.start();
    eq([y.src.got.get(k), y.a.unsent, y.sent.length], [1, false, 1], 'the next open sends it with the same key');
    // Kept, then not asked any more once there is signal: known for good, past a reload too.
    const store2 = memoryStore(), g = await rig('&offline=1', { store: store2 }); g.yes(); await sleep(HOLD * 3);
    const gone = () => Promise.reject(Object.assign(new Error('Denis has set off'), { kind: 'refused', code: 'moved' }));
    const h = await rig('', { store: store2, send: gone }); await h.a.start(); await sleep(5);
    const h2 = await rig('', { store: store2, send: gone }); await h2.a.start();
    eq([h.a.list.map((x) => [x.state, x.code]), h2.a.list.map((x) => [x.state, x.code]), h.a.unsent], [[['refused', 'moved']], [['refused', 'moved']], false], 'kept, then refused for good: it never offers Try again');
    h.yes(); await sleep(5);
    eq(h.a.list.map((x) => x.state), ['held'], 'answering again takes its place');
    const z = await rig('&offline=1'), kz = z.yes();
    await sleep(HOLD * 3);
    z.a.undo(kz); await sleep(5);
    eq(z.a.unsent, false, 'Undo on one kept here');
  }
  {
    let bad = true;
    const keys = [], x = await rig('', { send: (s) => { keys.push(s.key); return bad ? Promise.reject(Object.assign(new Error('It did not go'), { kind: 'refused', code: '' })) : demo('ask').say(s); } });
    const k = x.yes();
    await sleep(HOLD * 3);
    eq([x.a.list[0].state, x.a.unsent], ['refused', true], 'a failure keeps the answer');
    bad = false; await x.a.retry(k);
    eq([keys, x.a.unsent], [[k, k], false], 'Try again uses the same key');
    const g = await rig('&refuse=gone'); g.yes(); await sleep(HOLD * 3);
    eq([g.a.list[0].code, g.a.list[0].why, g.a.unsent], ['gone', 'Denis does not need it now', false], 'not asked any more: its reason, and signing out does not wait');
    const l = await rig('', { send: () => Promise.reject(Object.assign(new Error('Sign in again'), { kind: 'signed-out', code: '', isDataError: true })) });
    l.yes(); await sleep(HOLD * 3);
    t.check(l.a.unsent, 'a login that ran out loses nothing');
  }

  /* ---- the day with it already said ---- */
  {
    const d = await of('ask'), was = JSON.stringify(d), a = d.ask, r = a.lines[1].item.id, np = { ...R.askDrafts(a), [r]: { have: 10, price: 27000, out: false } };
    const n = ahead(d, R.answerSay(a, np), Date.parse(d.now));
    eq([JSON.stringify(d) === was, n.waiting.map((w) => [w.with.name, w.was, w.price]), n.ask.lines[1].price, n.prices.find((p) => p.item.id === r).price], [true, [['Denis', 24000, 27000]], 24000, 24000], 'an answer changes no order and no price (S4)');
    const pr = await of('prices'), same = ahead(pr, R.pricesSay(pr.priceAsk, R.priceDrafts(pr.priceAsk)), Date.parse(pr.now));
    t.check(!same.priceAsk && pr.priceAsk.lines.every((l) => same.prices.find((p) => p.priceId === l.priceId).day === pr.today), 'All same dates the prices today');
    const q = ahead(await of('money'), { kind: 'question', about: 'bill', id: '2207', why: 'price' }, 0);
    eq([q.money.bills[0].question.with.name, q.money.bills[0].total], ['Esther', 2660000], 'a question changes no figure');
  }

  /* ---- who is who at the shop ---- */
  {
    const { peopleOf } = require(path.join(ROOT, 'src/apps/supplier/you/rules.ts')), team = (await of('clear')).team, see = (x) => peopleOf(x).map((p) => [p.who.name, p.jobs, p.does.map((y) => y[1]).join()]);
    eq(see(team), [['Denis', 'Buyer', 'Asks,Collects'], ['Moses', 'Sourcing', 'Prices'], ['Esther', 'Accounts', 'Pays']], 'who asks, who prices, who pays');
    eq(see({ ...team, Accounts: { name: 'The shop', job: 'Accounts' }, Sourcing: { name: 'The shop', job: 'Sourcing' } }), [['Denis', 'Buyer', 'Asks,Collects'], ['The shop', 'Sourcing · Accounts', 'Prices,Pays']], 'jobs nobody holds are the shop, once');
  }

  /* ---- what is set and not sent, past a reload ---- */
  {
    const D = require(path.join(ROOT, 'src/apps/supplier/shell/drafts.ts')), m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
    const set = { 'ask-1': { G28: { have: 40, price: 38000, out: false }, RC: { have: 10, price: null, out: false } } };
    D.writeDrafts(store, 'a', set);
    eq([D.readDrafts(store, 'a'), D.readDrafts(store, 'b'), D.readDrafts(null, 'a')], [set, {}, {}], 'kept for this login only');
    eq([D.onlyAsked(set, ['ask-1']) === set, D.onlyAsked(set, ['ask-2'])], [true, {}], 'an ask that changed starts clean');
    D.writeDrafts(store, 'a', {}); eq(m.size, 0, 'nothing set leaves nothing');
    m.set('ow_sup_drafts', '{"who":"a","set":{"x":{"i":{"have":"40"}}}}'); eq(D.readDrafts(store, 'a'), {}, 'a garbled one is nothing');
    m.set('ow_sup_drafts', '{oops'); eq(D.readDrafts(store, 'a'), {}, 'nor is a broken one');
  }

  /* ---- pushes, routes, the door ---- */
  {
    const ids = ROUTES.map((x) => x.id), kinds = ['supplier.ask', 'supplier.ask.changed', 'supplier.goes_back', 'supplier.pickup', 'supplier.collected', 'supplier.checked_in', 'supplier.prices.ask', 'supplier.item.ask', 'supplier.price.decided', 'supplier.bill', 'supplier.paid', 'supplier.question.decided'];
    t.check(new Set(ids).size === ids.length, 'every route once');
    const e = await of('empty');
    t.check(kinds.every((k) => P.PUSHES[k] && route(P.pushRoute({ kind: k, ref: 'x', id: '1' }, null).id) && route(P.pushRoute({ kind: k, ref: 'x', id: '1' }, e).id)), 'every push opens a page, even when its row is gone');
    eq([P.pushAnswer({ kind: 'supplier.ask', ref: 'ask-1', answer: 'yes' }, await of('ask')).words, P.pushAnswer({ kind: 'supplier.prices.ask', answer: 'same' }, await of('prices')).words, P.pushAnswer({ kind: 'supplier.pickup', answer: 'ready' }, await of('coming')).words], ['Yes · all 2', 'All same · 3', 'Ready · 60'], 'the three answer buttons say what the slide says');
    eq([P.pushAnswer({ kind: 'supplier.ask', ref: 'other', answer: 'yes' }, await of('ask')), P.pushAnswer({ kind: 'supplier.ask', answer: 'yes' }, await of('answered')), P.pushAnswer({ kind: 'supplier.pickup', answer: 'fewer' }, await of('coming'))], [null, null, null], 'changed, answered, or Fewer: the app opens instead');
    eq([P.pushAnswer({ kind: 'supplier.ask', says: 'Yes · all 3', answer: 'yes' }, await of('ask')), P.pushAnswer({ kind: 'supplier.prices.ask', says: 'All same', answer: 'same' }, await of('prices')).words], [null, 'All same · 3'], 'the button answers only what it said');
    const d = { kind: 'supplier.paid', id: 'pay-2207' };
    eq(JSON.parse(JSON.stringify(P.readPush(P.pushHash(d)))), d, 'a push as an address, and back');
    eq([inviteCode('#today'), inviteCode('#push=supplier.ask'), inviteCode('#abcDEF0123456789_-')], [null, null, 'abcDEF0123456789_-'], 'only a long code is an invite');
    t.check(/^https:\/\/[a-z]+\.functions\.supabase\.co\/supplier-portal$/.test(portalUrl('omni-ware.vercel.app', false)), 'one function, one address');
  }

  /* ---- sizes; the old page is left alone ---- */
  {
    const files = [], walk = (p) => fs.readdirSync(p, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(p, e.name)) : files.push(path.join(p, e.name))));
    walk(path.join(ROOT, 'src/core/supplier')); walk(path.join(ROOT, 'src/apps/supplier'));
    eq(files.filter((f) => fs.readFileSync(f, 'utf8').split('\n').length > 500).map((f) => path.basename(f)), [], 'no Supplier file is over 500 lines');
    eq(files.filter((f) => f.endsWith('.css') && /font-size:\s*(?:[0-9]|1[01])px/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f)), [], 'no text under 12 px');
    const page = read('supplier.html');
    t.check(!page.includes('Mukasa Hardware') && !page.includes('supabase-js'), 'the built page has no sample shop and loads no database client');
  }
  process.exit(t.done() ? 1 : 0);
})();
