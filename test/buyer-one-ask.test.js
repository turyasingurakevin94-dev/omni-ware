'use strict';
/* Items nobody sells yet with one best supplier are one row and one Ask (Kevin, 1 Jan 2027: five items took five taps). Walks the built buyer.html. */
const path = require('path');
(async () => {
  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip: the walk (Playwright is not installed here)'); return; }
  let bad = 0;
  const check = (ok, what, more) => { console.log(`${ok ? 'ok    ' : 'not ok'} - ${what}${ok || !more ? '' : ' · ' + more}`); if (!ok) bad++; };
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 780 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto('file://' + path.join(__dirname, '..', 'buyer.html') /* reads the built buyer.html */ + '?demo&app=1&alone=1'); await p.waitForTimeout(1200);
  const text = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const asks = p.getByRole('button', { name: /^Ask .*, \d+ lines$/ }), n = await asks.count(), t0 = await text(), jobs = () => text().then((x) => Number((x.match(/Needs you (\d+) job/) || [0, 0])[1]));
  check(n >= 1, 'several items for one supplier have one Ask', t0);
  const j0 = await jobs(), name = (await asks.first().getAttribute('aria-label')).match(/^Ask (.*), (\d+) lines$/);
  await p.getByRole('button', { name: `${name[1]}, ${name[2]} items: see them` }).click(); await p.waitForTimeout(200);
  check(await p.locator('.ow-b-today-several button').count() === Number(name[2]) && await p.evaluate(() => document.documentElement.scrollWidth <= 360), 'the words open the items, each with its other ways');
  await asks.first().click(); await p.waitForTimeout(3500);
  check(await p.getByRole('button', { name: `Ask ${name[1]}, ${name[2]} lines` }).count() === 0 && await jobs() === j0 - 1, 'one tap asks for all of them', await text());
  check(!errors.length, `no page errors ${errors.join('; ')}`);
  await p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' }).catch(() => {});
  await b.close();
  if (bad) { console.log(`\n${bad} check(s) failed in one ask.`); process.exit(1); }
  console.log('\nAll one ask checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
