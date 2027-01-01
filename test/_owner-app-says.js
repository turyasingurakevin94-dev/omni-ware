'use strict';
/* The app with 0203 in, part of test/owner-app-db.test.js: the first read, each thing the owner can say, an admin, a manager. */
const path = require('path');
const { ROOT } = require('./_extract');
const LINES = require('./_owner-app-kinds');

module.exports = async ({ t, same, S, WHO, uid, C, at, lit, theDay, open, ownerSupabase, later, now, NEW }) => {
  const R = C('owner/rules.ts'), W = C('owner/words.ts'), T = C('owner/tasks.ts'), { Says } = C('owner/hold.ts'), { Held } = C('held.ts'), { memoryStore } = C('outbox.ts');
  const L = require(path.join(ROOT, 'src/apps/owner/log/rules.ts')), TD = require(path.join(ROOT, 'src/apps/owner/today/rules.ts')), TM = require(path.join(ROOT, 'src/apps/owner/team/rules.ts'));
  const { toPay } = C('accounts/pay.ts'), { owingOf } = C('owing.ts'), { handOn } = C('accounts/hand.ts');
  const x = await open(NEW), { sb, root, j, log, pushes } = x, TODAY = '2026-10-17';
  await theDay(x);

  /* ==== 1. The first read ==== */
  sb.who.id = WHO.JOSEPH;
  const app = ownerSupabase(), me = await app.session();
  same([me.name, me.role, me.shopName], ['Joseph Mukasa', 'owner', 'Mukasa Hardware'], 'Joseph signs in, to the shop');
  let b = await app.books();
  const first = [...sb.asked];
  same(first.filter((q) => q.error).map((q) => `${q.what}: ${q.error.message}`), [], 'every table, column and function the first read asks for is there, and allowed');
  same(first.filter((q) => !q.what.startsWith('select ') && q.what !== 'rpc owner_log_days'), [], 'and it writes nothing');
  const bytes = first.reduce((s, q) => s + q.bytes, 0), top = [...first].sort((p, q) => q.bytes - p.bytes).slice(0, 4).map((q) => `${q.what} ${q.bytes}`);
  console.log(`info   - first load: ${first.length} requests, ${bytes} bytes (${top.join(', ')})`);
  t.check(first.length <= 36 && bytes < 200000, `the first load is ${first.length} requests, ${Math.round(bytes / 1024)} KB: no more than 36, on the sample shop under 200 KB`);
  same([b.ready, b.me, b.people.length], [true, b.people.find((p) => p.userId === WHO.JOSEPH).id, 13], 'the new log is in; Joseph and an admin, and eleven on the team');

  /* ==== 2. Its figures, and SQL's ==== */
  const figures = async (what) => {
    const t0 = now(), day = C('time.ts').dayOf(t0), pos = await j(`ow_cash_position('${S}', '${day}')`), ours = {}, theirs = {}, put = (k, a, z) => { ours[k] = a; theirs[k] = z; };
    const val = async (sql) => JSON.parse(await root(`select to_json((${sql}))`));
    put('in hand', R.moneySays(b, t0).hand, pos.cash.book + pos.momo.book + pos.bank.book);
    put('each account', handOn(b.money, day).book, { cash: pos.cash.book, momo: pos.momo.book, bank: pos.bank.book });
    put('owed', b.money.customers.reduce((s, c) => s + owingOf(b.money, c, day).owes, 0), await val('select sum(greatest(0, ow_customer_balance(shop_id, id))) from customers'));
    put('to pay by today', toPay(b.money, day).due.reduce((s, y) => s + y.amount, 0), await val(`select coalesce(sum((y ->> 'amount')::numeric), 0) from (select to_jsonb(d) as y from ow_pay_due('${S}', '${day}') d) q`));
    // ow_order_total is already less its credit notes; the app takes them off itself.
    put('sold this month', b.sales.sold, await val(`select coalesce(sum(case when invoiced and invoiced_at >= date_trunc('month', date '${day}') then ow_order_total(shop_id, payload, false) else 0 end), 0) from saved_quotes where not coalesce(voided, false)`));
    // What no salesperson sold: a salesperson's counter sale is theirs (LINEUP Ma-15).
    put('of it, the counter', b.sales.counter, await val(`select coalesce(sum(ow_order_total(shop_id, payload, false)), 0) from saved_quotes where invoiced and not coalesce(voided, false) and not exists (select 1 from shop_members m where m.shop_id = saved_quotes.shop_id and m.role = 'sales' and m.user_id::text = payload ->> 'takenBy') and invoiced_at >= date_trunc('month', date '${day}')`));
    put('stuck orders', R.ordersSay(b, t0).stuck, await val(`ow_orders_stuck('${S}')`));
    put('open orders', R.ordersSay(b, t0).open, await val(`select count(*) from saved_quotes where status in ('draft', 'awaiting_goods', 'preparing', 'pending_delivery') and not coalesce(voided, false)`));
    const days = await j(`owner_log_days('${S}', '${C('time.ts').addDays(day, -6)}', '${day}') -> 'days'`, WHO.JOSEPH), says = R.decidedSays(b, t0);
    put('decided and standing out', [says.n, says.out], [days[0].decided, days[0].standsOut]);
    put('the strip', b.log.days, days);
    put('wages', R.wages(b), await val(`select coalesce(sum(round(pay_rate * case pay_basis when 'weekly' then 30 / 7.0 when 'daily' then 30 else 1 end)), 0) from staff`));
    const p = await val('select presets from app_settings');
    put('the numbers', [b.numbers.prices, b.numbers.hold, b.numbers.markup && b.numbers.markup.wholesaleValue, b.numbers.summary], [p.priceReview.perDay, p.creditHold, p.defaultMarkup.wholesaleValue, p.digestHour ?? 19]);
    put('stage limits', b.limits, { checking: p.orderStageLimits.draft, buying: p.orderStageLimits.awaiting_goods, packing: p.orderStageLimits.preparing, road: p.orderStageLimits.pending_delivery });
    put('jobs switched off', b.off.map((o) => `${o.role} ${o.task}`).sort(), await val(`select coalesce(json_agg(role || ' ' || task order by role || ' ' || task), '[]') from shop_task_off`));
    put('jobs', b.tasks.length, await val('select count(*) from role_tasks'));
    const off = Object.keys(ours).filter((k) => sorted(ours[k]) !== sorted(theirs[k]));
    t.check(!off.length, `${what}: the app and SQL agree on ${Object.keys(ours).length} figures${off.map((k) => `\n         ${k}: ${JSON.stringify(ours[k])}, should be ${JSON.stringify(theirs[k])}`).join('')}`);
  };
  await figures('Saturday evening');
  same([R.moneySays(b, now()).word, R.lastClose(b.money).gap], ['5,000 short', -5000], 'the close is 5,000 short');
  same(b.sales.sellers.map((s) => [R.personOf(b, s.id).first, s.goal]).sort(), [['Brian', 33000000], ['Faith', null], ['Grace', null]], 'the sellers’ goals');

  /* ==== 3. Every kind of decision, in the app's own types ==== */
  const FIELDS = ['id', 'at', 'day', 'who', 'task', 'kind', 'word', 'title', 'ref', 'before', 'after', 'was', 'now', 'amount', 'note', 'why', 'score', 'step', 'instead', 'heard', 'answered', 'answers', 'lines'];
  const REF = ['table', 'id', 'order', 'orderNo', 'customer', 'product', 'supplier', 'day'];
  const text = (v) => typeof v === 'string' && v.length > 0, orNull = (v) => v === null || text(v), money = (v) => v === null || Number.isInteger(v);
  /** What is wrong with an act, against the row it came from. */
  const wrong = (a, r) => {
    const bad = [], is = (ok, f) => { if (!ok) bad.push(f); };
    is(FIELDS.every((f) => f in r), 'a field the database left out: ' + FIELDS.filter((f) => !(f in r)));
    is(FIELDS.every((f) => a[f] !== undefined) && Object.keys(a).length === FIELDS.length, 'its fields');
    is(text(a.id) && a.id === r.id && a.at === Date.parse(r.at) && a.day === r.day, 'id, at, day');
    is(text(a.who.name) && text(a.who.role) && (a.who.id === null) === (a.who.role === 'auto'), 'who');
    is(text(a.task) && a.kind === r.kind && text(a.word) && text(a.title) && a.title === r.title, 'word, title');
    is(REF.every((f) => a.ref[f] !== undefined) && (a.ref.order === null || Number.isInteger(a.ref.order)), 'ref');
    is(Object.keys(r.ref).every((f) => String(a.ref[f]) === String(r.ref[f])), 'ref lost ' + Object.keys(r.ref).filter((f) => String(a.ref[f]) !== String(r.ref[f])));
    is([a.was, a.now, a.note, a.instead].every(orNull) && a.was === r.was && a.now === r.now && a.note === r.note && a.instead === r.instead, 'was, now, note, instead');
    is(money(a.amount) && a.amount === r.amount, 'amount');
    is(a.why === null ? r.why === null : text(a.why.code) && text(a.why.words) && a.score > 0, 'why');
    is(a.step === r.step && (a.step === 'set') === (a.instead === null), 'step');
    is(a.heard.every((h) => text(h.id) && text(h.name)) && a.heard.length === r.heard.length, 'heard');
    is(a.lines.every((l) => text(l.id) && text(l.what) && (l.amount === null || Number.isFinite(l.amount))) && a.lines.length === r.lines.length, 'lines');
    is(a.answered === null || (text(a.answered.id) && a.answered.at > 0 && text(a.answered.by) && text(a.answered.now)), 'answered');
    // And every page can draw it.
    const f = R.figuresOf(a), said = [a.word, a.title, f.was, f.now, a.kind ? T.kindGroup(a.kind) : '', L.whoOf(b, a).name, L.plainName(a), L.figureHead(a), W.stepWords(a, null), R.shortTitle(a)];
    L.choiceOf(b, a); L.trail(b, a); L.goneOf(b, a); L.limitUse(b, a); L.priced(b, a); L.callFor(b, a); R.askBehind(b, a); R.sameThing(b, a);
    is(!said.some((s) => /undefined|NaN|\[object|null/.test(String(s === null ? '' : s))), 'words: ' + said.join(' | '));
    return bad;
  };
  const check = async (from, to, l, what) => {
    const raw = await j(`owner_log_days('${S}', '${from}', '${to}') -> 'acts'`, WHO.JOSEPH);
    same([raw.length, l.acts.flatMap((a, i) => wrong(a, raw[i]).map((w) => `${a.kind} ${a.word} · ${a.title}: ${w}`))], [l.acts.length, []], what);
  };
  await check('2026-10-11', TODAY, b.log, `the day’s ${b.log.acts.length} decisions are whole, as the app holds them`);
  at('09-20', '08:00');
  for (const [, who, ...line] of LINES) { later(3); await log(WHO[who], ...line); }
  later(3); await root(`insert into decision_log (shop_id, by_name, role, task, what, amount, ref, after) values ('${S}', 'The 24-hour run', 'auto', 'invoice.make', 'Billed INV-0546 for Mukono Roofing, 24 hours after delivery', 400000, '{"table": "saved_quotes", "id": 546}', '{"invoiced": true}')`);
  at('10-17', '18:35');
  const old = await app.log('2026-09-20', '2026-09-20');
  same([...new Set(old.acts.map((a) => a.kind))].sort((p, q) => p - q), Array.from({ length: 37 }, (_, i) => i + 1), 'all 37 kinds, read as an older day');
  same(old.acts.length, LINES.length + 1, 'one act for each line');
  await check('2026-09-20', '2026-09-20', old, 'and each is whole, with no field missing');
  same([old.days[0].decided, old.days[0].standsOut], [R.decided(old.acts).length, R.looks(old.acts).length], 'the day’s two figures are the app’s own count');
  await root(`delete from decision_log where at < '2026-10-01'`);

  /* ==== 4. What is said on the phone, done in the shop ==== */
  const quotes = (s) => String(s).replace(/’/g, '\''), done = new Set();
  /** The words of every job, and of every value, are the same on both phones. */
  const words = await root(`select json_object_agg(task, ow_task_word(task)) from (select distinct task from role_tasks) q`);
  same(Object.entries(JSON.parse(words)).filter(([k, w]) => quotes(T.taskOf(k).word) !== w).map(([k, w]) => `${k}: ${T.taskOf(k).word}, the push says ${w}`), [], 'every job has the same word on the switch and in the push');
  await pushes();
  let nth = 0;
  const lastLine = () => j(`select coalesce(json_agg(json_build_object('task', task, 'role', role, 'what', what, 'steps', steps_in) order by what), '[]') from decision_log where at = '${new Date(now()).toISOString()}'`);
  /** Say it through the app; then the push, the log, the row and the screen. `o.row`: [sql, want]; `o.screen`: [b => figure, want]. */
  async function says(what, s, o) {
    later(); done.add(s.do + (s.set ? ':' + s.set : ''));
    const promised = W.tells(b, s), key = `app-key-${nth += 1}`;
    try { await app.say({ ...s, key }); } catch (e) { t.check(false, `${what}: refused: ${e.message} (${e.code})`); return; }
    const got = await pushes(), lines = await lastLine();
    if (promised.how === 'bell') {
      same([got.map((p) => p.words).filter((w, i, l) => l.indexOf(w) === i), got.flatMap((p) => p.who).sort(), got.every((p) => p.kind === 'owner.changed')], [[quotes(promised.words)], [...promised.who].sort(), true], `${what}: “${promised.words}” reaches ${promised.who.join(' and ')}, once each, as the phone said`);
    } else same(got.map((p) => `${p.words} → ${p.who}`), [], `${what}: nobody gets a push, as the phone said`);
    if (o.title) same([...new Set(got.map((p) => p.title))], [o.title], `${what}: “${o.title}”`);
    same(lines.map((l) => l.what), [].concat(o.log), `${what}: the log says so`);
    t.check(lines.every((l) => l.role === me.role && (s.do !== 'stepIn' || !!l.steps)), `${what}: the line is the owner’s${s.do === 'stepIn' ? ', and answers the decision' : ''}`);
    if (o.row) same(await j(o.row[0]), o.row[1], `${what}: the row`);
    // The same slide again, its key with it: the shop, the log and the other phones hear nothing more.
    later(); const n = await j('select count(*) from decision_log');
    await app.say({ ...s, key });
    same([await j('select count(*) from decision_log') - n, await pushes()], [0, []], `${what}: the same key twice is one`);
    b = await app.books();
    if (o.screen) same(o.screen[0](b), o.screen[1], `${what}: the screen after`);
  }
  const act = (word, title) => b.log.acts.find((a) => a.word === word && (!title || a.title === title)), again = (a) => b.log.acts.find((y) => y.id === a.id);
  async function steps(what, a, value, now_, o) {
    if (!a) { t.check(false, `${what}: it is not in the log`); return; }
    const out = R.decidedSays(b, now()).out, will = W.willBe(a, value);
    await says(what, { do: 'stepIn', actId: a.id, value }, { title: value ? 'Joseph changed it' : 'Joseph put it back', ...o, screen: [(y) => { const z = y.log.acts.find((q) => q.id === a.id); return [quotes(z.answered && z.answered.now), z.answered && z.answered.by, z.step, z.instead, y.log.acts.length]; }, [now_, 'Joseph', 'call', 'Answered already', b.log.acts.length]] });
    same([quotes(will), R.decidedSays(b, now()).out], [now_, out - (a.why ? 1 : 0)], `${what}: what the button said it would be, and ${a.why ? 'it no longer stands out' : 'nothing else moved'}`);
  }
  const preset = (k) => `select presets -> '${k}' from app_settings`;
  await steps('A markup put back', act('Markup', 'Cement 50 kg'), null, '25%', { log: 'Markup changed on Cement 50 kg: 20% → 25%', row: [`select wholesale_markup_value from products where id = 'P1'`, 25] });
  {
    const a = act('Markup', 'Iron sheet G28');
    same([R.numberNow(a), R.numberIn(2, a.before, a.after)], [35, null], 'a retail markup reads as what it is');
    await steps('A retail markup set to another', a, R.valueFor(a, 40), '40%', { log: 'Markup changed on Iron sheet G28: 35% → 40%', row: [`select json_build_array(wholesale_markup_value, retail_markup_value) from products where id = 'P4'`, [null, 40]] });
  }
  {
    const a = act('On credit');
    same([R.numberNow(a), a.after, a.before], [1500000, { limit: 1500000, terms: 14 }, { limit: null, terms: null }], 'a credit reads as its limit and days');
    await steps('A credit’s limit put back', a, null, 'Cash only', { log: 'Credit for Nansana Hardware: limit none, terms none', row: [`select json_build_array(credit_limit, terms_days) from customers where id = 'C6'`, [null, null]] });
  }
  await steps('A limit made cash only', act('Limit', 'Ggaba Stores'), R.valueFor(act('Limit', 'Ggaba Stores'), 0), 'Cash only', { log: 'Credit for Ggaba Stores: limit none, terms none', row: [`select json_build_array(credit_limit, terms_days) from customers where id = 'C2'`, [null, null]] });
  await steps('A restock let go', act('Not yet'), null, 'Go ahead', { log: 'Let restock go ahead: 40 × Y12 rebar 12 m', row: [`select status from restock_buys where id = '${uid('b2')}'`, 'planned'] });
  await steps('A goal put back', act('Goal'), null, '30,000,000', { log: 'Goal for Brian Ouma: 30000000 in sales, 01 Oct to 31 Oct 2026', row: [`select json_agg((body ->> 'aim')::numeric) from manager_notes where kind = 'target' and status = 'open'`, [30000000]] });
  await steps('The hold put back', act('Hold credit after'), null, '21 days', { log: 'Credit hold line set to 21 days, was 30 days', row: [preset('creditHold'), { on: true, days: 21 }] });
  await steps('The shop’s markup set to another', act('Shop\'s markup'), R.valueFor(act('Shop\'s markup'), 30), '30%', { log: 'Shop\'s default markup changed: 27% → 30%', row: [`select presets #> '{defaultMarkup,wholesaleValue}' from app_settings`, 30] });
  await steps('A stage limit put back', act('Stage limits', 'Packing'), null, '2 h', { log: 'Time limits for each order stage changed: Packing 3 h → 2 h', row: [`select presets #> '{orderStageLimits,preparing}' from app_settings`, 120] });
  await steps('Prices a day set to another', act('Prices a day'), R.valueFor(act('Prices a day'), 7), '7', { log: 'Prices Sourcing confirms a day set to 7', row: [`select presets #> '{priceReview,perDay}' from app_settings`, 7] });
  // A figure changed by a role after the first two, to try the rest of the values.
  const RUTH = WHO.RUTH, set = (k, v) => j(`set_shop_preset('${S}', '${k}', ${lit(JSON.stringify(v))})`, RUTH), reread = async () => { await pushes(); b = await app.books(); };
  later(); await x.db.ask(`update customers set credit_limit = 2000000, terms_days = 45 where id = 'C1'`, RUTH); await reread();
  await steps('A limit and its days put back', act('Limit', 'Kato Construction'), null, '5,000,000 · 30 d', { log: 'Credit for Kato Construction: limit 5000000, terms 30 days', row: [`select json_build_array(credit_limit, terms_days) from customers where id = 'C1'`, [5000000, 30]] });
  later(); await x.db.ask(`update customers set credit_limit = 1200000 where id = 'C3'`, RUTH); await reread();
  await steps('A limit set to another', act('Limit', 'Kyaligonza & Sons'), R.valueFor(act('Limit', 'Kyaligonza & Sons'), 1100000), '1,100,000', { log: 'Credit for Kyaligonza & Sons: limit 1100000, terms 14 days', row: [`select json_build_array(credit_limit, terms_days) from customers where id = 'C3'`, [1100000, 14]] });
  later(); await j(`set_product_markup('${S}', 'P5', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": 18}')`, RUTH); await reread();
  await steps('An item back on the shop’s markup', act('Markup', 'Ridge cap 3 m'), null, 'Shop\'s markup', { log: 'Markup changed on Ridge cap 3 m: 18% → Shop\'s markup', row: [`select wholesale_markup_value from products where id = 'P5'`, null] });
  later(); await set('creditHold', { on: false, days: 21 }); await reread();
  same(quotes(W.valueWord(5, act('Hold credit after').after)), 'Off', 'a hold switched off reads Off');
  later(); await set('creditHold', { on: true, days: 60 }); await reread();
  await steps('A hold switched off again', act('Hold credit after'), null, 'Off', { log: 'Credit hold line set to 21 days, was 60 days', row: [preset('creditHold'), { on: false, days: 21 }] });

  const off = (role, task) => `select count(*) from shop_task_off where role = '${role}' and task = '${task}'`;
  await says('Void off for the Manager', { do: 'setTask', role: 'manager', task: 'invoice.void', on: false }, { title: 'Joseph changed your jobs', log: 'Manager: invoice.void switched off', row: [off('manager', 'invoice.void'), 1], screen: [(y) => [y.off, R.onlyYou(y, 'invoice.void')], [[{ role: 'manager', task: 'invoice.void' }], true]] });
  same(await j(`has_task('${S}', 'invoice.void')`, RUTH), false, 'and Ruth can’t');
  await says('and on again', { do: 'setTask', role: 'manager', task: 'invoice.void', on: true }, { title: 'Joseph changed your jobs', log: 'Manager: invoice.void switched on', row: [off('manager', 'invoice.void'), 0], screen: [(y) => y.off, []] });
  await says('A job of all of Sales', { do: 'setTask', role: 'sales', task: 'counter.sell', on: false }, { log: 'Sales: counter.sell switched off', row: [off('sales', 'counter.sell'), 1] });
  await says('A job of the Store, one with no login', { do: 'setTask', role: 'store', task: 'stock.count', on: false }, { log: 'Store: stock.count switched off', row: [off('store', 'stock.count'), 1] });

  const number = (set_, value, words_, screen, more = {}) => says(`${set_}`, { do: 'setNumber', set: set_, value }, { log: words_, row: more.row || [preset(set_), value], screen });
  await number('priceReview', { perDay: 9 }, 'Prices Sourcing confirms a day set to 9', [(y) => [y.numbers.prices, y.numbers.setBy.prices === y.me], [9, true]], { row: [preset('priceReview'), { perDay: 9, targetPerPeriod: 234 }] });
  await number('digestHour', 20, 'The daily digest moved to 20:00', [(y) => [y.numbers.summary, y.numbers.setBy.summary === y.me], [20, true]]);
  for (const [k, v, w] of [['shopLegalName', 'Mukasa Hardware Ltd', 'shop name'], ['shopAddress', 'Plot 1', 'address'], ['shopPhone', '0700 000 001', 'phone'], ['shopTin', '100', 'TIN'], ['receiptFooter', 'Thank you', 'footer']]) await number(k, v, `The receipt's ${w} changed`, [(y) => y.setup[k], v]);
  await number('autoPrintReceipt', true, 'Printing a receipt by itself switched on', [(y) => y.setup.autoPrintReceipt, true]);
  await number('categories', [{ name: 'Cement' }, { name: 'Roofing', subcategories: ['Ridge'] }], 'The categories changed', [(y) => y.setup.categories.map((c) => c.name), ['Cement', 'Roofing']]);
  {
    const num = (k) => TM.numbersOf(b).find((n) => n.key === k);
    await says('The shop’s markup', num('markup').say(27), { title: 'Joseph changed it', log: 'Shop\'s default markup changed: 30% → 27%', row: [`select presets #> '{defaultMarkup,wholesaleValue}' from app_settings`, 27], screen: [(y) => [y.numbers.markup.wholesaleValue, y.numbers.setBy.markup === y.me], [27, true]] });
    for (const [v, w, was] of [[14, '14 days', 'Off'], [0, 'Off', '14 days'], [1, '1 day', 'Off']]) await says(`The hold: ${w}`, num('hold').say(v), { title: 'Joseph changed it', log: `Credit hold line set to ${v || 14} days, was ${was}`, row: [preset('creditHold'), { days: v || 14, on: v > 0 }], screen: [(y) => TM.numbersOf(y).find((n) => n.key === 'hold').word, w] });
  }
  const NOV = { do: 'setGoal', month: '2026-11-01', amount: 110000000 }, OCT = { do: 'setGoal', month: '2026-10-01', amount: 105000000 };
  await says('Next month’s goal', NOV, { title: 'Joseph changed it', log: 'The shop\'s goal for November set to 110,000,000', screen: [(y) => [R.goalOf(y, '2026-11'), R.goalOf(y)], [110000000, 30000000]] });
  await says('This month’s goal', OCT, { log: 'The shop\'s goal for October set to 105,000,000', row: [`select json_agg(body ->> 'aim' order by id) from manager_notes where kind = 'target' and status = 'open' and not body ? 'who'`, ['110000000', '105000000']], screen: [(y) => [R.goalOf(y, '2026-11'), R.ring(y, now()).goal, y.sales.sellers.find((s) => s.goal).goal], [110000000, 105000000, 30000000]] });

  await refused('Payments with no keys', { do: 'setPayments', on: true }, 'Add the keys on the desk');
  await root(`insert into shop_payment_providers (shop_id, provider, environment, credentials) values ('${S}', 'mtn', 'sandbox', '{"k": 1}')`); b = await app.books();
  same(b.setup.mobile, 'test', 'test keys only');
  await refused('Payments with test keys', { do: 'setPayments', on: true }, 'Test keys only');
  await root(`insert into shop_payment_providers (shop_id, provider, environment, credentials) values ('${S}', 'airtel', 'production', '{"k": 1}')`); b = await app.books();
  const paid = 'select json_object_agg(provider, enabled) from shop_payment_providers';
  await says('Mobile payments on', { do: 'setPayments', on: true }, { log: 'Airtel Money: on', row: [paid, { mtn: false, airtel: true }], screen: [(y) => y.setup.mobile, true] });
  await says('and off', { do: 'setPayments', on: false }, { log: 'Airtel Money: off', row: [paid, { mtn: false, airtel: false }], screen: [(y) => y.setup.mobile, false] });

  const row = (id, cols) => `select json_build_array(${cols}) from staff where id = '${id}'`, who = (id) => (y) => { const p = y.people.find((q) => q.id === id); return p && [p.name, p.role, p.pay, p.per, p.off]; };
  await says('Allan is hired', { do: 'savePerson', person: { name: 'Allan Mugisha', phone: '0700 000 099', role: 'sales', pay: 700000 } }, { log: 'Hired Allan Mugisha as Sales', row: [row('ST001', 'name, phone, role, pay_rate, pay_basis'), ['Allan Mugisha', '0700 000 099', 'sales', 700000, 'monthly']], screen: [who('ST001'), ['Allan Mugisha', 'sales', 700000, 'monthly', false]] });
  await says('A driver is hired, no pay yet', { do: 'savePerson', person: { name: 'Ivan Kato', phone: '0700 000 098', role: 'delivery', pay: null } }, { log: 'Hired Ivan Kato as Driver', screen: [who('ST002'), ['Ivan Kato', 'delivery', null, 'monthly', false]] });
  await says('Joy’s pay', { do: 'savePerson', person: { id: 'W8', pay: 650000 } }, { title: 'Joseph changed it', log: 'Joy Namata: pay 600,000 → 650,000', row: [row('W8', 'pay_rate, pay_basis'), [650000, 'monthly']], screen: [who('W8'), ['Joy Namata', 'store', 650000, 'monthly', false]] });
  await root(`update staff set pay_basis = 'weekly', pay_rate = 150000 where id = 'W10'`); b = await app.books();
  await says('Ssali’s, by the week', { do: 'savePerson', person: { id: 'W10', pay: 160000 } }, { log: 'Ssali: pay 150,000 → 160,000', row: [row('W10', 'pay_rate, pay_basis'), [160000, 'weekly']], screen: [who('W10'), ['Ssali', 'delivery', 160000, 'weekly', false]] });
  await says('A phone', { do: 'savePerson', person: { id: 'W8', phone: '0700 000 097' } }, { log: 'Joy Namata: name or phone changed', row: [row('W8', 'phone'), ['0700 000 097']], screen: [(y) => y.people.find((p) => p.id === 'W8').phone, '0700 000 097'] });
  await says('Hassan, off today', { do: 'savePerson', person: { id: 'W9', off: true } }, { log: 'Hassan: off today', row: [row('W9', 'unavailable'), [true]], screen: [who('W9'), ['Hassan', 'delivery', 600000, 'monthly', true]] });
  await says('and at work', { do: 'savePerson', person: { id: 'W9', off: false } }, { log: 'Hassan: at work', row: [row('W9', 'unavailable'), [false]] });
  await says('Ssali, with no login, off today', { do: 'savePerson', person: { id: 'W10', off: true } }, { log: 'Ssali: off today' });
  await says('Brian to the Store', { do: 'savePerson', person: { id: 'W4', role: 'store' } }, { log: 'Brian Ouma: Sales → Store', row: [`select role from shop_members where user_id = '${WHO.BRIAN}'`, 'store'], screen: [who('W4'), ['Brian Ouma', 'store', 800000, 'monthly', false]] });
  await says('and to driving', { do: 'savePerson', person: { id: 'W4', role: 'delivery' } }, { log: 'Brian Ouma: Store → Driver', row: [`select role from shop_members where user_id = '${WHO.BRIAN}'`, 'staff'], screen: [who('W4'), ['Brian Ouma', 'delivery', 800000, 'monthly', false]] });
  same([...done].sort(), ['savePerson', 'setGoal', 'setHold', 'setMarkup', 'setNumber:autoPrintReceipt', 'setNumber:categories', 'setNumber:digestHour', 'setNumber:priceReview', 'setNumber:receiptFooter', 'setNumber:shopAddress', 'setNumber:shopLegalName', 'setNumber:shopPhone', 'setNumber:shopTin', 'setPayments', 'setTask', 'stepIn'], 'all the owner can say has been said');
  same(b.log.acts.filter((a) => a.who.id === WHO.JOSEPH), [], 'and none of it is a decision in the log');

  /* ==== 5. Undo, no signal, and what is refused ==== */
  async function refused(what, s, words_) {
    later();
    const was = await j('select count(*) from decision_log'); let e = null;
    try { if (typeof s === 'function') await s(); else await app.say({ ...s, key: `app-key-${nth += 1}` }); } catch (y) { e = y; }
    same(e && [e.kind, e.message], ['refused', words_], `${what}: refused in words`);
    same([await j('select count(*) from decision_log') - was, await pushes()], [0, []], `${what}: nothing moved, nobody told`);
  }
  {
    later(); await j(`set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": 21}')`, RUTH); await reread();
    const a = act('Markup', 'Cement 50 kg'), s = { do: 'stepIn', actId: a.id, value: null }, calls = sb.calls.length, wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
    const hold = new Says({ send: async (y) => { await app.say(y); return app.books(); }, store: memoryStore(), left: null, now, held: new Held(40) }), key = hold.say(s, '25% again', 'Ruth');
    hold.undo(key); await wait(90);
    same([sb.calls.length - calls, await pushes(), await j(`select wholesale_markup_value from products where id = 'P1'`), hold.unsent], [0, [], 21, false], 'undone in its 10 seconds: nothing is sent, nobody is told');
    // The answer is lost on the way back: it is kept, and goes again with its key.
    let shop = null; hold.onSent((d) => { shop = d; });
    sb.lose(1); hold.say(s, '25% again', 'Ruth'); await hold.leave();
    for (let i = 0; i < 20 && !shop; i += 1) { await hold.flush(); await wait(30); }
    same([(await pushes()).map((p) => `${p.words} → ${p.who}`), await j(`select count(*) from decision_log where steps_in = '${a.id}'`), shop && shop.log.acts.find((y) => y.id === a.id).answered.now], [['Markup · Cement 50 kg · 25% again → Ruth'], 1, '25%'], 'an answer lost on the way: kept, sent again, done and told once');
    b = await app.books();
    await refused('An act answered already', s, 'Joseph stepped in on it already.');
    later(); await set('creditHold', { on: true, days: 45 }); later(); b = await app.books();
    const h = act('Hold credit after'); await set('creditHold', { on: true, days: 50 }); await pushes();
    await refused('One changed since', { do: 'stepIn', actId: h.id, value: null }, 'Ruth has changed it since: now 50 days.');
    b = await app.books(); same([again(h).step, again(h).instead], ['call', 'Changed since: now 50 days'], 'and the screen says so before it is tried');
  }
  const paidOut = act('Money out'), hire = (p) => ({ do: 'savePerson', person: p });
  await refused('A kind that can’t be put back', { do: 'stepIn', actId: paidOut.id, value: null }, 'This can\'t be put back from here. Call Esther.');
  await refused('A job the role has not', { do: 'setTask', role: 'manager', task: 'day.close', on: true }, 'The manager role has no "day.close" to switch.');
  await refused('Too many prices a day', { do: 'setNumber', set: 'priceReview', value: { perDay: 500 } }, 'Prices a day is a whole number, 1 to 200.');
  await refused('A hold too long', { do: 'setHold', value: { on: true, days: 900 } }, 'The hold line is a number of days, 1 to 365.');
  await refused('A month that is over', { do: 'setGoal', month: '2026-09-01', amount: 5 }, 'That month is over.');
  await refused('A hire with no name', hire({ name: '', role: 'sales' }), 'Their name first.');
  await refused('A phone too short', hire({ id: 'W8', phone: '12' }), 'That phone number does not look right.');
  await refused('Somebody gone', hire({ id: 'W99', pay: 5 }), 'That person is no longer on the team.');
  // What the database would say in its own language is said in ours.
  await refused('An admin with no staff record', hire({ id: 'user:' + WHO.ADMIN, off: true }), 'An owner is not changed here.');
  await refused('A broken id', { do: 'stepIn', actId: 'not-an-id', value: null }, 'The books did not take it');
  await refused('A figure that is no figure', { do: 'setNumber', set: 'priceReview', value: { perDay: 'x' } }, 'Prices a day is a whole number, 1 to 200.');

  /* ==== 6. For good, and a link ==== */
  await root(`insert into customers (shop_id, id, name, phone, debt) values ('${S}', 'C9', 'Ggaba Stores 2', '', 0); insert into products (shop_id, id, name) values ('${S}', 'P9', 'Door hinge')`);
  b = await app.books();
  const keys = (c) => Object.keys(c).sort();
  for (const [kind, id] of [['customer', 'C5'], ['customer', 'C9'], ['supplier', 'S1'], ['supplier', 'S5'], ['product', 'P1'], ['product', 'P9']]) {
    const c = await app.deleteCheck(kind, id), r = await j(`delete_check('${S}', '${kind}', '${id}')`, WHO.JOSEPH), no = TM.refusal(b, c);
    same([keys(c), c], [keys(r), r], `${kind} ${id}: every field of the check arrives (${c.ok ? 'it can go' : c.why})`);
    t.check(c.ok ? no === null && c.goes.length > 0 : no.bad.length === c.checks.filter((y) => !y.ok).length && !!no.lock && (!c.owes || !!no.does), `${kind} ${id}: and the page can say it`);
  }
  await refused('A customer who owes', () => app.deleteForGood('customer', 'C5', 'Mukono Roofing', 'gone-0001'), (await app.deleteCheck('customer', 'C5')).why + '.');
  await refused('Half a name', () => app.deleteForGood('customer', 'C9', 'Ggaba', 'gone-0002'), 'Type the full name: Ggaba Stores 2.');
  for (const [kind, id, name, table, list] of [['customer', 'C9', 'Ggaba Stores 2', 'customers', (y) => y.money.customers], ['supplier', 'S5', 'Katwe Fabricators', 'suppliers', (y) => y.money.suppliers], ['product', 'P9', 'Door hinge', 'products', (y) => y.items]]) {
    later(); await app.deleteForGood(kind, id, name, 'gone-' + id); const lines = await lastLine(); later(); await app.deleteForGood(kind, id, name, 'gone-' + id); b = await app.books();
    same([lines.map((l) => [l.task, l.what.startsWith(`Deleted for good: ${name}, `)]), await j(`select count(*) from ${table} where id = '${id}'`), list(b).some((y) => y.id === id), await pushes(), await j(`select count(*) from decision_log where task = 'delete.good' and ref ->> 'id' = '${id}'`)], [[['delete.good', true]], 0, false, [], 1], `${name} is gone for good: the row, the screen, one line, nobody told, once`);
  }
  await refused('One gone already', () => app.deleteCheck('customer', 'C9'), 'It is not on the list any more.');
  sb.functions.answer = { data: { link: 'https://example.com/staff-link.html#t=1' }, error: null };
  same([await app.link('W8'), sb.functions.asked], ['https://example.com/staff-link.html#t=1', [['invite-worker', { shopId: S, staffId: 'W8', link: true }]]], 'a link is asked of invite-worker as it takes it (test/owner-link.test.js holds the other side)');
  sb.functions.answer = { data: null, error: { message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({ error: 'No link is made for this login' }) } } };
  await refused('A link it will not make', () => app.link('W1'), 'No link is made for this login');
  await figures('After it all');
  same(await app.copy().then((c) => [c.missed, Object.keys(JSON.parse(c.text).tables).length]), [[], 24], 'a copy holds every table');

  /* ==== 7. An admin, and a manager at the door ==== */
  sb.who.id = WHO.ADMIN;
  const his = ownerSupabase(), am = await his.session(), ab = await his.books();
  same([am.role, ab.me, ab.ready, ab.log.acts.length, flat(ab.log.days)], ['admin', 'user:' + WHO.ADMIN, true, b.log.acts.length, flat(b.log.days)], 'an admin reads what the owner reads');
  t.check(!!R.meOf(ab) && ab.people.length === b.people.length, 'and is in the team’s books');
  later(); { const s = { do: 'setTask', role: 'manager', task: 'order.cancel', on: false }, p = W.tells(ab, s); await his.say({ ...s, key: 'admin-0001' }); same((await pushes()).map((y) => [y.title, y.words, y.who]), [['Office changed your jobs', p.words, p.who]], 'an admin switches a job, and Ruth hears who did'); }
  await refused('An admin deleting for good', () => his.deleteForGood('supplier', 'S6', 'Ndeeba Timber Works', 'gone-admin'), 'Only the owner deletes for good.');
  sb.who.id = null;
  const door = ownerSupabase(), n = sb.asked.length; let e = null;
  try { await door.signIn('u0b@sample.test', 'x'); } catch (y) { e = y; }
  same([e && e.kind, e && e.message, sb.asked.slice(n).map((q) => q.what)], ['refused', 'This login is not in the Owner app', ['select shop_members']], 'a manager is turned away at the door, before anything is read');
  e = null; try { await door.books(); } catch (y) { e = y; }
  same(e && e.kind, 'signed-out', 'and the app holds nothing for them');
  await door.signOut(); same(await door.session(), null, 'signed out, the next open is the sign-in');
  x.close();
};
function flat(v) { return JSON.stringify(v); }
/** The same whatever order the keys come in. */
function sorted(v) { return JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x)); }
