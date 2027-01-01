'use strict';
/* A closed day in the Accounts app: the count once, three tiles, three things to do (Kevin, 1 Jan 2027: "build two"). Walks the built accounts.html at 360 px. */
const path = require('path');
(async () => {
  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip: the walk (Playwright is not installed here)'); return; }
  let bad = 0;
  const check = (ok, what, more) => { console.log(`${ok ? 'ok    ' : 'not ok'} - ${what}${ok || !more ? '' : ' · ' + more}`); if (!ok) bad++; };
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 780 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  const text = () => p.evaluate(() => document.querySelector('.ow-a-cash.docked').innerText.replace(/\s+/g, ' '));
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ow-a-cash-tile, .ow-a-cash-head')].every((e) => e.scrollWidth <= e.clientWidth && [...e.children].every((c) => c.getBoundingClientRect().right <= e.getBoundingClientRect().right + 1)));
  await p.goto('file://' + path.join(__dirname, '..', 'accounts.html') /* reads the built accounts.html */ + '?demo&state=1812'); await p.waitForTimeout(1200);
  await p.getByText('Cash book', { exact: true }).last().click(); await p.waitForTimeout(600);
  await p.getByText('Closed', { exact: true }).first().click(); await p.waitForTimeout(600);
  let t = await text();
  check(/Closed 18:07/.test(t) && /Counted 5,000 short UGX 12,249,000/i.test(t) && await p.locator('.ow-a-cash-tile').count() === 3, 'when it closed, the total, and three accounts', t);
  check((t.match(/5,000 short/g) || []).length === 2 && !/Agrees/.test(t) && await p.locator('.ow-a-cash-tile.apart.cash').count() === 1, 'the day and the one account that is apart say so; the others say nothing', t);
  check(await p.evaluate(() => new Set([...document.querySelectorAll('.ow-a-cash-tile b')].map((e) => getComputedStyle(e).fontSize)).size) === 1 && await fits(), 'the three amounts are one size, and nothing is cut');
  await p.getByRole('button', { name: 'The sums' }).click(); await p.waitForTimeout(300);
  check(await p.locator('.ow-a-cash-sums tfoot').isVisible() && /Opening/.test(await text()), 'The sums open under the buttons');
  await p.getByRole('button', { name: 'Open again' }).click(); await p.waitForTimeout(300);
  check(/Open Sat 17 Oct again/.test(await text()) && await p.getByRole('button', { name: 'Keep closed' }).count() === 1, 'Open again brings the slide, and can be put away');
  await p.getByRole('button', { name: 'Keep closed' }).click(); await p.waitForTimeout(200);
  check(!/Open Sat 17 Oct again/.test(await text()), 'put away');
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(300);
  check(await fits(), 'nothing is cut at 320 px');
  await p.getByRole('button', { name: 'Cash book' }).first().click(); await p.waitForTimeout(500);
  check(await p.locator('.ow-a-cash.docked').count() === 0, 'Cash book opens the day’s lines');
  check(!errors.length, `no page errors ${errors.join('; ')}`);
  await b.close();
  if (bad) { console.log(`\n${bad} check(s) failed in a closed day.`); process.exit(1); }
  console.log('\nAll closed day checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
