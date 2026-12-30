#!/usr/bin/env node
'use strict';
/*
 * The Sourcing app on real books: the test shop (tools/test-shop/README.md), as Moses at 360 px, by taps, each write
 * read back by SQL.
 *
 *   bash tools/test-shop/setup.sh      (once, to start the shop; this test runs it again first)
 *   npm run build:sourcing && node test/sourcing-testshop.test.js
 *
 * Skips (exit 0, one "skip" line) unless the test shop answers. It holds what the demo could not show (28 Dec 2026):
 *   agent     an agent's ask can be dropped, and a client joined to it (it said "gone", or made a second ask)
 *   same      "Same" moves only the day: no figure changes and nobody is told a price changed
 *   up        a new price stays on the side of the list the row keeps it on; Ruth hears Cost up; Sales is never
 *             given our cost to tell the client (0194 §9)
 *   reload    a tap inside its 10 s Undo survives the app closing; an undone one is never sent
 *   list      an ask priced, then listed: the item, its price, and who is told
 *   offline   no signal: the tap and the ask are kept, and go once when it is back
 */
const D = require('./e2e/shop-db.cjs');

const TAG = 'sourcing on the test shop', SHOP = '5a000000-0000-0000-0000-000000000001';

(async () => {
  const why = await D.down();
  if (why) { console.log(`skip: ${TAG}: ${why} (bash tools/test-shop/setup.sh starts it)`); return 0; }
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log(`skip: ${TAG}: Playwright is not installed here`); return 0; }
  const { open } = require('../tools/test-shop/open.cjs'), L = require('./e2e/lib.cjs');
  if (process.env.SHOP_NO_SETUP) D.sql('select 1'); else { console.log(`${TAG}: setting up the shop (tools/test-shop/setup.sh)`); D.setup(); }
  D.sql(`insert into agent_requests (id, shop_id, agent_id, kind, words, qty, client_name) overriding system value values
    (901, '${SHOP}', 'AG001', 'stock', 'Butterfly hinge 4 in', 20, 'Test Client A'), (902, '${SHOP}', 'AG002', 'stock', 'Glass cutter', 1, 'Test Client B')`);
  D.sql("update prices set date = current_date - 40 where product_id = 'P-CEM'");
  D.sql("update prices set date = current_date - 35 where product_id in ('P-PVC', 'P-HNG')");

  const browser = await pw.chromium.launch(), rec = L.newRecord(TAG);
  const s = await open({ browser, app: 'sourcing', email: 'moses@mukasa.test', touch: true, wait: 4000 }), p = s.page, k = L.toolkit(p, rec);
  const noWhatsApp = () => p.evaluate(() => { window.open = () => null; });
  const tap = async (name, wait = 700) => { await p.getByRole('button', { name }).or(p.getByRole('link', { name })).last().click({ timeout: 6000 }); await p.waitForTimeout(wait); };
  const home = async () => { await p.evaluate(() => sessionStorage.clear()); await p.goto(p.url().split('#')[0]); await p.waitForTimeout(3000); await noWhatsApp(); const more = p.getByRole('button', { name: /^Show the rest of/ }); while (await more.count()) { await more.first().click(); await p.waitForTimeout(400); } };
  const hear = async (words) => { await tap('What did you hear?', 900); const f = p.locator('[role=dialog] input').first(); if (!(await f.count())) await tap('A client asked'); await p.locator('[role=dialog] input').first().fill(words); await p.waitForTimeout(700); };
  // Asking for prices, and what they answer, are on Today's prices (its line on Today opens it).
  const waiting = async () => { if (!(await p.getByRole('dialog', { name: 'Today’s prices' }).count())) await tap(/^Today’s prices/); };
  const row = (id) => D.rows(`select wholesale::bigint as w, retail::bigint as r, date = current_date as today from prices where id = ${id}`)[0];
  const pushes = (kind) => D.rows(`select title, body from push_outbox where kind = '${kind}' order by id`);
  const lead = (name) => D.rows(`select id, status, voided, product_id, jsonb_array_length(requests) as n from sourcing_leads where name = '${name}'`);

  try {
    await home();
    /* an agent's ask: a client joins it, then it is dropped */
    await hear('glass cutter');
    await tap('Pick the client');
    const wide = await p.getByRole('option').first().evaluate((x) => x.getBoundingClientRect().width);
    k.check(wide > 280, 'agent: each client is a full-width row to tap', wide);
    await p.getByRole('option', { name: 'Mukono Roofing' }).click();
    await tap('Ask for it', 2500);
    k.check(lead('Glass cutter').length === 1 && Number(lead('Glass cutter')[0].n) === 2, 'agent: a client who asks for the same thing joins that ask', JSON.stringify(lead('Glass cutter')));
    k.check(D.sql("select status from agent_requests where id = 902") === 'done', 'agent: and it waits on nobody twice');
    await home();
    await tap(/^Glass cutter/); await tap(/^Ask for Glass/); await tap(/^Drop Glass/);
    await k.slide(); await p.waitForTimeout(2000);
    k.check(/Not found/.test(await k.text()) && /Glass cutter/.test(await k.text()), 'agent: dropped, and the screen names it', await k.text());
    k.check(lead('Glass cutter')[0].voided === true, 'agent: it is dropped in the books');

    /* Same: a check changes no figure; it survives the app closing */
    await home();
    const was = row(1), told = pushes('price.changed').length;
    await waiting(); await tap(/^Ask Nakawa Cement/); await p.waitForTimeout(11500);
    await waiting(); await tap(/^All same: Nakawa/, 400);
    await home(); await p.waitForTimeout(1500);
    const now = row(1);
    k.check(now.today === true && now.w === was.w && now.r === was.r, 'same: the app closed at once, the check is kept and only the day moved', JSON.stringify([was, now]));
    k.check(pushes('price.changed').length === told, 'same: nobody is told a price changed');
    k.check(/1 of 3/.test(await k.text()), 'same: the day counts what is due, 1 of 3', await k.text());

    /* Undo: never sent */
    await waiting(); await tap(/^Ask Owino/); await p.waitForTimeout(11500);
    await waiting(); await tap(/^All same: Owino/, 400); await tap('Undo', 400);
    await home(); await p.waitForTimeout(1500);
    k.check(!row(4).today, 'undo: an undone check is never sent');

    /* a new price, up */
    await waiting(); await tap(/^Some changed: type Owino/);
    if (!(await p.getByLabel(/^New price for PVC/).count())) await p.locator('[role=dialog]').getByText('New price', { exact: true }).last().click();
    await p.locator('[role=dialog] input').last().fill('31000');
    await tap(/^Save/, 3000); await home(); await p.waitForTimeout(1500);
    k.check(row(4).w === 31000 && row(4).r == null, 'up: the new figure is on the side the row keeps', JSON.stringify(row(4)));
    k.check(pushes('cost.up').some((x) => /28,000 → 31,000/.test(x.body)), 'up: Ruth hears Cost up', JSON.stringify(pushes('cost.up')));
    k.check(pushes('price.changed').every((x) => !/31,000|Tell them/.test(x.title + x.body)) && pushes('price.changed').length > told, 'up: Sales hears our cost moved, never the figure', JSON.stringify(pushes('price.changed')));

    /* the other agent's ask: asked, priced, listed */
    await tap(/^Butterfly hinge 4 in/); await tap(/^Ask Katwe .* for Butterfly/); await p.waitForTimeout(11500);
    await tap(/^Looking:/); await tap(/^Price: type what Katwe/);
    await p.getByLabel('Their price, optional').fill('4200'); await p.getByLabel('The price is for one').fill('Pcs');
    await tap(/^Save/, 3000); await home(); await p.waitForTimeout(1000);
    k.check(lead('Butterfly hinge 4 in')[0].status === 'priced', 'list: the price is on the ask', JSON.stringify(lead('Butterfly hinge 4 in')));
    await tap(/^Butterfly hinge 4 in/); await tap(/^Stock it/); await k.slide(); await p.waitForTimeout(2500);
    const l = lead('Butterfly hinge 4 in')[0];
    k.check(l.status === 'listed' && Number(D.sql(`select retail from prices where product_id = '${l.product_id}'`)) === 4200, 'list: the item is on the list at 4,200', JSON.stringify(l));
    k.check(pushes('markup.new').some((x) => /Butterfly hinge.*4,200/.test(x.body)), 'list: Ruth hears a new item to price');

    /* sent to Sales, for a client */
    await home(); await hear('hinges'); await tap('Pick the client'); await p.getByRole('option', { name: 'Ggaba Stores' }).click();
    await tap('Send to Sales', 1000); await p.waitForTimeout(11000);
    k.check(pushes('client.wants').some((x) => /Ggaba wants Hinges/.test(x.title)), 'sales: the client\'s salesperson hears who wants it', JSON.stringify(pushes('client.wants')));

    /* sizes: seen at a new shop, three sizes, each its own price and packing, listed as one item (Kevin, 30 Dec 2026) */
    await home();
    await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Zebra tape measure'); await p.getByLabel('Which shop, optional').fill('Roto Industry');
    const size = async (z, price, n) => { await p.getByLabel('Size or colour, optional').fill(z); await p.getByLabel('Their price, optional').fill(price); if (n) { await p.getByLabel('The price is for one').fill('Ctn'); await p.getByLabel('How many in it, if any').fill(n); await p.getByLabel('Counted in').fill('Dozen'); } await p.waitForTimeout(200); };
    await size('5M', '330000', '20'); await tap('+ Another size', 300); await size('7.5M', '400000'); await tap('+ Another size', 300); await size('10M', '420000', '12');
    /* a photo, taken there: the test shop has no storage, so the file's own request is answered here and its address checked in the books */
    const files = [];
    await p.route('**/storage/v1/object/product-images/**', (r) => { files.push(r.request().url()); return r.fulfill({ json: { Key: 'product-images/x' }, headers: { 'access-control-allow-origin': '*' } }); });
    await tap('Photo of what you saw');
    await p.locator('input[type=file]').last().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await p.waitForTimeout(600); await tap('Use this photo');
    k.check(!/Who sells like it/.test(await p.locator('[role=dialog]').last().innerText()), 'sizes: the shop named, nobody else is offered');
    await tap('Start the ask', 3000);
    const z = D.rows("select status, variant_attrs, candidates from sourcing_leads where name = 'Zebra tape measure'")[0];
    k.check(z && z.status === 'priced' && JSON.stringify(z.variant_attrs) === '[{"name":"Size","values":["5M","7.5M","10M"]}]', 'sizes: kept on the ask, priced', JSON.stringify(z && z.variant_attrs));
    const pic = D.sql("select image from sourcing_leads where name = 'Zebra tape measure'");
    k.check(files.length === 1 && files[0].includes(`/product-images/${SHOP}/`) && pic.includes(`/object/public/product-images/${SHOP}/`), 'photo: the file goes to the shop\'s folder, its link on the ask', JSON.stringify([files, pic]));
    k.check(D.sql("select count(*) from suppliers where name = 'Roto Industry'") === '1', 'sizes: the shop is a supplier, once');
    await tap('Back to Today'); await tap(/^Priced:/); await tap(/^Zebra tape measure/);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '1.png' });
    /* the pen on a supplier's line: their price opens filled in, as it was said; saved untouched, nothing moves */
    await tap('Change Roto Industry’s price for Zebra tape measure');
    const filled = await p.locator('[role=dialog] input[aria-label^="Their price for"]').evaluateAll((xs) => xs.map((x) => x.value));
    const penText = await p.locator('[role=dialog]').last().innerText();
    k.check(filled[0] === '330,000' && /7\.5M[\s\S]*10M/.test(penText), 'pen: the sheet opens with their price as it was said, a carton for a carton', JSON.stringify(filled) + penText);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + 'pen2.png' });
    await tap(/^Save Roto Industry/, 2500);
    k.check(/Saved · Roto/.test(await p.locator('body').innerText()), 'pen: a price changed says Saved, with whose', (await p.locator('body').innerText()).slice(-160));
    await p.waitForTimeout(11000);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + 'pen1.png' });
    await tap('List Zebra tape measure: opens the List sheet');
    k.check(/5M[\s\S]*16,500[\s\S]*7\.5M[\s\S]*20,000[\s\S]*10M[\s\S]*35,000/.test(await p.locator('[role=dialog]').last().innerText()), 'sizes: List it shows what each one costs', await p.locator('[role=dialog]').last().innerText());
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '2.png' });
    await tap(/^Photo: added/);
    await p.locator('input[type=file]').last().setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await p.waitForTimeout(600); await tap('Use this photo', 2500);
    k.check(D.sql("select image from sourcing_leads where name = 'Zebra tape measure'") !== pic && files.length === 2, 'photo: changed on the List sheet');
    k.check(/Pick an aisle/.test(await p.locator('.ow-lslide').last().innerText()) && await p.locator('.ow-knob').count() === 0, 'sizes: no aisle yet, so the slide waits', await p.locator('[role=dialog]').last().innerText());
    const chips = p.locator('[role=radiogroup][aria-label="Aisle"]');
    const cb = await chips.boundingBox();
    k.check(cb && cb.height <= 64, 'sizes: the aisles are one line, not a wall', JSON.stringify(cb));
    const all = await chips.getByRole('radio').count();
    await p.getByLabel('Find an aisle').fill((await chips.getByRole('radio').first().innerText()).slice(0, 3));
    k.check(await chips.getByRole('radio').count() <= all && await chips.getByRole('radio').count() >= 1, 'sizes: typing narrows the aisles');
    const picked = await chips.getByRole('radio').first().innerText();
    await chips.getByRole('radio').first().click(); await p.waitForTimeout(300);
    k.check(await p.getByRole('button', { name: 'Aisle: ' + picked }).count() === 1 && await chips.count() === 0, 'sizes: picked, the line folds to the aisle', picked);
    await k.slide(); await p.waitForTimeout(3000);
    k.check(D.sql("select category from products where name = 'Zebra tape measure'") === picked, 'sizes: listed in that aisle', picked);
    const zr = D.rows("select r.variant_idx::int as i, r.wholesale::int as w, r.unit, r.pack_unit, r.pack_qty::int as n, p.variants -> r.variant_idx::int -> 'combo' ->> 'Size' as size, p.type from prices r join products p on p.shop_id = r.shop_id and p.id = r.product_id where p.name = 'Zebra tape measure' order by 1");
    k.check(JSON.stringify(zr.map((r) => [r.size, r.w, r.unit, r.pack_unit, r.n, r.type])) === '[["5M",16500,"Dozen","Ctn",20,"variable"],["7.5M",20000,"Dozen","Ctn",20,"variable"],["10M",35000,"Dozen","Ctn",12,"variable"]]', 'sizes: listed, each size at its own cost and packing', JSON.stringify(zr));
    k.check(pushes('markup.new').some((x) => /Zebra tape measure · cost 16,500/.test(x.body)), 'sizes: the Manager is asked to price it', JSON.stringify(pushes('markup.new').slice(-1)));
    /* a listed item takes another supplier, a new price and a new size (Kevin, 30 Dec 2026) */
    await home(); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Zebra tape measure'); await p.waitForTimeout(400);
    await p.getByLabel('Which shop').fill('Kiseka Test Hardware'); await p.getByRole('radio', { name: '7.5M' }).click();
    await p.getByLabel('Their price').fill('380000'); await p.waitForTimeout(400);
    const soldText = () => p.locator('[role=dialog]').last().innerText();
    k.check((await p.getByLabel('The price is for one').inputValue()) === 'Ctn' && (await p.getByLabel('How many in it, if any').inputValue()) === '20', 'sold: the packing the size is bought in is filled in');
    k.check(/1,000 less\s*19,000/.test(await soldText()) && /Roto Industry · we pay now\s*20,000/.test(await soldText()), 'sold: 380,000 a carton of 20 = 19,000, against what we pay now', await soldText());
    await tap('Save the price', 3000);
    const zp = () => D.rows("select s.name as sup, r.variant_idx::int as i, coalesce(r.wholesale, r.retail)::int as c, r.pack_qty::int as n from prices r join products p on p.shop_id = r.shop_id and p.id = r.product_id join suppliers s on s.shop_id = r.shop_id and s.id = r.supplier_id where p.name = 'Zebra tape measure' order by 2, 3");
    k.check(JSON.stringify(zp()) === '[{"sup":"Roto Industry","i":0,"c":16500,"n":20},{"sup":"Kiseka Test Hardware","i":1,"c":19000,"n":20},{"sup":"Roto Industry","i":1,"c":20000,"n":20},{"sup":"Roto Industry","i":2,"c":35000,"n":12}]', 'sold: a new supplier for one size, the other rows untouched', JSON.stringify(zp()));
    k.check(/Kiseka Test Hardware\s*Best\s*19,000\s*Roto Industry\s*20,000/.test(await soldText()), 'sold: the end says who is cheapest now', await soldText());
    // Their own price for a size goes up: the row moves, Ruth hears Cost up.
    const ups = pushes('cost.up').length;
    await tap('Back to Today'); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Zebra tape measure'); await p.getByLabel('Which shop').fill('Roto Industry'); await p.getByRole('radio', { name: '5M', exact: true }).click();
    await p.getByLabel('Their price').fill('340000'); await p.waitForTimeout(400);
    k.check(/Price up \+500/.test(await soldText()), 'sold: their own price up says so', await soldText());
    await tap('Save the price', 3000);
    k.check(zp().find((r) => r.sup === 'Roto Industry' && r.i === 0).c === 17000 && zp().length === 4 && pushes('cost.up').length > ups, 'sold: the same row moved, and Ruth hears Cost up', JSON.stringify([zp(), pushes('cost.up').slice(-1)]));
    // A size the item did not have: added last.
    await tap('Back to Today'); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Zebra tape measure'); await p.getByLabel('Which shop').fill('Roto Industry'); await p.getByRole('radio', { name: 'Size', exact: true }).click();
    await p.getByLabel('The new size').fill('3M'); await p.getByLabel('Their price').fill('9000'); await p.getByLabel('The price is for one').fill('Dozen'); await p.getByLabel('How many in it, if any').fill(''); await p.getByLabel('Counted in').fill(''); await p.waitForTimeout(300);
    await tap('Save the price', 3000);
    const zv = D.rows("select jsonb_array_length(variants) as n, variants -> 3 -> 'combo' ->> 'Size' as last, variant_attributes -> 0 -> 'values' as vals from products where name = 'Zebra tape measure'")[0];
    k.check(Number(zv.n) === 4 && zv.last === '3M' && JSON.stringify(zv.vals) === '["5M","7.5M","10M","3M"]' && zp().some((r) => r.i === 3 && r.c === 9000 && r.sup === 'Roto Industry'), 'sold: a new size goes last, with its price', JSON.stringify([zv, zp()]));

    /* no signal */
    await home(); await p.context().setOffline(true); await p.waitForTimeout(500);
    await hear('Trowel');
    const t0 = Date.now();
    await tap('Start the ask', 0); await p.getByText('Back to Today').first().waitFor({ timeout: 15000 });
    k.check(Date.now() - t0 < 4000, 'offline: the button answers at once', Date.now() - t0);
    k.check(lead('Trowel').length === 0, 'offline: nothing went');
    await p.context().setOffline(false); await p.waitForTimeout(6000);
    k.check(lead('Trowel').length === 1, 'offline: it goes once when the signal is back', JSON.stringify(lead('Trowel')));
  } catch (e) { rec.failures.push('stopped: ' + String(e.message).slice(0, 300)); console.log((await k.text()).slice(0, 800)); }
  await browser.close();
  rec.checks.forEach((x) => console.log(`  ${x.ok ? 'ok   ' : 'FAIL '} ${x.m}`));
  rec.failures.forEach((x) => console.log('  FAIL  ' + x));
  console.log(`${TAG}: ${rec.checks.filter((x) => x.ok).length} passed, ${rec.failures.length} failed`);
  return rec.failures.length ? 1 : 0;
})().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
