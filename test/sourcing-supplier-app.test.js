#!/usr/bin/env node
'use strict';
/*
 * The Sourcing app and the supplier's own app (board docs/canvas/supplier-shop-side/ Sourcing; docs/spec/
 * 04-screens-sourcing-data.md section 8).
 *
 *   1. The rules: what waits on Moses and in what order, who is asked where, the offer as an ask, the link's message.
 *   2. Before 0199: the app is as it was.
 *   3. The built app on &state=monday, in a browser at 360px (when Playwright is installed).
 *
 * The writes on a real database: test/sourcing-supplier-app-db.test.js.
 * Run: node test/sourcing-supplier-app.test.js
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('Sourcing and the supplier app');
const eq = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const at = (p) => path.join(ROOT, 'src/core/sourcing', p);
const { dayUpTo } = require(at('demo/day.ts'));
const D = require(at('demo/said.ts')), R = require(at('rules.ts')), P = require(at('prices.ts')), S = require(at('said.ts'));
const { moveOf } = require(at('moves.ts')), { appsOf, saidOf } = require(at('supabase/said.ts'));
const { pushRoute } = require(path.join(ROOT, 'src/apps/sourcing/shell/pushes.ts'));

/* ---------- 1. the rules ---------- */
{
  const { books: b } = dayUpTo('9:40'), now = D.monday(b), [price, offer] = b.said;
  const needs = R.needsYou(b, now), tidy = R.cleanUp(b);
  eq([needs[0].kind, needs[0].key], ['said', 'said:71'], 'a supplier’s new price comes first of what needs him');
  eq([tidy[0].kind, tidy.length], ['offer', 5], 'an item they offer comes first in Clean-up');
  const sh = P.share(b, now);
  eq([sh.done, sh.perDay, S.sameToday(b, price)], [2, 6, 2], 'the prices they confirmed themselves count by themselves: 2 of 6, 2 others same');
  t.check(P.dueFor(b, now, 's-namanve').length === 0, 'a price they have sent a new figure for is not asked for again');
  eq([S.takesAsks(b, 's-namanve'), S.takesAsks(b, 's-nakawa'), S.takesAsks(b, 's-ndeeba')], [true, false, false], 'only one whose phone takes pushes is asked in the app');
  eq(['s-namanve', 's-katwe', 's-ndeeba'].map((id) => S.appState(b, id, now)), ['in', 'invited', 'none'], 'in the app, invited, not in it');
  eq(S.appState(b, 's-katwe', now + 9 * 864e5), 'none', 'a link that ran out: they can be invited again');
  const m = moveOf(b, now, 'decidePrice', [['71'], true]);
  eq(m && [m.kind, m.rows[0].was, m.rows[0].now], ['prices', 41000, 43000], 'Save is a New price in Done today');
  eq(moveOf(b, now, 'decidePrice', [['71'], false]), null, 'Keep old is not');

  eq([pushRoute({ kind: 'supplier.priced', table: 'prices', id: 'pr-valley' }, b), pushRoute({ kind: 'supplier.priced', table: 'supplier_proposals', id: '72' }, b)],
    [{ id: 'today/prices', params: { row: 'said:71' } }, { id: 'today/clean', params: { row: 'offer:72' } }], 'a push opens the row it is about');
  eq(pushRoute({ kind: 'supplier.pin.asked', table: 'suppliers', id: 's-kiseka' }, b), { id: 'suppliers/one', params: { id: 's-kiseka' } }, 'a PIN asked opens the supplier');

  D.decidePrice(b, now, ['71'], true);
  eq([b.prices.find((r) => r.id === 'pr-valley').cost, P.share(b, now).done, b.said.length], [43000, 3, 1], 'Save: on the list, dated today, answered');
  let why = ''; try { D.decidePrice(b, now, ['71'], true); } catch (e) { why = e.code; }
  eq(why, 'done', 'answered once');
  D.listOffer(b, now, offer.id, { name: 'Flashing 3 m', aisle: 'Roofing', hold: 'stock', idea: null });
  eq([b.said.length, b.items.some((p) => p.name === 'Flashing 3 m')], [0, true], 'an offer listed is answered');

  const link = { code: 'abcdefghijklmnop1234', phone: '256700000201', name: 'Namanve Sheets', shop: 'Mukasa Hardware (test)', expiresAt: Date.parse('2026-10-26T09:00:00+03:00') };
  const url = S.linkUrl('https://omni-ware.vercel.app/sourcing.html?demo&state=monday', link.code);
  eq(url, 'https://omni-ware.vercel.app/supplier.html#abcdefghijklmnop1234', 'the link is the supplier page with the code behind the #');
  t.check(/^#([A-Za-z0-9_-]{16,})$/.test(new URL(url).hash), 'in the form the supplier app reads');
  eq(S.linkText(link, url, 'Moses Lubega', link.shop).split('\n')[0], 'Hello Namanve Sheets, this is Moses from Mukasa Hardware.', 'the message says who it is from');
}
{
  const raw = { now: 5, products: [{ id: 'P1', type: 'variable', variants: [{}] }, { id: 'P2' }], prices: [{ id: 9, product_id: 'P2', supplier_id: 'S1', unit: 'kg', retail: 8000, tiers: [{ minQty: 1, price: 8000 }, { minQty: 50, price: 7500 }] }],
    proposals: [
      { id: 1, status: 'pending', kind: 'price', supplier_id: 'S1', price_id: 9, product_id: 'P2', payload: { unitPrice: 8000, said: { price: 7200, from: 50 }, lines: [{ qty: 50, price: 7200 }] }, created_at: '2026-10-17T06:00:00Z' },
      { id: 2, status: 'pending', kind: 'add', supplier_id: 'S1', product_id: 'P1', payload: { unitPrice: 5000 }, created_at: '2026-10-17T06:01:00Z' },
      { id: 3, status: 'accepted', kind: 'price', supplier_id: 'S1', price_id: 9, payload: {} }] };
  const said = saidOf(raw, [{ id: 'P1', name: 'Hinge' }, { id: 'P2', name: 'Nails' }]);
  eq(said.map((x) => [x.kind, x.was, x.price, x.from, x.steps, x.sizes]), [['price', 7500, 7200, 50, [], false], ['add', null, 5000, null, [], true]], 'a price from a quantity is set beside the one from that quantity; sizes are marked; answered ones are left out');
  eq(appsOf(null), null, 'no answer from the server is not "nobody is in the app"');
}

/* ---------- 2. before 0199 ---------- */
{
  const { books: b, now } = dayUpTo('9:30');
  eq([b.apps, b.said.length, S.appState(b, 's-namanve', now), S.takesAsks(b, 's-namanve')], [null, 0, null, false], 'the books cannot say: no card, no rows, asks by WhatsApp');
  t.check(!R.needsYou(b, now).some((r) => r.kind === 'said' || r.kind === 'still') && !R.cleanUp(b).some((r) => r.kind === 'offer'), 'Today is as it was');
}

/* ---------- the suppliers list, ten to a page ---------- */
{
  const { pageOf } = require(path.join(ROOT, 'src/apps/sourcing/suppliers/rules.ts')), all = Array.from({ length: 47 }, (_x, i) => i + 1);
  const says = (p) => { const x = pageOf(all, p); return [x.from, x.to, x.page, x.pages, x.rows.length]; };
  eq(says(0), [1, 10, 0, 5, 10], 'the first page is ten suppliers');
  eq(says(4), [41, 47, 4, 5, 7], 'the last page holds the rest');
  eq(says(9), [41, 47, 4, 5, 7], 'a page past the end is the last page');
  eq(all.length, [0, 1, 2, 3, 4].flatMap((p) => pageOf(all, p).rows).length, 'every supplier is on one page');
  eq(pageOf(all.slice(0, 10), 0).pages, 1, 'ten suppliers need no pages');
}

/* ---------- 3. the built app ---------- */
(async () => {
  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip   - Playwright is not installed (NODE_PATH): the screens are not driven'); }
  if (pw) {
    const browser = await pw.chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 360, height: 780 } }), errors = [], urls = [];
      page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => urls.push(r.url()));
      await page.addInitScript(() => { window.opened = []; window.open = (u) => { window.opened.push(String(u)); return null; }; });
      const go = async (q) => { await page.goto('about:blank'); await page.goto(`file://${ROOT}/sourcing.html?demo${q}`, { waitUntil: 'domcontentloaded' }); await page.locator('.ow-s-one-body, .ow-s-today-line, .ow-s-today-row, [role=dialog]').first().waitFor(); await page.waitForTimeout(400); };
      const btn = (name) => page.getByRole('button', { name }).last();
      const opened = () => page.evaluate(() => window.opened);
      const fits = async (what) => {
        const bad = await page.evaluate(() => [...document.querySelectorAll('.ow-s-app, .ow-s-app-b, .ow-s-today-row, .ow-s-today-pill')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > 360.5 || r.left < 0 || (e.matches('button, a') && (r.height < 44 || r.width < 44))); }).map((e) => e.className + ' ' + e.textContent));
        eq(bad, [], `${what}: nothing cut off, every tap 44px`);
      };

      await go('&state=monday');
      const line = btn(/^Today’s prices/);
      t.check(/new to answer/.test(await line.getAttribute('aria-label')) && await page.locator('.ow-s-today-prices .need').innerText() === '1', 'Today: the prices line carries the count of new prices to answer');
      await line.click(); await page.locator('[data-row="said:71"]').waitFor(); await page.waitForTimeout(300);
      const row = page.locator('[data-row="said:71"]');
      t.check(/Valley gutter 2\.4 m.*41,000.*43,000.*Namanve.*09:23.*2 others same ✓.*Save.*Keep old/s.test(await row.innerText()), 'the row says was, new, who, when and the others');
      await fits('Today');
      await btn(/^Save Valley/).click();
      await page.getByText('43,000 saved').waitFor();
      t.check(await row.count() === 0, 'Save: the row goes at once, with Undo');
      await btn(/^Undo/).click(); await row.waitFor();
      t.check(true, 'Undo brings it back: nothing was sent');

      await go('&state=monday&offline=1'); if (!(await row.count())) await btn(/^Today’s prices/).click();
      await btn(/^Save Valley/).click(); await page.getByText('Waiting to send').first().waitFor({ timeout: 15000 });
      t.check(true, 'no signal: the answer is kept, Waiting to send');
      await go('&state=monday&push=supplier.priced&table=supplier_proposals&id=72');
      t.check(await page.locator('[data-row="offer:72"]').isVisible(), 'the push for an offer opens Clean-up at it');
      await btn(/^List Flashing/).click();
      const dlg = page.locator('[role=dialog]').last(); await dlg.waitFor();
      t.check(/Namanve Sheets offers/.test(await dlg.innerText()) && /21,000/.test(await dlg.innerText()) && /Roofing/.test(await dlg.innerText()), 'List opens the List sheet filled in');

      await go('&state=monday&push=supplier.joined&table=suppliers&id=s-namanve');
      t.check(/In the app\s*Joined 12 Oct\s*New link/.test(await page.locator('.ow-s-app').innerText()), 'the supplier’s page: In the app, joined 12 Oct');
      await btn(/^Ask/).click(); await page.waitForTimeout(500);
      eq(await opened(), [], 'one in the app is asked there: WhatsApp does not open');
      await fits('In the app');

      await go('&state=monday&push=supplier.joined&table=suppliers&id=s-ndeeba');
      t.check(/Not in the app\s*Asks go by WhatsApp\s*Invite/.test(await page.locator('.ow-s-app').innerText()), 'not in the app: Invite');
      await btn(/^Invite/).click();
      const send = page.locator('.ow-s-app a'); await send.waitFor();
      const out = decodeURIComponent((await opened())[0] || '');
      t.check(/^https:\/\/wa\.me\/256\d{9}\?text=/.test(out) && /supplier\.html#demo-link/.test(out), 'WhatsApp opens to their number with the link');
      t.check(decodeURIComponent(await send.getAttribute('href')) === out, 'and Send opens the same, when the phone blocked the first');
      const kept = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + location.href);
      t.check(!/demo-link/.test(kept) && !urls.some((u) => /demo-link/.test(u)), 'the link is not kept on the phone');
      await fits('Link ready');

      await go('&state=monday&offline=1&push=supplier.joined&table=suppliers&id=s-ndeeba');
      t.check(await btn(/^Invite/).isDisabled() && /A link needs signal/.test(await page.locator('.ow-s-app').innerText()), 'no signal: Invite waits');

      await go('&push=supplier.joined&table=suppliers&id=s-namanve');
      t.check(await page.locator('.ow-s-app').count() === 0, 'before 0199 no card is drawn');
      eq(errors, [], 'no page errors');
    } catch (e) { t.check(false, 'the walk stopped: ' + e.message.split('\n')[0]); }
    await browser.close();
  }
  process.exit(t.done() ? 1 : 0);
})();
