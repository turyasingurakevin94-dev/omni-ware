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
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ax-tile, .ow-a-cash-head')].every((e) => e.scrollWidth <= e.clientWidth && [...e.children].every((c) => c.getBoundingClientRect().right <= e.getBoundingClientRect().right + 1)));
  await p.goto('file://' + path.join(__dirname, '..', 'accounts.html') /* reads the built accounts.html */ + '?demo&state=1812'); await p.waitForTimeout(1200);
  await p.getByText('Cash book', { exact: true }).last().click(); await p.waitForTimeout(600);
  await p.getByText('Closed', { exact: true }).first().click(); await p.waitForTimeout(600);
  let t = await text();
  check(/Closed 18:07/.test(t) && /Counted 5,000 short UGX 12,249,000/i.test(t) && await p.locator('.ax-tile').count() === 3, 'when it closed, the total, and three accounts', t);
  check((t.match(/5,000 short/g) || []).length === 2 && !/Agrees/.test(t) && await p.locator('.ax-tile.apart .of-cash').count() === 1, 'the day and the one account that is apart say so; the others say nothing', t);
  check(await p.evaluate(() => new Set([...document.querySelectorAll('.ax-tile b')].map((e) => getComputedStyle(e).fontSize)).size) === 1 && await fits(), 'the three amounts are one size, and nothing is cut');
  await p.getByRole('button', { name: 'The sums' }).click(); await p.waitForTimeout(300);
  check(await p.locator('.ow-a-cash-sums tfoot').isVisible() && /Opening/.test(await text()), 'The sums open under the buttons');
  await p.getByRole('button', { name: 'Open again' }).click(); await p.waitForTimeout(450);
  check(/Open Sat 17 Oct again/.test(await text()) && await p.getByRole('button', { name: 'Keep closed' }).count() === 1, 'Open again brings the slide, and can be put away');
  await p.getByRole('button', { name: 'Keep closed' }).click(); await p.waitForTimeout(200);
  check(!/Open Sat 17 Oct again/.test(await text()), 'put away');
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(300);
  check(await fits(), 'nothing is cut at 320 px');
  await p.getByRole('button', { name: 'Cash book' }).first().click(); await p.waitForTimeout(500);
  check(await p.locator('.ow-a-cash.docked').count() === 0, 'Cash book opens the day’s lines');

  /* Close the day (canvas A; Kevin, 1 Jan 2027: "build a") */
  await p.setViewportSize({ width: 360, height: 780 });
  const open = async (state) => { await p.goto('file://' + path.join(__dirname, '..', 'accounts.html') /* reads the built accounts.html */ + '?demo&state=' + state); await p.waitForTimeout(1500); };
  const sheet = () => p.evaluate(() => document.querySelector('.ow-a-cash-close').innerText.replace(/\s+/g, ' '));
  const keys = async (l) => { await p.locator('.ow-a-cash-close input.ow-typeover').focus(); await p.keyboard.type(l.join(''), { delay: 20 }); await p.waitForTimeout(120); };
  const fine = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ow-a-cash-close :is(.ax-ask, .ax-tile, .n)')].every((e) => e.scrollWidth <= e.clientWidth) && [...document.querySelectorAll('.ow-a-cash-close button:not(.ow-full-back)')].every((e) => e.offsetHeight >= 44 || e.closest('.ow-slide')));
  const slide = async () => { const k = await p.locator('.ow-a-cash-countf .ow-knob').boundingBox(); await p.mouse.move(k.x + 20, k.y + 20); await p.mouse.down(); await p.mouse.move(350, k.y + 20, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(2500); };
  await open('1805'); await p.getByText('Cash book', { exact: true }).last().click(); await p.waitForTimeout(800);
  check(/Cash counted Book 278,000 UGX 0/i.test(await sheet()) && /Count the cash/.test(await sheet()) && await fine(), 'it opens on the cash, with what the book says', await sheet());
  await keys(['2', '7', '3', '000']);
  check(/5,000 short UGX 273,000/i.test(await sheet()) && /Is Mobile the same\?/.test(await sheet()), 'the gap shows as it is typed; the slide says what is left', await sheet());
  await p.getByRole('button', { name: 'Mobile: the same' }).click(); await p.getByRole('button', { name: 'Bank: the same' }).click(); await p.waitForTimeout(300);
  check(await p.locator('.ow-a-cash-close input.ow-typeover').count() === 0 && await p.locator('.ow-a-cash-close .ax-tile').count() === 3 && /The cash today .*Should be 278,000 Behind the gap/.test(await sheet()) && /Close, 5,000 short/.test(await sheet()) && await fine(), 'all counted: the keys go, the three tiles, and how the cash came to the book', await sheet());
  await p.getByRole('button', { name: 'Count Cash again' }).click(); await p.waitForTimeout(200);
  for (let i = 0; i < 6; i++) await p.keyboard.press('Backspace');
  check(/Count the cash/.test(await sheet()), 'rubbed out, it cannot close');
  await keys(['2', '7', '8', '000']);
  check(/Agrees UGX 278,000/i.test(await sheet()) && /Close, it agrees/.test(await sheet()), 'the right cash: it agrees', await sheet());
  await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(200);
  check(await fine(), 'nothing is cut on a small phone'); await p.setViewportSize({ width: 360, height: 780 });
  await slide();
  check(await p.locator('.ow-a-cash-close').count() === 0 && /Closed/.test(await text()) && /Counted/i.test(await text()), 'the slide closes the day', await p.evaluate(() => document.body.innerText.slice(0, 200)));
  await open('0802');
  // The app opens where it was left: off the count, to Friday.
  if (await p.locator('.ow-a-cash-close').count()) { await p.locator('.ow-a-cash-counth .t button').click(); await p.waitForTimeout(600); }
  await p.getByText('Cash book', { exact: true }).last().click(); await p.waitForTimeout(600); await p.getByRole('button', { name: /Fri 16/ }).first().click(); await p.waitForTimeout(800);
  check(/Close Fri 16 Oct Not closed yet/.test(await sheet()) && await fine(), 'a day left open is the same sheet, with its own name', await sheet());
  check(!errors.length, `no page errors ${errors.join('; ')}`);
  await b.close();
  if (bad) { console.log(`\n${bad} check(s) failed in a closed day.`); process.exit(1); }
  console.log('\nAll closed day checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
