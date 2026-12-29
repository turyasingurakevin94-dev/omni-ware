#!/usr/bin/env node
'use strict';
/*
 * The Worker app's jobs, done in the Store app by a yard worker's own login ('staff'), on real books: the test shop
 * (tools/test-shop/README.md), at 360 px, by taps, each write read back by SQL. The Worker app was retired for the
 * Store app on 29 Dec 2026 (docs/rebuild.md); this holds what that rests on.
 *
 *   bash tools/test-shop/setup.sh      (once, to start the shop; this test runs it again first)
 *   npm run build:store && node test/yard-worker-testshop.test.js
 *
 * Skips (exit 0, one "skip" line) unless the test shop answers.
 *   given     an order the Manager gives to one packer is pushed to that packer, and is their next job, first
 *   others    an order given to someone else is not on their list
 *   journey   the packer packs it, sends it out, and delivers it, on that login
 */
const D = require('./e2e/shop-db.cjs');

const TAG = 'a yard worker on the test shop', JOY = D.U.joy;

(async () => {
  const why = await D.down();
  if (why) { console.log(`skip: ${TAG}: ${why} (bash tools/test-shop/setup.sh starts it)`); return 0; }
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log(`skip: ${TAG}: Playwright is not installed here`); return 0; }
  const { open } = require('../tools/test-shop/open.cjs'), L = require('./e2e/lib.cjs');
  if (!process.env.SHOP_NO_SETUP) { console.log(`${TAG}: setting up the shop (tools/test-shop/setup.sh)`); D.setup(); }

  // Joy is a packer with a yard worker's login, as invite-worker makes one.
  D.sql(`update shop_members set role = 'staff' where user_id = '${JOY}'`);
  D.sql("update staff set role = 'worker' where id = 'W06'");
  // What the Manager's giveTo writes (src/core/manager/supabase/write.ts W41).
  const give = (id, staffId) => D.sql(`update saved_quotes set payload = payload || jsonb_build_object('pickingStatus', 'awaiting_accept', 'pickCursor', 0,
    'pickingAssignedAt', (extract(epoch from now()) * 1000)::bigint, 'workerAcceptedAt', null, 'pickingDoneAt', null, 'assignedWorkerId', '${staffId}') where id = ${id}`);
  const order = (id) => D.rows(`select status, payload ->> 'pickingStatus' as picking, payload ->> 'assignedWorkerId' as packer,
    payload -> 'carrier' ->> 'staffId' as driver, payload ->> 'deliveredAt' as delivered from saved_quotes where id = ${id}`)[0];
  give(558, 'W06'); give(560, 'W05');

  const browser = await pw.chromium.launch(), rec = L.newRecord(TAG);
  const wrong = (s) => s.errors.filter((e) => !(e.console && /ERR_FAILED/.test(e.console))); // the fonts, never fetched here
  /** A write waits out its 10 s Undo before it reaches the books. */
  const until = async (ok, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (ok()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };
  const DOOR = { sel: "[aria-label*='At the door']" };
  const NEXT = { sel: "[aria-label^='Pack #']" };

  try {
    const s = await open({ browser, app: 'store', email: 'joy@mukasa.test', touch: true, wait: 4000 }), k = L.toolkit(s.page, rec);
    k.check(D.sql(`select count(*) from push_outbox where kind = 'order.pick' and to_user = '${JOY}' and title like '%#0558%'`) === '1', 'given: Joy is pushed that #0558 is hers to pack');
    let t = await k.text();
    k.check(/For you/.test(t) && /#0558/.test(t.slice(t.indexOf('For you'), t.indexOf('Needs you'))), 'given: it is her next job, marked For you', t.slice(0, 700));
    k.check(!/Pack · #0560/.test(t), 'others: #0560, given to Musa, is not on her list');

    await k.tap(NEXT, 1200);
    k.check(/#0558/.test(await k.text()), 'journey: #0558 opens to pack', await k.text());
    await k.tap({ sel: 'button.pk-btn.red' }, 1500);
    if (await s.page.locator('button.pk-finishing').count()) await k.tap({ sel: 'button.pk-finishing' }, 2500);
    k.check(await until(() => order(558).picking === 'done') && order(558).packer === 'W06', 'journey: packed, by Joy, in the books', JSON.stringify(order(558)));

    await k.tap('Back to Today', 1500);
    await k.tap({ sel: "[aria-label*='to load' i]" }, 900);
    await k.tap({ text: 'Lubowa Builders' }, 900);
    await s.page.locator('button.ou-chip').filter({ hasText: 'Me' }).tap();
    k.check(/^Slide to send Joy/.test(await k.slideSays()), 'journey: she can drive it herself', await k.slideSays());
    await k.slide();
    k.check(await until(() => order(558).status === 'pending_delivery') && order(558).driver === 'W06', 'journey: on the road, with Joy driving', JSON.stringify(order(558)));

    await k.tap('Back to Today', 1500);
    t = await k.text();
    k.check(/At the door · #0558/.test(t.slice(t.indexOf('Next job'), t.indexOf('Needs you'))), 'journey: the driver\'s next job is the door', t.slice(0, 500));
    await k.tap(DOOR, 900);
    // The test shop keeps no photos (tools/test-shop/serve.cjs), so the door goes by its other way.
    await k.tap('No photo?', 700);
    await k.tap({ sel: "[aria-label='Why no photo'] button" }, 500);
    await k.slide();
    k.check(await until(() => order(558).status === 'completed') && !!order(558).delivered, 'journey: delivered, in the books', JSON.stringify(order(558)) + await k.text());
    k.check(wrong(s).length === 0, 'journey: nothing was refused', JSON.stringify(wrong(s)));
    await s.close();
  } catch (e) { rec.ok = false; rec.failures.push('stopped: ' + (e && e.message)); }
  await browser.close();
  rec.checks.forEach((c) => console.log(`${c.ok ? 'ok     ' : 'NOT OK '}- ${c.m}`));
  rec.failures.forEach((f) => console.log('       x ' + f));
  return rec.failures.length ? 1 : 0;
})().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
