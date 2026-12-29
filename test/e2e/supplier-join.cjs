'use strict';
/*
 * The new Supplier app and its server together: next/supplier.html in a phone-sized Chromium, the real supplier-portal
 * function, the real 0199 on a local database (test/fixtures/supplier-day-shop.sql). Nothing leaves this machine:
 * every request but the page's own files is answered here. The shop's side is written as its apps write it.
 *
 * Run: npm run build:supplier; OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/e2e/supplier-join.cjs [shots folder]
 */
const fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const D = require('../_accounts-day-db');
const { createReporter } = require('../_extract');

const ROOT = path.join(__dirname, '..', '..'), conn = process.env.OW_PG, SHOTS = process.argv[2];
if (!conn) { console.log('skip   - OW_PG is not set (see the header of this file)'); process.exit(0); }
const t = createReporter('The Supplier app on its server');
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const DB = `ow_supplier_join_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', { lit } = D;
const uid = (k) => `00000000-0000-0000-0000-0000000000${k}`, [ESTHER, DENIS, MOSES] = ['0f', '10', '11'].map(uid);
let clock = Date.parse('2026-10-10T10:00:00+03:00');

/** The few supabase-js calls the new actions make, as SQL. */
function admin(db) {
  const c = (n) => `"${n}"`, v = (x) => (x == null ? 'null' : lit(typeof x === 'object' ? JSON.stringify(x) : x));
  const json = async (sql) => { try { const x = await db.ask(sql); return { data: x === '' ? null : JSON.parse(x), error: null }; } catch (e) { return { data: null, error: e }; } };
  class Q {
    constructor(tb) { this.tb = tb; this.op = 'select'; this.w = []; }
    select() { return this; } order() { return this; } limit() { return this; }
    eq(k, x) { this.w.push(`${c(k)}::text = ${v(x)}`); return this; }
    in(k, l) { this.w.push(l.length ? `${c(k)}::text in (${l.map(v)})` : 'false'); return this; }
    is(k) { this.w.push(`${c(k)} is null`); return this; }
    update(b) { this.op = 'update'; this.b = b; return this; } delete() { this.op = 'delete'; return this; }
    insert(b) { this.op = 'insert'; this.b = b; return this; } upsert(b, o) { this.op = 'insert'; this.b = b; this.on = o.onConflict; return this; }
    maybeSingle() { this.one = true; return this; } single() { return this.maybeSingle(); }
    run() {
      const w = this.w.length ? ` where ${this.w.join(' and ')}` : '', b = Object.entries(this.b || {});
      if (this.op === 'update') return json(`update ${this.tb} set ${b.map(([k, x]) => `${c(k)} = ${v(x)}`)}${w}`);
      if (this.op === 'delete') return json(`delete from ${this.tb}${w}`);
      if (this.op === 'insert') return json(`insert into ${this.tb} (${b.map(([k]) => c(k))}) values (${b.map(([, x]) => v(x))})${this.on ? ` on conflict (${this.on}) do update set ${b.map(([k]) => `${c(k)} = excluded.${c(k)}`)}` : ''}`);
      return json(`select coalesce(json_agg(x), '[]') from (select * from ${this.tb}${w}) x`).then((r) => (this.one && r.data ? { ...r, data: r.data[0] || null } : r));
    }
    then(ok, no) { return this.run().then(ok, no); }
  }
  return { from: (tb) => new Q(tb), rpc: (f, a) => json(`select to_json(${f}(${Object.entries(a).map(([k, x]) => `${k} => ${v(x)}`)}))`) };
}
function portal(db) {
  let handler;
  const src = fs.readFileSync(path.join(ROOT, 'supabase/functions/supplier-portal/index.ts'), 'utf8').replace(/^import .*$/gm, '');
  const Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'k' })[k] }, serve: (h) => { handler = h; } };
  new Function('Deno', 'createClient', 'fetch', 'module', 'Date', esbuild.transformSync(src, { loader: 'ts', format: 'cjs' }).code)(Deno, () => admin(db), async () => { throw new Error('no network'); }, { exports: {} }, class extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } });
  return async (body) => { const r = await handler(new Request('http://x', { method: 'POST', body })); return { status: r.status, body: await r.text() }; };
}
const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(b || ''); }); }).listen(0, '127.0.0.1', () => ok(s)); });

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  // The database's clock is the page's, set only while a statement is handed over: Playwright keeps the real one.
  const real = Date.now, raw = D.session(conn, DB), db = { end: raw.end, ask: (sql, as) => { Date.now = () => clock; try { return raw.ask(sql, as); } finally { Date.now = real; } } };
  const ask = (sql, as) => db.ask(sql, as), j = async (sql, as) => JSON.parse((await ask(`select to_json((${sql}))`, as)) || 'null');
  const srv = await serve(), browser = await chromium.launch();
  try {
    await ask(fs.readFileSync(path.join(ROOT, 'test/fixtures/supplier-day-shop.sql'), 'utf8'));
    await j(`record_bill('${S}', '{"supplierId": "S1", "number": "2207", "due": "2026-10-24", "lines": [{"productId": "P1", "variantIdx": 0, "name": "Iron sheet", "unit": "pc", "qty": 70, "price": 38000}]}', 'bill-1')`, ESTHER);
    clock = Date.parse('2026-10-17T09:00:00+03:00');
    const code = (await j(`invite_supplier('${S}', 'S1')`, MOSES)).code, door = portal(db);
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' }), page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors = [], base = `http://127.0.0.1:${srv.address().port}`;
    let cut = false;
    if (process.env.TALK) page.on('console', (m) => console.log('console', m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await ctx.route((u) => !u.href.startsWith(base), async (r) => {
      if (!r.request().url().endsWith('/supplier-portal') || cut) { await r.abort(); return; }
      if (r.request().method() === 'OPTIONS') { await r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); return; }
      clock = await page.evaluate(() => Date.now());
      const a = await door(r.request().postData());
      if (process.env.TALK) console.log(r.request().postData().slice(0, 200), '→', a.status, a.body.slice(0, 200));
      await r.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a.body });
    });
    await page.clock.install({ time: clock });
    let n = 0;
    const shot = async (name) => { n += 1; if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${n}-${name}.png` }); } };
    const sees = async (words, msg) => { try { await page.getByText(words, { exact: false }).locator('visible=true').first().waitFor({ timeout: 6000 }); t.check(true, msg); } catch (_e) { t.check(false, `${msg}: "${words}" is not on the page`); await shot('missing'); } };
    const to = async (hm) => { const at = Date.parse(`2026-10-17T${hm}:00+03:00`), d = at - (await page.evaluate(() => Date.now())); if (d > 0) await page.clock.fastForward(d); clock = at; };
    /** Out of the app and back: it reads the day again. */
    const back = async () => { await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(500); };
    const slide = async () => {
      const el = page.locator('[role=slider], .ow-slide').locator('visible=true').last(), b = await el.boundingBox();
      await page.mouse.move(b.x + 28, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await page.mouse.move(b.x + b.width - 4, b.y + b.height / 2, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300);
    };
    const sent = async () => { await page.clock.fastForward(10500); await page.waitForTimeout(500); };

    /* the link */
    await page.goto(`${base}/next/supplier.html?s=${S}#${code}`);
    await sees('Namanve Sheets', 'the link says whose it is'); await shot('open');
    await page.getByRole('button', { name: /^Open/ }).click();
    await sees('Nothing waits', 'Open signs them in, and nothing waits'); await sees('2,660,000', 'the bill Accounts recorded is what the shop owes'); await shot('today');

    /* the ask, answered on the phone */
    await to('09:05');
    for (const o of [88550, 88551]) await ask(`update saved_quotes set payload = jsonb_set(jsonb_set(payload, '{supplierConfirms}', coalesce(payload -> 'supplierConfirms', '{}')), '{supplierConfirms,S1}', '{"state": "pending", "askedAt": ${clock}, "askedHow": "app"}') where id = ${o}`, DENIS);
    await back(); await sees('Denis asks', 'Denis’ Ask is on Today'); await sees('2,520,000', 'with its money'); await shot('ask');
    await page.getByRole('group').getByRole('button', { name: 'Out' }).first().click(); await page.reload(); await page.waitForTimeout(700);
    same(await page.getByRole('group').getByRole('button', { name: 'Out' }).first().getAttribute('aria-pressed'), 'true', 'an Out not sent yet is still there after a reload');
    await page.getByRole('group').getByRole('button', { name: 'Yes' }).first().click();
    await slide(); await sees('Undo', 'the slide holds it, with Undo');
    same(await j('select count(*) from supplier_answers'), 0, 'nothing is written while it is held');
    await sent();
    same(await j('select json_agg(state) from (select state from supplier_answers order by order_id) x'), ['confirmed', 'confirmed'], 'after the 10 seconds both orders have their Yes');
    await sees('Until Denis sets off', 'and the app says it can still change'); await shot('answered');

    await page.getByRole('button', { name: 'Change' }).click(); await sees('Nothing changed', 'Change with nothing changed has nothing to send');
    await page.getByRole('button', { name: 'Close' }).last().click(); await page.waitForTimeout(300);

    /* the pick-up */
    await to('11:45');
    const lines = [{ orderId: 88550, lineId: 1, productId: 'P1', variantIdx: 0, productName: 'Iron sheet', unit: 'pc', qty: 40, expectedPrice: 38000 }, { orderId: 88551, lineId: 1, productId: 'P1', variantIdx: 0, productName: 'Iron sheet', unit: 'pc', qty: 20, expectedPrice: 38000 }];
    await ask(`insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, cash_given, assigned_at, accepted_at, lines) values ('TRIP-A-1', '${S}', 'S1', 'collecting', 'W5', 2300000, now(), now(), ${lit(JSON.stringify(lines))})`, DENIS);
    await back(); await sees('Denis is coming', 'setting off shows on Today'); await shot('coming');
    await page.getByText('Denis is coming').first().click(); await page.waitForTimeout(400);
    await slide(); await sent();
    same(await j("select ready is not null from collection_trips where id = 'TRIP-A-1'"), true, 'Ready is on the trip'); await shot('ready');
    await to('13:40');
    await ask("update collection_trips set status = 'collected', collected_at = now(), pay = '{\"amount\": 2280000}', lines = (select jsonb_agg(l || jsonb_build_object('gotQty', (l ->> 'qty')::int, 'gotPrice', 38000)) from jsonb_array_elements(lines) l) where id = 'TRIP-A-1'", DENIS);
    await back(); await sees('Collected', 'collected, on the same page'); await page.getByText('Denis collected').first().click(); await sees('2,280,000', 'and paid'); await page.locator('.su-over').waitFor(); await page.waitForTimeout(400); await shot('collected');

    /* no signal: an Out is kept, and goes when it is back */
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.locator('nav.su-tabs button', { hasText: 'Prices' }).click(); await page.waitForTimeout(300);
    cut = true;
    const before = await j('select count(*) from supplier_proposals') ;
    await page.locator('.ow-u-prices-tab, main').getByRole('button', { name: /^Out/ }).or(page.getByRole('radio', { name: /^Out/ })).locator('visible=true').first().click(); await sent();
    await sees('Not sent yet', 'no signal: it says so and keeps it'); await shot('kept');
    cut = false; await back(); await page.waitForTimeout(700);
    same([await page.getByText('Not sent yet').count(), (await j("select count(*) from push_outbox where kind like 'supplier.%' and to_supplier is null and body || title like '%Out%'")) > 0 || (await j('select count(*) from supplier_proposals')) > before], [0, true], 'signal back: it went by itself'); await shot('prices');

    /* a bill that is not right */
    await page.locator('nav.su-tabs button', { hasText: 'Money' }).click(); await page.waitForTimeout(400); await shot('money');
    await page.getByText('Bill 2207').first().click(); await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'How many' }).click(); await sent();
    same(await j("select json_build_array(about, why) from supplier_questions"), ['bill', 'how_many'], 'Not right reaches the books as a question'); await sees('With Esther', 'and is with Esther'); await shot('bill');

    /* signing out */
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'You', exact: true }).click(); await page.waitForTimeout(300); await shot('you');
    await page.getByRole('button', { name: 'Sign out' }).click(); await sees('Your PIN', 'Sign out ends on the PIN');
    same(await j('select count(*) from supplier_sessions where revoked_at is null'), 0, 'and the shop has closed that login'); await shot('pin');
    same(errors, [], 'no page error');
  } catch (e) { t.check(false, String(e.stack || e)); } finally { await browser.close(); srv.close(); db.end(); D.drop(conn, DB); }
  process.exit(t.done() ? 1 : 0);
})();
