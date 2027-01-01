'use strict';
/*
 * The Owner app's core (docs/spec/04-screens-owner-data.md): what the screens say, the 10-second hold and the outbox, the
 * sample day against the canvas's own figures (docs/canvas/owner-agent/tools/day.py), its writes, and its push.
 */
const fs = require('fs'), path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const C = (f) => require(path.join(ROOT, 'src/core', f));
const R = C('owner/rules.ts'), W = C('owner/words.ts'), T = C('owner/tasks.ts'), { Says, waits } = C('owner/hold.ts'), { ahead } = C('owner/ops.ts');
const { ownerDemo } = C('owner/demo/index.ts'), { pastDay } = C('owner/demo/acts.ts');
const { memoryStore } = C('outbox.ts'), { Held } = C('held.ts'), { shapeOf, actOf, groupLines } = C('owner/supabase/log.ts');
const P = require(path.join(ROOT, 'src/apps/owner/shell/pushes.ts')), { ROUTES, route } = require(path.join(ROOT, 'src/apps/owner/shell/routes.ts'));

const t = createReporter('Owner core');
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); t.check(x === y, x === y ? m : `${m}: got ${x}, want ${y}`); };
const demo = (more = '') => ownerDemo('?demo' + more, { instant: true });
const sleep = (n) => new Promise((r) => { setTimeout(r, n); });
const HOLD = 30;
const refused = async (p, words) => { try { await p; return false; } catch (e) { return e.kind === 'refused' && (!words || e.message === words); } };

(async () => {
  const at = async (hm) => { const d = demo('&state=' + hm); return { d, b: await d.books(), now: d.now() }; };
  const ids = (l) => l.map((a) => Number(a.id));

  /* ---- 19:05: Today ---- */
  const { b, now } = await at('1905'), acts = R.actsOn(b, '2026-10-17');
  {
    const g = R.ring(b, now), m = R.moneySays(b, now), o = R.ordersSay(b, now), d = R.decidedSays(b, now);
    eq([g.sold, g.goal, Math.round(g.pct * 100), g.daysLeft], [61563750, 105000000, 59, 14], 'the ring');
    // The board drew 17/30 of the goal (2,063,750 ahead); the shared pace is 17 of October's 31 days.
    eq(g.ahead, 61563750 - Math.round(105000000 * 17 / 31), 'ahead of the even pace, by the Manager’s own rule');
    eq([m.word, m.sub, m.tone, R.lastClose(b.money).gap, R.lastClose(b.money).word], ['5,000 short', '12,249,000', 'look', -5000, '5,000 short'], 'money, by Accounts’ rules');
    eq([o.word, o.sub, o.tone, R.stages(b).map((s) => s.n), R.deliveredToday(b, now).map((x) => x.id)], ['Moving', '6 open', 'good', [1, 1, 3, 1], [549, 550, 551, 557]], 'orders');
    eq([d.word, d.sub, d.tone, d.n, d.out], ['7 stand out', 'of 33', 'look', 33, 7], 'decided');
    eq([ids(R.looks(acts)), R.worthALook(b, now).length, R.asUsual(acts).length], [[28, 25, 3, 24, 32, 29, 33], 7, 26], 'what stands out, the biggest first');
    eq(R.byPerson(b, acts).map((x) => [x.name, x.n]), [['Ruth', 17], ['Esther', 13], ['Moses', 1], ['By itself', 2]], 'who decided');
    eq(R.byKind(R.actsBy(b, acts, 'RN')).map((x) => [x.word, x.n]), [['Prices', 6], ['Credit', 3], ['Orders', 5], ['Stock', 3]], 'what Ruth decided about');
    const s = R.shares(b);
    eq([s.people.reduce((n, x) => n + x.sold, 0) + s.counter.sold, s.people.reduce((n, x) => n + x.goal, 0) + s.counter.goal, s.counter.goal], [61563750, 105000000, 10000000], 'the sellers and the counter add up to the shop');
    eq(Object.keys(b.numbers.goals), ['2026-10'], 'November has no goal yet');
  }

  /* ---- the other two moments, and a new shop ---- */
  {
    const m = await at('0940'), e = await at('0802'), n = await at('empty');
    eq([R.moneySays(m.b, m.now).sub, R.ordersSay(m.b, m.now).word, R.decidedSays(m.b, m.now).word, R.decidedSays(m.b, m.now).sub, m.b.sales.sold], ['16,086,000', '1 stuck', '1 stands out', 'of 3', 61110000], '09:40');
    const k = R.worthALook(m.b, m.now);
    eq([k.map((x) => x.kind), k[0].o.id, k[0].over, R.span(k[0].mins), k[0].call.first], [['order', 'act'], 554, 40, '2 h 40', 'Denis'], '09:40: #0554 is stuck in Checking, Denis has it');
    const d = R.worthALook(e.b, e.now);
    eq([R.moneySays(e.b, e.now).word, R.moneySays(e.b, e.now).sub, R.ordersSay(e.b, e.now).sub, R.decidedSays(e.b, e.now).word, d.map((x) => [x.kind, x.day, x.cash, x.call.first])], ['Not closed', '13,247,000', '8 open', 'All as usual', [['day', '2026-10-16', 2147000, 'Esther']]], '08:02: Friday is not closed');
    eq([R.stages(m.b).map((s) => s.n), R.stages(e.b).map((s) => s.n)], [[3, 2, 2, 1], [2, 2, 2, 2]], 'the stages of the morning');
    eq([R.moneySays(n.b, n.now).tone, R.ordersSay(n.b, n.now).tone, R.decidedSays(n.b, n.now).tone, R.worthALook(n.b, n.now).length, R.ring(n.b, n.now).goal], ['none', 'none', 'none', 0, null], 'a new shop: nothing there yet');
  }

  /* ---- the log: the strip, a person, one decision, search ---- */
  {
    eq(R.strip(b, now).map((x) => [x.day.slice(8), x.decided, x.standsOut]), [['12', 23, 0], ['13', 18, 1], ['14', 20, 0], ['15', 16, 0], ['16', 26, 1], ['17', 33, 7]], 'the strip');
    t.check(R.strip(b, now).slice(0, 5).every((x) => { const l = R.actsOn(b, x.day); return R.decided(l).length === x.decided && R.looks(l).length === x.standsOut; }), 'a day’s own decisions count what its bar says');
    t.check(pastDay('2026-10-11').acts.length === 0 && pastDay('2026-09-30').acts.length > 0, 'nothing on a Sunday, something on any other day');
    const act = (id) => acts.find((a) => a.id === String(id));
    eq([R.priceAt(34000, 25), R.priceAt(34000, 20), R.numberIn(2, act(28).before), R.numberIn(2, act(28).after)], [42500, 40800, 25, 20], 'a bag at 25% and at 20%');
    eq([W.willBe(act(28), null), W.doneWord(act(28), null), W.doneWord(act(28), R.valueFor(act(28), 22)), W.stepWords(act(28), null)], ['25%', '25% again', 'Set · 22%', 'Markup · Cement 50 kg · 25% again'], 'what it goes back to');
    eq([W.stepWords(act(3), null), W.stepWords(act(3), R.valueFor(act(3), 1000000)), R.valueFor(act(3), 1000000)], ['Limit · Nansana Hardware · cash only again', 'Limit · Nansana Hardware · 1,000,000', { limit: 1000000, terms: 14 }], 'a limit, and another value with the days it had');
    eq([W.tells(b, { do: 'stepIn', actId: '28', value: null }), W.tells(b, { do: 'stepIn', actId: '3', value: null }).who], [{ who: ['Ruth'], words: 'Markup · Cement 50 kg · 25% again', how: 'bell' }, ['Ruth', 'Grace']], 'who hears');
    const ask = R.askBehind(b, act(25));
    eq([ask.by.first, R.timeOf(ask), ask.words, act(25).instead], ['Esther', '14:05', 'Entered twice', '#0544 still stands'], 'who asked for the void');
    // The ask went to the first decision after it: a later one, by the Manager alone, was not asked for (LINEUP Ow-7).
    eq(R.askBehind({ ...b, log: { ...b.log, acts: [...b.log.acts, { ...act(25), id: 'later', at: act(25).at + 3600000 }] } }, { ...act(25), id: 'later', at: act(25).at + 3600000 }), null, 'a later decision has no ask behind it');
    eq([R.find(b.log.acts, 'Kato').flatMap((g) => ids(g.acts)).sort((x, y) => x - y), ids(R.find(b.log.acts, '545').flatMap((g) => g.acts)), R.find(b.log.acts, '#0545').length, R.find(b.log.acts, 'k')], [[11, 25, 27, 31], [27, 25], 1, []], 'search: a name, a number, too short');
  }

  /* ---- the team ---- */
  {
    const ruth = R.personOf(b, 'RN'), j = R.jobsOf(b, ruth, now);
    eq([R.staffOf(b).length, R.wages(b), R.teamCards(b).map((c) => [c.word, c.people.length])], [11, 9100000, [['Manager', 1], ['Accounts', 1], ['Sourcing', 1], ['Drivers', 2], ['Buyer', 1], ['Sales', 3], ['Store', 2]]], 'eleven people');
    eq([j.groups.map((g) => [g.word, g.jobs.map((x) => x.n)]), j.rest.length], [[['Prices', [5, 1]], ['Credit', [2, 1]], ['Orders', [1, 1, 1, 1, 1]], ['Stock', [1, 1, 1]]], 16], 'Ruth’s jobs, used today and not');
    eq([b.numbers.prices, b.numbers.markup.wholesaleValue, b.numbers.hold.days, b.numbers.summary, b.numbers.setBy], [6, 25, 21, 19, { goal: 'JM', prices: 'ML', markup: 'RN', hold: 'RN', summary: 'JM' }], 'the shop’s numbers, and who set them');
    t.check(b.tasks.every((x) => T.TASKS[x.task]), 'every task has a word');
    const doc = read('docs/decision-rights.md');
    t.check(Object.keys(T.TASKS).every((x) => doc.includes('`' + x + '`')), 'and every word a task in docs/decision-rights.md');
  }

  /* ---- round 1 (docs/audit/owner/ROUND-1.md) ---- */
  {
    const M = require(path.join(ROOT, 'src/apps/owner/team/rules.ts')), L = '2026-10-17', on = (day, hm, more = {}) => ({ ...acts.find((a) => a.id === '28'), id: day + hm, day, at: C('time.ts').at(day, hm), ...more });
    const morning = C('time.ts').at(L, '09:00'), with_ = (...l) => ({ ...b, log: { ...b.log, acts: l } });
    const x = with_(on('2026-10-16', '18:59'), on('2026-10-16', '19:58'), on('2026-10-16', '20:10', { why: null }), on(L, '08:30', { why: null }));
    eq([R.freshActs(x, morning).map((a) => a.id), R.decidedSays(x, morning).word, R.lookDay(x, morning)], [['2026-10-1619:58', L + '08:30'], '1 stands out', '2026-10-16'], 'OWN-005: what stood out after last evening’s summary is still there in the morning');
    eq(R.freshActs(with_(on(L, '19:30')), C('time.ts').at('2026-10-19', '09:00')).length, 1, 'and Saturday night’s on a Monday');
    eq([R.lookDay(with_(on(L, '08:00'), on('2026-10-16', '19:58')), morning), R.lookDay(with_(), morning)], [L, L], 'Decided opens today when today has something, or nothing has');
    const nums = (n) => Object.fromEntries(M.numbersOf({ ...b, numbers: { ...b.numbers, ...n } }).map((y) => [y.key, y])), n = nums({ prices: 20, markup: null });
    eq([n.markup.opts.map((o) => o.word), n.markup.at, n.markup.word, n.markup.say(0).value.wholesaleValue], [['None', '20%', '25%', '27%', '30%'], 0, 'None', 0], 'OWN-006: the shop’s markup can go back to None');
    eq([M.numberBad(n.prices, 20), M.numberBad(n.prices, 201), M.numberBad(n.hold, 0), M.numberBad(n.hold, 365), n.summary.most], [null, '1 to 200', '1 to 200'.replace('200', '365'), null, null], 'any whole number the database takes can be typed; the hour is picked');
    const p = { ...R.personOf(b, 'RN'), id: 'ST009', userId: 'login-9' };
    eq([R.personOf({ people: [p] }, 'user:login-9')?.id, R.personOf({ people: [p] }, 'user:other')], ['ST009', null], 'OWN-001: the page open on a login finds them once they have a record');
    eq([actOf({ id: 1, kind: 30, title: 'joseph94, for a trip', answered: { id: 2, by: 'joseph94', now: 'x' } }).title, actOf({ id: 1, answered: { id: 2, by: 'joseph94', now: 'x' } }).answered.by, actOf({ id: 1, title: 'Moses, for a trip' }).title], ['The owner, for a trip', 'The owner', 'Moses, for a trip'], 'OWN-002: a handle in an old line is never shown');
    eq(W.tells({ ...b, people: [p] }, { do: 'savePerson', person: { id: 'user:login-9', off: true } }).words, 'Off today · Ruth', 'and the note after it says what was done, not "Hired"');
    eq([40, 160, 1440, 1620, 2879, 4320, 4500, 202871, 2880].map(R.span), ['40 min', '2 h 40', '1 day', '1 day 3 h', '1 day 23 h', '3 days', '3 days', '140 days', '2 days'], 'OWN-009: from a day on, days');
    const d = demo(); await d.say({ do: 'setMyName', name: 'Joseph Sample', key: 'n1' });
    eq([R.meOf(await d.books()).first, await refused(d.say({ do: 'setMyName', name: 'joseph94', key: 'n2' }), 'Use your name, not your login'), waits({ do: 'setMyName', name: 'x' })], ['Joseph', true, false], 'the owner’s own name');
  }

  /* ---- the writes ---- */
  {
    const d = demo(), say = async (s, key) => { await d.say({ ...s, key: key || JSON.stringify(s) }); return d.books(); };
    let n = await say({ do: 'stepIn', actId: '28', value: null }, 'k1');
    await d.say({ do: 'stepIn', actId: '28', value: null, key: 'k1' });
    eq([d.got.length, n.log.acts.find((a) => a.id === '28').answered.now, R.decidedSays(n, d.now()).out, R.actsOn(n, '2026-10-17').length], [1, '25%', 6, 33], 'put back once: six left, still 33 decided');
    t.check(await refused(say({ do: 'stepIn', actId: '28', value: null }, 'k2'), 'Already 25%') && await refused(say({ do: 'stepIn', actId: '25', value: null }), '#0544 still stands'), 'not twice, and never what cannot be');
    n = await say({ do: 'setTask', role: 'manager', task: 'invoice.void', on: false });
    eq([R.onlyYou(n, 'invoice.void'), R.askers(n, 'invoice.void').map((p) => p.first), W.tells(b, { do: 'setTask', role: 'manager', task: 'invoice.void', on: false })], [true, ['Grace', 'Brian', 'Faith', 'Esther'], { who: ['Ruth'], words: 'Void · off for you', how: 'bell' }], 'Void off: only you can now');
    n = await say({ do: 'setGoal', month: '2026-11-01', amount: 110000000 });
    eq([n.numbers.goals['2026-11'], R.goalOf(n), R.takesADay(n, '2026-11-01', 110000000, d.now()).need], [110000000, 105000000, 3666667], 'November’s goal');
    n = await say({ do: 'savePerson', person: { name: 'Allan Mugisha', phone: '0772 000 113', role: 'store', pay: 600000 } });
    eq([R.staffOf(n).length, R.wages(n)], [12, 9700000], 'hired');
    t.check(await refused(say({ do: 'savePerson', person: { name: 'Other', phone: '+256772000113', role: 'store' } }), 'Allan has that phone'), 'one phone, one person');
    n = await say({ do: 'savePerson', person: { id: 'RN', pay: 1500000 } });
    eq([R.wages(n), R.personOf(n, 'RN').first], [9800000, 'Ruth'], 'pay');
    n = await say({ do: 'setNumber', set: 'priceReview', value: { perDay: 8 } }); eq([n.numbers.prices, n.numbers.setBy.prices], [8, 'JM'], 'prices a day');
    n = await say({ do: 'setHold', value: { days: 14, on: true } }); eq(n.numbers.hold.days, 14, 'hold credit after');
    t.check(await refused(say({ do: 'setHold', value: { days: 0, on: true } })), 'a hold is 1 day at least');
    eq(b.log.acts.find((a) => a.id === '28').answered, null, 'what was read before is not touched');
  }
  {
    const d = demo(), ok = await d.deleteCheck('product', 'p-flashing'), owed = await d.deleteCheck('supplier', 's-ggaba').catch(() => null), gg = (await d.books()).money.customers.find((c) => /Ggaba/.test(c.name));
    const c = await d.deleteCheck('customer', gg.id);
    eq([ok.ok, ok.goes.length, ok.stays, c.ok, c.owes, (await d.deleteCheck('product', 'p-plugs')).why, owed], [true, 1, ['Past orders keep its name'], false, 1615000, '200 packs bought', null], 'what can be deleted, and what cannot');
    t.check(await refused(d.deleteForGood('product', 'p-flashing', 'Flashing', 'd1')) && await refused(d.deleteForGood('customer', gg.id, gg.name, 'd2')), 'only by its full name, never one who owes');
    await d.deleteForGood('product', 'p-flashing', 'Flashing 2.4 m', 'd3'); await d.deleteForGood('product', 'p-flashing', 'Flashing 2.4 m', 'd3');
    t.check(!d.shop.items.some((x) => x.id === 'p-flashing'), 'gone, once');
    const off = demo('&offline=1');
    eq(await off.deleteForGood('product', 'p-flashing', 'Flashing 2.4 m', 'd').catch((e) => e.kind), 'offline', 'no signal: nothing is deleted');
  }

  /* ---- mobile payments; what a delete looked at (Team & rules) ---- */
  {
    const d = demo(), c = await d.deleteCheck('product', 'p-flashing'), w = await d.deleteCheck('product', 'p-plugs');
    eq([c.checks.map((x) => x.words), c.checks.every((x) => x.ok), c.sees.map((x) => x.name.split(' ')[0]), w.checks], [['None on the shelf', 'No open orders'], true, ['Grace', 'Brian', 'Faith', 'Moses'], [{ words: '200 packs bought', sub: null, ok: false }]], 'what was looked at, and who sees it');
    eq(W.tells(b, { do: 'setNumber', set: 'priceReview', value: { perDay: 8 } }).who, ['Moses'], 'prices a day: only Sourcing hears');
    const none = { ...b, setup: { ...b.setup, mobile: null } };
    t.check(ahead(b, { do: 'setPayments', on: false }, now).setup.mobile === false, 'mobile payments off');
    eq(ahead(none, { do: 'setPayments', on: true }, now).setup.mobile, null, 'no keys: it cannot be switched');
    // The table, in memory: what is asked of it, and what it is told.
    const bank = (rows) => {
      const asked = [], logged = [], from = (table) => {
        const q = { set: null, f: [] }, hit = () => rows.filter((r) => q.f.every(([k, v]) => k === 'shop_id' || r[k] === v));
        const o = { select: (x) => { asked.push(x); return o; }, update: (v) => { q.set = v; return o; }, insert: async (v) => { logged.push(v); return { data: null, error: null }; }, eq: (k, v) => { q.f.push([k, v]); return o; }, neq: () => o,
          then: (yes) => { const l = hit(); if (q.set) l.forEach((r) => { r.enabled = q.set.enabled; }); yes({ data: l.map((r) => ({ ...r })), error: null }); } };
        return table === 'decision_log' ? { insert: o.insert } : o;
      };
      return { asked, logged, rows, sb: { from } };
    };
    const { say } = C('owner/supabase/write.ts'), s = { shopId: 3, userId: 'u', name: 'Joseph', role: 'owner' }, row = (provider, environment, enabled) => ({ provider, environment, enabled });
    const m = bank([row('mtn', 'production', false), row('airtel', 'sandbox', false)]), test_ = bank([row('mtn', 'sandbox', false)]);
    await say({ sb: m.sb, s }, { do: 'setPayments', on: true, key: 'k' });
    eq([m.rows.map((r) => r.enabled), m.logged.map((l) => [l.task, l.ref.id, l.before, l.after])], [[true, false], [['setup.set', 'mtn', { enabled: false }, { enabled: true }]]], 'on: the live keys, never test ones beside them; one line in the log');
    await say({ sb: m.sb, s }, { do: 'setPayments', on: true, key: 'k' });
    eq(m.logged.length, 1, 'sent twice, logged once');
    t.check(!m.asked.some((x) => /credentials|\*/.test(x)), 'the keys are never read');
    t.check(await refused(say({ sb: bank([]).sb, s }, { do: 'setPayments', on: true, key: 'k' }), 'Add the keys on the desk') && await refused(say({ sb: test_.sb, s }, { do: 'setPayments', on: true, key: 'k' }), 'Test keys only') && !test_.rows[0].enabled, 'no keys, or test keys only: refused, and off');
    // Pay by the week or day keeps its basis, and the month's total is Accounts' own sum.
    const paid = { ...b, people: b.people.map((p) => (p.id === 'JN' ? { ...p, pay: 140000, per: 'weekly' } : p.id === 'MK' ? { ...p, pay: 20000, per: 'daily' } : p)) }, pay = { do: 'savePerson', person: { id: 'JN', pay: 150000 } };
    eq([R.wages(paid) - R.wages(b), W.tells(paid, pay).words, ahead(paid, pay, now).people.find((p) => p.id === 'JN').per], [600000 + 600000 - 1400000, 'Pay · Joy · 150,000 a week', 'weekly'], 'a week, a day, and what they come to in a month');
    const w2 = demo();
    t.check(await refused(w2.say({ do: 'savePerson', person: { id: 'JN', phone: '0772 000 111' }, key: 'p1' }), 'Musa has that phone') && await refused(w2.say({ do: 'savePerson', person: { id: 'JN', phone: '07' }, key: 'p2' }), 'That phone number does not look right'), 'a phone in the team already, or not a number: refused in a sentence');
  }

  /* ---- Undo, sending, offline ---- */
  const MARK = { do: 'stepIn', actId: '28', value: null };
  const rig = (more, o = {}) => { const src = o.src || demo(more); return { src, a: new Says({ send: o.send || (async (s) => { await src.say(s); return src.books(); }), store: o.store || memoryStore(), left: null, now: src.now, held: new Held(HOLD) }) }; };
  {
    const x = rig(''), k = x.a.say(MARK, '25% again', 'Ruth');
    eq([x.a.list[0].state, x.a.unsent, x.src.got.length], ['held', true, 0], 'held: the server has nothing');
    t.check(x.a.undo(k), 'Undo while held'); await sleep(HOLD * 3);
    eq([x.src.got.length, x.a.list.length], [0, 0], 'undone sends nothing');
    const k2 = x.a.say(MARK, '25% again', 'Ruth'); await sleep(HOLD * 3);
    eq([x.src.got.map((g) => g.key), x.a.unsent, x.a.undo(k2)], [[k2], false, false], 'after the hold it goes, once, with its key; no Undo then');
    eq([waits(MARK), waits({ do: 'setTask' }), waits({ do: 'setNumber', set: 'priceReview' }), waits({ do: 'setNumber', set: 'receiptFooter' }), waits({ do: 'setGoal' }), waits({ do: 'savePerson', person: { name: 'A' } }), waits({ do: 'savePerson', person: { id: 'RN', off: true } })], [true, true, true, false, false, false, true], 'what has the 10 seconds');
    x.a.now({ do: 'setGoal', month: '2026-11-01', amount: 110000000 }, 'Set', 'Ruth'); await sleep(5);
    eq(x.src.got.length, 2, 'a goal goes at once');
  }
  {
    const store = memoryStore(), x = rig('&offline=1', { store }), k = x.a.say(MARK, '25% again', 'Ruth'); await sleep(HOLD * 3);
    eq([x.a.list[0].state, x.src.got.length], ['kept', 0], 'no signal: kept on the phone');
    const y = rig('', { store }); await y.a.start(); await y.a.flush(); await sleep(HOLD); await y.a.flush();
    eq([y.src.got.map((g) => g.key), y.a.unsent], [[k], false], 'then sent once, with the key it had');
  }
  {
    let sent = 0; const src = demo(), x = rig('', { src, send: async (s) => { sent += 1; await src.say(s); if (sent === 1) { const e = C('datasource.ts').dataError('offline', 'lost'); throw e; } return src.books(); } });
    x.a.say(MARK, '25% again', 'Ruth'); await x.a.leave(); await x.a.flush();
    eq([sent, src.got.length], [2, 1], 'an answer lost on the way: sent again, booked once');
    const r = rig('&refuse=1'), k = r.a.say(MARK, '25% again', 'Ruth'); await sleep(HOLD * 3);
    eq([r.a.list[0].state, r.a.list[0].why], ['refused', 'Ruth has changed it since'], 'refused, with the reason');
    r.a.drop(k); eq(r.a.unsent, false, 'and put down');
  }
  {
    const was = JSON.stringify(b), n = ahead(b, MARK, now), off = ahead(b, { do: 'setTask', role: 'manager', task: 'invoice.void', on: false }, now);
    eq([JSON.stringify(b) === was, n.log.acts.find((a) => a.id === '28').answered, off.off.length, b.off.length], [true, null, 1, 0], 'shown before it is sent, the books untouched');
  }

  /* ---- the database's shapes ---- */
  {
    eq([shapeOf(3, { defaultMarkup: { wholesaleValue: 25 } }), shapeOf(4, { credit_limit: 1500000, terms_days: 14 }), shapeOf(2, null), shapeOf(19, { goal: { who: 'u', aim: 9 } }), shapeOf(19, { goals: [{ aim: 5 }, { aim: 7 }] }), shapeOf(6, { how: 'credit' })], [{ wholesaleValue: 25 }, { limit: 1500000, terms: 14 }, null, { who: 'u', aim: 9 }, { aim: 7 }, { how: 'credit' }], 'before and after, unwrapped');
    const a = actOf({ id: 9, at: '2026-10-17T08:41:00Z', day: '2026-10-17', who: { id: 'u1', name: 'Ruth Nakato', role: 'manager' }, task: 'markup.set', kind: 2, word: 'Markup', title: 'Cement 50 kg' });
    t.check(a.id === '9' && a.step === 'call' && a.lines.length === 0 && a.answered === null && a.ref.order === null, 'an act with fields missing is whole, and never offers a step it was not given');
    t.check(typeof groupLines === 'function', 'the log before 0203');
  }

  /* ---- the push, the routes, sizes ---- */
  {
    const list = ROUTES.map((x) => x.id);
    t.check(new Set(list).size === list.length && list.length === 18, 'every route once');
    eq([P.pushRoute({ kind: 'owner.digest' }).id, P.pushRoute({ kind: 'anything' }).id, P.readPush('#push=owner.digest').kind], ['today', 'today', 'owner.digest'], 'the evening summary opens Today');
    t.check(!!route('log/act'), 'a decision has a page');
    const files = [], walk = (p) => fs.readdirSync(p, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(p, e.name)) : files.push(path.join(p, e.name))));
    walk(path.join(ROOT, 'src/core/owner')); walk(path.join(ROOT, 'src/apps/owner'));
    eq(files.filter((f) => fs.readFileSync(f, 'utf8').split('\n').length > 500).map((f) => path.basename(f)), [], 'no Owner file is over 500 lines');
    eq(files.filter((f) => f.endsWith('.css') && /font-size:\s*(?:[0-9]|1[01])px/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f)), [], 'no text under 12 px');
    // reads the built owner.html
    const page = read('owner.html');
    t.check(!page.includes('Kyaligonza') && !page.includes('Mukasa Hardware'), 'the built page has no sample shop');
  }
  process.exit(t.done() ? 1 : 0);
})();
