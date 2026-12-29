'use strict';
/* The same app on a database without 0203 (spec §8), part of test/owner-app-db.test.js: it reads, does what the old functions can, and says what waits. */
const path = require('path');
const { ROOT } = require('./_extract');

module.exports = async ({ t, same, S, WHO, C, at, theDay, open, ownerSupabase, later, now, OLD }) => {
  const R = C('owner/rules.ts'), W = C('owner/words.ts'), L = require(path.join(ROOT, 'src/apps/owner/log/rules.ts')), TM = require(path.join(ROOT, 'src/apps/owner/team/rules.ts'));
  const NEXT = 'This comes with the next update (0203)', x = await open(OLD), { sb, j, pushes } = x;
  await theDay(x);
  same(await j(`select count(*) from pg_proc where proname in ('owner_log_days', 'owner_set_goal', 'owner_save_person', 'delete_check')`), 0, 'before 0203: this database has none of it');
  sb.who.id = WHO.JOSEPH;
  const app = ownerSupabase(); await app.session();
  let b = await app.books();
  same(sb.asked.filter((q) => q.error).map((q) => q.what), ['rpc owner_log_days'], 'before 0203: the first read misses the log’s function, and nothing else');
  console.log(`info   - first load before 0203: ${sb.asked.length} requests, ${sb.asked.reduce((s, q) => s + q.bytes, 0)} bytes`);
  const pos = await j(`ow_cash_position('${S}', '2026-10-17')`);
  same([b.ready, R.moneySays(b, now()).hand, b.log.days.length, b.people.length], [false, pos.cash.book + pos.momo.book + pos.bank.book, 7, 13], 'the money, the week and the team are read');
  const kinds = [...new Set(b.log.acts.map((a) => a.kind))].sort((p, q) => p - q);
  t.check(b.log.acts.length > 15 && [2, 3, 4, 5, 6, 9, 10, 11, 19, 22].every((k) => kinds.includes(k)), `the lines are grouped on the phone: ${b.log.acts.length} decisions, kinds ${kinds.join(' ')}`);
  same(b.log.acts.filter((a) => {
    const f = R.figuresOf(a), said = [a.word, a.title, f.was, f.now, L.whoOf(b, a).name, L.plainName(a), L.figureHead(a), W.stepWords(a, null), R.shortTitle(a)];
    L.choiceOf(b, a); L.trail(b, a); L.goneOf(b, a); L.limitUse(b, a); L.priced(b, a); L.callFor(b, a); R.askBehind(b, a); R.sameThing(b, a);
    return !a.word || !a.title || !a.who.name || a.heard.length || said.some((s) => /undefined|NaN|\[object/.test(String(s)));
  }).map((a) => `${a.kind} ${a.word} ${a.title}`), [], 'each has its words, and every page can draw it');
  await pushes();

  let nth = 0;
  const does = async (what, s, sql, want, screen, seen) => {
    later(); const told = W.tells(b, s);
    try { await app.say({ ...s, key: `old-key-${nth += 1}` }); } catch (e) { t.check(false, `before 0203, ${what}: refused: ${e.message} (${e.code})`); return; }
    b = await app.books();
    same([await j(sql), screen(b), told.who, await pushes()], [want, seen, [], []], `before 0203, ${what}: done, shown, and nobody is told, as the phone said`);
  };
  const act = (word, title) => b.log.acts.find((a) => a.word === word && (!title || a.title === title)), said = (id) => (y) => { const a = y.log.acts.find((q) => q.id === id); return a.answered && a.answered.now; };
  for (const [what, a, value, sql, want, seen] of [
    ['a markup put back', act('Markup', 'Cement 50 kg'), null, `select wholesale_markup_value from products where id = 'P1'`, 25, '25%'],
    ['a retail markup set', act('Markup', 'Iron sheet G28'), { retailMarkupType: 'percent', retailMarkupValue: 40 }, `select retail_markup_value from products where id = 'P4'`, 40, '40%'],
    ['the hold put back', act('Hold credit after'), null, `select presets #> '{creditHold,days}' from app_settings`, 21, '21 days'],
  ]) { t.check(a.step === 'set', `${what}: the act offers it`); await does(what, { do: 'stepIn', actId: a.id, value }, sql, want, said(a.id), seen); }
  await does('a job off', { do: 'setTask', role: 'manager', task: 'invoice.void', on: false }, 'select count(*) from shop_task_off', 1, (y) => y.off.length, 1);
  await does('prices a day', { do: 'setNumber', set: 'priceReview', value: { perDay: 9 } }, `select presets #> '{priceReview,perDay}' from app_settings`, 9, (y) => y.numbers.prices, 9);
  await does('the shop’s markup', TM.numbersOf(b).find((n) => n.key === 'markup').say(30), `select presets #> '{defaultMarkup,wholesaleValue}' from app_settings`, 30, (y) => y.numbers.markup.wholesaleValue, 30);
  await does('the hold', { do: 'setHold', value: { on: true, days: 14 } }, `select presets #> '{creditHold,days}' from app_settings`, 14, (y) => y.numbers.hold.days, 14);

  const waits = async (what, fn, words = NEXT, code = 'needs-0203') => {
    later(); const n = await j('select count(*) from decision_log'); let e = null;
    try { await fn(); } catch (y) { e = y; }
    same([e && e.kind, e && e.message, e && e.code, await j('select count(*) from decision_log') - n], ['refused', words, code, 0], `before 0203, ${what}: “${words}”, and nothing moved`);
  };
  const say = (s) => () => app.say({ ...s, key: `old-key-${nth += 1}` }), limit = act('Limit', 'Ggaba Stores');
  same([limit.step, limit.instead], ['call', NEXT], 'a limit says it is coming, on the act itself');
  await waits('a limit put back', say({ do: 'stepIn', actId: limit.id, value: null }));
  await waits('the shop’s goal', say({ do: 'setGoal', month: '2026-11-01', amount: 5 }));
  await waits('a hire', say({ do: 'savePerson', person: { name: 'Allan Mugisha', role: 'sales' } }));
  await waits('off today', say({ do: 'savePerson', person: { id: 'W9', off: true } }));
  await waits('the delete check', () => app.deleteCheck('customer', 'C5'));
  await waits('a delete', () => app.deleteForGood('customer', 'C5', 'Mukono Roofing', 'gone-0001'));
  sb.functions.answer = { data: null, error: { message: 'non-2xx', context: { json: async () => ({ error: 'An email address is needed' }) } } };
  await waits('a link', () => app.link('W8'), 'Send link comes with the next update');
  await waits('payments with no keys', say({ do: 'setPayments', on: true }), 'Add the keys on the desk', '');
  same((await app.log('2026-10-16', '2026-10-17')).acts.length >= b.log.acts.length, true, 'older days are read too');
  x.close();
};
