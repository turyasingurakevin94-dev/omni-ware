#!/usr/bin/env node
'use strict';
/*
 * The line-up's re-walks on the built pages (docs/audit/cross-app/LINEUP.md): each fixed finding walked again by
 * taps at 360 × 800 on <app>.html?demo, so a fix stays fixed. One flow a finding. Run: node test/e2e/lineup-rewalk.cjs
 * (pictures land in the folder named by LINEUP_SHOTS, when set).
 */
const path = require('path');
const L = require('./lib.cjs');

const shots = process.env.LINEUP_SHOTS || '';
const shot = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + '.png') }); };

const FLOWS = {
  /* E-8-1: the last item of an aisle count is counted while its card is open, so the count can be sent. */
  async 'E-8-1 store count'(br, base, check) {
    const rec = L.newRecord('E-8-1');
    const s = await L.phone(br, base, rec, '', { app: 'store' }), p = s.p;
    await p.getByText('Shelf', { exact: true }).last().click();
    await p.getByText('Cement', { exact: true }).first().click();
    await p.getByText(/Count aisle/).first().click({ timeout: 8000 });
    for (let i = 0; i < 40; i++) {
      const more = p.getByRole('button', { name: /^More / }).first();
      if (!(await more.count())) break;
      await more.click();
      const next = p.locator('.sh-ac-next').first();
      if (!(await next.count())) break;
      await next.click();
    }
    const tiles = await p.locator('.sh-ac-tiles').getAttribute('aria-label');
    check(/ 0 to go$/.test(tiles || '') && !/^0 counted/.test(tiles || ''), `every item counted, the open one too (${tiles})`);
    check(!(await p.locator('.sh-ac-send').isDisabled()), 'Send opens on the last item');
    check(rec.errors.length === 0, `no console errors (${rec.errors.slice(0, 2).join(' | ')})`);
    await shot(p, 'E-8-1-count-can-be-sent');
    await s.ctx.close();
  },
  /* X-5: "UGX" comes before the big figure in Buyer and Manager, as in the Agent app and the other apps. */
  async 'X-5 UGX first'(br, base, check) {
    for (const [app, cls] of [['buyer', '.ow-b-today-fig'], ['manager', '.mg-today-fig']]) {
      // The Buyer and Manager pages are opened plainly: their roots are their own, not Sales' (lib.cjs phone()).
      const ctx = await br.newContext({ viewport: { width: L.W, height: L.H }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
      await ctx.route((u) => !u.href.startsWith(base), (r) => r.fulfill({ status: 204, body: '' }));
      const p = await ctx.newPage(), s = { ctx };
      await p.goto(`${base}/${app}.html?demo`, { waitUntil: 'load' });
      await p.locator(cls).first().waitFor({ timeout: 15000 });
      const txt = ((await p.locator(cls).first().textContent()) || '').trim();
      check(/^UGX\s*[\d,]+$/.test(txt), `${app} Today's figure reads "${txt}"`);
      await shot(p, 'X-5-' + app + '-today');
      await s.ctx.close();
    }
  },
};

(async () => {
  const pw = L.loadPlaywright();
  if (!pw) { console.log('skip - Playwright is not installed: the line-up re-walks did not run'); process.exit(0); }
  const srv = await L.serve(), br = await pw.chromium.launch();
  let bad = 0;
  for (const [name, flow] of Object.entries(FLOWS)) {
    const check = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'ok    ' : 'not ok'} - ${name}: ${what}`); };
    try { await flow(br, srv.url, check); } catch (e) { bad++; console.log(`not ok - ${name}: stopped: ${String(e.message || e).split('\n')[0]}`); }
  }
  await br.close(); await srv.close();
  console.log(bad ? `${bad} line-up re-walk check(s) failed.` : 'All line-up re-walks passed.');
  process.exit(bad ? 1 : 0);
})();
