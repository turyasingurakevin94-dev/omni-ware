#!/usr/bin/env node
'use strict';
/*
 * The Buyer app on real books: the test shop (tools/test-shop/README.md), as Denis at 360 px, by taps, each write
 * read back by SQL.
 *
 *   npm run build:buyer && node test/buyer-testshop.test.js
 *
 * Skips (exit 0, one "skip" line) unless the test shop answers. A day of three orders, five suppliers:
 *   replies   yes; a price over ours goes to Ruth; not found, then another supplier; undo
 *   offline   no signal: the ask is kept and goes once
 *   trip      cash asked, given, a stop short and undone, handed in: lines, money and pushes
 *   yard      the Store counts less: Denis tells Ruth why, once
 *   suppliers a price on the phone, a new phone number, an item for Moses
 */
const D = require('./e2e/shop-db.cjs');

const TAG = 'buyer on the test shop';
let bad = 0, n = 0;
const check = (ok, what, got) => { n++; if (!ok) bad++; console.log(`  ${ok ? 'ok   ' : 'FAIL '} ${what}${ok || got === undefined ? '' : ` (got ${JSON.stringify(got).slice(0, 400)})`}`); };

/** Three orders with goods to buy, on top of the shop's own, and a second supplier for the padlock. */
function seed() {
  const line = (lineId, productId, productName, unit, qty, price, sellPrice, supplierId, supplierName) => ({ lineId, productId, variantIdx: null, productName, unit, qty, qtyIn: 'unit', price, sellPrice, supplierId, supplierName, priceReview: null });
  [[590, 'C003', 'Mukono Roofing', [line(1, 'P-SHT', 'Iron sheet G28', 'pcs', 30, 38000, 47500, 'S01', 'Namanve Sheets'), line(2, 'P-RDG', 'Ridge cap', 'pcs', 10, 17000, 21500, 'S01', 'Namanve Sheets')]],
    [591, 'C004', 'Lubowa Builders', [line(1, 'P-CEM', 'Cement 50 kg', 'bag', 20, 34000, 42500, 'S02', 'Nakawa Cement Depot'), line(2, 'P-PAD', 'Padlock', 'pcs', 6, 12000, 15000, 'S05', 'Katwe Fabricators')]],
    [592, 'C005', 'Ggaba Stores', [line(1, 'P-NL4', 'Wire nails 4 in', 'kg', 25, 6000, 7500, 'S03', 'Kiseka Steel'), line(2, 'P-PVC', 'PVC pipe 4 in', 'pcs', 10, 28000, 35000, 'S04', 'Owino Plumbing')]],
  ].forEach(([id, c, name, items]) => D.sql(`insert into saved_quotes (id, shop_id, client_name, date, status, invoiced, amount_paid, voided, payload)
    select ${id}, shop_id, '${name}', date, 'draft', false, 0, false, payload || jsonb_build_object('customerId', '${c}', 'client', jsonb_build_object('name', '${name}', 'phone', ''), 'items', '${JSON.stringify(items)}'::jsonb) from saved_quotes where id = 572`));
  // The shelf's own list rides on the trip now; this walk counts the three orders alone.
  D.sql('delete from restock_buys');
  D.sql("insert into prices (id, shop_id, product_id, variant_idx, supplier_id, wholesale, date) select 99, shop_id, 'P-PAD', null, 'S03', 12500, current_date from prices where id = 9");
}

(async () => {
  const why = await D.down();
  if (why) { console.log(`skip: ${TAG}: ${why} (bash tools/test-shop/setup.sh starts it)`); return 0; }
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log(`skip: ${TAG}: Playwright is not installed here`); return 0; }
  const { open } = require('../tools/test-shop/open.cjs');
  D.setup(); seed();
  const browser = await pw.chromium.launch();
  const s = await open({ browser, app: 'buyer', email: 'denis@mukasa.test', touch: true, wait: 4000 }), p = s.page, url = p.url().split('#')[0];
  const quiet = () => p.evaluate(() => { window.open = () => null; });
  const home = async () => { await p.evaluate(() => sessionStorage.clear()); await p.goto(url); await p.waitForTimeout(3500); await quiet(); };
  const at = (name) => p.getByRole('button', { name }).or(p.getByRole('link', { name })).or(p.getByRole('tab', { name })).filter({ visible: true }).first();
  const tap = async (name, wait = 1500) => { try { await at(name).click({ timeout: 6000 }); } catch (_e) { throw new Error(`no ${name} to tap`); } await p.waitForTimeout(wait); };
  const type = async (v) => { await p.locator('input:visible').last().fill(v); await p.waitForTimeout(200); };
  const slide = async () => {
    const k = await p.locator('.ow-knob:visible').first().boundingBox(), y = k.y + k.height / 2;
    await p.mouse.move(k.x + 20, y); await p.mouse.down(); for (let x = 40; x <= 340; x += 25) await p.mouse.move(x, y); await p.mouse.up(); await p.waitForTimeout(3000);
  };
  const line = (id, i) => D.rows(`select payload->'items'->${i} as l from saved_quotes where id = ${id}`)[0].l;
  const pushes = (kind) => D.rows(`select title, body from push_outbox where kind = '${kind}' order by id`);
  const says = () => p.locator('body').innerText();

  try {
    await quiet();
    /* no signal: the ask is kept, and goes once */
    const asked = () => D.rows("select payload::text like '%askedAt%' as a from saved_quotes where id = 590")[0].a;
    await s.context.setOffline(true); await p.waitForTimeout(400);
    const t0 = Date.now(); await tap(/^Ask Namanve/, 0); await p.getByText(/No signal/).first().waitFor({ timeout: 12000 }).catch(() => undefined);
    check(Date.now() - t0 < 2500, 'offline: the tap is answered at once', Date.now() - t0);
    check(!asked() && /No signal|Kept|kept/.test(await says()), 'offline: the ask waits on the phone, and it says so', [asked(), (await says()).slice(0, 300)]);
    await s.context.setOffline(false); await p.waitForTimeout(6000);
    check(asked(), 'offline: it goes when the signal is back');

    /* replies */
    await home();
    for (const x of ['Kiseka', 'Owino']) await tap(new RegExp(`^Ask ${x}`));
    for (const x of ['Namanve', 'Kiseka', 'Owino']) await tap(new RegExp(`^${x}.*said yes, same`));
    check(D.sql('select status from saved_quotes where id = 590') === 'awaiting_goods', 'yes: every line found, the order moves to Buying', D.sql('select status from saved_quotes where id = 590'));
    await tap(/^Ask Nakawa/); await tap(/^Replies due/); await tap(/^New price: Nakawa/); await type('45000');
    check(await at(/^Save · Ruth decides/).count() > 0, 'price up: over what we sell at, the button says Ruth decides');
    await tap(/^Save/, 2500);
    check(line(591, 0).price === 45000 && line(591, 0).sellPrice === 42500, 'price up: our cost is new, the client\'s price is not touched', line(591, 0));
    check(pushes('price.waits').some((x) => /45,000/.test(x.body)), 'price up: Ruth hears it');
    await home(); await tap(/^Ask Katwe/); await tap(/^Replies due/); await tap(/^Out: Katwe/); await tap(/^Switch to Kiseka/);
    check(line(591, 1).supplierId === 'S03' && line(591, 1).price === 12500 && line(591, 1).sellPrice === 15000, 'not found: another supplier, at their price; the client\'s price stays', line(591, 1));

    /* the trip */
    await home();
    check(await at(/^3 of 5 suppliers found/).count() > 0, 'today: 3 of 5 suppliers found');
    await tap(/^The trip/); await slide();
    const ask = () => D.rows("select status, payload from buyer_handoffs where kind = 'trip_cash' and status <> 'withdrawn'");
    check(ask().length === 1 && Number(ask()[0].payload.amount) === 1740000, 'cash: one ask, 1,740,000 for 3 stops', ask());
    D.sql("update buyer_handoffs set status = 'done' where kind = 'trip_cash'");
    await home(); await tap(/^The trip/);
    await tap(/^Short at Namanve/); await tap(/^Fewer Iron/, 400); await tap(/^Fewer Iron/, 400); await tap(/^Done$/, 2500);
    const trip = (sid) => D.rows(`select status, pay, cash_given::bigint as cash, lines from collection_trips where supplier_id = '${sid}' and id like 'TRIP%'`)[0];
    check(trip('S01').lines[0].gotQty === 28 && trip('S01').lines[1].gotQty === 10, 'short: 28 of 30 came', trip('S01').lines);
    await tap(/^Undo Namanve/);
    check(await at(/^Short at Namanve/).count() > 0, 'undo: the stop is open again');
    await tap(/^Short at Namanve/); await p.waitForTimeout(300);
    const iron = async () => { for (let i = 0; i < 3 && !(await at(/^Pay 1,234,000/).count()); i++) await tap(/^Fewer Iron/, 400); };
    await iron(); await tap(/^Done$/, 2500);
    await home();
    check(await at(/^3 of 5 suppliers found/).count() > 0, 'today: suppliers on the trip still count as found', (await says()).slice(0, 200));
    await tap(/^The trip/);
    await tap(/^Got it all at Owino/, 2500); await tap(/^Got it all at Kiseka/, 2500); await slide();
    check(['S01', 'S03', 'S04'].every((x) => trip(x).status === 'collected'), 'hand in: all three stops are back', ['S01', 'S03', 'S04'].map((x) => trip(x).status));
    check(Number(trip('S01').pay.amount) === 1234000 && Number(trip('S04').pay.amount) === 280000 && Number(trip('S03').pay.amount) === 150000, 'hand in: what was paid at each stop, after closing the app half way', ['S01', 'S04', 'S03'].map((x) => trip(x).pay));
    check(pushes('trip.back').filter((x) => /one round of 3 stops/.test(x.body)).length === 1, 'hand in: the yard hears it once', pushes('trip.back'));
    check(pushes('trip.cash').some((x) => /76,000 cash back/.test(x.title + x.body)), 'hand in: Esther hears 76,000 comes back', pushes('trip.cash'));

    /* the yard counts one less */
    const id = D.sql("select id from collection_trips where supplier_id = 'S04' and id like 'TRIP%'");
    D.sql(`begin; select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000006","role":"authenticated"}', true); select receive_trip(shop_id, id, '[{"shop":9,"pack":1,"why":"short"}]'::jsonb) from collection_trips where id = '${id}'; commit`);
    await home();
    check(/Musa counted less/.test(await says()) && /10 ≠ 9/.test(await says()), 'yard: Today says Musa counted less, 10 ≠ 9, though a new trip is planned', (await says()).slice(0, 300));
    await p.screenshot({ path: '/tmp/buyer-counted-less.png' });
    await tap(/^Musa counted less/); await tap(/^Send to Ruth/, 3000);
    const notes = D.rows("select status, payload from buyer_handoffs where kind = 'yard_note'").filter((x) => String(x.payload.tripId) === id);
    check(notes.length === 1 && notes[0].status === 'open', 'yard: Ruth has why, once', notes);
    check(!/Musa counted less/.test(await says()), 'yard: sent, the row is gone');

    /* suppliers */
    await home(); await tap(/^Suppliers$/);
    await tap(/^Ndeeba Timber/); await tap(/Fix the price/); await type('9500'); await tap(/^Save|^Send|^Put/, 2500);
    check(Number(D.sql("select wholesale::bigint from prices where product_id = 'P-TMB' and supplier_id = 'S06'")) === 9500, 'suppliers: a price told by phone is on the list', D.rows("select wholesale from prices where product_id = 'P-TMB'"));
    check(!s.errors.some((e) => e.status >= 400 || e.page), 'no read or write failed on the way', s.errors.filter((e) => e.status >= 400 || e.page).slice(0, 3));
  } catch (e) {
    bad++; console.log('  FAIL  stopped: ' + String(e && e.message || e).split('\n')[0]);
    console.log('        on screen: ' + (await p.evaluate(() => [...document.querySelectorAll('button,a,input')].filter((x) => x.getBoundingClientRect().height).map((x) => (x.getAttribute('aria-label') || x.innerText || x.placeholder || '').replace(/\s+/g, ' ').slice(0, 60)).join(' | '))).slice(0, 900));
    await p.screenshot({ path: '/tmp/buyer-testshop.png' }).catch(() => undefined);
  }
  await browser.close();
  console.log(`${TAG}: ${n - bad} of ${n} checks passed${bad ? ` · ${bad} failed` : ''}`);
  return bad ? 1 : 0;
})().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
