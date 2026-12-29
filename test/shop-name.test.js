#!/usr/bin/env node
'use strict';
/*
 * The shop's name before the books are open (docs/spec/06-offline-sync-push.md, src/core/shop-name.ts):
 * the shop last signed in to on this phone, or "Omni-Ware"; the sample shop's name only on ?demo.
 *
 *   1. Each app keeps the name when somebody is signed in, and no built page carries the sample name.
 *   2. In a browser: sign-in on a new phone, on a phone that has signed in before, and on ?demo.
 *
 * This test reads the built accounts.html, reads the built sourcing.html, reads the built manager.html
 * and reads the built buyer.html. Part 2 needs Playwright with Chromium (skipped without it).
 * Run: node test/shop-name.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('shop name');
const ROLES = ['accounts', 'sourcing', 'manager', 'buyer'];

for (const r of ROLES) {
  t.check(/async function ready\([^)]*\)[^{]*\{\s*session\.value = s;\s*keepShopName\(s\.shopName\);/.test(read(`src/apps/${r}/shell/store.ts`)), `${r}: signed in, the shop's name is kept`);
}
const pages = [ROOT, path.join(ROOT, 'next')].filter((d) => fs.existsSync(d)).flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.html')).map((f) => path.join(d, f)))
  .filter((f) => fs.readFileSync(f, 'utf8').slice(0, 300).includes('GENERATED from src/'));
t.check(pages.length >= 6, `the built pages are found (${pages.length})`);
for (const f of pages) t.check(!fs.readFileSync(f, 'utf8').includes('Mukasa Hardware'), `${path.relative(ROOT, f)} carries no sample shop's name`);

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_e) { console.log('  (skipped: playwright is not installed, so the screens are not opened)'); }

(async () => {
  if (chromium) {
    const b = await chromium.launch();
    try {
      await Promise.all(ROLES.map(async (r) => {
        const open = async (kept, q = '') => {
          const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
          await ctx.route(/^https?:/, (x) => x.abort());
          if (kept) await ctx.addInitScript((n) => localStorage.setItem('ow-shop-name', n), kept);
          const p = await ctx.newPage();
          await p.goto('file://' + path.join(ROOT, `${r}.html`) + q);
          return { ctx, p };
        };
        const head = async (kept) => {
          const { ctx, p } = await open(kept);
          const el = p.locator('header small').first();
          await el.waitFor({ timeout: 15000 });
          const s = await el.textContent();
          await ctx.close();
          return s;
        };
        const fresh = await head(null), again = await head('Test Shop');
        t.check(fresh === 'Omni-Ware', `${r}: a new phone says Omni-Ware (${fresh})`);
        t.check(again === 'Test Shop', `${r}: a phone that has signed in says its shop (${again})`);
        // The demo opened on a real phone: the phone's own shop name is left as it was.
        const { ctx, p } = await open('Test Shop', '?demo');
        await p.waitForFunction(() => document.querySelector('nav') && !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 });
        t.check(await p.evaluate(() => localStorage.getItem('ow-shop-name')) === 'Test Shop', `${r}: ?demo keeps nothing of the sample shop`);
        await ctx.close();
      }));
    } finally { await b.close(); }
  }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
