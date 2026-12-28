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
  const hear = async (words) => { await tap('What did you hear?', 900); const f = p.locator('[role=dialog] input').first(); if (!(await f.count())) await tap('What they asked for'); await p.locator('[role=dialog] input').first().fill(words); await p.waitForTimeout(700); };
  // Folded while something needs him; open already when nothing does.
  const waiting = async () => { if (await p.getByRole('button', { name: /^Waiting on others/ }).count()) await tap(/^Waiting on others/); };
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
    await tap(/^Ask for Glass/); await tap(/^Drop Glass/);
    await k.slide(); await p.waitForTimeout(2000);
    k.check(/Not found/.test(await k.text()) && /Glass cutter/.test(await k.text()), 'agent: dropped, and the screen names it', await k.text());
    k.check(lead('Glass cutter')[0].voided === true, 'agent: it is dropped in the books');

    /* Same: a check changes no figure; it survives the app closing */
    await home();
    const was = row(1), told = pushes('price.changed').length;
    await tap(/^Ask Nakawa Cement/); await p.waitForTimeout(11500);
    await waiting(); await tap(/^All same: Nakawa/, 400);
    await home(); await p.waitForTimeout(1500);
    const now = row(1);
    k.check(now.today === true && now.w === was.w && now.r === was.r, 'same: the app closed at once, the check is kept and only the day moved', JSON.stringify([was, now]));
    k.check(pushes('price.changed').length === told, 'same: nobody is told a price changed');
    k.check(/1 of 3/.test(await k.text()), 'same: the day counts what is due, 1 of 3', await k.text());

    /* Undo: never sent */
    await tap(/^Ask Owino/); await p.waitForTimeout(11500);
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
    await tap(/^Ask Katwe .* for Butterfly/); await p.waitForTimeout(11500);
    await waiting(); await tap(/^Price: type what Katwe/); await tap(/^Butterfly hinge 4 in: type/);
    await p.getByLabel(/price for Butterfly/).fill('4200');
    await tap(/^Save/, 3000); await home(); await p.waitForTimeout(1000);
    k.check(lead('Butterfly hinge 4 in')[0].status === 'priced', 'list: the price is on the ask', JSON.stringify(lead('Butterfly hinge 4 in')));
    await tap(/^Stock it/); await k.slide(); await p.waitForTimeout(2500);
    const l = lead('Butterfly hinge 4 in')[0];
    k.check(l.status === 'listed' && Number(D.sql(`select retail from prices where product_id = '${l.product_id}'`)) === 4200, 'list: the item is on the list at 4,200', JSON.stringify(l));
    k.check(pushes('markup.new').some((x) => /Butterfly hinge.*4,200/.test(x.body)), 'list: Ruth hears a new item to price');

    /* sent to Sales, for a client */
    await home(); await hear('hinges'); await tap('Pick the client'); await p.getByRole('option', { name: 'Ggaba Stores' }).click();
    await tap('Send to Sales', 1000); await p.waitForTimeout(11000);
    k.check(pushes('client.wants').some((x) => /Ggaba wants Hinges/.test(x.title)), 'sales: the client\'s salesperson hears who wants it', JSON.stringify(pushes('client.wants')));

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
