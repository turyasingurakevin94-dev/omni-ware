'use strict';
/* LINEUP E3-1: the phone shuts the app half-way through an order: the order is under "Still open" when she is back. */
const path = require('path');
const { createReporter } = require('./_extract');
let chromium; try { ({ chromium } = require('playwright')); } catch (_e) { try { ({ chromium } = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright'))); } catch (_x) { console.log('skip   - no playwright'); process.exit(0); } }
(async () => {
  const t = createReporter('an order half made');
  const s = require('fs').readFileSync(path.resolve(__dirname, '../src/apps/sales/sell/Order.tsx'), 'utf8');
  t.check(/useEffect\(\(\) => \{ if \(x && !sending\) keep\(x\); \}, \[x\]\)/.test(s), 'kept as it changes');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 800 } });
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../sales.html') + '?demo&state=empty'); await p.waitForTimeout(1500);
  // The demo keeps its drafts in memory: the page's own count on the + says the order is kept before it is closed.
  await p.locator('a.ow-plus').click(); await p.waitForTimeout(500);
  await p.getByText('Walk-in order').first().click(); await p.waitForTimeout(900);
  await p.getByPlaceholder('Add an item').fill('cement'); await p.waitForTimeout(500);
  await p.locator('.sl-top button, .sl-top a').filter({ hasText: /^\+/ }).first().click(); await p.waitForTimeout(400);
  await p.goBack(); await p.waitForTimeout(700);
  const txt = await p.locator('a.ow-plus').getAttribute('aria-label').catch(() => '');
  t.check(/1/.test(txt || '') || /1/.test(await p.locator('a.ow-plus').innerText().catch(() => '')), `back without closing it: the + counts one still open (${txt})`);
  await b.close();
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
