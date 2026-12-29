'use strict';
/*
 * The Log's own rules (src/apps/owner/log/rules.ts), on the owner's sample day: pure, no browser.
 *   node test/owner-log.test.js
 */
const path = require('path');
const { pathToFileURL } = require('url');
const at = (f) => import(pathToFileURL(path.join(__dirname, '..', f)).href);
let bad = 0, n = 0;
const eq = (got, want, m) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { bad++; console.log(`  x ${m}\n      got  ${g}\n      want ${w}`); } };

(async () => {
  const L = await at('src/apps/owner/log/rules.ts'), { ownerDemo } = await at('src/core/owner/demo/index.ts');
  const b = await ownerDemo('?demo&state=1905', { instant: true }).books(), act = (id) => b.log.acts.find((a) => a.id === id);

  eq([L.weekStart('2026-10-17'), L.weekStart('2026-10-18'), L.weekStart('2026-10-12')], ['2026-10-12', '2026-10-12', '2026-10-12'], 'a week starts on Monday, a Sunday ends it');
  eq([L.lastOf('2026-02-10'), L.lastOf('2026-12-31'), L.monthStep('2026-01-01', -1), L.monthStep('2026-12-01', 1)], ['2026-02-28', '2026-12-31', '2025-12-01', '2027-01-01'], 'months across a year');
  const cells = L.monthCells('2026-10-01');
  eq([cells.filter((d) => !d).length, cells.length], [3, 34], 'October 2026 starts on a Thursday and has 31 days');

  eq(L.around(20, 25, 0, 500), [20, 21, 22, 23, 24, 25, 26, 27], 'eight markups hold 20 and 25');
  for (const [now, was] of [[20, null], [22.5, 25], [200, 5], [1, 1], [0, 500], [365, 300]]) {
    const l = L.around(now, was, 0, 500);
    eq([l.includes(now), was == null || l.includes(was), l.length <= 8, new Set(l).size === l.length, l.every((v, i) => v >= 0 && v <= 500 && (!i || v > l[i - 1]))], [true, true, true, true, true], `tiles around ${now}, was ${was}`);
  }
  const s = L.sums(3000000, 2000000, 1240000);
  eq([s.includes(3000000), s.includes(2000000), s.includes(1240000), s.every((v, i) => !i || v > s[i - 1])], [true, true, true, true], 'a limit’s tiles hold now, was and used');

  const p = L.priced(b, act('28'));
  eq(p, { cost: 34000, unit: 'bag', was: 42500, now: 40800 }, 'cement: 42,500 then 40,800 a bag');
  eq(L.priceWith(34000, { wholesaleMarkupType: 'fixed', wholesaleMarkupValue: 5000 }), 39000, 'a fixed markup is added, never a percent');
  const u = L.limitUse(b, act('3'));
  eq([u.limit, u.used, u.left, u.days, u.from, u.due], [1500000, 1240000, 260000, 14, '2026-10-18', '2026-10-31'], 'Nansana: 260,000 left, 14 days to Sat 31 Oct');
  const g = L.goneOf(b, act('25'));
  eq(g, { total: 320000, paid: 200000, paidWord: 'Paid, refunded', never: 120000, owed: { was: 878000, now: 758000 } }, 'Kato: 200,000 back, 120,000 never paid, owed 878,000 then 758,000');
  eq(L.trail(b, act('25')).map((a) => a.id), ['25', '27'], 'the void, then its refund');
  eq([L.callFor(b, act('31')).id, L.callFor(b, act('25')).id, L.callFor({ ...b, me: 'RN' }, act('25'))], ['RN', 'RN', null], 'whom to call; never oneself');
  eq([L.plainName(act('28')), L.oneThing([act('28'), act('19')]), L.oneThing([act('28'), act('3')])], ['Cement', 'Cement 50 kg', null], 'short names');
  eq([L.figureHead(act('1')), L.figureHead(act('10')), L.figureHead(act('32'))], ['Price', 'Order #0556', 'The count'], 'the word over a figure');
  console.log(`owner-log: ${n - bad} of ${n} passed`);
  process.exit(bad ? 1 : 0);
})();
