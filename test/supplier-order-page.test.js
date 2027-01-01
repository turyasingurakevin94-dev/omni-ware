'use strict';
/*
 * An incoming order in the Supplier app (Kevin, 1 Jan 2027: "lets go with this design"; canvas "Supplier app: five looks
 * for an incoming order", 1 · Order page): one red-lined row on Today, the order's page, one slide; then who is coming,
 * ready, and the full Paid page. Walks the built supplier.html in the demo at 360 px.
 */
const path = require('path');
const ROOT = path.join(__dirname, '..');
(async () => {
  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip: the walk (Playwright is not installed here)'); return; }
  let bad = 0;
  const check = (ok, what, more) => { console.log(`${ok ? 'ok    ' : 'not ok'} - ${what}${ok || !more ? '' : ' · ' + more}`); if (!ok) bad++; };
  const b = await pw.chromium.launch(), errors = [], p = await b.newPage({ viewport: { width: 360, height: 780 } });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  const open = async (state) => { await p.goto('file://' + path.join(ROOT, 'supplier.html') /* reads the built supplier.html */ + '?demo&state=' + state); await p.waitForTimeout(1000); };
  const text = (sel) => p.locator(sel || 'main').last().innerText().then((x) => x.replace(/\s+/g, ' '));
  const tap = async (l) => { await l.click(); await p.waitForTimeout(500); };
  const slide = async () => { const k = await p.locator('.su-foot .ow-knob').last().boundingBox(); await p.mouse.move(k.x + 20, k.y + 20); await p.mouse.down(); await p.mouse.move(350, k.y + 20, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(700); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= 360 && [...document.querySelectorAll('.su-over button, .su-over a')].every((e) => e.offsetHeight >= 44));

  await open('ask');
  check(/Needs you 1/i.test(await text()) && await p.locator('.ow-u-order-row.hot').count() === 1 && await p.locator('.su-foot').count() === 0, 'an order that waits is one row with a red line; nothing is answered on Today', await text());
  await tap(p.locator('.ow-u-order-row'));
  check(/New order 2 items you get UGX 2,520,000/i.test(await text()) && /60 pcs × 38,000/.test(await text()) && /Denis pays cash/.test(await text()), 'its page: what they get, the goods, the cash', await text());
  check(/Yes, I have all, same price/.test(await text('.su-foot')) && await fits(), 'one slide; every button is 44 px and nothing is cut', await text('.su-foot'));
  await tap(p.getByText('Remove item'));
  await tap(p.getByText('I don’t have it'));
  check(/Yes, without one/.test(await text('.su-foot')) && /UGX 240,000/.test(await text()), 'an item they do not have comes off the money', await text('.su-foot'));
  await tap(p.getByText('I have it', { exact: true }));
  await tap(p.locator('.ow-u-order-change .head').nth(1));
  check(await p.locator('.ow-u-order-change.open').count() === 1, 'opening one line folds the other');
  await p.getByLabel('How many Ridge cap 3 m').fill('6'); await p.waitForTimeout(200);
  check(/Yes, with 6 pcs/.test(await text('.su-foot')), 'fewer: the slide says how many', await text('.su-foot'));
  await p.getByLabel('How many Ridge cap 3 m').fill(''); await p.waitForTimeout(200);
  check(/Type how many/.test(await text('.su-foot')), 'rubbed out, it cannot go');
  await p.getByLabel('How many Ridge cap 3 m').fill('10'); await p.getByLabel('Price of Ridge cap 3 m').fill('27000'); await p.waitForTimeout(200);
  check(/Yes, at a new price/.test(await text('.su-foot')) && await fits(), 'a new price, typed in its own box', await text('.su-foot'));
  await slide();
  check(/Denis is coming you said yes/.test(await text()) && /270,000/.test(await text()) && await p.getByText('Undo').count() === 1, 'said, the page says who is coming, with Undo', await text());
  await tap(p.getByText('Undo'));
  check(/New order/.test(await text()) && /27,000/.test(await text()), 'undone, it is as they set it', await text());

  await open('ask&refuse=1'); await tap(p.locator('.ow-u-order-row')); await slide(); await p.waitForTimeout(11000);
  check(/Not sent/.test(await text()) && /Try again/.test(await text('.su-foot')), 'refused, it says so and can be tried again', await text());

  await open('coming');
  check(/Ready, 56 of 60/.test(await text('.su-foot')), 'on the way: fewer are ready', await text('.su-foot'));
  await tap(p.getByLabel('One more')); await p.getByLabel('How many Iron sheet G28').fill('60'); await p.waitForTimeout(200);
  check(/It is ready/.test(await text('.su-foot')), 'all of it', await text('.su-foot'));
  await slide();
  check(/Denis is coming ready/.test(await text()) && await p.locator('.su-foot').count() === 0, 'told: nothing left to slide', await text());

  await open('where');
  check(/Paid UGX 2,128,000 (DO )?Denis, cash 13:40/.test(await text()) && /56 of 60 pcs/.test(await text()), 'Paid fills the screen: the money, who, when, what was short', await text());
  await tap(p.getByText('Something wrong?'));
  check(/How much/.test(await text()) && /How many/.test(await text()) && await fits(), 'and what is wrong is one tap away');
  await tap(p.getByText('Back to Today'));
  check(/Good morning|Good afternoon/.test(await text()), 'back to Today');
  check(!errors.length, `no page errors ${errors.join('; ')}`);
  await b.close();
  if (bad) { console.log(`\n${bad} check(s) failed in supplier order page.`); process.exit(1); }
  console.log('\nAll supplier order page checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
