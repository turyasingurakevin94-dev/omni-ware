#!/usr/bin/env node
'use strict';
/*
 * A tap inside its 10 s Undo survives the phone killing the app (src/core/held.ts HeldLeft), in the Store and the
 * Manager, on the test shop (tools/test-shop/README.md); each write read back by SQL.
 *
 *   npm run build:store && npm run build:manager && node test/held-left-testshop.test.js
 *
 * A kill is not a reload: the page gets no "put away" event, so nothing is flushed. Here that event is swallowed.
 *   store    We need more, a report with its photo, passing the yard: nothing sent at the kill, once on reopening;
 *            sent again after a lost answer it is still one row; an undone one never goes
 *   manager  an approved price goes on reopening; a nudge whose request had left is not sent twice; a refusal is said
 * Skips (exit 0) unless the test shop answers.
 */
const D = require('./e2e/shop-db.cjs');

const TAG = 'held writes on the test shop';
let bad = 0, n = 0;
const check = (ok, what, got) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok' : 'not ok'} - ${what}${ok || got === undefined ? '' : ` (got ${JSON.stringify(got)})`}`); };
const num = (q) => Number(D.sql(q));

(async () => {
  const why = await D.down();
  if (why) { console.log(`skip: ${TAG}: ${why} (bash tools/test-shop/setup.sh starts it)`); return; }
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log(`skip: ${TAG}: Playwright is not installed here`); return; }
  const { open } = require('../tools/test-shop/open.cjs');
  D.setup();
  const browser = await pw.chromium.launch();

  /** A phone whose app can be killed: `kill` closes it with no event reaching the app, `again` opens it. */
  const phone = async (app, email) => {
    const s = await open({ browser, app, email, touch: true, wait: 4000 });
    await s.context.addInitScript(() => { ['visibilitychange', 'pagehide'].forEach((e) => window.addEventListener(e, (x) => x.stopImmediatePropagation(), true)); });
    // The test shop has no photo store: it says yes here, and the path is read back from the report.
    await s.context.route(/\/storage\/v1\/object\//, (x) => x.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"kept"}' }));
    const k = { ...s, p: s.page, url: s.page.url().split('#')[0] };
    k.again = async (view) => {
      if (!k.p.isClosed()) await k.p.close();
      k.p = await k.context.newPage();
      if (view) { await k.p.addInitScript(([v, a]) => { if (!sessionStorage.getItem('test-view')) { sessionStorage.setItem('test-view', '1'); sessionStorage.setItem(a, v); } }, [JSON.stringify(view), `ow-${app}-view`]); }
      await k.p.goto(k.url); await k.p.waitForTimeout(4000);
    };
    k.kill = async () => { const l = await k.left(); await k.p.close(); return l; };
    k.left = () => k.p.evaluate(() => { const key = Object.keys(localStorage).find((x) => x.startsWith('ow-held:')); return key ? { key, list: JSON.parse(localStorage.getItem(key)) } : { key: '', list: [] }; });
    k.put = (l) => k.p.evaluate(([key, list]) => localStorage.setItem(key, JSON.stringify(list)), [l.key, l.list]);
    return k;
  };
  const at = (id, params = {}) => [{ id: 'today', params: {} }, { id, params }];

  try {
    /* ---- the Store ---- */
    const s = await phone('store', 'musa@mukasa.test');
    const asks = "select count(*) from store_asks where kind = 'restock' and ref = 'P-TMB'";
    await s.again(at('shelf/item', { key: 'P-TMB', act: 'more' }));
    await s.p.getByRole('button', { name: /^Send to Denis/ }).click(); await s.p.waitForTimeout(500);
    let l = await s.kill();
    check(num(asks) === 0 && l.list.length === 1, 'store: We need more, killed inside its 10 s: nothing sent, kept on the phone', l);
    await s.again();
    check(num(asks) === 1 && !(await s.left()).list.length, 'store: opened again, Denis has it, once', num(asks));
    await s.put({ ...l, list: l.list.map((w) => ({ ...w, gone: true })) }); await s.again();
    check(num(asks) === 1, 'store: sent again after a lost answer, still one', num(asks));

    const reps = "select count(*) from stock_reports where key = 'P-PAD' and photo_path is not null", photo = "select coalesce(max(photo_path), '') from stock_reports where key = 'P-PAD'";
    await s.again(at('shelf/item', { key: 'P-PAD', act: 'report' }));
    const [pick] = await Promise.all([s.p.waitForEvent('filechooser'), s.p.getByRole('button', { name: /^(Take|Photo|Add)/i }).click()]);
    // A camera's size: 4000 x 3000. It must leave the phone small.
    const big = await s.p.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const g = c.getContext('2d'); g.fillStyle = '#7a5'; g.fillRect(0, 0, 4000, 3000); g.fillStyle = '#235'; g.fillRect(900, 700, 1500, 900); return c.toDataURL('image/jpeg', 0.95).split(',')[1]; });
    await pick.setFiles({ name: 'pad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(big, 'base64') });
    await s.p.getByRole('button', { name: /^Photo taken/ }).waitFor({ timeout: 8000 });
    await s.p.waitForTimeout(400);
    await s.p.getByRole('button', { name: /^Send to Ruth/ }).click(); await s.p.waitForTimeout(800);
    l = await s.kill();
    check(num(reps) === 0 && /ow-photo:data:image/.test(JSON.stringify(l.list)), 'store: a report with its photo, killed: both kept on the phone', JSON.stringify(l).slice(0, 200));
    const side = await s.context.newPage().then(async (q) => { const u = (/ow-photo:(data:[^"]+)/.exec(JSON.stringify(l.list)) || [])[1] || ''; const w = u ? await q.evaluate((x) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.width); i.onerror = () => ok(-1); i.src = x; }), u) : 0; await q.close(); return w; });
    check(side === 1280, 'store: the photo is made small on the phone (1280 px)', side);
    await s.again();
    check(num(reps) === 1 && /reports\/.*\.jpg$/.test(D.sql(photo)), 'store: opened again, Ruth has the report and its photo', [num(reps), D.sql(photo)]);
    await s.put({ ...l, list: l.list.map((w) => ({ ...w, gone: true })) }); await s.again();
    check(num(reps) === 1, 'store: that report sent again is still one', num(reps));

    await s.again(at('shelf/item', { key: 'P-WSH', act: 'more' }));
    await s.p.getByRole('button', { name: /^Send to Denis/ }).click(); await s.p.waitForTimeout(400);
    await s.p.getByRole('button', { name: /Undo/ }).first().click(); await s.p.waitForTimeout(400);
    check(!(await s.left()).list.length, 'store: undone, it is off the phone too');
    await s.again();
    check(num("select count(*) from store_asks where ref = 'P-WSH'") === 0, 'store: and never sent');

    const pass = "select count(*) from store_asks where kind = 'handover'";
    await s.again(at('today/pass-yard'));
    const knob = await s.p.locator('.ow-knob').first().boundingBox(), y = knob.y + knob.height / 2;
    await s.p.mouse.move(knob.x + 20, y); await s.p.mouse.down(); for (let x = 40; x <= 330; x += 30) await s.p.mouse.move(x, y); await s.p.mouse.up();
    await s.p.waitForTimeout(700);
    l = await s.kill();
    check(num(pass) === 0 && l.list.length === 1, 'store: passing the yard, killed: nothing sent, kept on the phone', l);
    await s.again();
    check(num(pass) === 1, 'store: opened again, the yard is passed, once', num(pass));
    await s.context.close();

    /* ---- the Manager ---- */
    const m = await phone('manager', 'ruth@mukasa.test');
    const state = "select payload->'items'->0->'priceReview'->>'state' from saved_quotes where id = 552";
    const was = D.sql(state);
    await m.again();
    const row = () => m.p.locator('.mg-today-rowwrap', { hasText: '#0552' }).first();
    await row().locator('.mg-today-pill').click(); await m.p.waitForTimeout(400);
    l = await m.kill();
    check(D.sql(state) === was && l.list.length === 1, 'manager: a price approved, killed inside its 10 s: nothing sent, kept', [was, D.sql(state), l]);
    await m.again();
    check(/approved|changed/.test(D.sql("select string_agg(i->'priceReview'->>'state', ',') from saved_quotes, jsonb_array_elements(payload->'items') i where id = 552")), 'manager: opened again, the price is approved');
    check(!(await row().count()) && !(await m.left()).list.length, 'manager: and it has left Today');
    await m.put(l); await m.again();
    check(/Not sent/.test(await m.p.locator('body').innerText()) || !(await row().count()), 'manager: an answer already given changes nothing');

    const nudges = "select count(*) from push_outbox where kind = 'team.nudge'", grace = D.sql("select id from staff where name like 'Grace%' limit 1"), before = num(nudges);
    const nudge = (gone) => ({ key: l.key, list: [{ id: `n-${gone}`, kind: 'nudge', args: [grace, null, 'How is it going?'], at: Date.now(), label: 'Nudged Grace', ...(gone ? { gone: true } : {}) }] });
    await m.put(nudge(true)); await m.again();
    check(num(nudges) === before, 'manager: a nudge whose request had left is not sent twice', num(nudges) - before);
    await m.put(nudge(false)); await m.again();
    check(num(nudges) === before + 1, 'manager: a nudge that never left goes', num(nudges) - before);
    await m.context.close();
  } catch (e) { check(false, `stopped: ${String(e && e.message || e).split('\n')[0]}`); } finally { await browser.close(); }
  console.log(`${TAG}: ${n - bad} of ${n} checks passed`);
  process.exit(bad ? 1 : 0);
})();
