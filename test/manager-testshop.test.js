#!/usr/bin/env node
'use strict';
/*
 * The Manager app end to end on real books: the test shop (tools/test-shop/README.md), the hand run of
 * docs/canvas/manager/review/test-shop-1.md made repeatable.
 *
 *   bash tools/test-shop/setup.sh      (once, to start the shop; this test runs it again first)
 *   node tools/build-app.js manager && node test/manager-testshop.test.js [only …]
 *
 * Skips (exit 0, one "skip" line) unless the test shop answers: Postgres at host=/var/tmp/owshop port=5498
 * dbname=shop, and the front door on :54321. Then, from a fresh shop (setup.sh), as Ruth at 360 px
 * (tools/test-shop/open.cjs):
 *   1. D-2 with no signal (the routes really cut: F12): the slide needs signal, the tap is kept and nothing
 *      reaches the books; the signal back sends it once
 *   2. the other nineteen decisions, each with its primary answer (the row's pill, or Open and the sheet: a
 *      real drag of the red knob), its 10 s Undo run out; after each, by SQL (test/e2e/shop-decisions.cjs):
 *      the row changed as its W-number says, the push to the asker with the agreed word, the owner's log
 *      line, and nothing else moved (every public table diffed)
 *   3. Undo writes nothing; two phones on one ask: "Someone else just did this"; Grace (sales) is told
 *      "This login is not in the Manager"
 *   4. the askers' apps on screen (store.html as Musa, next/sales.html as Grace and Faith)
 *   5. the five kept jobs: Details, a markup step, Move it on (and a gate refusal), Give a trip, an opening balance
 * With the decisions, the taps per decision: every tap and drag from Today to the sent answer (shop-drive.cjs
 * k.taps; a slide is 1), against day.md "From the app" (read from the file) less the tap that opens the app. A
 * slide decision's pill is Open (spec §8 Q8, kept by Kevin), so a slide may take 1 more; a decision whose path is
 * longer than day.md by design names why (tapsKnown) and is reported as known.
 * A "known" line is a check that fails for a reason outside this app (a server word that waits on a migration,
 * an asker app's own words): it does not fail the run, but it does once it holds, so the list only shrinks.
 */
const path = require('path');
const D = require('./e2e/shop-db.cjs');

const TAG = 'manager on the test shop';

(async () => {
  const why = await D.down();
  if (why) { console.log(`skip: ${TAG}: ${why} (bash tools/test-shop/setup.sh starts it)`); return 0; }
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log(`skip: ${TAG}: Playwright is not installed here`); return 0; }
  // This test reads the built manager.html (switched 2026-12-28), never the old page.
  if (!require('fs').existsSync(path.join(D.ROOT, 'manager.html'))) { console.error(`${TAG}: manager.html is missing (node tools/build-app.js manager)`); return 1; }

  const K = require('./e2e/shop-drive.cjs');
  const { DECISIONS, judge, dayTaps } = require('./e2e/shop-decisions.cjs');
  const DAY = dayTaps(require('fs').readFileSync(path.join(D.ROOT, 'docs/audit/manager/day.md'), 'utf8'));
  const E = require('./e2e/shop-edges.cjs');
  const A = require('./e2e/shop-askers.cjs');
  const J = require('./e2e/shop-jobs.cjs');
  const only = process.argv.slice(2);
  const on = (part) => !only.length || only.includes(part);

  const res = { pass: 0, fail: [], known: [], fixed: [] };
  const t = {
    check(ok, m, detail) {
      if (ok) { res.pass++; console.log(`  ok    ${m}`); } else { res.fail.push(m); console.log(`  FAIL  ${m}${detail != null ? `\n        got: ${String(detail).replace(/\s+/g, ' ').slice(0, 400)}` : ''}`); }
    },
    known(ok, m, why2) {
      if (ok) { res.fixed.push(m); console.log(`  FAIL  ${m}: now holds; take it off the known list (${why2})`); } else { res.known.push(m); console.log(`  known ${m}: ${why2}`); }
    },
  };
  const take = (checks) => checks.forEach((c) => (c.known ? t.known(c.ok, c.m, c.known) : t.check(c.ok, c.m)));

  // SHOP_NO_SETUP=1 runs on the shop as it is (to run one part again on a shop an earlier run left).
  if (process.env.SHOP_NO_SETUP) D.sql('select 1'); else { console.log(`${TAG}: setting up the shop (tools/test-shop/setup.sh)`); D.setup(); }
  const browser = await pw.chromium.launch();
  const t0 = Date.now();
  const k = await K.phone({ browser });
  const perDecision = [];
  const tapRows = [];
  /** Its taps against day.md: the figure less opening the app (+1 for a slide: Open + the slide, spec Q8). */
  const tapCheck = (x, taps, slides) => {
    const key = x.day || x.d, day = DAY[key];
    const m = `${x.d} ${x.name}: ${taps} tap${taps === 1 ? '' : 's'} from Today`;
    if (day == null) { t.check(false, `${m}: ${key} has a figure in day.md "From the app"`); return; }
    const budget = day - 1 + (slides ? 1 : 0);
    tapRows.push([`${x.d} ${x.name}`, key === x.d ? `${day}` : `${day} (${key.slice(x.d.length + 1)})`, budget, taps, slides]);
    if (x.tapsKnown && taps > budget) t.known(false, `${m}, day.md ${day} less opening = ${budget}`, x.tapsKnown);
    else t.check(taps <= budget, `${m}, within day.md ${day} less opening${slides ? ' + the slide\'s Open (Q8)' : ''} = ${budget}`, `${taps} > ${budget}`);
  };
  /** One decision: answered on screen, its Undo run out, then judged on the diff of every table. */
  const answerOne = async (x) => {
    console.log(`\n[${x.d} ${x.name}]`);
    const n = res.fail.length;
    const a = D.snap();
    let said = '';
    const t0 = k.taps, s0 = k.slides;
    try {
      said = x.how === 'pill' ? await K.pill(k, x.row) : await x.how(k);
      await k.p.waitForTimeout(K.SENT_MS);
    } catch (e) { t.check(false, `${x.d} ${x.name}: answered on screen`, String(e.message || e).split('\n')[0]); }
    take(judge(x, D.diff(a, D.snap()), said));
    tapCheck(x, k.taps - t0, k.slides - s0);
    perDecision.push([`${x.d} ${x.name}`, res.fail.length === n]);
  };
  try {
    if (on('decisions')) await K.openLists(k);
    if (on('decisions')) t.check((await k.p.locator('.mg-today-rowwrap').count()) === DECISIONS.length, `Ruth signs in: ${DECISIONS.length} decisions wait on Today (the tester's 20 and D-32, 0184 §12)`);
    if (on('decisions')) {
      console.log('\n[D-2 with no signal]');
      const before = res.fail.length;
      const r2 = await E.offlineD2(t, k);
      take(E.d2(r2));
      tapCheck(DECISIONS.find((x) => x.d === 'D-2'), r2.taps, 0);
      perDecision.push(['D-2 Price coming #0562 (offline, then sent)', res.fail.length === before]);
      for (const x of DECISIONS.filter((d) => !d.offline && !d.late)) await answerOne(x);
      const http = k.errors.filter((e) => e.status >= 400 || e.page);
      t.check(!http.length, 'the twenty: no HTTP ≥ 400 and no page error', JSON.stringify(http));
    }
    if (on('edges')) {
      // D-7's limit for Ggaba covers their other orders too since 24 Dec, so D-3 leaves no hold on #0572 any more:
      // the edges need one, so the limit goes under that order (540,000), as a Manager could set it.
      D.sql("update customers set credit_limit = 500000 where id = 'C005'");
      await k.p.reload(); await k.p.waitForTimeout(3500);
      console.log('\n[Undo]'); await E.undo(t, k);
      console.log('\n[Two phones, one ask]'); await E.race(t, k, browser);
      console.log('\n[A login that is not a Manager\'s]'); await E.notManager(t, browser);
    }
    if (on('decisions')) for (const x of DECISIONS.filter((d) => d.late)) await answerOne(x);
    if (on('askers')) {
      console.log('\n[The askers\' apps]');
      await A.store(t, browser); await A.grace(t, browser); await A.faith(t, browser);
    }
    if (on('jobs')) {
      for (const [name, fn] of Object.entries(J)) { console.log(`\n[Job: ${name}]`); await k.p.evaluate(() => sessionStorage.removeItem('ow-manager-view')); await k.p.reload(); await k.p.waitForTimeout(3500); await fn(t, k); }
    }
  } catch (e) {
    t.check(false, 'the run went to its end', String(e.stack || e).split('\n').slice(0, 3).join(' '));
  } finally {
    await k.close();
    await browser.close();
  }
  if (tapRows.length) {
    console.log('\nTaps per decision (from Today to the sent answer; day.md "From the app" counts opening the app too):');
    console.log(`  ${'decision'.padEnd(48)} ${'day.md'.padEnd(16)} ${'allowed'.padEnd(8)} measured`);
    for (const [n, day, budget, taps, sl] of tapRows) console.log(`  ${n.padEnd(48)} ${day.padEnd(16)} ${String(budget + (sl ? ' (Q8)' : '')).padEnd(8)} ${taps}${sl ? ' (1 slide)' : ''}${taps > budget ? '  ← above' : ''}`);
  }
  console.log('\nPer decision:');
  for (const [n, ok] of perDecision) console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}`);
  console.log(`\n${TAG}: ${res.pass} checks passed, ${res.fail.length} failed, ${res.known.length} known, in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (res.fixed.length) console.log(`  known checks that now hold (take them off): ${res.fixed.join('; ')}`);
  return res.fail.length || res.fixed.length ? 1 : 0;
})().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
