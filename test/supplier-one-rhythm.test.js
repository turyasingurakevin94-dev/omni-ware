'use strict';
/*
 * The Supplier app keeps one rhythm (Kevin, 30 Dec 2026: "check the proportions, spacing"): the same top on every tab,
 * one empty card, what waits is on Today whoever asked, and a price list that marks only what is Out.
 * Walks the built supplier.html in the demo at 360 px.
 */
const path = require('path');
const ROOT = path.join(__dirname, '..');
(async () => {
  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip: the walk (Playwright is not installed here)'); return; }
  let bad = 0;
  const check = (ok, what, more) => { console.log(`${ok ? 'ok    ' : 'not ok'} - ${what}${ok || !more ? '' : ' · ' + more}`); if (!ok) bad++; };
  const b = await pw.chromium.launch(), errors = [];
  const open = async (state) => {
    const p = await b.newPage({ viewport: { width: 360, height: 780 } });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto('file://' + path.join(ROOT, 'supplier.html') /* reads the built supplier.html */ + '?demo&state=' + state); await p.waitForTimeout(1000);
    return p;
  };
  const tab = async (p, i) => { await p.locator('nav button').nth(i).click(); await p.waitForTimeout(500); };
  const text = (p) => p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' '));

  /* nothing yet: the three tabs have the same top and the same empty card */
  let p = await open('empty');
  const tops = [], empties = [], gaps = [];
  for (let i = 0; i < 3; i++) {
    await tab(p, i);
    tops.push(await p.evaluate(() => document.querySelector('.su-hero').offsetHeight));
    empties.push(await p.evaluate(() => { const e = document.querySelector('.su-empty'); return e ? e.offsetHeight : 0; }));
    gaps.push(await p.evaluate(() => { const h = document.querySelector('.su-hero').getBoundingClientRect(), c = document.querySelector('.su-body > *').getBoundingClientRect(); return Math.round(c.top - h.bottom); }));
  }
  check(new Set(tops).size === 1, 'the top is the same height on Today, Prices and Money', tops.join(' '));
  check(new Set(empties).size === 1 && empties[0] >= 64, 'one empty card, the same height on each', empties.join(' '));
  check(new Set(gaps).size === 1 && gaps[0] === 12, '12 px under the top on each', gaps.join(' '));
  check(!/No goods left/.test(await text(p)), 'Money does not say there are no goods left when there are none');
  await tab(p, 0);
  check(/Nothing waits/.test(await text(p)) && /They ask.*Say Yes.*Get paid/.test(await text(p)), 'a supplier with nothing yet sees how it goes', await text(p));
  await p.close();

  /* Sourcing waits for prices: Today says so, and opens Prices */
  p = await open('prices'); await tab(p, 0);
  check(/Moses asks/.test(await text(p)) && !/Nothing waits/.test(await text(p)), 'what Sourcing asked is on Today', await text(p));
  check(!/They ask/.test(await text(p)), 'the three steps are gone once they have prices');
  await p.locator('.ow-u-today-asks').click(); await p.waitForTimeout(500);
  check(await p.locator('nav button[aria-current=page]').innerText().then((x) => /Prices/.test(x)), 'a tap opens Prices, where it is answered');
  await p.close();

  /* their price list: only Out is marked, in one tap */
  p = await open('list'); await tab(p, 1);
  const rows = await p.locator('.ow-u-prices-row').count(), have = await p.getByText('Have it', { exact: true }).count(), outs = await p.locator('.su-out.on').count();
  check(rows > 5 && have === 0, 'no row says Have it', `${rows} rows, ${have} Have it`);
  check(outs >= 1 && /On your list/i.test(await text(p)) && /\d+ out/.test(await text(p)), 'what is Out is marked, and counted in the top', `${outs} out`);
  check(await p.evaluate(() => [...document.querySelectorAll('.su-out')].every((e) => e.offsetHeight >= 44 && e.offsetWidth >= 44)), 'the Out button is 44 px');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= 360), 'nothing is wider than 360 px');
  await p.close();

  /* Today is only what is happening now: sold today is one line, offers stay on Prices (Kevin, 1 Jan 2027) */
  p = await open('busy'); await tab(p, 0);
  check(/Sold today 13 sales 3,786,000/.test(await text(p)) && /Needs you 1/i.test(await text(p)) && !/With Mukasa|Done today|Paint brush/.test(await text(p)), 'thirteen sales are one line; the offer is not on Today', await text(p));
  await tab(p, 1); check(/Paint brush 4 inch/.test(await text(p)), 'the offer is on Prices'); await tab(p, 0);
  await p.locator('.ow-u-sold-tile').click(); await p.waitForTimeout(500);
  const over = () => p.locator('main').last().innerText().then((x) => x.replace(/\s+/g, ' '));
  check(await p.locator('.ow-u-sold-item').count() === 2 && /82 Rolls, 13 sales 3,690,000/.test(await over()) && /96,000 paid later/.test(await over()), 'a row an item, and what is paid later', await over());
  await p.locator('.ow-u-sold-item .head').first().click(); await p.waitForTimeout(200);
  check(await p.locator('.ow-u-sold-item .sale').count() === 4 && /9 more sales/.test(await over()), 'an item opens to its last sales');
  await p.getByText('9 more sales').click(); await p.waitForTimeout(200);
  check(await p.locator('.ow-u-sold-item .sale').count() === 13 && /2 of 3 Rolls × 45,000/.test(await over()) && await p.evaluate(() => document.documentElement.scrollWidth <= 360), 'then all of them; "of" only when some did not come', await over());
  await p.close();
  p = await open('clear'); await tab(p, 0); await p.locator('.ow-u-sold-tile').click(); await p.waitForTimeout(500);
  await p.locator('.ow-u-sold-item button.sale').click(); await p.waitForTimeout(500);
  check(/Something wrong\?/.test(await over()), 'the last pickup still opens from its sale', await over());
  await p.close();
  p = await open('answered'); await tab(p, 0);
  check(/On the way 1 Denis is coming/i.test(await text(p)) && !/Needs you/i.test(await text(p)), 'answered, it moves to On the way', await text(p));
  await p.close();

  /* Offer an item: show it, name it, price it (Kevin, 1 Jan 2027; canvas OfferItem) */
  p = await open('offer');
  const dock = () => p.locator('.su-foot').last().innerText().then((x) => x.replace(/\s+/g, ' '));
  check(/Name and price/.test(await dock()) && await p.getByLabel('Add a photo').count() === 1 && await p.locator('main').last().locator('input').count() === 3 && !/Sizes or colours/.test(await text(p)), 'it opens with three things: the photo, the name, the price');
  await p.getByLabel('Add a photo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }); await p.waitForTimeout(700);
  check(await p.getByAltText('The photo').count() === 1 && await p.getByLabel('Change the photo').count() === 1, 'the photo is shown, and can be changed');
  await p.getByLabel('What is it?').fill('Garden hose'); await p.getByLabel('Price', { exact: true }).fill('45000'); await p.waitForTimeout(200);
  check(/Price for 1 what\?/.test(await dock()), 'a price says what it is for before it goes', await dock());
  await p.getByLabel('The price is for one').fill('roll'); await p.waitForTimeout(200);
  check(/Offer · 45,000 a roll/.test(await dock()), 'one price is enough', await dock());
  // Cheaper for more (Kevin, 1 Jan 2027): one row under the price, for the same one.
  await p.getByRole('button', { name: '+ Cheaper for more' }).click(); await p.keyboard.type('10'); await p.waitForTimeout(150);
  check(/Price from 10\?/.test(await dock()), 'from how many, typed at once; then its price', await dock());
  await p.getByLabel('Price from 10', { exact: true }).fill('46000'); await p.waitForTimeout(150);
  check(/From 10 must be cheaper/.test(await dock()), 'it must cost less', await dock());
  await p.getByLabel('Price from 10', { exact: true }).fill('42000'); await p.waitForTimeout(150);
  check(/Offer · 45,000 a roll/.test(await dock()) && await p.evaluate(() => document.documentElement.scrollWidth <= 360), 'then the offer can go', await dock());
  await p.setViewportSize({ width: 346, height: 780 }); await p.getByLabel('The price is for one').fill('Carton'); await p.waitForTimeout(150);
  check(await p.locator('.ow-s-capture-sizes .from .u').evaluate((e) => e.scrollWidth <= e.clientWidth), 'what it is counted in is never cut, even on a narrower phone');
  await p.getByLabel('The price is for one').fill('roll'); await p.setViewportSize({ width: 360, height: 780 });
  await p.getByText('+ Sizes or colours').click(); await p.getByLabel('Size or colour, optional').fill('30 m');
  await p.waitForTimeout(400); // a person's second tap, not the double tap src/ui/doubletap.ts stops
  await p.getByRole('button', { name: '+ Another size' }).click(); await p.getByLabel('Size or colour, optional').fill('15 m'); await p.getByLabel('Their price, optional').fill('25000'); await p.waitForTimeout(200);
  check(/Offer · 2 sizes/.test(await dock()) && await p.evaluate(() => document.documentElement.scrollWidth <= 360), 'or a price for each size', await dock());
  const knob = await p.locator('.su-foot .ow-knob').last().boundingBox();
  await p.mouse.move(knob.x + 20, knob.y + 20); await p.mouse.down(); await p.mouse.move(345, knob.y + 20, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(700);
  check(/Garden hose 2 sizes · from 25,000/.test(await text(p)) && await p.locator('.ow-u-prices-went img').count() === 1 && /With Moses/.test(await text(p)), 'sent, it waits on Prices with its photo', await text(p));
  check(await p.locator('.ow-u-prices-went .tag').evaluate((e) => e.offsetHeight <= 32), 'who has it is a tag on one line');
  // Until it is answered it can be changed, or taken back (Kevin, 1 Jan 2027)
  p = await open('offered');
  await p.getByLabel('Paint brush 4 inch: change it').click(); await p.waitForTimeout(400);
  check(await p.getByLabel('Price', { exact: true }).inputValue() === '70,000' && await p.getByLabel('Price from 10', { exact: true }).inputValue() === '64,000' && /Nothing changed/.test(await dock()), 'a waiting offer opens as they typed it', await dock());
  await p.getByLabel('Price', { exact: true }).fill('68000'); await p.waitForTimeout(200);
  check(/Change · 68,000 a ctn/.test(await dock()), 'the slide says Change', await dock());
  await p.getByText('Take it back').click(); await p.waitForTimeout(600);
  check(await p.getByLabel('Paint brush 4 inch: change it').count() === 0 && await p.getByText('Undo').count() === 1, 'or it is taken back, with Undo');
  await p.getByText('Undo').click(); await p.waitForTimeout(400);
  check(await p.getByLabel('Paint brush 4 inch: change it').count() === 1, 'undone, it waits again');
  await p.close();

  /* an item asked for: its price says its size and what it is for (0207) */
  p = await open('item');
  const top = () => p.locator('main').last().innerText().then((x) => x.replace(/\s+/g, ' '));
  const foot = () => p.locator('.su-foot').last().innerText().then((x) => x.replace(/\s+/g, ' '));
  check(/Price for 1 what\?/.test(await foot()) && !(await p.locator('.su-pad, .ow-u-pad').count()), 'a price alone cannot be sent, and there is no number pad', await foot());
  await p.getByLabel('The price is for one').fill('bundle'); await p.getByLabel('How many in it, if any').fill('10'); await p.waitForTimeout(300);
  check(/New price · 28,000 a bundle/.test(await foot()) && /1 Bundle = 10 Pcs 2,800 a pc/.test(await top()), '28,000 for 1 bundle of 10 = 2,800 a pc', `${await foot()} | ${await top()}`);
  await p.getByLabel('Size or colour, optional').fill('Red'); await p.waitForTimeout(200);
  await p.getByRole('button', { name: '+ Another size' }).click(); await p.waitForTimeout(200);
  await p.getByLabel('Size or colour, optional').fill('Blue'); await p.getByLabel('Their price, optional').fill('90000'); await p.waitForTimeout(300);
  check(/New price · 2 colours/.test(await foot()) && (await p.getByLabel('The price is for one').inputValue()) === 'bundle', 'a second colour takes the packing above; the foot counts them', await foot());
  check(await p.evaluate(() => document.documentElement.scrollWidth <= 360 && [...document.querySelectorAll('.ow-s-capture-sizes .pair, .ow-s-capture-for')].every((e) => e.scrollWidth <= e.clientWidth)), 'the rows fit 360 px');
  check(!errors.length, `no page errors ${errors.join('; ')}`);
  await b.close();
  if (bad) { console.log(`\n${bad} check(s) failed in supplier one rhythm.`); process.exit(1); }
  console.log('\nAll supplier one rhythm checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
